import { photo } from '../components/property/media';
import { ArrowLeft, CreditCard, UserRound } from 'lucide-react';
import { useEffect, useState, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLocale, useMeta } from '../locale';
import { useAuth } from '../context/AuthContext';
import api, { errorText } from '../services/api';
import { propertiesApi, type PropertyDetailDTO } from '../services/propertiesApi';
import { useStay, Stay } from '../components/common/Stay';
import EmptyState from '../components/common/EmptyState';
const StripeForm = lazy(() => import('../components/StripeForm'));
const stripe = import.meta.env.VITE_PAYMENT_PROVIDER === 'stripe';
export default function Booking() {
  const { id = '' } = useParams(),
    navigate = useNavigate(),
    { user } = useAuth(),
    { t, unit } = useLocale();
  const stay = useStay(id);
  useMeta(t('Your reservation'));
  const [prop, set] = useState<PropertyDetailDTO>(),
    [failed, fail] = useState(false),
    [error, say] = useState(''),
    [pending, busy] = useState(false);
  const [intent, pay] = useState<{ client_secret: string; booking_id: string }>();
  useEffect(() => {
    propertiesApi
      .getPropertyById(id)
      .then(set)
      .catch(() => fail(true));
  }, [id]);
  if (failed) return <EmptyState error retry={() => location.reload()} />;
  if (!prop) return <div className="wrap">…</div>;
  return (
    <div className="wrap checkout space-y-5">
      <button className="line link" onClick={() => navigate('/properties/' + id + stay.query)}>
        <ArrowLeft size={16} />
        {t('Return to stay')}
      </button>
      <h1 className="title">{t('Your reservation')}</h1>
      <div className="flow">
        <div className="panel space-y-4 book-form">
          <h2 className="text-xl font-semibold">{prop.title}</h2>
          <p>
            {prop.address} · {t(prop.location.city)}
          </p>
          {!user ? (
            <button className="btn" onClick={() => window.dispatchEvent(new Event('login'))}>
              {t('Sign in')}
            </button>
          ) : intent ? (
            <Suspense fallback="…">
              <StripeForm secret={intent.client_secret} id={intent.booking_id} />
            </Suspense>
          ) : (
            <form
              className="fields"
              key={user.id}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!stay.calc?.available || pending) return;
                const f = new FormData(e.currentTarget);
                const data = {
                  ...stay.payload,
                  expected_total: stay.calc.total_price,
                  guest_name: f.get('name'),
                  guest_phone: f.get('phone'),
                  guest_email: f.get('email'),
                  special_requests: f.get('requests'),
                };
                say('');
                busy(true);
                try {
                  if (stripe) pay((await api.post('/payments/create-intent/', data)).data);
                  else {
                    const card = {
                      card_holder: 'TEST ONLY',
                      card_number: f.get('result') === 'fail' ? '4111222233330000' : '4111222233334444',
                      cvv: '123',
                      exp_date: '12/45',
                    };
                    const { data: r } = await api.post('/bookings/', { ...data, payment_card: card });
                    navigate('/booking/status/' + r.id, { replace: true });
                  }
                } catch (err) {
                  say(errorText(err));
                } finally {
                  busy(false);
                }
              }}
            >
              <strong className="line">
                <UserRound size={18} />
                {t('Guest information')}
              </strong>
              <label>
                {t('Full name')}
                <input
                  required
                  name="name"
                  defaultValue={[user.first_name, user.last_name].join(' ').trim()}
                />
              </label>
              <div className="grid sm:grid-cols-2 gap-4">
                <label>
                  Email
                  <input required name="email" type="email" defaultValue={user.email} />
                </label>
                <label>
                  {t('Phone')}
                  <input name="phone" type="tel" defaultValue={user.phone || ''} />
                </label>
              </div>
              <label>
                {t('Special requests')}
                <textarea name="requests" maxLength={2000} />
              </label>
              {!stripe && (
                <strong className="line pt-4 border-t">
                  <CreditCard size={19} />
                  {t('Payment')}
                </strong>
              )}
              {!stripe && (
                <label>
                  {t('Demo payment')}
                  <select name="result">
                    <option value="ok">{t('Approve test card')}</option>
                    <option value="fail">{t('Decline test card')}</option>
                  </select>
                </label>
              )}
              {stay.calc?.available && (
                <p className="font-bold">
                  {t('Total')} · {Number(stay.calc.total_price).toLocaleString('uk-UA')} UAH
                </p>
              )}
              <p className="sub">{t('Training demo · sample exchange rates · no real charges')}</p>
              {error && (
                <p role="alert" className="notice">
                  {t(error)}
                </p>
              )}
              <button disabled={!stay.calc?.available || pending} className="btn">
                {pending ? '…' : t(stripe ? 'Continue to Stripe' : 'Confirm reservation')}
              </button>
            </form>
          )}
        </div>
        <fieldset className="panel max-lg:row-start-1 space-y-3" disabled={!!intent || pending}>
          {prop.cover_image && (
            <img className="rounded-xl w-full" src={photo(prop.cover_image)!} alt={prop.title} />
          )}
          <b className="lg:hidden block">{prop.title}</b>
          <Stay stay={stay} max={prop.max_guests} />
          {unit !== 'UAH' && <p className="sub">{t('Pay in UAH')}</p>}
        </fieldset>
      </div>
    </div>
  );
}
