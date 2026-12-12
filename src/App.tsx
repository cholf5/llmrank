import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { DATA, LABS, MODEL_BY_ID, benchmarkById, coverageFor } from './data';
import type { Model } from './lib/types';
import {
  AGENT_VIEWS,
  AGENT_VIEW_LABEL_KEYS,
  AGENT_VIEW_TITLE_KEYS,
  definitionForMetric,
  universeForMetric,
  type AgentView,
  type MetricDefinition,
  type MetricKey,
} from './lib/config';
import { browserLocale, compareLocale, localeLang } from './lib/i18n';
import { compareKey, removeSelection, toggleSelection } from './lib/selection';
import { readHashState, stateToParams } from './lib/hash-state';
import { matchesFilters } from './lib/filters';
import { isMetricEligible } from './lib/eligibility';
import { countLabs } from './lib/labs';
import { useI18n } from './lib/locale-context';
import { REPO_URL } from './lib/links';
import { Header } from './components/Header';
import { Masthead } from './components/Masthead';
import { Toolbar } from './components/Toolbar';
import { Ladder } from './components/Ladder';
import { CompareModal } from './components/CompareModal';
import { DetailDrawer } from './components/DetailDrawer';
import { AboutModal } from './components/AboutModal';
import { Icon } from './components/Icon';
import { LEGEND_KEYS } from './lib/legend';
import { resultCount } from './lib/result-count';

/** Labs that have at least one eligible row for a metric and agent view. */
function eligibleLabCounts(metric: MetricKey, agentView: AgentView): Map<string, number> {
  const definition = definitionForMetric(metric, agentView);
  const benchmarkId = definition.benchmarkId ?? null;
  return countLabs(
    universeForMetric(metric, agentView).filter((model) =>
      isMetricEligible(model, { metric, benchmarkId, definition }),
    ),
  );
}

const modelById = (id: string) => MODEL_BY_ID.get(id);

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

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
}

export default function App() {
  const { locale, t } = useI18n();
  const [initial] = useState(() =>
    readHashState(new URLSearchParams(location.hash.replace(/^#/, ''))),
  );
  const [metric, setMetric] = useState<MetricKey>(initial.metric);
  const [agentView, setAgentView] = useState<AgentView>(initial.agentView);
  const [dirOverride, setDirOverride] = useState<1 | -1 | null>(null);
  const [query, setQuery] = useState(initial.query);
  const [lab, setLab] = useState(() =>
    initial.lab === 'all' ||
    eligibleLabCounts(initial.metric, initial.agentView).has(initial.lab)
      ? initial.lab
      : 'all',
  );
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
  const ladderRef = useRef<HTMLElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const definition: MetricDefinition = definitionForMetric(metric, agentView);
  const currentDir = dirOverride ?? definition.dir;
  const activeBenchmark = definition.benchmarkId ?? null;
  const universe = useMemo(
    () => universeForMetric(metric, agentView),
    [agentView, metric],
  );

  const selectedModels = useMemo(
    () => selected.map((id) => MODEL_BY_ID.get(id)).filter((model): model is Model => Boolean(model)),
    [selected],
  );

  // Effort variants share a canonical model, so selection UI matches on that
  // identity instead of the row id.
  const selectedKeys = useMemo(() => new Set(selectedModels.map(compareKey)), [selectedModels]);

  // The rows the metric can rank; lab counts use the same eligibility.
  const eligible = useMemo(
    () =>
      universe.filter((model) =>
        isMetricEligible(model, { metric, benchmarkId: activeBenchmark, definition }),
      ),
    [activeBenchmark, definition, metric, universe],
  );

  // The full ladder for the current metric, before any filter. Ranks are
  // assigned here so filtering only hides rows; it never renumbers them.
  const ranked = useMemo(
    () => sortRows([...eligible], definition.get, currentDir, compareLocale(locale)),
    [currentDir, definition, eligible, locale],
  );

  const labCounts = useMemo(() => countLabs(eligible), [eligible]);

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
      ranked.filter(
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
    [caps, lab, metric, price, query, ranked],
  );

  const detailModel = detailId ? MODEL_BY_ID.get(detailId) : undefined;

  useEffect(() => {
    const params = stateToParams({
      metric,
      agentView,
      lab,
      price,
      query,
      caps,
      selected,
      measured: measuredOnly,
      refId,
      compare: compareOpen,
      locale,
      browserLocale: browserLocale(),
    });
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
    document
      .querySelectorAll('meta[property="og:title"]')
      .forEach((meta) => meta.setAttribute('content', t('meta.title')));
  }, [locale, t]);

  useEffect(() => {
    document.body.classList.toggle('has-tray', selected.length > 0);
  }, [selected.length]);

  useEffect(() => {
    const modalOpen = compareOpen || aboutOpen || Boolean(detailId);
    document.body.classList.toggle('modal-open', modalOpen);
    // Keep keyboard and assistive technology inside the dialog. Native inert
    // also blocks pointer input and focus; aria-hidden is the accessibility
    // fallback for engines without inert, and useFocusTrap pulls focus back if
    // it still escapes.
    for (const element of document.querySelectorAll(
      '.skip-link, .site-header, main, .site-footer, .compare-tray',
    )) {
      if (modalOpen) {
        element.setAttribute('inert', '');
        element.setAttribute('aria-hidden', 'true');
      } else {
        element.removeAttribute('inert');
        element.removeAttribute('aria-hidden');
      }
    }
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
      : t(LEGEND_KEYS[metric]);
  const result = resultCount(rows, ranked);

  return (
    <>
      <a
        className="skip-link"
        href="#board"
        onClick={(event) => {
          // Keep the filter state in the hash; move focus to the board instead.
          event.preventDefault();
          const board = ladderRef.current;
          if (!board) return;
          // The sticky toolbar's height changes across breakpoints, so derive
          // the scroll offset from the live layout instead of a fixed guess.
          const toolbar = document.querySelector<HTMLElement>('.toolbar');
          const offset = (toolbar?.getBoundingClientRect().height ?? 0) + 12;
          window.scrollTo({
            top: board.getBoundingClientRect().top + window.scrollY - offset,
          });
          board.focus({ preventScroll: true });
        }}
      >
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
            // The new ladder may have no rows for the current lab; fall back
            // to "all" instead of leaving a value with no option.
            if (lab !== 'all' && !eligibleLabCounts(next, agentView).has(lab)) setLab('all');
          }}
          dir={currentDir}
          onToggleDir={() => setDirOverride(currentDir === 1 ? -1 : 1)}
          lab={lab}
          onLab={setLab}
          labCounts={labCounts}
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

        <section
          ref={ladderRef}
          className="board"
          id="board"
          role="tabpanel"
          aria-labelledby="board-title"
          tabIndex={-1}
        >
          <div className="board-head">
            <div>
              <h2 id="board-title">
                {t(definition.titleKey, { benchmark: benchmarkMeta?.name ?? '' })}
              </h2>
              <p>{t(definition.subKey)}</p>
              {metric === 'agent' && (
                <div
                  className="agent-views"
                  role="group"
                  aria-label={t('agent.viewsAria')}
                >
                  {AGENT_VIEWS.map((view) => (
                    <button
                      key={view}
                      className={`agent-view ${agentView === view ? 'active' : ''}`}
                      type="button"
                      aria-pressed={agentView === view}
                      onClick={() => {
                        setAgentView(view);
                        setDirOverride(null);
                        // Effort views change eligibility, so the lab may no
                        // longer have rows.
                        if (lab !== 'all' && !eligibleLabCounts(metric, view).has(lab)) {
                          setLab('all');
                        }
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
                {result.shown} / {result.total}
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
          <p className="footer-dim">
            {t('app.footerStack')}
            {' · '}
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              {t('app.footerRepo')}
            </a>
          </p>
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
