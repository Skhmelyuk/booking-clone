import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { feature } from 'topojson-client';
import atlas from 'world-atlas/countries-110m.json';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PropertyItemDTO } from '../../services/propertiesApi';
import { useLocale } from '../../locale';
import type { Topology, GeometryCollection } from 'topojson-specification';
const land = feature(
  atlas as unknown as Topology,
  atlas.objects.countries as unknown as GeometryCollection,
);
export default function PropertyMap({
  items,
  onMove,
  hover,
  query,
}: {
  items: PropertyItemDTO[];
  onMove: (bounds: L.LatLngBounds) => void;
  hover: string;
  query: string;
}) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<L.Map>(),
    move = useRef(onMove);
  move.current = onMove;
  const { money, t } = useLocale();
  const navigate = useNavigate();
  const fitting = useRef(false);
  useEffect(() => {
    if (!container.current) return;
    const view = L.map(container.current, { minZoom: 2, maxZoom: 16, worldCopyJump: true }).setView(
      [48, 20],
      4,
    );
    map.current = view;
    L.geoJSON(land, {
      style: { color: '#abbdb5', weight: 1, fillColor: '#eff3e6', fillOpacity: 1 },
      interactive: false,
      attribution: 'Natural Earth',
    }).addTo(view);
    let timer: number;
    const moved = () => {
      if (fitting.current) return;
      clearTimeout(timer);
      timer = window.setTimeout(() => move.current(view.getBounds()), 400);
    };
    view.on('moveend', moved);
    return () => {
      clearTimeout(timer);
      view.remove();
      map.current = undefined;
    };
  }, []);
  useEffect(() => {
    if (new URLSearchParams(query).has('lat_min')) return;
    const view = map.current!;
    fitting.current = true;
    const fit = items
      .filter((i) => i.latitude != null && i.longitude != null)
      .map((i) => L.latLng(+i.latitude!, +i.longitude!));
    if (fit.length)
      view.fitBounds(L.latLngBounds(fit), { animate: false, maxZoom: 14, padding: [50, 55] });
    fitting.current = false;
  }, [items, query]);
  useEffect(() => {
    const layer = L.layerGroup().addTo(map.current!);
    for (const item of items) {
      if (item.latitude == null || item.longitude == null) continue;
      const label = document.createElement('span');
      label.textContent = t(item.location.city) + ' · ' + money(item.price_per_night);
      label.className =
        'block w-max rounded-full px-3 py-1 shadow-md font-bold -translate-x-1/2 ' +
        (hover === item.id ? 'bg-booking-blue text-white' : 'bg-white text-slate-900');
      const marker = L.marker([+item.latitude, +item.longitude], {
        title: item.title,
        zIndexOffset: hover === item.id ? 2000 : 0,
        icon: L.divIcon({ className: '', html: label }),
      }).addTo(layer);
      marker.on('click', () => navigate('/properties/' + item.id + query));
    }
    return () => {
      layer.remove();
    };
  }, [items, hover, query, money, t, navigate]);
  return (
    <div ref={container} className="relative z-0 rounded-2xl border h-[52vh] xl:h-[75vh] bg-sky-100" />
  );
}
