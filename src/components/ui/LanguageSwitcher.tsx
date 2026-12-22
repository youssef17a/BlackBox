import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { LOCALES, type SupportedLocale } from '../../lib/i18n.ts';

interface LanguageSwitcherProps {
  locale: SupportedLocale;
  onChange: (next: SupportedLocale) => void;
  label?: string;
}

export function LanguageSwitcher({ locale, onChange, label = 'Idioma' }: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const active = LOCALES.find((l) => l.code === locale) || LOCALES[0];

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#D0CED7] hover:text-[#F4F3EF] border border-[#272730] hover:border-[#3F3F4D] bg-[#141418] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
      >
        <Globe className="w-3.5 h-3.5 text-[#C8A97E] shrink-0" />
        <span className="font-mono tracking-wider">{active.shortLabel}</span>
        <ChevronDown className={`w-3 h-3 text-[#9A98A3] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className="absolute end-0 mt-1.5 w-40 bg-[#151519] border border-[#2F2F3A] shadow-xl py-1 z-50"
        >
          {LOCALES.map((item) => {
            const selected = item.code === locale;
            return (
              <li key={item.code} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(item.code);
                    setOpen(false);
                  }}
                  dir={item.dir}
                  className={`w-full px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#C8A97E]/15 text-[#C8A97E] font-medium'
                      : 'text-[#D0CED7] hover:bg-[#1E1E26] hover:text-[#F4F3EF]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-[#9A98A3] w-5 text-start">
                      {item.shortLabel}
                    </span>
                    <span>{item.nativeName}</span>
                  </span>
                  {selected && <Check className="w-3.5 h-3.5 text-[#C8A97E] shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
