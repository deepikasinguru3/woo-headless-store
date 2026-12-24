// Types for the WooCommerce Store API (wc/store/v1) and REST API (wc/v3).
// Only the fields this storefront uses are listed; the APIs return more.

export interface CurrencyInfo {
  currency_code: string;
  currency_symbol: string;
  currency_minor_unit: number;
  currency_decimal_separator: string;
  currency_thousand_separator: string;
  currency_prefix: string;
  currency_suffix: string;
}

export interface ProductPrices extends CurrencyInfo {
  price: string; // minor units, e.g. "1999" = 19.99
  regular_price: string;
  sale_price: string;
  price_range: { min_amount: string; max_amount: string } | null;
}

export interface WooImage {
  id: number;
  src: string;
  thumbnail: string;
  srcset: string;
  sizes: string;
  name: string;
  alt: string;
}

export interface CategoryRef {
  id: number;
  name: string;
  slug: string;
}

export interface ProductAttribute {
  id: number;
  name: string;
  taxonomy: string | null;
  has_variations: boolean;
  terms: { id: number; name: string; slug: string }[];
}

export interface ProductVariationRef {
  id: number;
  attributes: { name: string; value: string }[];
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  type: "simple" | "variable" | "grouped" | "external" | string;
  sku: string;
  short_description: string;
  description: string;
  on_sale: boolean;
  prices: ProductPrices;
  average_rating: string;
  review_count: number;
  images: WooImage[];
  categories: CategoryRef[];
  attributes: ProductAttribute[];
  variations: ProductVariationRef[];
  has_options: boolean;
  is_purchasable: boolean;
  is_in_stock: boolean;
  is_on_backorder: boolean;
  low_stock_remaining: number | null;
  stock_availability: { text: string; class: string };
  add_to_cart: { minimum: number; maximum: number; multiple_of: number };
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  parent: number;
  count: number;
  image: WooImage | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  totalPages: number;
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

export interface CartItem {
  key: string;
  id: number;
  quantity: number;
  name: string;
  sku: string;
  permalink: string;
  images: WooImage[];
  variation: { attribute: string; value: string }[];
  quantity_limits: { minimum: number; maximum: number; multiple_of: number };
  prices: ProductPrices;
  totals: CurrencyInfo & { line_subtotal: string; line_total: string };
}

export interface ShippingRate {
  rate_id: string;
  name: string;
  price: string;
  selected: boolean;
  currency_minor_unit: number;
}

export interface ShippingPackage {
  package_id: number;
  name: string;
  shipping_rates: ShippingRate[];
}

export interface Cart {
  items: CartItem[];
  items_count: number;
  needs_shipping: boolean;
  coupons: { code: string; totals: CurrencyInfo & { total_discount: string } }[];
  shipping_rates: ShippingPackage[];
  billing_address: BillingAddress;
  shipping_address: Address;
  totals: CurrencyInfo & {
    total_items: string;
    total_discount: string;
    total_shipping: string | null;
    total_tax: string;
    total_price: string;
  };
  errors: { code: string; message: string }[];
}

export interface CheckoutResult {
  order_id: number;
  status: string;
  order_key: string;
  payment_result: { payment_status: string; redirect_url: string };
}

// ---- REST API v3 (authenticated, server-side only) ----

export interface RestOrder {
  id: number;
  number: string;
  order_key: string;
  status: string;
  currency: string;
  currency_symbol: string;
  date_created: string;
  total: string;
  shipping_total: string;
  discount_total: string;
  total_tax: string;
  customer_id: number;
  payment_method: string;
  payment_method_title: string;
  transaction_id: string;
  meta_data?: { id?: number; key: string; value: unknown }[];
  billing: BillingAddress;
  shipping: Address;
  line_items: {
    id: number;
    name: string;
    product_id: number;
    variation_id: number;
    quantity: number;
    total: string;
    sku: string;
    image?: { src: string };
  }[];
}

export interface RestCustomer {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  username: string;
  billing: BillingAddress;
  shipping: Address;
}
