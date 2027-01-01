import { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Mail, Shield, X } from 'lucide-react';
import type { PublicLegalInfo, StudioSettings } from '../../types.ts';
import type { SupportedLocale } from '../../lib/i18n.ts';
import { getLegalCopy, type LegalTabId } from '../../lib/legal.ts';

interface LegalModalProps {
  studio: StudioSettings;
  legalInfo?: PublicLegalInfo;
  locale: SupportedLocale;
  initialTab: LegalTabId;
  standalone?: boolean;
  onClose: () => void;
}

const TAB_ORDER: LegalTabId[] = ['privacy', 'terms', 'legal', 'cookies', 'rights'];

export function LegalModal({
  studio,
  legalInfo,
  locale,
  initialTab,
  standalone = false,
  onClose,
}: LegalModalProps) {
  const [activeTab, setActiveTab] = useState<LegalTabId>(initialTab);
  const copy = getLegalCopy(studio, locale, legalInfo);
  const doc = copy.content[activeTab];

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (standalone) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose, standalone]);

  const email = studio.email || 'boxstudio78@gmail.com';

  function handleTabChange(nextTab: LegalTabId) {
    setActiveTab(nextTab);
    if (standalone) {
      window.location.hash = `legal/${nextTab}`;
    }
  }

  const cardContent = (
    <div
      className={`relative w-full bg-[#151519] border border-[#2F2F3A] flex flex-col overflow-hidden ${
        standalone ? 'max-w-4xl mx-auto my-8' : 'max-w-3xl max-h-[88vh] my-auto'
      }`}
    >
      <div className="px-6 py-4 border-b border-[#272730] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Shield className="w-4 h-4 text-[#C8A97E] shrink-0" />
          <h2 className="font-display text-2xl font-semibold text-[#F4F3EF] truncate">
            {copy.modalTitle}
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!standalone && (
            <a
              href={`#legal/${activeTab}`}
              onClick={onClose}
              className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#9A98A3] hover:text-[#C8A97E] px-2 py-1"
            >
              <span>{copy.openStandalone}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={standalone ? copy.backToSite : copy.close}
            className="p-2 text-[#9A98A3] hover:text-[#F4F3EF] transition-colors cursor-pointer"
          >
            {standalone ? <ArrowLeft className="w-5 h-5" /> : <X className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <div className="px-6 border-b border-[#272730] bg-[#121216] flex items-center gap-1 overflow-x-auto shrink-0">
        {TAB_ORDER.map((tabId) => {
          const active = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => handleTabChange(tabId)}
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

      <div className={`p-6 space-y-6 ${standalone ? '' : 'overflow-y-auto flex-1'}`}>
        <div>
          <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F3EF]">
            {doc.title}
          </h3>
          <p className="mt-1 text-xs text-[#C8A97E]">{doc.updatedLabel}</p>
        </div>

        <div className="space-y-5">
          {doc.sections.map((section) => (
            <section key={section.heading} className="space-y-2">
              <h4 className="text-sm font-semibold text-[#F4F3EF]">{section.heading}</h4>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="text-xs sm:text-[13px] leading-relaxed text-[#B5B3BE]">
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

        {activeTab === 'terms' && (
          <div className="pt-4 border-t border-[#272730] flex flex-wrap items-center gap-3">
            <a
              href="https://consum.gencat.cat"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#D0CED7] border border-[#2F2F3A] hover:border-[#C8A97E]/60 transition-colors"
            >
              <span>{copy.consumLabel}</span>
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
          {standalone ? copy.backToSite : copy.close}
        </button>
      </div>
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-[#0E0E10] text-[#F4F3EF] px-4 py-6 sm:px-6">
        {cardContent}
      </div>
    );
  }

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
      {cardContent}
    </div>
  );
}
