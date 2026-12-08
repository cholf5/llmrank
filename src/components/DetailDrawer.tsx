import { useRef, type CSSProperties } from 'react';
import type { Model } from '../lib/types';
import type { MessageKey } from '../lib/i18n';
import {
  BENCHMARKS,
  BENCHMARK_COUNT,
  LABS,
  arenaEntryFor,
  breakdownFor,
  coverageFor,
  scoreFor,
} from '../data';
import { AGENT_VIEW_TITLE_KEYS, BENCHMARK_CATEGORIES, CAPS, tierForScore, type AgentView } from '../lib/config';
import { fmtBenchmark, fmtDateFull, fmtKnowledge, fmtPrice, fmtTokens, fmtX } from '../lib/format';
import { useFocusTrap } from '../lib/useFocusTrap';
import { useI18n } from '../lib/locale-context';
import { Icon } from './Icon';

const PART_META: Array<[keyof Model['parts'], MessageKey, number]> = [
  ['ctx', 'part.ctx', 30.8],
  ['out', 'part.out', 15.4],
  ['recency', 'part.recency', 12.8],
  ['caps', 'part.caps', 30.8],
  ['knowledge', 'part.knowledge', 5.1],
  ['ecosystem', 'part.ecosystem', 5.1],
];

export function DetailDrawer({
  model,
  benchmarkId,
  agentView,
  selected,
  onToggleSelect,
  onClose,
}: {
  model: Model;
  benchmarkId?: string;
  agentView?: AgentView;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onClose: () => void;
}) {
  const { locale, t } = useI18n();
  const drawerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(drawerRef);
  const lab = LABS[model.lab] ?? { name: model.lab, code: '?', color: '#94a3b8' };
  const tier = tierForScore(model.score);
  const covered = coverageFor(model);
  const agentEntry = arenaEntryFor(model, 'lmarena-agent');
  const activeBenchmark = benchmarkId
    ? BENCHMARKS.benchmarks.find((benchmark) => benchmark.id === benchmarkId)
    : undefined;
  const measured = activeBenchmark ? scoreFor(model, activeBenchmark.id) : null;
  const agentViewScore =
    agentView && agentView !== 'overall'
      ? breakdownFor(model, 'lmarena-agent')?.[agentView] ?? null
      : null;
  const headlineScore = agentViewScore ?? measured;
  const headlineValue =
    headlineScore != null && activeBenchmark
      ? fmtBenchmark(headlineScore, activeBenchmark.unit)
      : model.score.toFixed(1);
  const headlineLabel =
    agentViewScore != null && agentView
      ? t(AGENT_VIEW_TITLE_KEYS[agentView])
      : measured != null && activeBenchmark
        ? activeBenchmark.name
        : t('detail.specIndex');
  // Match the ladder tags so beta/alpha are translated, not leaked as raw
  // upstream status strings.
  const statusLabel =
    model.status === 'beta'
      ? t('ladder.beta')
      : model.status === 'alpha'
        ? t('ladder.alpha')
        : model.status || t('detail.ga');
  const path = String(model.path || model.canonical || model.id)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  const item = (label: string, value: string) => (
    <div className="detail-item">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );

  return (
    <div className="drawer-layer" role="presentation">
      <div className="modal-backdrop" onClick={onClose} />
      <div
        ref={drawerRef}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detailTitle"
        tabIndex={-1}
      >
        <button
          className="icon-btn drawer-close"
          type="button"
          onClick={onClose}
          aria-label={t('detail.close')}
        >
          <Icon name="x" />
        </button>

        <div className="detail-kicker">
          <span className="lab-badge" style={{ '--lab': lab.color } as CSSProperties}>
            {lab.code}
          </span>
          <span>
            <b>{lab.name}</b> · {statusLabel} ·{' '}
            {model.family || t('common.general')}
            {model.variant ? ` · ${t('detail.variant')}: ${model.variant}` : ''}
          </span>
        </div>
        <h2 className="detail-title" id="detailTitle">
          {model.name}
        </h2>
        <p className="detail-desc">{model.desc || '—'}</p>

        <div className="detail-scores">
          <div>
            <div className="detail-score">{headlineValue}</div>
            <div className="detail-score-label">{headlineLabel}</div>
          </div>
          {measured == null && (
            <span className="detail-tier" style={{ '--tier': tier.color } as CSSProperties}>
              {tier.id} · {t(tier.labelKey)}
            </span>
          )}
        </div>
        <p className="detail-quick">
          {t('detail.value')}{' '}
          <b>{model.value == null ? t('value.unranked') : model.value.toFixed(1)}</b>
          {model.valueX != null ? ` · ×${fmtX(model.valueX)}` : ''} · {t('ladder.providers')}{' '}
          <b>{model.providers}</b> · {model.open ? t('common.openWeights') : t('common.closed')}
          {agentEntry?.cost != null
            ? ` · ${t('detail.costPerTask')} ${fmtPrice(agentEntry.cost, locale)}`
            : ''}
        </p>

        <div className="detail-section">
          <h3>{t('detail.sectionParts')}</h3>
          <div className="score-parts">
            {PART_META.map(([key, labelKey, max]) => {
              const value = Number(model.parts[key] || 0);
              return (
                <div className="score-part" key={key}>
                  <span>{t(labelKey)}</span>
                  <div className="sp-track">
                    <i style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
                  </div>
                  <b>{value.toFixed(1)}</b>
                </div>
              );
            })}
          </div>
        </div>

        <div className="detail-section">
          <h3>{t('detail.sectionSpecs')}</h3>
          <div className="detail-grid">
            {item(t('spec.context'), fmtTokens(model.ctx))}
            {item(t('spec.maxOutput'), fmtTokens(model.out))}
            {item(t('spec.priceIn'), fmtPrice(model.costIn, locale))}
            {item(t('spec.priceOut'), fmtPrice(model.costOut, locale))}
            {item(t('spec.blend'), fmtPrice(model.blend, locale))}
            {item(t('spec.cache'), fmtPrice(model.costCache, locale))}
            {item(t('spec.providers'), String(model.providers))}
            {item(t('spec.knowledge'), fmtKnowledge(model.knowledge))}
            {item(t('spec.release'), fmtDateFull(model.release))}
            {item(t('spec.updated'), fmtDateFull(model.updated))}
          </div>
        </div>

        <div className="detail-section">
          <h3>
            {t('detail.sectionBench')}
            <span className="bench-coverage">
              {t('detail.benchCoverage', { n: covered, total: BENCHMARK_COUNT })}
            </span>
          </h3>
          <div className="bench-list">
            {BENCHMARKS.benchmarks.map((benchmark) => {
              const value = scoreFor(model, benchmark.id);
              const state =
                value == null ? (benchmark.coverage === 'pending' ? 'pending' : 'missing') : '';
              const categories = BENCHMARK_CATEGORIES[benchmark.id] ?? [];
              const breakdown =
                categories.length > 0 ? breakdownFor(model, benchmark.id) : null;
              return (
                <div className="bench-item" key={benchmark.id}>
                  <div className="bench-row">
                    <div className="bench-main">
                      <b>{benchmark.name}</b>
                      <span>
                        {benchmark.source}
                        {benchmark.updated ? ` · ${benchmark.updated}` : ''}
                      </span>
                    </div>
                    <div className={`bench-value ${state}`}>
                      {value != null
                        ? fmtBenchmark(value, benchmark.unit)
                        : benchmark.coverage === 'pending'
                          ? t('detail.benchPending')
                          : t('detail.benchMissing')}
                    </div>
                  </div>
                  {value != null && breakdown && Object.keys(breakdown).length > 0 && (
                    <div className="bench-breakdown">
                      <span className="bench-breakdown-label">
                        {benchmark.name} · {t('detail.benchBreakdown')}
                      </span>
                      {categories.map((category) => {
                        const categoryValue = breakdown[category.id];
                        if (categoryValue == null) return null;
                        return (
                          <span className="bench-cat" key={category.id}>
                            <em>{t(category.labelKey)}</em>
                            <b>{Math.round(categoryValue)}</b>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="detail-note">{t('detail.benchNote')}</p>
        </div>

        <div className="detail-section">
          <h3>{t('detail.sectionCaps')}</h3>
          <div className="detail-chips">
            {CAPS.map((cap) => (
              <span className={`detail-chip ${model[cap.key] ? 'on' : ''}`} key={cap.key}>
                <Icon name={cap.icon} size={12} />
                {t(cap.labelKey)}
              </span>
            ))}
            <span className={`detail-chip ${model.open ? 'on' : ''}`}>
              <Icon name={model.open ? 'unlock' : 'lock'} size={12} />
              {model.open ? t('common.openWeights') : t('common.closed')}
            </span>
          </div>
          <div className="detail-chips" style={{ marginTop: 8 }}>
            {model.modalities.map((modality) => (
              <span className="detail-chip on" key={modality}>
                {modality}
              </span>
            ))}
          </div>
          <div className="detail-chips" style={{ marginTop: 8 }}>
            {model.outModalities.map((modality) => (
              <span className="detail-chip on" key={modality}>
                {modality}
              </span>
            ))}
          </div>
          {model.reasoningOptions.length > 0 && (
            <div className="detail-chips" style={{ marginTop: 8 }}>
              {model.reasoningOptions.map((option) => (
                <span className="detail-chip on" key={option}>
                  {option}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="detail-actions">
          <button className="primary-btn" type="button" onClick={() => onToggleSelect(model.id)}>
            <Icon name={selected ? 'check' : 'plus'} />
            {selected ? t('ladder.remove') : t('ladder.add')}
          </button>
          <a
            className="ghost-btn"
            href={`https://models.dev/models/${path}`}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="external" />
            models.dev
          </a>
        </div>
        <p className="detail-note">
          {model.repProviderName && model.blend != null
            ? t('detail.repNote', { provider: model.repProviderName })
            : t('detail.repNoteUnpriced')}
        </p>
      </div>
    </div>
  );
}
