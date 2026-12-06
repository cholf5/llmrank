import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Model } from '../lib/types';
import { DEEPSWE_SCORES, LABS, MODEL_BY_ID } from '../data';
import { COMPARE_COLORS } from '../lib/config';
import {
  fmtDateFull,
  fmtKnowledge,
  fmtPrice,
  fmtTokens,
} from '../lib/format';
import { Icon } from './Icon';
import { Radar } from './Radar';

interface CompareModalProps {
  selectedIds: string[];
  refId: string | null;
  onRef: (id: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

type Row = {
  label: string;
  type: 'num' | 'bool' | 'text';
  get: (model: Model) => number | string | boolean | string[] | null;
  render: (value: unknown, model: Model) => ReactNode;
  better?: 'high' | 'low';
  noDelta?: boolean;
};

const tagList = (value: unknown) => {
  const items = Array.isArray(value) ? value : [];
  if (items.length === 0) return <span className="muted">—</span>;
  return items.map((item) => (
    <span className="ct-tag" key={String(item)}>
      {String(item)}
    </span>
  ));
};

const boolValue = (value: unknown) =>
  value ? <span className="ct-tag">支持</span> : <span className="muted">—</span>;

const ROWS: Row[] = [
  {
    label: '综合指数',
    type: 'num',
    get: (model) => model.score,
    render: (value) => (value as number).toFixed(1),
    better: 'high',
  },
  {
    label: 'DeepSWE v1.1',
    type: 'num',
    get: (model) => DEEPSWE_SCORES[model.id] ?? null,
    render: (value) => (value == null ? '—' : `${(value as number).toFixed(1)}%`),
    better: 'high',
  },
  {
    label: '性价比',
    type: 'num',
    get: (model) => model.value,
    render: (value) => (value as number).toFixed(1),
    better: 'high',
    noDelta: true,
  },
  {
    label: '上下文',
    type: 'num',
    get: (model) => model.ctx,
    render: (value) => fmtTokens(value as number),
    better: 'high',
  },
  {
    label: '最大输出',
    type: 'num',
    get: (model) => model.out,
    render: (value) => fmtTokens(value as number),
    better: 'high',
  },
  {
    label: '输入价 /M',
    type: 'num',
    get: (model) => model.costIn,
    render: (value) => fmtPrice(value as number | null),
    better: 'low',
  },
  {
    label: '输出价 /M',
    type: 'num',
    get: (model) => model.costOut,
    render: (value) => fmtPrice(value as number | null),
    better: 'low',
  },
  {
    label: '混合价 /M',
    type: 'num',
    get: (model) => model.blend,
    render: (value) => fmtPrice(value as number | null),
    better: 'low',
  },
  {
    label: '缓存读取 /M',
    type: 'num',
    get: (model) => model.costCache,
    render: (value) => fmtPrice(value as number | null),
    better: 'low',
  },
  {
    label: '渠道覆盖',
    type: 'num',
    get: (model) => model.providers,
    render: (value) => `${value as number} 家`,
    better: 'high',
  },
  {
    label: '知识截止',
    type: 'text',
    get: (model) => model.knowledge,
    render: (value) => fmtKnowledge(value as string | null),
  },
  {
    label: '发布',
    type: 'text',
    get: (model) => model.release,
    render: (value) => fmtDateFull(value as string | null),
  },
  { label: '推理', type: 'bool', get: (model) => model.reasoning, render: boolValue },
  { label: '工具调用', type: 'bool', get: (model) => model.tool, render: boolValue },
  { label: '结构化输出', type: 'bool', get: (model) => model.structured, render: boolValue },
  { label: '视觉输入', type: 'bool', get: (model) => model.vision, render: boolValue },
  {
    label: '开放权重',
    type: 'bool',
    get: (model) => model.open,
    render: (value) =>
      value ? (
        <span className="ct-tag" style={{ color: '#86efac', borderColor: 'rgba(134,239,172,.25)' }}>
          开源
        </span>
      ) : (
        <span className="muted">闭源</span>
      ),
  },
  { label: '输入模态', type: 'text', get: (model) => model.modalities, render: tagList },
  { label: '输出模态', type: 'text', get: (model) => model.outModalities, render: tagList },
  { label: '推理选项', type: 'text', get: (model) => model.reasoningOptions, render: tagList },
];

function deltaCell(row: Row, value: unknown, refValue: unknown, isRef: boolean) {
  if (isRef || row.type !== 'num' || row.noDelta || !row.better) return null;
  if (typeof value !== 'number' || typeof refValue !== 'number') return null;
  if (!Number.isFinite(value) || !Number.isFinite(refValue) || refValue === 0) return null;
  const pct = ((value - refValue) / Math.abs(refValue)) * 100;
  if (!Number.isFinite(pct)) return null;
  const abs = Math.abs(pct);
  const good = row.better === 'high' ? pct > 0 : pct < 0;
  const cls = abs < 0.05 ? 'even' : good ? 'good' : 'bad';
  const text = abs < 0.05 ? '±0' : `${pct > 0 ? '+' : '−'}${abs >= 10 ? abs.toFixed(0) : abs.toFixed(1)}%`;
  return <span className={`delta ${cls}`}>{text}</span>;
}

export function CompareModal({ selectedIds, refId, onRef, onRemove, onClose }: CompareModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const models = selectedIds.map((id) => MODEL_BY_ID.get(id)).filter((model): model is Model => Boolean(model));

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  if (models.length < 2) return null;

  const ref = models.find((model) => model.id === refId) ?? models[0];
  const colors = models.map((_, index) => COMPARE_COLORS[index % COMPARE_COLORS.length]);

  return (
    <div className="modal-layer" role="presentation">
      <div className="modal-backdrop" onClick={onClose} />
      <div
        className="modal-panel compare-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="compareTitle"
        style={{ '--n': models.length } as CSSProperties}
      >
        <header className="modal-head">
          <div>
            <p className="eyebrow">SIDE BY SIDE</p>
            <h2 id="compareTitle">模型对比</h2>
          </div>
          <button ref={closeRef} className="icon-btn close-btn" type="button" onClick={onClose} aria-label="关闭对比">
            <Icon name="x" />
          </button>
        </header>

        <div className="compare-cards" style={{ '--n': models.length } as CSSProperties}>
          {models.map((model, index) => {
            const lab = LABS[model.lab];
            const isRef = model.id === ref.id;
            const color = colors[index];
            return (
              <div
                className={`compare-card ${isRef ? 'ref' : ''}`}
                key={model.id}
                style={{ '--cc': color } as CSSProperties}
              >
                <div className="cc-top">
                  <div className="cc-lab">
                    <i />
                    <span>{lab?.name ?? model.lab}</span>
                  </div>
                  <button
                    className="cc-remove"
                    type="button"
                    onClick={() => onRemove(model.id)}
                    aria-label={`移除 ${model.name}`}
                  >
                    <Icon name="x" size={12} />
                  </button>
                </div>
                <h3 title={model.name}>{model.name}</h3>
                <div className="cc-score">
                  {model.score.toFixed(1)} <small>INDEX</small>
                </div>
                <div className="cc-actions">
                  <span className="cc-stat">
                    ctx <b>{fmtTokens(model.ctx)}</b> · 混合价 <b>{fmtPrice(model.blend)}</b>
                  </span>
                  <button
                    className={`ref-btn ${isRef ? 'active' : ''}`}
                    type="button"
                    onClick={() => onRef(model.id)}
                  >
                    <Icon name="star" size={10} /> {isRef ? '参照' : '设为参照'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="compare-grid-wrap">
          <div className="radar-card">
            <div className="panel-head">
              <h3>六维规格画像</h3>
              <span>固定刻度，跨模型可比</span>
            </div>
            <div className="radar-chart">
              <Radar models={models} refId={ref.id} colors={colors} />
            </div>
            <div className="radar-legend">
              {models.map((model, index) => (
                <span key={model.id}>
                  <i style={{ '--c': colors[index] } as CSSProperties} />
                  <b>{model.name}</b>
                  {model.id === ref.id ? ' · 参照' : ''}
                </span>
              ))}
            </div>
          </div>

          <div className="compare-table-wrap">
            <div className="compare-table" style={{ '--n': models.length } as CSSProperties}>
              <div className="ct-row ct-head">
                <div className="ct-label">指标</div>
                {models.map((model) => (
                  <div key={model.id} title={model.name}>
                    {model.name}
                    {model.id === ref.id && <span className="ct-ref">参照</span>}
                  </div>
                ))}
              </div>

              {ROWS.map((row) => {
                const values = models.map(row.get);
                const numeric = values.filter(
                  (value): value is number => typeof value === 'number' && Number.isFinite(value),
                );
                const best =
                  row.better && numeric.length > 1
                    ? row.better === 'high'
                      ? Math.max(...numeric)
                      : Math.min(...numeric)
                    : null;
                const refValue = row.get(ref);

                return (
                  <div className="ct-row" key={row.label}>
                    <div className="ct-label">{row.label}</div>
                    {models.map((model, index) => {
                      const value = values[index];
                      const isRef = model.id === ref.id;
                      const isBest = best != null && typeof value === 'number' && value === best;
                      return (
                        <div
                          key={model.id}
                          className={`ct-cell ${row.type === 'bool' ? 'bool' : ''} ${isBest ? 'best' : ''}`}
                        >
                          {row.render(value, model)}
                          {deltaCell(row, value, refValue, isRef)}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <p className="compare-note">
          绿色 = 当前行最优；百分比为相对「参照模型」的差异。价格越低越优，上下文与输出越高越优。
          DeepSWE 仅覆盖部分模型，缺失显示 —。
        </p>
      </div>
    </div>
  );
}
