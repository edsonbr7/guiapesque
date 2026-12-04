export type PlanCode = 'free' | 'essential' | 'premium';
export type ListingType = 'business' | 'professional';
export type SubscriptionStatus = 'free' | 'active' | 'pending' | 'overdue' | 'suspended';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';
export type CityStatus = 'active' | 'coming_soon' | 'inactive';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'admin';
  createdAt?: unknown;
}

export interface City {
  id: string;
  name: string;
  state: string;
  slug: string;
  status: CityStatus;
  isPrimary: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  order: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Plan {
  id: string;
  code: PlanCode;
  name: string;
  priceMonthly: number;
  tagline: string;
  benefits: string[];
  highlighted: boolean;
  isActive: boolean;
  order: number;
  updatedAt?: unknown;
}

export interface Listing {
  id: string;
  name: string;
  listingType: ListingType;
  categoryId: string;
  categoryName: string;
  cityId: string;
  cityName: string;
  planCode: PlanCode;
  isFeatured: boolean;
  isActive: boolean;
  isDemo: boolean;
  description: string;
  services: string[];
  address: string;
  neighborhood: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  openingHours: string;
  mapsQuery: string;
  logoUrl: string;
  galleryUrls: string[];
  ownerName: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt: string;
  viewsCount: number;
  whatsappClicks: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Promotion {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  listingId: string;
  listingName: string;
  whatsapp: string;
  cityName: string;
  validUntil: string;
  discountLabel: string;
  isActive: boolean;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubmissionRequest {
  id: string;
  businessName: string;
  listingType: ListingType;
  ownerName: string;
  categoryId: string;
  categoryName: string;
  whatsapp: string;
  phone: string;
  address: string;
  cityId: string;
  cityName: string;
  description: string;
  instagram: string;
  openingHours: string;
  desiredPlan: PlanCode;
  photoUrls: string[];
  status: SubmissionStatus;
  adminNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  listingId: string;
  listingName: string;
  planCode: 'essential' | 'premium';
  amount: number;
  paymentMethod: string;
  referenceMonth: string;
  paidAt: string;
  validUntil: string;
  notes: string;
  recordedBy: string;
  createdAt?: unknown;
}
