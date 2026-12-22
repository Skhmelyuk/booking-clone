import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { DateRangePicker } from '../components/common/DateRangePicker';
import { useAuth } from '../context/AuthContext';
import { bookingsApi, type AvailabilityResponse } from '../services/bookingsApi';
import { propertiesApi, type PropertyDetailDTO } from '../services/propertiesApi';

function Booking() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const defaultCheckIn = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];
  const defaultCheckOut = new Date(Date.now() + 8 * 86400000).toISOString().split('T')[0];

  const [checkIn, setCheckIn] = useState(searchParams.get('check_in') || defaultCheckIn);
  const [checkOut, setCheckOut] = useState(searchParams.get('check_out') || defaultCheckOut);
  const [guests, setGuests] = useState(Number(searchParams.get('guests')) || 2);

  const [prop, setProp] = useState<PropertyDetailDTO | null>(null);
  const [calc, setCalc] = useState<AvailabilityResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [createdId, setCreatedId] = useState<string | null>(null);

  // Дані гостя
  const [guestName, setGuestName] = useState(
    user ? `${user.first_name} ${user.last_name}`.trim() : ''
  );
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [specialRequests, setSpecialRequests] = useState('');

  // Форма картки
  const [cardNumber, setCardNumber] = useState('');
  const [expDate, setExpDate] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');

  useEffect(() => {
    if (user) {
      if (!guestName) setGuestName(`${user.first_name} ${user.last_name}`.trim());
      if (!guestEmail) setGuestEmail(user.email);
      if (!guestPhone && user.phone) setGuestPhone(user.phone);
    }
  }, [user]);

  useEffect(() => {
    if (!id) return;
    propertiesApi.getPropertyById(id).then(setProp).catch(() => setProp(null));
  }, [id]);

  useEffect(() => {
    if (!id || !checkIn || !checkOut) return;
    setErrorMsg(null);
    bookingsApi
      .checkAvailability({
        property_id: id,
        check_in: checkIn,
        check_out: checkOut,
        guests_count: guests,
      })
      .then((res) => {
        setCalc(res);
        if (!res.available) {
          setErrorMsg(res.message);
        }
      })
      .catch((err: unknown) => {
        setCalc(null);
        const maybeAxios = err as { response?: { data?: Record<string, unknown> } };
        const data = maybeAxios?.response?.data;
        if (data) {
          const first = Object.values(data)[0];
          setErrorMsg(
            Array.isArray(first) ? String(first[0]) : typeof first === 'string' ? first : 'Помилка перевірки дат'
          );
        } else {
          setErrorMsg('Помилка перевірки доступності');
        }
      });
  }, [id, checkIn, checkOut, guests]);

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ');
    setCardNumber(formatted);
  };

  const handleExpDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 4);
    if (raw.length >= 3) {
      setExpDate(`${raw.slice(0, 2)}/${raw.slice(2)}`);
    } else {
      setExpDate(raw);
    }
  };

  const extractApiError = (err: unknown): string => {
    const maybeAxios = err as { response?: { data?: Record<string, unknown> } };
    const data = maybeAxios?.response?.data;
    if (!data) return 'Не вдалося оформити бронювання.';
    if (typeof data.detail === 'string') return data.detail;
    const paymentErr = data.payment_card as Record<string, unknown> | undefined;
    if (paymentErr) {
      const firstKey = Object.keys(paymentErr)[0];
      const val = paymentErr[firstKey];
      if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
      if (typeof val === 'string') return val;
    }
    const firstKey = Object.keys(data)[0];
    if (firstKey) {
      const val = data[firstKey];
      if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
      if (typeof val === 'string') return val;
    }
    return 'Не вдалося оформити бронювання.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !calc) return;
    if (!isAuthenticated) {
      setErrorMsg('Для завершення бронювання увійдіть у свій акаунт у верхньому меню.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const result = await bookingsApi.createBooking({
        property_id: id,
        check_in: checkIn,
        check_out: checkOut,
        guests_count: guests,
        guest_name: guestName,
        guest_email: guestEmail,
        guest_phone: guestPhone,
        special_requests: specialRequests,
        payment_card: {
          card_number: cardNumber.replace(/\s/g, ''),
          exp_date: expDate,
          cvv,
          card_holder: cardHolder,
        },
      });
      setCreatedId(result.id);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (createdId) {
    return (
      <div className="mx-auto my-12 max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-lg">
        <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-booking-badge3d" />
        <h2 className="text-2xl font-bold text-gray-900">Бронювання успішно підтверджено!</h2>
        <p className="mt-2 text-sm text-gray-600">
          Номер замовлення: <span className="font-mono font-semibold">{createdId}</span>
        </p>
        <p className="mt-1 text-sm text-gray-600">
          Дати заблоковано, тестову оплату виконано (PAID_MOCK). Усі деталі доступні в особистому кабінеті.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/cabinet')}
            className="rounded-lg bg-booking-blue px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-booking-blue-dark"
          >
            Перейти до моїх бронювань
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            На головну
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Оформлення бронювання</h1>

      {!isAuthenticated && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <Lock className="h-5 w-5 flex-shrink-0 text-amber-700" />
          <span>
            Щоб підтвердити бронювання, натисніть <strong>«Увійти»</strong> або{' '}
            <strong>«Реєстрація»</strong> у шапці сайту.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="h-5 w-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-xl border border-booking-border bg-white p-6 shadow-sm lg:col-span-2"
        >
          {/* Дати та гості */}
          <div className="space-y-3 border-b border-gray-100 pb-5">
            <h2 className="text-base font-bold text-gray-900">1. Дати проживання та гості</h2>
            <DateRangePicker
              checkIn={checkIn}
              checkOut={checkOut}
              onChangeCheckIn={setCheckIn}
              onChangeCheckOut={setCheckOut}
            />
            <div className="max-w-xs">
              <label className="mb-1 block text-xs font-semibold text-gray-700">Кількість гостей</label>
              <input
                type="number"
                min={1}
                max={prop?.max_guests || 10}
                value={guests}
                onChange={(e) => setGuests(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-booking-blue"
              />
            </div>
          </div>

          {/* Контактні дані гостя */}
          <div className="space-y-3 border-b border-gray-100 pb-5">
            <h2 className="text-base font-bold text-gray-900">2. Контактні дані гостя</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Ім'я та прізвище"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
              />
            </div>
            <input
              type="tel"
              placeholder="Телефон (необов'язково)"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
            />
            <textarea
              rows={2}
              placeholder="Особливі побажання (час заїзду тощо)"
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
            />
          </div>

          {/* Mock Payment */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-booking-blue" />
              <h2 className="text-base font-bold text-gray-900">
                3. Імітація банківської картки (Mock Payment)
              </h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Ім&apos;я на картці</label>
              <input
                type="text"
                required
                placeholder="TARAS SHEVCHENKO"
                value={cardHolder}
                onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                Номер картки (16 цифр)
              </label>
              <input
                type="text"
                required
                placeholder="4111 2222 3333 4444"
                value={cardNumber}
                onChange={handleCardNumberChange}
                className="w-full rounded-lg border border-gray-300 p-2.5 font-mono text-sm outline-none focus:border-booking-blue"
              />
              <p className="mt-1 text-xs text-gray-400">
                Підказка: картка із закінченням 0000 імітує відмову банку.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">Термін дії</label>
                <input
                  type="text"
                  required
                  placeholder="MM/YY"
                  value={expDate}
                  onChange={handleExpDateChange}
                  className="w-full rounded-lg border border-gray-300 p-2.5 font-mono text-sm outline-none focus:border-booking-blue"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">CVV</label>
                <input
                  type="password"
                  required
                  maxLength={4}
                  placeholder="123"
                  value={cvv}
                  onChange={(e) => setCvv(e.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-lg border border-gray-300 p-2.5 font-mono text-sm outline-none focus:border-booking-blue"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
            <div className="flex items-center gap-1.5 text-xs text-booking-badge3d">
              <ShieldCheck className="h-4 w-4" />
              <span>Захищена транзакція від подвійного бронювання</span>
            </div>
            <button
              type="submit"
              disabled={isSubmitting || !calc?.available || !isAuthenticated}
              className="rounded-lg bg-booking-badge3d px-7 py-3 text-sm font-bold text-white shadow transition hover:bg-green-800 disabled:opacity-50"
            >
              {isSubmitting
                ? 'Оформлення...'
                : `Підтвердити та оплатити ${calc ? Number(calc.total_price).toLocaleString() : ''} грн`}
            </button>
          </div>
        </form>

        {/* Підсумок вартості */}
        <aside className="h-fit space-y-4 rounded-xl border border-booking-border bg-white p-6 shadow-sm lg:col-span-1">
          {prop ? (
            <>
              {prop.cover_image && (
                <img
                  src={prop.cover_image}
                  alt={prop.title}
                  className="h-36 w-full rounded-lg object-cover"
                />
              )}
              <div>
                <h3 className="font-bold text-gray-900">{prop.title}</h3>
                <p className="text-xs text-gray-500">
                  {prop.location.city}, {prop.address}
                </p>
              </div>
            </>
          ) : (
            <div className="h-24 animate-pulse rounded bg-gray-100" />
          )}

          {calc && (
            <div className="space-y-2 border-t border-gray-100 pt-3 text-sm">
              <div className="text-xs text-gray-500">
                <div>
                  Заїзд: <strong className="text-gray-800">{calc.check_in}</strong>
                </div>
                <div>
                  Виїзд: <strong className="text-gray-800">{calc.check_out}</strong>
                </div>
                <div>
                  Ночей: <strong className="text-gray-800">{calc.nights_count}</strong>
                </div>
              </div>

              <div className="flex justify-between pt-2 text-gray-600">
                <span>
                  {calc.nights_count} ночей × {Number(calc.price_per_night).toLocaleString()} грн
                </span>
                <span>{(calc.nights_count * Number(calc.price_per_night)).toLocaleString()} грн</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Прибирання</span>
                <span>{Number(calc.cleaning_fee).toLocaleString()} грн</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-extrabold text-booking-blue">
                <span>Всього до сплати</span>
                <span>{Number(calc.total_price).toLocaleString()} грн</span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default Booking;
