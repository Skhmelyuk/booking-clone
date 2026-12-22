import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Box, ShieldCheck, Sparkles } from 'lucide-react';
import SearchBar from '../components/home/SearchBar';
import PropertyGrid from '../components/property/PropertyGrid';
import { propertiesApi, type PropertyItemDTO } from '../services/propertiesApi';

const POPULAR_CITIES = ['Київ', 'Львів', 'Одеса', 'Буковель', 'Варшава', 'Барселона'];

function Home() {
  const navigate = useNavigate();
  const [properties, setProperties] = useState<PropertyItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [only3D, setOnly3D] = useState(false);

  useEffect(() => {
    const loadFeatured = async () => {
      setLoading(true);
      try {
        const data = await propertiesApi.getProperties({
          has_3d: only3D ? true : undefined,
          ordering: '-rating_avg',
        });
        setProperties(data.results.slice(0, 6));
      } catch (err) {
        console.error('Помилка завантаження головної сторінки:', err);
        setProperties([]);
      } finally {
        setLoading(false);
      }
    };

    loadFeatured();
  }, [only3D]);

  return (
    <div className="min-h-screen bg-booking-surface">
      {/* Hero Banner */}
      <section className="bg-booking-blue px-4 pb-16 pt-12 text-white">
        <div className="mx-auto max-w-6xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-booking-yellow">
            <Box className="h-4 w-4" />
            <span>Реалістичні 3D-тури інтер&apos;єрів (Autodesk 3ds Max)</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
            Знайдіть ідеальне житло з 3D-оглядом
          </h1>
          <p className="mt-3 max-w-2xl text-base text-blue-100 sm:text-lg">
            Оглядайте кімнати та ракурси інтер&apos;єру перед бронюванням, перевіряйте вільні дати
            та бронюйте миттєво без подвійних бронювань.
          </p>
        </div>
      </section>

      <div className="px-4">
        <SearchBar />
      </div>

      {/* Швидкий вибір міст */}
      <section className="mx-auto mt-8 max-w-6xl px-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-gray-700">Популярні напрямки:</span>
          {POPULAR_CITIES.map((city) => (
            <button
              type="button"
              key={city}
              onClick={() => navigate(`/search?city=${encodeURIComponent(city)}`)}
              className="rounded-full border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 transition hover:border-booking-blue hover:text-booking-blue"
            >
              {city}
            </button>
          ))}
        </div>
      </section>

      {/* Переваги */}
      <section className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-4 px-4 md:grid-cols-3">
        <div className="flex items-start gap-3 rounded-xl border border-booking-border bg-white p-4 shadow-sm">
          <Box className="h-7 w-7 flex-shrink-0 text-booking-badge3d" />
          <div>
            <h3 className="text-sm font-bold text-gray-900">Інтерактивні 3D-тури</h3>
            <p className="mt-1 text-xs text-gray-500">
              Перемикайте кімнати й ракурси камери, щоб побачити реальне планування ще до поїздки.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-booking-border bg-white p-4 shadow-sm">
          <ShieldCheck className="h-7 w-7 flex-shrink-0 text-booking-blue" />
          <div>
            <h3 className="text-sm font-bold text-gray-900">Захист від Overbooking</h3>
            <p className="mt-1 text-xs text-gray-500">
              Транзакційна перевірка дат у PostgreSQL гарантує безпечне та унікальне бронювання.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-booking-border bg-white p-4 shadow-sm">
          <Sparkles className="h-7 w-7 flex-shrink-0 text-booking-yellow-hover" />
          <div>
            <h3 className="text-sm font-bold text-gray-900">Прозора вартість</h3>
            <p className="mt-1 text-xs text-gray-500">
              Миттєвий розрахунок за ночами та фіксованим прибиранням без прихованих комісій.
            </p>
          </div>
        </div>
      </section>

      {/* Каталог популярних об'єктів */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-6 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Рекомендовані помешкання</h2>
            <p className="text-sm text-gray-500">Найвищі оцінки гостей та ексклюзивні 3D-візуалізації</p>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700">
              <input
                type="checkbox"
                checked={only3D}
                onChange={(e) => setOnly3D(e.target.checked)}
                className="h-4 w-4 rounded text-booking-blue"
              />
              <span>Тільки з 3D-туром</span>
            </label>
            <Link
              to="/search"
              className="inline-flex items-center gap-1 text-sm font-semibold text-booking-blue-light hover:underline"
            >
              <span>Весь каталог</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <PropertyGrid properties={properties} loading={loading} />
      </section>
    </div>
  );
}

export default Home;
