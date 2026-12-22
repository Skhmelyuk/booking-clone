import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { day } from '../home/SearchBar';
import { bookingsApi, type AvailabilityResponse } from '../../services/bookingsApi';
import { useLocale } from '../../locale';
import { errorText } from '../../services/api';
export function useStay(id: string) {
  const [q] = useSearchParams();
  const [start, checkIn] = useState(q.get('check_in') || day(3)),
    [end, checkOut] = useState(q.get('check_out') || day(6)),
    [guests, count] = useState(Number(q.get('guests') || 2));
  const payload = { property_id: id, check_in: start, check_out: end, guests_count: guests };
  const key = JSON.stringify(payload);
  const [result, set] = useState<{ key: string; calc?: AvailabilityResponse; error?: string }>();
  const valid = start >= day() && end > start && Number.isInteger(guests) && guests > 0;
  useEffect(() => {
    if (!valid) return;
    let active = true;
    const timer = setTimeout(
      () =>
        bookingsApi
          .checkAvailability(JSON.parse(key))
          .then((calc) => {
            if (active) set({ key, calc });
          })
          .catch((e) => {
            if (active) set({ key, error: errorText(e) });
          }),
      140,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, valid]);
  const calc = result?.key === key ? result.calc : undefined;
  const error = !valid
    ? 'Choose valid dates and guests'
    : result?.key === key
      ? result.error
      : undefined;
  return {
    start,
    end,
    guests,
    checkIn,
    checkOut,
    count,
    calc,
    error,
    payload,
    query: '?' + new URLSearchParams({ check_in: start, check_out: end, guests: String(guests) }),
  };
}
export function Stay({ stay, max }: { stay: ReturnType<typeof useStay>; max: number }) {
  const { t, money } = useLocale();
  const { start, end, guests, checkIn, checkOut, count, calc, error } = stay;
  return (
    <div className="fields">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
        <label>
          {t('Check-in')}
          <input type="date" value={start} min={day()} onChange={(e) => checkIn(e.target.value)} />
        </label>
        <label>
          {t('Check-out')}
          <input type="date" value={end} min={start} onChange={(e) => checkOut(e.target.value)} />
        </label>
      </div>
      <label>
        {t('Guests')} (≤ {max})
        <input
          type="number"
          min={1}
          max={max}
          value={guests || ''}
          onChange={(e) => count(Number(e.target.value))}
        />
      </label>
      {error ? (
        <p role="alert" className="notice">
          {t(error)}
        </p>
      ) : !calc ? (
        <span>…</span>
      ) : !calc.available ? (
        <p className="notice">{t('These dates are taken')}</p>
      ) : (
        <>
          <div className="sub line justify-between">
            <span>
              {t('Nights')} · {calc.nights_count}
            </span>
            <span>
              {calc.nights_count} × {money(calc.price_per_night)}
            </span>
          </div>
          <div className="sub line justify-between">
            {t('Cleaning')}
            <span>{money(calc.cleaning_fee)}</span>
          </div>
          <div className="line justify-between border-t pt-3 font-bold">
            {t('Total')}
            <span>{money(calc.total_price)}</span>
          </div>
        </>
      )}
    </div>
  );
}
