import api from './api';
import type { PropertyDetailDTO, PropertyItemDTO } from './propertiesApi';

export interface BookingRecordDTO {
  id: string;
  property: PropertyItemDTO;
  user?: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    phone?: string | null;
  };
  check_in: string;
  check_out: string;
  guests_count: number;
  nights_count: number;
  total_price: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  status_display: string;
  payment_status: string;
  guest_name?: string;
  guest_email?: string;
  guest_phone?: string;
  special_requests?: string;
  can_cancel: boolean;
  created_at: string;
}

export interface CreateOwnerPropertyPayload {
  location_id: string;
  title: string;
  description: string;
  property_type: string;
  address: string;
  price_per_night: number;
  cleaning_fee: number;
  max_guests: number;
  bedrooms_count: number;
  bathrooms_count: number;
  amenity_ids: string[];
}

export const cabinetApi = {
  getMyBookings: async (
    filter?: 'active' | 'past' | 'cancelled' | 'current' | 'upcoming',
  ): Promise<BookingRecordDTO[]> => {
    const response = await api.get<BookingRecordDTO[]>('/bookings/my/', {
      params: filter ? { filter } : undefined,
    });
    return response.data;
  },

  cancelBooking: async (bookingId: string): Promise<BookingRecordDTO> => {
    const response = await api.patch<BookingRecordDTO>(`/bookings/my/${bookingId}/cancel/`);
    return response.data;
  },

  getFavorites: async (): Promise<PropertyItemDTO[]> => {
    const response = await api.get<PropertyItemDTO[]>('/favorites/');
    return response.data;
  },

  toggleFavorite: async (propertyId: string, currentlyFavorite: boolean): Promise<void> => {
    if (currentlyFavorite) {
      await api.delete(`/favorites/${propertyId}/`);
    } else {
      await api.post(`/favorites/${propertyId}/`);
    }
  },

  getPropertyCalendar: async (
    propertyId: string,
  ): Promise<Array<{ check_in: string; check_out: string }>> => {
    const response = await api.get<Array<{ check_in: string; check_out: string }>>(
      `/properties/${propertyId}/calendar/`,
    );
    return response.data;
  },

  getOwnerProperties: async (): Promise<PropertyDetailDTO[]> => {
    const response = await api.get<PropertyDetailDTO[]>('/owner/properties/');
    return response.data;
  },

  createOwnerProperty: async (payload: CreateOwnerPropertyPayload): Promise<PropertyDetailDTO> => {
    const response = await api.post<PropertyDetailDTO>('/owner/properties/', payload);
    return response.data;
  },

  deleteOwnerProperty: async (propertyId: string): Promise<void> => {
    await api.delete(`/owner/properties/${propertyId}/`);
  },

  getOwnerBookings: async (): Promise<BookingRecordDTO[]> => {
    const response = await api.get<BookingRecordDTO[]>('/owner/bookings/');
    return response.data;
  },
};
