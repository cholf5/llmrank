import type { CSSProperties } from 'react';
import type { LabMeta, Model } from '../lib/types';
import {
  CAPS,
  SCORE_TIERS,
  VALUE_TIERS,
  tierForMetric,
  type MetricDefinition,
  type MetricKey,
  type TierDefinition,
} from '../lib/config';
import { fmtPrice, fmtTokens, pricePair } from '../lib/format';
import { compareKey } from '../lib/selection';
import { useI18n } from '../lib/locale-context';
import { BENCHMARK_COUNT, coverageFor, scoreFor } from '../data';
import { Icon } from './Icon';

interface LadderProps {
  rows: Model[];
  ranks: Map<string, number>;
  metric: MetricKey;
  definition: MetricDefinition;
  dir: 1 | -1;
  selectedKeys: ReadonlySet<string>;
  labs: Record<string, LabMeta>;
  onToggleSelect: (id: string) => void;
  onOpenDetail: (id: string) => void;
  onResetFilters: () => void;
}

function TierHead({ tier, count }: { tier: TierDefinition; count: number }) {
  const { t } = useI18n();
  return (
    <div className="tier-head" style={{ '--tier': tier.color } as CSSProperties}>
      <div className="tier-id">{tier.id}</div>
      <div className="tier-label">
        {t(tier.labelKey)}
        <span>{t('ladder.tierCount', { count })}</span>
      </div>
      <div className="tier-line" aria-hidden="true" />
      <div className="tier-range">{tier.range}</div>
    </div>
  );
}

function CapIcons({ model }: { model: Model }) {
  const { t } = useI18n();
  return (
    <div className="caps-cell">
      {CAPS.map((cap) => {
        const on = Boolean(model[cap.key]);
        return (
          <span
            key={cap.key}
            className={`cap-icon ${on ? 'on' : ''}`}
            role="img"
            aria-label={`${t(cap.labelKey)}: ${on ? t('cap.stateOn') : t('cap.stateOff')}`}
            title={`${t(cap.labelKey)}: ${on ? t('cap.stateOn') : t('cap.stateOff')}`}
          >
            <Icon name={cap.icon} size={11} />
          </span>
        );
      })}
    </div>
  );
}

function ModelRow({
  model,
  rank,
  tier,
  metric,
  definition,
  labs,
  selected,
  onToggleSelect,
  onOpenDetail,
}: {
  model: Model;
  rank: number;
  tier: TierDefinition | null;
  metric: MetricKey;
  definition: MetricDefinition;
  labs: Record<string, LabMeta>;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onOpenDetail: (id: string) => void;
}) {
  const { locale, t } = useI18n();
  const lab = labs[model.lab] ?? { name: model.lab, code: '?', color: '#94a3b8' };
  const tierInfo = tier ?? tierForMetric(metric, model);
  const value = definition.get(model);
  const display = definition.format(value, model, locale);
  const pct = Math.max(1.5, Math.min(100, definition.bar(model) * 100));
  const barColor = lab.color;
  const extra =
    definition.extra?.(model, locale, t) ??
    (metric === 'score' && !tier && tierInfo ? tierInfo.id : '');
  const deepswe = scoreFor(model, 'deepswe-1.1');
  const coverage = coverageFor(model);

  return (
    <article
      className={`model-row ${selected ? 'selected' : ''}`}
      data-rank={rank}
      role="listitem"
      style={{ '--bar': barColor } as CSSProperties}
      onClick={() => onOpenDetail(model.id)}
    >
      <div className="rank" title={t('ladder.rankTitle')}>
        {String(rank).padStart(2, '0')}
      </div>

      <div className="row-ladder">
        <span className="ladder-fill" style={{ width: `${pct.toFixed(1)}%` }} aria-hidden="true" />
        <div className="row-content">
          <div className="model-main">
            <div className="model-title">
              <button
                className="model-name"
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onOpenDetail(model.id);
                }}
              >
                {model.name}
              </button>
              {model.open && <span className="tag open">{t('ladder.openTag')}</span>}
              {model.status === 'beta' && (
                <span className="tag beta">{t('ladder.beta')}</span>
              )}
              {model.status === 'alpha' && (
                <span className="tag beta">{t('ladder.alpha')}</span>
              )}
              {coverage > 0 && (
                <span
                  className="tag bench measured"
                  title={t('ladder.measuredTitle', { n: coverage, total: BENCHMARK_COUNT })}
                >
                  {t('ladder.measuredTag', { n: coverage, total: BENCHMARK_COUNT })}
                </span>
              )}
            </div>
            <div className="model-sub">
              <span className="lab-name" style={{ '--lab-text': lab.color } as CSSProperties}>
                <i className="lab-dot" aria-hidden="true" />
                {lab.name}
              </span>
              {model.family && (
                <>
                  <span>·</span>
                  <span>{model.family}</span>
                </>
              )}
              <span className="sub-provider-sep">·</span>
              <span className="sub-provider">{t('ladder.providerCount', { n: model.providers })}</span>
              {deepswe != null && definition.benchmarkId !== 'deepswe-1.1' && (
                <span className="tag bench" title={t('ladder.deepsweTitle')}>
                  DeepSWE {deepswe.toFixed(1)}
                </span>
              )}
            </div>
            <div className="mobile-stats">
              <span>
                {t('ladder.contextShort')} <b>{fmtTokens(model.ctx)}</b>
              </span>
              <span>
                {t('ladder.priceShort')}{' '}
                <b>
                  {fmtPrice(model.costIn, locale)} / {fmtPrice(model.costOut, locale)}
                </b>
              </span>
              <span>
                {t('ladder.providers')} <b>{model.providers}</b>
              </span>
            </div>
          </div>

          <div className="metric-cell">
            <span className="metric-value">{display}</span>
            {extra && <span className="metric-extra">{extra}</span>}
          </div>
        </div>
      </div>

      <div className="stat-cell ctx">
        <span>{t('ladder.context')}</span>
        <b>{fmtTokens(model.ctx)}</b>
      </div>
      <div className="stat-cell price-cell">
        <span>{t('ladder.pricePerM')}</span>
        <b>{pricePair(model, locale)}</b>
      </div>

      <CapIcons model={model} />

      <button
        className="add-btn"
        type="button"
        aria-pressed={selected}
        aria-label={
          selected
            ? t('ladder.removeNamed', { name: model.name })
            : t('ladder.addNamed', { name: model.name })
        }
        title={
          selected
            ? t('ladder.removeNamed', { name: model.name })
            : t('ladder.addNamed', { name: model.name })
        }
        onClick={(event) => {
          event.stopPropagation();
          onToggleSelect(model.id);
        }}
      >
        <Icon name={selected ? 'check' : 'plus'} />
      </button>
    </article>
  );
}

export function Ladder({
  rows,
  ranks,
  metric,
  definition,
  dir,
  selectedKeys,
  labs,
  onToggleSelect,
  onOpenDetail,
  onResetFilters,
}: LadderProps) {
  const { t } = useI18n();

  if (rows.length === 0) {
    return (
      <div className="empty-state" id="ladder">
        <div className="empty-icon">
          <Icon name="search" size={22} />
        </div>
        <h3>{t('ladder.emptyTitle')}</h3>
        <p>{t('ladder.emptyBody')}</p>
        <button className="primary-btn" type="button" onClick={onResetFilters}>
          {t('ladder.resetFilters')}
        </button>
      </div>
    );
  }

  const tiered = Boolean(definition.tiered) && dir === -1;

  if (!tiered) {
    return (
      <div className="ladder" role="list" id="ladder">
        {rows.map((model, index) => (
          <ModelRow
            key={model.id}
            model={model}
            rank={ranks.get(model.id) ?? index + 1}
            tier={null}
            metric={metric}
            definition={definition}
            labs={labs}
            selected={selectedKeys.has(compareKey(model))}
            onToggleSelect={onToggleSelect}
            onOpenDetail={onOpenDetail}
          />
        ))}
      </div>
    );
  }

  const tiers = metric === 'score' ? SCORE_TIERS : VALUE_TIERS;
  const groups = tiers
    .map((tier) => ({
      tier,
      models: rows.filter((model) => tierForMetric(metric, model) === tier),
    }))
    .filter((group) => group.models.length > 0);
  const starts = groups.map((_, index) =>
    groups.slice(0, index).reduce((total, group) => total + group.models.length, 0),
  );

  return (
    <div className="ladder" role="list" id="ladder">
      {groups.map((group, groupIndex) => (
        <div className="tier-group" key={group.tier.id}>
          <TierHead tier={group.tier} count={group.models.length} />
          {group.models.map((model, modelIndex) => (
            <ModelRow
              key={model.id}
              model={model}
              rank={ranks.get(model.id) ?? starts[groupIndex] + modelIndex + 1}
              tier={group.tier}
              metric={metric}
              definition={definition}
              labs={labs}
              selected={selectedKeys.has(compareKey(model))}
              onToggleSelect={onToggleSelect}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
