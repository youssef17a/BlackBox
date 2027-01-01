export type AppointmentStatus =
  | 'confirmed'
  | 'pending'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type AdminRole = 'super_admin' | 'manager' | 'barber';

export type ReviewSource = 'google' | 'web';

export type ReviewStatus = 'published' | 'pending' | 'hidden';

export type TranslationLocale = 'ca' | 'en' | 'fr' | 'it' | 'de' | 'ar';

export interface StudioTranslation {
  tagline?: string;
  description?: string;
  cancellationPolicy?: string;
}

export interface CategoryTranslation {
  name?: string;
  description?: string;
}

export interface ServiceTranslation {
  name?: string;
  description?: string;
}

export interface BarberTranslation {
  specialty?: string;
  bio?: string;
}

export type PaymentMethod = 'efectivo' | 'tarjeta' | 'bizum';

export type ReceiptPaperWidth = '80mm' | '58mm';

export interface ReceiptSettings {
  legalName: string;
  cif: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  vatIncluded: boolean;
  vatRate: number; // e.g. 21
  ticketPrefix: string; // e.g. "T"
  paperWidth: ReceiptPaperWidth;
  footerMessage: string;
  showLogo: boolean;
  showReviewQr?: boolean;
  reviewQrLabel?: string;
  reviewQrUrl?: string;
  updatedAt?: string;
}

export type TvPrivacyMode = 'initials' | 'first_name' | 'full_name';

export interface TvSettings {
  token: string;
  enabled: boolean;
  privacyMode: TvPrivacyMode;
  showFreeSlots: boolean;
  showUpcomingTomorrow: boolean;
  refreshSeconds: number;
  updatedAt?: string;
}

export type TvSlotKind = 'current' | 'appointment' | 'free' | 'break';

export interface TvTimelineItem {
  id: string;
  kind: TvSlotKind;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  label?: string;
  serviceName?: string;
  status?: AppointmentStatus;
  chairName?: string;
}

export interface TvBarberColumn {
  id: string;
  name: string;
  specialty: string;
  avatarUrl: string;
  chairName: string;
  workingToday: boolean;
  holidayLabel?: string;
  state: 'busy' | 'free' | 'break' | 'off';
  current: TvTimelineItem | null;
  nextAppointment: TvTimelineItem | null;
  nextFree: TvTimelineItem | null;
  todayCount: number;
  completedCount: number;
  freeMinutesLeft: number;
  items: TvTimelineItem[];
}

export interface TvBoardResponse {
  studio: {
    name: string;
    logoUrl: string;
    website: string;
  };
  serverTimeIso: string;
  date: string;
  nowMinutes: number;
  closedToday: boolean;
  closedReason?: string;
  refreshSeconds: number;
  summary: {
    totalToday: number;
    completedToday: number;
    remainingToday: number;
    busyNow: number;
    freeGapsCount: number;
    nextFreeOverall: {
      time: string;
      endTime: string;
      barberName: string;
      durationMinutes: number;
    } | null;
  };
  barbers: TvBarberColumn[];
  tomorrowPreview: Array<{
    startTime: string;
    endTime: string;
    clientLabel: string;
    serviceName: string;
    barberName: string;
  }>;
}

export interface ReceiptExtraItem {
  id: string;
  label: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Receipt {
  id: string;
  ticketNumber: string; // e.g. T-2026-0001
  appointmentId: string;
  appointmentCode: string;
  issuedAt: string; // ISO
  barberName: string;
  clientName: string;
  paymentMethod: PaymentMethod;
  items: ReceiptExtraItem[];
  subtotalCents: number; // Base imponible
  vatRate: number;
  vatCents: number; // IVA
  totalCents: number;
  notes?: string;
  issuedByName: string;
  rectifiedAt?: string;
  rectifiedByName?: string;
  issuerSnapshot: ReceiptSettings;
}

export type SmtpSecurity = 'ssl' | 'starttls' | 'tls' | 'none';

export type EmailTemplateKey =
  | 'client_confirmed'
  | 'admin_new'
  | 'appointment_updated'
  | 'appointment_cancelled';

export interface TimeShift {
  start: string; // "09:30"
  end: string; // "14:00"
}

export interface ScheduleDay {
  dayOfWeek: number; // 0 = Domingo, 1 = Lunes, ... 6 = Sábado
  enabled: boolean;
  openTime: string; // "09:30" (first shift start, kept in sync for backwards compatibility)
  closeTime: string; // "20:00" (last shift end, kept in sync for backwards compatibility)
  breakStart: string; // "" or "14:00" (first auto-calculated gap start)
  breakEnd: string; // "" or "15:00" (first auto-calculated gap end)
  shifts?: TimeShift[];
}

export interface StudioSettings {
  name: string;
  tagline: string;
  description: string;
  address: string;
  city: string;
  phone: string;
  whatsapp?: string;
  email: string;
  website: string;
  instagram: string;
  mapsUrl?: string;
  logoUrl: string;
  heroImageUrl: string;
  currency: string;
  currencySymbol: string;
  slotIntervalMinutes: number;
  minAdvanceMinutes: number;
  maxAdvanceDays: number;
  cancellationPolicy: string;
  timezone: string;
  schedule: ScheduleDay[];
  translations?: Partial<Record<TranslationLocale, StudioTranslation>>;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  sortOrder: number;
  active: boolean;
  translations?: Partial<Record<TranslationLocale, CategoryTranslation>>;
}

export interface ServiceImage {
  id: string;
  url: string;
  thumbnailUrl: string;
  alt: string;
  isPrimary: boolean;
  sortOrder: number;
  sizeBytes?: number;
  uploadedAt: string;
}

export interface Service {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  categoryId: string;
  barberIds: string[];
  active: boolean;
  sortOrder: number;
  images: ServiceImage[];
  translations?: Partial<Record<TranslationLocale, ServiceTranslation>>;
  createdAt: string;
  updatedAt: string;
}

export interface Chair {
  id: string;
  code: string;
  name: string;
  description: string;
  active: boolean;
  sortOrder: number;
}

export interface Barber {
  id: string;
  name: string;
  specialty: string;
  bio: string;
  phone: string;
  email: string;
  avatarUrl: string;
  chairId: string | null;
  active: boolean;
  sortOrder: number;
  useCustomSchedule: boolean;
  schedule: ScheduleDay[];
  translations?: Partial<Record<TranslationLocale, BarberTranslation>>;
}

export interface Holiday {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  label: string;
  scope: 'studio' | 'barber';
  barberId: string | null;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  barberId: string | null;
  mfaEnabled: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface Client {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentServiceSnapshot {
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  imageUrl: string;
  categoryName: string;
}

export interface Appointment {
  id: string;
  code: string;
  clientId: string;
  clientFirstName: string;
  clientLastName: string;
  clientPhone: string;
  clientEmail: string;
  serviceId: string;
  serviceSnapshot: AppointmentServiceSnapshot;
  barberId: string;
  barberName: string;
  chairId: string;
  chairName: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  startMinutes: number;
  endMinutes: number;
  status: AppointmentStatus;
  notes: string;
  source: 'web' | 'admin';
  manageToken?: string;
  emailStatus?: string;
  gdprAcceptedAt?: string;
  gdprVersion?: string;
  locale?: string;
  createdAt: string;
  updatedAt: string;
  updatedByName: string;
}

export interface SmtpConfigPublic {
  enabled: boolean;
  host: string;
  port: number;
  security: SmtpSecurity;
  requireAuth: boolean;
  username: string;
  hasPassword: boolean;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  adminNotifyEmail: string;
  errorNotifyEmail: string;
  notifyOnCreate: boolean;
  notifyOnUpdate: boolean;
  notifyOnCancel: boolean;
  notifyOnBarberChange: boolean;
  notifyOnReschedule: boolean;
  lastTestAt: string | null;
  lastTestStatus: 'success' | 'error' | null;
  lastTestMessage: string | null;
  updatedAt: string;
}

export interface EmailTemplate {
  key: EmailTemplateKey;
  name: string;
  description: string;
  subject: string;
  heading: string;
  bodyIntro: string;
  footerNote: string;
  active: boolean;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}

export interface BackupInfo {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  appointmentsCount: number;
  clientsCount: number;
  servicesCount: number;
}

export interface AvailableSlot {
  time: string;
  endTime: string;
  barberId: string;
  barberName: string;
  chairId: string;
  chairName: string;
}

export interface Review {
  id: string;
  authorName: string;
  rating: number; // 1 to 5
  comment: string;
  date: string; // YYYY-MM-DD
  source: ReviewSource;
  status: ReviewStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PublicLegalInfo {
  legalName: string;
  cif: string;
  vatIncluded: boolean;
  vatRate: number;
}

export interface PublicCatalogResponse {
  studio: StudioSettings;
  categories: Category[];
  services: Service[];
  barbers: Barber[];
  chairs: Chair[];
  holidays: Holiday[];
  reviews?: Review[];
  legalInfo?: PublicLegalInfo;
}

export interface AdminStatsResponse {
  todayAppointments: number;
  upcomingAppointments: number;
  completedMonth: number;
  cancelledMonth: number;
  noShowMonth: number;
  estimatedRevenueMonthCents: number;
  totalClients: number;
  activeServices: number;
  activeBarbers: number;
  activeChairs: number;
  recentAudit: AuditLogEntry[];
  nextAppointments: Appointment[];
  topServices: Array<{ name: string; count: number; revenueCents: number }>;
  barberLoad: Array<{ barberId: string; barberName: string; count: number }>;
}

export interface AdminBootstrapResponse {
  needsSetup: boolean;
  studioName: string;
  logoUrl: string;
}
