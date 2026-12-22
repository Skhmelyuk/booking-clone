import { Search, MapPin, CalendarDays, Users } from 'lucide-react';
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
  const [start, pickStart] = useState(q.get('check_in') || '');
  const [end, pickEnd] = useState(q.get('check_out') || '');
  const [error, set] = useState(false);
  return (
    <form
      className="stay-search"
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
      <label className="search-item where">
        <MapPin />
        <span>{t('Destination')}</span>
        <input
          name="destination"
          placeholder={t('City or country')}
          defaultValue={q.get('destination') || q.get('city') || ''}
        />
      </label>
      {['check_in', 'check_out'].map((k, i) => {
        const value = i ? end : start;
        return (
          <label
            className="search-item dates"
            key={k}
            onClick={(e) => {
              const input = e.currentTarget.querySelector('input');
              if (input && e.target !== input) {
                e.preventDefault();
                input.focus();
                try {
                  input.showPicker?.();
                } catch {
                  /* Native input remains available */
                }
              }
            }}
          >
            <CalendarDays />
            <span>{t(i ? 'Check-out' : 'Check-in')}</span>
            <input
              aria-label={t(i ? 'Check-out' : 'Check-in')}
              type="date"
              min={i && start ? start : day(i)}
              name={k}
              value={value}
              onChange={(e) => (i ? pickEnd : pickStart)(e.target.value)}
            />
            {!value && (
              <span aria-hidden className="date-hint">
                {t('Choose date')}
              </span>
            )}
          </label>
        );
      })}
      <label className="search-item party">
        <Users />
        <span>{t('Guests')}</span>
        <input
          name="guests"
          type="number"
          min="1"
          max="1000"
          required
          defaultValue={q.get('guests') || 2}
        />
      </label>
      <button className="btn search-submit">
        <Search size={20} />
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
