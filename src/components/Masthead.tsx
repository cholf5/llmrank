import type { Counts } from '../lib/types';
import { fmtTokens } from '../lib/format';
import { useI18n } from '../lib/locale-context';

export function Masthead({ counts }: { counts: Counts }) {
  const { t } = useI18n();

  return (
    <section className="masthead" aria-labelledby="masthead-title">
      <div className="masthead-main">
        <p className="masthead-kicker">{t('masthead.kicker')}</p>
        <h1 id="masthead-title">{t('masthead.title')}</h1>
        <p className="masthead-lede">
          {t('masthead.ledeBefore', { models: counts.models })}
          <a href="https://models.dev" target="_blank" rel="noreferrer">
            models.dev
          </a>
          {t('masthead.ledeAfter')}
        </p>
      </div>

      <div className="masthead-stats" aria-label={t('stat.aria')}>
        <div>
          <span>{t('stat.models')}</span>
          <strong>{counts.models}</strong>
          <small>{t('stat.modelsSub')}</small>
        </div>
        <div>
          <span>{t('stat.labs')}</span>
          <strong>{counts.labs}</strong>
          <small>{t('stat.labsSub')}</small>
        </div>
        <div>
          <span>{t('stat.providers')}</span>
          <strong>{counts.providers}</strong>
          <small>{t('stat.providersSub')}</small>
        </div>
        <div>
          <span>{t('stat.context')}</span>
          <strong>{fmtTokens(counts.longestContext)}</strong>
          <small>{t('stat.contextSub')}</small>
        </div>
      </div>
    </section>
  );
}
