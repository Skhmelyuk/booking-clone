import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LocationDTO } from '../../services/propertiesApi';
import { land } from '../search/land';
import { useLocale } from '../../locale';

export default function LocationPicker({
  locations,
  point,
  onPick,
}: {
  locations: LocationDTO[];
  point: [number, number];
  onPick: (lat: number, lng: number, id?: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    handler = useRef(onPick),
    view = useRef<L.Map>(),
    pin = useRef<L.CircleMarker>();
  const { t } = useLocale();
  handler.current = onPick;
  useEffect(() => {
    const map = L.map(ref.current!, { minZoom: 2, maxZoom: 14 }).setView([48, 25], 5);
    view.current = map;
    L.geoJSON(land, {
      interactive: false,
      style: { color: '#afc3b6', weight: 1, fillColor: '#ebeedd', fillOpacity: 1 },
      attribution: 'Natural Earth',
    }).addTo(map);
    for (const loc of locations) {
      if (loc.latitude == null || loc.longitude == null) continue;
      const text = document.createElement('span');
      text.textContent = t(loc.city);
      L.circleMarker([+loc.latitude, +loc.longitude], {
        radius: 5,
        weight: 2,
        color: '#fff',
        fillColor: '#345f83',
        fillOpacity: 1,
        bubblingMouseEvents: false,
      })
        .bindTooltip(text, { permanent: true, direction: 'top', interactive: true })
        .on('click', () => handler.current(+loc.latitude!, +loc.longitude!, loc.id))
        .addTo(map);
    }
    map.on('click', ({ latlng }) => {
      if (Math.abs(latlng.lat) <= 90) handler.current(latlng.lat, latlng.wrap().lng);
    });
    pin.current = L.circleMarker(map.getCenter(), {
      radius: 9,
      color: 'white',
      weight: 3,
      fillColor: '#bd593c',
      fillOpacity: 1,
      interactive: false,
    }).addTo(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      map.remove();
    };
  }, [locations, t]);
  const [lat, lng] = point;
  useEffect(() => {
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      pin.current?.setLatLng([lat, lng]);
      view.current?.panTo([lat, lng], { animate: false });
    }
  }, [lat, lng, locations, t]);
  return <div className="pin-map" aria-label={t('Map')} ref={ref} />;
}
