import { useEffect, useRef, useState } from 'react';
import 'pannellum/build/pannellum.css';
import type { Property3DImageDTO as Render } from '../../services/propertiesApi';
import { useLocale } from '../../locale';
export default function Panorama({
  render,
  go,
}: {
  render: Render;
  go: (spot: Render['hotspots'][number]) => void;
}) {
  const { t } = useLocale();
  const ref = useRef<HTMLDivElement>(null),
    next = useRef(go);
  next.current = go;
  const [error, fail] = useState(false);
  useEffect(() => {
    let live = true;
    let viewer: { destroy: () => void; on: (type: string, fn: () => void) => void } | undefined;
    import('pannellum')
      .then(() => {
        if (!live || !ref.current) return;
        if (!document.createElement('canvas').getContext('webgl')) {
          fail(true);
          return;
        }
        viewer = window.pannellum.viewer(ref.current, {
          type: 'equirectangular',
          autoLoad: true,
          panorama: render.image,
          escapeHTML: true,
          showFullscreenCtrl: false,
          hotSpots: render.hotspots.map((spot) => ({
            pitch: spot.pitch,
            yaw: spot.yaw,
            type: 'info',
            text: t(spot.label),
            clickHandlerFunc: () => next.current(spot),
          })),
        });
        viewer.on('error', () => fail(true));
      })
      .catch(() => fail(true));
    return () => {
      live = false;
      viewer?.destroy();
    };
  }, [render, t]);
  return error ? (
    <>
      <img src={render.image} className="w-full" alt="360°" />
      <p className="absolute bottom-12 bg-white p-2">{t('Panorama unavailable')}</p>
    </>
  ) : (
    <div className="w-full h-full" ref={ref} />
  );
}
