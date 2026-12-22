import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Languages } from 'lucide-react';
import { interfaceCopy } from './interface-copy';
import './language.css';

export const languages = {
  en: 'English',
  tr: 'Türkçe',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
} as const;
export type Language = keyof typeof languages;
type Values = Record<string, string | number>;
type CatalogCopy = Readonly<Record<string, string>>;
const languageKey = 'chessmahal.language.v1';
const languageCodes = Object.keys(languages) as Language[];
const copyColumn = { tr: 0, de: 1, es: 2, fr: 3 } as const;
const catalogLoaders = import.meta.glob<CatalogCopy>('../domain/catalog-copy/*.json', {
  import: 'default',
});
const englishLocale = { language: 'en' as Language, catalog: {} as CatalogCopy };

function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(languageKey);
    return languageCodes.find((code) => code === saved) ?? 'en';
  } catch {
    return 'en';
  }
}

function translate(language: Language, catalog: CatalogCopy, source: string, values?: Values) {
  const copy =
    language === 'en'
      ? source
      : (interfaceCopy[source]?.[copyColumn[language]] ??
        (Object.hasOwn(catalog, source) ? catalog[source] : source));
  return values
    ? copy.replace(/\{(\w+)\}/g, (token, key: string) => String(values[key] ?? token))
    : copy;
}

const LanguageContext = createContext<{
  language: Language;
  selectedLanguage: Language;
  chooseLanguage: (language: Language) => void;
  t: (source: string, values?: Values) => string;
}>({
  language: 'en',
  selectedLanguage: 'en',
  chooseLanguage: () => {},
  t: (source, values) => translate('en', englishLocale.catalog, source, values),
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [selectedLanguage, setLanguage] = useState(readLanguage);
  const [locale, setLocale] = useState<typeof englishLocale | null>(() =>
    readLanguage() === 'en' ? englishLocale : null,
  );
  useEffect(() => {
    if (selectedLanguage === 'en') {
      setLocale(englishLocale);
      return;
    }
    let current = true;
    const load = catalogLoaders[`../domain/catalog-copy/${selectedLanguage}.json`];
    if (!load) {
      setLanguage('en');
      return;
    }
    void load()
      .then((catalog) => {
        if (current) setLocale({ language: selectedLanguage, catalog });
      })
      .catch(() => {
        if (current) setLanguage('en');
      });
    return () => {
      current = false;
    };
  }, [selectedLanguage]);
  useEffect(() => {
    if (!locale || locale.language !== selectedLanguage) return;
    document.documentElement.lang = locale.language;
    document.title = translate(
      locale.language,
      locale.catalog,
      'ChessMahal — A stronger game starts here',
    );
    try {
      localStorage.setItem(languageKey, locale.language);
    } catch {
      // The current session can still change language.
    }
  }, [locale, selectedLanguage]);
  if (!locale) return null;
  const { language, catalog } = locale;
  return (
    <LanguageContext.Provider
      value={{
        language,
        selectedLanguage,
        chooseLanguage: setLanguage,
        t: (source, values) => translate(language, catalog, source, values),
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguagePicker() {
  const { language, selectedLanguage, chooseLanguage, t } = useLanguage();
  return (
    <label
      className="language-picker"
      title={t('Language')}
      onClick={(event) => event.stopPropagation()}
    >
      <Languages size={17} aria-hidden="true" />
      <select
        aria-label={t('Language')}
        aria-busy={selectedLanguage !== language}
        value={selectedLanguage}
        onChange={(event) => {
          const selected = languageCodes.find((code) => code === event.target.value);
          if (selected) chooseLanguage(selected);
        }}
      >
        {languageCodes.map((code) => (
          <option lang={code} key={code} value={code}>
            {languages[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
