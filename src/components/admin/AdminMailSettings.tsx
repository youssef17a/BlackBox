import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Mail, PlugZap, Send, AlertCircle } from 'lucide-react';
import type { EmailTemplate, SmtpConfigPublic, SmtpSecurity } from '../../types.ts';
import { apiFetch } from '../../lib/api.ts';

export function AdminMailSettings() {
  const [subTab, setSubTab] = useState<'smtp' | 'templates'>('smtp');
  const [config, setConfig] = useState<SmtpConfigPublic | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [clearPassword, setClearPassword] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [activeTemplateKey, setActiveTemplateKey] = useState<EmailTemplate['key']>('client_confirmed');
  const [savingTemplate, setSavingTemplate] = useState(false);

  useEffect(() => {
    Promise.all([
      apiFetch<{ smtp: SmtpConfigPublic }>('/api/admin/smtp'),
      apiFetch<{ templates: EmailTemplate[] }>('/api/admin/email-templates'),
    ])
      .then(([smtpRes, tplRes]) => {
        setConfig(smtpRes.smtp);
        setTestEmail(smtpRes.smtp.adminNotifyEmail || smtpRes.smtp.fromEmail || '');
        setTemplates(tplRes.templates);
      })
      .catch((err) => {
        setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error cargando correo.' });
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveSmtp(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ smtp: SmtpConfigPublic }>('/api/admin/smtp', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: config.enabled,
          host: config.host,
          port: Number(config.port),
          security: config.security,
          requireAuth: config.requireAuth,
          username: config.username,
          password: passwordInput || undefined,
          clearPassword,
          fromEmail: config.fromEmail,
          fromName: config.fromName,
          replyTo: config.replyTo,
          adminNotifyEmail: config.adminNotifyEmail,
          errorNotifyEmail: config.errorNotifyEmail,
          notifyOnCreate: config.notifyOnCreate,
          notifyOnUpdate: config.notifyOnUpdate,
          notifyOnCancel: config.notifyOnCancel,
          notifyOnBarberChange: config.notifyOnBarberChange,
          notifyOnReschedule: config.notifyOnReschedule,
        }),
      });
      setConfig(res.smtp);
      setPasswordInput('');
      setClearPassword(false);
      setFeedback({ type: 'ok', text: 'Configuración SMTP guardada y cifrada correctamente en el servidor.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error guardando SMTP.' });
    } finally {
      setSaving(false);
    }
  }

  function buildOverride() {
    if (!config) return undefined;
    return {
      host: config.host,
      port: Number(config.port),
      security: config.security,
      requireAuth: config.requireAuth,
      username: config.username,
      password: passwordInput || undefined,
      fromEmail: config.fromEmail,
      fromName: config.fromName,
      replyTo: config.replyTo,
    };
  }

  async function handleVerifyConnection() {
    if (!config) return;
    setVerifying(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ sent: boolean; message: string }>('/api/admin/smtp/verify', {
        method: 'POST',
        body: JSON.stringify({ override: buildOverride() }),
      });
      setFeedback({ type: res.sent ? 'ok' : 'err', text: res.message });
      const refreshed = await apiFetch<{ smtp: SmtpConfigPublic }>('/api/admin/smtp');
      setConfig(refreshed.smtp);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo comprobar la conexión SMTP.',
      });
    } finally {
      setVerifying(false);
    }
  }

  async function handleTestSmtp() {
    if (!testEmail.trim()) {
      setFeedback({ type: 'err', text: 'Indica una dirección de correo para recibir la prueba.' });
      return;
    }
    setTesting(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ sent: boolean; message: string }>('/api/admin/smtp/test', {
        method: 'POST',
        body: JSON.stringify({ toEmail: testEmail.trim(), override: buildOverride() }),
      });
      setFeedback({ type: res.sent ? 'ok' : 'err', text: res.message });
      const refreshed = await apiFetch<{ smtp: SmtpConfigPublic }>('/api/admin/smtp');
      setConfig(refreshed.smtp);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error realizando prueba SMTP.' });
    } finally {
      setTesting(false);
    }
  }

  async function handleSaveTemplate(tpl: EmailTemplate) {
    setSavingTemplate(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ template: EmailTemplate }>(`/api/admin/email-templates/${tpl.key}`, {
        method: 'PUT',
        body: JSON.stringify({
          subject: tpl.subject,
          heading: tpl.heading,
          bodyIntro: tpl.bodyIntro,
          footerNote: tpl.footerNote,
          active: tpl.active,
        }),
      });
      setTemplates((prev) => prev.map((t) => (t.key === tpl.key ? res.template : t)));
      setFeedback({ type: 'ok', text: `Plantilla "${res.template.name}" guardada.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error guardando plantilla.' });
    } finally {
      setSavingTemplate(false);
    }
  }

  if (loading || !config) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#9A98A3]">
        <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
        <span>Cargando configuración de correo…</span>
      </div>
    );
  }

  const activeTemplate = templates.find((t) => t.key === activeTemplateKey) || templates[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Configuración de correo
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Control SMTP completo sin editar archivos del servidor. La contraseña se cifra en reposo y no vuelve a mostrarse.
          </p>
        </div>
        <div className="flex items-center p-1 bg-[#151519] border border-[#272730] shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('smtp')}
            className={`px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              subTab === 'smtp' ? 'bg-[#C8A97E] text-[#0E0E10]' : 'text-[#A9A7B2]'
            }`}
          >
            Servidor SMTP
          </button>
          <button
            type="button"
            onClick={() => setSubTab('templates')}
            className={`px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              subTab === 'templates' ? 'bg-[#C8A97E] text-[#0E0E10]' : 'text-[#A9A7B2]'
            }`}
          >
            Plantillas de correo
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 border flex items-start gap-2.5 text-xs ${
            feedback.type === 'ok'
              ? 'border-[#16A34A]/45 bg-[#16A34A]/10 text-[#7DD3A2]'
              : 'border-[#DC2626]/45 bg-[#DC2626]/10 text-[#F09A9A]'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {subTab === 'smtp' ? (
        <form onSubmit={handleSaveSmtp} className="space-y-6">
          <div className="bg-[#151519] border border-[#272730] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#272730]">
              <label className="flex items-center gap-2.5 text-sm font-medium text-[#F4F3EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                  className="accent-[#C8A97E] w-4 h-4"
                />
                <span>Activar notificaciones por correo electrónico</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-[#A9A7B2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.requireAuth}
                  onChange={(e) => setConfig({ ...config, requireAuth: e.target.checked })}
                  className="accent-[#C8A97E]"
                />
                <span>Autenticación SMTP</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6">
                <label className="block text-xs text-[#9A98A3] mb-1">Servidor SMTP (Host)</label>
                <input
                  value={config.host}
                  onChange={(e) => setConfig({ ...config, host: e.target.value })}
                  placeholder="smtp.tudominio.es"
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs text-[#9A98A3] mb-1">Puerto SMTP</label>
                <input
                  type="number"
                  value={config.port}
                  onChange={(e) => setConfig({ ...config, port: Number(e.target.value) })}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono tabular-nums"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs text-[#9A98A3] mb-1">Tipo de conexión</label>
                <select
                  value={config.security}
                  onChange={(e) => {
                    const sec = e.target.value as SmtpSecurity;
                    const defaultPort = sec === 'ssl' ? 465 : sec === 'none' ? 25 : 587;
                    setConfig({ ...config, security: sec, port: defaultPort });
                  }}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                >
                  <option value="ssl">SSL (puerto 465)</option>
                  <option value="starttls">STARTTLS (puerto 587)</option>
                  <option value="tls">TLS (puerto 587)</option>
                  <option value="none">Sin cifrado (25)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Usuario SMTP</label>
                <input
                  disabled={!config.requireAuth}
                  value={config.username}
                  onChange={(e) => setConfig({ ...config, username: e.target.value })}
                  placeholder="reservas@blackboxstudio.es"
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] disabled:opacity-40"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">
                  Contraseña SMTP{' '}
                  {config.hasPassword ? (
                    <span className="text-[#7DD3A2]">(guardada y cifrada)</span>
                  ) : (
                    <span className="text-[#7D7B88]">(no configurada)</span>
                  )}
                </label>
                <input
                  type="password"
                  disabled={!config.requireAuth}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={config.hasPassword ? 'Dejar vacío para conservar actual' : 'Introducir contraseña SMTP'}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] disabled:opacity-40"
                />
                {config.hasPassword && (
                  <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-[#9A98A3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clearPassword}
                      onChange={(e) => setClearPassword(e.target.checked)}
                      className="accent-[#DC2626]"
                    />
                    <span>Eliminar contraseña guardada</span>
                  </label>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#272730]">
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Correo remitente (From)</label>
                <input
                  type="email"
                  value={config.fromEmail}
                  onChange={(e) => setConfig({ ...config, fromEmail: e.target.value })}
                  placeholder="reservas@blackboxstudio.es"
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Nombre del remitente</label>
                <input
                  value={config.fromName}
                  onChange={(e) => setConfig({ ...config, fromName: e.target.value })}
                  placeholder="BlackBox Studio"
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Dirección de respuesta (Reply-To)</label>
                <input
                  type="email"
                  value={config.replyTo}
                  onChange={(e) => setConfig({ ...config, replyTo: e.target.value })}
                  placeholder="hola@blackboxstudio.es"
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Correo del administrador (recibe reservas)</label>
                <input
                  type="email"
                  value={config.adminNotifyEmail}
                  onChange={(e) => setConfig({ ...config, adminNotifyEmail: e.target.value })}
                  placeholder="admin@blackboxstudio.es"
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Correo para errores del sistema</label>
                <input
                  type="email"
                  value={config.errorNotifyEmail}
                  onChange={(e) => setConfig({ ...config, errorNotifyEmail: e.target.value })}
                  placeholder="sistemas@blackboxstudio.es"
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#272730]">
              <div className="text-xs font-medium text-[#F4F3EF] mb-2.5">Eventos que disparan correo</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs text-[#A9A7B2]">
                {[
                  { key: 'notifyOnCreate', label: 'Nueva reserva' },
                  { key: 'notifyOnUpdate', label: 'Cita modificada' },
                  { key: 'notifyOnCancel', label: 'Cita cancelada' },
                  { key: 'notifyOnBarberChange', label: 'Cambio de peluquero' },
                  { key: 'notifyOnReschedule', label: 'Cambio de fecha u hora' },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(config[item.key as keyof SmtpConfigPublic])}
                      onChange={(e) =>
                        setConfig({ ...config, [item.key]: e.target.checked })
                      }
                      className="accent-[#C8A97E]"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#272730] flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Guardar configuración SMTP</span>
              </button>
            </div>
          </div>

          {/* SMTP Test Panel */}
          <div className="bg-[#151519] border border-[#272730] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F3EF]">
                <Mail className="w-4 h-4 text-[#C8A97E]" />
                <span>Comprobar conexión y enviar correo de prueba</span>
              </div>
              <button
                type="button"
                disabled={verifying || testing}
                onClick={handleVerifyConnection}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-50 cursor-pointer shrink-0"
              >
                {verifying ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <PlugZap className="w-3.5 h-3.5" />
                )}
                <span>Probar conexión SMTP</span>
              </button>
            </div>
            <p className="text-xs text-[#9A98A3]">
              Puedes probar con los datos actuales del formulario incluso antes de guardar. El botón de conexión verifica host, puerto, cifrado y autenticación; el correo de prueba envía un mensaje real de confirmación.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="destino-prueba@tudominio.es"
                className="flex-1 bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
              <button
                type="button"
                disabled={testing || verifying}
                onClick={handleTestSmtp}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-semibold text-[#F4F3EF] border border-[#C8A97E]/60 hover:bg-[#C8A97E]/15 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Enviar correo de prueba</span>
              </button>
            </div>
            {config.lastTestAt && (
              <div className="text-[11px] text-[#7D7B88] font-mono">
                Última prueba ({new Date(config.lastTestAt).toLocaleString('es-ES')}):{' '}
                <span className={config.lastTestStatus === 'success' ? 'text-[#7DD3A2]' : 'text-[#F09A9A]'}>
                  {config.lastTestMessage}
                </span>
              </div>
            )}
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            {templates.map((tpl) => (
              <button
                key={tpl.key}
                type="button"
                onClick={() => setActiveTemplateKey(tpl.key)}
                className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                  activeTemplate?.key === tpl.key
                    ? 'border-[#C8A97E] bg-[#C8A97E]/10'
                    : 'border-[#272730] bg-[#151519] hover:border-[#3D3D4A]'
                }`}
              >
                <div className="text-sm font-medium text-[#F4F3EF]">{tpl.name}</div>
                <div className="text-xs text-[#9A98A3] mt-1">{tpl.description}</div>
              </button>
            ))}
          </div>

          {activeTemplate && (
            <div className="lg:col-span-8 bg-[#151519] border border-[#272730] p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#272730]">
                <h2 className="text-sm font-semibold text-[#F4F3EF]">{activeTemplate.name}</h2>
                <label className="flex items-center gap-2 text-xs text-[#F4F3EF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeTemplate.active}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((t) =>
                          t.key === activeTemplate.key ? { ...t, active: e.target.checked } : t,
                        ),
                      )
                    }
                    className="accent-[#C8A97E]"
                  />
                  <span>Activa</span>
                </label>
              </div>

              <div className="text-[11px] text-[#9A98A3] font-mono">
                Variables: {'{{cliente}} {{nombre}} {{estudio}} {{servicio}} {{peluquero}} {{silla}} {{fecha}} {{hora}} {{duracion}} {{precio}} {{codigo}}'}
              </div>

              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Asunto del correo</label>
                <input
                  value={activeTemplate.subject}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((t) =>
                        t.key === activeTemplate.key ? { ...t, subject: e.target.value } : t,
                      ),
                    )
                  }
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Encabezado principal</label>
                <input
                  value={activeTemplate.heading}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((t) =>
                        t.key === activeTemplate.key ? { ...t, heading: e.target.value } : t,
                      ),
                    )
                  }
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Texto introductorio</label>
                <textarea
                  rows={3}
                  value={activeTemplate.bodyIntro}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((t) =>
                        t.key === activeTemplate.key ? { ...t, bodyIntro: e.target.value } : t,
                      ),
                    )
                  }
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Nota al pie</label>
                <textarea
                  rows={2}
                  value={activeTemplate.footerNote}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((t) =>
                        t.key === activeTemplate.key ? { ...t, footerNote: e.target.value } : t,
                      ),
                    )
                  }
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingTemplate}
                  onClick={() => handleSaveTemplate(activeTemplate)}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
                >
                  {savingTemplate && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Guardar plantilla</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
