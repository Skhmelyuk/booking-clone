import { Search, MapPin } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { useLocale } from '../../locale';
export function day(n = 0) {
  const date = new Date();
  date.setDate(date.getDate() + n);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export default function SearchBar() {
  const { t } = useLocale();
  const [q] = useSearchParams();
  const navigate = useNavigate();
  const [error, set] = useState(false);
  return (
    <form
      className="rounded-2xl bg-white p-4 shadow-lg border border-slate-200 text-slate-900 grid gap-3 grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_.7fr_auto] items-end"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const next = new URLSearchParams(q);
        for (const key of ['city', 'page', 'lat_min', 'lat_max', 'lng_min', 'lng_max']) next.delete(key);
        data.forEach((v, k) => (String(v).trim() ? next.set(k, String(v).trim()) : next.delete(k)));
        const a = next.get('check_in'),
          b = next.get('check_out');
        if (!!a !== !!b || (a && b && a >= b)) {
          set(true);
          return;
        }
        set(false);
        navigate('/search?' + next);
      }}
    >
      <label className="field col-span-2 lg:col-span-1">
        <span className="line">
          <MapPin size={15} />
          {t('Destination')}
        </span>
        <input
          className="control"
          name="destination"
          placeholder={t('City or country')}
          defaultValue={q.get('destination') || q.get('city') || ''}
        />
      </label>
      {['check_in', 'check_out'].map((k, i) => (
        <label className="field" key={k}>
          {t(i ? 'Check-out' : 'Check-in')}
          <input className="control" type="date" min={day(i)} name={k} defaultValue={q.get(k) || ''} />
        </label>
      ))}
      <label className="field">
        {t('Guests')}
        <input
          name="guests"
          type="number"
          className="control"
          min="1"
          max="1000"
          required
          defaultValue={q.get('guests') || 2}
        />
      </label>
      <button className="btn min-h-11">
        <Search size={18} />
        {t('Find')}
      </button>
      {error && (
        <p role="alert" className="notice col-span-full">
          {t('Choose both dates with check-out after check-in')}
        </p>
      )}
    </form>
  );
}
