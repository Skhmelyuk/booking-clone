import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Calendar, Heart, Lock, Trash2 } from 'lucide-react';
import PropertyCard from '../components/property/PropertyCard';
import { useAuth } from '../context/AuthContext';
import { cabinetApi, type BookingRecordDTO } from '../services/cabinetApi';
import type { PropertyItemDTO } from '../services/propertiesApi';

function GuestCabinet() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'bookings' | 'favorites'>('bookings');
  const [bookingFilter, setBookingFilter] = useState<'active' | 'past' | 'cancelled'>('active');

  const [bookings, setBookings] = useState<BookingRecordDTO[]>([]);
  const [favorites, setFavorites] = useState<PropertyItemDTO[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    try {
      if (activeTab === 'bookings') {
        const data = await cabinetApi.getMyBookings(bookingFilter);
        setBookings(data);
      } else {
        const data = await cabinetApi.getFavorites();
        setFavorites(data);
      }
    } catch (err) {
      console.error('Помилка завантаження кабінету:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, activeTab, bookingFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmCancel = async () => {
    if (!cancelTargetId) return;
    try {
      await cabinetApi.cancelBooking(cancelTargetId);
      setCancelTargetId(null);
      await loadData();
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { detail?: string } } };
      alert(maybeAxios?.response?.data?.detail || 'Помилка скасування бронювання');
    }
  };

  const handleRemoveFavorite = async (propertyId: string) => {
    try {
      await cabinetApi.toggleFavorite(propertyId, true);
      setFavorites((prev) => prev.filter((item) => item.id !== propertyId));
    } catch (err) {
      console.error(err);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto my-14 max-w-lg rounded-2xl border border-booking-border bg-white p-8 text-center shadow-sm">
        <Lock className="mx-auto mb-3 h-10 w-10 text-booking-blue" />
        <h1 className="text-xl font-bold text-gray-900">Особистий кабінет гостя</h1>
        <p className="mt-2 text-sm text-gray-500">
          Увійдіть у свій акаунт у верхньому меню, щоб переглядати ваші бронювання та обрані об&apos;єкти.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-extrabold text-gray-900 sm:text-3xl">Особистий кабінет гостя</h1>

      <div className="mb-6 flex gap-8 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setActiveTab('bookings')}
          className={`flex items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${
            activeTab === 'bookings'
              ? 'border-booking-blue text-booking-blue'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Calendar className="h-4 w-4" />
          Мої бронювання
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('favorites')}
          className={`flex items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${
            activeTab === 'favorites'
              ? 'border-booking-blue text-booking-blue'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Heart className="h-4 w-4" />
          Збережені (Обране)
        </button>
      </div>

      {activeTab === 'bookings' ? (
        <div>
          <div className="mb-6 flex flex-wrap gap-2">
            {(['active', 'past', 'cancelled'] as const).map((key) => (
              <button
                type="button"
                key={key}
                onClick={() => setBookingFilter(key)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  bookingFilter === key
                    ? 'bg-booking-blue text-white shadow-sm'
                    : 'bg-gray-200/80 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {key === 'active' ? 'Активні' : key === 'past' ? 'Минулі' : 'Скасовані'}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="h-40 animate-pulse rounded-xl bg-gray-200" />
          ) : bookings.length === 0 ? (
            <div className="rounded-xl border border-booking-border bg-white py-12 text-center text-sm text-gray-500">
              Бронювань у цій категорії поки що немає.
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col items-start justify-between gap-4 rounded-xl border border-booking-border bg-white p-5 shadow-sm md:flex-row md:items-center"
                >
                  <div>
                    <h3
                      className="cursor-pointer text-lg font-bold text-gray-900 hover:text-booking-blue"
                      onClick={() => navigate(`/properties/${b.property.id}`)}
                    >
                      {b.property.title}
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      {b.property.location.city} • {b.check_in} — {b.check_out} ({b.nights_count}{' '}
                      ночей) • {b.guests_count} гостей
                    </p>
                    <p className="mt-2 text-sm font-extrabold text-booking-blue">
                      Сума: {Number(b.total_price).toLocaleString()} грн{' '}
                      <span className="ml-2 rounded bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700">
                        {b.status_display}
                      </span>
                    </p>
                  </div>

                  <div className="flex w-full items-center justify-end gap-3 md:w-auto">
                    {b.can_cancel && (
                      <button
                        type="button"
                        onClick={() => setCancelTargetId(b.id)}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:border-red-400 hover:bg-red-50"
                      >
                        Скасувати бронь
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate(`/properties/${b.property.id}`)}
                      className="text-xs font-semibold text-booking-blue-light hover:underline"
                    >
                      Деталі житла
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : isLoading ? (
        <div className="h-40 animate-pulse rounded-xl bg-gray-200" />
      ) : favorites.length === 0 ? (
        <div className="rounded-xl border border-booking-border bg-white py-12 text-center text-sm text-gray-500">
          У списку Обраного поки немає об&apos;єктів. Натисніть «Зберегти» на картці житла!
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {favorites.map((prop) => (
            <div key={prop.id} className="relative">
              <PropertyCard property={prop} />
              <button
                type="button"
                onClick={() => handleRemoveFavorite(prop.id)}
                className="absolute right-3 top-3 rounded-full bg-white/90 p-2 text-red-600 shadow hover:bg-white"
                title="Видалити з обраного"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {cancelTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-6 w-6" />
              <h3 className="font-bold text-gray-900">Скасувати бронювання?</h3>
            </div>
            <p className="text-xs text-gray-600">
              Заброньовані дати буде негайно звільнено в календарі. Цю дію неможливо скасувати.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCancelTargetId(null)}
                className="rounded-lg px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100"
              >
                Назад
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
              >
                Підтвердити скасування
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GuestCabinet;
