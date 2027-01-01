import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  ExternalLink,
  Instagram,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { PublicCatalogResponse, Service } from '../../types.ts';
import {
  buildInstagramHref,
  buildTelHref,
  buildWhatsAppHref,
  DAY_ORDER,
  formatCurrency,
  formatDayShiftsSummary,
  getPrimaryServiceImage,
} from '../../lib/format.ts';
import {
  formatDurationLocalized,
  getLocaleMeta,
  getLocalizedBarberBio,
  getLocalizedBarberSpecialty,
  getLocalizedCategoryName,
  getLocalizedServiceDescription,
  getLocalizedServiceName,
  getLocalizedStudioCopy,
  TRANSLATIONS,
  type SupportedLocale,
} from '../../lib/i18n.ts';
import type { LegalTabId } from '../../lib/legal.ts';
import { ImageWithFallback } from '../ui/ImageWithFallback.tsx';
import { BrandLogo } from '../ui/BrandLogo.tsx';
import { LanguageSwitcher } from '../ui/LanguageSwitcher.tsx';
import { PWAInstallButton } from '../ui/PWAInstallButton.tsx';
import { ReviewsSection } from './ReviewsSection.tsx';

const DEFAULT_MAPS_URL = 'https://maps.app.goo.gl/ojsTi8Khqo4fHnWv9';
const OSM_EMBED_URL =
  'https://www.openstreetmap.org/export/embed.html?bbox=2.1858%2C41.3770%2C2.1922%2C41.3812&layer=mapnik&marker=41.3790586%2C2.189049';

function safeExternalUrl(url: string | undefined, fallback: string): string {
  const trimmed = (url || '').trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return fallback;
}

interface PublicViewProps {
  catalog: PublicCatalogResponse;
  locale: SupportedLocale;
  allowThirdPartyEmbeds?: boolean;
  onLocaleChange: (next: SupportedLocale) => void;
  onBookService: (service: Service | null, barberId?: string | null) => void;
  onOpenAdmin: () => void;
  onOpenLegal: (tab: LegalTabId) => void;
  onOpenCookiePrefs: () => void;
}

export function PublicView({
  catalog,
  locale,
  allowThirdPartyEmbeds = false,
  onLocaleChange,
  onBookService,
  onOpenAdmin,
  onOpenLegal,
  onOpenCookiePrefs,
}: PublicViewProps) {
  const { studio, categories, services, barbers, chairs } = catalog;
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const showExternalMap = allowThirdPartyEmbeds || mapLoaded;

  const t = TRANSLATIONS[locale];
  const isRtl = getLocaleMeta(locale).dir === 'rtl';
  const studioCopy = getLocalizedStudioCopy(studio, locale);

  const filteredServices = useMemo(() => {
    if (selectedCategory === 'all') return services;
    return services.filter((s) => s.categoryId === selectedCategory);
  }, [services, selectedCategory]);

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, getLocalizedCategoryName(c, locale));
    return map;
  }, [categories, locale]);

  const chairNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of chairs) map.set(c.id, c.name);
    return map;
  }, [chairs]);

  const mapsHref = safeExternalUrl(studio.mapsUrl, DEFAULT_MAPS_URL);
  const telHref = buildTelHref(studio.phone);
  const whatsappHref = buildWhatsAppHref(studio.whatsapp, studio.phone);
  const instagramHref = buildInstagramHref(studio.instagram);

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#0E0E10] text-[#F4F3EF] flex flex-col">
      {/* Top Bar Contract: exactly 3 zones (wordmark | 3 single-line links | language + 1 primary CTA) */}
      <header className="sticky top-0 z-40 border-b border-[#272730] bg-[#0E0E10]/95 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 h-18 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark matching physical storefront sign */}
          <a
            href="#inicio"
            className="flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
          >
            <BrandLogo name={studio.name} logoUrl={studio.logoUrl} size="sm" />
          </a>

          {/* Zone 2: 3 clean single-line text links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#A9A7B2]">
            <a
              href="#ubicacion"
              className="hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.location}
            </a>
            <a
              href="#servicios"
              className="hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.services}
            </a>
            <a
              href="#equipo"
              className="hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.barbers}
            </a>
          </nav>

          {/* Zone 3: Language Switcher + 1 primary CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            <LanguageSwitcher
              locale={locale}
              onChange={onLocaleChange}
              label={t.nav.languageLabel}
            />
            <button
              type="button"
              onClick={() => onBookService(null)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
            >
              {t.nav.bookCta}
            </button>
            <button
              type="button"
              aria-label={t.nav.openMenu}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-[#F4F3EF] hover:text-[#C8A97E] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#272730] bg-[#151519] px-6 py-4 flex flex-col gap-3 text-sm font-medium">
            <a
              href="#ubicacion"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#F4F3EF]"
            >
              {t.nav.location}
            </a>
            <a
              href="#servicios"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#F4F3EF]"
            >
              {t.nav.services}
            </a>
            <a
              href="#equipo"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#F4F3EF]"
            >
              {t.nav.barbers}
            </a>
          </nav>
        )}
      </header>

      <main id="inicio" className="flex-1">
        {/* Hero Split Section */}
        <section className="relative border-b border-[#272730]">
          <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 px-6 lg:px-10 py-14 lg:py-20 flex flex-col justify-center gap-6">
              <div className="space-y-4">
                <BrandLogo name={studio.name} logoUrl={studio.logoUrl} size="lg" className="w-fit" />
                <p className="text-xs font-medium tracking-wider text-[#C8A97E]">
                  {studio.city || 'Barcelona'} · {t.hero.byAppointment}
                </p>
              </div>
              <h1
                className="font-display font-semibold text-[#F4F3EF] leading-[1.08]"
                style={{ fontSize: 'clamp(2rem, 3.2vw, 3.1rem)', textWrap: 'balance' }}
              >
                {studioCopy.tagline}
              </h1>
              <p className="text-[15px] leading-[1.68] text-[#A9A7B2] max-w-[46ch]">
                {studioCopy.description}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onBookService(null)}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{t.hero.bookNow}</span>
                </button>
                <a
                  href="#servicios"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#F4F3EF] border border-[#2F2F3A] hover:border-[#C8A97E]/60 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{t.hero.exploreCatalog}</span>
                  <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 relative min-h-[300px] lg:min-h-[500px] overflow-hidden bg-[#151519]">
              <ImageWithFallback
                src={studio.heroImageUrl}
                alt={studio.name}
                className="w-full h-full object-cover"
                fallbackTitle={studio.name}
              />
              <div
                className={`absolute inset-0 ${
                  isRtl
                    ? 'bg-gradient-to-l from-[#0E0E10]/65 via-transparent to-transparent'
                    : 'bg-gradient-to-r from-[#0E0E10]/65 via-transparent to-transparent'
                } hidden lg:block pointer-events-none`}
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Full-width Studio Summary Strip */}
          <div className="border-t border-[#272730] bg-[#121216]">
            <div className="max-w-[1280px] mx-auto px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
              <div>
                <div className="text-xs text-[#9A98A3]">{t.hero.statServices}</div>
                <div className="mt-1 font-mono text-lg font-medium text-[#F4F3EF] tabular-nums">
                  {services.length}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#9A98A3]">{t.hero.statBarbers}</div>
                <div className="mt-1 font-mono text-lg font-medium text-[#F4F3EF] tabular-nums">
                  {barbers.length}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#9A98A3]">{t.hero.statChairs}</div>
                <div className="mt-1 font-mono text-lg font-medium text-[#F4F3EF] tabular-nums">
                  {chairs.length}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#9A98A3]">{t.hero.statBooking}</div>
                <div className="mt-1 text-base font-medium text-[#C8A97E]">
                  {t.hero.statBookingValue}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Studio Info, Hours & Location (right after hero) */}
        <section id="ubicacion" className="bg-[#0E0E10] border-b border-[#272730]">
          <div id="estudio" className="max-w-[1280px] mx-auto px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 flex flex-col justify-between gap-8">
              <div>
                <p className="text-xs text-[#C8A97E] mb-2">{t.location.eyebrow}</p>
                <h2 className="font-display text-3xl font-semibold text-[#F4F3EF]">
                  {t.location.visitPrefix} {studio.name}
                </h2>
                <div className="mt-6 space-y-4 text-sm text-[#A9A7B2]">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#C8A97E] mt-0.5 shrink-0" />
                    <span>
                      {studio.address}
                      {studio.city ? `, ${studio.city}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-[#C8A97E] shrink-0" />
                    {telHref ? (
                      <a
                        href={telHref}
                        className="font-mono tabular-nums hover:text-[#C8A97E] transition-colors"
                        dir="ltr"
                      >
                        {studio.phone}
                      </a>
                    ) : (
                      <span className="font-mono tabular-nums" dir="ltr">
                        {studio.phone}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-[#C8A97E] shrink-0" />
                    <span dir="ltr">{studio.email}</span>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{t.location.openGoogleMaps}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  {telHref && (
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#F4F3EF] border border-[#2F2F3A] bg-[#151519] hover:border-[#C8A97E]/70 hover:text-[#C8A97E] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#C8A97E]" />
                      <span>{t.location.callBtn}</span>
                    </a>
                  )}
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#7DD3A2] border border-[#16A34A]/45 bg-[#16A34A]/10 hover:bg-[#16A34A]/20 transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t.location.whatsappBtn}</span>
                    </a>
                  )}
                  {instagramHref && (
                    <a
                      href={instagramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#F4F3EF] border border-[#2F2F3A] bg-[#151519] hover:border-[#C8A97E]/70 hover:text-[#C8A97E] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Instagram className="w-3.5 h-3.5 text-[#C8A97E]" />
                      <span>{t.location.instagramBtn}</span>
                    </a>
                  )}
                  <PWAInstallButton locale={locale} variant="outline" />
                </div>

                {studioCopy.cancellationPolicy && (
                  <p className="mt-6 pt-6 border-t border-[#272730] text-xs leading-relaxed text-[#9A98A3]">
                    {studioCopy.cancellationPolicy}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs text-[#C8A97E] mb-3">{t.location.scheduleTitle}</p>
                <div className="border-t border-[#272730]">
                  {DAY_ORDER.map((dow) => {
                    const day = studio.schedule.find((d) => d.dayOfWeek === dow);
                    return (
                      <div
                        key={dow}
                        className="flex items-center justify-between py-2.5 border-b border-[#272730] text-xs"
                      >
                        <span className="text-[#F4F3EF]">{t.days[dow]}</span>
                        <span className="font-mono text-[11px] text-[#A9A7B2] tabular-nums text-end" dir="ltr">
                          {day && day.enabled
                            ? formatDayShiftsSummary(day)
                            : t.location.closed}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col">
              <div className="flex-1 min-h-[360px] lg:min-h-[460px] bg-[#151519] border border-[#272730] overflow-hidden flex flex-col">
                <div className="flex-1 relative bg-[#121216]">
                  {showExternalMap ? (
                    <iframe
                      title={`${t.location.mapTitlePrefix} ${studio.name}`}
                      src={OSM_EMBED_URL}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      className="w-full h-full min-h-[320px] border-0"
                    />
                  ) : (
                    <div className="w-full h-full min-h-[320px] flex flex-col items-center justify-center text-center px-6 py-10 gap-4 bg-[#121216]">
                      <div className="w-12 h-12 rounded-full bg-[#1C1C22] border border-[#2F2F3A] flex items-center justify-center">
                        <ShieldCheck className="w-5 h-5 text-[#C8A97E]" />
                      </div>
                      <div className="space-y-1.5 max-w-md">
                        <h3 className="text-sm font-semibold text-[#F4F3EF]">
                          {t.location.mapPrivacyTitle}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#9A98A3]">
                          {t.location.mapPrivacyDesc}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setMapLoaded(true)}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{t.location.loadMapBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={onOpenCookiePrefs}
                          className="px-4 py-2 text-xs font-medium text-[#D0CED7] border border-[#2F2F3A] hover:border-[#C8A97E]/60 transition-colors cursor-pointer"
                        >
                          {t.footer.cookiePrefs}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="px-5 py-3.5 bg-[#121216] border-t border-[#272730] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-[#A9A7B2]">
                    <MapPin className="w-3.5 h-3.5 text-[#C8A97E] shrink-0" />
                    <span>
                      {t.location.neighborhood} · {studio.address}
                    </span>
                  </div>
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#C8A97E] hover:text-[#D6BC96] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{t.location.directions}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Public Service Catalog */}
        <section id="servicios" className="bg-[#121216] border-b border-[#272730]">
          <div className="max-w-[1280px] mx-auto px-6 py-16 lg:py-22">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#272730]">
              <div>
                <p className="text-xs text-[#C8A97E] mb-2">{t.catalog.eyebrow}</p>
                <h2 className="font-display text-3xl lg:text-4xl font-semibold text-[#F4F3EF]">
                  {t.catalog.title}
                </h2>
              </div>

              {/* Interactive category filter controls */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#151519] border border-[#272730]">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#C8A97E] text-[#0E0E10]'
                      : 'text-[#A9A7B2] hover:text-[#F4F3EF]'
                  }`}
                >
                  {t.catalog.all} ({services.length})
                </button>
                {categories.map((cat) => {
                  const count = services.filter((s) => s.categoryId === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedCategory === cat.id
                          ? 'bg-[#C8A97E] text-[#0E0E10]'
                          : 'text-[#A9A7B2] hover:text-[#F4F3EF]'
                      }`}
                    >
                      {getLocalizedCategoryName(cat, locale)} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredServices.length === 0 ? (
              <div className="py-16 text-center text-[#9A98A3]">{t.catalog.empty}</div>
            ) : (
              <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {filteredServices.map((service) => {
                  const imageUrl = getPrimaryServiceImage(service);
                  const categoryName =
                    categoryNameById.get(service.categoryId) || t.catalog.fallbackCategory;
                  const localizedName = getLocalizedServiceName(service, locale);
                  return (
                    <article
                      key={service.id}
                      className="group flex flex-col bg-[#151519] border border-[#272730] hover:border-[#3D3D4A] transition-colors"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-[#1C1C22] border-b border-[#272730]">
                        <ImageWithFallback
                          src={imageUrl}
                          alt={localizedName}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          fallbackTitle={localizedName}
                          fallbackSubtitle={categoryName}
                        />
                      </div>

                      <div className="p-6 flex-1 flex flex-col">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#9A98A3]">
                          <span>{categoryName}</span>
                          <span className="font-mono tabular-nums">
                            {formatDurationLocalized(service.durationMinutes, locale)}
                          </span>
                        </div>

                        <h3 className="mt-2 font-display text-2xl font-semibold text-[#F4F3EF] leading-snug">
                          {localizedName}
                        </h3>

                        <p className="mt-2.5 text-sm leading-relaxed text-[#A9A7B2] line-clamp-3 flex-1">
                          {getLocalizedServiceDescription(service, locale)}
                        </p>

                        <div className="mt-6 pt-4 border-t border-[#272730] flex items-center justify-between gap-4">
                          <span className="font-mono text-lg font-medium text-[#F4F3EF] tabular-nums">
                            {formatCurrency(service.priceCents, studio.currencySymbol)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onBookService(service)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
                          >
                            <span>{t.catalog.book}</span>
                            <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Barbers & Team Section (last band; compact name + booking button on mobile) */}
        <section id="equipo" className="bg-[#0E0E10]">
          <div className="max-w-[1280px] mx-auto px-6 py-14 lg:py-22">
            <div className="max-w-xl mb-8 md:mb-10">
              <p className="text-xs text-[#C8A97E] mb-2">{t.team.eyebrow}</p>
              <h2 className="font-display text-3xl lg:text-4xl font-semibold text-[#F4F3EF]">
                {t.team.title}
              </h2>
              <p className="hidden md:block mt-3 text-sm leading-relaxed text-[#A9A7B2]">
                {t.team.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
              {barbers.map((barber) => (
                <div
                  key={barber.id}
                  className="bg-[#151519] border border-[#272730] px-4 py-3.5 md:p-6 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-4 md:gap-5"
                >
                  <div className="min-w-0">
                    <div className="hidden md:flex w-12 h-12 bg-[#1C1C22] border border-[#2F2F3A] items-center justify-center font-display text-xl font-semibold text-[#C8A97E] overflow-hidden">
                      {barber.avatarUrl ? (
                        <img
                          src={barber.avatarUrl}
                          alt={barber.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        barber.name
                          .split(' ')
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join('')
                      )}
                    </div>
                    <h3 className="md:mt-4 text-sm md:text-base font-semibold text-[#F4F3EF] truncate md:whitespace-normal">
                      {barber.name}
                    </h3>
                    <p className="hidden md:block mt-1 text-xs text-[#C8A97E]">
                      {getLocalizedBarberSpecialty(barber, locale)}
                    </p>
                    <p className="hidden md:block mt-3 text-xs leading-relaxed text-[#9A98A3]">
                      {getLocalizedBarberBio(barber, locale)}
                    </p>
                  </div>

                  <div className="shrink-0 md:shrink md:pt-3 md:border-t md:border-[#272730] flex items-center justify-between gap-3">
                    <span className="hidden md:inline text-xs text-[#9A98A3] truncate">
                      {barber.chairId
                        ? chairNameById.get(barber.chairId) || t.team.assignedStation
                        : t.team.rotatingStation}
                    </span>
                    <button
                      type="button"
                      onClick={() => onBookService(null, barber.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
                    >
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.catalog.book}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Top-Rated Studio Highlight */}
        <ReviewsSection studio={studio} locale={locale} />
      </main>

      <footer className="border-t border-[#272730] bg-[#0B0B0D]">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
              <BrandLogo name={studio.name} logoUrl={studio.logoUrl} size="sm" />
              <span className="text-xs text-[#9A98A3]">
                © {new Date().getFullYear()} {studio.name} — {t.footer.allRightsReserved} · {studio.city}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[#9A98A3]">
              {telHref && (
                <a
                  href={telHref}
                  className="inline-flex items-center gap-1.5 hover:text-[#C8A97E] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{t.location.callBtn}</span>
                </a>
              )}
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#7DD3A2] hover:text-[#9BE2BA] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{t.location.whatsappBtn}</span>
                </a>
              )}
              {instagramHref ? (
                <a
                  href={instagramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#C8A97E] transition-colors"
                  dir="ltr"
                >
                  <Instagram className="w-3.5 h-3.5" />
                  <span>{studio.instagram || t.location.instagramBtn}</span>
                </a>
              ) : (
                <span dir="ltr">{studio.instagram}</span>
              )}
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#F4F3EF] transition-colors"
              >
                {t.footer.locationLink}
              </a>
              <a
                href="#resenas"
                className="hover:text-[#C8A97E] transition-colors"
              >
                {locale === 'en'
                  ? 'Reviews'
                  : locale === 'ca'
                    ? 'Ressenyes'
                    : locale === 'fr'
                      ? 'Avis'
                      : locale === 'it'
                        ? 'Recensioni'
                        : locale === 'de'
                          ? 'Bewertungen'
                          : locale === 'ar'
                            ? 'التقييمات'
                            : 'Reseñas'}
              </a>
              <PWAInstallButton locale={locale} variant="subtle" />
            </div>
          </div>

          {/* RGPD / GDPR Legal Navigation */}
          <div className="pt-5 border-t border-[#1D1D24] flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-[11px] text-[#7D7B88]">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-[#C8A97E] transition-colors cursor-pointer"
            >
              {t.footer.privacy}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-[#C8A97E] transition-colors cursor-pointer"
            >
              {t.footer.terms}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('legal')}
              className="hover:text-[#C8A97E] transition-colors cursor-pointer"
            >
              {t.footer.legalNotice}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('cookies')}
              className="hover:text-[#C8A97E] transition-colors cursor-pointer"
            >
              {t.footer.cookiesPolicy}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('rights')}
              className="hover:text-[#C8A97E] transition-colors cursor-pointer"
            >
              {t.footer.gdprRights}
            </button>
            <button
              type="button"
              onClick={onOpenCookiePrefs}
              className="hover:text-[#C8A97E] transition-colors cursor-pointer"
            >
              {t.footer.cookiePrefs}
            </button>
          </div>
        </div>

        {/* Discreet hidden admin access tucked at the very bottom corner */}
        <div className="max-w-[1280px] mx-auto px-6 pb-2 flex justify-end">
          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label={t.footer.adminAria}
            title={t.footer.adminAria}
            className="text-[10px] tracking-[0.18em] text-[#282830] hover:text-[#8E8C98] focus-visible:text-[#C8A97E] focus-visible:outline-none transition-colors cursor-pointer select-none px-1 py-0.5"
          >
            · admin
          </button>
        </div>
      </footer>
    </div>
  );
}
