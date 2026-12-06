import { Icon } from './Icon';

export function Header({ asOf, onAbout }: { asOf: string; onAbout: () => void }) {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <a className="brand" href="./" aria-label="LLM Rank 首页">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 44 44" fill="none">
              <rect x="7" y="26" width="8" height="11" rx="2.5" fill="currentColor" opacity=".38" />
              <rect x="18" y="18" width="8" height="19" rx="2.5" fill="currentColor" opacity=".68" />
              <rect x="29" y="8" width="8" height="29" rx="2.5" fill="currentColor" />
              <path
                d="M9 20.5 20 12l11-5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity=".45"
              />
            </svg>
          </span>
          <span className="brand-copy">
            <strong>LLM Rank</strong>
            <small>LLM 天梯榜</small>
          </span>
        </a>

        <div className="header-right">
          <span className="source-pill">
            <span className="live-dot" />
            models.dev
            <span className="sep">·</span>
            <span>{asOf.replace(/-/g, '.')}</span>
          </span>
          <button className="ghost-btn" id="aboutBtn" type="button" onClick={onAbout}>
            <span className="btn-icon">
              <Icon name="info" />
            </span>
            榜单说明
          </button>
        </div>
      </div>
    </header>
  );
}
