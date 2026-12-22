import { useEffect, useState } from 'react';
import { ExternalLink, Mail, Shield, X } from 'lucide-react';
import type { StudioSettings } from '../../types.ts';
import type { SupportedLocale } from '../../lib/i18n.ts';
import { getLegalCopy, type LegalTabId } from '../../lib/legal.ts';

interface LegalModalProps {
  studio: StudioSettings;
  locale: SupportedLocale;
  initialTab: LegalTabId;
  onClose: () => void;
}

const TAB_ORDER: LegalTabId[] = ['privacy', 'legal', 'cookies', 'rights'];

export function LegalModal({ studio, locale, initialTab, onClose }: LegalModalProps) {
  const [activeTab, setActiveTab] = useState<LegalTabId>(initialTab);
  const copy = getLegalCopy(studio, locale);
  const doc = copy.content[activeTab];

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const email = studio.email || 'hola@blackboxstudio.es';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl bg-[#151519] border border-[#2F2F3A] max-h-[88vh] flex flex-col overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-[#272730] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-[#C8A97E] shrink-0" />
            <h2 className="font-display text-2xl font-semibold text-[#F4F3EF]">
              {copy.modalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="p-2 text-[#9A98A3] hover:text-[#F4F3EF] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 border-b border-[#272730] bg-[#121216] flex items-center gap-1 overflow-x-auto shrink-0">
          {TAB_ORDER.map((tabId) => {
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`px-3.5 py-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#C8A97E] text-[#C8A97E]'
                    : 'border-transparent text-[#9A98A3] hover:text-[#F4F3EF]'
                }`}
              >
                {copy.tabs[tabId]}
              </button>
            );
          })}
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#F4F3EF]">{doc.title}</h3>
            <p className="mt-1 text-xs text-[#C8A97E]">{doc.updatedLabel}</p>
          </div>

          <div className="space-y-5">
            {doc.sections.map((section) => (
              <section key={section.heading} className="space-y-2">
                <h4 className="text-sm font-semibold text-[#F4F3EF]">{section.heading}</h4>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx} className="text-xs leading-relaxed text-[#B5B3BE]">
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </div>

          {activeTab === 'rights' && (
            <div className="pt-4 border-t border-[#272730] flex flex-wrap items-center gap-3">
              <a
                href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Solicitud derechos RGPD - ' + studio.name)}`}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{copy.contactButton}</span>
              </a>
              <a
                href="https://www.aepd.es"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#D0CED7] border border-[#2F2F3A] hover:border-[#C8A97E]/60 transition-colors"
              >
                <span>{copy.aepdLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#272730] bg-[#111115] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors cursor-pointer"
          >
            {copy.close}
          </button>
        </div>
      </div>
    </div>
  );
}
