export type UserRole = 'ADMIN' | 'USER' | 'AGENT';

export interface User {
  id: string;
  username: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  avatarUrl: string;
  status: 'ACTIVE' | 'INACTIVE';
  mustChangePassword: boolean;
  tokenVersion: number;
  createdAt: string;
}

export interface BrandingConfig {
  systemName: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  footerText: string;
  logoUrl: string;
  faviconUrl: string;
}

export interface HeroSlide {
  id: string;
  url: string;
  caption: string;
}

export interface HomepageConfig {
  headline: string;
  subtitle: string;
  ctaText: string;
  ctaDestination: string;
  heroImages: HeroSlide[];
  featuredPropertyIds: string[];
  sections: {
    showFeatured: boolean;
    showCategories: boolean;
    showCities: boolean;
    showAgents: boolean;
  };
}

export interface GeneralConfig {
  currency: 'USD' | 'SOS';
  defaultLanguage: 'so' | 'en';
  contactPhone: string;
  whatsappNumber: string;
  email: string;
  officeAddress: string;
  socialLinks: {
    facebook: string;
    instagram: string;
    linkedin: string;
    x: string;
  };
}

export interface Agent {
  id: string;
  fullName: string;
  title: string;
  phone: string;
  whatsapp: string;
  email: string;
  city: string;
  bio: string;
  photoUrl: string;
  licenseNo: string;
  active: boolean;
}

export interface Property {
  id: string;
  propertyCode: string;
  title: string;
  description: string;
  category: string;
  listingType: 'Sale' | 'Rent';
  price: number;
  currency: 'USD' | 'SOS';
  city: string;
  district: string;
  address: string;
  sizeSqm: number;
  bedrooms: number;
  bathrooms: number;
  facilities: string[];
  images: string[];
  ownerName: string;
  ownerPhone: string;
  agentId: string | null;
  listedByUserId: string | null;
  status: 'Available' | 'Rented' | 'Sold' | 'Pending Approval' | 'Rejected';
  featured: boolean;
  createdAt: string;
  updatedAt: string;
  agent?: Agent | null;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  interestType: string;
  budgetUsd: number;
  notes: string;
  assignedAgentId: string | null;
  createdAt: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  description: string;
  active: boolean;
}

export interface LocationItem {
  id: string;
  city: string;
  districts: string[];
  active: boolean;
}

export interface Inquiry {
  id: string;
  propertyId: string;
  propertyTitle: string;
  senderName: string;
  senderEmail: string;
  senderPhone: string;
  message: string;
  status: 'New' | 'Contacted' | 'Closed';
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalProperties: number;
    totalUsers: number;
    totalAgents: number;
    totalCustomers: number;
    forSale: number;
    forRent: number;
    pendingProperties: number;
    approvedProperties: number;
    rejectedProperties: number;
    totalInquiries: number;
  };
  breakdown: {
    byCity: { city: string; count: number }[];
    byCategory: { category: string; count: number }[];
  };
  recentInquiries: Inquiry[];
}
