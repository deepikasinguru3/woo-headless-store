// Shared types. Money is always stored and passed as integer minor units (paise/cents).

export interface Variant {
  id: number;
  productId: number;
  name: string;
  sku: string;
  price: number | null; // null = use the product price
  stock: number;
  sort: number;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  salePrice: number | null;
  sku: string;
  stock: number;
  manageStock: boolean;
  status: "published" | "draft";
  featured: boolean;
  categoryId: number | null;
  categoryName: string | null;
  categorySlug: string | null;
  images: string[];
  salesCount: number;
  createdAt: string;
  variants: Variant[];
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  parentId: number | null;
  sort: number;
  productCount: number;
}

export interface Address {
  first_name: string;
  last_name: string;
  company: string;
  address_1: string;
  address_2: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  phone: string;
}

export interface BillingAddress extends Address {
  email: string;
}

export interface Settings {
  storeName: string;
  shippingFlatRate: number;
  freeShippingOver: number | null;
  lowStockThreshold: number;
}

export interface OrderItem {
  productId: number;
  variantId: number | null;
  name: string;
  variantName: string | null;
  sku: string;
  price: number;
  quantity: number;
  total: number;
  image: string | null;
}

export type OrderStatus = "pending" | "processing" | "on-hold" | "completed" | "cancelled" | "refunded";

export interface Order {
  id: number;
  orderKey: string;
  userId: number | null;
  status: OrderStatus;
  email: string;
  billing: BillingAddress;
  shipping: Address;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shippingTotal: number;
  total: number;
  couponCode: string | null;
  paymentMethod: string;
  customerNote: string;
  adminNote: string;
  createdAt: string;
}

export interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: "customer" | "admin";
  billing: Partial<BillingAddress>;
  shipping: Partial<Address>;
  createdAt: string;
}

export interface Coupon {
  id: number;
  code: string;
  type: "percent" | "fixed";
  amount: number; // percent (e.g. 10) or minor units for fixed
  minSubtotal: number;
  maxUses: number | null;
  usageCount: number;
  expiresAt: string | null;
  active: boolean;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  totalPages: number;
}
