import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Model } from '../lib/types';
import type { MessageKey, Locale, Translator } from '../lib/i18n';
import { breakdownFor, LABS, MODEL_BY_ID, scoreFor } from '../data';
import { COMPARE_COLORS } from '../lib/config';
import { compareKey } from '../lib/selection';
import { fmtBenchmark, fmtDateFull, fmtKnowledge, fmtPrice, fmtTokens } from '../lib/format';
import { useFocusTrap } from '../lib/useFocusTrap';
import { useI18n } from '../lib/locale-context';
import { Icon } from './Icon';
import { radarReadingFor } from '../lib/radar';
import { Radar, RadarRanks } from './Radar';

interface CompareModalProps {
  selectedIds: string[];
  refId: string | null;
  onRef: (id: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

type Row = {
  labelKey: MessageKey;
  type: 'num' | 'bool' | 'text';
  get: (model: Model) => number | string | boolean | string[] | null;
  render: (value: unknown, locale: Locale, t: Translator) => ReactNode;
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

const boolValue = (value: unknown, _locale: Locale, t: Translator) =>
  value ? (
    <span className="ct-tag">{t('compare.supported')}</span>
  ) : (
    <span className="muted">—</span>
  );

const agentDomain = (model: Model, domain: 'code' | 'work' | 'chat') =>
  breakdownFor(model, 'lmarena-agent')?.[domain] ?? null;

const ROWS: Row[] = [
  {
    labelKey: 'compare.row.score',
    type: 'num',
    get: (model) => model.score,
    render: (value) => (value as number).toFixed(1),
    better: 'high',
  },
  {
    labelKey: 'compare.row.agent',
    type: 'num',
    get: (model) => scoreFor(model, 'lmarena-agent'),
    render: (value) => fmtBenchmark(value as number | null, 'Index'),
    better: 'high',
  },
  {
    labelKey: 'compare.row.agentCode',
    type: 'num',
    get: (model) => agentDomain(model, 'code'),
    render: (value) => fmtBenchmark(value as number | null, 'Index'),
    better: 'high',
  },
  {
    labelKey: 'compare.row.agentWork',
    type: 'num',
    get: (model) => agentDomain(model, 'work'),
    render: (value) => fmtBenchmark(value as number | null, 'Index'),
    better: 'high',
  },
  {
    labelKey: 'compare.row.agentChat',
    type: 'num',
    get: (model) => agentDomain(model, 'chat'),
    render: (value) => fmtBenchmark(value as number | null, 'Index'),
    better: 'high',
  },
  {
    labelKey: 'compare.row.text',
    type: 'num',
    get: (model) => scoreFor(model, 'lmarena-elo'),
    render: (value) => fmtBenchmark(value as number | null, 'Elo'),
    better: 'high',
  },
  {
    labelKey: 'compare.row.deepswe',
    type: 'num',
    get: (model) => scoreFor(model, 'deepswe-1.1'),
    render: (value) => (value == null ? '—' : `${(value as number).toFixed(1)}%`),
    better: 'high',
  },
  {
    labelKey: 'compare.row.value',
    type: 'num',
    get: (model) => model.value,
    render: (value) => (value == null ? '—' : (value as number).toFixed(1)),
    better: 'high',
    noDelta: true,
  },
  {
    labelKey: 'compare.row.ctx',
    type: 'num',
    get: (model) => model.ctx,
    render: (value) => fmtTokens(value as number),
    better: 'high',
  },
  {
    labelKey: 'compare.row.out',
    type: 'num',
    get: (model) => model.out,
    render: (value) => fmtTokens(value as number),
    better: 'high',
  },
  {
    labelKey: 'compare.row.priceIn',
    type: 'num',
    get: (model) => model.costIn,
    render: (value, locale) => fmtPrice(value as number | null, locale),
    better: 'low',
  },
  {
    labelKey: 'compare.row.priceOut',
    type: 'num',
    get: (model) => model.costOut,
    render: (value, locale) => fmtPrice(value as number | null, locale),
    better: 'low',
  },
  {
    labelKey: 'compare.row.blend',
    type: 'num',
    get: (model) => model.blend,
    render: (value, locale) => fmtPrice(value as number | null, locale),
    better: 'low',
  },
  {
    labelKey: 'compare.row.cache',
    type: 'num',
    get: (model) => model.costCache,
    render: (value, locale) => fmtPrice(value as number | null, locale),
    better: 'low',
  },
  {
    labelKey: 'compare.row.providers',
    type: 'num',
    get: (model) => model.providers,
    render: (value) => String(value as number),
    better: 'high',
  },
  {
    labelKey: 'compare.row.knowledge',
    type: 'text',
    get: (model) => model.knowledge,
    render: (value) => fmtKnowledge(value as string | null),
  },
  {
    labelKey: 'compare.row.release',
    type: 'text',
    get: (model) => model.release,
    render: (value) => fmtDateFull(value as string | null),
  },
  {
    labelKey: 'compare.row.reasoning',
    type: 'bool',
    get: (model) => model.reasoning,
    render: boolValue,
  },
  {
    labelKey: 'compare.row.tool',
    type: 'bool',
    get: (model) => model.tool,
    render: boolValue,
  },
  {
    labelKey: 'compare.row.structured',
    type: 'bool',
    get: (model) => model.structured,
    render: boolValue,
  },
  {
    labelKey: 'compare.row.vision',
    type: 'bool',
    get: (model) => model.vision,
    render: boolValue,
  },
  {
    labelKey: 'compare.row.open',
    type: 'bool',
    get: (model) => model.open,
    render: (value, _locale, t) =>
      value ? (
        <span className="ct-tag" style={{ color: '#86efac', borderColor: 'rgba(134,239,172,.25)' }}>
          {t('common.openSource')}
        </span>
      ) : (
        <span className="muted">{t('common.closed')}</span>
      ),
  },
  {
    labelKey: 'compare.row.inModalities',
    type: 'text',
    get: (model) => model.modalities,
    render: tagList,
  },
  {
    labelKey: 'compare.row.outModalities',
    type: 'text',
    get: (model) => model.outModalities,
    render: tagList,
  },
  {
    labelKey: 'compare.row.reasoningOptions',
    type: 'text',
    get: (model) => model.reasoningOptions,
    render: tagList,
  },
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
  const text =
    abs < 0.05 ? '±0' : `${pct > 0 ? '+' : '−'}${abs >= 10 ? abs.toFixed(0) : abs.toFixed(1)}%`;
  return <span className={`delta ${cls}`}>{text}</span>;
}

export function CompareModal({ selectedIds, refId, onRef, onRemove, onClose }: CompareModalProps) {
  const { locale, t } = useI18n();
  const panelRef = useRef<HTMLDivElement>(null);
  const removeRefs = useRef(new Map<string, HTMLButtonElement>());
  const removeFrame = useRef<number | null>(null);
  useFocusTrap(panelRef);
  useEffect(
    () => () => {
      if (removeFrame.current !== null) cancelAnimationFrame(removeFrame.current);
    },
    [],
  );
  const seenKeys = new Set<string>();
  const models = selectedIds
    .map((id) => MODEL_BY_ID.get(id))
    .filter((model): model is Model => Boolean(model))
    .filter((model) => {
      const key = compareKey(model);
      if (seenKeys.has(key)) return false;
      seenKeys.add(key);
      return true;
    });

  if (models.length < 2) return null;

  const ref = models.find((model) => model.id === refId) ?? models[0];
  const colors = models.map((_, index) => COMPARE_COLORS[index % COMPARE_COLORS.length]);

  return (
    <div className="modal-layer" role="presentation">
      <div className="modal-backdrop" onClick={onClose} />
      <div
        ref={panelRef}
        className="modal-panel compare-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="compareTitle"
        tabIndex={-1}
        style={{ '--n': models.length } as CSSProperties}
      >
        <header className="modal-head">
          <div>
            <p className="eyebrow">{t('compare.eyebrow')}</p>
            <h2 id="compareTitle">{t('compare.title')}</h2>
          </div>
          <button
            className="icon-btn close-btn"
            type="button"
            onClick={onClose}
            aria-label={t('compare.close')}
          >
            <Icon name="x" />
          </button>
        </header>

        <div className="compare-cards" style={{ '--n': models.length } as CSSProperties}>
          {models.map((model, index) => {
            const lab = LABS[model.lab];
            const isRef = model.id === ref.id;
            const color = colors[index];
            const agent = radarReadingFor(model, 'agent');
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
                    ref={(node) => {
                      if (node) removeRefs.current.set(model.id, node);
                      else removeRefs.current.delete(model.id);
                    }}
                    className="cc-remove"
                    type="button"
                    onClick={() => {
                      const remaining = models.filter((item) => item.id !== model.id);
                      onRemove(model.id);
                      if (remaining.length < 2) return;
                      // The clicked button unmounts with its card and focus
                      // falls to <body>. After React commits, move it to the
                      // card that took this slot (or the last one) — unless
                      // the user already moved focus elsewhere in the frame.
                      if (removeFrame.current !== null) {
                        cancelAnimationFrame(removeFrame.current);
                      }
                      removeFrame.current = requestAnimationFrame(() => {
                        removeFrame.current = null;
                        const active = document.activeElement;
                        const lost =
                          active === null ||
                          active === document.body ||
                          !active.isConnected;
                        if (!lost) return;
                        const neighbour =
                          remaining[Math.min(index, remaining.length - 1)];
                        const target =
                          removeRefs.current.get(neighbour.id) ?? panelRef.current;
                        target?.focus();
                      });
                    }}
                    aria-label={t('common.remove', { name: model.name })}
                  >
                    <Icon name="x" size={12} />
                  </button>
                </div>
                <h3 title={model.name}>{model.name}</h3>
                <div className="cc-score">
                  {agent.rank == null ? '—' : `#${agent.rank}`}{' '}
                  <small>
                    {agent.rank == null
                      ? t('compare.agentRankMissing')
                      : t('compare.agentRank', { total: agent.total })}
                  </small>
                </div>
                <div className="cc-actions">
                  <span className="cc-stat">
                    {t('ladder.contextShort')} <b>{fmtTokens(model.ctx)}</b> · {t('compare.blended')}{' '}
                    <b>{fmtPrice(model.blend, locale)}</b>
                  </span>
                  <button
                    className={`ref-btn ${isRef ? 'active' : ''}`}
                    type="button"
                    onClick={() => onRef(model.id)}
                  >
                    <Icon name="star" size={10} />{' '}
                    {isRef ? t('compare.reference') : t('compare.setReference')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="compare-grid-wrap">
          <div className="radar-card">
            <div className="panel-head">
              <h3>{t('compare.profile')}</h3>
              <span>{t('compare.profileNote')}</span>
            </div>
            <div className="radar-chart">
              <Radar models={models} refId={ref.id} colors={colors} />
            </div>
            <div className="radar-legend">
              {models.map((model, index) => (
                <span key={model.id}>
                  <i style={{ '--c': colors[index] } as CSSProperties} />
                  <b>{model.name}</b>
                  {model.id === ref.id ? ` · ${t('compare.reference')}` : ''}
                </span>
              ))}
            </div>
            <RadarRanks models={models} colors={colors} />
          </div>

          <div
            className="compare-table-wrap"
            tabIndex={0}
            role="region"
            aria-label={t('compare.title')}
          >
            <div
              className="compare-table"
              role="table"
              aria-label={t('compare.title')}
              style={{ '--n': models.length } as CSSProperties}
            >
              <div className="ct-row ct-head" role="row">
                <div className="ct-label" role="columnheader">
                  {t('compare.metric')}
                </div>
                {models.map((model) => (
                  <div key={model.id} title={model.name} role="columnheader">
                    {model.name}
                    {model.id === ref.id && (
                      <span className="ct-ref">{t('compare.reference')}</span>
                    )}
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
                  <div className="ct-row" key={row.labelKey} role="row">
                    <div className="ct-label" role="rowheader">
                      {t(row.labelKey)}
                    </div>
                    {models.map((model, index) => {
                      const value = values[index];
                      const isRef = model.id === ref.id;
                      const isBest = best != null && typeof value === 'number' && value === best;
                      return (
                        <div
                          key={model.id}
                          role="cell"
                          className={`ct-cell ${row.type === 'bool' ? 'bool' : ''} ${isBest ? 'best' : ''}`}
                        >
                          {row.render(value, locale, t)}
                          {deltaCell(row, value, refValue, isRef)}
                          {isBest && <span className="sr-only"> {t('compare.best')}</span>}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <p className="compare-note">{t('compare.note')}</p>
      </div>
    </div>
  );
}
