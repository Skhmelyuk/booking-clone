import React from 'react';
import { CalendarDays } from 'lucide-react';

interface DateRangePickerProps {
  checkIn: string;
  checkOut: string;
  onChangeCheckIn: (value: string) => void;
  onChangeCheckOut: (value: string) => void;
  bookedRanges?: Array<{ check_in: string; check_out: string }>;
}

export const DateRangePicker: React.FC<DateRangePickerProps> = ({
  checkIn,
  checkOut,
  onChangeCheckIn,
  onChangeCheckOut,
  bookedRanges = [],
}) => {
  const today = new Date().toISOString().split('T')[0];

  const hasConflict = Boolean(
    checkIn &&
      checkOut &&
      bookedRanges.some((range) => range.check_in < checkOut && range.check_out > checkIn)
  );

  const nights =
    checkIn && checkOut && checkOut > checkIn
      ? Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24))
      : 0;

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-gray-700">
            <CalendarDays className="h-3.5 w-3.5 text-booking-blue" />
            Заїзд
          </label>
          <input
            type="date"
            min={today}
            value={checkIn}
            onChange={(e) => onChangeCheckIn(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-booking-blue"
          />
        </div>
        <div>
          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-gray-700">
            <CalendarDays className="h-3.5 w-3.5 text-booking-blue" />
            Виїзд
          </label>
          <input
            type="date"
            min={checkIn || today}
            value={checkOut}
            onChange={(e) => onChangeCheckOut(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-booking-blue"
          />
        </div>
      </div>

      {nights > 0 && (
        <p className="text-xs text-gray-600">
          Тривалість проживання: <span className="font-semibold text-gray-900">{nights} ночей</span>
        </p>
      )}

      {hasConflict && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          Обрані дати перетинаються з уже підтвердженим бронюванням. Оберіть інший період.
        </p>
      )}
    </div>
  );
};
