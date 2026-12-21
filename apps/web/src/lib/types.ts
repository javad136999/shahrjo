/** Shared client types (mirror of the API contracts). */

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface ProvinceRef {
  id: number;
  name: string;
  slug: string;
}

export interface City {
  id: number;
  name: string;
  slug: string;
  isFeatured: boolean;
  latitude: number | null;
  longitude: number | null;
  province: ProvinceRef;
}

export interface MeResponse {
  id: number;
  phone: string;
  fullName: string | null;
  avatarUrl: string | null;
  cityId: number | null;
  hasSelectedCity: boolean;
  status: string;
  roles: string[];
  createdAt: string;
  address: string | null;
  postalCode: string | null;
}

export interface VerifyOtpResponse extends Tokens {
  user: { id: number; phone: string; cityId: number | null };
}

/** Dashboard feeds (Phase 4). */
export interface NewsItem {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  coverUrl: string | null;
  publishedAt: string | null;
  category: { name: string; slug: string } | null;
}

export interface AdItem {
  id: number;
  title: string;
  price: number | null;
  coverUrl: string | null;
  viewCount: number;
  publishedAt: string | null;
  neighborhood: string | null;
  category: { name: string; slug: string; icon: string | null; color: string | null };
}

export interface BusinessItem {
  id: number;
  name: string;
  slug: string;
  logoUrl: string | null;
  address: string | null;
  phone: string | null;
  rating: number;
  ratingCount: number;
  subscriptionTier: string;
  category: { name: string; slug: string; icon: string | null; color: string | null };
}

/** Lightweight city service-directory entry; not a Business profile. */
export interface ServiceListingItem {
  id: number;
  name: string;
  phone: string;
  description: string | null;
  category: { name: string; slug: string; icon: string | null };
  rating: number;
  ratingCount: number;
  userRating?: number;
}

export interface ServiceListingWallPromo {
  postId: number;
  createdAt: string;
  listing: Pick<ServiceListingItem, 'id' | 'name' | 'phone' | 'description' | 'category'>;
}

export interface ServiceListingWallPromos {
  activeCount: number;
  publishedCount: number;
  missingCount: number;
  listings: ServiceListingWallPromo[];
  daily: ServiceListingWallPromo | null;
}

export interface LocalCity {
  id: number;
  slug: string;
  name: string;
}

/** Ad submission (Phase 5). */
export interface AdCategoryOption {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
}

export interface UploadedImage {
  id: number;
  url: string;
}

export interface CreatedAd {
  id: number;
  title: string;
  status: string;
  price: number | null;
  imageUrls: string[];
  createdAt: string;
  expiresAt: string | null;
}

export interface MyAdItem {
  id: number;
  title: string;
  status: string;
  price: number | null;
  coverUrl: string | null;
  imageCount: number;
  rejectedReason: string | null;
  createdAt: string;
  expiresAt: string | null;
}

/** Subscriptions + Cafe Bazaar in-app billing. */
export interface PlanItem {
  id: number;
  code: string;
  tier: 'GOLD' | 'SILVER' | 'FREE';
  label: string;
  badge: string | null;
  durationDays: number;
  price: number;
  sortOrder: number;
}

export interface CheckoutSession {
  paymentId: number;
  productId: string;
  packageName: string;
  amount: number;
}

export interface PaymentHistoryItem {
  id: number;
  amount: number;
  status: string;
  provider: string;
  refId: string | null;
  createdAt: string;
  plan: { code: string; label: string; tier: string };
  business: { id: number; name: string } | null;
}

export interface MySubscription {
  id: number;
  tier: string;
  status: string;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  plan: { code: string; label: string; tier: string };
  business: { id: number; name: string } | null;
}

/** Admin panel (Phase 8). */
export interface AdminOverview {
  pendingAds: number;
  pendingBusinesses: number;
  pendingSubscriptions: number;
  approvedAds: number;
  approvedBusinesses: number;
  activeSubscriptions: number;
  verifiedUsers: number;
}

export interface AdminRewardUser {
  id: number;
  phone: string;
  fullName: string | null;
  createdAt: string;
  rewardGiven: boolean;
  rewardGivenAt: string | null;
  city: { id: number; name: string } | null;
}

/** Site visits (Phase 13): one point per day / month / year bucket. */
export interface VisitPoint {
  key: string; // 2026-10-07 | 2026-10 | 2026
  visits: number;
}

export interface VisitSeries {
  total: number; // today / this month / this year
  series: VisitPoint[]; // last 30 days / 12 months / 3 years
}

export interface VisitStats {
  daily: VisitSeries;
  monthly: VisitSeries;
  yearly: VisitSeries;
}

export interface QueueAd {
  id: number;
  title: string;
  status: string;
  rejectedReason: string | null;
  createdAt: string;
  viewCount: number;
  city: { id: number; name: string };
  owner: { id: number; phone: string; fullName: string | null };
  category: { name: string; icon: string | null };
  coverUrl: string | null;
  imageCount: number;
}

export interface QueueBusiness {
  id: number;
  name: string;
  slug: string;
  status: string;
  phone: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  subscriptionTier: string;
  subscriptionStatus: string;
  subscriptionExpiresAt: string | null;
  createdAt: string;
  city: { id: number; name: string };
  owner: { id: number; phone: string; fullName: string | null };
  category: { name: string; icon: string | null };
  /** Newest Bazaar payment attempt; null = never started a checkout. */
  payment: {
    id: number;
    provider: string;
    status: string;
    amount: number;
    paidAt: string | null;
    createdAt: string;
    plan: { code: string; label: string; tier: string; durationDays: number };
  } | null;
}

export interface QueueServiceListing {
  id: number;
  name: string;
  phone: string;
  description: string | null;
  createdAt: string;
  city: { id: number; name: string };
  owner: { id: number; phone: string; fullName: string | null };
  category: { name: string; icon: string | null };
}

export interface QueueSubscription {
  id: number;
  tier: string;
  status: string;
  createdAt: string;
  plan: { code: string; label: string; tier: string; durationDays: number };
  manualPayment: { id: number; provider: string; status: string; amount: number; invoiceUrl: string | null; createdAt: string } | null;
  business: { id: number; name: string; city: { id: number; name: string } } | null;
  payer: { id: number; phone: string; fullName: string | null };
}

/** Golden showcase + city map (Phase 9). */
export interface ShowcaseItem {
  id: number;
  name: string;
  slug: string;
  logoUrl: string | null;
  address: string | null;
  rating: number;
  ratingCount: number;
  subscriptionTier: string;
  category: { name: string; slug: string; icon: string | null; color: string | null };
}

/** Compact product preview used by the city-home menu storefront. */
export interface MenuShowcaseProduct {
  id: number;
  name: string;
  price: number | null;
  imageUrl: string | null;
  isAvailable: boolean;
}

export interface MenuShowcaseItem {
  id: number;
  name: string;
  slug: string;
  logoUrl: string | null;
  subscriptionTier: string;
  category: { name: string; slug: string; icon: string | null; color: string | null };
  products: MenuShowcaseProduct[];
}

export interface CityMapBusiness {
  id: number;
  name: string;
  slug: string;
  latitude: number;
  longitude: number;
  subscriptionTier: string;
  /** Real business photo — shown on the pin when the owner uploaded one. */
  logoUrl: string | null;
  category: { name: string; slug: string; icon: string | null; color: string | null };
}

export interface CityMapData {
  city: {
    id: number;
    name: string;
    slug: string;
    latitude: number | null;
    longitude: number | null;
    /** GeoJSON Polygon/MultiPolygon outline; null → client frames a broad city area */
    boundary: unknown | null;
  };
  businesses: CityMapBusiness[];
}

/** Private chat (پیام‌های خصوصی — 1:1, started from the city wall). */
export interface DmPeer {
  id: number;
  fullName: string | null;
  avatarUrl: string | null;
}

export interface DmMessage {
  id: number;
  senderId: number;
  body: string | null;
  imageUrl: string | null;
  createdAt: string;
}

export interface DmConversation {
  id: number;
  peer: DmPeer;
  unreadCount: number;
  lastMessageAt: string | null;
  lastMessage: DmMessage | null;
}

export interface DmMessagesPage {
  messages: DmMessage[];
  nextBefore: string | null;
}

/** Public profile card (tap a wall username/avatar → start a private chat). */
export interface PublicProfile {
  id: number;
  fullName: string | null;
  avatarUrl: string | null;
  cityName: string | null;
  memberSince: string;
  isSelf: boolean;
}

/** City wall (دیوار شهر — Phase 8b, chat room — Phase 10). */
export interface WallAuthor {
  id: number;
  name: string;
  avatarUrl: string | null;
}

/** Promoted ad attached to a republished wall message (Phase 10). */
export interface WallAdRef {
  id: number;
  title: string;
  description: string;
  price: number | null;
  image: string | null;
  status: string;
  /** The viewer owns the ad or is a moderator → may delete it entirely. */
  canRemove: boolean;
}

/** The promoted GOLD business behind a daily wall promo post. */
export interface WallBusinessRef {
  id: number;
  name: string;
  phone?: string | null;
  address: string | null;
  /** Read live from the business row — never a stale stored copy. */
  logoUrl: string | null;
  category: { name: string; icon: string | null; color: string | null };
}

export interface WallServiceListingRef {
  id: number;
  name: string;
  phone: string;
  description: string | null;
  category: { name: string; icon: string | null; color: string | null };
}

/** Chat-room header meta: wall name + member/message counts. */
export interface WallRoom {
  name: string;
  memberCount: number;
  messageCount: number;
}

export interface WallPost {
  id: number;
  content: string;
  imageUrl: string | null;
  voiceUrl: string | null;
  editedAt: string | null;
  ad: WallAdRef | null;
  /** Daily GOLD-business promo card — null for ordinary posts. */
  business: WallBusinessRef | null;
  serviceListing?: WallServiceListingRef | null;
  isPinned: boolean;
  likeCount: number;
  likedByMe: boolean;
  canDelete: boolean;
  canEdit: boolean;
  canPin: boolean;
  /** Own message (the room aligns it like a chat bubble). */
  isMine: boolean;
  createdAt: string;
  user: WallAuthor;
  replyTo: { id: number; content: string; userName: string } | null;
}

export interface WallFeed {
  posts: WallPost[];
  pinned: WallPost | null;
  nextBefore: string | null;
  room: WallRoom;
}

/** Detail pages (Phase 6). */
export interface AdDetail {
  id: number;
  title: string;
  description: string;
  price: number | null;
  phone: string | null;
  address: string | null;
  status: string;
  viewCount: number;
  publishedAt: string | null;
  createdAt: string;
  expiresAt: string | null;
  rejectedReason: string | null;
  images: string[];
  category: { id: number; name: string; slug: string; icon: string | null; color: string | null };
  city: { id: number; name: string; slug: string };
  isOwner: boolean;
  favorited: boolean;
}

export interface NewsDetail {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  body: string;
  coverUrl: string | null;
  publishedAt: string | null;
  viewCount: number;
  city: { name: string; slug: string };
  category: { name: string; slug: string } | null;
}

export interface BusinessDetail {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  phone: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  workingHours: unknown;
  socialLinks: unknown;
  rating: number;
  ratingCount: number;
  viewCount: number;
  subscriptionTier: string;
  createdAt: string;
  city: { name: string; slug: string };
  category: { name: string; slug: string; icon: string | null; color: string | null };
  /** «منو و محصولات» — empty array when the owner registered none. */
  products: BusinessProductItem[];
  listings: BusinessListingItem[];
  reviews: BusinessReview[];
}

export interface BusinessReview {
  id: number;
  rating: number;
  body: string | null;
  updatedAt: string;
  userName: string;
}

export interface SavedBusinessReview {
  review: BusinessReview;
  rating: number;
  ratingCount: number;
}

export interface BusinessCategoryOption {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
}

/** One menu/product row of a business — the public profile view. */
export interface BusinessProductItem {
  id: number;
  name: string;
  description: string | null;
  /** Rial — null = «توافقی». */
  price: number | null;
  imageUrl: string | null;
  /** Free-text menu group («نوشیدنی»، «غذاهای اصلی»…) — null = بدون دسته. */
  section: string | null;
  isAvailable: boolean;
}

export interface BusinessListingItem {
  id: number;
  businessId: number;
  kind: 'PROPERTY' | 'VEHICLE';
  title: string;
  dealType: 'SALE' | 'RENT' | 'MORTGAGE_RENT' | null;
  description: string | null;
  price: number | null;
  deposit: number | null;
  monthlyRent: number | null;
  areaM2: number | null;
  rooms: number | null;
  brand: string | null;
  model: string | null;
  year: number | null;
  mileage: number | null;
  color: string | null;
  transmission: string | null;
  fuel: string | null;
  specifications: unknown;
  imageUrls: string[];
  sortOrder: number;
  isAvailable: boolean;
}

/** One row of «کسب‌وکارهای من» (any moderation status). */
export interface MyBusiness {
  id: number;
  name: string;
  slug: string;
  /** Total public business-detail page views recorded so far. */
  viewCount: number;
  status: string;
  subscriptionTier: string;
  /** ACTIVE / EXPIRED / NONE — why a suspended row is suspended. */
  subscriptionStatus: string;
  /** Paid-until timestamp (null for FREE registrations). */
  subscriptionExpiresAt: string | null;
  logoUrl: string | null;
  rating: number;
  ratingCount: number;
  productCount: number;
  /** true when coordinates are set — the business shows on the city map. */
  pinned: boolean;
  category: { id: number; name: string; slug?: string; icon: string | null };
}

/** Owner view of one business: editable profile + menu rows. */
export interface ManagedBusiness extends MyBusiness {
  description: string | null;
  phone: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  categoryId: number;
  products: BusinessProductItem[];
  listings: BusinessListingItem[];
}

export interface CreatedBusiness {
  id: number;
  name: string;
  slug: string;
  status: string;
  subscriptionTier: string;
}
