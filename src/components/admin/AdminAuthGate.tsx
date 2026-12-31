import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import type { AdminBootstrapResponse, AdminUser } from '../../types.ts';
import { apiFetch, setAuthToken } from '../../lib/api.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';

interface AdminAuthGateProps {
  bootstrap: AdminBootstrapResponse;
  onAuthenticated: (user: AdminUser) => void;
  onBackToSite: () => void;
}

interface MfaSetupData {
  qrDataUrl: string;
  manualKey: string;
  otpAuthUri: string;
}

type Stage = 'credentials' | 'setup_mfa' | 'recovery_codes' | 'login_mfa';

export function AdminAuthGate({
  bootstrap,
  onAuthenticated,
  onBackToSite,
}: AdminAuthGateProps) {
  const isSetup = bootstrap.needsSetup;
  const [stage, setStage] = useState<Stage>('credentials');

  // Credentials
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [enableMfa, setEnableMfa] = useState(true);
  const [rememberMe, setRememberMe] = useState(true);

  // MFA Setup (first-run)
  const [pendingUser, setPendingUser] = useState<AdminUser | null>(null);
  const [mfaSetup, setMfaSetup] = useState<MfaSetupData | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Login MFA Challenge
  const [mfaToken, setMfaToken] = useState('');
  const [useRecoveryInput, setUseRecoveryInput] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (isSetup && password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      if (isSetup) {
        const res = await apiFetch<{
          token: string;
          user: AdminUser;
          mfaSetup?: MfaSetupData;
        }>('/api/admin/bootstrap', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, enableMfa, rememberMe }),
        });
        setAuthToken(res.token);
        if (res.mfaSetup) {
          setPendingUser(res.user);
          setMfaSetup(res.mfaSetup);
          setStage('setup_mfa');
        } else {
          onAuthenticated(res.user);
        }
      } else {
        const res = await apiFetch<{
          mfaRequired: boolean;
          mfaToken?: string;
          email?: string;
          token?: string;
          user?: AdminUser;
        }>('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({ email, password, rememberMe }),
        });
        if (res.mfaRequired && res.mfaToken) {
          setMfaToken(res.mfaToken);
          setTotpCode('');
          setUseRecoveryInput(false);
          setStage('login_mfa');
        } else if (res.token && res.user) {
          setAuthToken(res.token);
          onAuthenticated(res.user);
        } else {
          setError('Respuesta inesperada al iniciar sesión.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de autenticación.');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmSetupMfa(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AdminUser; recoveryCodes: string[] }>(
        '/api/admin/mfa/confirm',
        {
          method: 'POST',
          body: JSON.stringify({ code: totpCode }),
        },
      );
      setPendingUser(res.user);
      setRecoveryCodes(res.recoveryCodes);
      setStage('recovery_codes');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código no válido.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyLoginMfa(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AdminUser }>(
        '/api/admin/login/verify-mfa',
        {
          method: 'POST',
          body: JSON.stringify({ mfaToken, code: totpCode }),
        },
      );
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código de verificación incorrecto.');
    } finally {
      setLoading(false);
    }
  }

  async function copyText(text: string, which: 'key' | 'codes') {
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
      // ignore clipboard errors
    }
  }

  return (
    <div className="min-h-screen bg-[#0E0E10] text-[#F4F3EF] flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-1.5 text-xs text-[#9A98A3] hover:text-[#F4F3EF] mb-8 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver a {bootstrap.studioName}</span>
        </button>

        <div className="mb-6 flex justify-center">
          <BrandLogo name={bootstrap.studioName} logoUrl={bootstrap.logoUrl} size="md" />
        </div>

        <div className="bg-[#151519] border border-[#272730] p-8">
          {/* STAGE 1: Credentials (Register or Login) */}
          {stage === 'credentials' && (
            <>
              <div className="flex items-center gap-2.5 text-[#C8A97E] mb-4">
                <Lock className="w-4 h-4" />
                <span className="text-xs font-medium">
                  {isSetup ? 'Registro inicial Super Admin' : 'Panel de administración'}
                </span>
              </div>

              <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
                {isSetup ? 'Crear Super Admin' : 'Acceso Super Admin'}
              </h1>
              <p className="mt-2 text-sm text-[#A9A7B2] leading-relaxed">
                {isSetup
                  ? 'Crea tu cuenta de propietario y vincula tu aplicación de autenticación (MFA) para proteger el panel.'
                  : `Inicia sesión para gestionar citas, catálogo, fotografías, peluqueros y correo SMTP de ${bootstrap.studioName}.`}
              </p>

              {error && (
                <div className="mt-5 p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
                  {error}
                </div>
              )}

              <form onSubmit={handleCredentialsSubmit} className="mt-6 space-y-4">
                {isSetup && (
                  <div>
                    <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="auth-name">
                      Nombre completo
                    </label>
                    <input
                      id="auth-name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Propietario BlackBox"
                      className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="auth-email">
                    Correo electrónico
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@blackboxstudio.es"
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="auth-password">
                    Contraseña {isSetup ? '(mínimo 6 caracteres)' : ''}
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={isSetup ? 'new-password' : 'current-password'}
                    required
                    minLength={isSetup ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>

                {isSetup && (
                  <>
                    <div>
                      <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="auth-confirm">
                        Confirmar contraseña
                      </label>
                      <input
                        id="auth-confirm"
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                      />
                    </div>

                    <label className="flex items-start gap-2.5 p-3 bg-[#0E0E10] border border-[#272730] cursor-pointer text-xs">
                      <input
                        type="checkbox"
                        checked={enableMfa}
                        onChange={(e) => setEnableMfa(e.target.checked)}
                        className="accent-[#C8A97E] mt-0.5"
                      />
                      <span>
                        <span className="font-medium text-[#F4F3EF] block">
                          Activar verificación en dos pasos (MFA) ahora
                        </span>
                        <span className="text-[#9A98A3] mt-0.5 block">
                          Compatible con Google Authenticator, Authy, 1Password y Microsoft Authenticator.
                        </span>
                      </span>
                    </label>
                  </>
                )}

                <label className="flex items-start gap-2.5 cursor-pointer text-xs pt-1">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="accent-[#C8A97E] mt-0.5"
                  />
                  <span>
                    <span className="text-[#F4F3EF] font-medium block">
                      Recordarme en este dispositivo (30 días)
                    </span>
                    <span className="text-[#7D7B88] block mt-0.5">
                      Mantén la sesión iniciada al recargar. Desmárcalo en equipos compartidos.
                    </span>
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isSetup
                      ? enableMfa
                        ? 'Registrar y configurar MFA'
                        : 'Crear cuenta y entrar'
                      : 'Continuar'}
                  </span>
                </button>
              </form>
            </>
          )}

          {/* STAGE 2: MFA QR Enrollment (First-run) */}
          {stage === 'setup_mfa' && mfaSetup && (
            <>
              <div className="flex items-center gap-2.5 text-[#C8A97E] mb-4">
                <ShieldCheck className="w-4 h-4" />
                <span className="text-xs font-medium">Paso 2 de 2 · Vincular MFA</span>
              </div>

              <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
                Escanea el código QR
              </h1>
              <p className="mt-2 text-xs text-[#A9A7B2] leading-relaxed">
                Abre tu app de autenticación (Google Authenticator, Authy, Microsoft Authenticator…), escanea el código y escribe el número de 6 dígitos que aparezca.
              </p>

              <div className="mt-5 flex justify-center bg-white p-3 w-fit mx-auto border border-[#2F2F3A]">
                <img
                  src={mfaSetup.qrDataUrl}
                  alt="Código QR para configurar MFA"
                  className="w-48 h-48 block"
                />
              </div>

              <div className="mt-4 p-3 bg-[#0E0E10] border border-[#272730]">
                <div className="text-[11px] text-[#9A98A3] mb-1">
                  ¿No puedes escanear? Clave manual:
                </div>
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-xs text-[#C8A97E] tracking-wider break-all">
                    {mfaSetup.manualKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(mfaSetup.manualKey.replace(/\s+/g, ''), 'key')}
                    className="p-1.5 text-[#A9A7B2] hover:text-[#F4F3EF] shrink-0 cursor-pointer"
                    title="Copiar clave"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5 text-[#7DD3A2]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="mt-4 p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
                  {error}
                </div>
              )}

              <form onSubmit={handleConfirmSetupMfa} className="mt-5 space-y-3">
                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="setup-totp">
                    Código de 6 dígitos
                  </label>
                  <input
                    id="setup-totp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={8}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.35em] text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-50 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Verificar y activar MFA</span>
                </button>
                <button
                  type="button"
                  onClick={() => pendingUser && onAuthenticated(pendingUser)}
                  className="w-full py-1.5 text-xs text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer"
                >
                  Configurar más tarde en Seguridad y MFA
                </button>
              </form>
            </>
          )}

          {/* STAGE 3: One-time Recovery Codes */}
          {stage === 'recovery_codes' && (
            <>
              <div className="flex items-center gap-2 text-[#7DD3A2] mb-3">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-xs font-medium">MFA activado correctamente</span>
              </div>
              <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
                Guarda tus códigos de recuperación
              </h1>
              <p className="mt-2 text-xs text-[#A9A7B2] leading-relaxed">
                Cada código sirve una sola vez si pierdes acceso a tu móvil. Guárdalos en un lugar seguro: no se volverán a mostrar.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2 p-4 bg-[#0E0E10] border border-[#272730] font-mono text-xs text-[#F4F3EF] tracking-wider">
                {recoveryCodes.map((c) => (
                  <div key={c} className="text-center py-1 bg-[#151519] border border-[#272730]">
                    {c}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => copyText(recoveryCodes.join('\n'), 'codes')}
                className="w-full mt-3 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs border border-[#2F2F3A] text-[#F4F3EF] hover:border-[#C8A97E]/60 cursor-pointer"
              >
                {copiedCodes ? <Check className="w-3.5 h-3.5 text-[#7DD3A2]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCodes ? 'Códigos copiados' : 'Copiar todos los códigos'}</span>
              </button>

              <button
                type="button"
                onClick={() => pendingUser && onAuthenticated(pendingUser)}
                className="w-full mt-4 px-5 py-2.5 text-sm font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
              >
                Entrar al panel Super Admin
              </button>
            </>
          )}

          {/* STAGE 4: Login MFA Challenge */}
          {stage === 'login_mfa' && (
            <>
              <div className="flex items-center gap-2.5 text-[#C8A97E] mb-4">
                <KeyRound className="w-4 h-4" />
                <span className="text-xs font-medium">Verificación en dos pasos</span>
              </div>

              <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
                Introduce tu código
              </h1>
              <p className="mt-2 text-xs text-[#A9A7B2] leading-relaxed">
                {useRecoveryInput
                  ? 'Introduce uno de tus códigos de recuperación de un solo uso (formato XXXX-XXXX).'
                  : 'Introduce el código temporal de 6 dígitos generado por tu aplicación de autenticación.'}
              </p>

              {error && (
                <div className="mt-4 p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
                  {error}
                </div>
              )}

              <form onSubmit={handleVerifyLoginMfa} className="mt-5 space-y-4">
                <input
                  autoFocus
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder={useRecoveryInput ? 'A1B2-C3D4' : '123456'}
                  className={`w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-center font-mono text-lg text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E] ${
                    useRecoveryInput ? 'tracking-[0.18em] uppercase' : 'tracking-[0.35em]'
                  }`}
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-50 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Verificar y entrar</span>
                </button>
              </form>

              <div className="mt-4 flex items-center justify-between text-xs text-[#9A98A3]">
                <button
                  type="button"
                  onClick={() => {
                    setUseRecoveryInput((v) => !v);
                    setTotpCode('');
                    setError('');
                  }}
                  className="hover:text-[#C8A97E] cursor-pointer"
                >
                  {useRecoveryInput ? 'Usar app autenticadora' : 'Usar código de recuperación'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStage('credentials');
                    setTotpCode('');
                    setError('');
                  }}
                  className="hover:text-[#F4F3EF] cursor-pointer"
                >
                  Volver
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
