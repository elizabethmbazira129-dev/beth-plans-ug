export type FunctionType =
  | 'Graduation'
  | 'Wedding'
  | 'Kwanjula'
  | 'Birthday'
  | 'Corporate'
  | 'Other';

export type UgandaRegion = 'Central' | 'Eastern' | 'Northern' | 'Western';

export const UGANDA_REGIONS: readonly UgandaRegion[] = [
  'Central',
  'Eastern',
  'Northern',
  'Western',
] as const;

export const UGANDA_REGIONS_AND_DISTRICTS = {
  Central: [
    'Buikwe',
    'Bukomansimbi',
    'Butambala',
    'Buvuma',
    'Entebbe',
    'Gomba',
    'Kalangala',
    'Kalungu',
    'Kampala',
    'Kassanda',
    'Kayunga',
    'Kiboga',
    'Kyankwanzi',
    'Kyotera',
    'Luweero',
    'Lwengo',
    'Lyantonde',
    'Masaka',
    'Mityana',
    'Mpigi',
    'Mubende',
    'Mukono',
    'Nakaseke',
    'Nakasongola',
    'Rakai',
    'Ssembabule',
    'Wakiso',
  ],
  Eastern: [
    'Amuria',
    'Budaka',
    'Bududa',
    'Bugiri',
    'Bugweri',
    'Bukedea',
    'Bukwo',
    'Bulambuli',
    'Busia',
    'Butaleja',
    'Butebo',
    'Buyende',
    'Iganga',
    'Jinja',
    'Kaberamaido',
    'Kalaki',
    'Kaliro',
    'Kamuli',
    'Kapchorwa',
    'Kapelebyong',
    'Katakwi',
    'Kibuku',
    'Kumi',
    'Kween',
    'Luuka',
    'Manafwa',
    'Mayuge',
    'Mbale',
    'Namayingo',
    'Namisindwa',
    'Namutumba',
    'Ngora',
    'Pallisa',
    'Serere',
    'Sironko',
    'Soroti',
    'Tororo',
  ],
  Northern: [
    'Abim',
    'Adjumani',
    'Agago',
    'Alebtong',
    'Amolatar',
    'Amudat',
    'Amuru',
    'Apac',
    'Arua',
    'Dokolo',
    'Gulu',
    'Kaabong',
    'Karenga',
    'Kitgum',
    'Koboko',
    'Kole',
    'Kotido',
    'Kwania',
    'Lamwo',
    'Lira',
    'Madi-Okollo',
    'Maracha',
    'Moroto',
    'Moyo',
    'Nabilatuk',
    'Nakapiripirit',
    'Napak',
    'Nebbi',
    'Nwoya',
    'Obongi',
    'Omoro',
    'Otuke',
    'Oyam',
    'Pader',
    'Pakwach',
    'Terego',
    'Yumbe',
    'Zombo',
  ],
  Western: [
    'Buhweju',
    'Buliisa',
    'Bundibugyo',
    'Bunyangabu',
    'Bushenyi',
    'Hoima',
    'Ibanda',
    'Isingiro',
    'Kabale',
    'Kabarole',
    'Kagadi',
    'Kakumiro',
    'Kamwenge',
    'Kanungu',
    'Kasese',
    'Kazo',
    'Kibaale',
    'Kikuube',
    'Kiruhura',
    'Kiryandongo',
    'Kisoro',
    'Kitagwenda',
    'Kyegegwa',
    'Kyenjojo',
    'Masindi',
    'Mbarara',
    'Mitooma',
    'Ntoroko',
    'Ntungamo',
    'Rubanda',
    'Rubirizi',
    'Rukiga',
    'Rukungiri',
    'Rwampara',
    'Sheema',
  ],
} as const;

export type District =
  | (typeof UGANDA_REGIONS_AND_DISTRICTS.Central)[number]
  | (typeof UGANDA_REGIONS_AND_DISTRICTS.Eastern)[number]
  | (typeof UGANDA_REGIONS_AND_DISTRICTS.Northern)[number]
  | (typeof UGANDA_REGIONS_AND_DISTRICTS.Western)[number];

export function getRegionForDistrict(district: string | undefined | null): UgandaRegion {
  if (!district) return 'Central';
  for (const region of UGANDA_REGIONS) {
    if ((UGANDA_REGIONS_AND_DISTRICTS[region] as readonly string[]).includes(district)) {
      return region;
    }
  }
  return 'Central';
}

export function getDistrictsForRegion(region: UgandaRegion): readonly District[] {
  return UGANDA_REGIONS_AND_DISTRICTS[region];
}

export type JobStatus =
  | 'REQUESTED'
  | 'ASSIGNED'
  | 'PROPOSED'
  | 'DEPOSIT_PAID'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'DISPUTED';

export type ProviderJobStatus = 'assigned' | 'accepted' | 'declined' | 'delivered';

export type PaymentMethod =
  | 'MTN MoMo'
  | 'Airtel Money'
  | 'Visa / Mastercard'
  | 'Virtual Card';

export type EscrowStatus = 'held' | 'released' | 'refunded' | 'disputed';

export type ProviderStatus = 'pending' | 'approved' | 'suspended';

export type UserStatus = 'active' | 'pending' | 'approved' | 'suspended';

export type ReviewModerationStatus = 'pending' | 'approved' | 'rejected';

export type UserRole = 'customer' | 'provider';

export type AppRole = 'visitor' | 'onboarding' | 'customer' | 'provider' | 'admin';

export type AuditAction =
  | 'USER_REGISTERED'
  | 'PROVIDER_APPLIED'
  | 'PROVIDER_STATUS_CHANGED'
  | 'REQUEST_CREATED'
  | 'REQUEST_UPDATED'
  | 'JOB_ASSIGNED'
  | 'QUOTE_PROPOSED'
  | 'ESCROW_DEPOSIT_PAID'
  | 'JOB_STATUS_UPDATED'
  | 'CONTACT_SHARED'
  | 'CONTACT_REVOKED'
  | 'ESCROW_RELEASED'
  | 'ESCROW_DISPUTED'
  | 'ESCROW_REFUNDED'
  | 'REVIEW_SUBMITTED'
  | 'REVIEW_MODERATED'
  | 'REVIEW_DELETED'
  | 'PORTFOLIO_CREATED'
  | 'PORTFOLIO_UPDATED'
  | 'PORTFOLIO_VERIFIED'
  | 'PROFILE_UPDATED'
  | 'CATALOG_PHOTO_ADDED'
  | 'CATALOG_PHOTO_REMOVED';

export type CatalogId =
  | 'food'
  | 'bakery'
  | 'decor'
  | 'drinks'
  | 'venues'
  | 'music'
  | 'planners'
  | 'photo'
  | 'rentals';

export interface CatalogDefinition {
  id: CatalogId;
  name: string;
  matchedProviderRole: string;
  customerSpec: string;
  placeholder: string;
  sampleTags: string[];
}

export const CATALOGS: CatalogDefinition[] = [
  {
    id: 'food',
    name: 'Food & Catering',
    matchedProviderRole: 'Vetted Chefs & Caterers',
    customerSpec: 'Desired dishes, buffet style, guest count, dietary notes',
    placeholder:
      'e.g., Chicken Luwombo, steamed Matooke, Beef Pilau, fresh salads (Traditional Buffet, halal option for 30 guests)',
    sampleTags: ['Luwombo & Matooke', 'Buffet Setup', 'Dietary Notes'],
  },
  {
    id: 'bakery',
    name: 'Bakery & Cakes',
    matchedProviderRole: 'Custom Bakers & Pastry Chefs',
    customerSpec: 'Cake tiers, flavor, theme/design, inscription',
    placeholder:
      'e.g., 3-tier vanilla & red velvet cake, navy & burnt orange theme, custom celebration inscription',
    sampleTags: ['Multi-Tier Cakes', 'Custom Theme', 'Inscription'],
  },
  {
    id: 'decor',
    name: 'Decoration & Design',
    matchedProviderRole: 'Event Decorators & Designers',
    customerSpec: 'Color theme, florals, lighting, Stage & Platform (Kac) setup',
    placeholder:
      'e.g., Navy & burnt orange theme, raised Stage & Platform (Kac) setup, fresh white floral arch and warm uplighting',
    sampleTags: ['Stage & Kac Setup', 'Florals', 'Ambient Lighting'],
  },
  {
    id: 'drinks',
    name: 'Drinks & Beverages',
    matchedProviderRole: 'Beverage Wholesalers & Distributors',
    customerSpec: 'Sodas, water, juices, beers/wines, crate quantities, chilled delivery',
    placeholder:
      'e.g., 20 crates assorted sodas, 15 cartons bottled water, 8 crates beer, delivered chilled with iceboxes',
    sampleTags: ['Wholesale Crates', 'Chilled Delivery', 'Iceboxes'],
  },
  {
    id: 'venues',
    name: 'Venues',
    matchedProviderRole: 'Venue Owners & Managers',
    customerSpec: 'Preferred district, indoor hall vs. outdoor garden, capacity',
    placeholder:
      'e.g., Outdoor garden venue for 200 guests with ample parking and rain backup',
    sampleTags: ['Outdoor Gardens', 'Indoor Halls', 'Parking & Access'],
  },
  {
    id: 'music',
    name: 'Music, DJs & Sound',
    matchedProviderRole: 'DJs, Sound Engineers & MCs',
    customerSpec: 'Music genres, PA sound system, bilingual MC, or live band',
    placeholder:
      'e.g., Full PA sound system, DJ (Afrobeats, Luganda classics & gospel) plus bilingual English/Luganda MC',
    sampleTags: ['PA Sound System', 'Bilingual MC', 'Live Band / DJ'],
  },
  {
    id: 'planners',
    name: 'Event Planners',
    matchedProviderRole: 'Event Planners & Coordinators',
    customerSpec: 'Full event coordination or day-of timeline management',
    placeholder:
      'e.g., Day-of coordinator to manage vendor arrivals, run-of-show timeline, and family protocol',
    sampleTags: ['Full Coordination', 'Day-of Timeline', 'Vendor Check-in'],
  },
  {
    id: 'photo',
    name: 'Photography & Video',
    matchedProviderRole: 'Photographers & Videographers',
    customerSpec: 'Photo, video, drone coverage, and edited reels/albums',
    placeholder:
      'e.g., 2 photographers, 1 cinema videographer, aerial drone coverage, and edited highlight reel within 7 days',
    sampleTags: ['Drone Coverage', 'Highlight Reels', 'Printed Albums'],
  },
  {
    id: 'rentals',
    name: 'Tents, Chairs & Rentals',
    matchedProviderRole: 'Equipment & Rental Suppliers',
    customerSpec: 'Tent size, chairs/tables, chafing dishes, glassware, generators',
    placeholder:
      'e.g., 250-seater white dome tent, Chiavari chairs, 12 chafing dishes, glassware, and silent backup generator',
    sampleTags: ['Dome Tents', 'Chiavari Seating', 'Backup Generators'],
  },
];

export const FUNCTION_TYPES: FunctionType[] = [
  'Graduation',
  'Wedding',
  'Kwanjula',
  'Birthday',
  'Corporate',
  'Other',
];

export const DISTRICTS: District[] = [
  ...UGANDA_REGIONS_AND_DISTRICTS.Central,
  ...UGANDA_REGIONS_AND_DISTRICTS.Eastern,
  ...UGANDA_REGIONS_AND_DISTRICTS.Northern,
  ...UGANDA_REGIONS_AND_DISTRICTS.Western,
];

export const PAYMENT_METHODS: {
  id: PaymentMethod;
  subtitle: string;
  placeholder: string;
  label: string;
}[] = [
  {
    id: 'MTN MoMo',
    subtitle: 'Instant mobile money prompt',
    placeholder: '07XX XXX XXX',
    label: 'MTN MoMo Number',
  },
  {
    id: 'Airtel Money',
    subtitle: 'Instant mobile money prompt',
    placeholder: '07XX XXX XXX',
    label: 'Airtel Money Number',
  },
  {
    id: 'Visa / Mastercard',
    subtitle: 'Debit & credit card checkout',
    placeholder: 'Last 4 digits (e.g. XXXX)',
    label: 'Card Reference / Last 4',
  },
  {
    id: 'Virtual Card',
    subtitle: 'Single-use or virtual wallet card',
    placeholder: 'Last 4 digits (e.g. XXXX)',
    label: 'Virtual Card Reference',
  },
];

export const PLATFORM_COMMISSION_RATE = 0.1; // 10% Beth Plans UG escrow commission

export interface UserAccount {
  uid: string;
  email: string;
  name: string;
  phone: string;
  district: District;
  accountType: UserRole;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderProfile {
  uid: string;
  businessName: string;
  catalog: CatalogId;
  district: District;
  yearsExperience: number;
  description: string;
  status: ProviderStatus;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderPrivateContacts {
  contactName: string;
  phone: string;
  email: string;
  altPhone: string;
  experienceYears?: number;
  bio?: string;
}

export interface ProviderPrivateRecord {
  uid: string;
  contacts: ProviderPrivateContacts;
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioPackage {
  name: string;
  description: string;
  startingUgx: number;
}

export interface ProviderPortfolio {
  uid: string;
  businessName: string;
  logoUrl: string;
  logoPublicId?: string;
  bio: string;
  catalog: CatalogId;
  districtsServed: District[];
  yearsExperience: number;
  eventsCompleted: number;
  workPhotos: string[];
  workPhotoPublicIds?: string[];
  startingPriceUgx: number;
  maxPriceUgx: number;
  samplePackages: PortfolioPackage[];
  registrationNumber: string;
  licensingBody: string;
  verified: boolean;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioViewerGrant {
  customerId: string;
  providerId: string;
  requestId: string;
  grantedAt: string;
}

export interface CatalogGalleryPhoto {
  id: string;
  catalog: CatalogId;
  imageUrl: string;
  public_id?: string;
  storagePath?: string;
  caption: string;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventRequest {
  id: string;
  trackerCode: string;
  customerId: string;
  catalog: CatalogId;
  eventType: FunctionType;
  brief: string;
  guestCount: number;
  date: string;
  district: District;
  landmark: string;
  status: JobStatus;
  assignedProviderId: string;
  providerStatus?: ProviderJobStatus;
  providerDeclineReason?: string;
  providerRespondedAt?: string;
  providerDeliveredAt?: string;
  quoteAmount: number;
  depositAmount: number;
  contactSharedWithProvider: boolean;
  proposalNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RequestPrivateContact {
  customerId: string;
  hostName: string;
  hostPhone: string;
  updatedAt: string;
}

export interface RequestSharedContact {
  assignedProviderId: string;
  hostName: string;
  hostPhone: string;
  sharedAt: string;
}

export interface EscrowPayment {
  id: string;
  requestId: string;
  customerId: string;
  amount: number;
  method: PaymentMethod;
  accountRef: string;
  status: EscrowStatus;
  commission: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderPayoutSummary {
  id: string;
  requestId: string;
  trackerCode: string;
  catalog: CatalogId;
  providerId: string;
  grossAmount: number;
  commission: number;
  netAmount: number;
  status: EscrowStatus;
  createdAt: string;
  updatedAt: string;
}

export interface VerifiedReview {
  id: string;
  requestId: string;
  customerId: string;
  providerId: string;
  catalog: CatalogId;
  reviewerFirstName: string;
  rating: number;
  comment: string;
  photos: string[];
  photoPaths?: string[];
  moderationStatus: ReviewModerationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  who: string;
  action: AuditAction;
  targetPath: string;
  details: string;
  when: string;
}

export interface MarketplaceSummary {
  openRequestsCount: number;
  activeEscrowCount: number;
  escrowHeldTotal: number;
  releasedPayoutTotal: number;
  commissionEarnedTotal: number;
  approvedProvidersCount: number;
  pendingProvidersCount: number;
  publishedReviewsCount: number;
  averageRating: number;
}

export function safeArray<T>(value: readonly T[] | T[] | null | undefined): T[];
export function safeArray<T = unknown>(value: unknown): T[];
export function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export function getCatalogName(catalog: CatalogId | string | undefined): string {
  if (!catalog) return 'Custom Service';
  return safeArray(CATALOGS).find((c) => c.id === catalog)?.name || 'Custom Service';
}

export function formatUGX(amount: number): string {
  const numeric = Number.isFinite(amount) ? amount : 0;
  return `UGX ${Math.round(numeric).toLocaleString('en-US')}`;
}
