import { useMemo, type CSSProperties, type RefObject } from 'react';
import { LABS, MODELS } from '../data';
import { CAPS, METRICS, METRIC_ORDER, PRICE_LABELS, type MetricKey } from '../lib/config';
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
  price: string;
  onPrice: (value: string) => void;
  caps: Set<string>;
  onToggleCap: (key: string) => void;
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
  price,
  onPrice,
  caps,
  onToggleCap,
  onClearFilters,
  searchRef,
}: ToolbarProps) {
  const { topLabs, sortedLabs } = useMemo(() => {
    const counts = new Map<string, number>();
    MODELS.forEach((model) => counts.set(model.lab, (counts.get(model.lab) ?? 0) + 1));
    const sorted = Array.from(counts.entries()).sort(
      (a, b) => b[1] - a[1] || (LABS[a[0]]?.name ?? a[0]).localeCompare(LABS[b[0]]?.name ?? b[0]),
    );
    return {
      topLabs: sorted.slice(0, 10),
      sortedLabs: sorted,
    };
  }, []);

  const activeBits: string[] = [];
  if (query) activeBits.push(`关键词：${query}`);
  if (lab !== 'all') activeBits.push(LABS[lab]?.name ?? lab);
  if (price !== 'all') activeBits.push(PRICE_LABELS[price]);
  CAPS.forEach((cap) => {
    if (caps.has(cap.key)) activeBits.push(cap.label);
  });
  if (caps.has('open')) activeBits.push('开放权重');

  return (
    <section className="toolbar card" aria-label="筛选与排序">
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
            onChange={(event) => onQuery(event.target.value)}
            placeholder="搜索模型、实验室…"
            aria-label="搜索模型或实验室"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd>/</kbd>
        </label>

        <div className="metric-tabs" role="tablist" aria-label="排序指标">
          {METRIC_ORDER.map((key) => (
            <button
              key={key}
              className={`metric-tab ${metric === key ? 'active' : ''}`}
              type="button"
              role="tab"
              aria-selected={metric === key}
              tabIndex={metric === key ? 0 : -1}
              onClick={() => onMetric(key)}
            >
              {METRICS[key].tab}
            </button>
          ))}
        </div>
      </div>

      <div className="toolbar-bottom">
        <div className="lab-chips" role="group" aria-label="常用实验室">
          <button
            className={`lab-chip ${lab === 'all' ? 'active' : ''}`}
            type="button"
            onClick={() => onLab('all')}
          >
            全部
          </button>
          {topLabs.map(([labId, count]) => {
            const meta = LABS[labId];
            return (
              <button
                key={labId}
                className={`lab-chip ${lab === labId ? 'active' : ''}`}
                type="button"
                title={`${count} 个模型`}
                onClick={() => onLab(labId)}
              >
                <i className="lab-dot" style={{ '--c': meta?.color ?? '#94a3b8' } as CSSProperties} />
                {meta?.name ?? labId}
              </button>
            );
          })}
        </div>

        <div className="filter-controls">
          <label className="select-wrap">
            <span className="sr-only">实验室</span>
            <select value={lab} onChange={(event) => onLab(event.target.value)}>
              <option value="all">全部实验室（{MODELS.length}）</option>
              {sortedLabs.map(([labId, count]) => (
                <option key={labId} value={labId}>
                  {LABS[labId]?.name ?? labId} · {count}
                </option>
              ))}
            </select>
          </label>

          <label className="select-wrap">
            <span className="sr-only">混合价格区间</span>
            <select value={price} onChange={(event) => onPrice(event.target.value)}>
              {Object.entries(PRICE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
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
              {cap.short}
            </button>
          ))}
          <button
            className="filter-chip"
            type="button"
            aria-pressed={caps.has('open')}
            onClick={() => onToggleCap('open')}
          >
            <Icon name="unlock" />
            开源
          </button>

          <button
            className="dir-btn"
            type="button"
            aria-label={dir === 1 ? '当前升序，点击切换为降序' : '当前降序，点击切换为升序'}
            title={dir === 1 ? '当前升序，点击切换为降序' : '当前降序，点击切换为升序'}
            onClick={onToggleDir}
          >
            <Icon name={dir === 1 ? 'arrow-up' : 'arrow-down'} />
          </button>
        </div>
      </div>

      {activeBits.length > 0 && (
        <div className="active-summary">
          <span>已筛选</span>
          {activeBits.map((bit) => (
            <span className="summary-chip" key={bit}>
              {bit}
            </span>
          ))}
          <button className="summary-clear" type="button" onClick={onClearFilters}>
            清除全部
          </button>
        </div>
      )}
    </section>
  );
}
