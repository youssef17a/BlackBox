import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';

export function ResetPasswordView({
  token,
  studioName = 'BlackBox Studio',
  logoUrl = '',
  onGoToAdmin,
  onBackToSite,
}: {
  token: string;
  studioName?: string;
  logoUrl?: string;
  onGoToAdmin: () => void;
  onBackToSite: () => void;
}) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneEmail, setDoneEmail] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ok: boolean; email: string }>('/api/public/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setDoneEmail(res.email);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'El enlace no es válido o ha caducado. Solicita uno nuevo.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0E0E10] text-[#F4F3EF] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandLogo name={studioName} logoUrl={logoUrl} size="md" />
        </div>

        <div className="bg-[#151519] border border-[#272730] p-6 sm:p-8 space-y-5">
          {doneEmail ? (
            <div className="text-center space-y-4 py-2">
              <CheckCircle2 className="w-10 h-10 text-[#7DD3A2] mx-auto" />
              <h1 className="font-display text-2xl font-semibold text-[#F4F3EF]">
                Contraseña actualizada
              </h1>
              <p className="text-sm text-[#A9A7B2]">
                Ya puedes iniciar sesión en el panel con tu nueva contraseña para{' '}
                <strong className="text-[#F4F3EF]">{doneEmail}</strong>.
              </p>
              <button
                type="button"
                onClick={onGoToAdmin}
                className="w-full py-2.5 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
              >
                Ir al panel de acceso
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs text-[#C8A97E] uppercase tracking-[0.12em]">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Seguridad de cuenta</span>
                </div>
                <h1 className="font-display text-2xl font-semibold text-[#F4F3EF]">
                  Establecer nueva contraseña
                </h1>
                <p className="text-xs text-[#9A98A3]">
                  Elige una nueva contraseña segura (mínimo 6 caracteres). Este enlace es de un solo uso.
                </p>
              </div>

              {error && (
                <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5">Nueva contraseña</label>
                  <div className="relative">
                    <input
                      required
                      minLength={6}
                      type={showPwd ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2.5 pr-10 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5">
                    Repetir nueva contraseña
                  </label>
                  <input
                    required
                    minLength={6}
                    type={showPwd ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Guardar nueva contraseña</span>
                </button>
              </form>
            </>
          )}
        </div>

        <div className="text-center">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a la web</span>
          </button>
        </div>
      </div>
    </div>
  );
}
