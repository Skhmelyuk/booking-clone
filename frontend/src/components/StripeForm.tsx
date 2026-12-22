import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { useState } from 'react';
import { useLocale } from '../locale';
const key = import.meta.env.VITE_STRIPE_PUBLIC_KEY || '';
const sandbox = key.startsWith('pk_test_') ? loadStripe(key) : null;
function Pay({ id }: { id: string }) {
  const stripe = useStripe(),
    elements = useElements(),
    [error, set] = useState(''),
    [pending, busy] = useState(false),
    { t } = useLocale();
  return (
    <form
      className="fields"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!stripe || !elements) return;
        busy(true);
        try {
          const { error } = await stripe.confirmPayment({
            elements,
            confirmParams: { return_url: location.origin + '/booking/status/' + id },
          });
          set(error?.message || t('Payment failed'));
        } catch {
          set(t('Payment failed'));
        } finally {
          busy(false);
        }
      }}
    >
      <PaymentElement />
      {error && <p role="alert">{error}</p>}
      <button className="btn" disabled={!stripe || pending}>
        {t('Test payment')} · UAH
      </button>
    </form>
  );
}
export default function StripeForm({ id, secret }: { id: string; secret: string }) {
  return sandbox ? (
    <Elements stripe={sandbox} options={{ clientSecret: secret }}>
      <Pay id={id} />
    </Elements>
  ) : (
    <p role="alert">VITE_STRIPE_PUBLIC_KEY · pk_test_…</p>
  );
}
