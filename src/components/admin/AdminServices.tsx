import { useState } from 'react';
import {
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Barber,
  Category,
  CategoryTranslation,
  Service,
  ServiceImage,
  ServiceTranslation,
  StudioSettings,
  TranslationLocale,
} from '../../types.ts';
import { apiFetch, uploadImageFile } from '../../lib/api.ts';
import {
  formatCurrency,
  formatDuration,
  formatFileSize,
  getPrimaryServiceImage,
} from '../../lib/format.ts';
import { ImageWithFallback } from '../ui/ImageWithFallback.tsx';
import { TranslationsEditor } from './TranslationsEditor.tsx';

interface AdminServicesProps {
  studio: StudioSettings;
  services: Service[];
  categories: Category[];
  barbers: Barber[];
  onRefresh: () => Promise<void>;
}

export function AdminServices({
  studio,
  services,
  categories,
  barbers,
  onRefresh,
}: AdminServicesProps) {
  const [subTab, setSubTab] = useState<'services' | 'categories'>('services');
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [creatingService, setCreatingService] = useState(false);

  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState(categories.length + 1);
  const [catTranslations, setCatTranslations] = useState<
    Partial<Record<TranslationLocale, CategoryTranslation>>
  >({});
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [savingCat, setSavingCat] = useState(false);
  const [feedback, setFeedback] = useState('');

  async function toggleServiceActive(srv: Service) {
    setFeedback('');
    try {
      await apiFetch(`/api/admin/services/${srv.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...srv, active: !srv.active }),
      });
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Error actualizando servicio.');
    }
  }

  async function deleteService(srv: Service) {
    if (!confirm(`¿Eliminar definitivamente el servicio "${srv.name}" y sus fotografías locales?`)) {
      return;
    }
    try {
      await apiFetch(`/api/admin/services/${srv.id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Error eliminando servicio.');
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: catName,
          description: catDesc,
          sortOrder: Number(catOrder) || 0,
          active: true,
          translations: catTranslations,
        }),
      });
      setCatName('');
      setCatDesc('');
      setCatTranslations({});
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Error creando categoría.');
    } finally {
      setSavingCat(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    try {
      await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Error eliminando categoría.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Cortes, servicios y fotografías
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Las imágenes subidas se optimizan a WebP y se guardan localmente en tu servidor Ubuntu.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center p-1 bg-[#151519] border border-[#272730]">
            <button
              type="button"
              onClick={() => setSubTab('services')}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                subTab === 'services' ? 'bg-[#C8A97E] text-[#0E0E10]' : 'text-[#A9A7B2]'
              }`}
            >
              Servicios ({services.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('categories')}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                subTab === 'categories' ? 'bg-[#C8A97E] text-[#0E0E10]' : 'text-[#A9A7B2]'
              }`}
            >
              Categorías ({categories.length})
            </button>
          </div>

          {subTab === 'services' && (
            <button
              type="button"
              onClick={() => {
                setEditingService(null);
                setCreatingService(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo servicio</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
          {feedback}
        </div>
      )}

      {subTab === 'services' ? (
        <div className="bg-[#151519] border border-[#272730] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#272730] text-[#9A98A3]">
              <tr>
                <th className="px-4 py-3 font-medium">Orden</th>
                <th className="px-4 py-3 font-medium">Servicio</th>
                <th className="px-3 py-3 font-medium">Categoría</th>
                <th className="px-3 py-3 font-medium text-right">Precio</th>
                <th className="px-3 py-3 font-medium text-right">Duración</th>
                <th className="px-3 py-3 font-medium">Fotos</th>
                <th className="px-3 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#272730]">
              {services.map((srv) => {
                const cat = categories.find((c) => c.id === srv.categoryId);
                return (
                  <tr key={srv.id} className="hover:bg-[#1B1B21] transition-colors">
                    <td className="px-4 py-3 font-mono tabular-nums text-[#9A98A3]">
                      {srv.sortOrder}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-10 shrink-0 bg-[#0E0E10] border border-[#272730] overflow-hidden">
                          <ImageWithFallback
                            src={getPrimaryServiceImage(srv)}
                            alt={srv.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#F4F3EF] truncate">
                            {srv.name}
                          </div>
                          <div className="text-[11px] text-[#7D7B88] truncate max-w-[260px]">
                            {srv.description}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[#A9A7B2] whitespace-nowrap">
                      {cat?.name || 'Sin categoría'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#F4F3EF] whitespace-nowrap">
                      {formatCurrency(srv.priceCents, studio.currencySymbol)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#A9A7B2] whitespace-nowrap">
                      {formatDuration(srv.durationMinutes)}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-[#9A98A3]">
                      {srv.images.length}
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleServiceActive(srv)}
                        className={`text-xs font-medium cursor-pointer hover:underline ${
                          srv.active ? 'text-[#7DD3A2]' : 'text-[#F09A9A]'
                        }`}
                      >
                        {srv.active ? 'Activo' : 'Inactivo'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingService(srv);
                            setCreatingService(true);
                          }}
                          className="p-1.5 text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                          title="Editar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteService(srv)}
                          className="p-1.5 text-[#9A98A3] hover:text-[#F09A9A] cursor-pointer"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#151519] border border-[#272730] p-5">
            <h2 className="text-sm font-semibold text-[#F4F3EF] mb-4">Nueva categoría</h2>
            <form onSubmit={handleAddCategory} className="space-y-3">
              <input
                required
                placeholder="Nombre de categoría"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
              <textarea
                rows={2}
                placeholder="Descripción breve"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
              <input
                type="number"
                value={catOrder}
                onChange={(e) => setCatOrder(Number(e.target.value))}
                placeholder="Orden"
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono"
              />
              <TranslationsEditor
                title="Traducciones de la categoría (opcional)"
                value={catTranslations}
                onChange={setCatTranslations}
                fields={[
                  { key: 'name', label: 'Nombre' },
                  { key: 'description', label: 'Descripción', multiline: true, rows: 2 },
                ]}
              />
              <button
                type="submit"
                disabled={savingCat}
                className="px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
              >
                Añadir categoría
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-[#151519] border border-[#272730] divide-y divide-[#272730]">
            {categories.map((cat) => (
              <div key={cat.id} className="px-5 py-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#F4F3EF]">
                    {cat.sortOrder}. {cat.name}
                  </div>
                  <div className="text-xs text-[#9A98A3] mt-0.5">{cat.description}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingCategory(cat)}
                    className="p-1.5 text-[#9A98A3] hover:text-[#C8A97E] cursor-pointer"
                    title="Editar categoría y traducciones"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="p-1.5 text-[#9A98A3] hover:text-[#F09A9A] cursor-pointer"
                    title="Eliminar categoría"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {editingCategory && (
        <CategoryEditorModal
          category={editingCategory}
          onClose={() => setEditingCategory(null)}
          onSaved={async () => {
            setEditingCategory(null);
            await onRefresh();
          }}
        />
      )}

      {creatingService && (
        <ServiceEditorModal
          studio={studio}
          service={editingService}
          categories={categories}
          barbers={barbers}
          defaultOrder={services.length + 1}
          onClose={() => {
            setCreatingService(false);
            setEditingService(null);
          }}
          onSaved={async () => {
            setCreatingService(false);
            setEditingService(null);
            await onRefresh();
          }}
        />
      )}
    </div>
  );
}

function ServiceEditorModal({
  studio,
  service,
  categories,
  barbers,
  defaultOrder,
  onClose,
  onSaved,
}: {
  studio: StudioSettings;
  service: Service | null;
  categories: Category[];
  barbers: Barber[];
  defaultOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(service?.name || '');
  const [description, setDescription] = useState(service?.description || '');
  const [priceEur, setPriceEur] = useState(
    service ? (service.priceCents / 100).toFixed(2) : '22.00',
  );
  const [durationMinutes, setDurationMinutes] = useState(service?.durationMinutes || 35);
  const [categoryId, setCategoryId] = useState(service?.categoryId || categories[0]?.id || '');
  const [barberIds, setBarberIds] = useState<string[]>(
    service?.barberIds?.length ? service.barberIds : barbers.map((b) => b.id),
  );
  const [active, setActive] = useState(service?.active ?? true);
  const [sortOrder, setSortOrder] = useState(service?.sortOrder ?? defaultOrder);
  const [images, setImages] = useState<ServiceImage[]>(service?.images || []);
  const [translations, setTranslations] = useState<
    Partial<Record<TranslationLocale, ServiceTranslation>>
  >(service?.translations || {});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const uploaded: ServiceImage[] = [];
      for (const file of files) {
        const res = await uploadImageFile(file, 'service');
        uploaded.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: res.url,
          thumbnailUrl: res.thumbnailUrl,
          alt: name || file.name,
          isPrimary: images.length === 0 && uploaded.length === 0,
          sortOrder: images.length + uploaded.length + 1,
          sizeBytes: res.sizeBytes,
          uploadedAt: new Date().toISOString(),
        });
      }
      setImages((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al subir la fotografía.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function setPrimaryImage(id: string) {
    setImages((prev) => prev.map((img) => ({ ...img, isPrimary: img.id === id })));
  }

  function removeImage(id: string) {
    setImages((prev) => {
      const next = prev.filter((img) => img.id !== id);
      if (next.length > 0 && !next.some((i) => i.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
  }

  function toggleBarber(id: string) {
    setBarberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    const parsedPrice = Number(priceEur.replace(',', '.'));
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError('Introduce un precio válido.');
      setSaving(false);
      return;
    }

    try {
      const payload = {
        name,
        description,
        priceCents: Math.round(parsedPrice * 100),
        durationMinutes: Number(durationMinutes),
        categoryId,
        barberIds,
        active,
        sortOrder: Number(sortOrder) || 0,
        images,
        translations,
      };
      if (service) {
        await apiFetch(`/api/admin/services/${service.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/admin/services', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error guardando el servicio.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-[#151519] border border-[#2F2F3A] my-auto max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#272730] flex items-center justify-between shrink-0">
          <h3 className="font-display text-2xl font-semibold text-[#F4F3EF]">
            {service ? `Editar: ${service.name}` : 'Nuevo corte o servicio'}
          </h3>
          <button type="button" onClick={onClose} className="text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Nombre del servicio *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Skin Fade"
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Categoría</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">Descripción detallada</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
          </div>

          <TranslationsEditor
            title="Traducciones del servicio (CA, EN, FR, IT, DE, AR)"
            value={translations}
            onChange={setTranslations}
            fields={[
              { key: 'name', label: 'Nombre del servicio' },
              { key: 'description', label: 'Descripción', multiline: true, rows: 3 },
            ]}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Precio ({studio.currencySymbol})</label>
              <input
                required
                value={priceEur}
                onChange={(e) => setPriceEur(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Duración (min)</label>
              <input
                type="number"
                required
                min={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Orden</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono tabular-nums"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs text-[#F4F3EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-[#C8A97E]"
                />
                <span>Servicio activo</span>
              </label>
            </div>
          </div>

          {/* Barbers assigned */}
          <div>
            <div className="text-xs text-[#9A98A3] mb-2">Peluqueros que realizan este servicio</div>
            <div className="flex flex-wrap gap-2">
              {barbers.map((b) => {
                const checked = barberIds.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleBarber(b.id)}
                    className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                      checked
                        ? 'border-[#C8A97E] bg-[#C8A97E]/15 text-[#F4F3EF]'
                        : 'border-[#2F2F3A] bg-[#0E0E10] text-[#9A98A3]'
                    }`}
                  >
                    {b.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Local Ubuntu Image Uploader with preview, primary toggle, delete */}
          <div className="pt-3 border-t border-[#272730]">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <div className="text-xs font-medium text-[#F4F3EF]">Fotografías del servicio</div>
                <div className="text-[11px] text-[#9A98A3]">
                  Se optimizan automáticamente en WebP en tu servidor Ubuntu y puedes elegir la principal.
                </div>
              </div>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer shrink-0">
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                <span>Subir fotos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleFileSelect}
                />
              </label>
            </div>

            {images.length === 0 ? (
              <div className="p-6 border border-dashed border-[#2F2F3A] text-center text-xs text-[#7D7B88]">
                Aún no hay fotografías asignadas a este servicio.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className={`border bg-[#0E0E10] overflow-hidden flex flex-col ${
                      img.isPrimary ? 'border-[#C8A97E]' : 'border-[#272730]'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-[#151519] overflow-hidden">
                      <ImageWithFallback
                        src={img.thumbnailUrl || img.url}
                        alt={img.alt}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-2 flex items-center justify-between gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPrimaryImage(img.id)}
                        className={`inline-flex items-center gap-1 cursor-pointer ${
                          img.isPrimary ? 'text-[#C8A97E] font-medium' : 'text-[#9A98A3] hover:text-[#F4F3EF]'
                        }`}
                      >
                        <Star className="w-3 h-3" fill={img.isPrimary ? 'currentColor' : 'none'} />
                        <span>{img.isPrimary ? 'Principal' : 'Hacer principal'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(img.id)}
                        className="text-[#9A98A3] hover:text-[#F09A9A] cursor-pointer"
                        title="Eliminar imagen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {img.sizeBytes ? (
                      <div className="px-2 pb-1.5 font-mono text-[10px] text-[#7D7B88]">
                        {formatFileSize(img.sizeBytes)} · WebP
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#272730] flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Guardar servicio</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CategoryEditorModal({
  category,
  onClose,
  onSaved,
}: {
  category: Category;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(category.name);
  const [description, setDescription] = useState(category.description);
  const [sortOrder, setSortOrder] = useState(category.sortOrder);
  const [translations, setTranslations] = useState<
    Partial<Record<TranslationLocale, CategoryTranslation>>
  >(category.translations || {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiFetch(`/api/admin/categories/${category.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name,
          description,
          sortOrder: Number(sortOrder) || 0,
          active: category.active,
          translations,
        }),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error guardando la categoría.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#151519] border border-[#2F2F3A] my-auto">
        <div className="px-6 py-4 border-b border-[#272730] flex items-center justify-between">
          <h3 className="font-display text-2xl font-semibold text-[#F4F3EF]">
            Editar categoría
          </h3>
          <button type="button" onClick={onClose} className="text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
              {error}
            </div>
          )}
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre de categoría"
            className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción breve"
            className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
          />
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono"
          />
          <TranslationsEditor
            title="Traducciones de la categoría (CA, EN, FR, IT, DE, AR)"
            value={translations}
            onChange={setTranslations}
            fields={[
              { key: 'name', label: 'Nombre' },
              { key: 'description', label: 'Descripción', multiline: true, rows: 2 },
            ]}
          />
          <div className="pt-3 border-t border-[#272730] flex justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#A9A7B2] cursor-pointer">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Guardar categoría</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
