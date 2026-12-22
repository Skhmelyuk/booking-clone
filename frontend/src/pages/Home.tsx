import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useLocale, useMeta } from '../locale';
import SearchBar from '../components/home/SearchBar';
import PropertyGrid from '../components/property/PropertyGrid';
import EmptyState from '../components/common/EmptyState';
import { propertiesApi, type PropertyItemDTO } from '../services/propertiesApi';
export default function Home() {
  const { t } = useLocale();
  useMeta(t('Explore stays'));
  const [items, set] = useState<PropertyItemDTO[]>([]),
    [loading, busy] = useState(true),
    [error, fail] = useState(false),
    [only, toggle] = useState(false);
  useEffect(() => {
    let active = true;
    busy(true);
    fail(false);
    propertiesApi
      .getProperties({ has_3d: only || undefined })
      .then((data) => {
        if (active) set(data.results.slice(0, 6));
      })
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => {
        if (active) busy(false);
      });
    return () => {
      active = false;
    };
  }, [only]);
  return (
    <>
      <section className="bg-booking-blue text-white">
        <div className="wrap pt-10 pb-24">
          <h1 className="font-extrabold text-4xl sm:text-5xl tracking-tight">
            {t('See your stay before you book')}
          </h1>
          <p className="mt-4 text-blue-100 text-lg">
            {t('Explore rooms in 360°, compare prices and choose your dates.')}
          </p>
        </div>
      </section>
      <div className="wrap -mt-16 pt-0">
        <SearchBar />
        <div className="line mt-6">
          {['Львів', 'Київ', 'Одеса', 'Буковель', 'Варшава', 'Барселона'].map((city) => (
            <Link key={city} className="outline-btn rounded-full" to={'/search?city=' + city}>
              {t(city)}
            </Link>
          ))}
        </div>
        <div className="line justify-between mt-10 mb-5">
          <h2 className="title">{t('Recommended stays')}</h2>
          <div className="line">
            <button className="chip" aria-pressed={only} onClick={() => toggle(!only)}>
              {t('3D tours only')}
            </button>
            <Link className="link line" to="/search">
              {t('All stays')}
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        {error ? (
          <EmptyState error retry={() => location.reload()} />
        ) : (
          <PropertyGrid properties={items} loading={loading} />
        )}
      </div>
    </>
  );
}
