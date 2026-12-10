import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Layers, Maximize2, Minimize2 } from 'lucide-react';
import type { Property3DImageDTO } from '../../services/propertiesApi';
import { Badge3D } from '../ui/Badge3D';

interface Property3DGalleryProps {
  renders: Property3DImageDTO[];
  propertyTitle: string;
}

const ROOM_NAMES_MAP: Record<string, string> = {
  LIVING_ROOM: 'Вітальня',
  BEDROOM: 'Спальня',
  KITCHEN: 'Кухня',
  BATHROOM: 'Ванна кімната',
  TERRACE: 'Тераса',
};

export const Property3DGallery: React.FC<Property3DGalleryProps> = ({ renders, propertyTitle }) => {
  const rooms = useMemo(() => {
    const map = new Map<string, Property3DImageDTO[]>();
    renders.forEach((item) => {
      const list = map.get(item.room_type) || [];
      list.push(item);
      map.set(item.room_type, list);
    });
    return Array.from(map.entries());
  }, [renders]);

  const [activeRoomType, setActiveRoomType] = useState<string>(rooms[0]?.[0] || '');
  const [activeRenderIndex, setActiveRenderIndex] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    if (rooms.length > 0 && !rooms.some(([key]) => key === activeRoomType)) {
      setActiveRoomType(rooms[0][0]);
      setActiveRenderIndex(0);
    }
  }, [rooms, activeRoomType]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  if (!renders || renders.length === 0) {
    return null;
  }

  const activeRoomRenders = renders.filter((r) => r.room_type === activeRoomType);
  const currentRender = activeRoomRenders[activeRenderIndex] || activeRoomRenders[0] || renders[0];

  const handleRoomChange = (roomType: string) => {
    setActiveRoomType(roomType);
    setActiveRenderIndex(0);
  };

  const handlePrev = () => {
    if (activeRoomRenders.length === 0) return;
    setActiveRenderIndex((prev) => (prev - 1 + activeRoomRenders.length) % activeRoomRenders.length);
  };

  const handleNext = () => {
    if (activeRoomRenders.length === 0) return;
    setActiveRenderIndex((prev) => (prev + 1) % activeRoomRenders.length);
  };

  return (
    <div
      className={`relative overflow-hidden bg-gray-900 shadow-xl transition-all ${
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col justify-between rounded-none'
          : 'w-full rounded-2xl'
      }`}
    >
      {/* Верхня панель управління */}
      <div className="pointer-events-none absolute left-4 right-4 top-4 z-10 flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <Badge3D />
          <span className="hidden rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white/95 backdrop-blur-md sm:inline-block">
            3D-візуалізація інтер&apos;єру • {currentRender?.render_engine || 'Corona'} (3ds Max)
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsFullscreen((prev) => !prev)}
          className="pointer-events-auto rounded-full bg-black/60 p-2 text-white shadow backdrop-blur-md transition hover:bg-black/80"
          title={isFullscreen ? 'Вийти з повноекранного режиму' : 'Повноекранний режим'}
          aria-label="Повноекранний перегляд 3D"
        >
          {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Зона рендеру */}
      <div
        className={`relative flex w-full items-center justify-center overflow-hidden bg-black ${
          isFullscreen ? 'flex-1' : 'h-[320px] sm:h-[440px] md:h-[520px]'
        }`}
      >
        {currentRender && (
          <img
            key={currentRender.id}
            src={currentRender.image}
            alt={`${propertyTitle} — ${currentRender.camera_angle}`}
            className="h-full w-full object-cover transition-opacity duration-500 ease-in-out"
          />
        )}

        {activeRoomRenders.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white backdrop-blur transition hover:bg-black/75"
              aria-label="Попередній ракурс"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white backdrop-blur transition hover:bg-black/75"
              aria-label="Наступний ракурс"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        <div className="pointer-events-none absolute bottom-4 left-4 z-10">
          <span className="flex items-center gap-1.5 rounded-lg bg-black/65 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md sm:text-sm">
            <Eye className="h-4 w-4 text-booking-yellow" />
            Ракурс: {currentRender?.camera_angle || 'Панорама'}
          </span>
        </div>
      </div>

      {/* Панель перемикання кімнат і ракурсів */}
      <div className="flex flex-col items-start justify-between gap-3 bg-gray-950 p-4 sm:flex-row sm:items-center">
        <div className="flex w-full items-center gap-1.5 overflow-x-auto pb-1 sm:w-auto sm:pb-0">
          <Layers className="mr-1 h-4 w-4 flex-shrink-0 text-gray-400" />
          {rooms.map(([roomKey, roomItems]) => (
            <button
              type="button"
              key={roomKey}
              onClick={() => handleRoomChange(roomKey)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeRoomType === roomKey
                  ? 'bg-booking-blue-light text-white shadow'
                  : 'bg-white/10 text-gray-300 hover:bg-white/20'
              }`}
            >
              {ROOM_NAMES_MAP[roomKey] || roomKey} ({roomItems.length})
            </button>
          ))}
        </div>

        <div className="flex w-full items-center justify-start gap-2 overflow-x-auto sm:w-auto sm:justify-end">
          {activeRoomRenders.map((item, idx) => (
            <button
              type="button"
              key={item.id}
              onClick={() => setActiveRenderIndex(idx)}
              className={`relative h-11 w-16 flex-shrink-0 overflow-hidden rounded-md border-2 transition ${
                activeRenderIndex === idx
                  ? 'scale-105 border-booking-yellow shadow-md'
                  : 'border-transparent opacity-65 hover:opacity-100'
              }`}
              title={item.camera_angle}
            >
              <img src={item.image} alt={item.camera_angle} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
