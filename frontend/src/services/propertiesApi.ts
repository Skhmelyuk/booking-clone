import api from './api';

export interface LocationDTO {
  id: string;
  city: string;
  country: string;
  latitude?: string | null;
  longitude?: string | null;
}

export interface AmenityDTO {
  id: string;
  name: string;
  icon_name: string;
  category: string;
}

export interface PropertyItemDTO {
  id: string;
  title: string;
  property_type: string;
  address: string;
  price_per_night: string;
  cleaning_fee: string;
  max_guests: number;
  bedrooms_count: number;
  bathrooms_count: number;
  rating_avg: string | number;
  reviews_count: number;
  location: LocationDTO;
  latitude: number | null;
  longitude: number | null;
  cover_image: string | null;
  has_3d: boolean;
  amenities: AmenityDTO[];
}

export interface Property3DImageDTO {
  id: string;
  image: string;
  is_360_panorama: boolean;
  hotspots: {
    label: string;
    pitch: number;
    yaw: number;
    target_room_type?: string;
    target_render_id?: string;
  }[];
  room_type: 'LIVING_ROOM' | 'BEDROOM' | 'KITCHEN' | 'BATHROOM' | 'TERRACE';
  room_type_display: string;
  camera_angle: string;
  render_engine: string;
  display_order: number;
  created_at?: string;
}

export interface PropertyDetailDTO extends PropertyItemDTO {
  description: string;
  house_rules: string;
  moderation_status?: string;
  moderation_note?: string;
  closures?: { id: number; check_in: string; check_out: string }[];
  is_active: boolean;
  is_favorite: boolean;
  images_3d: Property3DImageDTO[];
  images: Array<{ id: string; image: string; is_cover: boolean; display_order: number }>;
  owner: {
    id: string;

    first_name: string;
    last_name: string;
    phone?: string | null;
    avatar?: string | null;
  };
  created_at: string;
}

export interface PropertySearchParams {
  destination?: string;
  min_rating?: number;
  lat_min?: number;
  lat_max?: number;
  lng_min?: number;
  lng_max?: number;
  city?: string;
  check_in?: string;
  check_out?: string;
  guests?: number;
  min_price?: number;
  max_price?: number;
  property_type?: string;
  amenities?: string;
  has_3d?: boolean;
  ordering?: string;
  page?: number;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ReviewDTO {
  id: string;
  user: {
    id: string;

    first_name: string;
    last_name: string;
  };
  property: string;
  rating: number;
  comment: string;
  owner_reply: string;
  owner_replied_at: string | null;
  is_verified_stay: boolean;
  created_at: string;
}

export const propertiesApi = {
  getProperties: async (
    params: PropertySearchParams = {},
  ): Promise<PaginatedResponse<PropertyItemDTO>> => {
    const response = await api.get<PaginatedResponse<PropertyItemDTO>>('/properties/', { params });
    return response.data;
  },

  getPropertyById: async (id: string): Promise<PropertyDetailDTO> => {
    const response = await api.get<PropertyDetailDTO>(`/properties/${id}/`);
    return response.data;
  },

  getLocations: async (): Promise<LocationDTO[]> => {
    const response = await api.get<LocationDTO[]>('/locations/');
    return response.data;
  },

  getAmenities: async (): Promise<AmenityDTO[]> => {
    const response = await api.get<AmenityDTO[]>('/amenities/');
    return response.data;
  },

  getReviews: async (propertyId: string): Promise<ReviewDTO[]> => {
    const response = await api.get<ReviewDTO[]>(`/properties/${propertyId}/reviews/`);
    return response.data;
  },

  createReview: async (
    propertyId: string,
    payload: { rating: number; comment: string },
  ): Promise<ReviewDTO> => {
    const response = await api.post<ReviewDTO>(`/properties/${propertyId}/reviews/`, payload);
    return response.data;
  },

  upload3DRender: async (propertyId: string, formData: FormData): Promise<Property3DImageDTO> => {
    const response = await api.post<Property3DImageDTO>(
      `/properties/${propertyId}/images-3d/`,
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    );
    return response.data;
  },
};
