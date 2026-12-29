import { useEffect } from 'react';
import type { PublicCatalogResponse } from '../../types.ts';
import type { SupportedLocale } from '../../lib/i18n.ts';
import { getEffectiveShifts } from '../../lib/format.ts';

interface SeoHeadProps {
  catalog: PublicCatalogResponse | null;
  locale: SupportedLocale;
  noindex?: boolean;
}

const SEO_COPY: Record<SupportedLocale, { title: string; description: string; ogLocale: string }> = {
  es: {
    title: 'BlackBox Studio | Barbería y Reservas Online',
    description:
      'Barbería contemporánea especializada en corte clásico, degradados de precisión y arreglo de barba. Reserva tu cita online en BlackBox Studio.',
    ogLocale: 'es_ES',
  },
  ca: {
    title: 'BlackBox Studio | Barberia i Reserves Online',
    description:
      'Barberia contemporània especialitzada en tall clàssic, degradats de precisió i arranjament de barba. Reserva la teva cita online a BlackBox Studio.',
    ogLocale: 'ca_ES',
  },
  en: {
    title: 'BlackBox Studio | Barbershop & Online Booking',
    description:
      'Contemporary barbershop specializing in classic cuts, precision skin fades, and beard grooming. Book your appointment online at BlackBox Studio.',
    ogLocale: 'en_US',
  },
  fr: {
    title: 'BlackBox Studio | Barbier et Réservation en Ligne',
    description:
      'Barbier contemporain spécialisé dans la coupe classique, les dégradés de précision et la taille de barbe. Réservez en ligne chez BlackBox Studio.',
    ogLocale: 'fr_FR',
  },
  it: {
    title: 'BlackBox Studio | Barberia e Prenotazioni Online',
    description:
      'Barberia contemporanea specializzata in tagli classici, sfumature di precisione e cura della barba. Prenota online su BlackBox Studio.',
    ogLocale: 'it_IT',
  },
  de: {
    title: 'BlackBox Studio | Barbershop & Online-Terminbuchung',
    description:
      'Moderner Barbershop für klassische Haarschnitte, präzise Fades und Bartpflege. Buche deinen Termin online bei BlackBox Studio.',
    ogLocale: 'de_DE',
  },
  ar: {
    title: 'BlackBox Studio | حلاقة عصرية وحجز مواعيد عبر الإنترنت',
    description:
      'صالون حلاقة عصري متخصص في القصات الكلاسيكية والتدريج الدقيق والعناية باللحية. احجز موعدك عبر الإنترنت في BlackBox Studio.',
    ogLocale: 'ar_AR',
  },
};

const SCHEMA_DAYS: Record<number, string> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};

function setMeta(selector: string, attrName: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string): void {
  let el = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function parseCityPostal(rawCity: string): { postalCode?: string; addressLocality?: string } {
  const trimmed = (rawCity || '').trim();
  if (!trimmed) return {};
  const match = /^(\d{5})\s+(.+)$/.exec(trimmed);
  if (match) return { postalCode: match[1], addressLocality: match[2].trim() };
  return { addressLocality: trimmed };
}

function buildInstagramUrl(handle: string): string | undefined {
  const cleaned = (handle || '').trim();
  if (!cleaned) return undefined;
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return `https://www.instagram.com/${cleaned.replace(/^@+/, '')}/`;
}

export function SeoHead({ catalog, locale, noindex = false }: SeoHeadProps) {
  useEffect(() => {
    const copy = SEO_COPY[locale] || SEO_COPY.es;
    const studioName = catalog?.studio.name || 'BlackBox Studio';
    const title =
      studioName === 'BlackBox Studio'
        ? copy.title
        : copy.title.replace('BlackBox Studio', studioName);
    const description = copy.description;

    document.title = noindex ? `${studioName} — Panel` : title;
    setMeta('meta[name="robots"]', 'name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[property="og:locale"]', 'property', 'og:locale', copy.ogLocale);
    setMeta('meta[property="og:site_name"]', 'property', 'og:site_name', studioName);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    const origin = window.location.origin;
    const canonicalBase =
      catalog?.studio.website && /^https?:\/\//i.test(catalog.studio.website)
        ? catalog.studio.website.replace(/\/+$/, '')
        : origin;
    const canonicalUrl = `${canonicalBase}/`;
    setCanonical(canonicalUrl);
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);

    const ogImage = `${canonicalBase}/og-image.jpg`;
    setMeta('meta[property="og:image"]', 'property', 'og:image', ogImage);
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', ogImage);

    if (noindex || !catalog) return;

    const { studio, services, barbers } = catalog;
    const { postalCode, addressLocality } = parseCityPostal(studio.city);
    const sameAs = [
      studio.mapsUrl && /^https?:\/\//i.test(studio.mapsUrl) ? studio.mapsUrl : '',
      buildInstagramUrl(studio.instagram) || '',
    ].filter(Boolean);

    const openingHoursSpecification = (studio.schedule || []).flatMap((day) => {
      if (!day.enabled) return [];
      const dayName = SCHEMA_DAYS[day.dayOfWeek];
      if (!dayName) return [];
      return getEffectiveShifts(day).map((shift) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: dayName,
        opens: shift.start,
        closes: shift.end,
      }));
    });

    const activeServices = (services || []).filter((s) => s.active);
    const activeBarbers = (barbers || []).filter((b) => b.active);

    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'BarberShop',
      name: studio.name,
      description: studio.description || description,
      url: canonicalUrl,
      image: ogImage,
      logo: `${canonicalBase}/pwa-512x512.png`,
      priceRange: '€€',
      currenciesAccepted: studio.currency || 'EUR',
      paymentAccepted: 'Cash, Credit Card, Bizum',
    };

    if (studio.phone) jsonLd.telephone = studio.phone;
    if (studio.email) jsonLd.email = studio.email;
    if (studio.mapsUrl && /^https?:\/\//i.test(studio.mapsUrl)) {
      jsonLd.hasMap = studio.mapsUrl;
    }
    if (sameAs.length > 0) jsonLd.sameAs = sameAs;

    if (studio.address || addressLocality || postalCode) {
      jsonLd.address = {
        '@type': 'PostalAddress',
        ...(studio.address ? { streetAddress: studio.address } : {}),
        ...(addressLocality ? { addressLocality } : {}),
        ...(postalCode ? { postalCode } : {}),
        addressCountry: 'ES',
      };
    }

    if (openingHoursSpecification.length > 0) {
      jsonLd.openingHoursSpecification = openingHoursSpecification;
    }

    if (activeServices.length > 0) {
      jsonLd.hasOfferCatalog = {
        '@type': 'OfferCatalog',
        name: 'Servicios de barbería',
        itemListElement: activeServices.map((svc) => ({
          '@type': 'Offer',
          price: (svc.priceCents / 100).toFixed(2),
          priceCurrency: studio.currency || 'EUR',
          itemOffered: {
            '@type': 'Service',
            name: svc.name,
            ...(svc.description ? { description: svc.description } : {}),
          },
        })),
      };
    }

    if (activeBarbers.length > 0) {
      jsonLd.employee = activeBarbers.map((b) => ({
        '@type': 'Person',
        name: b.name,
        ...(b.specialty ? { jobTitle: b.specialty } : {}),
      }));
    }

    let script = document.getElementById('blackbox-jsonld') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'blackbox-jsonld';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(jsonLd);
  }, [catalog, locale, noindex]);

  return null;
}
