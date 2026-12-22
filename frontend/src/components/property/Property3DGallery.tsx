import { useState, lazy, Suspense, useEffect } from 'react';
import {
  Maximize,
  Minimize,
  Rotate3D,
  ChevronLeft,
  ChevronRight,
  Images,
  ExternalLink,
  Box,
} from 'lucide-react';
import { photo } from './media';
import type { PropertyDetailDTO } from '../../services/propertiesApi';
import { useLocale } from '../../locale';
const Panorama = lazy(() => import('./Panorama'));

export function Property3DGallery({ property }: { property: PropertyDetailDTO }) {
  const { t } = useLocale();
  const renders = property.images_3d;
  const pictures = [...property.images].sort((a, b) => Number(b.is_cover) - Number(a.is_cover));
  const rooms = Array.from(new Set(renders.map((r) => r.room_type)));
  const [id, select] = useState(pictures[0]?.id ?? renders[0]?.id);
  const [full, expand] = useState(false);
  const selected = renders.find((r) => r.id === id);
  const picture = pictures.find((p) => p.id === id);
  const angles = selected
    ? renders.filter((r) => r.room_type === selected.room_type && !r.is_360_panorama)
    : pictures;
  // Keep every tour accessible, including alternate panoramas of a single room.
  const tours = renders.filter((r) => r.is_360_panorama && r.room_type === selected?.room_type);
  const panorama = tours[0] || renders.find((r) => r.is_360_panorama);
  const step = (offset: number) => {
    const i = angles.findIndex((r) => r.id === id);
    if (angles.length) select(angles[(i + offset + angles.length) % angles.length].id);
  };
  const source = selected?.image || photo(picture?.image);
  useEffect(() => {
    if (!full) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false);
    };
    document.addEventListener('keydown', esc);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', esc);
    };
  }, [full]);
  return (
    <section className={'gallery ' + (full ? 'expanded' : '')}>
      <div className="gallery-view">
        {selected?.is_360_panorama ? (
          <Suspense fallback="…">
            <Panorama
              key={id}
              render={selected}
              go={(spot) => {
                const dest =
                  renders.find((r) => r.id === spot.target_render_id) ||
                  renders.find((r) => r.is_360_panorama && r.room_type === spot.target_room_type) ||
                  renders.find((r) => r.room_type === spot.target_room_type);
                if (dest) select(dest.id);
              }}
            />
          </Suspense>
        ) : (
          source && <img className="h-full w-full" src={source} alt={property.title} />
        )}
        <div className="line absolute top-4 right-4 z-10">
          {source && !selected?.is_360_panorama && (
            <a
              className="glass"
              href={source}
              target="_blank"
              rel="noreferrer"
              aria-label={t('Open image')}
            >
              <ExternalLink size={19} />
            </a>
          )}
          <button
            className="glass"
            aria-label={full ? t('Close') : t('Fullscreen')}
            onClick={() => expand(!full)}
          >
            {full ? <Minimize size={20} /> : <Maximize size={20} />}
          </button>
        </div>
        {!selected?.is_360_panorama && angles.length > 1 && (
          <>
            <button
              className="glass absolute left-4 top-1/2 -translate-y-1/2"
              aria-label={t('Previous view')}
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="glass absolute right-4 top-1/2 -translate-y-1/2"
              aria-label={t('Next view')}
              onClick={() => step(1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
        {selected && (
          <span className="gallery-label">
            {t(selected.room_type)} · {selected.camera_angle} · {selected.render_engine}
          </span>
        )}
      </div>
      <div className="gallery-controls line justify-between">
        <div className="line">
          {pictures.length > 0 && (
            <button className="chip" aria-pressed={!!picture} onClick={() => select(pictures[0].id)}>
              <Images size={17} />
              {t('Photo')}
            </button>
          )}
          {rooms.map((room) => (
            <button
              key={room}
              className="chip"
              aria-pressed={selected?.room_type === room}
              onClick={() =>
                select(
                  (
                    renders.find(
                      (r) => r.room_type === room && r.is_360_panorama === !!selected?.is_360_panorama,
                    ) || renders.find((r) => r.room_type === room)!
                  ).id,
                )
              }
            >
              <Box size={17} />
              {t(room)}
            </button>
          ))}
          {tours.length > 1
            ? tours.map((tour, index) => (
                <button
                  key={tour.id}
                  className="chip panorama"
                  aria-pressed={id === tour.id}
                  title={tour.camera_angle}
                  onClick={() => select(tour.id)}
                >
                  <Rotate3D size={19} /> 360° · {index + 1}
                </button>
              ))
            : panorama && (
                <button
                  className="chip panorama"
                  aria-pressed={!!selected?.is_360_panorama}
                  onClick={() => select(panorama.id)}
                >
                  <Rotate3D size={19} />
                  360°
                </button>
              )}
        </div>
        <div className="line angles">
          {angles.map((r, i) => (
            <button key={r.id} aria-pressed={r.id === id} onClick={() => select(r.id)}>
              <img
                src={photo(r.image)!}
                loading="lazy"
                alt={'camera_angle' in r ? r.camera_angle : t('View') + ' ' + (i + 1)}
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
