import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { detectLocale, translate, type Locale, type MessageKey, type Translator } from './i18n';
import { I18nContext, type I18nValue } from './locale-context';

export function I18nProvider({ children }: { children: ReactNode }) {
  // Every fresh load follows the browser language; the toggle applies for the session.
  const [locale, setLocale] = useState<Locale>(detectLocale);

  const t = useCallback<Translator>(
    (key: MessageKey, params) => translate(locale, key, params),
    [locale],
  );

  const value = useMemo<I18nValue>(() => ({ locale, setLocale, t }), [locale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
