import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Filter, MapPin, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { Badge3D } from '../components/ui/Badge3D';
import { RatingBadge } from '../components/ui/RatingBadge';
import {
  propertiesApi,
  type AmenityDTO,
  type PropertyItemDTO,
  type PropertySearchParams,
} from '../services/propertiesApi';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80';

const PROPERTY_TYPES = [
  { value: '', label: 'Усі типи' },
  { value: 'APARTMENT', label: 'Апартаменти' },
  { value: 'STUDIO', label: 'Студія' },
  { value: 'HOTEL', label: 'Готельний номер' },
  { value: 'VILLA', label: 'Вілла' },
  { value: 'HOSTEL', label: 'Хостел' },
];

function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [properties, setProperties] = useState<PropertyItemDTO[]>([]);
  const [amenitiesList, setAmenitiesList] = useState<AmenityDTO[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const city = searchParams.get('city') || '';
  const checkIn = searchParams.get('check_in') || '';
  const checkOut = searchParams.get('check_out') || '';
  const guests = Number(searchParams.get('guests')) || 0;
  const page = Number(searchParams.get('page')) || 1;
  const ordering = searchParams.get('ordering') || '-rating_avg';
  const propertyType = searchParams.get('property_type') || '';
  const only3D = searchParams.get('has_3d') === 'true';
  const selectedAmenities = (searchParams.get('amenities') || '').split(',').filter(Boolean);

  const [cityInput, setCityInput] = useState(city);
  const [minPrice, setMinPrice] = useState<string>(searchParams.get('min_price') || '');
  const [maxPrice, setMaxPrice] = useState<string>(searchParams.get('max_price') || '');

  useEffect(() => {
    setCityInput(city);
    setMinPrice(searchParams.get('min_price') || '');
    setMaxPrice(searchParams.get('max_price') || '');
  }, [city, searchParams]);

  useEffect(() => {
    propertiesApi.getAmenities().then(setAmenitiesList).catch(() => setAmenitiesList([]));
  }, []);

  const fetchCatalog = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: PropertySearchParams = {
        city: city || undefined,
        check_in: checkIn || undefined,
        check_out: checkOut || undefined,
        guests: guests > 0 ? guests : undefined,
        min_price: minPrice ? Number(minPrice) : undefined,
        max_price: maxPrice ? Number(maxPrice) : undefined,
        property_type: propertyType || undefined,
        amenities: selectedAmenities.length > 0 ? selectedAmenities.join(',') : undefined,
        has_3d: only3D ? true : undefined,
        ordering,
        page,
      };
      const data = await propertiesApi.getProperties(params);
      setProperties(data.results || []);
      setTotalCount(data.count || 0);
    } catch (err) {
      console.error('Помилка завантаження каталогу:', err);
      setProperties([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  }, [
    city,
    checkIn,
    checkOut,
    guests,
    minPrice,
    maxPrice,
    propertyType,
    selectedAmenities.join(','),
    only3D,
    ordering,
    page,
  ]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const updateQueryParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (val === null || val === '') next.delete(key);
      else next.set(key, val);
    });
    if (!('page' in updates)) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const toggleAmenity = (id: string) => {
    const nextList = selectedAmenities.includes(id)
      ? selectedAmenities.filter((item) => item !== id)
      : [...selectedAmenities, id];
    updateQueryParam({ amenities: nextList.length > 0 ? nextList.join(',') : null });
  };

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    updateQueryParam({
      city: cityInput.trim() || null,
      min_price: minPrice || null,
      max_price: maxPrice || null,
    });
    setMobileFiltersOpen(false);
  };

  const handleReset = () => {
    setCityInput('');
    setMinPrice('');
    setMaxPrice('');
    setSearchParams({});
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / 10));

  const renderFilterContent = () => (
    <form onSubmit={handleApplyFilters} className="space-y-5">
      <div className="flex items-center justify-between border-b border-gray-100 pb-3">
        <div className="flex items-center gap-2 font-bold text-gray-900">
          <SlidersHorizontal className="h-4 w-4 text-booking-blue" />
          <span>Фільтри пошуку</span>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 text-xs font-semibold text-booking-blue-light hover:underline"
        >
          <RotateCcw className="h-3 w-3" />
          Скинути
        </button>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-700">Місто</label>
        <input
          type="text"
          placeholder="Наприклад, Львів"
          value={cityInput}
          onChange={(e) => setCityInput(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-booking-blue"
        />
      </div>

      <label className="flex cursor-pointer items-center justify-between rounded-lg border border-booking-badge3d/30 bg-booking-badge3d-light/50 p-3">
        <span className="text-sm font-semibold text-gray-900">Тільки з 3D-туром</span>
        <input
          type="checkbox"
          checked={only3D}
          onChange={(e) => updateQueryParam({ has_3d: e.target.checked ? 'true' : null })}
          className="h-4 w-4 rounded text-booking-badge3d"
        />
      </label>

      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-700">Тип житла</label>
        <select
          value={propertyType}
          onChange={(e) => updateQueryParam({ property_type: e.target.value || null })}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-booking-blue"
        >
          {PROPERTY_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-gray-700">Ціна за ніч (грн)</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Від"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-booking-blue"
          />
          <input
            type="number"
            min={0}
            placeholder="До"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-booking-blue"
          />
        </div>
      </div>

      {amenitiesList.length > 0 && (
        <div>
          <label className="mb-2 block text-xs font-semibold text-gray-700">Зручності</label>
          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {amenitiesList.map((amenity) => (
              <label key={amenity.id} className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={selectedAmenities.includes(amenity.id)}
                  onChange={() => toggleAmenity(amenity.id)}
                  className="h-4 w-4 rounded text-booking-blue"
                />
                <span>{amenity.name}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <button
        type="submit"
        className="w-full rounded-lg bg-booking-blue py-2.5 text-sm font-semibold text-white transition hover:bg-booking-blue-dark"
      >
        Застосувати фільтри
      </button>
    </form>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-col justify-between gap-4 border-b border-gray-200 pb-6 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {city ? `Помешкання у місті ${city}` : 'Каталог житла Booking 3D'}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Знайдено об&apos;єктів: <span className="font-semibold text-gray-800">{totalCount}</span>
            {checkIn && checkOut && ` • Період: ${checkIn} — ${checkOut}`}
            {guests > 0 && ` • Гостей: ${guests}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 lg:hidden"
          >
            <Filter className="h-4 w-4 text-booking-blue" />
            Фільтри
          </button>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-gray-500" />
            <span className="text-sm font-medium text-gray-700">Сортувати:</span>
            <select
              value={ordering}
              onChange={(e) => updateQueryParam({ ordering: e.target.value })}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-booking-blue"
            >
              <option value="-rating_avg">Найвищий рейтинг</option>
              <option value="price_per_night">Спочатку дешевші</option>
              <option value="-price_per_night">Спочатку дорожчі</option>
              <option value="-created_at">Новинки</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-4">
        <aside className="hidden h-fit rounded-xl border border-booking-border bg-white p-5 shadow-sm lg:col-span-1 lg:block">
          {renderFilterContent()}
        </aside>

        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/50 lg:hidden">
            <div className="h-full w-80 max-w-full overflow-y-auto bg-white p-5 shadow-2xl">
              <div className="mb-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="rounded-lg p-1 text-gray-500 hover:bg-gray-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderFilterContent()}
            </div>
          </div>
        )}

        <div className="space-y-5 lg:col-span-3">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-52 animate-pulse rounded-xl bg-gray-200" />
              ))}
            </div>
          ) : properties.length === 0 ? (
            <div className="rounded-xl border border-booking-border bg-white py-16 text-center shadow-sm">
              <h3 className="text-lg font-bold text-gray-800">Нічого не знайдено</h3>
              <p className="mt-2 text-sm text-gray-500">
                Спробуйте змінити параметри пошуку, ціну або вибрати інші дати.
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="mt-4 rounded-lg bg-booking-blue px-4 py-2 text-sm font-semibold text-white"
              >
                Показати всі помешкання
              </button>
            </div>
          ) : (
            <>
              {properties.map((item) => {
                const bookingQuery = new URLSearchParams();
                if (checkIn) bookingQuery.set('check_in', checkIn);
                if (checkOut) bookingQuery.set('check_out', checkOut);
                if (guests > 0) bookingQuery.set('guests', String(guests));
                const bookingQs = bookingQuery.toString();

                return (
                  <div
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-booking-border bg-white shadow-sm transition hover:shadow-md md:flex-row"
                  >
                    <Link
                      to={`/properties/${item.id}`}
                      className="relative h-56 w-full flex-shrink-0 bg-gray-200 md:h-auto md:w-72"
                    >
                      <img
                        src={item.cover_image || FALLBACK_IMAGE}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                      {item.has_3d && (
                        <div className="absolute left-3 top-3">
                          <Badge3D />
                        </div>
                      )}
                    </Link>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <Link
                            to={`/properties/${item.id}`}
                            className="text-lg font-bold text-gray-900 hover:text-booking-blue"
                          >
                            {item.title}
                          </Link>
                          <RatingBadge rating={item.rating_avg} reviewsCount={item.reviews_count} />
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                          <MapPin className="h-3.5 w-3.5 text-gray-400" />
                          <span>
                            {item.location.city}, {item.address}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {item.amenities.slice(0, 5).map((amenity) => (
                            <span
                              key={amenity.id}
                              className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
                            >
                              {amenity.name}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-gray-100 pt-4">
                        <div>
                          <span className="block text-xs text-gray-500">Ціна за 1 ніч:</span>
                          <span className="text-xl font-extrabold text-booking-blue">
                            {Number(item.price_per_night).toLocaleString()} грн
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/properties/${item.id}`)}
                            className="rounded-lg border border-booking-blue px-4 py-2 text-sm font-semibold text-booking-blue transition hover:bg-blue-50"
                          >
                            {item.has_3d ? '3D-огляд і деталі' : 'Детальніше'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/booking/${item.id}${bookingQs ? `?${bookingQs}` : ''}`)
                            }
                            className="rounded-lg bg-booking-blue px-5 py-2 text-sm font-semibold text-white transition hover:bg-booking-blue-dark"
                          >
                            Забронювати
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateQueryParam({ page: String(page - 1) })}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium disabled:opacity-40"
                  >
                    Назад
                  </button>
                  <span className="text-sm text-gray-600">
                    Сторінка {page} з {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateQueryParam({ page: String(page + 1) })}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium disabled:opacity-40"
                  >
                    Далі
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Search;
