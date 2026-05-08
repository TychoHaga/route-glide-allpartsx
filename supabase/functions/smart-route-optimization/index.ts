import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface OptimizationRequest {
  routeId: string;
  algorithm?: 'genetic' | 'greedy' | 'hybrid';
  constraints?: {
    maxDuration?: number;
    priorityCustomers?: string[];
    timeWindows?: { customerId: string; start: string; end: string }[];
    vehicleCapacity?: number;
  };
  weatherData?: {
    temperature: number;
    precipitation: number;
    windSpeed: number;
  };
}

interface Customer {
  id: string;
  name: string;
  address: string;
  importance_score: number;
  coordinates?: { lat: number; lng: number };
  estimatedServiceTime: number;
}

interface OptimizationResult {
  optimizedOrder: Customer[];
  estimatedSavings: {
    timeSavedMinutes: number;
    distanceSavedKm: number;
    fuelSavedLiters: number;
    costSavedEuros: number;
  };
  confidence: number;
  algorithm: string;
  totalDistance: number;
  totalDuration: number;
}

const MAPBOX_TOKEN = Deno.env.get('MAPBOX_TOKEN') || Deno.env.get('VITE_MAPBOX_TOKEN');

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('company_id')
      .eq('id', user.id)
      .single();

    if (!profile?.company_id) {
      return new Response(JSON.stringify({ error: 'Company not found' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { routeId, algorithm = 'hybrid', constraints, weatherData }: OptimizationRequest = await req.json();

    console.log(`[SmartRouteOptimization] Starting for route ${routeId}, algorithm: ${algorithm}`);

    // Get route and customers data
    const { data: routeData } = await supabaseClient
      .from('routes')
      .select(`
        *,
        customers:route_customers(
          sort_order,
          customer:customers(*)
        )
      `)
      .eq('id', routeId)
      .eq('company_id', profile.company_id)
      .single();

    if (!routeData || !routeData.customers || routeData.customers.length === 0) {
      return new Response(JSON.stringify({ error: 'Route or customers not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get company depot address for starting point
    const { data: companyData } = await supabaseClient
      .from('companies')
      .select('address')
      .eq('id', profile.company_id)
      .single();

    const depotAddress = companyData?.address || 'Rijswijk, Netherlands';
    console.log(`[SmartRouteOptimization] Depot address: ${depotAddress}`);
    
    // Prepare customer data for optimization
    const customers: Customer[] = routeData.customers
      .map((rc: any) => rc.customer)
      .filter(Boolean)
      .map((customer: any) => ({
        id: customer.id,
        name: customer.name,
        address: customer.address,
        importance_score: customer.importance_score || 50,
        estimatedServiceTime: 15 // Default 15 minutes service time
      }));

    if (customers.length <= 1) {
      return new Response(JSON.stringify({ error: 'Route needs at least 2 customers for optimization' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Perform route optimization with real geocoding
    const optimizationResult = await optimizeRoute(
      customers,
      depotAddress,
      algorithm,
      constraints,
      weatherData,
      supabaseClient
    );

    // Store optimization session
    await supabaseClient
      .from('smart_route_sessions')
      .insert({
        company_id: profile.company_id,
        route_id: routeId,
        optimization_algorithm: algorithm,
        input_constraints: constraints || {},
        predicted_savings: optimizationResult.estimatedSavings,
        success_rate: optimizationResult.confidence,
        learning_data: {
          originalCustomerCount: customers.length,
          algorithmUsed: algorithm,
          weatherConditions: weatherData,
          totalDistance: optimizationResult.totalDistance,
          totalDuration: optimizationResult.totalDuration,
          timestamp: new Date().toISOString()
        }
      });

    console.log(`[SmartRouteOptimization] Completed. Distance: ${optimizationResult.totalDistance}km, Duration: ${optimizationResult.totalDuration}min`);

    return new Response(JSON.stringify(optimizationResult), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('[SmartRouteOptimization] Error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// Geocode an address using Mapbox
async function geocodeAddress(address: string, supabaseClient: any): Promise<{ lat: number; lng: number } | null> {
  // Check cache first
  try {
    const { data: cached } = await supabaseClient
      .from('geocoding_cache')
      .select('latitude, longitude')
      .eq('address', address)
      .maybeSingle();
    
    if (cached) {
      console.log(`[Geocoding] Cache hit: ${address}`);
      return { lat: cached.latitude, lng: cached.longitude };
    }
  } catch (err) {
    console.warn('[Geocoding] Cache lookup failed:', err);
  }

  if (!MAPBOX_TOKEN) {
    console.warn('[Geocoding] No Mapbox token available');
    return null;
  }

  try {
    const encodedAddress = encodeURIComponent(address);
    const response = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodedAddress}.json?access_token=${MAPBOX_TOKEN}&limit=1&country=nl,be,de`
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.features && data.features.length > 0) {
      const [lng, lat] = data.features[0].center;
      
      // Cache the result
      try {
        await supabaseClient.from('geocoding_cache').upsert({
          address,
          latitude: lat,
          longitude: lng,
          updated_at: new Date().toISOString()
        }, { onConflict: 'address' });
      } catch (err) {
        console.warn('[Geocoding] Cache save failed:', err);
      }

      console.log(`[Geocoding] Geocoded: ${address} -> (${lat}, ${lng})`);
      return { lat, lng };
    }

    console.warn(`[Geocoding] No results for: ${address}`);
    return null;
  } catch (error) {
    console.error('[Geocoding] Error:', error);
    return null;
  }
}

// Get driving route info between multiple points using Mapbox Directions API
async function getRouteMetrics(
  waypoints: Array<{ lat: number; lng: number }>
): Promise<{ distance: number; duration: number } | null> {
  if (!MAPBOX_TOKEN || waypoints.length < 2) return null;

  try {
    const coords = waypoints.map(w => `${w.lng},${w.lat}`).join(';');
    const response = await fetch(
      `https://api.mapbox.com/directions/v5/mapbox/driving/${coords}?access_token=${MAPBOX_TOKEN}&overview=false`
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.routes && data.routes.length > 0) {
      return {
        distance: data.routes[0].distance / 1000, // meters to km
        duration: data.routes[0].duration / 60 // seconds to minutes
      };
    }
    return null;
  } catch (error) {
    console.error('[Directions] Error:', error);
    return null;
  }
}

// Use Mapbox Optimization API for route optimization
async function getMapboxOptimizedRoute(
  depot: { lat: number; lng: number },
  waypoints: Array<{ id: string; lat: number; lng: number; importance: number }>
): Promise<{ orderedIds: string[]; distance: number; duration: number } | null> {
  if (!MAPBOX_TOKEN || waypoints.length === 0) return null;

  // Mapbox Optimization API supports up to 12 waypoints
  if (waypoints.length > 11) {
    console.log('[Optimization] Too many waypoints for Mapbox API, using greedy fallback');
    return null;
  }

  try {
    // Build coordinates: depot + waypoints + depot (round trip)
    const coords = [
      `${depot.lng},${depot.lat}`,
      ...waypoints.map(w => `${w.lng},${w.lat}`),
      `${depot.lng},${depot.lat}`
    ].join(';');

    const response = await fetch(
      `https://api.mapbox.com/optimized-trips/v1/mapbox/driving/${coords}?access_token=${MAPBOX_TOKEN}&roundtrip=false&source=first&destination=last`
    );

    if (!response.ok) {
      console.warn(`[Optimization] Mapbox API error: ${response.status}`);
      return null;
    }

    const data = await response.json();

    if (data.trips && data.trips.length > 0 && data.waypoints) {
      const trip = data.trips[0];
      
      // Get the optimized order from waypoint indices
      // Skip first (depot start) and last (depot end)
      const middleWaypoints = data.waypoints.slice(1, -1);
      const orderedIds = middleWaypoints
        .sort((a: any, b: any) => a.waypoint_index - b.waypoint_index)
        .map((wp: any) => {
          const originalIndex = wp.waypoint_index - 1; // -1 for depot offset
          return waypoints[originalIndex]?.id;
        })
        .filter(Boolean);

      console.log(`[Optimization] Mapbox optimized: ${trip.distance / 1000}km, ${trip.duration / 60}min`);

      return {
        orderedIds,
        distance: trip.distance / 1000,
        duration: trip.duration / 60
      };
    }

    return null;
  } catch (error) {
    console.error('[Optimization] Mapbox API error:', error);
    return null;
  }
}

async function optimizeRoute(
  customers: Customer[],
  depotAddress: string,
  algorithm: string,
  constraints?: any,
  weatherData?: any,
  supabaseClient?: any
): Promise<OptimizationResult> {
  
  // Geocode depot address
  let depotCoords = await geocodeAddress(depotAddress, supabaseClient);
  if (!depotCoords) {
    console.warn('[Optimization] Could not geocode depot, using default Rijswijk coordinates');
    depotCoords = { lat: 52.046, lng: 4.357 };
  }

  // Geocode all customer addresses in parallel
  console.log(`[Optimization] Geocoding ${customers.length} customers...`);
  const geocodeResults = await Promise.all(
    customers.map(async (customer) => {
      const coords = await geocodeAddress(customer.address, supabaseClient);
      return { customer, coords };
    })
  );

  const customersWithCoords = geocodeResults
    .filter(r => r.coords !== null)
    .map(r => ({
      ...r.customer,
      coordinates: r.coords!
    }));

  const failedGeocode = geocodeResults.filter(r => r.coords === null);
  if (failedGeocode.length > 0) {
    console.warn(`[Optimization] Failed to geocode ${failedGeocode.length} customers`);
  }

  if (customersWithCoords.length === 0) {
    throw new Error('Could not geocode any customer addresses');
  }

  let optimizedOrder: Customer[];
  let confidence = 0.7;
  let totalDistance = 0;
  let totalDuration = 0;

  // Try Mapbox Optimization API first
  const mapboxResult = await getMapboxOptimizedRoute(
    depotCoords,
    customersWithCoords.map(c => ({
      id: c.id,
      lat: c.coordinates.lat,
      lng: c.coordinates.lng,
      importance: c.importance_score
    }))
  );

  if (mapboxResult) {
    // Use Mapbox optimized order
    optimizedOrder = mapboxResult.orderedIds
      .map(id => customersWithCoords.find(c => c.id === id)!)
      .filter(Boolean);
    totalDistance = mapboxResult.distance;
    totalDuration = mapboxResult.duration;
    confidence = 0.92; // High confidence for Mapbox optimization
    console.log('[Optimization] Using Mapbox optimized route');
  } else {
    // Fallback to local algorithms
    console.log(`[Optimization] Using local ${algorithm} algorithm`);
    
    switch (algorithm) {
      case 'genetic':
        optimizedOrder = geneticAlgorithmOptimization(customersWithCoords, depotCoords, constraints);
        confidence = 0.85;
        break;
      case 'greedy':
        optimizedOrder = greedyOptimization(customersWithCoords, depotCoords, constraints);
        confidence = 0.75;
        break;
      case 'hybrid':
      default:
        optimizedOrder = hybridOptimization(customersWithCoords, depotCoords, constraints);
        confidence = 0.82;
        break;
    }

    // Calculate route metrics with Mapbox Directions API
    const routeWaypoints = [
      depotCoords,
      ...optimizedOrder.map(c => c.coordinates!),
      depotCoords
    ];
    
    const metrics = await getRouteMetrics(routeWaypoints);
    if (metrics) {
      totalDistance = metrics.distance;
      totalDuration = metrics.duration;
    } else {
      // Fallback to Haversine calculation
      totalDistance = calculateTotalDistance(optimizedOrder, depotCoords);
      totalDuration = totalDistance * 2; // Rough estimate: 2 min/km
    }
  }

  // Calculate original route metrics for comparison
  const originalWaypoints = [
    depotCoords,
    ...customersWithCoords.map(c => c.coordinates!),
    depotCoords
  ];
  
  let originalDistance = calculateTotalDistance(customersWithCoords, depotCoords);
  const originalMetrics = await getRouteMetrics(originalWaypoints);
  if (originalMetrics) {
    originalDistance = originalMetrics.distance;
  }

  // Calculate savings
  const distanceSavedKm = Math.max(0, originalDistance - totalDistance);
  const timeSavedMinutes = Math.round(distanceSavedKm * 2); // ~2 min per km
  const fuelSavedLiters = distanceSavedKm * 0.08; // ~8L/100km
  const costSavedEuros = fuelSavedLiters * 1.80; // ~€1.80 per liter

  // Weather impact adjustments
  if (weatherData) {
    if (weatherData.precipitation > 2) {
      confidence *= 0.9;
    }
    if (weatherData.windSpeed > 50) {
      confidence *= 0.95;
    }
  }

  // Add customers that couldn't be geocoded at the end
  const nonGeocodedCustomers = failedGeocode.map(r => r.customer);
  optimizedOrder = [...optimizedOrder, ...nonGeocodedCustomers];

  return {
    optimizedOrder,
    estimatedSavings: {
      timeSavedMinutes,
      distanceSavedKm: Math.round(distanceSavedKm * 100) / 100,
      fuelSavedLiters: Math.round(fuelSavedLiters * 100) / 100,
      costSavedEuros: Math.round(costSavedEuros * 100) / 100
    },
    confidence: Math.round(confidence * 100) / 100,
    algorithm: mapboxResult ? 'mapbox_optimization' : algorithm,
    totalDistance: Math.round(totalDistance * 100) / 100,
    totalDuration: Math.round(totalDuration)
  };
}

function greedyOptimization(customers: Customer[], depotCoords: { lat: number; lng: number }, constraints?: any): Customer[] {
  const optimized: Customer[] = [];
  const remaining = [...customers];
  let currentPosition = depotCoords;

  while (remaining.length > 0) {
    const maxDistance = Math.max(
      ...remaining.map(c => calculateDistance(currentPosition, c.coordinates!))
    );

    const scored = remaining.map(customer => {
      const distanceFromCurrent = calculateDistance(currentPosition, customer.coordinates!);
      const importance = (customer.importance_score || 50) / 100;
      const proximity = maxDistance > 0 ? 1 - (distanceFromCurrent / maxDistance) : 0;
      const weightedScore = (importance * 0.3) + (proximity * 0.7);
      return { customer, score: weightedScore };
    });

    scored.sort((a, b) => b.score - a.score);
    const nextCustomer = scored[0].customer;

    optimized.push(nextCustomer);
    currentPosition = nextCustomer.coordinates!;
    const index = remaining.findIndex(c => c.id === nextCustomer.id);
    remaining.splice(index, 1);
  }

  return optimized;
}

function geneticAlgorithmOptimization(customers: Customer[], depotCoords: { lat: number; lng: number }, constraints?: any): Customer[] {
  const populationSize = Math.min(20, factorial(Math.min(customers.length, 8)));
  const generations = 50;
  
  let population = generateInitialPopulation(customers, populationSize);
  
  for (let gen = 0; gen < generations; gen++) {
    const fitnessScores = population.map(individual => 
      calculateFitness(individual, depotCoords)
    );
    
    const newPopulation = [];
    for (let i = 0; i < populationSize; i++) {
      const parent1 = tournamentSelection(population, fitnessScores);
      const parent2 = tournamentSelection(population, fitnessScores);
      let offspring = crossover(parent1, parent2);
      if (Math.random() < 0.1) offspring = mutate(offspring);
      newPopulation.push(offspring);
    }
    population = newPopulation;
  }
  
  const finalFitness = population.map(individual => calculateFitness(individual, depotCoords));
  const bestIndex = finalFitness.indexOf(Math.max(...finalFitness));
  return population[bestIndex];
}

function hybridOptimization(customers: Customer[], depotCoords: { lat: number; lng: number }, constraints?: any): Customer[] {
  let result = greedyOptimization(customers, depotCoords, constraints);
  result = twoOptImprovement(result, depotCoords);
  return result;
}

function calculateDistance(point1: { lat: number; lng: number }, point2: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = (point2.lat - point1.lat) * Math.PI / 180;
  const dLng = (point2.lng - point1.lng) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(point1.lat * Math.PI / 180) * Math.cos(point2.lat * Math.PI / 180) *
    Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function calculateTotalDistance(customers: Customer[], depotCoords: { lat: number; lng: number }): number {
  let totalDistance = 0;
  let currentPos = depotCoords;
  
  for (const customer of customers) {
    if (customer.coordinates) {
      totalDistance += calculateDistance(currentPos, customer.coordinates);
      currentPos = customer.coordinates;
    }
  }
  
  totalDistance += calculateDistance(currentPos, depotCoords);
  return totalDistance;
}

function calculateFitness(customers: Customer[], depotCoords: { lat: number; lng: number }): number {
  const totalDistance = calculateTotalDistance(customers, depotCoords);
  const avgImportance = customers.reduce((sum, c) => sum + (c.importance_score || 0), 0) / customers.length;
  return avgImportance / totalDistance * 100;
}

function generateInitialPopulation(customers: Customer[], size: number): Customer[][] {
  const population = [];
  for (let i = 0; i < size; i++) {
    const shuffled = [...customers].sort(() => Math.random() - 0.5);
    population.push(shuffled);
  }
  return population;
}

function tournamentSelection(population: Customer[][], fitness: number[]): Customer[] {
  const tournamentSize = 3;
  let bestIndex = Math.floor(Math.random() * population.length);
  let bestFitness = fitness[bestIndex];
  
  for (let i = 1; i < tournamentSize; i++) {
    const index = Math.floor(Math.random() * population.length);
    if (fitness[index] > bestFitness) {
      bestIndex = index;
      bestFitness = fitness[index];
    }
  }
  return [...population[bestIndex]];
}

function crossover(parent1: Customer[], parent2: Customer[]): Customer[] {
  const start = Math.floor(Math.random() * parent1.length);
  const end = Math.floor(Math.random() * (parent1.length - start)) + start;
  
  const offspring = new Array(parent1.length);
  
  for (let i = start; i <= end; i++) {
    offspring[i] = parent1[i];
  }
  
  let parent2Index = 0;
  for (let i = 0; i < offspring.length; i++) {
    if (!offspring[i]) {
      while (offspring.includes(parent2[parent2Index])) {
        parent2Index++;
      }
      offspring[i] = parent2[parent2Index];
      parent2Index++;
    }
  }
  
  return offspring;
}

function mutate(individual: Customer[]): Customer[] {
  const mutated = [...individual];
  const i = Math.floor(Math.random() * mutated.length);
  const j = Math.floor(Math.random() * mutated.length);
  [mutated[i], mutated[j]] = [mutated[j], mutated[i]];
  return mutated;
}

function twoOptImprovement(customers: Customer[], depotCoords: { lat: number; lng: number }): Customer[] {
  let improved = [...customers];
  let bestDistance = calculateTotalDistance(improved, depotCoords);
  let foundImprovement = true;
  
  while (foundImprovement) {
    foundImprovement = false;
    
    for (let i = 0; i < improved.length - 1; i++) {
      for (let j = i + 2; j < improved.length; j++) {
        const newRoute = [...improved];
        newRoute.splice(i + 1, j - i, ...newRoute.slice(i + 1, j + 1).reverse());
        
        const newDistance = calculateTotalDistance(newRoute, depotCoords);
        if (newDistance < bestDistance) {
          improved = newRoute;
          bestDistance = newDistance;
          foundImprovement = true;
        }
      }
    }
  }
  
  return improved;
}

function factorial(n: number): number {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}
