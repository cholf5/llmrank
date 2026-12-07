import type { CSSProperties } from 'react';
import type { Counts, LabMeta, Model } from '../lib/types';
import { fmtDate, fmtPrice, fmtTokens } from '../lib/format';
import { tierForScore } from '../lib/config';
import { useI18n } from '../lib/locale-context';

interface HeroProps {
  counts: Counts;
  top: Model | undefined;
  labs: Record<string, LabMeta>;
  onOpenDetail: (id: string) => void;
}

export function Hero({ counts, top, labs, onOpenDetail }: HeroProps) {
  const { locale, t } = useI18n();
  const lab = top ? labs[top.lab] : undefined;
  const tier = top ? tierForScore(top.score) : undefined;

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span />
            OPEN LLM LEADERBOARD
            <span />
          </p>
          <h1>
            {t('hero.titleLine1')}
            <br />
            <span className="grad-text">{t('hero.titleLine2')}</span>
          </h1>
          <p className="lede">
            {t('hero.ledeBefore')}
            <a href="https://models.dev" target="_blank" rel="noreferrer">
              models.dev
            </a>
            {t('hero.ledeAfter', { models: counts.models })}
          </p>
          <div className="hero-badges" aria-label={t('hero.featuresAria')}>
            <span>
              <i className="dot dot-cyan" />
              {t('hero.badgeSpec')}
            </span>
            <span>
              <i className="dot dot-violet" />
              {t('hero.badgeSwe')}
            </span>
            <span>
              <i className="dot dot-emerald" />
              {t('hero.badgeCompare')}
            </span>
          </div>
        </div>

        <aside
          className="champion-card"
          role="button"
          tabIndex={0}
          aria-label={
            top ? t('hero.championAria', { name: top.name }) : t('hero.championAriaEmpty')
          }
          onClick={() => top && onOpenDetail(top.id)}
          onKeyDown={(event) => {
            if (top && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault();
              onOpenDetail(top.id);
            }
          }}
        >
          <div className="champion-glow" aria-hidden="true" />
          <div className="champion-head">
            <span className="champion-tag">
              <span className="crown">♛</span> {t('hero.championTag')}
            </span>
            <span className="champion-rank">#1</span>
          </div>
          {top && lab && tier ? (
            <>
              <div className="champion-lab" style={{ '--lab': lab.color } as CSSProperties}>
                <i className="lab-dot" />
                <b>{lab.name}</b>
                <span>·</span>
                <span>{top.family || t('common.general')}</span>
              </div>
              <h2>{top.name}</h2>
              <p>{top.desc || t('hero.championDesc')}</p>
              <div className="champion-score-row">
                <div className="champion-score">
                  <strong>{top.score.toFixed(1)}</strong>
                  <span>{t('hero.specIndex')}</span>
                </div>
                <div className="champion-mini">
                  <div>
                    <span>{t('hero.context')}</span>
                    <b>{fmtTokens(top.ctx)}</b>
                  </div>
                  <div>
                    <span>{t('hero.inputOutput')}</span>
                    <b>
                      {fmtPrice(top.costIn, locale)} / {fmtPrice(top.costOut, locale)}
                    </b>
                  </div>
                  <div>
                    <span>{t('hero.providers')}</span>
                    <b>{top.providers}</b>
                  </div>
                </div>
              </div>
              <div className="champion-bar">
                <i style={{ width: `${Math.min(100, top.score)}%` }} />
              </div>
              <div className="champion-foot">
                <span>
                  {t('hero.released')} <b>{fmtDate(top.release, locale)}</b> ·{' '}
                  {top.open ? t('common.openWeights') : t('common.closed')}
                </span>
                <span>
                  {tier.id} · {t(tier.labelKey)} · {t('hero.viewDetail')}
                </span>
              </div>
            </>
          ) : (
            <p>{t('hero.loading')}</p>
          )}
        </aside>
      </section>

      <section className="stat-strip" aria-label={t('hero.overviewAria')}>
        <div className="stat">
          <span className="stat-label">{t('hero.statModels')}</span>
          <strong>{counts.models}</strong>
          <small>{t('hero.statModelsSub')}</small>
        </div>
        <div className="stat">
          <span className="stat-label">{t('hero.statLabs')}</span>
          <strong>{counts.labs}</strong>
          <small>{t('hero.statLabsSub')}</small>
        </div>
        <div className="stat">
          <span className="stat-label">{t('hero.statProviders')}</span>
          <strong>{counts.providers}</strong>
          <small>{t('hero.statProvidersSub')}</small>
        </div>
        <div className="stat">
          <span className="stat-label">{t('hero.statContext')}</span>
          <strong>{fmtTokens(counts.longestContext)}</strong>
          <small>{t('hero.statContextSub')}</small>
        </div>
      </section>
    </>
  );
}
