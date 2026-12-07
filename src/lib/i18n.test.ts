import { describe, expect, it } from 'vitest';
import { MESSAGES, localeFromLanguages, translate, type MessageKey } from './i18n';

const keys = Object.keys(MESSAGES.zh) as MessageKey[];

describe('i18n dictionary', () => {
  it('defines the same keys in every locale', () => {
    expect(Object.keys(MESSAGES.en).sort()).toEqual([...keys].sort());
  });

  it('has no empty messages', () => {
    for (const locale of ['zh', 'en'] as const) {
      for (const key of keys) {
        expect(MESSAGES[locale][key].trim(), `${locale}:${key}`).not.toBe('');
      }
    }
  });

  it('keeps the same placeholders in both locales', () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const key of keys) {
      expect(placeholders(MESSAGES.en[key]), key).toEqual(placeholders(MESSAGES.zh[key]));
    }
  });

  it('interpolates named parameters', () => {
    expect(translate('zh', 'tray.needMore', { n: 2 })).toBe('再选 2 个');
    expect(translate('en', 'tray.needMore', { n: 2 })).toBe('Select 2 more');
    expect(translate('en', 'common.remove', { name: 'GPT-5' })).toBe('Remove GPT-5');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(translate('en', 'tray.needMore', { other: 1 })).toBe('Select {n} more');
  });
});

describe('browser locale', () => {
  it('picks the first supported language from the preference list', () => {
    expect(localeFromLanguages(['zh-CN', 'en-US'])).toBe('zh');
    expect(localeFromLanguages(['en-US', 'zh-CN'])).toBe('en');
    expect(localeFromLanguages(['zh-TW'])).toBe('zh');
    expect(localeFromLanguages(['en-GB'])).toBe('en');
  });

  it('skips unsupported languages and falls back to English', () => {
    expect(localeFromLanguages(['fr-FR', 'de-DE', 'zh-CN'])).toBe('zh');
    expect(localeFromLanguages(['fr-FR', 'de-DE'])).toBe('en');
    expect(localeFromLanguages([])).toBe('en');
  });
});
