import { useState } from 'react';
import { ChevronDown, ChevronUp, Languages } from 'lucide-react';
import type { TranslationLocale } from '../../types.ts';

const TRANSLATION_LOCALES: Array<{ code: TranslationLocale; label: string; name: string }> = [
  { code: 'ca', label: 'CA', name: 'Català' },
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'fr', label: 'FR', name: 'Français' },
  { code: 'it', label: 'IT', name: 'Italiano' },
  { code: 'de', label: 'DE', name: 'Deutsch' },
  { code: 'ar', label: 'AR', name: 'العربية' },
];

export interface TranslationFieldConfig<K extends string = string> {
  key: K;
  label: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
}

interface TranslationsEditorProps<T extends object> {
  title?: string;
  value: Partial<Record<TranslationLocale, T>> | undefined;
  fields: Array<TranslationFieldConfig<keyof T & string>>;
  onChange: (next: Partial<Record<TranslationLocale, T>>) => void;
}

export function TranslationsEditor<T extends object>({
  title = 'Traducciones (otros idiomas)',
  value,
  fields,
  onChange,
}: TranslationsEditorProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeLocale, setActiveLocale] = useState<TranslationLocale>('en');

  const currentMap = value || {};
  const filledCount = TRANSLATION_LOCALES.filter((loc) => {
    const entry = currentMap[loc.code] as Record<string, string | undefined> | undefined;
    if (!entry) return false;
    return fields.some((f) => Boolean(entry[f.key]?.trim()));
  }).length;

  function updateField(locale: TranslationLocale, fieldKey: keyof T & string, nextText: string) {
    const prevEntry = (currentMap[locale] || {}) as Record<string, string | undefined>;
    onChange({
      ...currentMap,
      [locale]: {
        ...prevEntry,
        [fieldKey]: nextText,
      } as T,
    });
  }

  const activeEntry = (currentMap[activeLocale] || {}) as Record<string, string | undefined>;
  const isRtl = activeLocale === 'ar';

  return (
    <div className="border border-[#272730] bg-[#111115]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#191920] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Languages className="w-4 h-4 text-[#C8A97E] shrink-0" />
          <span className="text-xs font-medium text-[#F4F3EF] truncate">{title}</span>
          {filledCount > 0 && (
            <span className="text-[10px] font-mono text-[#C8A97E] border border-[#C8A97E]/40 px-1.5 py-0.5 shrink-0">
              {filledCount}/6
            </span>
          )}
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#9A98A3] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#9A98A3] shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 pt-2 border-t border-[#272730] space-y-3">
          <p className="text-[11px] text-[#9A98A3]">
            Si dejas un idioma vacío, la web usará la traducción por defecto (si existe) o el texto en español.
          </p>

          <div className="flex flex-wrap gap-1.5">
            {TRANSLATION_LOCALES.map((loc) => {
              const entry = currentMap[loc.code] as Record<string, string | undefined> | undefined;
              const hasAny = entry && fields.some((f) => Boolean(entry[f.key]?.trim()));
              const active = activeLocale === loc.code;
              return (
                <button
                  key={loc.code}
                  type="button"
                  onClick={() => setActiveLocale(loc.code)}
                  className={`px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#C8A97E] bg-[#C8A97E]/15 text-[#C8A97E]'
                      : hasAny
                        ? 'border-[#3B3B4A] bg-[#18181F] text-[#F4F3EF]'
                        : 'border-[#272730] bg-[#0E0E10] text-[#9A98A3] hover:text-[#F4F3EF]'
                  }`}
                >
                  {loc.label}
                  {hasAny ? ' •' : ''}
                </button>
              );
            })}
          </div>

          <div className="space-y-3 pt-1" dir={isRtl ? 'rtl' : 'ltr'}>
            {fields.map((field) => {
              const val = activeEntry[field.key] || '';
              const locName =
                TRANSLATION_LOCALES.find((l) => l.code === activeLocale)?.name || activeLocale;
              return (
                <div key={field.key}>
                  <label className="block text-[11px] text-[#A9A7B2] mb-1">
                    {field.label} ({locName})
                  </label>
                  {field.multiline ? (
                    <textarea
                      rows={field.rows ?? 2}
                      value={val}
                      onChange={(e) => updateField(activeLocale, field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs text-[#F4F3EF] placeholder:text-[#63616E] focus:outline-none focus:border-[#C8A97E]"
                    />
                  ) : (
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => updateField(activeLocale, field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs text-[#F4F3EF] placeholder:text-[#63616E] focus:outline-none focus:border-[#C8A97E]"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
