import { useEffect, useState, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Map, List, SlidersHorizontal, ArrowLeft, ArrowRight } from 'lucide-react';
import { propertiesApi, type PropertyItemDTO, type AmenityDTO } from '../services/propertiesApi';
import SearchBar from '../components/home/SearchBar';
import PropertyCard from '../components/property/PropertyCard';
import EmptyState from '../components/common/EmptyState';
import { useLocale, useMeta } from '../locale';
const PropertyMap = lazy(() => import('../components/search/PropertyMap'));
export default function Search() {
  const { t, unit, rate } = useLocale();
  useMeta(t('Search'));
  const [q, setQ] = useSearchParams(),
    [map, toggle] = useState(false),
    [hover, highlight] = useState('');
  const [items, set] = useState<PropertyItemDTO[]>([]),
    [count, total] = useState(0),
    [loading, busy] = useState(true),
    [error, fail] = useState(false),
    [amenities, options] = useState<AmenityDTO[]>([]);
  const page = Number(q.get('page') || 1);
  const query = '?' + q.toString();
  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(q);
    next.delete('page');
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setQ(next, { replace: true });
  };
  useEffect(() => {
    propertiesApi
      .getAmenities()
      .then(options)
      .catch(() => options([]));
  }, []);
  useEffect(() => {
    let active = true;
    busy(true);
    fail(false);
    const fetchResults = async () => {
      const params = Object.fromEntries(q);
      if (map) delete params.page;
      let response = await propertiesApi.getProperties(params);
      const rows = [...response.results];
      let page = 1;
      while (active && map && response.next) {
        response = await propertiesApi.getProperties({ ...params, page: ++page });
        rows.push(...response.results);
      }
      if (active) {
        set(rows);
        total(response.count);
      }
    };
    fetchResults()
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => {
        if (active) busy(false);
      });
    return () => {
      active = false;
    };
  }, [q, map]);
  const reset = { lat_min: '', lng_min: '', lat_max: '', lng_max: '' };
  return (
    <div className="wrap">
      <SearchBar
        key={[
          q.get('city'),
          q.get('destination'),
          q.get('check_in'),
          q.get('check_out'),
          q.get('guests'),
        ].join('|')}
      />
      <div className="line justify-between mt-7 mb-4">
        <h1 className="title">
          {t(q.get('destination') || q.get('city') || 'All stays')} · {count}
        </h1>
        <div className="line">
          <select
            className="control !w-auto"
            aria-label={t('Sort')}
            value={q.get('ordering') || '-rating_avg'}
            onChange={(e) => update({ ordering: e.target.value })}
          >
            {Object.entries({
              '-rating_avg': 'Highest rating',
              price_per_night: 'Lowest price',
              '-price_per_night': 'Highest price',
              '-created_at': 'Newest',
            }).map(([v, l]) => (
              <option key={v} value={v}>
                {t(l)}
              </option>
            ))}
          </select>
          <button
            className="outline-btn"
            onClick={() => {
              update(reset);
              toggle(!map);
            }}
          >
            {map ? <List size={17} /> : <Map size={17} />}
            {t(map ? 'List' : 'Map')}
          </button>
        </div>
      </div>
      <details className="panel filters mb-5">
        <summary className="cursor-pointer font-bold">
          <SlidersHorizontal size={18} />
          {t('Filters')}
        </summary>
        <form
          key={query + unit}
          className="fields mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const v = (k: string) => String(f.get(k) || '');
            const price = (k: string) => (v(k) ? (Number(v(k)) * rate).toFixed(2) : '');
            update({
              min_price: price('min_price'),
              max_price: price('max_price'),
              min_rating: v('rating'),
              property_type: v('type'),
              amenities: f.getAll('amenities').join(','),
              has_3d: v('has_3d'),
            });
          }}
        >
          <div className="grid gap-3 sm:grid-cols-4">
            {['min_price', 'max_price'].map((k, i) => (
              <label key={k}>
                {t(i ? 'Max price' : 'Min price')} ({unit})
                <input
                  type="number"
                  step=".01"
                  min="0"
                  name={k}
                  defaultValue={q.has(k) ? (Number(q.get(k)) / rate).toFixed(2) : ''}
                />
              </label>
            ))}
            <label>
              {t('Minimum rating')}
              <input
                type="number"
                min="0"
                max="10"
                step=".1"
                name="rating"
                defaultValue={q.get('min_rating') || ''}
              />
            </label>
            <label>
              {t('Property type')}
              <select name="type" defaultValue={q.get('property_type') || ''}>
                {['', 'HOTEL', 'VILLA', 'STUDIO', 'APARTMENT', 'HOSTEL'].map((x) => (
                  <option value={x} key={x}>
                    {t(x || 'All')}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="line">
            <label className="!flex-row">
              <input
                type="checkbox"
                name="has_3d"
                value="true"
                defaultChecked={q.get('has_3d') === 'true'}
              />
              {t('3D tours only')}
            </label>
            {amenities.map((a) => (
              <label className="!flex-row" key={a.id}>
                <input
                  type="checkbox"
                  name="amenities"
                  value={a.id}
                  defaultChecked={q.get('amenities')?.split(',').includes(a.id)}
                />
                {t(a.name)}
              </label>
            ))}
          </div>
          <div className="line">
            <button className="btn">{t('Apply')}</button>
            <button
              type="button"
              className="link"
              onClick={() =>
                update({
                  min_price: '',
                  max_price: '',
                  min_rating: '',
                  property_type: '',
                  amenities: '',
                  has_3d: '',
                  ...reset,
                })
              }
            >
              {t('Clear filters')}
            </button>
          </div>
        </form>
      </details>
      <div className={map ? 'grid xl:grid-cols-2 gap-4 items-start' : ''}>
        {map && (
          <div className="xl:sticky top-4 xl:order-last">
            <Suspense fallback="…">
              <PropertyMap
                key={q.get('destination') || q.get('city') || ''}
                query={query}
                items={items}
                hover={hover}
                onMove={(b) =>
                  update({
                    lat_min: String(b.getSouth()),
                    lat_max: String(b.getNorth()),
                    lng_min: String(b.getWest()),
                    lng_max: String(b.getEast()),
                  })
                }
              />
            </Suspense>
          </div>
        )}
        <div className="min-w-0">
          {loading ? (
            <div className="h-52 rounded-xl bg-slate-200 animate-pulse" />
          ) : error ? (
            <EmptyState error retry={() => location.reload()} />
          ) : !items.length ? (
            <EmptyState text={t('No stays found')} />
          ) : (
            <div className={'grid gap-x-5 gap-y-8 sm:grid-cols-2 ' + (map ? '' : 'lg:grid-cols-3')}>
              {items.map((p) => (
                <PropertyCard property={p} key={p.id} hover={highlight} query={query} />
              ))}
            </div>
          )}
          {!map && count > 10 && (
            <div className="line justify-center mt-6">
              <button
                className="outline-btn"
                disabled={page <= 1}
                onClick={() => update({ page: String(page - 1) })}
              >
                <ArrowLeft size={18} aria-label={t('Back')} />
              </button>
              {page} / {Math.ceil(count / 10)}
              <button
                className="outline-btn"
                disabled={page * 10 >= count}
                onClick={() => update({ page: String(page + 1) })}
              >
                <ArrowRight size={18} aria-label={t('Next')} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
