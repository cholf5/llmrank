import { useEffect, useRef } from 'react';
import type { Counts } from '../lib/types';
import { BENCHMARKS } from '../data';
import { WEIGHTS } from '../lib/config';
import { Icon } from './Icon';

export function AboutModal({
  asOf,
  counts,
  onClose,
}: {
  asOf: string;
  counts: Counts;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  return (
    <div className="modal-layer" role="presentation">
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal-panel about-panel" role="dialog" aria-modal="true" aria-labelledby="aboutTitle">
        <header className="modal-head">
          <div>
            <p className="eyebrow">METHODOLOGY</p>
            <h2 id="aboutTitle">这座天梯是怎么排的</h2>
          </div>
          <button ref={closeRef} className="icon-btn close-btn" type="button" onClick={onClose} aria-label="关闭说明">
            <Icon name="x" />
          </button>
        </header>

        <div className="about-body">
          <section>
            <h3>数据来源</h3>
            <p>
              模型名称、上下文、价格、能力标记、发布时间等字段来自{' '}
              <a href="https://models.dev" target="_blank" rel="noreferrer">
                models.dev
              </a>{' '}
              的公开 API。原始条目按 canonical model 去重，只保留输出文本的通用对话模型；绘图、视频、语音、向量化、
              重排序、OCR、检测、审核等专用模型不进入天梯。当前快照：<b>{asOf}</b>，共{' '}
              <b>{counts.models}</b> 个模型、<b>{counts.labs}</b> 家实验室、<b>{counts.providers}</b> 个渠道。
            </p>
          </section>

          <section>
            <h3>规格指数</h3>
            <p>
              models.dev 不提供跑分或 Elo。这里的“综合指数”不是实测能力，而是由公开规格推导的选型参考分。
              各分项先归一化到 0–100，再按权重相加：
            </p>
            <div className="weight-list">
              {WEIGHTS.map(([label, weight]) => (
                <div className="weight-row" key={label}>
                  <span>{label}</span>
                  <div className="weight-track">
                    <i style={{ width: `${(weight / 24) * 100}%` }} />
                  </div>
                  <b>{weight}%</b>
                </div>
              ))}
            </div>
            <p className="fine-print">
              价格定位使用对数尺度，价格越高得分越高——它只是“模型档位”的代理信号，并不代表更贵一定更强。
              上下文、输出、新近度与知识截止同样使用对数或时间归一化。
            </p>
          </section>

          <section>
            <h3>实测能力</h3>
            <p>
              实测能力独立于规格指数，避免 benchmark 覆盖不足时把缺失当 0 分。当前接入：
            </p>
            <ul className="about-list">
              {BENCHMARKS.benchmarks.map((benchmark) => (
                <li key={benchmark.id}>
                  <b>{benchmark.name}</b> · {benchmark.source} ·{' '}
                  {benchmark.coverage === 'partial' ? '部分覆盖' : benchmark.coverage === 'pending' ? '待同步' : '完整'}
                  <br />
                  <span className="fine-print">{benchmark.description}</span>
                </li>
              ))}
            </ul>
            <p className="fine-print">
              Benchmark 分数来自对应榜单的公开结果，按来源与日期标注；不同 scaffold、采样设置与题集版本不可直接比较。
              缺失分数时，未上榜的模型显示 “未收录”，尚未接入的榜单显示 “待同步”，都不会参与排名。
            </p>
          </section>

          <section>
            <h3>性价比</h3>
            <p>
              性价比 = 能力分 ÷ 混合价，其中混合价 =（输入价 × 3 + 输出价）÷ 4，按 3:1 的输入/输出用量估算。
              性价比分是数据集内的百分位排名，最高为 100；<code>×N</code> 表示相对中位模型的倍数。
              免费模型按 $0.05 的地板价计算，避免除零。
            </p>
          </section>

          <section>
            <h3>数据更新</h3>
            <p>
              GitHub Pages 是纯静态托管，数据更新通过 GitHub Actions 完成：定时或手动触发数据同步脚本，
              重新生成 <code>src/data/models.json</code> 与 <code>src/data/benchmarks.json</code>，
              校验通过后重新构建并部署。同步失败时保留上一版数据，不发布半成品。
            </p>
          </section>

          <section>
            <h3>怎么读</h3>
            <ul className="about-list">
              <li><b>综合天梯</b>：快速找规格最全、定位最高的模型。</li>
              <li><b>DeepSWE 能力榜</b>：只看有实测数据的模型，缺失显示 —。</li>
              <li><b>性价比天梯</b>：预算敏感、批量调用场景。</li>
              <li><b>比较</b>：点行尾的 + 加入清单，最多 4 个；可设参照模型。</li>
            </ul>
          </section>

          <div className="about-foot">
            <span>
              数据更新：<b>{asOf}</b>
            </span>
            <a className="primary-btn" href="https://models.dev" target="_blank" rel="noreferrer">
              查看 models.dev
              <Icon name="external" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
