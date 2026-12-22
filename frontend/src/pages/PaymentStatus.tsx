import { CheckCircle2, Clock3, XCircle } from 'lucide-react';
import { photo } from '../components/property/media';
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
      <div className="panel space-y-4 text-center">
        {booking && (
          <>
            <div className="line justify-center text-booking-blue">
              {booking.status === 'CANCELLED' ? (
                <XCircle size={46} />
              ) : booking.status === 'PENDING' ? (
                <Clock3 size={46} />
              ) : (
                <CheckCircle2 size={46} />
              )}
            </div>
            <h1 className="title">{t(booking.status)}</h1>
            {booking.property.cover_image && (
              <img
                src={photo(booking.property.cover_image)!}
                className="w-full rounded-2xl h-48 object-cover"
                alt=""
              />
            )}
            <p className="font-bold">{booking.property.title}</p>
            <p>
              {booking.check_in} → {booking.check_out} · {money(booking.total_price)}
            </p>
            <p className="sub">{t(booking.payment_status)}</p>
          </>
        )}
        <Link className="btn" to="/cabinet">
          {t('My trips')}
        </Link>
      </div>
    </div>
  );
}
