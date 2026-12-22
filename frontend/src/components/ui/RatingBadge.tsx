import React from 'react';

interface RatingBadgeProps {
  rating: number | string;
  reviewsCount?: number;
}

export const RatingBadge: React.FC<RatingBadgeProps> = ({ rating, reviewsCount }) => {
  const numericRating = Number(rating) || 0;

  const getRatingLabel = (score: number) => {
    if (score >= 9.0) return 'Відмінно';
    if (score >= 8.0) return 'Дуже добре';
    if (score >= 7.0) return 'Добре';
    if (score > 0) return 'Задовільно';
    return 'Новий обʼєкт';
  };

  const badgeColor = numericRating >= 9.0 ? 'bg-booking-badge3d' : 'bg-booking-blue';

  return (
    <div className="flex items-center gap-2 flex-shrink-0">
      <div className="text-right leading-tight">
        <div className="text-xs font-semibold text-gray-900">{getRatingLabel(numericRating)}</div>
        {reviewsCount !== undefined && (
          <div className="text-[11px] text-gray-500">{reviewsCount} відгуків</div>
        )}
      </div>
      <div
        className={`flex h-8 w-8 items-center justify-center rounded-t-lg rounded-br-lg text-sm font-bold text-white shadow-sm ${badgeColor}`}
      >
        {numericRating > 0 ? numericRating.toFixed(1) : '—'}
      </div>
    </div>
  );
};
