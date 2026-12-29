export type UserRole = "member" | "admin";
export type SellerType = "pilot" | "store";
export type ServiceCategory = "training" | "repair";

export interface ServiceProgram {
  id: string;
  slug: string;
  category: ServiceCategory;
  title: string;
  subtitle: string | null;
  description: string | null;
  price: number;
  duration_label: string | null;
  location: string | null;
  image_url: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}
export type ListingType = "official_merch" | "sparepart" | "rental";
export type ItemCondition = "new" | "used";
export type ModerationStatus = "pending_review" | "approved" | "rejected";
export type PaymentStatus = "pending" | "paid" | "expired" | "failed";
export type FulfillmentStatus =
  | "waiting_payment"
  | "to_process"
  | "shipped"
  | "delivered"
  | "completed"
  | "cancelled";
export type RentalStatus =
  | "reserved"
  | "picked_up"
  | "returned"
  | "deposit_refunded"
  | "deposit_forfeited"
  | "cancelled";
export type PayoutStatus = "pending" | "transferred";
export type FeeType = "percentage" | "fixed" | "hybrid";
export type PaymentGateway = "midtrans" | "xendit";

export interface PayoutBankAccount {
  id: string;
  bank: string;
  account_number: string;
  account_holder: string;
  is_primary?: boolean;
}

export interface Profile {
  id: string;
  callsign: string;
  full_name: string;
  avatar_url: string | null;
  whatsapp: string | null;
  city_id: string | null;
  city_name: string | null;
  province_id: string | null;
  street_address: string | null;
  kelurahan: string | null;
  kecamatan: string | null;
  district_id: string | null;
  subdistrict_id: string | null;
  province_name: string | null;
  rajaongkir_destination_id: string | null;
  postal_code: string | null;
  specialty: string | null;
  role: UserRole;
  seller_type?: SellerType;
  store_name?: string | null;
  is_seller_verified: boolean;
  payout_bank_info: PayoutBankAccount[];
  bio: string | null;
  socials: Record<string, string>;
  is_banned: boolean;
  banned_at: string | null;
  banned_by: string | null;
  ban_reason: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PilotRig {
  id: string;
  pilot_id: string;
  name: string;
  category: string;
  frame: string | null;
  motors: string | null;
  fc_esc: string | null;
  vtx_system: string | null;
  rx_system?: string | null;
  camera: string | null;
  specs_summary: string | null;
  photo_url: string | null;
  is_primary: boolean;
  created_at: string;
}

export interface PlatformSettings {
  id: "global";
  seller_fee_type: FeeType;
  seller_fee_percent: number;
  seller_fee_fixed: number;
  require_listing_approval: boolean;
  admin_notification_emails?: string[];
  updated_by: string | null;
  updated_at: string;
}

export interface Product {
  id: string;
  seller_id: string;
  listing_type: ListingType;
  sku: string | null;
  name: string;
  slug: string;
  description: string | null;
  condition: ItemCondition;
  base_price: number;
  deposit_amount: number;
  weight_grams: number;
  origin_city_id: string | null;
  origin_city_name: string | null;
  specs: Record<string, string>;
  images: string[];
  moderation_status: ModerationStatus;
  moderation_note: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string | null;
  label: string;
  attributes: Record<string, string>;
  price_override: number | null;
  stock: number;
}

export interface Promotion {
  id: string;
  title: string;
  subtitle: string | null;
  badge_text: string;
  image_url: string | null;
  cta_label: string;
  cta_href: string;
  promo_code: string | null;
  show_as_highlight: boolean;
  show_as_popup: boolean;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  buyer_id: string;
  payment_status: PaymentStatus;
  subtotal: number;
  shipping_total: number;
  deposit_total: number;
  total_amount: number;
  shipping_address: Record<string, string>;
  payment_gateway: PaymentGateway | null;
  payment_method: string | null;
  payment_ref: string | null;
  rejection_reason?: string | null;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubOrder {
  id: string;
  order_id: string;
  seller_id: string;
  fulfillment_status: FulfillmentStatus;
  courier: string | null;
  shipping_cost: number;
  tracking_number: string | null;
  tracking_url?: string | null;
  picked_up_at?: string | null;
  shipped_at?: string | null;
  subtotal: number;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  sub_order_id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  unit_price: number;
  custom_notes: string | null;
}

export interface RentalBooking {
  id: string;
  product_id: string;
  renter_id: string;
  sub_order_id: string | null;
  start_date: string;
  end_date: string;
  total_days: number;
  daily_rate: number;
  deposit_amount: number;
  rental_status: RentalStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SellerPayout {
  id: string;
  seller_id: string;
  sub_order_id: string;
  gross_amount: number;
  platform_fee_snapshot: Record<string, unknown>;
  platform_fee: number;
  net_amount: number;
  payout_status: PayoutStatus;
  transfer_proof_url: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface EventItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  location: string;
  city: string | null;
  event_date: string;
  description: string | null;
  cover_image: string | null;
  max_participants: number | null;
  registration_fee: number;
  is_published: boolean;
  created_at: string;
}

export interface FlySpot {
  id: string;
  slug: string;
  name: string;
  city: string;
  spot_type: string;
  difficulty?: string;
  access_type?: string;
  best_time?: string | null;
  coordinates: string | null;
  map_embed_url?: string | null;
  description: string | null;
  cover_image: string | null;
  safety_notes: string | null;
  is_published: boolean;
  created_at: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  album_name?: string | null;
  category: string;
  pilot_id: string | null;
  media_type: "photo" | "video";
  media_url: string;
  media_urls?: string[];
  thumbnail_url: string | null;
  is_featured: boolean;
  created_at: string;
}

export interface RepairBooking {
  id: string;
  booking_code: string;
  pilot_id: string;
  rig_id: string | null;
  service_type: string;
  issue_notes: string | null;
  scheduled_at: string;
  estimated_fee: number;
  status: "booked" | "in_progress" | "done" | "cancelled";
  created_at: string;
}

export type FormFieldType =
  | "text"
  | "textarea"
  | "number"
  | "tel"
  | "email"
  | "select"
  | "checkbox";

export interface RegistrationFormField {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
}

export interface EventRegistrationForm {
  id: string;
  name: string;
  event_id: string | null;
  fields: RegistrationFormField[];
  registration_fee: number;
  payment_enabled: boolean;
  payment_methods: string[];
  payment_instructions: string | null;
  payment_qr_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface HeroBanner {
  id: string;
  headline: string;
  description: string;
  image_url: string;
  image_alt: string;
  primary_cta_label: string;
  primary_cta_href: string;
  secondary_cta_label: string;
  secondary_cta_href: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SiteSettings {
  id: "global";
  short_description: string;
  address: string;
  operating_hours: string;
  contact_whatsapp: string | null;
  contact_email: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  tiktok_url: string | null;
  discord_url: string | null;
  coming_soon_mode?: boolean;
  updated_by: string | null;
  updated_at: string;
}

export type CommunityTag =
  | "general"
  | "freestyle"
  | "race"
  | "repair"
  | "flyday"
  | "wtb";

export type CommunityModerationStatus = "active" | "warning" | "removed";

export interface CommunityPost {
  id: string;
  author_id: string;
  parent_id: string | null;
  content: string;
  tag: CommunityTag;
  images: string[];
  is_pinned?: boolean;
  moderation_status: CommunityModerationStatus;
  moderation_note: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  created_at: string;
  updated_at: string;
}

export type ModerationActionMode = "block" | "flag_warning";

export interface CommunityModerationRules {
  id: "global";
  is_enabled: boolean;
  action_mode: ModerationActionMode;
  blocked_words: string[];
  warning_message: string;
  updated_by: string | null;
  updated_at: string;
}

export interface ManualBankAccount {
  id: string;
  bank: string;
  account_number: string;
  account_holder: string;
  notes?: string;
}

export interface PaymentSettings {
  id: "global";
  qris_enabled: boolean;
  qris_label: string;
  qris_image_url: string | null;
  qris_instructions: string;
  manual_transfer_enabled: boolean;
  manual_transfer_accounts: ManualBankAccount[];
  manual_transfer_instructions: string;
  confirmation_whatsapp: string | null;
  updated_by: string | null;
  updated_at: string;
}
