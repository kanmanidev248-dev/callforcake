export interface ProductImage {
  url: string;
  thumb?: string;
  alt?: string;
}

export interface ProductAttribute {
  name: string;
  options: string[];
}

export interface Variation {
  _id: string;
  attributes: Record<string, string>;
  price: number;
  regularPrice?: number;
  salePrice?: number;
  sku?: string;
  inStock: boolean;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  shortDescription: string;
  description?: string;
  images: ProductImage[];
  categories: string[];
  attributes: ProductAttribute[];
  variations?: Variation[];
  basePrice?: number;
  minPrice: number;
  maxPrice: number;
  inStock?: boolean;
  menuOrder?: number;
  featuredOrder?: number | null;
  status?: 'published' | 'draft';
  totalSales?: number;
  createdAt?: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  count?: number;
}

export interface Address {
  firstName: string;
  lastName: string;
  company?: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  postcode: string;
  country?: string;
  phone: string;
}

export interface User {
  _id: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  phone?: string;
  role: 'customer' | 'admin';
  billing?: Partial<Address>;
  shipping?: Partial<Address>;
  createdAt?: string;
}

export interface CartItem {
  key: string;
  productId: string;
  variationId?: string;
  name: string;
  slug: string;
  image: string;
  attributes: Record<string, string>;
  price: number;
  quantity: number;
}

export interface OrderItem {
  product: string;
  name: string;
  slug: string;
  image: string;
  attributes: Record<string, string>;
  price: number;
  quantity: number;
  total: number;
}

export type OrderStatus =
  | 'pending'
  | 'processing'
  | 'out-for-delivery'
  | 'ready-for-pickup'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | 'failed';

export interface Order {
  _id: string;
  orderNumber: number;
  orderKey: string;
  email: string;
  items: OrderItem[];
  fulfilment: 'delivery' | 'pickup';
  shippingAddress?: Address;
  billingAddress?: Address;
  pickupLocation?: { name: string; address: string; phone: string };
  deliveryDate: string;
  deliveryTime: string;
  note?: string;
  subtotal: number;
  shippingTotal: number;
  total: number;
  paymentMethod: 'cod' | 'razorpay';
  paymentStatus: 'unpaid' | 'paid' | 'refunded' | 'failed';
  razorpayPaymentId?: string;
  status: OrderStatus;
  statusHistory?: { status: string; note: string; at: string }[];
  user?: string | { _id: string; email: string; firstName: string; lastName: string };
  createdAt: string;
}

export interface Store {
  _id: string;
  name: string;
  address: string;
  phone: string;
  mapUrl: string;
  pickup: boolean;
}

export interface Slide {
  _id?: string;
  image: string;
  subtitle: string;
  title: string;
  link: string;
}

export interface SiteSettings {
  topBarMessage: string;
  email: string;
  phones: string[];
  facebook: string;
  instagram: string;
  copyright: string;
  slides: Slide[];
  stores: Store[];
  homeSections: {
    seasonal: { enabled: boolean; title: string; text: string; category: string; linkLabel: string };
    featured: { title: string; text: string };
    tabs: { title: string; text: string };
  };
  delivery: {
    serviceablePincodes: string[];
    deliveryCharge: number;
    freeDeliveryAbove: number;
    leadTimeHours: number;
    maxDaysAhead: number;
    timeSlots: string[];
    pickupSlots: string[];
    closedDates: string[];
  };
  payments?: { cod: boolean; razorpay: boolean };
}

export interface Page {
  _id: string;
  slug: string;
  title: string;
  content: string;
}
