import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Save,
  Tv,
} from 'lucide-react';
import type { TvPrivacyMode, TvSettings } from '../../types.ts';
import { apiFetch } from '../../lib/api.ts';

interface AdminTvSettingsProps {
  isSuperAdmin: boolean;
}

export function AdminTvSettings({ isSuperAdmin }: AdminTvSettingsProps) {
  const [settings, setSettings] = useState<TvSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadSettings = useCallback(async () => {
    setFeedback(null);
    try {
      const res = await apiFetch<{ settings: TvSettings }>('/api/admin/tv-settings');
      setSettings(res.settings);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo cargar la configuración de TV.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const tvUrl = useMemo(() => {
    if (!settings?.token) return '';
    return `${window.location.origin}/tv?k=${settings.token}`;
  }, [settings?.token]);

  useEffect(() => {
    if (!tvUrl) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(tvUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((res) => {
        if (active) setQrDataUrl(res);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [tvUrl]);

  async function handleCopy() {
    if (!tvUrl) return;
    try {
      await navigator.clipboard.writeText(tvUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ type: 'err', text: 'No se pudo copiar automáticamente; selecciona el enlace.' });
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!settings || !isSuperAdmin) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ settings: TvSettings }>('/api/admin/tv-settings', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: settings.enabled,
          privacyMode: settings.privacyMode,
          showFreeSlots: settings.showFreeSlots,
          showUpcomingTomorrow: settings.showUpcomingTomorrow,
          refreshSeconds: settings.refreshSeconds,
        }),
      });
      setSettings(res.settings);
      setFeedback({ type: 'ok', text: 'Configuración de pantalla TV guardada.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo guardar la configuración.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerate() {
    if (!isSuperAdmin) return;
    setRegenerating(true);
    setConfirmRegen(false);
    setFeedback(null);
    try {
      const res = await apiFetch<{ settings: TvSettings }>('/api/admin/tv-settings/regenerate', {
        method: 'POST',
      });
      setSettings(res.settings);
      setFeedback({
        type: 'ok',
        text: 'Enlace regenerado. Actualiza la URL en la TV del local.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo regenerar el enlace.',
      });
    } finally {
      setRegenerating(false);
    }
  }

  if (loading || !settings) {
    return (
      <div className="p-10 text-center text-sm text-[#9A98A3]">
        Cargando configuración de pantalla TV…
      </div>
    );
  }

  const kioskCmd = `chromium-browser --kiosk --noerrdialogs --disable-infobars "${tvUrl}"`;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#F4F3EF]">Pantalla TV</h2>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Muestra en directo las citas de hoy, el corte actual y los huecos libres en una TV colgada en el local.
          </p>
        </div>
        {tvUrl && (
          <a
            href={tvUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] shrink-0"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Abrir pantalla TV</span>
          </a>
        )}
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

      {/* Secret TV Link Card */}
      <div className="bg-[#151519] border border-[#272730] p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-9 space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-[#F4F3EF]">
            <Tv className="w-4 h-4 text-[#C8A97E]" />
            <span>Enlace privado para la TV</span>
          </div>
          <p className="text-xs text-[#9A98A3] leading-relaxed">
            Abre este enlace en el navegador del PC o Raspberry Pi conectado a la TV. No caduca ni pide contraseña, y nunca expone teléfonos, correos ni notas internas.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={tvUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs font-mono text-[#F4F3EF]"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-[#F4F3EF] border border-[#2F2F3A] hover:border-[#C8A97E] cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>

          {isSuperAdmin && (
            <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
              {!confirmRegen ? (
                <button
                  type="button"
                  onClick={() => setConfirmRegen(true)}
                  disabled={regenerating}
                  className="inline-flex items-center gap-1.5 text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                  <span>Regenerar enlace (invalidar el anterior)</span>
                </button>
              ) : (
                <>
                  <span className="text-[#FCD34D]">¿Invalidar el enlace actual?</span>
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    className="px-3 py-1 bg-[#DC2626] text-white font-medium cursor-pointer"
                  >
                    Sí, regenerar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRegen(false)}
                    className="px-3 py-1 border border-[#2F2F3A] text-[#D7D5DF] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="md:col-span-3 flex flex-col items-center gap-2">
          {qrDataUrl && (
            <div className="bg-white p-2 border border-[#2F2F3A]">
              <img
                src={qrDataUrl}
                alt="QR para abrir la pantalla TV"
                className="w-28 h-28 block [image-rendering:pixelated]"
              />
            </div>
          )}
          <span className="text-[11px] text-[#9A98A3] text-center">Escanea para abrirlo</span>
        </div>
      </div>

      {/* Options Form */}
      <form
        onSubmit={handleSave}
        className="bg-[#151519] border border-[#272730] p-6 space-y-5"
      >
        <div className="text-sm font-medium text-[#F4F3EF]">Preferencias de visualización</div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">
              Nombre del cliente en pantalla
            </label>
            <select
              disabled={!isSuperAdmin}
              value={settings.privacyMode}
              onChange={(e) =>
                setSettings({ ...settings, privacyMode: e.target.value as TvPrivacyMode })
              }
              className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] disabled:opacity-60"
            >
              <option value="initials">Nombre + inicial (ej. Carlos M.) — recomendado</option>
              <option value="first_name">Solo nombre (ej. Carlos)</option>
              <option value="full_name">Nombre completo</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">
              Actualización automática
            </label>
            <select
              disabled={!isSuperAdmin}
              value={settings.refreshSeconds}
              onChange={(e) =>
                setSettings({ ...settings, refreshSeconds: Number(e.target.value) })
              }
              className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] disabled:opacity-60"
            >
              <option value={10}>Cada 10 segundos</option>
              <option value={15}>Cada 15 segundos</option>
              <option value={20}>Cada 20 segundos</option>
              <option value={30}>Cada 30 segundos</option>
              <option value={60}>Cada 60 segundos</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap gap-5 text-xs text-[#F4F3EF]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={settings.enabled}
              onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
              className="accent-[#C8A97E]"
            />
            <span>Pantalla TV activa</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={settings.showFreeSlots}
              onChange={(e) => setSettings({ ...settings, showFreeSlots: e.target.checked })}
              className="accent-[#C8A97E]"
            />
            <span>Resaltar huecos libres entre citas</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={settings.showUpcomingTomorrow}
              onChange={(e) =>
                setSettings({ ...settings, showUpcomingTomorrow: e.target.checked })
              }
              className="accent-[#C8A97E]"
            />
            <span>Mostrar primeras citas de mañana cuando el estudio cierre</span>
          </label>
        </div>

        {isSuperAdmin && (
          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Guardar preferencias</span>
            </button>
          </div>
        )}
      </form>

      {/* Setup Guide */}
      <div className="bg-[#151519] border border-[#272730] p-6 space-y-3 text-xs text-[#A9A7B2] leading-relaxed">
        <div className="text-sm font-medium text-[#F4F3EF]">
          Cómo dejarla fija en la TV (PC o Raspberry Pi)
        </div>
        <ol className="list-decimal list-inside space-y-1.5">
          <li>
            Conecta el PC, mini PC o Raspberry Pi por HDMI a la TV y abre el enlace anterior en Chrome o Chromium.
          </li>
          <li>
            Pulsa <strong className="text-[#F4F3EF]">F11</strong> (o el botón de pantalla completa en la esquina inferior derecha) y desactiva la suspensión de pantalla del sistema.
          </li>
          <li>
            En <strong className="text-[#F4F3EF]">Raspberry Pi</strong>, puedes lanzarla al arrancar en modo kiosco con:
          </li>
        </ol>
        <div className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 font-mono text-[11px] text-[#D7D5DF] overflow-x-auto whitespace-nowrap">
          {kioskCmd}
        </div>
      </div>
    </div>
  );
}
