import type { CSSProperties } from 'react';
import type { Counts, LabMeta, Model } from '../lib/types';
import { fmtDate, fmtPrice, fmtTokens } from '../lib/format';
import { tierForScore } from '../lib/config';

interface HeroProps {
  counts: Counts;
  top: Model | undefined;
  labs: Record<string, LabMeta>;
  onOpenDetail: (id: string) => void;
}

export function Hero({ counts, top, labs, onOpenDetail }: HeroProps) {
  const lab = top ? labs[top.lab] : undefined;
  const tier = top ? tierForScore(top.score) : undefined;

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span />
            OPEN LLM LEADERBOARD
            <span />
          </p>
          <h1>
            把大模型
            <br />
            <span className="grad-text">放上天梯。</span>
          </h1>
          <p className="lede">
            基于 <a href="https://models.dev" target="_blank" rel="noreferrer">models.dev</a>{' '}
            的公开规格与价格，再加上 DeepSWE 等独立 benchmark，把 <b>{counts.models}</b>{' '}
            个通用模型重新排成一座天梯。规格分与实测能力分开呈现，缺失数据不伪造。
          </p>
          <div className="hero-badges" aria-label="功能">
            <span>
              <i className="dot dot-cyan" />
              规格指数
            </span>
            <span>
              <i className="dot dot-violet" />
              DeepSWE 实测
            </span>
            <span>
              <i className="dot dot-emerald" />
              并排对比
            </span>
          </div>
        </div>

        <aside
          className="champion-card"
          role="button"
          tabIndex={0}
          aria-label={top ? `查看综合榜首 ${top.name} 的详情` : '暂无榜首'}
          onClick={() => top && onOpenDetail(top.id)}
          onKeyDown={(event) => {
            if (top && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault();
              onOpenDetail(top.id);
            }
          }}
        >
          <div className="champion-glow" aria-hidden="true" />
          <div className="champion-head">
            <span className="champion-tag">
              <span className="crown">♛</span> 综合榜首
            </span>
            <span className="champion-rank">#1</span>
          </div>
          {top && lab && tier ? (
            <>
              <div className="champion-lab" style={{ '--lab': lab.color } as CSSProperties}>
                <i className="lab-dot" />
                <b>{lab.name}</b>
                <span>·</span>
                <span>{top.family || '通用模型'}</span>
              </div>
              <h2>{top.name}</h2>
              <p>{top.desc || 'models.dev 收录的通用大模型。'}</p>
              <div className="champion-score-row">
                <div className="champion-score">
                  <strong>{top.score.toFixed(1)}</strong>
                  <span>综合指数</span>
                </div>
                <div className="champion-mini">
                  <div>
                    <span>上下文</span>
                    <b>{fmtTokens(top.ctx)}</b>
                  </div>
                  <div>
                    <span>输入 / 输出</span>
                    <b>
                      {fmtPrice(top.costIn)} / {fmtPrice(top.costOut)}
                    </b>
                  </div>
                  <div>
                    <span>渠道</span>
                    <b>{top.providers} 家</b>
                  </div>
                </div>
              </div>
              <div className="champion-bar">
                <i style={{ width: `${Math.min(100, top.score)}%` }} />
              </div>
              <div className="champion-foot">
                <span>
                  发布 <b>{fmtDate(top.release)}</b> · {top.open ? '开放权重' : '闭源'}
                </span>
                <span>
                  {tier.id} · {tier.label} · 查看详情 →
                </span>
              </div>
            </>
          ) : (
            <p>正在读取模型数据…</p>
          )}
        </aside>
      </section>

      <section className="stat-strip" aria-label="数据概览">
        <div className="stat">
          <span className="stat-label">收录模型</span>
          <strong>{counts.models}</strong>
          <small>去重后的通用模型</small>
        </div>
        <div className="stat">
          <span className="stat-label">覆盖实验室</span>
          <strong>{counts.labs}</strong>
          <small>模型厂商 / 研究机构</small>
        </div>
        <div className="stat">
          <span className="stat-label">接入渠道</span>
          <strong>{counts.providers}</strong>
          <small>models.dev 供应商</small>
        </div>
        <div className="stat">
          <span className="stat-label">最长上下文</span>
          <strong>{fmtTokens(counts.longestContext)}</strong>
          <small>tokens</small>
        </div>
      </section>
    </>
  );
}
