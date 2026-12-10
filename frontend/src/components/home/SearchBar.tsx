import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Search, Users } from 'lucide-react';

interface SearchBarProps {
  initialCity?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
}

function SearchBar({
  initialCity = '',
  initialCheckIn = '',
  initialCheckOut = '',
  initialGuests = 2,
}: SearchBarProps) {
  const navigate = useNavigate();
  const today = new Date().toISOString().split('T')[0];

  const [city, setCity] = useState(initialCity);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(initialGuests);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city.trim()) params.set('city', city.trim());
    if (checkIn) params.set('check_in', checkIn);
    if (checkOut) params.set('check_out', checkOut);
    if (guests > 0) params.set('guests', String(guests));

    navigate(`/search?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSearch}
      className="mx-auto -mt-7 max-w-6xl rounded-xl border-4 border-booking-yellow bg-white p-2 shadow-xl"
    >
      <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
        <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 md:col-span-4">
          <MapPin className="h-5 w-5 flex-shrink-0 text-gray-400" />
          <input
            type="text"
            placeholder="Куди ви їдете? (напр., Львів, Київ)"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full text-sm text-gray-900 outline-none placeholder:text-gray-400"
          />
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 md:col-span-3">
          <Calendar className="h-4 w-4 flex-shrink-0 text-gray-400" />
          <input
            type="date"
            min={today}
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            aria-label="Дата заїзду"
            className="w-full text-xs text-gray-900 outline-none sm:text-sm"
          />
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 md:col-span-2">
          <Calendar className="h-4 w-4 flex-shrink-0 text-gray-400" />
          <input
            type="date"
            min={checkIn || today}
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            aria-label="Дата виїзду"
            className="w-full text-xs text-gray-900 outline-none sm:text-sm"
          />
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 md:col-span-1">
          <Users className="h-4 w-4 flex-shrink-0 text-gray-400" />
          <input
            type="number"
            min={1}
            max={16}
            value={guests}
            onChange={(e) => setGuests(Math.max(1, Number(e.target.value)))}
            aria-label="Кількість гостей"
            className="w-full text-sm text-gray-900 outline-none"
          />
        </div>

        <button
          type="submit"
          className="flex items-center justify-center gap-2 rounded-lg bg-booking-blue-light px-5 py-2.5 text-sm font-bold text-white transition hover:bg-booking-blue md:col-span-2"
        >
          <Search className="h-4 w-4" />
          <span>Знайти</span>
        </button>
      </div>
    </form>
  );
}

export default SearchBar;
