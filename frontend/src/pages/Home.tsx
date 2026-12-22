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
    <div className="shell home">
      <section className="hero">
        <img src="/homiq/terrace.webp" alt="" width="2160" height="810" />
        <div className="hero-copy">
          <h1>
            {t('A home of your own')}
            <br />
            {t('on every trip')}
          </h1>
          <p>{t('Tour the rooms in 3D before you book.')}</p>
        </div>
      </section>
      <SearchBar />
      <div className="places">
        <span>{t('Popular destinations')}</span>
        {['Львів', 'Київ', 'Одеса', 'Буковель', 'Варшава', 'Барселона'].map((city) => (
          <Link key={city} to={'/search?city=' + city}>
            {t(city)}
          </Link>
        ))}
      </div>
      <section>
        <div className="recommend">
          <h2 className="title">{t('Recommended stays')}</h2>
          <button className="tour-toggle" aria-pressed={only} onClick={() => toggle(!only)}>
            <span />
            <b>{t('3D tours only')}</b>
          </button>
          <Link className="link line" to="/search">
            {t('All stays')}
            <ArrowRight size={17} />
          </Link>
        </div>
        {error ? (
          <EmptyState error retry={() => location.reload()} />
        ) : (
          <PropertyGrid properties={items} loading={loading} />
        )}
      </section>
    </div>
  );
}
