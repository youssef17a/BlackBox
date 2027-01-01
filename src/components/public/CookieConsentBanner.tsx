import { useState } from 'react';
import { Cookie, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { TRANSLATIONS, type SupportedLocale } from '../../lib/i18n.ts';

export const COOKIE_CONSENT_VERSION = '2.0';
const CONSENT_STORAGE_KEY = 'blackbox_cookie_consent';
const MAX_CONSENT_AGE_MS = 1000 * 60 * 60 * 24 * 365; // 12 months (AEPD guidance)

export interface CookieConsentState {
  version: string;
  necessary: true;
  preferences: boolean;
  analytics: boolean;
  decidedAt: string;
}

export function loadCookieConsent(): CookieConsentState | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    const decidedMs = parsed?.decidedAt ? Date.parse(parsed.decidedAt) : NaN;
    if (
      parsed &&
      parsed.version === COOKIE_CONSENT_VERSION &&
      typeof parsed.preferences === 'boolean' &&
      typeof parsed.analytics === 'boolean' &&
      Number.isFinite(decidedMs) &&
      Date.now() - decidedMs < MAX_CONSENT_AGE_MS
    ) {
      return {
        version: COOKIE_CONSENT_VERSION,
        necessary: true,
        preferences: parsed.preferences,
        analytics: parsed.analytics,
        decidedAt: parsed.decidedAt!,
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveCookieConsent(preferences: boolean, analytics: boolean): CookieConsentState {
  const next: CookieConsentState = {
    version: COOKIE_CONSENT_VERSION,
    necessary: true,
    preferences,
    analytics,
    decidedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

interface CookieConsentBannerProps {
  locale: SupportedLocale;
  initialConsent: CookieConsentState | null;
  forceOpen?: boolean;
  onSave: (consent: CookieConsentState) => void;
  onClose?: () => void;
  onOpenCookiePolicy: () => void;
}

export function CookieConsentBanner({
  locale,
  initialConsent,
  forceOpen = false,
  onSave,
  onClose,
  onOpenCookiePolicy,
}: CookieConsentBannerProps) {
  const t = TRANSLATIONS[locale].cookies;
  const [configuring, setConfiguring] = useState(forceOpen);
  // Per AEPD / GDPR opt-in rules, optional categories default to unchecked when no prior choice exists
  const [preferences, setPreferences] = useState(initialConsent?.preferences ?? false);
  const [analytics, setAnalytics] = useState(initialConsent?.analytics ?? false);

  function commit(pref: boolean, an: boolean) {
    const saved = saveCookieConsent(pref, an);
    onSave(saved);
  }

  return (
    <div
      role="region"
      aria-label={t.title}
      className="fixed bottom-0 inset-x-0 z-50 px-4 pb-4 sm:px-6 sm:pb-6 pointer-events-none"
    >
      <div className="max-w-[960px] mx-auto bg-[#151519]/98 backdrop-blur-md border border-[#2F2F3A] shadow-2xl p-5 sm:p-6 pointer-events-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Cookie className="w-5 h-5 text-[#C8A97E] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-[#F4F3EF]">{t.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#A9A7B2] max-w-[68ch]">
                {t.description}{' '}
                <button
                  type="button"
                  onClick={onOpenCookiePolicy}
                  className="text-[#C8A97E] hover:underline cursor-pointer"
                >
                  {t.viewPolicy}
                </button>
              </p>
            </div>
          </div>
          {forceOpen && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="p-1 text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {configuring && (
          <div className="mt-4 pt-4 border-t border-[#272730] grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 bg-[#0E0E10] border border-[#272730] flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F4F3EF] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#7DD3A2]" />
                    {t.necessaryTitle}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#9A98A3] leading-relaxed">
                  {t.necessaryDesc}
                </p>
              </div>
              <span className="text-[10px] font-medium text-[#7DD3A2] uppercase tracking-wider">
                {t.alwaysActive}
              </span>
            </div>

            <label className="p-3.5 bg-[#0E0E10] border border-[#272730] flex flex-col justify-between gap-2 cursor-pointer hover:border-[#3F3F4D]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F4F3EF]">{t.preferencesTitle}</span>
                  <input
                    type="checkbox"
                    checked={preferences}
                    onChange={(e) => setPreferences(e.target.checked)}
                    className="accent-[#C8A97E] w-4 h-4 cursor-pointer"
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#9A98A3] leading-relaxed">
                  {t.preferencesDesc} {locale === 'es' ? 'Incluye la carga automática del mapa interactivo (OpenStreetMap).' : locale === 'ca' ? 'Inclou la càrrega automàtica del mapa interactiu (OpenStreetMap).' : ''}
                </p>
              </div>
            </label>

            <label className="p-3.5 bg-[#0E0E10] border border-[#272730] flex flex-col justify-between gap-2 cursor-pointer hover:border-[#3F3F4D]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F4F3EF]">{t.analyticsTitle}</span>
                  <input
                    type="checkbox"
                    checked={analytics}
                    onChange={(e) => setAnalytics(e.target.checked)}
                    className="accent-[#C8A97E] w-4 h-4 cursor-pointer"
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#9A98A3] leading-relaxed">
                  {t.analyticsDesc}
                </p>
              </div>
            </label>
          </div>
        )}

        {/* Equal visual prominence for Reject vs Accept per AEPD Cookie Guide */}
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
          {!configuring ? (
            <>
              <button
                type="button"
                onClick={() => setConfiguring(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#D0CED7] hover:text-[#F4F3EF] border border-[#3F3F4D] bg-transparent hover:bg-[#1C1C22] transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t.customize}</span>
              </button>
              <button
                type="button"
                onClick={() => commit(false, false)}
                className="px-5 py-2.5 text-xs font-semibold text-[#F4F3EF] border border-[#C8A97E]/70 bg-[#1C1C22] hover:bg-[#272730] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.essentialOnly}
              </button>
              <button
                type="button"
                onClick={() => commit(true, true)}
                className="px-5 py-2.5 text-xs font-semibold text-[#0E0E10] border border-[#C8A97E] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.acceptAll}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => commit(false, false)}
                className="px-5 py-2.5 text-xs font-semibold text-[#F4F3EF] border border-[#C8A97E]/70 bg-[#1C1C22] hover:bg-[#272730] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.essentialOnly}
              </button>
              <button
                type="button"
                onClick={() => commit(preferences, analytics)}
                className="px-5 py-2.5 text-xs font-semibold text-[#0E0E10] border border-[#C8A97E] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.savePrefs}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
