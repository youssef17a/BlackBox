import { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Clock, MapPin, Menu, Phone, X } from 'lucide-react';
import type { PublicCatalogResponse, Service } from '../../types.ts';
import {
  DAY_NAMES_ES,
  DAY_ORDER,
  formatCurrency,
  formatDuration,
  getPrimaryServiceImage,
} from '../../lib/format.ts';
import { ImageWithFallback } from '../ui/ImageWithFallback.tsx';

interface PublicViewProps {
  catalog: PublicCatalogResponse;
  onBookService: (service: Service | null) => void;
  onOpenAdmin: () => void;
}

export function PublicView({ catalog, onBookService, onOpenAdmin }: PublicViewProps) {
  const { studio, categories, services, barbers, chairs } = catalog;
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const filteredServices = useMemo(() => {
    if (selectedCategory === 'all') return services;
    return services.filter((s) => s.categoryId === selectedCategory);
  }, [services, selectedCategory]);

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const chairNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of chairs) map.set(c.id, c.name);
    return map;
  }, [chairs]);

  return (
    <div className="min-h-screen bg-[#0E0E10] text-[#F4F3EF] flex flex-col">
      {/* Top Bar Contract: exactly 3 zones (wordmark | 4 single-line links | 1 primary CTA) */}
      <header className="sticky top-0 z-40 border-b border-[#272730] bg-[#0E0E10]/95 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#inicio"
            className="flex items-center gap-2.5 text-[#F4F3EF] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
          >
            {studio.logoUrl ? (
              <img
                src={studio.logoUrl}
                alt={studio.name}
                referrerPolicy="no-referrer"
                className="h-7 w-auto object-contain"
              />
            ) : (
              <span className="font-display text-2xl font-semibold tracking-tight">
                {studio.name}
              </span>
            )}
          </a>

          {/* Zone 2: 4 clean single-line text links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A9A7B2]">
            <a
              href="#servicios"
              className="hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0"
            >
              Servicios
            </a>
            <a
              href="#equipo"
              className="hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0"
            >
              Barberos
            </a>
            <a
              href="#estudio"
              className="hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0"
            >
              Estudio
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onBookService(null)}
              className="px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
            >
              Reservar cita
            </button>
            <button
              type="button"
              aria-label="Abrir menú"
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
              href="#servicios"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#F4F3EF]"
            >
              Servicios
            </a>
            <a
              href="#equipo"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#F4F3EF]"
            >
              Barberos
            </a>
            <a
              href="#estudio"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#F4F3EF]"
            >
              Estudio
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="py-1.5 text-left text-[#C8A97E] cursor-pointer"
            >
              Panel Super Admin
            </button>
          </nav>
        )}
      </header>

      <main id="inicio" className="flex-1">
        {/* Hero Split Section */}
        <section className="relative border-b border-[#272730]">
          <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 px-6 lg:px-10 py-14 lg:py-20 flex flex-col justify-center gap-6">
              <p className="text-xs font-medium tracking-wider text-[#C8A97E]">
                {studio.city} · Solo con cita previa
              </p>
              <h1
                className="font-display font-semibold text-[#F4F3EF] leading-[1.05]"
                style={{ fontSize: 'clamp(2.5rem, 4.2vw, 4rem)', textWrap: 'balance' }}
              >
                {studio.tagline || 'Precisión arquitectónica en cada corte'}
              </h1>
              <p className="text-[15px] leading-[1.68] text-[#A9A7B2] max-w-[46ch]">
                {studio.description}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onBookService(null)}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Reservar ahora</span>
                </button>
                <a
                  href="#servicios"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#F4F3EF] border border-[#2F2F3A] hover:border-[#C8A97E]/60 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Explorar catálogo</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 relative min-h-[300px] lg:min-h-[500px] overflow-hidden bg-[#151519]">
              <ImageWithFallback
                src={studio.heroImageUrl}
                alt={`Interior de ${studio.name}`}
                className="w-full h-full object-cover"
                fallbackTitle={studio.name}
              />
              <div
                className="absolute inset-0 bg-gradient-to-r from-[#0E0E10]/65 via-transparent to-transparent hidden lg:block pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Full-width Studio Summary Strip */}
          <div className="border-t border-[#272730] bg-[#121216]">
            <div className="max-w-[1280px] mx-auto px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
              <div>
                <div className="text-xs text-[#9A98A3]">Servicios disponibles</div>
                <div className="mt-1 font-mono text-lg font-medium text-[#F4F3EF] tabular-nums">
                  {services.length}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#9A98A3]">Barberos especializados</div>
                <div className="mt-1 font-mono text-lg font-medium text-[#F4F3EF] tabular-nums">
                  {barbers.length}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#9A98A3]">Estaciones / sillas</div>
                <div className="mt-1 font-mono text-lg font-medium text-[#F4F3EF] tabular-nums">
                  {chairs.length}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#9A98A3]">Reserva sin registro</div>
                <div className="mt-1 text-base font-medium text-[#C8A97E]">
                  Confirmación inmediata
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Public Service Catalog */}
        <section id="servicios" className="max-w-[1280px] mx-auto px-6 py-16 lg:py-22">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#272730]">
            <div>
              <p className="text-xs text-[#C8A97E] mb-2">Catálogo completo</p>
              <h2 className="font-display text-3xl lg:text-4xl font-semibold text-[#F4F3EF]">
                Cortes y servicios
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
                Todos ({services.length})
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
                    {cat.name} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {filteredServices.length === 0 ? (
            <div className="py-16 text-center text-[#9A98A3]">
              No hay servicios activos en esta categoría actualmente.
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredServices.map((service) => {
                const imageUrl = getPrimaryServiceImage(service);
                const categoryName = categoryNameById.get(service.categoryId) || 'Servicio';
                return (
                  <article
                    key={service.id}
                    className="group flex flex-col bg-[#151519] border border-[#272730] hover:border-[#3D3D4A] transition-colors"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#1C1C22] border-b border-[#272730]">
                      <ImageWithFallback
                        src={imageUrl}
                        alt={service.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        fallbackTitle={service.name}
                        fallbackSubtitle={categoryName}
                      />
                    </div>

                    <div className="p-6 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#9A98A3]">
                        <span>{categoryName}</span>
                        <span className="font-mono tabular-nums">
                          {formatDuration(service.durationMinutes)}
                        </span>
                      </div>

                      <h3 className="mt-2 font-display text-2xl font-semibold text-[#F4F3EF] leading-snug">
                        {service.name}
                      </h3>

                      <p className="mt-2.5 text-sm leading-relaxed text-[#A9A7B2] line-clamp-3 flex-1">
                        {service.description}
                      </p>

                      <div className="mt-6 pt-4 border-t border-[#272730] flex items-center justify-between gap-4">
                        <span className="font-mono text-lg font-medium text-[#F4F3EF] tabular-nums">
                          {formatCurrency(service.priceCents, studio.currencySymbol)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onBookService(service)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Reservar</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Barbers & Team Section */}
        <section id="equipo" className="border-t border-[#272730] bg-[#121216]">
          <div className="max-w-[1280px] mx-auto px-6 py-16 lg:py-22">
            <div className="max-w-xl mb-10">
              <p className="text-xs text-[#C8A97E] mb-2">Nuestro equipo</p>
              <h2 className="font-display text-3xl lg:text-4xl font-semibold text-[#F4F3EF]">
                Barberos y estaciones
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#A9A7B2]">
                Elige tu profesional preferido o utiliza la disponibilidad automática para acceder al primer hueco libre en estudio.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {barbers.map((barber) => (
                <div
                  key={barber.id}
                  className="bg-[#151519] border border-[#272730] p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="w-12 h-12 bg-[#1C1C22] border border-[#2F2F3A] flex items-center justify-center font-display text-xl font-semibold text-[#C8A97E] overflow-hidden">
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
                    <h3 className="mt-4 text-base font-semibold text-[#F4F3EF]">
                      {barber.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#C8A97E]">{barber.specialty}</p>
                    <p className="mt-3 text-xs leading-relaxed text-[#9A98A3]">
                      {barber.bio}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#272730] text-xs text-[#9A98A3]">
                    {barber.chairId ? chairNameById.get(barber.chairId) || 'Estación asignada' : 'Asignación rotativa'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Studio Hours & Location */}
        <section id="estudio" className="border-t border-[#272730] max-w-[1280px] mx-auto px-6 py-16 lg:py-22">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5">
              <p className="text-xs text-[#C8A97E] mb-2">Ubicación y contacto</p>
              <h2 className="font-display text-3xl font-semibold text-[#F4F3EF]">
                Visita {studio.name}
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
                  <span className="font-mono tabular-nums">{studio.phone}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-[#C8A97E] shrink-0" />
                  <span>{studio.email}</span>
                </div>
              </div>
              {studio.cancellationPolicy && (
                <p className="mt-6 pt-6 border-t border-[#272730] text-xs leading-relaxed text-[#9A98A3]">
                  {studio.cancellationPolicy}
                </p>
              )}
            </div>

            <div className="lg:col-span-7">
              <p className="text-xs text-[#C8A97E] mb-4">Horario general</p>
              <div className="border-t border-[#272730]">
                {DAY_ORDER.map((dow) => {
                  const day = studio.schedule.find((d) => d.dayOfWeek === dow);
                  return (
                    <div
                      key={dow}
                      className="flex items-center justify-between py-3.5 border-b border-[#272730] text-sm"
                    >
                      <span className="text-[#F4F3EF]">{DAY_NAMES_ES[dow]}</span>
                      <span className="font-mono text-xs text-[#A9A7B2] tabular-nums">
                        {day && day.enabled
                          ? `${day.openTime} – ${day.closeTime}${
                              day.breakStart && day.breakEnd
                                ? ` · Descanso ${day.breakStart}–${day.breakEnd}`
                                : ''
                            }`
                          : 'Cerrado'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#272730] bg-[#0B0B0D]">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9A98A3]">
          <span>
            © {new Date().getFullYear()} {studio.name} · {studio.city}
          </span>
          <div className="flex items-center gap-6">
            <span>{studio.instagram}</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="hover:text-[#F4F3EF] transition-colors cursor-pointer"
            >
              Acceso administración
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
