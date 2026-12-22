import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Bath,
  BedDouble,
  CalendarX2,
  Check,
  Heart,
  MapPin,
  MessageSquarePlus,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { DateRangePicker } from '../components/common/DateRangePicker';
import { Property3DGallery } from '../components/property/Property3DGallery';
import { Badge3D } from '../components/ui/Badge3D';
import { RatingBadge } from '../components/ui/RatingBadge';
import { useAuth } from '../context/AuthContext';
import { cabinetApi } from '../services/cabinetApi';
import { propertiesApi, type PropertyDetailDTO, type ReviewDTO } from '../services/propertiesApi';

function PropertyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [property, setProperty] = useState<PropertyDetailDTO | null>(null);
  const [bookedRanges, setBookedRanges] = useState<Array<{ check_in: string; check_out: string }>>([]);
  const [reviews, setReviews] = useState<ReviewDTO[]>([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);

  // Дані для переходу до бронювання
  const defaultCheckIn = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];
  const defaultCheckOut = new Date(Date.now() + 6 * 86400000).toISOString().split('T')[0];
  const [checkIn, setCheckIn] = useState(defaultCheckIn);
  const [checkOut, setCheckOut] = useState(defaultCheckOut);
  const [guests, setGuests] = useState(2);

  // Відгук
  const [reviewRating, setReviewRating] = useState(10);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [propData, calData, revData] = await Promise.all([
        propertiesApi.getPropertyById(id),
        cabinetApi.getPropertyCalendar(id),
        propertiesApi.getReviews(id),
      ]);
      setProperty(propData);
      setIsFavorite(propData.is_favorite);
      setBookedRanges(calData);
      setReviews(revData);
    } catch (err) {
      console.error('Помилка завантаження помешкання:', err);
      setProperty(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFavoriteClick = async () => {
    if (!property) return;
    if (!isAuthenticated) {
      alert('Увійдіть у систему, щоб додати помешкання в Обране.');
      return;
    }
    try {
      await cabinetApi.toggleFavorite(property.id, isFavorite);
      setIsFavorite((prev) => !prev);
    } catch (err) {
      console.error('Помилка оновлення Обраного:', err);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !reviewComment.trim()) return;
    setReviewError('');
    setReviewSubmitting(true);
    try {
      await propertiesApi.createReview(id, { rating: reviewRating, comment: reviewComment.trim() });
      setReviewComment('');
      await loadData();
    } catch (err: unknown) {
      const maybeAxios = err as { response?: { data?: { detail?: string } } };
      setReviewError(maybeAxios?.response?.data?.detail || 'Не вдалося додати відгук.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="h-96 animate-pulse rounded-2xl bg-gray-200" />
        <div className="h-40 animate-pulse rounded-xl bg-gray-200" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Помешкання не знайдено</h1>
        <Link to="/search" className="mt-4 inline-block text-booking-blue-light hover:underline">
          Повернутися до каталогу
        </Link>
      </div>
    );
  }

  const nights =
    checkIn && checkOut && checkOut > checkIn
      ? Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000)
      : 0;
  const pricePerNight = Number(property.price_per_night);
  const cleaningFee = Number(property.cleaning_fee);
  const totalEstimate = nights > 0 ? nights * pricePerNight + cleaningFee : 0;

  const goToBooking = () => {
    navigate(`/booking/${property.id}?check_in=${checkIn}&check_out=${checkOut}&guests=${guests}`);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 md:pb-12">
      {/* Заголовок об'єкта */}
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {property.has_3d && <Badge3D />}
            <span className="rounded bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-booking-blue">
              {property.property_type}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900 sm:text-3xl">{property.title}</h1>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-gray-600">
            <MapPin className="h-4 w-4 text-booking-blue" />
            <span>
              {property.location.city}, {property.location.country} — {property.address}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleFavoriteClick}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-semibold transition ${
              isFavorite
                ? 'border-red-300 bg-red-50 text-red-600'
                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-red-500 text-red-500' : ''}`} />
            <span>{isFavorite ? 'В обраному' : 'Зберегти'}</span>
          </button>

          <RatingBadge rating={property.rating_avg} reviewsCount={property.reviews_count} />
        </div>
      </div>

      {/* Інтерактивна 3D-галерея (якщо є рендери) */}
      {property.images_3d && property.images_3d.length > 0 ? (
        <div className="mb-8">
          <Property3DGallery renders={property.images_3d} propertyTitle={property.title} />
        </div>
      ) : property.cover_image ? (
        <div className="mb-8 overflow-hidden rounded-2xl bg-gray-200 shadow-lg">
          <img
            src={property.cover_image}
            alt={property.title}
            className="h-[340px] w-full object-cover sm:h-[460px]"
          />
        </div>
      ) : null}

      {/* Додаткові фото */}
      {property.images && property.images.length > 0 && (
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {property.images.map((img) => (
            <img
              key={img.id}
              src={img.image}
              alt={property.title}
              className="h-28 w-full rounded-xl border border-gray-200 object-cover"
            />
          ))}
        </div>
      )}

      {/* Основна сітка: опис + бронювання */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {/* Характеристики */}
          <div className="grid grid-cols-3 gap-4 rounded-xl border border-booking-border bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-booking-blue" />
              <div>
                <div className="text-xs text-gray-500">Гостей</div>
                <div className="text-sm font-bold text-gray-900">до {property.max_guests}</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <BedDouble className="h-5 w-5 text-booking-blue" />
              <div>
                <div className="text-xs text-gray-500">Спалень</div>
                <div className="text-sm font-bold text-gray-900">{property.bedrooms_count}</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Bath className="h-5 w-5 text-booking-blue" />
              <div>
                <div className="text-xs text-gray-500">Ванних кімнат</div>
                <div className="text-sm font-bold text-gray-900">{property.bathrooms_count}</div>
              </div>
            </div>
          </div>

          {/* Опис */}
          <div className="rounded-xl border border-booking-border bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-lg font-bold text-gray-900">Про помешкання</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">
              {property.description}
            </p>
            <div className="mt-4 flex items-center gap-2 border-t border-gray-100 pt-4 text-xs text-gray-600">
              <UserCheck className="h-4 w-4 text-booking-badge3d" />
              <span>
                Господар:{' '}
                <strong className="text-gray-900">
                  {property.owner.first_name} {property.owner.last_name}
                </strong>
              </span>
            </div>
          </div>

          {/* Зручності */}
          <div className="rounded-xl border border-booking-border bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-gray-900">Зручності та сервіс</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {property.amenities.map((amenity) => (
                <div key={amenity.id} className="flex items-center gap-2 text-sm text-gray-700">
                  <Check className="h-4 w-4 flex-shrink-0 text-booking-badge3d" />
                  <span>{amenity.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Зайняті дати з календаря */}
          <div className="rounded-xl border border-booking-border bg-white p-6 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <CalendarX2 className="h-5 w-5 text-booking-blue" />
              <h2 className="text-lg font-bold text-gray-900">Календар зайнятих дат</h2>
            </div>
            {bookedRanges.length === 0 ? (
              <p className="text-sm text-booking-badge3d">
                Наразі всі найближчі дати вільні для бронювання!
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {bookedRanges.map((range, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                  >
                    Зайнято: {range.check_in} — {range.check_out}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Відгуки (Фаза 4) */}
          <div className="rounded-xl border border-booking-border bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                Відгуки гостей ({reviews.length})
              </h2>
              <RatingBadge rating={property.rating_avg} />
            </div>

            {isAuthenticated && (
              <form
                onSubmit={handleReviewSubmit}
                className="mb-6 space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-800">
                    <MessageSquarePlus className="h-4 w-4 text-booking-blue" />
                    Залишити відгук
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-gray-600">Оцінка (1–10):</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="w-16 rounded-lg border border-gray-300 bg-white px-2 py-1 text-center text-sm font-bold"
                    />
                  </div>
                </div>

                <textarea
                  rows={3}
                  placeholder="Поділіться враженнями про житло та 3D-тур..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-sm outline-none focus:border-booking-blue"
                  required
                />

                {reviewError && <p className="text-xs text-red-600">{reviewError}</p>}

                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="rounded-lg bg-booking-blue px-4 py-2 text-xs font-semibold text-white hover:bg-booking-blue-dark disabled:opacity-50"
                >
                  {reviewSubmitting ? 'Збереження...' : 'Опублікувати відгук'}
                </button>
              </form>
            )}

            {reviews.length === 0 ? (
              <p className="text-sm text-gray-500">Поки що немає відгуків. Станьте першим!</p>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div key={rev.id} className="border-b border-gray-100 pb-4 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-bold text-gray-900">
                        {rev.user.first_name} {rev.user.last_name || rev.user.email}
                      </div>
                      <span className="inline-flex items-center gap-1 rounded bg-booking-blue px-2 py-0.5 text-xs font-bold text-white">
                        <Star className="h-3 w-3 fill-booking-yellow text-booking-yellow" />
                        {rev.rating}/10
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-gray-700">{rev.comment}</p>
                    <span className="mt-1 block text-[11px] text-gray-400">
                      {new Date(rev.created_at).toLocaleDateString('uk-UA')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Блок бронювання */}
        <aside className="h-fit rounded-2xl border border-booking-border bg-white p-6 shadow-lg lg:sticky lg:top-24">
          <div className="mb-4 flex items-baseline justify-between border-b border-gray-100 pb-4">
            <div>
              <span className="text-2xl font-extrabold text-booking-blue">
                {pricePerNight.toLocaleString()} грн
              </span>
              <span className="text-sm text-gray-500"> / ніч</span>
            </div>
            {cleaningFee > 0 && (
              <span className="text-xs text-gray-500">+ {cleaningFee.toLocaleString()} грн прибирання</span>
            )}
          </div>

          <div className="space-y-4">
            <DateRangePicker
              checkIn={checkIn}
              checkOut={checkOut}
              onChangeCheckIn={setCheckIn}
              onChangeCheckOut={setCheckOut}
              bookedRanges={bookedRanges}
            />

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                Кількість гостей (макс. {property.max_guests})
              </label>
              <input
                type="number"
                min={1}
                max={property.max_guests}
                value={guests}
                onChange={(e) => setGuests(Math.min(property.max_guests, Math.max(1, Number(e.target.value))))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-booking-blue"
              />
            </div>

            {nights > 0 && (
              <div className="space-y-2 rounded-xl bg-gray-50 p-3.5 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>
                    {nights} ночей × {pricePerNight.toLocaleString()} грн
                  </span>
                  <span>{(nights * pricePerNight).toLocaleString()} грн</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Прибирання</span>
                  <span>{cleaningFee.toLocaleString()} грн</span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2 font-extrabold text-booking-blue">
                  <span>Разом</span>
                  <span>{totalEstimate.toLocaleString()} грн</span>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={nights <= 0}
              onClick={goToBooking}
              className="w-full rounded-xl bg-booking-blue py-3 text-sm font-bold text-white shadow transition hover:bg-booking-blue-dark disabled:opacity-50"
            >
              Перейти до бронювання
            </button>
          </div>
        </aside>
      </div>

      {/* Плаваюча панель на мобільному (375px) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 shadow-2xl lg:hidden">
        <div>
          <span className="block text-base font-extrabold text-booking-blue">
            {pricePerNight.toLocaleString()} грн / ніч
          </span>
          {nights > 0 && (
            <span className="text-xs text-gray-500">Разом: {totalEstimate.toLocaleString()} грн</span>
          )}
        </div>
        <button
          type="button"
          onClick={goToBooking}
          className="rounded-lg bg-booking-blue px-5 py-2.5 text-sm font-bold text-white"
        >
          Забронювати
        </button>
      </div>
    </div>
  );
}

export default PropertyDetail;
