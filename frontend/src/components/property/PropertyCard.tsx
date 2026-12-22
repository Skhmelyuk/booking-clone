import { Link } from 'react-router-dom';
import { Box, MapPin, Star } from 'lucide-react';
import { useLocale } from '../../locale';
import type { PropertyItemDTO } from '../../services/propertiesApi';
export default function PropertyCard({
  property: p,
  query = '',
  hover,
}: {
  property: PropertyItemDTO;
  query?: string;
  hover?: (id: string) => void;
}) {
  const { t, money } = useLocale();
  return (
    <Link
      to={'/properties/' + p.id + query}
      onMouseEnter={() => hover?.(p.id)}
      onMouseLeave={() => hover?.('')}
      className="bg-white overflow-hidden rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg transition block"
    >
      <div className="relative bg-slate-200">
        {p.cover_image ? (
          <img
            loading="lazy"
            decoding="async"
            className="aspect-[16/9] w-full object-cover"
            src={p.cover_image}
            alt={p.title}
          />
        ) : (
          <div className="aspect-[16/9] grid place-content-center">
            <Box size={56} />
          </div>
        )}
        {p.has_3d && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-3 py-1 font-semibold text-xs text-white">
            <Box size={14} />
            {t('3D tour')}
          </span>
        )}
      </div>
      <div className="p-4 space-y-2">
        <div className="flex justify-between gap-2">
          <h3 className="font-bold leading-snug">{p.title}</h3>
          <strong className="flex gap-1 text-sm items-start">
            <Star size={16} fill="#febb02" stroke="none" />
            {Number(p.rating_avg) || '—'}
          </strong>
        </div>
        <p className="sub flex gap-1">
          <MapPin size={15} />
          {t(p.location.city)}, {t(p.location.country)}
        </p>
        <p className="sub truncate">
          {p.amenities
            .slice(0, 3)
            .map((a) => t(a.name))
            .join(' · ')}
        </p>
        <div className="line justify-between border-t pt-3">
          <span className="sub">
            {t('Guests')} · {p.max_guests}
          </span>
          <span>
            <b>{money(p.price_per_night)}</b> / {t('night')}
          </span>
        </div>
      </div>
    </Link>
  );
}
