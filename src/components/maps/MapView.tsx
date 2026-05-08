import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';

interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
  color?: string;
  popup?: string;
  icon?: 'truck' | 'garage' | 'default';
}

interface MapViewProps {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  height?: string;
  className?: string;
}

export const MapView = ({ markers, center, zoom = 12, height = '500px', className = '' }: MapViewProps) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const [mapboxToken, setMapboxToken] = useState<string>('');
  const [needsToken, setNeedsToken] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    // Try to get token from environment
    const envToken = import.meta.env.VITE_MAPBOX_TOKEN;
    if (envToken) {
      setMapboxToken(envToken);
    } else {
      setNeedsToken(true);
    }
  }, []);

  useEffect(() => {
    if (!mapContainer.current || !mapboxToken) return;

    // Reset error state
    setMapError(null);

    try {
      // Initialize map
      mapboxgl.accessToken = mapboxToken;
      
      // Calculate center from markers if not provided
      const mapCenter = center || (markers.length > 0 
        ? [markers[0].longitude, markers[0].latitude] as [number, number]
        : [4.9, 52.3] as [number, number]); // Default to Netherlands

      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: mapCenter,
        zoom: zoom,
      });

      // Error handling voor Mapbox API
      map.current.on('error', (e: any) => {
        console.error('[MapView] Mapbox error:', e);
        
        const errorMsg = e.error?.message || '';
        
        if (errorMsg.includes('429') || errorMsg.toLowerCase().includes('rate limit')) {
          setMapError('Mapbox rate limit bereikt. Probeer later opnieuw.');
        } else if (errorMsg.includes('401') || errorMsg.toLowerCase().includes('unauthorized')) {
          setMapError('Ongeldige Mapbox token. Controleer je API key.');
        } else {
          setMapError('Kaart kan niet geladen worden. Controleer je internetverbinding.');
        }
      });

      // Add navigation controls
      map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

      // Helper function to create custom marker elements
      const createIconCircle = (bg: string, size: number, svgPaths: string[], svgSize: number): HTMLDivElement => {
        const wrapper = document.createElement('div');
        Object.assign(wrapper.style, {
          background: bg, borderRadius: '50%', width: `${size}px`, height: `${size}px`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: '3px solid white', boxShadow: '0 3px 10px rgba(0,0,0,0.35)',
        });
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', String(svgSize));
        svg.setAttribute('height', String(svgSize));
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'white');
        svg.setAttribute('stroke-width', '2');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svgPaths.forEach(d => {
          const tag = d.startsWith('cx:') ? 'circle' : d.startsWith('points:') ? 'polyline' : 'path';
          const child = document.createElementNS('http://www.w3.org/2000/svg', tag);
          if (tag === 'circle') {
            const [cx, cy, r] = d.replace('cx:', '').split(',');
            child.setAttribute('cx', cx); child.setAttribute('cy', cy); child.setAttribute('r', r);
          } else if (tag === 'polyline') {
            child.setAttribute('points', d.replace('points:', ''));
          } else {
            child.setAttribute('d', d);
          }
          svg.appendChild(child);
        });
        wrapper.appendChild(svg);
        return wrapper;
      };

      const createMarkerElement = (marker: MapMarker): HTMLElement => {
        const el = document.createElement('div');
        el.className = 'custom-marker';
        el.style.cursor = 'pointer';

        if (marker.icon === 'truck') {
          el.appendChild(createIconCircle('#3b82f6', 44, [
            'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2',
            'M15 18H9',
            'M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14',
            'cx:17,18,2',
            'cx:7,18,2',
          ], 26));
        } else if (marker.icon === 'garage') {
          el.appendChild(createIconCircle('#f59e0b', 40, [
            'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
            'points:9 22 9 12 15 12 15 22',
          ], 22));
        } else {
          el.style.backgroundColor = marker.color || '#3b82f6';
          el.style.width = '30px';
          el.style.height = '30px';
          el.style.borderRadius = '50%';
          el.style.border = '3px solid white';
          el.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
        }

        return el;
      };

      // Add markers
      markers.forEach((marker) => {
        const el = createMarkerElement(marker);

        const mapMarker = new mapboxgl.Marker(el)
          .setLngLat([marker.longitude, marker.latitude])
          .addTo(map.current!);

        // Build popup safely using DOM APIs to prevent XSS
        const container = document.createElement('div');
        container.style.padding = '8px';
        const strong = document.createElement('strong');
        strong.textContent = marker.label;
        container.appendChild(strong);
        if (marker.popup) {
          const p = document.createElement('p');
          p.style.margin = '4px 0 0 0';
          p.style.fontSize = '12px';
          p.style.color = '#666';
          p.textContent = marker.popup;
          container.appendChild(p);
        }
        const popup = new mapboxgl.Popup({ offset: 25 }).setDOMContent(container);
        mapMarker.setPopup(popup);

        markersRef.current.push(mapMarker);
      });

      // Fit bounds if multiple markers
      if (markers.length > 1) {
        const bounds = new mapboxgl.LngLatBounds();
        markers.forEach(marker => {
          bounds.extend([marker.longitude, marker.latitude]);
        });
        map.current.fitBounds(bounds, { padding: 50 });
      }

    } catch (error) {
      console.error('Error initializing map:', error);
      setMapError('Kaart initialisatie mislukt. Controleer je Mapbox token.');
    }

    // Cleanup
    return () => {
      markersRef.current.forEach(marker => marker.remove());
      markersRef.current = [];
      map.current?.remove();
    };
  }, [markers, mapboxToken, center, zoom]);

  if (mapError) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{mapError}</AlertDescription>
          </Alert>
          <Button onClick={() => window.location.reload()} className="w-full">
            Opnieuw proberen
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (needsToken && !mapboxToken) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <Alert className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Mapbox token is vereist voor kaart weergave. Voer je token hieronder in of voeg VITE_MAPBOX_TOKEN toe aan je environment variabelen.
              <br />
              <a 
                href="https://account.mapbox.com/access-tokens/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Haal je token op bij Mapbox →
              </a>
            </AlertDescription>
          </Alert>
          <div className="space-y-2">
            <Label htmlFor="mapbox-token">Mapbox Token (tijdelijk)</Label>
            <Input
              id="mapbox-token"
              type="text"
              placeholder="pk.eyJ..."
              value={mapboxToken}
              onChange={(e) => {
                setMapboxToken(e.target.value);
                if (e.target.value) {
                  setNeedsToken(false);
                }
              }}
            />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div 
      ref={mapContainer} 
      className={`rounded-lg shadow-lg ${className}`}
      style={{ height }} 
    />
  );
};
