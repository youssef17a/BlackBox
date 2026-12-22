import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type {
  AdminBootstrapResponse,
  AdminUser,
  PublicCatalogResponse,
  Service,
} from './types.ts';
import { apiFetch, getAuthToken } from './lib/api.ts';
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

export default function App() {
  const [mode, setMode] = useState<'public' | 'admin'>(() =>
    window.location.hash === '#admin' ? 'admin' : 'public',
  );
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

  const [bootstrap, setBootstrap] = useState<AdminBootstrapResponse | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [checkingAdmin, setCheckingAdmin] = useState(false);

  // Sync <html lang> & <html dir> when viewing the public site
  useEffect(() => {
    const meta = getLocaleMeta(mode === 'admin' ? 'es' : locale);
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
      if (getAuthToken()) {
        try {
          const me = await apiFetch<{ user: AdminUser }>('/api/admin/me');
          setAdminUser(me.user);
        } catch {
          setAdminUser(null);
        }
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
      setMode(window.location.hash === '#admin' ? 'admin' : 'public');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  function openAdmin() {
    window.location.hash = 'admin';
    setMode('admin');
  }

  function backToSite() {
    window.location.hash = '';
    setMode('public');
  }

  function openBooking(service: Service | null) {
    setBookingService(service);
    setBookingOpen(true);
  }

  if (mode === 'admin') {
    if (checkingAdmin && !bootstrap) {
      return (
        <div className="min-h-screen bg-[#0E0E10] flex items-center justify-center gap-2 text-sm text-[#9A98A3]">
          <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
          <span>Cargando panel Super Admin…</span>
        </div>
      );
    }

    if (!adminUser) {
      return (
        <AdminAuthGate
          bootstrap={bootstrap || { needsSetup: false, studioName: 'BlackBox Studio', logoUrl: '' }}
          onAuthenticated={(user) => setAdminUser(user)}
          onBackToSite={backToSite}
        />
      );
    }

    return (
      <AdminLayout
        user={adminUser}
        onLogout={() => {
          setAdminUser(null);
          loadAdminStatus();
        }}
        onBackToSite={backToSite}
        onCatalogMutated={loadCatalog}
      />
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
      <PublicView
        catalog={catalog}
        locale={locale}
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
          onClose={() => setBookingOpen(false)}
          onOpenPrivacy={() => setLegalTab('privacy')}
          onBooked={() => {
            loadCatalog();
          }}
        />
      )}

      {legalTab && (
        <LegalModal
          studio={catalog.studio}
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
    </>
  );
}
