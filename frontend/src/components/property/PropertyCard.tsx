import { Link } from 'react-router-dom';
import { MapPin, Users } from 'lucide-react';
import type { PropertyItemDTO } from '../../services/propertiesApi';
import { Badge3D } from '../ui/Badge3D';
import { RatingBadge } from '../ui/RatingBadge';

interface PropertyCardProps {
  property: PropertyItemDTO;
}

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=800&q=80';

function PropertyCard({ property }: PropertyCardProps) {
  return (
    <Link
      to={`/properties/${property.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-booking-border bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="relative h-52 w-full overflow-hidden bg-gray-200">
        <img
          src={property.cover_image || FALLBACK_IMAGE}
          alt={property.title}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        {property.has_3d && (
          <div className="absolute left-3 top-3">
            <Badge3D size="sm" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-base font-bold text-gray-900 group-hover:text-booking-blue">
              {property.title}
            </h3>
            <RatingBadge rating={property.rating_avg} reviewsCount={property.reviews_count} />
          </div>

          <p className="mt-1.5 flex items-center gap-1 text-xs text-gray-500">
            <MapPin className="h-3.5 w-3.5 text-gray-400" />
            <span>
              {property.location.city}, {property.address}
            </span>
          </p>
        </div>

        <div className="mt-4 flex items-end justify-between border-t border-gray-100 pt-3">
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <Users className="h-3.5 w-3.5" />
            <span>до {property.max_guests} гостей</span>
          </div>
          <div className="text-right">
            <span className="block text-[11px] text-gray-400">за 1 ніч</span>
            <span className="text-lg font-extrabold text-booking-blue">
              {Number(property.price_per_night).toLocaleString()} грн
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default PropertyCard;
