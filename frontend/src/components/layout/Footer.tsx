import { Link } from 'react-router-dom';

function Footer() {
  return (
    <footer className="mt-12 border-t border-booking-blue bg-booking-blue-dark py-6 text-gray-300">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-sm sm:flex-row">
        <p>© 2026 Booking 3D. Сервіс бронювання житла з інтер&apos;єрними 3D-турами (3ds Max).</p>
        <div className="flex gap-4 text-xs text-gray-400">
          <Link to="/search" className="hover:text-white">
            Каталог
          </Link>
          <Link to="/cabinet" className="hover:text-white">
            Кабінет гостя
          </Link>
          <Link to="/owner" className="hover:text-white">
            Для власників
          </Link>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
