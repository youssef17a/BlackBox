import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type {
  AdminBootstrapResponse,
  AdminUser,
  PublicCatalogResponse,
  Service,
} from './types.ts';
import { apiFetch } from './lib/api.ts';
import {
  getLocaleMeta,
  readStoredLocale,
  saveStoredLocale,
  TRANSLATIONS,
  type SupportedLocale,
} from './lib/i18n.ts';
import type { LegalTabId } from './lib/legal.ts';
import { PublicView } from './components/public/PublicView.tsx';
import { BookingModal } from './components/public/BookingModal.tsx';
import {
  CookieConsentBanner,
  loadCookieConsent,
  type CookieConsentState,
} from './components/public/CookieConsentBanner.tsx';
import { LegalModal } from './components/public/LegalModal.tsx';
import { AdminAuthGate } from './components/admin/AdminAuthGate.tsx';
import { AdminLayout } from './components/admin/AdminLayout.tsx';
import { ManageBookingView } from './components/public/ManageBookingView.tsx';
import { ResetPasswordView } from './components/admin/ResetPasswordView.tsx';
import { OfflineIndicator } from './components/ui/OfflineIndicator.tsx';
import { TvBoardView } from './components/public/TvBoardView.tsx';
import { SeoHead } from './components/ui/SeoHead.tsx';

type AppRoute =
  | { mode: 'public' }
  | { mode: 'admin' }
  | { mode: 'manage'; token: string }
  | { mode: 'reset'; token: string }
  | { mode: 'tv'; token: string }
  | { mode: 'legal'; tab: LegalTabId };

function parseAppRoute(): AppRoute {
  const { pathname, search, hash } = window.location;
  if (pathname === '/tv' || pathname === '/tv/') {
    const params = new URLSearchParams(search);
    return { mode: 'tv', token: params.get('k') || '' };
  }
  const tvHashMatch = /^#tv\/([a-f0-9]{16,128})$/i.exec(hash);
  if (tvHashMatch) return { mode: 'tv', token: tvHashMatch[1] };
  const legalMatch = /^#legal\/(privacy|terms|legal|cookies|rights)$/i.exec(hash);
  if (legalMatch) return { mode: 'legal', tab: legalMatch[1].toLowerCase() as LegalTabId };
  if (hash === '#admin') return { mode: 'admin' };
  const manageMatch = /^#cita\/([a-f0-9]{24,64})$/i.exec(hash);
  if (manageMatch) return { mode: 'manage', token: manageMatch[1] };
  const resetMatch = /^#restablecer\/([a-f0-9]{20,200})$/i.exec(hash);
  if (resetMatch) return { mode: 'reset', token: resetMatch[1] };
  return { mode: 'public' };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseAppRoute());
  const mode = route.mode;
  const [locale, setLocale] = useState<SupportedLocale>(() => readStoredLocale());
  const [cookieConsent, setCookieConsent] = useState<CookieConsentState | null>(() =>
    loadCookieConsent(),
  );
  const [cookiePrefsOpen, setCookiePrefsOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTabId | null>(null);

  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [catalogError, setCatalogError] = useState('');
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingService, setBookingService] = useState<Service | null>(null);
  const [bookingBarberId, setBookingBarberId] = useState<string | null>(null);

  const [bootstrap, setBootstrap] = useState<AdminBootstrapResponse | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [checkingAdmin, setCheckingAdmin] = useState(false);

  // Sync <html lang> & <html dir> when viewing the public site
  useEffect(() => {
    const meta = getLocaleMeta(mode === 'public' || mode === 'legal' ? locale : 'es');
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
  }, [locale, mode]);

  const handleLocaleChange = useCallback(
    (next: SupportedLocale) => {
      setLocale(next);
      saveStoredLocale(next, cookieConsent?.preferences ?? false);
    },
    [cookieConsent],
  );

  const handleSaveCookieConsent = useCallback(
    (consent: CookieConsentState) => {
      setCookieConsent(consent);
      setCookiePrefsOpen(false);
      saveStoredLocale(locale, consent.preferences);
    },
    [locale],
  );

  const loadCatalog = useCallback(async () => {
    try {
      const data = await apiFetch<PublicCatalogResponse>('/api/public/catalog');
      setCatalog(data);
      setCatalogError('');
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'No se pudo cargar el catálogo de BlackBox Studio.',
      );
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const loadAdminStatus = useCallback(async () => {
    setCheckingAdmin(true);
    try {
      const boot = await apiFetch<AdminBootstrapResponse>('/api/admin/bootstrap-status');
      setBootstrap(boot);
      try {
        const me = await apiFetch<{ user: AdminUser }>('/api/admin/me');
        setAdminUser(me.user);
      } catch {
        setAdminUser(null);
      }
    } catch {
      setBootstrap({ needsSetup: false, studioName: 'BlackBox Studio', logoUrl: '' });
    } finally {
      setCheckingAdmin(false);
    }
  }, []);

  useEffect(() => {
    if (mode === 'admin') {
      loadAdminStatus();
    }
  }, [mode, loadAdminStatus]);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseAppRoute());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  function openAdmin() {
    window.location.hash = 'admin';
    setRoute({ mode: 'admin' });
  }

  function backToSite() {
    window.location.hash = '';
    setRoute({ mode: 'public' });
  }

  function openBooking(service: Service | null, barberId: string | null = null) {
    setBookingService(service);
    setBookingBarberId(barberId);
    setBookingOpen(true);
  }

  if (route.mode === 'tv') {
    return (
      <>
        <SeoHead catalog={catalog} locale="es" noindex />
        <TvBoardView token={route.token} />
      </>
    );
  }

  if (route.mode === 'manage') {
    return (
      <>
        <SeoHead catalog={catalog} locale="es" noindex />
        <ManageBookingView token={route.token} onBackToSite={backToSite} />
      </>
    );
  }

  if (route.mode === 'reset') {
    return (
      <>
        <SeoHead catalog={catalog} locale="es" noindex />
        <ResetPasswordView
          token={route.token}
          studioName={catalog?.studio.name || 'BlackBox Studio'}
          logoUrl={catalog?.studio.logoUrl || ''}
          onGoToAdmin={openAdmin}
          onBackToSite={backToSite}
        />
      </>
    );
  }

  if (route.mode === 'legal') {
    if (!catalog) {
      return (
        <div className="min-h-screen bg-[#0E0E10] flex items-center justify-center gap-2 text-sm text-[#9A98A3]">
          <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
          <span>{TRANSLATIONS[locale].loadingStudio}</span>
        </div>
      );
    }
    return (
      <>
        <SeoHead catalog={catalog} locale={locale} />
        <LegalModal
          studio={catalog.studio}
          legalInfo={catalog.legalInfo}
          locale={locale}
          initialTab={route.tab}
          standalone
          onClose={backToSite}
        />
      </>
    );
  }

  if (route.mode === 'admin') {
    return (
      <>
        <SeoHead catalog={catalog} locale="es" noindex />
        {!bootstrap ? (
          <div className="min-h-screen bg-[#0E0E10] flex items-center justify-center gap-2 text-sm text-[#9A98A3]">
            <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
            <span>Cargando panel Super Admin…</span>
          </div>
        ) : !adminUser ? (
          <AdminAuthGate
            bootstrap={bootstrap || { needsSetup: false, studioName: 'BlackBox Studio', logoUrl: '' }}
            onAuthenticated={(user) => setAdminUser(user)}
            onBackToSite={backToSite}
          />
        ) : (
          <AdminLayout
            user={adminUser}
            onLogout={() => {
              setAdminUser(null);
              loadAdminStatus();
            }}
            onBackToSite={backToSite}
            onCatalogMutated={loadCatalog}
          />
        )}
      </>
    );
  }

  const t = TRANSLATIONS[locale];

  if (!catalog) {
    return (
      <div className="min-h-screen bg-[#0E0E10] flex flex-col items-center justify-center px-6 text-center gap-3">
        {catalogError ? (
          <>
            <p className="text-sm text-[#F09A9A]">{catalogError}</p>
            <button
              type="button"
              onClick={loadCatalog}
              className="px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] cursor-pointer"
            >
              {t.retry}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2 text-sm text-[#9A98A3]">
            <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
            <span>{t.loadingStudio}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <SeoHead catalog={catalog} locale={locale} />
      <PublicView
        catalog={catalog}
        locale={locale}
        allowThirdPartyEmbeds={cookieConsent?.preferences ?? false}
        onLocaleChange={handleLocaleChange}
        onBookService={openBooking}
        onOpenAdmin={openAdmin}
        onOpenLegal={(tab) => setLegalTab(tab)}
        onOpenCookiePrefs={() => setCookiePrefsOpen(true)}
      />

      {bookingOpen && (
        <BookingModal
          catalog={catalog}
          locale={locale}
          initialService={bookingService}
          initialBarberId={bookingBarberId}
          onClose={() => {
            setBookingOpen(false);
            setBookingBarberId(null);
          }}
          onOpenPrivacy={() => setLegalTab('privacy')}
          onOpenTerms={() => setLegalTab('terms')}
          onBooked={() => {
            loadCatalog();
          }}
        />
      )}

      {legalTab && (
        <LegalModal
          studio={catalog.studio}
          legalInfo={catalog.legalInfo}
          locale={locale}
          initialTab={legalTab}
          onClose={() => setLegalTab(null)}
        />
      )}

      {(!cookieConsent || cookiePrefsOpen) && (
        <CookieConsentBanner
          locale={locale}
          initialConsent={cookieConsent}
          forceOpen={cookiePrefsOpen}
          onSave={handleSaveCookieConsent}
          onClose={() => setCookiePrefsOpen(false)}
          onOpenCookiePolicy={() => setLegalTab('cookies')}
        />
      )}

      <OfflineIndicator />
    </>
  );
}
