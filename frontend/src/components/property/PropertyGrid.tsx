import type { PropertyItemDTO } from '../../services/propertiesApi';
import PropertyCard from './PropertyCard';

interface PropertyGridProps {
  properties: PropertyItemDTO[];
  loading: boolean;
}

function PropertyGrid({ properties, loading }: PropertyGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse overflow-hidden rounded-xl border border-booking-border bg-white shadow-sm"
          >
            <div className="h-52 bg-gray-200" />
            <div className="space-y-3 p-4">
              <div className="h-5 w-3/4 rounded bg-gray-200" />
              <div className="h-4 w-1/2 rounded bg-gray-100" />
              <div className="h-5 w-1/3 rounded bg-gray-200" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (properties.length === 0) {
    return (
      <div className="rounded-xl border border-booking-border bg-white p-10 text-center text-gray-500">
        Помешкання тимчасово відсутні. Переконайтеся, що бекенд запущено та виконано сідер даних.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {properties.map((property) => (
        <PropertyCard key={property.id} property={property} />
      ))}
    </div>
  );
}

export default PropertyGrid;
