import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { DATA, DEEPSWE_SCORES, LABS, MODELS, MODEL_BY_ID } from './data';
import type { Model } from './lib/types';
import {
  METRICS,
  PRICE_LABELS,
  type MetricKey,
} from './lib/config';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Toolbar } from './components/Toolbar';
import { Ladder } from './components/Ladder';
import { CompareModal } from './components/CompareModal';
import { DetailDrawer } from './components/DetailDrawer';
import { AboutModal } from './components/AboutModal';
import { Icon } from './components/Icon';

const CAP_KEYS = ['reasoning', 'tool', 'vision', 'open'];

function readHashState() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  const metric = params.get('m');
  const lab = params.get('lab');
  const price = params.get('p');
  const selected = (params.get('sel') || '')
    .split(',')
    .map((value) => value.trim())
    .filter((id) => MODEL_BY_ID.has(id));
  const caps = (params.get('caps') || '')
    .split(',')
    .filter((key) => CAP_KEYS.includes(key));
  const ref = params.get('ref');

  return {
    metric: (metric && metric in METRICS ? metric : 'score') as MetricKey,
    lab: lab && LABS[lab] ? lab : 'all',
    price: price && PRICE_LABELS[price] ? price : 'all',
    query: (params.get('q') || '').slice(0, 120),
    caps: new Set(caps),
    selected: Array.from(new Set(selected)).slice(0, 4),
    refId: ref && selected.includes(ref) ? ref : selected[0] ?? null,
    compare: params.get('cmp') === '1',
  };
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
}

function sortRows(rows: Model[], metric: MetricKey, dir: 1 | -1) {
  const getValue = METRICS[metric].get;
  return rows.sort((a, b) => {
    const av = getValue(a);
    const bv = getValue(b);
    const aMissing = av == null || (typeof av === 'number' && Number.isNaN(av));
    const bMissing = bv == null || (typeof bv === 'number' && Number.isNaN(bv));

    if (aMissing && bMissing) {
      return b.score - a.score || a.name.localeCompare(b.name, 'zh-Hans-CN');
    }
    if (aMissing) return 1;
    if (bMissing) return -1;
    if (av === bv) {
      return b.score - a.score || a.name.localeCompare(b.name, 'zh-Hans-CN');
    }
    return dir === 1 ? Number(av) - Number(bv) : Number(bv) - Number(av);
  });
}

export default function App() {
  const [initial] = useState(readHashState);
  const [metric, setMetric] = useState<MetricKey>(initial.metric);
  const [dirOverride, setDirOverride] = useState<1 | -1 | null>(null);
  const [query, setQuery] = useState(initial.query);
  const [lab, setLab] = useState(initial.lab);
  const [price, setPrice] = useState(initial.price);
  const [caps, setCaps] = useState<Set<string>>(initial.caps);
  const [selected, setSelected] = useState<string[]>(initial.selected);
  const [refId, setRefId] = useState<string | null>(initial.refId);
  const [compareOpen, setCompareOpen] = useState(initial.compare && initial.selected.length >= 2);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const currentDir = dirOverride ?? METRICS[metric].dir;

  const topModel = useMemo(
    () => MODELS.reduce((best, model) => (model.score > best.score ? model : best), MODELS[0]),
    [],
  );

  const selectedModels = useMemo(
    () => selected.map((id) => MODEL_BY_ID.get(id)).filter((model): model is Model => Boolean(model)),
    [selected],
  );

  const rows = useMemo(() => {
    const lowerQuery = query.trim().toLowerCase();
    const filtered = MODELS.filter((model) => {
      if (metric === 'deepswe' && DEEPSWE_SCORES[model.id] == null) return false;
      if (lab !== 'all' && model.lab !== lab) return false;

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
    });

    return sortRows(filtered, metric, currentDir);
  }, [caps, currentDir, lab, metric, price, query]);

  const detailModel = detailId ? MODEL_BY_ID.get(detailId) : undefined;

  useEffect(() => {
    const params = new URLSearchParams();
    if (metric !== 'score') params.set('m', metric);
    if (lab !== 'all') params.set('lab', lab);
    if (query) params.set('q', query);
    if (price !== 'all') params.set('p', price);
    if (caps.size) params.set('caps', Array.from(caps).join(','));
    if (selected.length) params.set('sel', selected.join(','));
    if (refId) params.set('ref', refId);
    if (compareOpen) params.set('cmp', '1');
    const hash = params.toString();
    try {
      history.replaceState(null, '', hash ? `#${hash}` : `${location.pathname}${location.search}`);
    } catch {
      // file:// in some browsers refuses replaceState; the app still works.
    }
  }, [caps, compareOpen, lab, metric, price, query, refId, selected]);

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
    if (selected.includes(id)) {
      const next = selected.filter((item) => item !== id);
      setSelected(next);
      if (refId === id) setRefId(next[0] ?? null);
      if (next.length < 2) setCompareOpen(false);
      return;
    }
    if (selected.length >= 4) {
      showToast('最多同时对比 4 个模型');
      return;
    }
    setSelected([...selected, id]);
    if (!refId) setRefId(id);
  };

  const removeFromCompare = (id: string) => {
    const next = selected.filter((item) => item !== id);
    setSelected(next);
    if (refId === id) setRefId(next[0] ?? null);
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
  };

  const definition = METRICS[metric];
  const legend =
    metric === 'value'
      ? 'S–D · 性价比分位'
      : metric === 'score'
        ? 'T0–T5 · 综合指数'
        : metric === 'deepswe'
          ? 'DeepSWE v1.1 · 实测'
          : 'USD / 1M tokens';

  return (
    <>
      <a className="skip-link" href="#ladder">
        跳到榜单
      </a>
      <div className="backdrop" aria-hidden="true">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
        <div className="orb orb-c" />
        <div className="grid-lines" />
      </div>

      <Header asOf={DATA.asOf} onAbout={() => setAboutOpen(true)} />

      <main className="shell">
        <Hero counts={DATA.counts} top={topModel} labs={LABS} onOpenDetail={setDetailId} />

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
          searchRef={searchRef}
        />

        <section className="board" id="board">
          <div className="board-head">
            <div>
              <h2>{definition.title}</h2>
              <p>{definition.sub}</p>
            </div>
            <div className="board-meta">
              <span className="result-pill" aria-live="polite">
                {rows.length} / {MODELS.length}
              </span>
              <span className="mini-legend">
                <span>
                  <i style={{ '--c': metric === 'value' ? '#a78bfa' : '#67e8f9' } as CSSProperties} />
                  {legend}
                </span>
              </span>
            </div>
          </div>

          <Ladder
            rows={rows}
            metric={metric}
            dir={currentDir}
            selected={selected}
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
            数据来源{' '}
            <a href="https://models.dev" target="_blank" rel="noreferrer">
              models.dev
            </a>{' '}
            · Benchmark 来源见模型详情 · 本站不是 models.dev 官方项目
          </p>
          <p className="footer-dim">MIT · React + Vite + TypeScript</p>
        </div>
      </footer>

      {selected.length > 0 && (
        <div className="compare-tray">
          <div className="tray-inner">
            <div className="tray-label">
              <span className="live-dot" />
              对比清单 <b>{selected.length}/4</b>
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
                      aria-label={`移除 ${model.name}`}
                    >
                      <Icon name="x" size={11} />
                    </button>
                  </span>
                );
              })}
            </div>
            <div className="tray-actions">
              <button className="ghost-btn tray-clear" type="button" onClick={clearSelection}>
                清空
              </button>
              <button
                className="primary-btn"
                type="button"
                disabled={selected.length < 2}
                onClick={() => setCompareOpen(true)}
                title={selected.length < 2 ? '至少选择 2 个模型才能对比' : '打开并排对比'}
              >
                {selected.length < 2 ? `再选 ${2 - selected.length} 个` : '对比模型'}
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
          selected={selected.includes(detailModel.id)}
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
