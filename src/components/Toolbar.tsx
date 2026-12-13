import {
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { LABS } from '../data';
import { CAPS, METRICS, METRIC_ORDER, PRICE_BANDS, type MetricKey } from '../lib/config';
import { rankLabs } from '../lib/labs';
import { nextTabIndex } from '../lib/tablist';
import { useI18n } from '../lib/locale-context';
import { Icon } from './Icon';

interface ToolbarProps {
  query: string;
  onQuery: (value: string) => void;
  metric: MetricKey;
  onMetric: (value: MetricKey) => void;
  dir: 1 | -1;
  onToggleDir: () => void;
  lab: string;
  onLab: (value: string) => void;
  labCounts: ReadonlyMap<string, number>;
  price: string;
  onPrice: (value: string) => void;
  caps: Set<string>;
  onToggleCap: (key: string) => void;
  measuredOnly: boolean;
  measuredCount: number;
  onToggleMeasured: () => void;
  onClearFilters: () => void;
  searchRef: RefObject<HTMLInputElement | null>;
}

export function Toolbar({
  query,
  onQuery,
  metric,
  onMetric,
  dir,
  onToggleDir,
  lab,
  onLab,
  labCounts,
  price,
  onPrice,
  caps,
  onToggleCap,
  measuredOnly,
  measuredCount,
  onToggleMeasured,
  onClearFilters,
  searchRef,
}: ToolbarProps) {
  const { t } = useI18n();
  const [labsExpanded, setLabsExpanded] = useState(false);
  const { visible, all } = useMemo(() => rankLabs(labCounts), [labCounts]);
  const listed = labsExpanded ? all : visible;
  // Keep the active lab visible even when it sits below the chip limit.
  const activeOutside =
    !labsExpanded &&
    lab !== 'all' &&
    (labCounts.get(lab) ?? 0) > 0 &&
    !listed.some(([id]) => id === lab)
      ? ([[lab, labCounts.get(lab) ?? 0]] as Array<[string, number]>)
      : [];
  const shown = [...listed, ...activeOutside];
  const hiddenCount = all.length - shown.length;

  const activeBits: string[] = [];
  if (query) activeBits.push(t('toolbar.queryBit', { q: query }));
  if (lab !== 'all') activeBits.push(LABS[lab]?.name ?? lab);
  if (price !== 'all') activeBits.push(t(PRICE_BANDS[price]));
  CAPS.forEach((cap) => {
    if (caps.has(cap.key)) activeBits.push(t(cap.labelKey));
  });
  if (caps.has('open')) activeBits.push(t('common.openWeights'));
  if (measuredOnly) activeBits.push(t('toolbar.measuredOnly'));

  const onMetricKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextTabIndex(METRIC_ORDER.indexOf(metric), event.key, METRIC_ORDER.length);
    if (next == null) return;
    event.preventDefault();
    onMetric(METRIC_ORDER[next]);
    const tabs = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs[next]?.focus();
  };

  return (
    <section className="toolbar card" aria-label={t('toolbar.sectionAria')}>
      <div className="toolbar-top">
        <label className="search-box">
          <span className="search-icon">
            <Icon name="search" />
          </span>
          <input
            ref={searchRef}
            id="searchInput"
            type="search"
            value={query}
            onChange={(event) => onQuery(event.target.value.slice(0, 120))}
            maxLength={120}
            placeholder={t('toolbar.searchPlaceholder')}
            aria-label={t('toolbar.searchAria')}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd>/</kbd>
        </label>

        <div
          className="metric-tabs"
          role="tablist"
          aria-label={t('toolbar.metricAria')}
          onKeyDown={onMetricKeyDown}
        >
          {METRIC_ORDER.map((key) => (
            <button
              key={key}
              className={`metric-tab ${metric === key ? 'active' : ''}`}
              type="button"
              role="tab"
              aria-selected={metric === key}
              aria-controls="board"
              tabIndex={metric === key ? 0 : -1}
              onClick={() => onMetric(key)}
            >
              {t(METRICS[key].tabKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="toolbar-bottom">
        <div className="lab-chips" role="group" aria-label={t('toolbar.labsAria')}>
          <button
            className={`lab-chip ${lab === 'all' ? 'active' : ''}`}
            type="button"
            onClick={() => onLab('all')}
          >
            {t('toolbar.all')}
          </button>
          {shown.map(([labId, count]) => {
            const meta = LABS[labId];
            return (
              <button
                key={labId}
                className={`lab-chip ${lab === labId ? 'active' : ''}`}
                type="button"
                title={t('toolbar.labCount', { count })}
                onClick={() => onLab(labId)}
              >
                <i
                  className="lab-dot"
                  style={{ '--c': meta?.color ?? '#94a3b8' } as CSSProperties}
                />
                {meta?.name ?? labId}
              </button>
            );
          })}
          {(hiddenCount > 0 || labsExpanded) && (
            <button
              className="lab-chip"
              type="button"
              aria-expanded={labsExpanded}
              title={
                labsExpanded
                  ? t('toolbar.lessLabs')
                  : t('toolbar.moreLabs', { n: hiddenCount })
              }
              onClick={() => setLabsExpanded((expanded) => !expanded)}
            >
              {labsExpanded
                ? t('toolbar.lessLabs')
                : t('toolbar.moreLabs', { n: hiddenCount })}
            </button>
          )}
        </div>

        <div className="filter-controls">
          <label className="select-wrap">
            <span className="sr-only">{t('toolbar.labSr')}</span>
            <select value={lab} onChange={(event) => onLab(event.target.value)}>
              <option value="all">{t('toolbar.allLabs', { n: all.length })}</option>
              {all.map(([labId, count]) => (
                <option key={labId} value={labId}>
                  {LABS[labId]?.name ?? labId} · {count}
                </option>
              ))}
            </select>
          </label>

          <label className="select-wrap">
            <span className="sr-only">{t('toolbar.priceSr')}</span>
            <select value={price} onChange={(event) => onPrice(event.target.value)}>
              {Object.entries(PRICE_BANDS).map(([key, labelKey]) => (
                <option key={key} value={key}>
                  {t(labelKey)}
                </option>
              ))}
            </select>
          </label>

          {CAPS.map((cap) => (
            <button
              key={cap.key}
              className="filter-chip"
              type="button"
              aria-pressed={caps.has(cap.key)}
              onClick={() => onToggleCap(cap.key)}
            >
              <Icon name={cap.icon} />
              {t(cap.shortKey)}
            </button>
          ))}
          <button
            className="filter-chip"
            type="button"
            aria-pressed={caps.has('open')}
            onClick={() => onToggleCap('open')}
          >
            <Icon name="unlock" />
            {t('toolbar.openSource')}
          </button>

          <button
            className="filter-chip"
            type="button"
            aria-pressed={measuredOnly}
            title={t('toolbar.measuredOnlyCount', { count: measuredCount })}
            onClick={onToggleMeasured}
          >
            <Icon name="chart" />
            {t('toolbar.measuredOnly')}
            <span className="filter-count">{measuredCount}</span>
          </button>

          <button
            className="dir-btn"
            type="button"
            aria-label={dir === 1 ? t('toolbar.ascAria') : t('toolbar.descAria')}
            title={dir === 1 ? t('toolbar.ascAria') : t('toolbar.descAria')}
            onClick={onToggleDir}
          >
            <Icon name={dir === 1 ? 'arrow-up' : 'arrow-down'} />
          </button>
        </div>
      </div>

      {activeBits.length > 0 && (
        <div className="active-summary">
          <span>{t('toolbar.filtered')}</span>
          {activeBits.map((bit) => (
            <span className="summary-chip" key={bit}>
              {bit}
            </span>
          ))}
          <button className="summary-clear" type="button" onClick={onClearFilters}>
            {t('toolbar.clearAll')}
          </button>
        </div>
      )}
    </section>
  );
}
