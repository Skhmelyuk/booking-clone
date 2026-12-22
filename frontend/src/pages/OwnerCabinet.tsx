import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Building2, CalendarCheck, Lock, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cabinetApi, type BookingRecordDTO } from '../services/cabinetApi';
import {
  propertiesApi,
  type AmenityDTO,
  type LocationDTO,
  type PropertyDetailDTO,
} from '../services/propertiesApi';

function OwnerCabinet() {
  const { user, isAuthenticated } = useAuth();
  const isOwner = isAuthenticated && (user?.role === 'OWNER' || user?.role === 'ADMIN');

  const [properties, setProperties] = useState<PropertyDetailDTO[]>([]);
  const [bookings, setBookings] = useState<BookingRecordDTO[]>([]);
  const [locations, setLocations] = useState<LocationDTO[]>([]);
  const [amenities, setAmenities] = useState<AmenityDTO[]>([]);
  const [loading, setLoading] = useState(false);

  // Форма створення помешкання
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [propertyType, setPropertyType] = useState('APARTMENT');
  const [locationId, setLocationId] = useState('');
  const [address, setAddress] = useState('');
  const [pricePerNight, setPricePerNight] = useState(2000);
  const [cleaningFee, setCleaningFee] = useState(350);
  const [maxGuests, setMaxGuests] = useState(2);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);

  // Форма завантаження 3D-рендеру
  const [uploadTargetId, setUploadTargetId] = useState<string | null>(null);
  const [renderFile, setRenderFile] = useState<File | null>(null);
  const [roomType, setRoomType] = useState('LIVING_ROOM');
  const [cameraAngle, setCameraAngle] = useState('Панорама');
  const [renderEngine, setRenderEngine] = useState('Corona');

  const loadOwnerData = useCallback(async () => {
    if (!isOwner) return;
    setLoading(true);
    try {
      const [propsData, bookingsData, locsData, amsData] = await Promise.all([
        cabinetApi.getOwnerProperties(),
        cabinetApi.getOwnerBookings(),
        propertiesApi.getLocations(),
        propertiesApi.getAmenities(),
      ]);
      setProperties(propsData);
      setBookings(bookingsData);
      setLocations(locsData);
      setAmenities(amsData);
      if (locsData.length > 0 && !locationId) {
        setLocationId(locsData[0].id);
      }
    } catch (err) {
      console.error('Помилка кабінету власника:', err);
    } finally {
      setLoading(false);
    }
  }, [isOwner, locationId]);

  useEffect(() => {
    loadOwnerData();
  }, [loadOwnerData]);

  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await cabinetApi.createOwnerProperty({
        location_id: locationId,
        title,
        description,
        property_type: propertyType,
        address,
        price_per_night: pricePerNight,
        cleaning_fee: cleaningFee,
        max_guests: maxGuests,
        bedrooms_count: 1,
        bathrooms_count: 1,
        amenity_ids: selectedAmenities,
      });
      setShowCreateForm(false);
      setTitle('');
      setDescription('');
      setAddress('');
      setSelectedAmenities([]);
      await loadOwnerData();
    } catch (err) {
      console.error('Помилка створення обʼєкта:', err);
      alert('Не вдалося створити помешкання.');
    }
  };

  const handleDeleteProperty = async (propId: string) => {
    if (!window.confirm('Видалити цей обʼєкт?')) return;
    try {
      await cabinetApi.deleteOwnerProperty(propId);
      await loadOwnerData();
    } catch {
      alert('Неможливо видалити обʼєкт із наявними бронюваннями.');
    }
  };

  const handleUpload3D = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTargetId || !renderFile) return;
    const formData = new FormData();
    formData.append('image', renderFile);
    formData.append('room_type', roomType);
    formData.append('camera_angle', cameraAngle);
    formData.append('render_engine', renderEngine);
    formData.append('display_order', '0');

    try {
      await propertiesApi.upload3DRender(uploadTargetId, formData);
      setUploadTargetId(null);
      setRenderFile(null);
      await loadOwnerData();
    } catch {
      alert('Помилка завантаження 3D-рендеру.');
    }
  };

  if (!isOwner) {
    return (
      <div className="mx-auto my-14 max-w-lg rounded-2xl border border-booking-border bg-white p-8 text-center shadow-sm">
        <Lock className="mx-auto mb-3 h-10 w-10 text-booking-blue" />
        <h1 className="text-xl font-bold text-gray-900">Кабінет власника житла</h1>
        <p className="mt-2 text-sm text-gray-500">
          Доступ відкрито лише для облікових записів з роллю <strong>OWNER</strong> або{' '}
          <strong>ADMIN</strong>. Увійдіть як власник (наприклад, <code>owner@booking3d.com</code>).
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 sm:text-3xl">Панель власника житла</h1>
          <p className="text-sm text-gray-500">
            Управління помешканнями, завантаження 3D-рендерів 3ds Max та перегляд бронювань гостей
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-booking-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-booking-blue-dark"
        >
          <Plus className="h-4 w-4" />
          Додати помешкання
        </button>
      </div>

      {/* Метрики */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-booking-border bg-white p-5 shadow-sm">
          <Building2 className="h-8 w-8 text-booking-blue" />
          <div>
            <div className="text-xs text-gray-500">Моїх об&apos;єктів</div>
            <div className="text-2xl font-extrabold text-gray-900">{properties.length}</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-booking-border bg-white p-5 shadow-sm">
          <Box className="h-8 w-8 text-booking-badge3d" />
          <div>
            <div className="text-xs text-gray-500">Із 3D-турами</div>
            <div className="text-2xl font-extrabold text-gray-900">
              {properties.filter((p) => p.has_3d).length}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-booking-border bg-white p-5 shadow-sm">
          <CalendarCheck className="h-8 w-8 text-booking-yellow-hover" />
          <div>
            <div className="text-xs text-gray-500">Заявок гостей</div>
            <div className="text-2xl font-extrabold text-gray-900">{bookings.length}</div>
          </div>
        </div>
      </div>

      {/* Форма додавання житла */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateProperty}
          className="space-y-4 rounded-xl border border-booking-border bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-bold text-gray-900">Нове помешкання</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Назва помешкання"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-lg border border-gray-300 p-2.5 text-sm"
            />
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white p-2.5 text-sm"
            >
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.city}, {loc.country}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Адреса (вулиця, будинок)"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="rounded-lg border border-gray-300 p-2.5 text-sm"
            />
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white p-2.5 text-sm"
            >
              <option value="APARTMENT">Апартаменти</option>
              <option value="STUDIO">Студія</option>
              <option value="HOTEL">Готельний номер</option>
              <option value="VILLA">Вілла</option>
            </select>
            <input
              type="number"
              min={100}
              required
              placeholder="Ціна за ніч (грн)"
              value={pricePerNight}
              onChange={(e) => setPricePerNight(Number(e.target.value))}
              className="rounded-lg border border-gray-300 p-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                placeholder="Прибирання"
                value={cleaningFee}
                onChange={(e) => setCleaningFee(Number(e.target.value))}
                className="rounded-lg border border-gray-300 p-2.5 text-sm"
              />
              <input
                type="number"
                min={1}
                max={20}
                placeholder="Макс. гостей"
                value={maxGuests}
                onChange={(e) => setMaxGuests(Number(e.target.value))}
                className="rounded-lg border border-gray-300 p-2.5 text-sm"
              />
            </div>
          </div>

          <textarea
            rows={3}
            required
            placeholder="Детальний опис житла"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"
          />

          <div className="flex flex-wrap gap-3">
            {amenities.map((a) => (
              <label key={a.id} className="flex items-center gap-1.5 text-xs text-gray-700">
                <input
                  type="checkbox"
                  checked={selectedAmenities.includes(a.id)}
                  onChange={() =>
                    setSelectedAmenities((prev) =>
                      prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                    )
                  }
                />
                <span>{a.name}</span>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
            >
              Скасувати
            </button>
            <button
              type="submit"
              className="rounded-lg bg-booking-blue px-5 py-2 text-sm font-semibold text-white"
            >
              Зберегти об&apos;єкт
            </button>
          </div>
        </form>
      )}

      {/* Список об'єктів */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-gray-900">Мої помешкання</h2>
        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-gray-200" />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {properties.map((prop) => (
              <div
                key={prop.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-booking-border bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/properties/${prop.id}`}
                      className="font-bold text-gray-900 hover:text-booking-blue"
                    >
                      {prop.title}
                    </Link>
                    <span className="text-sm font-extrabold text-booking-blue">
                      {Number(prop.price_per_night).toLocaleString()} грн
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {prop.location.city}, {prop.address} • 3D-рендерів: {prop.images_3d?.length || 0}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setUploadTargetId(prop.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-booking-blue px-3 py-1.5 text-xs font-semibold text-booking-blue hover:bg-blue-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Додати 3D-рендер
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProperty(prop.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Видалити
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Заявки гостей */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-gray-900">Бронювання гостей</h2>
        <div className="overflow-x-auto rounded-xl border border-booking-border bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Помешкання</th>
                <th className="px-4 py-3">Гість</th>
                <th className="px-4 py-3">Дати</th>
                <th className="px-4 py-3">Сума</th>
                <th className="px-4 py-3">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                    Бронювань поки що немає.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-semibold text-gray-900">{b.property.title}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {b.guest_name || b.user?.email}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {b.check_in} — {b.check_out} ({b.nights_count} ночей)
                    </td>
                    <td className="px-4 py-3 font-bold text-booking-blue">
                      {Number(b.total_price).toLocaleString()} грн
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700">
                        {b.status_display}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Модалка завантаження 3D */}
      {uploadTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleUpload3D}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-gray-900">Завантаження 3D-рендеру (WebP)</h3>
            <select
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"
            >
              <option value="LIVING_ROOM">Вітальня</option>
              <option value="BEDROOM">Спальня</option>
              <option value="KITCHEN">Кухня</option>
              <option value="BATHROOM">Ванна кімната</option>
              <option value="TERRACE">Тераса</option>
            </select>
            <input
              type="text"
              required
              placeholder="Ракурс камери (напр. Панорама)"
              value={cameraAngle}
              onChange={(e) => setCameraAngle(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"
            />
            <select
              value={renderEngine}
              onChange={(e) => setRenderEngine(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"
            >
              <option value="Corona">Corona Renderer</option>
              <option value="V-Ray">V-Ray</option>
            </select>
            <input
              type="file"
              accept="image/*"
              required
              onChange={(e) => setRenderFile(e.target.files?.[0] || null)}
              className="w-full text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUploadTargetId(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold"
              >
                Скасувати
              </button>
              <button
                type="submit"
                className="rounded-lg bg-booking-blue px-4 py-2 text-xs font-semibold text-white"
              >
                Завантажити
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default OwnerCabinet;
