import { nominatimLimiter } from './rateLimiter';
import { supabase } from '@/integrations/supabase/client';
import { geocodeAddressMapbox } from './mapboxGeocoding';
import { logger } from '@/utils/logger';

/**
 * Geocode an address - uses Mapbox if available, falls back to Nominatim
 */
export const geocodeAddress = async (address: string): Promise<{ lat: number; lng: number } | null> => {
  // Try Mapbox first (faster and more reliable)
  const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN;
  if (mapboxToken) {
    const result = await geocodeAddressMapbox(address);
    if (result) return result;
  }
  
  // Fallback to Nominatim
  return nominatimLimiter.enqueue(async () => {
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`);
      
      if (response.status === 429) {
        logger.warn('[Geocoding] Rate limit bereikt voor geocodeAddress');
        return null;
      }
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon)
        };
      }
      return null;
    } catch (error) {
      console.error('Geocoding error:', error);
      return null;
    }
  });
};

export const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

export const reverseGeocode = async (lat: number, lng: number): Promise<string | null> => {
  // Round coordinates to 5 decimals for cache lookup (~1 meter precision)
  const roundedLat = Math.round(lat * 100000) / 100000;
  const roundedLng = Math.round(lng * 100000) / 100000;
  
  // Check cache first
  try {
    const { data: cached, error } = await supabase
      .from('geocoding_cache')
      .select('address')
      .eq('latitude', roundedLat)
      .eq('longitude', roundedLng)
      .maybeSingle();
    
    if (!error && cached) {
      logger.log('[Geocoding] Cache hit voor', roundedLat, roundedLng);
      return cached.address;
    }
  } catch (error) {
    logger.warn('[Geocoding] Cache lookup failed, fallback naar API:', error);
  }
  
  // Cache miss - fetch from API
  return nominatimLimiter.enqueue(async () => {
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
      
      if (response.status === 429) {
        logger.warn('[Geocoding] Rate limit bereikt voor reverseGeocode');
        return null;
      }
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data && data.display_name) {
        // Extract relevant parts for a clean address
        const address = data.address;
        let formattedAddress = data.display_name;
        
        if (address) {
          // Build a clean address string
          const parts = [];
          if (address.house_number && address.road) {
            parts.push(`${address.road} ${address.house_number}`);
          } else if (address.road) {
            parts.push(address.road);
          }
          if (address.city || address.town || address.village) {
            parts.push(address.city || address.town || address.village);
          }
          formattedAddress = parts.join(', ') || data.display_name;
        }
        
        // Save to cache (fire and forget, no await to keep it fast)
        try {
          void supabase
            .from('geocoding_cache')
            .insert({
              latitude: roundedLat,
              longitude: roundedLng,
              address: formattedAddress
            });
          logger.log('[Geocoding] Caching:', roundedLat, roundedLng);
        } catch (err) {
          logger.warn('[Geocoding] Cache save failed:', err);
        }
        
        return formattedAddress;
      }
      return null;
    } catch (error) {
      console.error('Reverse geocoding error:', error);
      return null;
    }
  });
};

export const sortCustomersByGeographicFlow = async (
  customers: any[], 
  depotCoords: { lat: number; lng: number }
): Promise<any[]> => {
  // Geocode alle klanten
  const customersWithCoords = await Promise.all(
    customers.map(async (customer) => {
      const coords = await geocodeAddress(customer.address);
      const distance = coords 
        ? calculateDistance(depotCoords.lat, depotCoords.lng, coords.lat, coords.lng) 
        : Infinity;
      return {
        ...customer,
        coords,
        distanceFromStart: distance
      };
    })
  );

  // Nearest neighbor met importance weighting
  const optimizedRoute: any[] = [];
  const remaining = [...customersWithCoords];
  let currentPosition = depotCoords;

  while (remaining.length > 0) {
    // Vind max afstand voor normalisatie
    const maxDistance = Math.max(
      ...remaining.map(c => 
        c.coords ? calculateDistance(currentPosition.lat, currentPosition.lng, c.coords.lat, c.coords.lng) : Infinity
      )
    );

    // Bereken gewogen score voor elke resterende klant
    const scored = remaining.map(customer => {
      if (!customer.coords) return { customer, score: -Infinity };

      const distanceFromCurrent = calculateDistance(
        currentPosition.lat, 
        currentPosition.lng, 
        customer.coords.lat, 
        customer.coords.lng
      );

      const importance = (customer.importance_score || 50) / 100; // 0-1 scale
      const proximity = maxDistance > 0 ? 1 - (distanceFromCurrent / maxDistance) : 0; // 0-1 scale

      // 30% importance, 70% proximity (onderweg liggen weegt zwaarder)
      const weightedScore = (importance * 0.3) + (proximity * 0.7);

      return { customer, score: weightedScore };
    });

    // Kies de klant met hoogste gewogen score
    scored.sort((a, b) => b.score - a.score);
    const nextCustomer = scored[0].customer;

    optimizedRoute.push(nextCustomer);
    
    // Update huidige positie en verwijder uit remaining
    currentPosition = nextCustomer.coords;
    const index = remaining.findIndex(c => c.id === nextCustomer.id);
    remaining.splice(index, 1);
  }

  return optimizedRoute;
};
