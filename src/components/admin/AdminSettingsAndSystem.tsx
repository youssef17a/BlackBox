import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  ImagePlus,
  KeyRound,
  Loader2,
  Mail,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminRole,
  AdminUser,
  AuditLogEntry,
  BackupInfo,
  Barber,
  StudioSettings,
} from '../../types.ts';
import { apiFetch, downloadAuthenticatedFile, uploadImageFile } from '../../lib/api.ts';
import { formatFileSize, ROLE_LABELS } from '../../lib/format.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';
import { TranslationsEditor } from './TranslationsEditor.tsx';

export function AdminStudioSettings({
  studio,
  onSaved,
}: {
  studio: StudioSettings;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState<StudioSettings>(studio);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setForm(studio);
  }, [studio]);

  async function handleUpload(kind: 'logo' | 'hero', file: File) {
    if (kind === 'logo') setUploadingLogo(true);
    else setUploadingHero(true);
    setFeedback(null);
    try {
      const res = await uploadImageFile(file, kind);
      setForm((prev) => ({
        ...prev,
        [kind === 'logo' ? 'logoUrl' : 'heroImageUrl']: res.url,
      }));
      setFeedback({ type: 'ok', text: 'Imagen optimizada y guardada localmente en el servidor. Pulsa Guardar para publicar.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error subiendo imagen.' });
    } finally {
      if (kind === 'logo') setUploadingLogo(false);
      else setUploadingHero(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch('/api/admin/studio', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      await onSaved();
      setFeedback({ type: 'ok', text: 'Datos generales de BlackBox Studio actualizados.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error guardando configuración.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
          Datos generales e identidad
        </h1>
        <p className="mt-1 text-sm text-[#9A98A3]">
          Personaliza nombre, logotipo, fotografía principal, contacto, divisa y reglas de reserva.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3 border text-xs ${
            feedback.type === 'ok'
              ? 'border-[#16A34A]/45 bg-[#16A34A]/10 text-[#7DD3A2]'
              : 'border-[#DC2626]/45 bg-[#DC2626]/10 text-[#F09A9A]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-[#151519] border border-[#272730] p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-[#272730]">
          <div className="space-y-2">
            <div className="text-xs text-[#9A98A3]">Logotipo del estudio</div>
            <div className="flex items-center gap-3">
              <div className="h-12 w-32 bg-[#0E0E10] border border-[#272730] flex items-center justify-center overflow-hidden px-2">
                {form.logoUrl ? (
                  <img src={form.logoUrl} alt="Logo" className="max-h-full max-w-full object-contain" />
                ) : (
                  <BrandLogo name={form.name} size="xs" />
                )}
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#2F2F3A] hover:border-[#C8A97E]/60 cursor-pointer">
                {uploadingLogo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                <span>Subir logo</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload('logo', e.target.files[0])} />
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-[#9A98A3]">Imagen principal (portada)</div>
            <div className="flex items-center gap-3">
              <div className="h-12 w-24 bg-[#0E0E10] border border-[#272730] overflow-hidden">
                <img src={form.heroImageUrl} alt="Portada" className="w-full h-full object-cover" />
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#2F2F3A] hover:border-[#C8A97E]/60 cursor-pointer">
                {uploadingHero ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                <span>Cambiar portada</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload('hero', e.target.files[0])} />
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">Nombre del estudio</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
          </div>
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">Lema principal</label>
            <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#9A98A3] mb-1">Descripción pública</label>
          <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">Dirección</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
          </div>
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">Ciudad</label>
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
          </div>
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">Teléfono</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono" />
          </div>
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">Correo de contacto</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
          </div>
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">Intervalo entre turnos (min)</label>
            <input type="number" min={5} max={120} value={form.slotIntervalMinutes} onChange={(e) => setForm({ ...form, slotIntervalMinutes: Number(e.target.value) })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono tabular-nums" />
          </div>
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">Antelación mínima (min)</label>
            <input type="number" min={0} value={form.minAdvanceMinutes} onChange={(e) => setForm({ ...form, minAdvanceMinutes: Number(e.target.value) })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono tabular-nums" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#272730]">
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">
              WhatsApp (número con prefijo o enlace)
            </label>
            <input
              type="text"
              placeholder="+34 612 345 678 o https://wa.me/34612345678"
              value={form.whatsapp || ''}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono"
            />
            <p className="mt-1 text-[11px] text-[#7D7B88]">
              Si lo dejas vacío, el botón de WhatsApp usará el teléfono principal.
            </p>
          </div>
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">
              Instagram (@usuario o enlace)
            </label>
            <input
              type="text"
              placeholder="@boxstudio o https://instagram.com/boxstudio"
              value={form.instagram || ''}
              onChange={(e) => setForm({ ...form, instagram: e.target.value })}
              className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
            <p className="mt-1 text-[11px] text-[#7D7B88]">
              Se abrirá directamente al pulsar el botón o el enlace de Instagram.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#9A98A3] mb-1">Enlace de Google Maps</label>
          <input
            type="url"
            placeholder="https://maps.app.goo.gl/..."
            value={form.mapsUrl || ''}
            onChange={(e) => setForm({ ...form, mapsUrl: e.target.value })}
            className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
          />
        </div>

        <div>
          <label className="block text-xs text-[#9A98A3] mb-1">Política de cancelación</label>
          <textarea rows={2} value={form.cancellationPolicy} onChange={(e) => setForm({ ...form, cancellationPolicy: e.target.value })} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
        </div>

        <TranslationsEditor
          title="Traducciones del estudio (CA, EN, FR, IT, DE, AR)"
          value={form.translations}
          onChange={(translations) => setForm((prev) => ({ ...prev, translations }))}
          fields={[
            { key: 'tagline', label: 'Lema principal' },
            { key: 'description', label: 'Descripción pública', multiline: true, rows: 2 },
            { key: 'cancellationPolicy', label: 'Política de cancelación', multiline: true, rows: 2 },
          ]}
        />

        <div className="pt-2 flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Guardar configuración general</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminUsers({ barbers, currentUserId }: { barbers: Barber[]; currentUserId: string }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('manager');
  const [barberId, setBarberId] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Reset password modal state
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [resetMode, setResetMode] = useState<'email' | 'direct'>('email');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(true);
  const [copiedPwd, setCopiedPwd] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [emailResetResult, setEmailResetResult] = useState<{
    sent: boolean;
    message: string;
    resetUrl: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  async function load() {
    const res = await apiFetch<{ users: AdminUser[] }>('/api/admin/users');
    setUsers(res.users);
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          password,
          role,
          active: true,
          barberId: barberId || null,
        }),
      });
      setName('');
      setEmail('');
      setPassword('');
      await load();
      setFeedback({ type: 'ok', text: 'Usuario creado correctamente.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error creando usuario.',
      });
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este usuario administrador?')) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/admin/users/${id}`, { method: 'DELETE' });
      await load();
      setFeedback({ type: 'ok', text: 'Usuario eliminado.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error eliminando usuario.',
      });
    }
  }

  function generateRandomPassword(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => chars[b % chars.length]).join('');
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/admin/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      });
      setFeedback({
        type: 'ok',
        text: `Contraseña restablecida para ${resetTarget.name} (${resetTarget.email}).`,
      });
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error restableciendo la contraseña.',
      });
    } finally {
      setResetting(false);
    }
  }

  async function handleSendResetEmail() {
    if (!resetTarget) return;
    setResetting(true);
    setEmailResetResult(null);
    setCopiedLink(false);
    try {
      const res = await apiFetch<{
        sent: boolean;
        skipped?: boolean;
        message: string;
        resetUrl: string;
      }>(`/api/admin/users/${resetTarget.id}/send-reset-email`, {
        method: 'POST',
      });
      setEmailResetResult({
        sent: res.sent,
        message: res.message,
        resetUrl: res.resetUrl,
      });
      if (res.sent) {
        setFeedback({
          type: 'ok',
          text: `Correo de restablecimiento enviado a ${resetTarget.email}.`,
        });
      }
    } catch (err) {
      setEmailResetResult({
        sent: false,
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo generar el enlace de restablecimiento.',
        resetUrl: '',
      });
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
          Usuarios y permisos
        </h1>
        <p className="mt-1 text-sm text-[#9A98A3]">
          Gestiona cuentas de Super Admin, encargados y barberos, y restablece contraseñas cuando lo necesites.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3 border text-xs ${
            feedback.type === 'ok'
              ? 'border-[#16A34A]/45 bg-[#16A34A]/10 text-[#7DD3A2]'
              : 'border-[#DC2626]/45 bg-[#DC2626]/10 text-[#F09A9A]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-5 bg-[#151519] border border-[#272730] p-5 space-y-3 h-fit">
          <h2 className="text-sm font-semibold text-[#F4F3EF] mb-2">Crear usuario</h2>
          <input required placeholder="Nombre completo" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
          <input required type="email" placeholder="Correo electrónico" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
          <input required type="password" minLength={6} placeholder="Contraseña (mín. 6)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
          <select value={role} onChange={(e) => setRole(e.target.value as AdminRole)} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]">
            <option value="super_admin">Super Admin</option>
            <option value="manager">Encargado</option>
            <option value="barber">Peluquero</option>
          </select>
          {role === 'barber' && (
            <select value={barberId} onChange={(e) => setBarberId(e.target.value)} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]">
              <option value="">Vincular peluquero (opcional)</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}
          <button type="submit" className="px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer">
            Crear usuario
          </button>
        </form>

        <div className="lg:col-span-7 bg-[#151519] border border-[#272730] divide-y divide-[#272730]">
          {users.map((u) => (
            <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[#F4F3EF]">
                  {u.name} <span className="text-xs text-[#C8A97E] ml-2">{ROLE_LABELS[u.role]}</span>
                </div>
                <div className="text-xs text-[#9A98A3] mt-0.5">{u.email}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(u);
                    setResetMode('email');
                    setEmailResetResult(null);
                    setCopiedLink(false);
                    setNewPassword(generateRandomPassword());
                    setShowNewPassword(true);
                    setCopiedPwd(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#2F2F3A] text-[#D0CED7] hover:text-[#F4F3EF] hover:border-[#C8A97E]/60 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#C8A97E]" />
                  <span>Restablecer contraseña</span>
                </button>
                {u.id !== currentUserId && (
                  <button
                    type="button"
                    onClick={() => handleDelete(u.id)}
                    title="Eliminar usuario"
                    className="p-1.5 text-[#9A98A3] hover:text-[#F09A9A] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[#151519] border border-[#2F2F3A] p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#F4F3EF]">
                  Restablecer contraseña
                </h3>
                <p className="text-xs text-[#9A98A3] mt-0.5">
                  {resetTarget.name} · {resetTarget.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 border border-[#272730] bg-[#0E0E10]">
              <button
                type="button"
                onClick={() => {
                  setResetMode('email');
                  setEmailResetResult(null);
                }}
                className={`py-2 px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  resetMode === 'email'
                    ? 'bg-[#C8A97E] text-[#0E0E10]'
                    : 'text-[#A9A7B2] hover:text-[#F4F3EF]'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Enviar enlace</span>
              </button>
              <button
                type="button"
                onClick={() => setResetMode('direct')}
                className={`py-2 px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  resetMode === 'direct'
                    ? 'bg-[#C8A97E] text-[#0E0E10]'
                    : 'text-[#A9A7B2] hover:text-[#F4F3EF]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Ponerla yo</span>
              </button>
            </div>

            {resetMode === 'email' ? (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-[#A9A7B2]">
                  Se enviará un correo a <strong className="text-[#F4F3EF]">{resetTarget.email}</strong> con un enlace seguro de un solo uso (válido 60 minutos) para que cree su propia contraseña nueva.
                </p>

                {emailResetResult && (
                  <div
                    className={`p-3 border text-xs space-y-2 ${
                      emailResetResult.sent
                        ? 'border-[#16A34A]/45 bg-[#16A34A]/10 text-[#7DD3A2]'
                        : 'border-[#D97706]/45 bg-[#D97706]/10 text-[#E6C57B]'
                    }`}
                  >
                    <p>{emailResetResult.message}</p>
                    {emailResetResult.resetUrl && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          readOnly
                          value={emailResetResult.resetUrl}
                          className="flex-1 min-w-0 bg-[#0E0E10] border border-[#2F2F3A] px-2 py-1.5 text-[11px] font-mono text-[#F4F3EF]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard
                              .writeText(emailResetResult.resetUrl)
                              .catch(() => undefined);
                            setCopiedLink(true);
                            setTimeout(() => setCopiedLink(false), 1800);
                          }}
                          className="p-1.5 bg-[#0E0E10] border border-[#2F2F3A] text-[#C8A97E] hover:border-[#C8A97E] cursor-pointer shrink-0"
                          title="Copiar enlace"
                        >
                          {copiedLink ? <Check className="w-3.5 h-3.5 text-[#7DD3A2]" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-2 border-t border-[#272730]">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="px-4 py-2 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                  >
                    Cerrar
                  </button>
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={handleSendResetEmail}
                    className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
                  >
                    {resetting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                    <span>{emailResetResult ? 'Reenviar enlace' : 'Enviar correo'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5">
                    Nueva contraseña (mínimo 6 caracteres)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      required
                      minLength={6}
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="flex-1 bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="p-2 bg-[#0E0E10] border border-[#2F2F3A] text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                      title="Mostrar u ocultar"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(newPassword).catch(() => undefined);
                        setCopiedPwd(true);
                        setTimeout(() => setCopiedPwd(false), 1800);
                      }}
                      className="p-2 bg-[#0E0E10] border border-[#2F2F3A] text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                      title="Copiar contraseña"
                    >
                      {copiedPwd ? <Check className="w-4 h-4 text-[#7DD3A2]" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewPassword(generateRandomPassword())}
                    className="mt-2 text-xs text-[#C8A97E] hover:underline cursor-pointer"
                  >
                    Generar otra contraseña segura
                  </button>
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t border-[#272730]">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="px-4 py-2 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={resetting}
                    className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
                  >
                    {resetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Guardar nueva contraseña</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminAuditAndBackups({
  mode,
  onRestored,
}: {
  mode: 'audit' | 'backups';
  onRestored: () => Promise<void>;
}) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadLogs() {
    const res = await apiFetch<{ logs: AuditLogEntry[] }>('/api/admin/audit');
    setLogs(res.logs);
  }

  async function loadBackups() {
    const res = await apiFetch<{ backups: BackupInfo[] }>('/api/admin/backups');
    setBackups(res.backups);
  }

  useEffect(() => {
    if (mode === 'audit') loadLogs().catch(() => undefined);
    else loadBackups().catch(() => undefined);
  }, [mode]);

  async function handleCreateBackup() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ backups: BackupInfo[] }>('/api/admin/backups', { method: 'POST' });
      setBackups(res.backups);
      setFeedback({ type: 'ok', text: 'Copia de seguridad local creada en el servidor Ubuntu.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error creando copia.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreBackup(filename: string) {
    if (!confirm(`¿Restaurar la copia "${filename}"? Se reemplazará el estado actual.`)) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/backups/${encodeURIComponent(filename)}/restore`, { method: 'POST' });
      await onRestored();
      setFeedback({ type: 'ok', text: `Copia "${filename}" restaurada correctamente.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error restaurando copia.' });
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'audit') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Registro de actividad
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Trazabilidad completa de cada alta, edición, cancelación y cambio de configuración.
          </p>
        </div>
        <div className="bg-[#151519] border border-[#272730] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#272730] text-[#9A98A3]">
              <tr>
                <th className="px-4 py-3 font-medium">Fecha y hora</th>
                <th className="px-3 py-3 font-medium">Usuario</th>
                <th className="px-3 py-3 font-medium">Acción</th>
                <th className="px-4 py-3 font-medium">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#272730]">
              {logs.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 font-mono tabular-nums text-[#9A98A3] whitespace-nowrap">
                    {new Date(entry.timestamp).toLocaleString('es-ES')}
                  </td>
                  <td className="px-3 py-3 text-[#F4F3EF] whitespace-nowrap">
                    {entry.actorName}
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#C8A97E] whitespace-nowrap">
                    {entry.action}
                  </td>
                  <td className="px-4 py-3 text-[#A9A7B2]">{entry.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Copias de seguridad locales
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Todas las instantáneas se guardan en el disco local del servidor Ubuntu (<code className="font-mono text-[#C8A97E]">./data/backups</code>).
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleCreateBackup}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer shrink-0"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <HardDrive className="w-3.5 h-3.5" />}
          <span>Generar copia ahora</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 border text-xs ${
            feedback.type === 'ok'
              ? 'border-[#16A34A]/45 bg-[#16A34A]/10 text-[#7DD3A2]'
              : 'border-[#DC2626]/45 bg-[#DC2626]/10 text-[#F09A9A]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="bg-[#151519] border border-[#272730] divide-y divide-[#272730]">
        {backups.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#9A98A3]">
            Todavía no se ha creado ninguna copia de seguridad.
          </div>
        ) : (
          backups.map((b) => (
            <div key={b.filename} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="font-mono text-xs text-[#F4F3EF]">{b.filename}</div>
                <div className="text-xs text-[#9A98A3] mt-1 font-mono tabular-nums">
                  {new Date(b.createdAt).toLocaleString('es-ES')} · {formatFileSize(b.sizeBytes)} ·{' '}
                  {b.appointmentsCount} citas · {b.clientsCount} clientes · {b.servicesCount} servicios
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    downloadAuthenticatedFile(`/api/admin/backups/${encodeURIComponent(b.filename)}/download`, b.filename)
                  }
                  className="inline-flex items-center gap-1.5 text-[#C8A97E] hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRestoreBackup(b.filename)}
                  className="inline-flex items-center gap-1.5 text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restaurar</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
