import { ExternalLink, Star } from 'lucide-react';
import type { StudioSettings } from '../../types.ts';
import type { SupportedLocale } from '../../lib/i18n.ts';

const DEFAULT_MAPS_URL = 'https://maps.app.goo.gl/ojsTi8Khqo4fHnWv9';

function safeExternalUrl(url: string | undefined, fallback: string): string {
  const trimmed = (url || '').trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return fallback;
}

interface HighlightCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  badge: string;
  mapsBtn: string;
}

const HIGHLIGHT_COPY: Record<SupportedLocale, HighlightCopy> = {
  es: {
    eyebrow: 'Reputación',
    title: 'La peluquería mejor valorada',
    subtitle: 'Clientes muy satisfechos con cada corte, degradado y servicio en cada visita.',
    badge: 'Clientes muy satisfechos en Google Maps',
    mapsBtn: 'Ver reseñas en Google Maps',
  },
  ca: {
    eyebrow: 'Reputació',
    title: 'La perruqueria més ben valorada',
    subtitle: 'Clients molt satisfets amb cada tall, degradat i servei en cada visita.',
    badge: 'Clients molt satisfets a Google Maps',
    mapsBtn: 'Veure ressenyes a Google Maps',
  },
  en: {
    eyebrow: 'Reputation',
    title: 'The top-rated barbershop',
    subtitle: 'Very satisfied clients with every haircut, fade, and service on every visit.',
    badge: 'Very satisfied clients on Google Maps',
    mapsBtn: 'View reviews on Google Maps',
  },
  fr: {
    eyebrow: 'Réputation',
    title: 'Le salon le mieux noté',
    subtitle: 'Des clients très satisfaits à chaque coupe, dégradé et visite.',
    badge: 'Clients très satisfaits sur Google Maps',
    mapsBtn: 'Voir les avis sur Google Maps',
  },
  it: {
    eyebrow: 'Reputazione',
    title: 'La barberia più apprezzata',
    subtitle: 'Clienti molto soddisfatti ad ogni taglio, sfumatura e visita.',
    badge: 'Clienti molto soddisfatti su Google Maps',
    mapsBtn: 'Vedi recensioni su Google Maps',
  },
  de: {
    eyebrow: 'Reputation',
    title: 'Der bestbewertete Barbershop',
    subtitle: 'Sehr zufriedene Kunden bei jedem Schnitt, Fade und Besuch.',
    badge: 'Sehr zufriedene Kunden auf Google Maps',
    mapsBtn: 'Bewertungen auf Google Maps ansehen',
  },
  ar: {
    eyebrow: 'السمعة',
    title: 'الصالون الأعلى تقييماً',
    subtitle: 'عملاء راضون جداً عن كل قصة وخدمة في كل زيارة.',
    badge: 'عملاء راضون جداً على خرائط Google',
    mapsBtn: 'عرض التقييمات على خرائط Google',
  },
};

interface ReviewsSectionProps {
  studio: StudioSettings;
  locale: SupportedLocale;
}

export function ReviewsSection({ studio, locale }: ReviewsSectionProps) {
  const t = HIGHLIGHT_COPY[locale] || HIGHLIGHT_COPY.es;
  const mapsHref = safeExternalUrl(studio.mapsUrl, DEFAULT_MAPS_URL);

  return (
    <section id="resenas" className="bg-[#121216] border-t border-[#272730]">
      <div className="max-w-[1280px] mx-auto px-6 py-14 lg:py-20">
        <div className="bg-[#151519] border border-[#272730] px-6 py-10 md:px-10 md:py-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-xs text-[#C8A97E] mb-2">{t.eyebrow}</p>
            <h2 className="font-display text-3xl lg:text-4xl font-semibold text-[#F4F3EF]">
              {t.title}
            </h2>
            <p className="mt-3 text-sm md:text-base leading-relaxed text-[#A9A7B2]">
              {t.subtitle}
            </p>
            <div className="mt-5 inline-flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star key={star} className="w-4 h-4 text-[#C8A97E] fill-[#C8A97E]" />
                ))}
              </div>
              <span className="text-xs font-medium text-[#D7D5DF]">{t.badge}</span>
            </div>
          </div>

          <div className="shrink-0">
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
            >
              <span>{t.mapsBtn}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
