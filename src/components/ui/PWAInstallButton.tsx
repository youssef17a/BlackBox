import { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';
import type { SupportedLocale } from '../../lib/i18n.ts';

interface PWACopy {
  button: string;
  buttonCompact: string;
  modalTitle: string;
  modalSubtitle: string;
  iosStep1: string;
  iosStep2: string;
  iosStep3: string;
  otherStep1: string;
  otherStep2: string;
  otherStep3: string;
  close: string;
}

const PWA_COPY: Record<SupportedLocale, PWACopy> = {
  es: {
    button: 'Instalar app',
    buttonCompact: 'Instalar acceso directo',
    modalTitle: 'Instalar BlackBox Studio',
    modalSubtitle: 'Añade un acceso directo para abrir BlackBox Studio como una aplicación.',
    iosStep1: 'Pulsa el botón «Compartir» en la barra de Safari.',
    iosStep2: 'Desplázate y elige «Añadir a pantalla de inicio».',
    iosStep3: 'Confirma pulsando «Añadir» arriba a la derecha.',
    otherStep1: 'En Chrome o Edge, pulsa el icono de instalar en la barra de direcciones o el menú (⋮).',
    otherStep2: 'Selecciona «Instalar BlackBox Studio» o «Añadir a pantalla de inicio».',
    otherStep3: 'El icono BB aparecerá en tu móvil o escritorio como acceso directo.',
    close: 'Entendido',
  },
  ca: {
    button: 'Instal·lar app',
    buttonCompact: 'Instal·lar accés directe',
    modalTitle: 'Instal·lar BlackBox Studio',
    modalSubtitle: 'Afegeix un accés directe per obrir BlackBox Studio com una aplicació.',
    iosStep1: 'Prem el botó «Comparteix» a la barra de Safari.',
    iosStep2: 'Desplaça’t i tria «Afegeix a la pantalla d’inici».',
    iosStep3: 'Confirma prement «Afegeix» a dalt a la dreta.',
    otherStep1: 'A Chrome o Edge, prem la icona d’instal·lar a la barra d’adreces o el menú (⋮).',
    otherStep2: 'Selecciona «Instal·lar BlackBox Studio» o «Afegeix a la pantalla d’inici».',
    otherStep3: 'La icona BB apareixerà al mòbil o escriptori com a accés directe.',
    close: 'Entès',
  },
  en: {
    button: 'Install app',
    buttonCompact: 'Install shortcut',
    modalTitle: 'Install BlackBox Studio',
    modalSubtitle: 'Add a shortcut to launch BlackBox Studio just like a native app.',
    iosStep1: 'Tap the Share button in Safari.',
    iosStep2: 'Scroll down and select “Add to Home Screen”.',
    iosStep3: 'Tap “Add” in the top-right corner to confirm.',
    otherStep1: 'In Chrome or Edge, click the install icon in the address bar or open the menu (⋮).',
    otherStep2: 'Choose “Install BlackBox Studio” or “Add to Home screen”.',
    otherStep3: 'The BB icon will appear on your phone or desktop as a shortcut.',
    close: 'Got it',
  },
  fr: {
    button: 'Installer l’app',
    buttonCompact: 'Installer le raccourci',
    modalTitle: 'Installer BlackBox Studio',
    modalSubtitle: 'Ajoutez un raccourci pour ouvrir BlackBox Studio comme une application.',
    iosStep1: 'Appuyez sur le bouton « Partager » dans Safari.',
    iosStep2: 'Faites défiler et choisissez « Sur l’écran d’accueil ».',
    iosStep3: 'Confirmez en appuyant sur « Ajouter ».',
    otherStep1: 'Sur Chrome ou Edge, cliquez sur l’icône d’installation ou le menu (⋮).',
    otherStep2: 'Sélectionnez « Installer BlackBox Studio » ou « Ajouter à l’écran d’accueil ».',
    otherStep3: 'L’icône BB apparaîtra sur votre téléphone ou bureau.',
    close: 'Compris',
  },
  it: {
    button: 'Installa app',
    buttonCompact: 'Installa collegamento',
    modalTitle: 'Installa BlackBox Studio',
    modalSubtitle: 'Aggiungi un collegamento per aprire BlackBox Studio come un’app.',
    iosStep1: 'Tocca il pulsante «Condividi» in Safari.',
    iosStep2: 'Scorri e seleziona «Aggiungi alla schermata Home».',
    iosStep3: 'Conferma toccando «Aggiungi».',
    otherStep1: 'In Chrome o Edge, clicca l’icona di installazione o il menu (⋮).',
    otherStep2: 'Seleziona «Installa BlackBox Studio» o «Aggiungi a schermata Home».',
    otherStep3: 'L’icona BB apparirà sul telefono o sul desktop.',
    close: 'Ho capito',
  },
  de: {
    button: 'App installieren',
    buttonCompact: 'Verknüpfung hinzufügen',
    modalTitle: 'BlackBox Studio installieren',
    modalSubtitle: 'Füge eine Verknüpfung hinzu, um BlackBox Studio wie eine App zu öffnen.',
    iosStep1: 'Tippe in Safari auf „Teilen“.',
    iosStep2: 'Wähle „Zum Home-Bildschirm“.',
    iosStep3: 'Bestätige oben rechts mit „Hinzufügen“.',
    otherStep1: 'Klicke in Chrome oder Edge auf das Installieren-Symbol oder das Menü (⋮).',
    otherStep2: 'Wähle „BlackBox Studio installieren“ oder „Zum Startbildschirm hinzufügen“.',
    otherStep3: 'Das BB-Symbol erscheint auf deinem Smartphone oder Desktop.',
    close: 'Verstanden',
  },
  ar: {
    button: 'تثبيت التطبيق',
    buttonCompact: 'إضافة اختصار',
    modalTitle: 'تثبيت BlackBox Studio',
    modalSubtitle: 'أضف اختصارًا لفتح BlackBox Studio مباشرةً كتطبيق.',
    iosStep1: 'اضغط على زر «مشاركة» في متصفح Safari.',
    iosStep2: 'اختر «إضافة إلى الشاشة الرئيسية».',
    iosStep3: 'أكد بالضغط على «إضافة» في أعلى الشاشة.',
    otherStep1: 'في Chrome أو Edge، اضغط على أيقونة التثبيت في شريط العنوان أو القائمة (⋮).',
    otherStep2: 'اختر «تثبيت BlackBox Studio» أو «الإضافة إلى الشاشة الرئيسية».',
    otherStep3: 'سيظهر رمز BB على هاتفك أو سطح المكتب.',
    close: 'حسنًا',
  },
};

interface PWAInstallButtonProps {
  locale?: SupportedLocale;
  variant?: 'outline' | 'subtle' | 'sidebar';
  className?: string;
}

export function PWAInstallButton({
  locale = 'es',
  variant = 'outline',
  className = '',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  const copy = PWA_COPY[locale] || PWA_COPY.es;
  const isRtl = locale === 'ar';

  async function handleClick() {
    if (isInstallable) {
      const result = await install();
      if (result === 'unavailable') {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  }

  const buttonClasses =
    variant === 'sidebar'
      ? 'inline-flex items-center gap-2 text-[#C8A97E] hover:text-[#D6BC96] py-1 cursor-pointer transition-colors text-xs font-medium'
      : variant === 'subtle'
        ? 'inline-flex items-center gap-1.5 text-[#C8A97E] hover:text-[#D6BC96] transition-colors cursor-pointer whitespace-nowrap shrink-0'
        : 'inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#C8A97E] border border-[#C8A97E]/45 bg-[#151519] hover:bg-[#C8A97E]/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`${buttonClasses} ${className}`.trim()}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'sidebar' ? copy.buttonCompact : copy.button}</span>
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={copy.modalTitle}
          dir={isRtl ? 'rtl' : 'ltr'}
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#151519] border border-[#2F2F3A] p-6 space-y-5 text-start shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/apple-touch-icon.png"
                  alt="BlackBox Studio"
                  className="w-11 h-11 border border-[#2F2F3A] shrink-0"
                />
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#F4F3EF]">
                    {copy.modalTitle}
                  </h3>
                  <p className="text-xs text-[#9A98A3] mt-0.5">{copy.modalSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label={copy.close}
                className="p-1 text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 border-t border-b border-[#272730] py-4 text-xs text-[#D4D2DC]">
              {isIOS ? (
                <>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 bg-[#1C1C22] border border-[#2F2F3A] flex items-center justify-center shrink-0 text-[#C8A97E]">
                      <Share className="w-3.5 h-3.5" />
                    </span>
                    <p className="pt-0.5 leading-relaxed">{copy.iosStep1}</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 bg-[#1C1C22] border border-[#2F2F3A] flex items-center justify-center shrink-0 text-[#C8A97E] font-mono text-[11px]">
                      2
                    </span>
                    <p className="pt-0.5 leading-relaxed">{copy.iosStep2}</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 bg-[#1C1C22] border border-[#2F2F3A] flex items-center justify-center shrink-0 text-[#C8A97E]">
                      <Smartphone className="w-3.5 h-3.5" />
                    </span>
                    <p className="pt-0.5 leading-relaxed">{copy.iosStep3}</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 bg-[#1C1C22] border border-[#2F2F3A] flex items-center justify-center shrink-0 text-[#C8A97E]">
                      <MoreVertical className="w-3.5 h-3.5" />
                    </span>
                    <p className="pt-0.5 leading-relaxed">{copy.otherStep1}</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 bg-[#1C1C22] border border-[#2F2F3A] flex items-center justify-center shrink-0 text-[#C8A97E]">
                      <Download className="w-3.5 h-3.5" />
                    </span>
                    <p className="pt-0.5 leading-relaxed">{copy.otherStep2}</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 bg-[#1C1C22] border border-[#2F2F3A] flex items-center justify-center shrink-0 text-[#C8A97E]">
                      <Smartphone className="w-3.5 h-3.5" />
                    </span>
                    <p className="pt-0.5 leading-relaxed">{copy.otherStep3}</p>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors cursor-pointer"
              >
                {copy.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
