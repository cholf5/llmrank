import { useRef } from 'react';
import type { Counts } from '../lib/types';
import type { MessageKey } from '../lib/i18n';
import { BENCHMARKS } from '../data';
import { WEIGHTS } from '../lib/config';
import { useFocusTrap } from '../lib/useFocusTrap';
import { useI18n } from '../lib/locale-context';
import { REPO_NAME, REPO_URL } from '../lib/links';
import { Icon } from './Icon';

const BENCHMARK_DESCRIPTIONS: Record<string, MessageKey> = {
  'lmarena-agent': 'bench.lmarena-agent.description',
  'deepswe-1.1': 'bench.deepswe-1.1.description',
  'swe-bench-verified': 'bench.swe-bench-verified.description',
  'lmarena-elo': 'bench.lmarena-elo.description',
  livebench: 'bench.livebench.description',
  bfcl: 'bench.bfcl.description',
};

const READ_ITEMS: Array<[MessageKey, MessageKey]> = [
  ['about.read.1.title', 'about.read.1.body'],
  ['about.read.2.title', 'about.read.2.body'],
  ['about.read.3.title', 'about.read.3.body'],
  ['about.read.4.title', 'about.read.4.body'],
  ['about.read.5.title', 'about.read.5.body'],
];

const MAX_WEIGHT = Math.max(...WEIGHTS.map(([, weight]) => weight));

export function AboutModal({
  asOf,
  counts,
  onClose,
}: {
  asOf: string;
  counts: Counts;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(panelRef);

  const coverageKey = (coverage: string): MessageKey =>
    coverage === 'partial'
      ? 'coverage.partial'
      : coverage === 'pending'
        ? 'coverage.pending'
        : 'coverage.complete';

  return (
    <div className="modal-layer" role="presentation">
      <div className="modal-backdrop" onClick={onClose} />
      <div
        ref={panelRef}
        className="modal-panel about-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="aboutTitle"
        tabIndex={-1}
      >
        <header className="modal-head">
          <div>
            <p className="eyebrow">{t('about.eyebrow')}</p>
            <h2 id="aboutTitle">{t('about.title')}</h2>
          </div>
          <button
            className="icon-btn close-btn"
            type="button"
            onClick={onClose}
            aria-label={t('about.close')}
          >
            <Icon name="x" />
          </button>
        </header>

        <div className="about-body">
          <section>
            <h3>{t('about.sourceTitle')}</h3>
            <p>
              {t('about.sourceBodyBefore')}
              <a href="https://models.dev" target="_blank" rel="noreferrer">
                models.dev
              </a>
              {t('about.sourceBodyAfter')}
            </p>
            <p>
              {t('about.sourceSnapshot', {
                asOf,
                models: counts.models,
                labs: counts.labs,
                providers: counts.providers,
              })}
            </p>
          </section>

          <section>
            <h3>{t('about.benchTitle')}</h3>
            <p>{t('about.benchBody')}</p>
            <ul className="about-list">
              {BENCHMARKS.benchmarks.map((benchmark) => {
                const descriptionKey = BENCHMARK_DESCRIPTIONS[benchmark.id];
                const entries = BENCHMARKS.entries?.[benchmark.id];
                const count = entries
                  ? Object.keys(entries).length
                  : Object.values(BENCHMARKS.scores).filter(
                      (scores) => typeof scores[benchmark.id] === 'number',
                    ).length;
                const countLabel = entries
                  ? t('about.benchCount', { count })
                  : t('ladder.tierCount', { count });
                return (
                  <li key={benchmark.id}>
                    <b>{benchmark.name}</b> · {countLabel} ·{' '}
                    {benchmark.source} · {t(coverageKey(benchmark.coverage))}
                    <br />
                    <span className="fine-print">
                      {descriptionKey ? t(descriptionKey) : benchmark.description}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="fine-print">{t('about.benchFine')}</p>
          </section>

          <section>
            <h3>{t('about.indexTitle')}</h3>
            <p>{t('about.indexBody')}</p>
            <div className="weight-list">
              {WEIGHTS.map(([labelKey, weight]) => (
                <div className="weight-row" key={labelKey}>
                  <span>{t(labelKey)}</span>
                  <div className="weight-track">
                    <i style={{ width: `${(weight / MAX_WEIGHT) * 100}%` }} />
                  </div>
                  <b>{weight}%</b>
                </div>
              ))}
            </div>
            <p className="fine-print">{t('about.indexFine')}</p>
          </section>

          <section>
            <h3>{t('about.valueTitle')}</h3>
            <p>{t('about.valueBody')}</p>
          </section>

          <section>
            <h3>{t('about.updateTitle')}</h3>
            <p>
              {t('about.updateBefore')}
              <code>src/data/models.json</code>
              {t('about.updateBetween')}
              <code>src/data/benchmarks.json</code>
              {t('about.updateAfter')}
            </p>
          </section>

          <section>
            <h3>{t('about.readTitle')}</h3>
            <ul className="about-list">
              {READ_ITEMS.map(([titleKey, bodyKey]) => (
                <li key={titleKey}>
                  <b>{t(titleKey)}</b>
                  {t('common.colon')}
                  {t(bodyKey)}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3>{t('about.repoTitle')}</h3>
            <p>
              {t('about.repoBody')}{' '}
              <a href={REPO_URL} target="_blank" rel="noreferrer">
                {REPO_NAME}
                <Icon name="github" />
              </a>
            </p>
          </section>

          <div className="about-foot">
            <span>
              {t('about.updated')}
              {t('common.colon')}
              <b>{asOf}</b>
            </span>
            <a className="primary-btn" href="https://models.dev" target="_blank" rel="noreferrer">
              {t('about.visit')}
              <Icon name="external" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
