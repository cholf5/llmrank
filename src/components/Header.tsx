import { useI18n } from '../lib/locale-context';
import type { Locale } from '../lib/i18n';
import { REPO_URL } from '../lib/links';
import { Icon } from './Icon';

const LOCALE_LABELS: Array<[Locale, string]> = [
  ['zh', '中文'],
  ['en', 'EN'],
];

export function Header({ asOf, onAbout }: { asOf: string; onAbout: () => void }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <a className="brand" href="./" aria-label={t('header.home')}>
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 44 44" fill="none">
              <rect x="7" y="26" width="8" height="11" rx="2.5" fill="currentColor" opacity=".38" />
              <rect
                x="18"
                y="18"
                width="8"
                height="19"
                rx="2.5"
                fill="currentColor"
                opacity=".68"
              />
              <rect x="29" y="8" width="8" height="29" rx="2.5" fill="currentColor" />
              <path
                d="M9 20.5 20 12l11-5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity=".45"
              />
            </svg>
          </span>
          <span className="brand-copy">
            <strong>LLM Rank</strong>
            <small>{t('header.brandSub')}</small>
          </span>
        </a>

        <div className="header-right">
          <span className="source-pill">
            <span className="live-dot" />
            models.dev
            <span className="sep">·</span>
            <span>{asOf.replace(/-/g, '.')}</span>
          </span>
          <div className="lang-switch" role="group" aria-label={t('header.language')}>
            {LOCALE_LABELS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={locale === value}
                onClick={() => setLocale(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <a
            className="ghost-btn gh-link"
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label={t('header.repo')}
            title={t('header.repo')}
          >
            <span className="btn-icon">
              <Icon name="github" />
            </span>
            <span className="ghost-label">GitHub</span>
          </a>
          <button
            className="ghost-btn"
            id="aboutBtn"
            type="button"
            onClick={onAbout}
            aria-label={t('header.about')}
          >
            <span className="btn-icon">
              <Icon name="info" />
            </span>
            {t('header.about')}
          </button>
        </div>
      </div>
    </header>
  );
}
