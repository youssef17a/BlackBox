import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import type { AdminUser } from '../../types.ts';
import { apiFetch } from '../../lib/api.ts';

interface AdminMfaSettingsProps {
  user: AdminUser;
  onUserUpdated: (user: AdminUser) => void;
}

export function AdminMfaSettings({ user, onUserUpdated }: AdminMfaSettingsProps) {
  const [mfaEnabled, setMfaEnabled] = useState(user.mfaEnabled);
  const [remainingCodes, setRemainingCodes] = useState<number>(0);
  const [setupData, setSetupData] = useState<{ qrDataUrl: string; manualKey: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    apiFetch<{ mfaEnabled: boolean; recoveryCodesRemaining: number }>('/api/admin/mfa/status')
      .then((res) => {
        setMfaEnabled(res.mfaEnabled);
        setRemainingCodes(res.recoveryCodesRemaining);
      })
      .catch(() => undefined);
  }, []);

  async function startSetup() {
    setBusy(true);
    setFeedback(null);
    setRecoveryCodes([]);
    try {
      const res = await apiFetch<{ qrDataUrl: string; manualKey: string }>('/api/admin/mfa/setup', {
        method: 'POST',
      });
      setSetupData(res);
      setTotpCode('');
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'No se pudo iniciar la configuración MFA.' });
    } finally {
      setBusy(false);
    }
  }

  async function confirmSetup(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ user: AdminUser; recoveryCodes: string[] }>('/api/admin/mfa/confirm', {
        method: 'POST',
        body: JSON.stringify({ code: totpCode }),
      });
      setMfaEnabled(true);
      setRemainingCodes(res.recoveryCodes.length);
      setRecoveryCodes(res.recoveryCodes);
      setSetupData(null);
      setTotpCode('');
      onUserUpdated(res.user);
      setFeedback({ type: 'ok', text: 'MFA activado correctamente. Guarda tus códigos de recuperación.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Código no válido.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ user: AdminUser }>('/api/admin/mfa/disable', {
        method: 'POST',
        body: JSON.stringify({ password: disablePassword, code: disableCode }),
      });
      setMfaEnabled(false);
      setRemainingCodes(0);
      setDisablePassword('');
      setDisableCode('');
      onUserUpdated(res.user);
      setFeedback({ type: 'ok', text: 'MFA desactivado en tu cuenta.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'No se pudo desactivar MFA.' });
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string, which: 'key' | 'codes') {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'key') {
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 1800);
      } else {
        setCopiedCodes(true);
        setTimeout(() => setCopiedCodes(false), 1800);
      }
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
          Seguridad y MFA
        </h1>
        <p className="mt-1 text-sm text-[#9A98A3]">
          Protege el acceso al panel de {user.email} con autenticación en dos pasos (TOTP).
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3.5 border text-xs ${
            feedback.type === 'ok'
              ? 'border-[#16A34A]/45 bg-[#16A34A]/10 text-[#7DD3A2]'
              : 'border-[#DC2626]/45 bg-[#DC2626]/10 text-[#F09A9A]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="bg-[#151519] border border-[#272730] p-6 space-y-5 max-w-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#272730]">
          <div className="flex items-center gap-3">
            {mfaEnabled ? (
              <ShieldCheck className="w-6 h-6 text-[#7DD3A2]" />
            ) : (
              <ShieldOff className="w-6 h-6 text-[#9A98A3]" />
            )}
            <div>
              <div className="text-sm font-semibold text-[#F4F3EF]">
                Estado MFA:{' '}
                <span className={mfaEnabled ? 'text-[#7DD3A2]' : 'text-[#E6C57B]'}>
                  {mfaEnabled ? 'Activado' : 'Desactivado'}
                </span>
              </div>
              <div className="text-xs text-[#9A98A3] mt-0.5">
                {mfaEnabled
                  ? `Códigos de recuperación restantes: ${remainingCodes}`
                  : 'Recomendado para proteger citas, clientes y configuración SMTP.'}
              </div>
            </div>
          </div>

          {!setupData && (
            <button
              type="button"
              disabled={busy}
              onClick={startSetup}
              className="px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer shrink-0"
            >
              {mfaEnabled ? 'Reconfigurar QR' : 'Activar MFA'}
            </button>
          )}
        </div>

        {setupData && (
          <div className="space-y-4">
            <p className="text-xs text-[#A9A7B2] leading-relaxed">
              Escanea este código con Google Authenticator, Authy o Microsoft Authenticator e introduce el código de 6 dígitos para confirmar.
            </p>
            <div className="bg-white p-3 w-fit border border-[#2F2F3A]">
              <img src={setupData.qrDataUrl} alt="QR MFA" className="w-48 h-48 block" />
            </div>
            <div className="flex items-center gap-2 p-3 bg-[#0E0E10] border border-[#272730] max-w-md">
              <code className="font-mono text-xs text-[#C8A97E] tracking-wider flex-1 break-all">
                {setupData.manualKey}
              </code>
              <button
                type="button"
                onClick={() => copy(setupData.manualKey.replace(/\s+/g, ''), 'key')}
                className="p-1 text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5 text-[#7DD3A2]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <form onSubmit={confirmSetup} className="flex flex-col sm:flex-row gap-3 max-w-md">
              <input
                inputMode="numeric"
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456"
                className="flex-1 bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 font-mono text-sm tracking-[0.25em] text-[#F4F3EF]"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirmar</span>
              </button>
            </form>
          </div>
        )}

        {recoveryCodes.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-[#272730]">
            <div className="flex items-center gap-2 text-xs font-medium text-[#7DD3A2]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Nuevos códigos de recuperación (guárdalos ahora, no se volverán a mostrar)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs text-[#F4F3EF]">
              {recoveryCodes.map((c) => (
                <div key={c} className="py-1.5 text-center bg-[#0E0E10] border border-[#272730]">
                  {c}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => copy(recoveryCodes.join('\n'), 'codes')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#2F2F3A] text-[#F4F3EF] cursor-pointer"
            >
              {copiedCodes ? <Check className="w-3.5 h-3.5 text-[#7DD3A2]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCodes ? 'Copiados' : 'Copiar códigos'}</span>
            </button>
          </div>
        )}

        {mfaEnabled && !setupData && (
          <form onSubmit={handleDisable} className="pt-4 border-t border-[#272730] space-y-3">
            <div className="text-xs font-semibold text-[#F4F3EF]">Desactivar MFA</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="password"
                required
                placeholder="Tu contraseña actual"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
              <input
                required
                placeholder="Código MFA o recuperación"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm font-mono text-[#F4F3EF]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-medium border border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F09A9A] hover:bg-[#DC2626]/20 cursor-pointer"
            >
              Desactivar MFA
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
