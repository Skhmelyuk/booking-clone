import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLocale, useMeta } from '../locale';
import api, { errorText } from '../services/api';
import { cabinetApi, type BookingRecordDTO } from '../services/cabinetApi';
import type { PropertyItemDTO, ReviewDTO } from '../services/propertiesApi';
import EmptyState from '../components/common/EmptyState';
import { photo } from '../components/property/media';
import PropertyCard from '../components/property/PropertyCard';
const tabs = ['upcoming', 'current', 'past', 'cancelled', 'favorites', 'reviews', 'profile'] as const;
export default function Cabinet() {
  const { t, money } = useLocale(),
    { user, updateUser } = useAuth();
  useMeta(t('My trips'));
  const [params, setParams] = useSearchParams();
  const tab = tabs.find((k) => k === params.get('tab')) || 'upcoming';
  const choose = (v: typeof tab) => setParams({ tab: v });
  const [bookings, list] = useState<BookingRecordDTO[]>([]),
    [favorites, save] = useState<PropertyItemDTO[]>([]),
    [reviews, read] = useState<ReviewDTO[]>([]);
  const [revision, refresh] = useState(0),
    [error, say] = useState(''),
    [pending, busy] = useState(false),
    [confirm, ask] = useState('');
  useEffect(() => {
    if (!user) return;
    let active = true;
    busy(true);
    say('');
    ask('');
    const load = async () => {
      if (tab === 'favorites') {
        const data = await cabinetApi.getFavorites();
        if (active) save(data);
      } else if (tab === 'reviews') {
        const r = await api.get('/reviews/my/');
        if (active) read(r.data);
      } else if (tab !== 'profile') {
        const data = await cabinetApi.getMyBookings(tab);
        if (active) list(data);
      }
    };
    load()
      .catch((e) => {
        if (active) say(errorText(e));
      })
      .finally(() => {
        if (active) busy(false);
      });
    return () => {
      active = false;
    };
  }, [tab, revision, user?.id]);
  if (!user)
    return (
      <div className="wrap">
        <button className="btn" onClick={() => window.dispatchEvent(new Event('login'))}>
          {t('Sign in')}
        </button>
      </div>
    );
  return (
    <div className="wrap space-y-5">
      <h1 className="title">{t('My trips')}</h1>
      <div className="line tabbar">
        {tabs.map((k) => (
          <button key={k} className="chip" aria-pressed={tab === k} onClick={() => choose(k)}>
            {t(k)}
          </button>
        ))}
      </div>
      {error && (
        <p role="status" className="notice">
          {t(error)}
        </p>
      )}
      {pending ? (
        '…'
      ) : tab === 'profile' ? (
        <form
          className="panel fields max-w-lg"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              updateUser(
                (await api.patch('/users/profile/', Object.fromEntries(new FormData(e.currentTarget))))
                  .data,
              );
              say('Saved');
            } catch (e) {
              say(errorText(e));
            }
          }}
        >
          <strong>{user.email}</strong>
          {(['first_name', 'last_name', 'phone'] as const).map((k) => (
            <label key={k}>
              {t(k)}
              <input name={k} defaultValue={user[k] || ''} />
            </label>
          ))}
          <button className="btn">{t('Save')}</button>
        </form>
      ) : tab === 'favorites' ? (
        favorites.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.map((p) => (
              <PropertyCard key={p.id} property={p} onRemove={() => refresh((x) => x + 1)} />
            ))}
          </div>
        ) : (
          <div className="panel text-center space-y-4">
            <p>{t('No favorites')}</p>
            <Link className="btn" to="/search">
              {t('Find a place')}
            </Link>
          </div>
        )
      ) : tab === 'reviews' ? (
        reviews.length ? (
          reviews.map((r) => (
            <Link className="panel block" key={r.id} to={'/properties/' + r.property + '#reviews'}>
              <b>★ {r.rating}/10</b> · {r.comment}
              <p>{r.owner_reply}</p>
            </Link>
          ))
        ) : (
          <EmptyState />
        )
      ) : bookings.length ? (
        bookings.map((b) => (
          <div className="panel line trip" key={b.id}>
            {b.property.cover_image && (
              <img className="trip-img" src={photo(b.property.cover_image)!} alt="" />
            )}
            <div>
              <Link className="link" to={'/properties/' + b.property.id}>
                {b.property.title}
              </Link>
              <p className="my-2">
                {b.check_in} → {b.check_out} · {t('Guests')} {b.guests_count}
              </p>
              <b>
                {money(b.total_price)} · {t(b.status)}
              </b>
            </div>
            {b.can_cancel &&
              (confirm === b.id ? (
                <div className="line">
                  <button className="outline-btn" onClick={() => ask('')}>
                    {t('Back')}
                  </button>
                  <button
                    className="btn"
                    onClick={() =>
                      cabinetApi
                        .cancelBooking(b.id)
                        .then(() => {
                          choose('cancelled');
                          refresh((x) => x + 1);
                        })
                        .catch((e) => say(errorText(e)))
                    }
                  >
                    {t('Confirm cancellation')}
                  </button>
                </div>
              ) : (
                <button className="outline-btn" onClick={() => ask(b.id)}>
                  {t('Cancel reservation')}
                </button>
              ))}
            {b.status === 'COMPLETED' && (
              <Link className="btn" to={'/properties/' + b.property.id + '#reviews'}>
                {t('Leave a review')}
              </Link>
            )}
          </div>
        ))
      ) : (
        <EmptyState />
      )}
    </div>
  );
}
