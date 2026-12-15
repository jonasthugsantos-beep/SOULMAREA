export interface ProductColor {
  name: string;
  hex: string;
  imageIndex?: number;
}

export interface Product {
  id: string;
  slug: string;
  code: string;
  name: string;
  description?: string;
  price: number;
  promoPrice?: number | null;
  installmentsText?: string;
  categoryId?: string;
  categorySlug: string;
  collectionIds?: string[];
  sizes: string[];
  colors: ProductColor[];
  images: string[];
  stock: number;
  isNew: boolean;
  isFeatured: boolean;
  isPublished: boolean;
  salesCount: number;
  sizeGuide?: string;
  complementIds?: string[];
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isPreviewOnly?: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  order: number;
  active: boolean;
  showInMenu: boolean;
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Collection {
  id: string;
  name: string;
  slug: string;
  subtitle?: string;
  description?: string;
  coverImage?: string;
  isFeatured: boolean;
  isPublished: boolean;
  order: number;
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Banner {
  id: string;
  title: string;
  subtitle?: string;
  ctaText?: string;
  ctaLink?: string;
  desktopImage?: string;
  mobileImage?: string;
  videoUrl?: string;
  position: 'hero' | 'editorial' | 'promo';
  active: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Campaign {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl: string;
  ctaText?: string;
  ctaLink?: string;
  active: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NavItemConfig {
  label: string;
  path: string;
  highlight?: boolean;
}

export interface InstagramGalleryItem {
  id: string;
  imageUrl: string;
  caption?: string;
  permalink: string;
  mediaType?: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
}

export interface StyleCardItem {
  id: string;
  title: string;
  subtitle: string;
  link: string;
  imageUrl: string;
  order: number;
  active?: boolean;
}

export interface StoreSettings {
  brandName: string;
  logoUrl?: string;
  whatsapp?: string;
  instagramUrl?: string;
  email?: string;
  address?: string;
  supportHours?: string;
  institutionalText?: string;
  privacyPolicy?: string;
  returnsPolicy?: string;
  shippingInfo?: string;
  installmentMax?: number;
  navItems?: NavItemConfig[];
  instagramGallery?: InstagramGalleryItem[];
  styleSectionSubtitle?: string;
  styleSectionTitle?: string;
  styleCards?: StyleCardItem[];
  paymentMethods?: string[];
  originCep?: string;
  correiosPacEnabled?: boolean;
  correiosSedexEnabled?: boolean;
  seeded?: boolean;
  updatedAt?: unknown;
}

export interface IntegrationSettings {
  originCep?: string;
  correiosPacEnabled?: boolean;
  correiosSedexEnabled?: boolean;
  melhorEnvioEnabled?: boolean;
  jadlogEnabled?: boolean;
  mercadoPagoEnabled?: boolean;
  infinitePayEnabled?: boolean;
  pixEnabled?: boolean;
  creditCardEnabled?: boolean;
  instagramEmbedMode?: 'gallery' | 'meta_api';
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  slug: string;
  code: string;
  name: string;
  image: string;
  price: number;
  promoPrice?: number | null;
  size: string;
  color: ProductColor;
  quantity: number;
  maxStock: number;
  isPreviewOnly?: boolean;
}

export interface ShippingAddress {
  cep: string;
  state: string;
  city: string;
  neighborhood: string;
  street: string;
  number: string;
  complement?: string;
}

export interface ShippingQuote {
  id: string;
  carrier: string;
  service: string;
  price: number;
  estimatedDays: number;
}

export interface OrderItem {
  productId: string;
  code: string;
  name: string;
  size: string;
  colorName: string;
  colorHex: string;
  quantity: number;
  unitPrice: number;
  image: string;
}

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus =
  | 'pending'
  | 'awaiting_confirmation'
  | 'paid'
  | 'failed'
  | 'refunded';

export type PaymentMethod =
  | 'mercado_pago'
  | 'infinite_pay'
  | 'pix'
  | 'credit_card'
  | 'whatsapp_assisted';

export interface OrderStatusHistoryItem {
  status: string;
  note: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string | null;
  customerName: string;
  customerEmail: string;
  customerWhatsapp: string;
  customerCpf?: string;
  shippingAddress: ShippingAddress;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shippingCost: number;
  shippingMethod?: string;
  total: number;
  couponCode?: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  trackingCode?: string;
  paymentProviderId?: string;
  statusHistory?: OrderStatusHistoryItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerRecord {
  id: string;
  userId?: string | null;
  name: string;
  email: string;
  whatsapp?: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrder: number;
  active: boolean;
  usageCount: number;
  expiresAt?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  role: 'customer' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email?: string;
  whatsapp?: string;
  cpf?: string;
  cep?: string;
  state?: string;
  city?: string;
  neighborhood?: string;
  street?: string;
  number?: string;
  complement?: string;
  updatedAt?: unknown;
}

export interface ServerIntegrationHealth {
  vercelBlobConfigured: boolean;
  mercadoPagoConfigured: boolean;
  infinitePayConfigured: boolean;
  melhorEnvioConfigured: boolean;
  correiosConfigured: boolean;
  instagramApiConfigured: boolean;
}
