import { useState, lazy, Suspense, useEffect } from 'react';
import { Maximize, Minimize, Rotate3D, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Property3DImageDTO as Render } from '../../services/propertiesApi';
import { useLocale } from '../../locale';
const Panorama = lazy(() => import('./Panorama'));
export function Property3DGallery({
  renders,
  propertyTitle,
}: {
  renders: Render[];
  propertyTitle: string;
}) {
  const { t } = useLocale();
  const [selected, select] = useState(renders[0]),
    [full, expand] = useState(false);
  const rooms = Array.from(new Set(renders.map((r) => r.room_type)));
  const angles = renders.filter((r) => r.room_type === selected.room_type);
  const angle = (n: number) =>
    select(angles[(angles.indexOf(selected) + n + angles.length) % angles.length]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false);
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, []);
  return (
    <section
      className={
        'bg-slate-950 text-white overflow-hidden flex flex-col ' +
        (full ? 'fixed inset-0 z-50' : 'rounded-2xl')
      }
    >
      <div className={'relative ' + (full ? 'grow min-h-0' : 'h-[320px] md:h-[520px]')}>
        {selected.is_360_panorama ? (
          <Suspense fallback="…">
            <Panorama
              key={selected.id}
              render={selected}
              go={(spot) => {
                const dest =
                  renders.find((r) => r.id === spot.target_render_id) ||
                  renders.find((r) => r.is_360_panorama && r.room_type === spot.target_room_type) ||
                  renders.find((r) => r.room_type === spot.target_room_type);
                if (dest) select(dest);
              }}
            />
          </Suspense>
        ) : (
          <img
            className="w-full h-full object-cover"
            src={selected.image}
            alt={propertyTitle + ' ' + selected.camera_angle}
          />
        )}
        <button
          className="absolute top-4 right-4 p-3 z-10 rounded-full bg-black/60"
          aria-label={t('Fullscreen')}
          onClick={() => expand(!full)}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
        {!selected.is_360_panorama && angles.length > 1 && (
          <>
            <button
              className="absolute left-3 top-1/2 rounded-full bg-black/50 p-2"
              aria-label={t('Previous view')}
              onClick={() => angle(-1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="absolute right-3 top-1/2 rounded-full bg-black/50 p-2"
              aria-label={t('Next view')}
              onClick={() => angle(1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
        <span className="absolute bottom-3 left-3 p-2 bg-black/60 rounded-lg text-xs pointer-events-none">
          {t(selected.room_type)} · {selected.camera_angle} · {selected.render_engine}
        </span>
      </div>
      <div className="line justify-between p-4">
        <div className="line">
          {rooms.map((room) => (
            <button
              key={room}
              className={
                'text-sm px-3 py-2 rounded-lg ' +
                (selected.room_type === room ? 'bg-booking-blue-light' : 'bg-white/10')
              }
              onClick={() =>
                select(
                  renders.find(
                    (r) => r.room_type === room && r.is_360_panorama === selected.is_360_panorama,
                  ) || renders.find((r) => r.room_type === room)!,
                )
              }
            >
              {t(room)}
            </button>
          ))}
        </div>
        <div className="line">
          {angles.map((r) => (
            <button
              key={r.id}
              className={
                'overflow-hidden rounded-lg border-2 ' +
                (selected.id === r.id ? 'border-booking-yellow' : 'border-transparent')
              }
              onClick={() => select(r)}
            >
              {r.is_360_panorama ? (
                <span className="line gap-1 p-2 text-booking-yellow">
                  <Rotate3D size={18} />
                  360°
                </span>
              ) : (
                <img
                  className="w-16 h-10 object-cover"
                  loading="lazy"
                  decoding="async"
                  alt={r.camera_angle}
                  src={r.image}
                />
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
