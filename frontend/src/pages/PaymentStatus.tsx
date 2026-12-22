import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import type { BookingRecordDTO } from '../services/cabinetApi';
import { useLocale, useMeta } from '../locale';
import EmptyState from '../components/common/EmptyState';
export default function PaymentStatus() {
  const { id } = useParams(),
    { t, money } = useLocale();
  useMeta(t('Your reservation'));
  const [booking, set] = useState<BookingRecordDTO>(),
    [fail, error] = useState(false);
  useEffect(() => {
    let active = true;
    let timer: number;
    const load = async () => {
      try {
        const { data } = await api.get<BookingRecordDTO>('/bookings/my/' + id + '/');
        if (active) {
          set(data);
          if (data.status === 'PENDING') timer = window.setTimeout(load, 3000);
        }
      } catch {
        if (active) error(true);
      }
    };
    load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id]);
  if (fail) return <EmptyState error retry={() => location.reload()} />;
  return (
    <div className="wrap max-w-xl">
      <div className="panel space-y-4">
        {booking && (
          <>
            <h1 className="title">{t(booking.status)}</h1>
            <p>{booking.property.title}</p>
            <p>
              {booking.check_in} → {booking.check_out} · {money(booking.total_price)}
            </p>
            <p className="sub">{booking.payment_status}</p>
          </>
        )}
        <Link className="btn" to="/cabinet">
          {t('My trips')}
        </Link>
      </div>
    </div>
  );
}
