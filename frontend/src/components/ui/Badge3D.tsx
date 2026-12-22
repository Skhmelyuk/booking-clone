import React from 'react';
import { Box, Sparkles } from 'lucide-react';

interface Badge3DProps {
  size?: 'sm' | 'md';
  showSparkle?: boolean;
}

export const Badge3D: React.FC<Badge3DProps> = ({ size = 'md', showSparkle = true }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-booking-blue to-booking-blue-light font-semibold text-white shadow-sm ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs tracking-wide'
      }`}
    >
      <Box className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>3D ТУР</span>
      {showSparkle && <Sparkles className="h-3 w-3 text-booking-yellow" />}
    </span>
  );
};
