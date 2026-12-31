import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  ClipboardList,
  Clock,
  ExternalLink,
  HardDrive,
  LogOut,
  Mail,
  Menu,
  Printer,
  Scissors,
  Settings,
  Shield,
  ShieldCheck,
  Tv,
  Users,
  UserSquare2,
  X,
} from 'lucide-react';
import type {
  AdminStatsResponse,
  AdminUser,
  Barber,
  Category,
  Chair,
  Client,
  Holiday,
  Service,
  StudioSettings,
} from '../../types.ts';
import { apiFetch, clearAuthToken } from '../../lib/api.ts';
import { ROLE_LABELS } from '../../lib/format.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';
import { PWAInstallButton } from '../ui/PWAInstallButton.tsx';
import { AdminDashboard } from './AdminDashboard.tsx';
import { AdminAppointmentsBoard } from './AdminAppointmentsBoard.tsx';
import { AdminCalendar } from './AdminCalendar.tsx';
import { AdminServices } from './AdminServices.tsx';
import { AdminTeam } from './AdminTeam.tsx';
import { AdminClients } from './AdminClients.tsx';
import { AdminReceipts } from './AdminReceipts.tsx';
import { AdminTvSettings } from './AdminTvSettings.tsx';
import { AdminMailSettings } from './AdminMailSettings.tsx';
import { AdminMfaSettings } from './AdminMfaSettings.tsx';
import {
  AdminAuditAndBackups,
  AdminStudioSettings,
  AdminUsers,
} from './AdminSettingsAndSystem.tsx';

type AdminTab =
  | 'dashboard'
  | 'agenda'
  | 'calendar'
  | 'services'
  | 'team'
  | 'schedules'
  | 'clients'
  | 'receipts'
  | 'tv'
  | 'mail'
  | 'security'
  | 'studio'
  | 'users'
  | 'audit'
  | 'backups';

interface AdminLayoutProps {
  user: AdminUser;
  onLogout: () => void;
  onBackToSite: () => void;
  onCatalogMutated: () => Promise<void>;
}

export function AdminLayout({
  user,
  onLogout,
  onBackToSite,
  onCatalogMutated,
}: AdminLayoutProps) {
  const [tab, setTab] = useState<AdminTab>(user.role === 'manager' ? 'agenda' : 'dashboard');
  const [currentUser, setCurrentUser] = useState<AdminUser>(user);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openCreateSignal, setOpenCreateSignal] = useState(0);

  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [studio, setStudio] = useState<StudioSettings | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [chairs, setChairs] = useState<Chair[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const refreshAll = useCallback(async () => {
    setLoadError('');
    try {
      const [
        statsRes,
        studioRes,
        servicesRes,
        catsRes,
        barbersRes,
        chairsRes,
        holidaysRes,
        clientsRes,
      ] = await Promise.all([
        apiFetch<AdminStatsResponse>('/api/admin/stats'),
        apiFetch<{ studio: StudioSettings }>('/api/admin/studio'),
        apiFetch<{ services: Service[] }>('/api/admin/services'),
        apiFetch<{ categories: Category[] }>('/api/admin/categories'),
        apiFetch<{ barbers: Barber[] }>('/api/admin/barbers'),
        apiFetch<{ chairs: Chair[] }>('/api/admin/chairs'),
        apiFetch<{ holidays: Holiday[] }>('/api/admin/holidays'),
        apiFetch<{ clients: Client[] }>('/api/admin/clients'),
      ]);
      setStats(statsRes);
      setStudio(studioRes.studio);
      setServices(servicesRes.services);
      setCategories(catsRes.categories);
      setBarbers(barbersRes.barbers);
      setChairs(chairsRes.chairs);
      setHolidays(holidaysRes.holidays);
      setClients(clientsRes.clients);
      await onCatalogMutated();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Error cargando datos del panel.');
    } finally {
      setLoading(false);
    }
  }, [onCatalogMutated]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const isSuperAdmin = user.role === 'super_admin';

  const allNavItems: Array<{ id: AdminTab; label: string; icon: typeof BarChart3; superOnly?: boolean }> = [
    { id: 'dashboard', label: 'Resumen', icon: BarChart3 },
    { id: 'agenda', label: 'Panel de citas', icon: ClipboardList },
    { id: 'calendar', label: 'Calendario', icon: Calendar },
    { id: 'services', label: 'Servicios y fotos', icon: Scissors },
    { id: 'schedules', label: 'Horarios', icon: Clock },
    { id: 'team', label: 'Equipo y sillas', icon: UserSquare2 },
    { id: 'clients', label: 'Clientes e historial', icon: Users },
    { id: 'receipts', label: 'Tiquets e impresora', icon: Printer, superOnly: true },
    { id: 'tv', label: 'Pantalla TV', icon: Tv },
    { id: 'mail', label: 'Configuración de correo', icon: Mail, superOnly: true },
    { id: 'security', label: 'Seguridad y MFA', icon: ShieldCheck },
    { id: 'studio', label: 'Datos del estudio', icon: Settings },
    { id: 'users', label: 'Usuarios y roles', icon: Shield, superOnly: true },
    { id: 'audit', label: 'Registro de actividad', icon: Activity, superOnly: true },
    { id: 'backups', label: 'Copias de seguridad', icon: HardDrive, superOnly: true },
  ];
  const navItems = allNavItems.filter((item) => !item.superOnly || isSuperAdmin);

  const activeLabel = navItems.find((n) => n.id === tab)?.label || 'Panel';

  async function handleLogout() {
    try {
      await apiFetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // Clear local state even if network request fails
    }
    clearAuthToken();
    onLogout();
  }

  return (
    <div className="min-h-screen bg-[#0E0E10] text-[#F4F3EF] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[256px] shrink-0 flex-col border-r border-[#272730] bg-[#121216] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#272730]">
          <BrandLogo name={studio?.name || 'BlackBox Studio'} logoUrl={studio?.logoUrl} size="xs" />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium transition-colors text-left cursor-pointer ${
                  active
                    ? 'bg-[#C8A97E]/15 text-[#C8A97E]'
                    : 'text-[#A9A7B2] hover:text-[#F4F3EF] hover:bg-[#191920]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#272730] space-y-3">
          <div className="text-xs">
            <div className="font-medium text-[#F4F3EF] truncate">{user.name}</div>
            <div className="text-[#9A98A3] mt-0.5">{ROLE_LABELS[user.role]}</div>
          </div>
          <div className="flex flex-col gap-1.5 text-xs">
            <PWAInstallButton locale="es" variant="sidebar" />
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-2 text-[#A9A7B2] hover:text-[#F4F3EF] py-1 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Ver página pública</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 text-[#F09A9A]/90 hover:text-[#F09A9A] py-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#121216] border-r border-[#272730] flex flex-col h-full">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#272730]">
              <BrandLogo name={studio?.name || 'BlackBox Studio'} logoUrl={studio?.logoUrl} size="xs" />
              <button type="button" onClick={() => setMobileOpen(false)} className="text-[#9A98A3]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium text-left ${
                      active ? 'bg-[#C8A97E]/15 text-[#C8A97E]' : 'text-[#A9A7B2]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#272730] space-y-2 text-xs">
              <PWAInstallButton locale="es" variant="sidebar" />
              <button type="button" onClick={onBackToSite} className="block text-[#A9A7B2]">
                Ver página pública
              </button>
              <button type="button" onClick={handleLogout} className="block text-[#F09A9A]">
                Cerrar sesión
              </button>
            </div>
          </div>
          <div className="flex-1 bg-black/70" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-6 border-b border-[#272730] bg-[#0E0E10]/95 sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir navegación"
              className="lg:hidden p-1.5 text-[#F4F3EF]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-[#9A98A3] truncate">
              <span>{ROLE_LABELS[user.role]}</span>
              <span className="mx-2">/</span>
              <span className="text-[#F4F3EF] font-medium">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0 text-xs">
            <button
              type="button"
              onClick={onBackToSite}
              className="hidden sm:inline-flex items-center gap-1.5 text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Página pública</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-6 py-8 max-w-[1280px] w-full mx-auto">
          {loadError && (
            <div className="mb-6 p-3.5 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
              {loadError}
            </div>
          )}

          {!studio ? (
            <div className="py-16 text-center text-sm text-[#9A98A3]">
              Cargando panel de control…
            </div>
          ) : (
            <>
              {tab === 'dashboard' && (
                <AdminDashboard
                  stats={stats}
                  studio={studio}
                  loading={loading}
                  isSuperAdmin={isSuperAdmin}
                  onNavigate={(next) => setTab(next as AdminTab)}
                  onOpenNewAppointment={() => {
                    setTab('calendar');
                    setOpenCreateSignal((n) => n + 1);
                  }}
                />
              )}

              {tab === 'agenda' && (
                <AdminAppointmentsBoard
                  studio={studio}
                  barbers={barbers}
                  chairs={chairs}
                  onOpenNewAppointment={() => {
                    setTab('calendar');
                    setOpenCreateSignal((n) => n + 1);
                  }}
                  onChanged={refreshAll}
                />
              )}

              {tab === 'calendar' && (
                <AdminCalendar
                  studio={studio}
                  services={services}
                  barbers={barbers}
                  chairs={chairs}
                  clients={clients}
                  openCreateSignal={openCreateSignal}
                  onChanged={() => {
                    refreshAll();
                  }}
                />
              )}

              {tab === 'services' && (
                <AdminServices
                  studio={studio}
                  services={services}
                  categories={categories}
                  barbers={barbers}
                  onRefresh={refreshAll}
                />
              )}

              {(tab === 'team' || tab === 'schedules') && (
                <AdminTeam
                  studio={studio}
                  barbers={barbers}
                  chairs={chairs}
                  holidays={holidays}
                  initialSubTab={tab === 'schedules' ? 'schedule' : 'barbers'}
                  onRefresh={refreshAll}
                />
              )}

              {tab === 'clients' && (
                <AdminClients studio={studio} clients={clients} />
              )}

              {tab === 'receipts' && isSuperAdmin && <AdminReceipts studio={studio} />}

              {tab === 'tv' && <AdminTvSettings isSuperAdmin={isSuperAdmin} />}

              {tab === 'mail' && isSuperAdmin && <AdminMailSettings />}

              {tab === 'security' && (
                <AdminMfaSettings
                  user={currentUser}
                  onUserUpdated={(updated) => setCurrentUser(updated)}
                />
              )}

              {tab === 'studio' && (
                <AdminStudioSettings studio={studio} onSaved={refreshAll} />
              )}

              {tab === 'users' && isSuperAdmin && (
                <AdminUsers barbers={barbers} currentUserId={user.id} />
              )}

              {tab === 'audit' && isSuperAdmin && (
                <AdminAuditAndBackups mode="audit" onRestored={refreshAll} />
              )}

              {tab === 'backups' && isSuperAdmin && (
                <AdminAuditAndBackups mode="backups" onRestored={refreshAll} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
