import { Link } from 'react-router-dom';
import { Box, MapPin, Heart, Star } from 'lucide-react';
import { useLocale } from '../../locale';
import { useAuth } from '../../context/AuthContext';
import { cabinetApi } from '../../services/cabinetApi';
import { useEffect, useState } from 'react';
import type { PropertyItemDTO } from '../../services/propertiesApi';
import { photo } from './media';

// Cards in the same gallery share a single request for the current account.
let favoriteList: Promise<Set<string>> | undefined;
let favoriteUser: string | undefined;
export function resetFavorites() {
  favoriteList = undefined;
}
export default function PropertyCard({
  property: p,
  query = '',
  hover,
  onRemove,
}: {
  property: PropertyItemDTO;
  query?: string;
  hover?: (id: string) => void;
  onRemove?: () => void;
}) {
  const { t, money } = useLocale(),
    { user } = useAuth();
  const [saved, mark] = useState(!!onRemove),
    [busy, wait] = useState(false),
    [failed, error] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!user) {
      mark(false);
      resetFavorites();
    }
    if (user && !onRemove) {
      if (user.id !== favoriteUser) {
        favoriteUser = user.id;
        resetFavorites();
      }
      favoriteList ??= cabinetApi.getFavorites().then((items) => new Set(items.map((item) => item.id)));
      favoriteList
        .then((ids) => {
          if (alive) mark(ids.has(p.id));
        })
        .catch(resetFavorites);
    }
    return () => {
      alive = false;
    };
  }, [user?.id, p.id, onRemove]);
  const toggle = async () => {
    if (!user) {
      window.dispatchEvent(new Event('login'));
      return;
    }
    wait(true);
    error(false);
    try {
      await cabinetApi.toggleFavorite(p.id, saved);
      resetFavorites();
      mark(!saved);
      if (saved) onRemove?.();
    } catch {
      error(true);
    } finally {
      wait(false);
    }
  };
  return (
    <article className="stay-card" onMouseEnter={() => hover?.(p.id)} onMouseLeave={() => hover?.('')}>
      <Link to={'/properties/' + p.id + query}>
        <div className="cover">
          {p.cover_image ? (
            <img loading="lazy" decoding="async" src={photo(p.cover_image)!} alt="" />
          ) : (
            <Box size={46} />
          )}
          {p.has_3d && (
            <span className="tour-badge">
              <Box size={16} />
              {t('3D tour')}
            </span>
          )}
        </div>
        <div className="card-copy">
          <div className="card-line">
            <span>
              <MapPin size={15} />
              {t(p.location.city)}, {t(p.location.country)}
            </span>
            {Number(p.rating_avg) > 0 && (
              <strong>
                <Star size={15} />
                {Number(p.rating_avg).toFixed(1)}
              </strong>
            )}
          </div>
          <h3>{p.title}</h3>
          <div className="sub truncate">
            {t('Guests')} {p.max_guests} · {t('Bedrooms')} {p.bedrooms_count} ·{' '}
            {p.amenities
              .slice(0, 2)
              .map((a) => t(a.name))
              .join(' · ')}
          </div>
          <div className="night-price">
            <strong>{money(p.price_per_night)}</strong> / {t('night')}
          </div>
        </div>
      </Link>
      <button
        disabled={busy}
        onClick={toggle}
        className="heart"
        aria-pressed={saved}
        aria-label={t(saved ? 'Remove from favorites' : 'Add to favorites') + ' · ' + p.title}
      >
        <Heart size={20} fill={saved ? 'currentColor' : 'none'} />
      </button>
      {failed && (
        <p className="notice" role="alert">
          {t('Request failed')}
        </p>
      )}
    </article>
  );
}
