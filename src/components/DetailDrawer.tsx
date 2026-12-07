import { useEffect, useRef, type CSSProperties } from 'react';
import type { Model } from '../lib/types';
import { BENCHMARKS, LABS, benchmarkScore } from '../data';
import { CAPS, tierForScore } from '../lib/config';
import {
  fmtBenchmark,
  fmtDateFull,
  fmtKnowledge,
  fmtPrice,
  fmtTokens,
  fmtX,
} from '../lib/format';
import { Icon } from './Icon';

const PART_META: Array<[keyof Model['parts'], string, number]> = [
  ['ctx', '上下文', 24],
  ['out', '输出上限', 12],
  ['price', '价格定位', 22],
  ['recency', '新近度', 10],
  ['caps', '能力标记', 24],
  ['knowledge', '知识截止', 4],
  ['ecosystem', '渠道生态', 4],
];

export function DetailDrawer({
  model,
  selected,
  onToggleSelect,
  onClose,
}: {
  model: Model;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const lab = LABS[model.lab] ?? { name: model.lab, code: '?', color: '#94a3b8' };
  const tier = tierForScore(model.score);
  const path = String(model.path || model.id)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  const item = (label: string, value: string) => (
    <div className="detail-item">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );

  return (
    <div className="drawer-layer" role="presentation">
      <div className="modal-backdrop" onClick={onClose} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="detailTitle">
        <button ref={closeRef} className="icon-btn drawer-close" type="button" onClick={onClose} aria-label="关闭详情">
          <Icon name="x" />
        </button>

        <div className="detail-kicker">
          <span className="lab-badge" style={{ '--lab': lab.color } as CSSProperties}>
            {lab.code}
          </span>
          <span>
            <b>{lab.name}</b> · {model.status || '正式'} · {model.family || '通用模型'}
          </span>
        </div>
        <h2 className="detail-title" id="detailTitle">
          {model.name}
        </h2>
        <p className="detail-desc">{model.desc || '—'}</p>

        <div className="detail-scores">
          <div>
            <div className="detail-score">{model.score.toFixed(1)}</div>
            <div className="detail-score-label">综合指数</div>
          </div>
          <span className="detail-tier" style={{ '--tier': tier.color } as CSSProperties}>
            {tier.id} · {tier.label}
          </span>
        </div>
        <p className="detail-quick">
          性价比 <b>{model.value.toFixed(1)}</b>
          {model.valueX != null ? ` · ×${fmtX(model.valueX)}` : ''} · 渠道 <b>{model.providers} 家</b> ·{' '}
          {model.open ? '开放权重' : '闭源'}
        </p>

        <div className="detail-section">
          <h3>指数构成</h3>
          <div className="score-parts">
            {PART_META.map(([key, label, max]) => {
              const value = Number(model.parts[key] || 0);
              return (
                <div className="score-part" key={key}>
                  <span>{label}</span>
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
          <h3>规格</h3>
          <div className="detail-grid">
            {item('上下文', fmtTokens(model.ctx))}
            {item('最大输出', fmtTokens(model.out))}
            {item('输入价 /M', fmtPrice(model.costIn))}
            {item('输出价 /M', fmtPrice(model.costOut))}
            {item('混合价 /M', fmtPrice(model.blend))}
            {item('缓存读取 /M', fmtPrice(model.costCache))}
            {item('渠道覆盖', `${model.providers} 家`)}
            {item('知识截止', fmtKnowledge(model.knowledge))}
            {item('发布', fmtDateFull(model.release))}
            {item('更新', fmtDateFull(model.updated))}
          </div>
        </div>

        <div className="detail-section">
          <h3>实测能力</h3>
          <div className="bench-list">
            {BENCHMARKS.benchmarks.map((benchmark) => {
              const value = benchmarkScore(model.id, benchmark.id);
              const state = value == null ? (benchmark.coverage === 'pending' ? 'pending' : 'missing') : '';
              return (
                <div className="bench-row" key={benchmark.id}>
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
                        ? '待同步'
                        : '未收录'}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="detail-note">
            Benchmark 数据来自对应榜单的公开结果，按来源与日期标注；不同 scaffold 的分数不可直接比较。
          </p>
        </div>

        <div className="detail-section">
          <h3>能力与模态</h3>
          <div className="detail-chips">
            {CAPS.map((cap) => (
              <span className={`detail-chip ${model[cap.key] ? 'on' : ''}`} key={cap.key}>
                <Icon name={cap.icon} size={12} />
                {cap.label}
              </span>
            ))}
            <span className={`detail-chip ${model.open ? 'on' : ''}`}>
              <Icon name={model.open ? 'unlock' : 'lock'} size={12} />
              {model.open ? '开放权重' : '闭源'}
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
            {selected ? '移出对比' : '加入对比'}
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
          报价样本来自 {model.repProviderName}；不同渠道价格可能不同。规格指数由公开规格推导，不是基准测试成绩。
        </p>
      </div>
    </div>
  );
}
