import { supabase } from '@/integrations/supabase/client';
import { geocodeAddressMapbox, getOptimizedRoute } from './mapboxGeocoding';
import { logger } from '@/utils/logger';

export const optimizeRouteAutomatically = async (routeId: string, companyId: string) => {
  try {
    logger.log('[RouteOptimization] Starting for route:', routeId);

    // Get route data with customers
    const { data: routeData, error: routeError } = await supabase
      .from('routes')
      .select(`
        *,
        customers:route_customers(
          customer:customers(*)
        )
      `)
      .eq('id', routeId)
      .eq('company_id', companyId)
      .single();

    if (routeError) {
      console.error('[RouteOptimization] Error fetching route:', routeError);
      return;
    }

    if (!routeData?.customers?.length) {
      logger.log('[RouteOptimization] No customers in route');
      return;
    }

    // Get company depot address
    const { data: companyData } = await supabase
      .from('companies')
      .select('address')
      .eq('id', companyId)
      .single();

    const depotAddress = companyData?.address || 'Rijswijk, Netherlands';
    
    // Geocode depot
    const depotCoords = await geocodeAddressMapbox(depotAddress);
    if (!depotCoords) {
      console.error('[RouteOptimization] Could not geocode depot:', depotAddress);
      return;
    }

    logger.log('[RouteOptimization] Depot coords:', depotCoords);

    // Extract and geocode customers
    const customers = routeData.customers
      .map(rc => rc.customer)
      .filter(Boolean);

    if (customers.length <= 1) {
      logger.log('[RouteOptimization] Only 1 customer, no optimization needed');
      return;
    }

    // Geocode all customer addresses in parallel
    logger.log('[RouteOptimization] Geocoding', customers.length, 'customers...');
    const geocodedCustomers = await Promise.all(
      customers.map(async (customer) => {
        const coords = await geocodeAddressMapbox(customer.address);
        return {
          id: customer.id,
          name: customer.name,
          address: customer.address,
          importance: customer.importance_score || 50,
          coords
        };
      })
    );

    // Filter out customers that couldn't be geocoded
    const validCustomers = geocodedCustomers.filter(c => c.coords !== null);
    logger.log('[RouteOptimization] Successfully geocoded:', validCustomers.length, '/', customers.length);

    if (validCustomers.length === 0) {
      console.error('[RouteOptimization] No customers could be geocoded');
      return;
    }

    // Build waypoints for optimization
    const waypoints = validCustomers.map(c => ({
      id: c.id,
      lat: c.coords!.lat,
      lng: c.coords!.lng,
      importance: c.importance
    }));

    // Get optimized route using Mapbox
    logger.log('[RouteOptimization] Optimizing route with Mapbox...');
    const optimizedResult = await getOptimizedRoute(depotCoords, waypoints);

    if (!optimizedResult) {
      console.error('[RouteOptimization] Optimization failed');
      return;
    }

    logger.log('[RouteOptimization] Optimized order:', optimizedResult.orderedIds);
    logger.log('[RouteOptimization] Total distance:', optimizedResult.totalDistance.toFixed(1), 'km');
    logger.log('[RouteOptimization] Total duration:', optimizedResult.totalDuration.toFixed(0), 'min');

    // Update sort_order for each customer
    const updatePromises = optimizedResult.orderedIds.map((customerId, index) => 
      supabase
        .from('route_customers')
        .update({ sort_order: index + 1 })
        .eq('route_id', routeId)
        .eq('customer_id', customerId)
    );

    // Also add customers that weren't geocoded at the end
    const nonGeocodedCustomers = customers.filter(
      c => !validCustomers.find(v => v.id === c.id)
    );
    nonGeocodedCustomers.forEach((customer, idx) => {
      updatePromises.push(
        supabase
          .from('route_customers')
          .update({ sort_order: optimizedResult.orderedIds.length + idx + 1 })
          .eq('route_id', routeId)
          .eq('customer_id', customer.id)
      );
    });

    await Promise.all(updatePromises);

    // Log the optimization session
    const user = await supabase.auth.getUser();
    await supabase
      .from('route_optimization_sessions')
      .insert({
        route_id: routeId,
        company_id: companyId,
        optimization_type: 'mapbox_automatic',
        optimized_by: user.data.user?.id,
        original_order: customers.map(c => ({ id: c.id, name: c.name })),
        optimized_order: optimizedResult.orderedIds.map((id, idx) => {
          const customer = validCustomers.find(c => c.id === id);
          return { 
            id, 
            name: customer?.name || 'Unknown', 
            sort_order: idx + 1 
          };
        }),
        distance_saved_km: optimizedResult.totalDistance,
        time_saved_minutes: optimizedResult.totalDuration,
        optimization_score: 90
      });

    logger.log(`[RouteOptimization] Route ${routeId} optimized successfully`);
    
    return {
      success: true,
      totalDistance: optimizedResult.totalDistance,
      totalDuration: optimizedResult.totalDuration,
      orderedCustomers: optimizedResult.orderedIds.length
    };
    
  } catch (error) {
    console.error('[RouteOptimization] Error:', error);
    return { success: false, error };
  }
};
