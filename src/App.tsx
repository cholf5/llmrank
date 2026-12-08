import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ARENA_MODELS_BY_BENCHMARK,
  DATA,
  LABS,
  MODELS,
  MODEL_BY_ID,
  benchmarkById,
  coverageFor,
  isArenaBenchmark,
  scoreFor,
} from './data';
import type { Model } from './lib/types';
import {
  AGENT_VIEWS,
  AGENT_VIEW_LABEL_KEYS,
  AGENT_VIEW_METRICS,
  AGENT_VIEW_TITLE_KEYS,
  METRICS,
  PRICE_BANDS,
  type AgentView,
  type MetricDefinition,
  type MetricKey,
} from './lib/config';
import { browserLocale, compareLocale, localeLang } from './lib/i18n';
import {
  compareKey,
  dedupeSelection,
  removeSelection,
  selectionRef,
  toggleSelection,
} from './lib/selection';
import { useI18n } from './lib/locale-context';
import { Header } from './components/Header';
import { Masthead } from './components/Masthead';
import { Toolbar } from './components/Toolbar';
import { Ladder } from './components/Ladder';
import { CompareModal } from './components/CompareModal';
import { DetailDrawer } from './components/DetailDrawer';
import { AboutModal } from './components/AboutModal';
import { Icon } from './components/Icon';

const CAP_KEYS = ['reasoning', 'tool', 'vision', 'open'];

const modelById = (id: string) => MODEL_BY_ID.get(id);

function readHashState() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  const rawMetric = params.get('m');
  const metric: MetricKey =
    rawMetric === 'deepswe'
      ? 'agent'
      : rawMetric && rawMetric in METRICS
        ? (rawMetric as MetricKey)
        : 'agent';
  const lab = params.get('lab');
  const price = params.get('p');
  const rawAgentView = params.get('a');
  const agentView: AgentView =
    rawAgentView && (AGENT_VIEWS as string[]).includes(rawAgentView)
      ? (rawAgentView as AgentView)
      : 'overall';
  const selected = dedupeSelection(
    (params.get('sel') || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
    modelById,
  );
  const caps = (params.get('caps') || '')
    .split(',')
    .filter((key) => CAP_KEYS.includes(key));

  return {
    metric,
    agentView,
    lab: lab && LABS[lab] ? lab : 'all',
    price: price && PRICE_BANDS[price] ? price : 'all',
    query: (params.get('q') || '').slice(0, 120),
    caps: new Set(caps),
    selected,
    measured: params.get('meas') === '1',
    refId: selectionRef(selected, params.get('ref'), modelById),
    compare: params.get('cmp') === '1',
  };
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
}

function sortRows(
  rows: Model[],
  getValue: (model: Model) => number | null,
  dir: 1 | -1,
  locale: string,
) {
  return rows.sort((a, b) => {
    const av = getValue(a);
    const bv = getValue(b);
    const aMissing = av == null || (typeof av === 'number' && Number.isNaN(av));
    const bMissing = bv == null || (typeof bv === 'number' && Number.isNaN(bv));

    if (aMissing && bMissing) {
      return b.score - a.score || a.name.localeCompare(b.name, locale);
    }
    if (aMissing) return 1;
    if (bMissing) return -1;
    if (av === bv) {
      return b.score - a.score || a.name.localeCompare(b.name, locale);
    }
    return dir === 1 ? Number(av) - Number(bv) : Number(bv) - Number(av);
  });
}

interface FilterInput {
  metric: MetricKey;
  benchmarkId: string | null;
  lab: string;
  price: string;
  caps: Set<string>;
  query: string;
  measuredOnly: boolean;
}

function matchesFilters(model: Model, filters: FilterInput): boolean {
  const { benchmarkId, lab, price, caps, query, measuredOnly } = filters;
  if (benchmarkId && scoreFor(model, benchmarkId) == null) return false;
  if (measuredOnly && coverageFor(model) === 0) return false;
  if (lab !== 'all' && model.lab !== lab) return false;

  const lowerQuery = query.trim().toLowerCase();
  if (lowerQuery) {
    const labName = LABS[model.lab]?.name ?? '';
    const haystack = `${model.name} ${model.id} ${model.family ?? ''} ${labName} ${model.lab}`.toLowerCase();
    if (!haystack.includes(lowerQuery)) return false;
  }

  if (price !== 'all') {
    if (model.blend == null) return false;
    if (price === 'free' && model.blend !== 0) return false;
    if (price === 'low' && !(model.blend > 0 && model.blend <= 0.5)) return false;
    if (price === 'mid' && !(model.blend > 0.5 && model.blend <= 5)) return false;
    if (price === 'high' && !(model.blend > 5 && model.blend <= 20)) return false;
    if (price === 'ultra' && !(model.blend > 20)) return false;
  }

  if (caps.has('reasoning') && !model.reasoning) return false;
  if (caps.has('tool') && !model.tool) return false;
  if (caps.has('vision') && !model.vision) return false;
  if (caps.has('open') && !model.open) return false;

  return true;
}

export default function App() {
  const { locale, t } = useI18n();
  const [initial] = useState(readHashState);
  const [metric, setMetric] = useState<MetricKey>(initial.metric);
  const [agentView, setAgentView] = useState<AgentView>(initial.agentView);
  const [dirOverride, setDirOverride] = useState<1 | -1 | null>(null);
  const [query, setQuery] = useState(initial.query);
  const [lab, setLab] = useState(initial.lab);
  const [price, setPrice] = useState(initial.price);
  const [caps, setCaps] = useState<Set<string>>(initial.caps);
  const [measuredOnly, setMeasuredOnly] = useState(initial.measured);
  const [selected, setSelected] = useState<string[]>(initial.selected);
  const [refId, setRefId] = useState<string | null>(initial.refId);
  const [compareOpen, setCompareOpen] = useState(initial.compare && initial.selected.length >= 2);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const definition: MetricDefinition =
    metric === 'agent' ? AGENT_VIEW_METRICS[agentView] : METRICS[metric];
  const currentDir = dirOverride ?? definition.dir;
  const activeBenchmark = definition.benchmarkId ?? null;
  const universe = useMemo(
    () =>
      activeBenchmark && isArenaBenchmark(activeBenchmark)
        ? ARENA_MODELS_BY_BENCHMARK[activeBenchmark] ?? []
        : MODELS,
    [activeBenchmark],
  );

  const selectedModels = useMemo(
    () => selected.map((id) => MODEL_BY_ID.get(id)).filter((model): model is Model => Boolean(model)),
    [selected],
  );

  // Effort variants share a canonical model, so selection UI matches on that
  // identity instead of the row id.
  const selectedKeys = useMemo(() => new Set(selectedModels.map(compareKey)), [selectedModels]);

  // The full ladder for the current metric, before any filter. Ranks are
  // assigned here so filtering only hides rows; it never renumbers them.
  const ranked = useMemo(() => {
    const isPriceMetric = metric === 'blend' || metric === 'priceIn' || metric === 'priceOut';
    const eligible = universe.filter(
      (model) =>
        // A model without a vendor price has nothing to show on a price ladder.
        (!isPriceMetric || model.blend != null) &&
        (metric !== 'value' || model.value != null) &&
        (metric !== 'agent' || definition.get(model) != null) &&
        (!activeBenchmark || scoreFor(model, activeBenchmark) != null),
    );
    return sortRows(eligible, definition.get, currentDir, compareLocale(locale));
  }, [activeBenchmark, currentDir, definition, locale, metric, universe]);

  const ranks = useMemo(() => {
    const map = new Map<string, number>();
    ranked.forEach((model, index) => map.set(model.id, index + 1));
    return map;
  }, [ranked]);

  const rows = useMemo(
    () =>
      ranked.filter((model) =>
        matchesFilters(model, {
          metric,
          benchmarkId: activeBenchmark,
          lab,
          price,
          caps,
          query,
          measuredOnly,
        }),
      ),
    [activeBenchmark, caps, lab, measuredOnly, metric, price, query, ranked],
  );

  const measuredCount = useMemo(
    () =>
      universe.filter(
        (model) =>
          coverageFor(model) > 0 &&
          matchesFilters(model, {
            metric,
            benchmarkId: null,
            lab,
            price,
            caps,
            query,
            measuredOnly: false,
          }),
      ).length,
    [caps, lab, metric, price, query, universe],
  );

  const detailModel = detailId ? MODEL_BY_ID.get(detailId) : undefined;

  useEffect(() => {
    const params = new URLSearchParams();
    if (metric !== 'agent') params.set('m', metric);
    if (metric === 'agent' && agentView !== 'overall') params.set('a', agentView);
    if (lab !== 'all') params.set('lab', lab);
    if (query) params.set('q', query);
    if (price !== 'all') params.set('p', price);
    if (caps.size) params.set('caps', Array.from(caps).join(','));
    if (measuredOnly) params.set('meas', '1');
    if (selected.length) params.set('sel', selected.join(','));
    if (refId) params.set('ref', refId);
    if (compareOpen) params.set('cmp', '1');
    if (locale !== browserLocale()) params.set('lang', locale);
    const hash = params.toString();
    try {
      history.replaceState(null, '', hash ? `#${hash}` : `${location.pathname}${location.search}`);
    } catch {
      // file:// in some browsers refuses replaceState; the app still works.
    }
  }, [agentView, caps, compareOpen, lab, locale, measuredOnly, metric, price, query, refId, selected]);

  useEffect(() => {
    document.documentElement.lang = localeLang(locale);
    document.title = t('meta.title');
    document
      .querySelectorAll('meta[name="description"], meta[property="og:description"]')
      .forEach((meta) => meta.setAttribute('content', t('meta.description')));
  }, [locale, t]);

  useEffect(() => {
    document.body.classList.toggle('has-tray', selected.length > 0);
  }, [selected.length]);

  useEffect(() => {
    document.body.classList.toggle('modal-open', compareOpen || aboutOpen || Boolean(detailId));
  }, [aboutOpen, compareOpen, detailId]);

  useEffect(() => {
    return () => window.clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (detailId) {
          setDetailId(null);
          return;
        }
        if (compareOpen) {
          setCompareOpen(false);
          return;
        }
        if (aboutOpen) {
          setAboutOpen(false);
          return;
        }
        if (document.activeElement === searchRef.current && query) {
          setQuery('');
        }
        return;
      }

      if (event.key === '/' && !isTyping(event.target)) {
        if (detailId || compareOpen || aboutOpen) return;
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };

    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [aboutOpen, compareOpen, detailId, query]);

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1900);
  };

  const toggleSelect = (id: string) => {
    const result = toggleSelection(selected, id, modelById);
    if (result.status === 'unknown') return;
    if (result.status === 'full') {
      showToast(t('app.toastMax'));
      return;
    }
    setSelected(result.ids);
    if (refId && !result.ids.includes(refId)) setRefId(result.ids[0] ?? null);
    if (result.status === 'added' && !refId) setRefId(id);
    if (result.ids.length < 2) setCompareOpen(false);
  };

  const removeFromCompare = (id: string) => {
    const next = removeSelection(selected, id, modelById);
    setSelected(next);
    if (refId && !next.includes(refId)) setRefId(next[0] ?? null);
    if (next.length < 2) setCompareOpen(false);
  };

  const clearSelection = () => {
    setSelected([]);
    setRefId(null);
    setCompareOpen(false);
  };

  const clearFilters = () => {
    setQuery('');
    setLab('all');
    setPrice('all');
    setCaps(new Set());
    setMeasuredOnly(false);
  };

  const benchmarkMeta = definition.benchmarkId ? benchmarkById(definition.benchmarkId) : undefined;
  const legend =
    metric === 'agent'
      ? t('app.legendAgent', { view: t(AGENT_VIEW_TITLE_KEYS[agentView]) })
      : metric === 'capability'
        ? t('app.legendCapability')
        : metric === 'value'
          ? t('app.legendValue')
          : metric === 'score'
            ? t('app.legendScore')
            : t('app.legendPrice');

  return (
    <>
      <a className="skip-link" href="#ladder">
        {t('app.skip')}
      </a>
      <Header asOf={DATA.asOf} onAbout={() => setAboutOpen(true)} />

      <main className="shell">
        <Masthead counts={DATA.counts} />

        <Toolbar
          query={query}
          onQuery={setQuery}
          metric={metric}
          onMetric={(next) => {
            setMetric(next);
            setDirOverride(null);
          }}
          dir={currentDir}
          onToggleDir={() => setDirOverride(currentDir === 1 ? -1 : 1)}
          lab={lab}
          onLab={setLab}
          price={price}
          onPrice={setPrice}
          caps={caps}
          onToggleCap={(key) =>
            setCaps((previous) => {
              const next = new Set(previous);
              if (next.has(key)) next.delete(key);
              else next.add(key);
              return next;
            })
          }
          onClearFilters={clearFilters}
          measuredOnly={measuredOnly}
          measuredCount={measuredCount}
          onToggleMeasured={() => setMeasuredOnly((value) => !value)}
          searchRef={searchRef}
        />

        <section className="board" id="board">
          <div className="board-head">
            <div>
              <h2>{t(definition.titleKey, { benchmark: benchmarkMeta?.name ?? '' })}</h2>
              <p>{t(definition.subKey)}</p>
              {metric === 'agent' && (
                <div className="agent-views" role="tablist" aria-label={t('agent.viewsAria')}>
                  {AGENT_VIEWS.map((view) => (
                    <button
                      key={view}
                      className={`agent-view ${agentView === view ? 'active' : ''}`}
                      type="button"
                      role="tab"
                      aria-selected={agentView === view}
                      tabIndex={agentView === view ? 0 : -1}
                      onClick={() => {
                        setAgentView(view);
                        setDirOverride(null);
                      }}
                    >
                      {t(AGENT_VIEW_LABEL_KEYS[view])}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="board-meta">
              <span className="result-pill" aria-live="polite">
                {rows.length} / {universe.length}
              </span>
              <span className="mini-legend">
                <span>
                  <i style={{ '--c': metric === 'value' ? '#a78bfa' : '#8fa3bf' } as CSSProperties} />
                  {legend}
                </span>
              </span>
            </div>
          </div>

          <Ladder
            rows={rows}
            ranks={ranks}
            metric={metric}
            definition={definition}
            dir={currentDir}
            selectedKeys={selectedKeys}
            labs={LABS}
            onToggleSelect={toggleSelect}
            onOpenDetail={setDetailId}
            onResetFilters={clearFilters}
          />
        </section>
      </main>

      <footer className="site-footer">
        <div className="shell footer-inner">
          <p>
            {t('app.footerSource')}{' '}
            <a href="https://models.dev" target="_blank" rel="noreferrer">
              models.dev
            </a>{' '}
            {t('app.footerNote')}
          </p>
          <p className="footer-dim">{t('app.footerStack')}</p>
        </div>
      </footer>

      {selected.length > 0 && (
        <div className="compare-tray">
          <div className="tray-inner">
            <div className="tray-label">
              <span className="live-dot" />
              {t('tray.label')} <b>{selected.length}/4</b>
            </div>
            <div className="tray-chips">
              {selectedModels.map((model) => {
                const labMeta = LABS[model.lab];
                return (
                  <span
                    className="tray-chip"
                    key={model.id}
                    style={{ '--c': labMeta?.color ?? '#67e8f9' } as CSSProperties}
                  >
                    <i />
                    <span>{model.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFromCompare(model.id)}
                      aria-label={t('common.remove', { name: model.name })}
                    >
                      <Icon name="x" size={11} />
                    </button>
                  </span>
                );
              })}
            </div>
            <div className="tray-actions">
              <button className="ghost-btn tray-clear" type="button" onClick={clearSelection}>
                {t('tray.clear')}
              </button>
              <button
                className="primary-btn"
                type="button"
                disabled={selected.length < 2}
                onClick={() => setCompareOpen(true)}
                title={selected.length < 2 ? t('tray.needTwoTitle') : t('tray.openTitle')}
              >
                {selected.length < 2 ? t('tray.needMore', { n: 2 - selected.length }) : t('tray.compare')}
                <Icon name="arrow-right" />
              </button>
            </div>
          </div>
        </div>
      )}

      {compareOpen && selectedModels.length >= 2 && (
        <CompareModal
          selectedIds={selected}
          refId={refId}
          onRef={(id) => setRefId(id)}
          onRemove={removeFromCompare}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {detailModel && (
        <DetailDrawer
          model={detailModel}
          benchmarkId={activeBenchmark ?? undefined}
          agentView={metric === 'agent' ? agentView : undefined}
          selected={selectedKeys.has(compareKey(detailModel))}
          onToggleSelect={toggleSelect}
          onClose={() => setDetailId(null)}
        />
      )}

      {aboutOpen && <AboutModal asOf={DATA.asOf} counts={DATA.counts} onClose={() => setAboutOpen(false)} />}

      <div className={`toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </>
  );
}
