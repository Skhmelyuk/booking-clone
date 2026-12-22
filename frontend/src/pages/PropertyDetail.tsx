import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Heart, MessageSquare } from 'lucide-react';
import { useLocale, useMeta } from '../locale';
import { useAuth } from '../context/AuthContext';
import { messagesApi } from '../services/messagesApi';
import { cabinetApi } from '../services/cabinetApi';
import { propertiesApi, type PropertyDetailDTO, type ReviewDTO } from '../services/propertiesApi';
import api, { errorText } from '../services/api';
import { Property3DGallery } from '../components/property/Property3DGallery';
import { Stay, useStay } from '../components/common/Stay';
import EmptyState from '../components/common/EmptyState';
export default function PropertyDetail() {
  const { id = '' } = useParams();
  const { user } = useAuth(),
    navigate = useNavigate(),
    { t, money } = useLocale(),
    stay = useStay(id);
  const [p, set] = useState<PropertyDetailDTO>(),
    [reviews, setReviews] = useState<ReviewDTO[]>([]),
    [ranges, setRanges] = useState<{ check_in: string; check_out: string }[]>([]),
    [error, fail] = useState(false),
    [note, say] = useState(''),
    [revision, refresh] = useState(0);
  useMeta(p?.title || t('Stay'), p?.description, p?.cover_image);
  useEffect(() => {
    let active = true;
    fail(false);
    Promise.all([
      propertiesApi.getPropertyById(id),
      propertiesApi.getReviews(id),
      cabinetApi.getPropertyCalendar(id),
    ])
      .then(([item, list, periods]) => {
        if (active) {
          set(item);
          setReviews(list);
          setRanges(periods);
          if (location.hash === '#reviews')
            requestAnimationFrame(() => document.getElementById('reviews')?.scrollIntoView());
        }
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [id, revision, user?.id]);
  if (error)
    return (
      <div className="wrap">
        <EmptyState error retry={() => refresh((x) => x + 1)} />
      </div>
    );
  if (!p) return <div className="wrap">…</div>;
  const owner = p.owner.id === user?.id;
  const canReply = owner || user?.role === 'ADMIN';
  const run = async (fn: () => Promise<void>) => {
    if (!user) {
      window.dispatchEvent(new Event('login'));
      return;
    }
    say('');
    try {
      await fn();
    } catch (e) {
      say(errorText(e));
    }
  };
  return (
    <div className="wrap space-y-5">
      <div className="line justify-between">
        <div>
          <h1 className="title">{p.title}</h1>
          <p className="sub mt-2">
            {t(p.location.city)} · {p.address} · ★ {Number(p.rating_avg) || '—'} ({p.reviews_count})
          </p>
        </div>
        <button
          className="outline-btn"
          onClick={() =>
            run(async () => {
              await cabinetApi.toggleFavorite(id, p.is_favorite);
              set({ ...p, is_favorite: !p.is_favorite });
            })
          }
        >
          <Heart size={17} fill={p.is_favorite ? 'currentColor' : 'none'} />
          {t(p.is_favorite ? 'Saved' : 'Save')}
        </button>
      </div>
      {p.images_3d.length > 0 && (
        <Property3DGallery key={p.id} renders={p.images_3d} propertyTitle={p.title} />
      )}
      {p.images.length > 0 && (
        <div className="grid gap-3 grid-cols-2">
          {p.images.map((img) => (
            <a key={img.id} href={img.image} target="_blank" rel="noreferrer">
              <img
                loading="lazy"
                decoding="async"
                src={img.image}
                alt={p.title}
                className={'w-full rounded-xl object-cover ' + (p.has_3d ? 'h-28' : 'aspect-video')}
              />
            </a>
          ))}
        </div>
      )}
      <div className="flow">
        <div className="space-y-5">
          <section className="panel space-y-4">
            <h2 className="font-bold text-xl">
              {t(p.property_type)} · {t('Bedrooms')} {p.bedrooms_count} · {t('Bathrooms')}{' '}
              {p.bathrooms_count}
            </h2>
            <p>{p.description}</p>
            <div className="line">
              {p.amenities.map((a) => (
                <span className="chip" key={a.id}>
                  {t(a.name)}
                </span>
              ))}
            </div>
            <p>{p.house_rules}</p>
            <div className="line justify-between">
              <strong>
                {t('Host')} · {p.owner.first_name}
              </strong>
              {!owner && (
                <button
                  className="outline-btn"
                  onClick={() =>
                    run(async () => navigate('/messages?id=' + (await messagesApi.start(id)).id))
                  }
                >
                  <MessageSquare size={16} />
                  {t('Contact host')}
                </button>
              )}
            </div>
            {note && <p className="notice">{t(note)}</p>}
            <h3 className="font-bold">{t('Unavailable dates')}</h3>
            <p className="sub">
              {ranges.map((r) => r.check_in + ' → ' + r.check_out).join(' · ') || t('No blocked dates')}
            </p>
          </section>
          <section className="panel space-y-4" id="reviews">
            <h2 className="font-bold text-xl">
              {t('Reviews')} · {reviews.length}
            </h2>
            {reviews.length ? (
              <div>
                {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => {
                  const count = reviews.filter((r) => r.rating === n).length;
                  return (
                    <div key={n} className="grid grid-cols-[2rem_auto_2rem] gap-2 items-center text-xs">
                      <span>{n}</span>
                      <progress
                        className="w-full h-2 accent-booking-blue-light"
                        value={count}
                        max={reviews.length}
                      />
                      <span>{count}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState />
            )}
            {user && !owner && !reviews.some((r) => r.user.id === user.id) && (
              <form
                className="fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  run(async () => {
                    await propertiesApi.createReview(id, {
                      rating: Number(data.get('rating')),
                      comment: String(data.get('comment')),
                    });
                    refresh((x) => x + 1);
                  });
                }}
              >
                <label>
                  {t('Rating')}
                  <input name="rating" type="number" required min={1} max={10} defaultValue={10} />
                </label>
                <textarea required name="comment" placeholder={t('After your stay')} />
                <button className="btn">{t('Leave a review')}</button>
              </form>
            )}
            {note && (
              <p role="alert" className="notice">
                {t(note)}
              </p>
            )}
            {reviews.map((r) => (
              <article key={r.id} className="border-t pt-4 space-y-2">
                <b>
                  {r.user.first_name} · {r.rating}/10
                </b>{' '}
                {r.is_verified_stay && (
                  <span className="text-green-800 text-sm">✓ {t('Verified stay')}</span>
                )}
                <p className="break-words">{r.comment}</p>
                {r.owner_reply && (
                  <blockquote className="bg-blue-50 rounded-xl p-3 break-words">
                    <b>{t('Host')}</b> · {r.owner_reply}
                  </blockquote>
                )}
                {canReply && (
                  <form
                    className="fields"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const data = new FormData(e.currentTarget);
                      run(async () => {
                        await api.patch('/reviews/' + r.id + '/reply/', {
                          owner_reply: data.get('reply'),
                        });
                        refresh((x) => x + 1);
                      });
                    }}
                  >
                    <textarea name="reply" required defaultValue={r.owner_reply} />
                    <button className="outline-btn">{t('Reply')}</button>
                  </form>
                )}
              </article>
            ))}
          </section>
        </div>
        <aside className="panel fields lg:sticky lg:top-5 max-lg:row-start-1">
          <h2 className="text-xl font-bold">
            {money(p.price_per_night)} / {t('night')}
          </h2>
          <Stay stay={stay} max={p.max_guests} />
          <button
            disabled={!stay.calc?.available}
            className="btn"
            onClick={() => navigate('/booking/' + id + stay.query)}
          >
            {t('Book now')}
          </button>
        </aside>
      </div>
    </div>
  );
}
