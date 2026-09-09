/**
 * PHMDS i18n — minimal locale loader.
 *
 * Architecture decision: no external library (react-i18next, etc.) to avoid
 * adding bundle weight to what is a single-page landing. Translation is a
 * content task — locale JSON files are the single source of truth.
 *
 * Usage in components:
 *   const t = useLocale();
 *   <h1>{t.hero.headline}</h1>
 *
 * To add a new locale:
 *   1. Create src/i18n/<code>.json mirroring en.json keys exactly.
 *   2. Import it below and add to the LOCALES map.
 *   3. Ensure all CTA strings are reviewed by a native speaker before shipping.
 */

import en from './en.json';
import hi from './hi.json';
import kn from './kn.json';
import { useState } from 'react';

export type LocaleCode = 'en' | 'hi' | 'kn';

// TODO: Confirm pilot region language set with team before adding more locales.
// Current: EN (English), HI (Hindi / Devanagari), KN (Kannada).
export const SUPPORTED_LOCALES: { code: LocaleCode; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const LOCALES: Record<LocaleCode, any> = { en, hi, kn };

export type Strings = typeof en;

/**
 * Returns the string map for the given locale, falling back to English
 * for any missing keys (shallow merge — sufficient for stub locales).
 */
export function getStrings(locale: LocaleCode): Strings {
  if (locale === 'en') return en;
  // Shallow merge: use locale value if present, fall back to English.
  return { ...en, ...LOCALES[locale] } as Strings;
}

/**
 * Hook: returns [strings, currentLocale, setLocale].
 * Component example:
 *   const [t, locale, setLocale] = useLocale();
 */
export function useLocale(): [Strings, LocaleCode, (code: LocaleCode) => void] {
  const [locale, setLocale] = useState<LocaleCode>('en');
  return [getStrings(locale), locale, setLocale];
}
