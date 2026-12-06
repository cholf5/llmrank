import type { CSSProperties } from 'react';
import type { LabMeta, Model } from '../lib/types';
import {
  CAPS,
  METRICS,
  SCORE_TIERS,
  VALUE_TIERS,
  tierForMetric,
  type MetricKey,
  type TierDefinition,
} from '../lib/config';
import { fmtPrice, fmtTokens, pricePair } from '../lib/format';
import { DEEPSWE_SCORES } from '../data';
import { Icon } from './Icon';

interface LadderProps {
  rows: Model[];
  metric: MetricKey;
  dir: 1 | -1;
  selected: string[];
  labs: Record<string, LabMeta>;
  onToggleSelect: (id: string) => void;
  onOpenDetail: (id: string) => void;
  onResetFilters: () => void;
}

function TierHead({ tier, count }: { tier: TierDefinition; count: number }) {
  return (
    <div className="tier-head" style={{ '--tier': tier.color } as CSSProperties}>
      <div className="tier-id">{tier.id}</div>
      <div className="tier-label">
        {tier.label}
        <span>{count} 个模型</span>
      </div>
      <div className="tier-line" />
      <div className="tier-range">{tier.range}</div>
    </div>
  );
}

function CapIcons({ model }: { model: Model }) {
  return (
    <div className="caps-cell">
      {CAPS.map((cap) => {
        const on = Boolean(model[cap.key]);
        return (
          <span
            key={cap.key}
            className={`cap-icon ${on ? 'on' : ''}`}
            style={{ '--cap-color': cap.color } as CSSProperties}
            title={`${cap.label}${on ? '：支持' : '：不支持'}`}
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
  labs,
  selected,
  onToggleSelect,
  onOpenDetail,
}: {
  model: Model;
  rank: number;
  tier: TierDefinition | null;
  metric: MetricKey;
  labs: Record<string, LabMeta>;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onOpenDetail: (id: string) => void;
}) {
  const lab = labs[model.lab] ?? { name: model.lab, code: '?', color: '#94a3b8' };
  const definition = METRICS[metric];
  const tierInfo = tier ?? tierForMetric(metric, model);
  const value = definition.get(model);
  const display = definition.format(value, model);
  const pct = Math.max(0, Math.min(100, definition.bar(model) * 100));
  const barColor = tierInfo?.color ?? lab.color;
  const extra = definition.extra?.(model) ?? (metric === 'score' && !tier && tierInfo ? tierInfo.id : '');
  const deepswe = DEEPSWE_SCORES[model.id];

  return (
    <article
      className={`model-row ${selected ? 'selected' : ''}`}
      data-rank={rank}
      role="listitem"
      onClick={() => onOpenDetail(model.id)}
    >
      <div className="rank">{String(rank).padStart(2, '0')}</div>
      <div className="lab-badge" style={{ '--lab': lab.color } as CSSProperties} title={lab.name}>
        {lab.code}
      </div>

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
          {model.open && <span className="tag open">开源</span>}
          {model.status === 'beta' && <span className="tag beta">Beta</span>}
          {model.status === 'alpha' && <span className="tag beta">Alpha</span>}
        </div>
        <div className="model-sub">
          <span className="lab-name" style={{ '--lab-text': lab.color } as CSSProperties}>
            {lab.name}
          </span>
          {model.family && (
            <>
              <span>·</span>
              <span>{model.family}</span>
            </>
          )}
          <span>·</span>
          <span>{model.providers} 个渠道</span>
          {deepswe != null && metric !== 'deepswe' && (
            <span className="tag bench" title="DeepSWE v1.1：长链路调试基准">
              DeepSWE {deepswe.toFixed(1)}
            </span>
          )}
        </div>
      </div>

      <div className="metric-cell">
        <div className="metric-top">
          <span className="metric-value">{display}</span>
          {extra && <span className="metric-extra">{extra}</span>}
        </div>
        <div className="bar">
          <i
            style={{
              width: `${pct.toFixed(1)}%`,
              background: `linear-gradient(90deg, ${barColor}66, ${barColor})`,
            }}
          />
        </div>
      </div>

      <div className="stat-cell ctx">
        <span>上下文</span>
        <b>{fmtTokens(model.ctx)}</b>
      </div>
      <div className="stat-cell price-cell">
        <span>价格 /M</span>
        <b>{pricePair(model)}</b>
      </div>

      <CapIcons model={model} />

      <button
        className="add-btn"
        type="button"
        aria-pressed={selected}
        aria-label={selected ? '移出对比' : '加入对比'}
        title={selected ? '移出对比' : '加入对比'}
        onClick={(event) => {
          event.stopPropagation();
          onToggleSelect(model.id);
        }}
      >
        <Icon name={selected ? 'check' : 'plus'} />
      </button>

      <div className="mobile-stats">
        <span>
          ctx <b>{fmtTokens(model.ctx)}</b>
        </span>
        <span>
          in <b>{fmtPrice(model.costIn)}</b>
        </span>
        <span>
          out <b>{fmtPrice(model.costOut)}</b>
        </span>
        <span>
          渠道 <b>{model.providers}</b>
        </span>
      </div>
    </article>
  );
}

export function Ladder({
  rows,
  metric,
  dir,
  selected,
  labs,
  onToggleSelect,
  onOpenDetail,
  onResetFilters,
}: LadderProps) {
  if (rows.length === 0) {
    return (
      <div className="empty-state" id="ladder">
        <div className="empty-icon">
          <Icon name="search" size={22} />
        </div>
        <h3>没有匹配的模型</h3>
        <p>试试放宽价格区间、取消能力筛选，或换一个关键词。</p>
        <button className="primary-btn" type="button" onClick={onResetFilters}>
          重置筛选
        </button>
      </div>
    );
  }

  const definition = METRICS[metric];
  const tiered = Boolean(definition.tiered) && dir === -1;

  if (!tiered) {
    return (
      <div className="ladder" role="list" id="ladder">
        {rows.map((model, index) => (
          <ModelRow
            key={model.id}
            model={model}
            rank={index + 1}
            tier={null}
            metric={metric}
            labs={labs}
            selected={selected.includes(model.id)}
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
        <div key={group.tier.id}>
          <TierHead tier={group.tier} count={group.models.length} />
          {group.models.map((model, modelIndex) => (
            <ModelRow
              key={model.id}
              model={model}
              rank={starts[groupIndex] + modelIndex + 1}
              tier={group.tier}
              metric={metric}
              labs={labs}
              selected={selected.includes(model.id)}
              onToggleSelect={onToggleSelect}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
