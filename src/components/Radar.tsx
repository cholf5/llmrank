import type { Model } from '../lib/types';
import type { MessageKey } from '../lib/i18n';
import { logNorm } from '../lib/format';
import { useI18n } from '../lib/locale-context';

export function Radar({
  models,
  refId,
  colors,
}: {
  models: Model[];
  refId: string;
  colors: string[];
}) {
  const { t } = useI18n();
  const W = 340;
  const H = 320;
  const cx = 170;
  const cy = 156;
  const R = 104;

  const axes: Array<{ labelKey: MessageKey; get: (model: Model) => number }> = [
    { labelKey: 'radar.score', get: (model: Model) => model.score / 100 },
    { labelKey: 'radar.ctx', get: (model: Model) => logNorm(model.ctx, 16000, 1050000) },
    { labelKey: 'radar.out', get: (model: Model) => logNorm(model.out, 4000, 131072) },
    { labelKey: 'radar.value', get: (model: Model) => (model.value ?? 0) / 100 },
    {
      labelKey: 'radar.caps',
      get: (model: Model) =>
        ((model.reasoning ? 1 : 0) +
          (model.tool ? 1 : 0) +
          (model.structured ? 1 : 0) +
          (model.vision ? 1 : 0)) /
        4,
    },
    { labelKey: 'radar.eco', get: (model: Model) => logNorm(model.providers, 1, 200) },
  ];

  const n = axes.length;
  const point = (index: number, value: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / n;
    return [cx + Math.cos(angle) * R * value, cy + Math.sin(angle) * R * value] as const;
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('radar.aria')}>
      {[1, 2, 3, 4].map((ring) => {
        const ratio = ring / 4;
        const points = axes.map((_, index) => point(index, ratio).join(',')).join(' ');
        return (
          <polygon
            key={ring}
            points={points}
            fill="none"
            stroke={`rgba(148,163,184,${ring === 4 ? 0.24 : 0.1})`}
            strokeWidth="1"
          />
        );
      })}

      {axes.map((_, index) => {
        const [x, y] = point(index, 1);
        return <line key={index} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(148,163,184,.12)" />;
      })}

      {axes.map((axis, index) => {
        const [x, y] = point(index, 1.17);
        const anchor = Math.abs(x - cx) < 12 ? 'middle' : x > cx ? 'start' : 'end';
        return (
          <text
            key={axis.labelKey}
            x={x}
            y={y + 3}
            fill="#8b9bb4"
            fontSize="9.5"
            textAnchor={anchor}
            fontFamily="system-ui, sans-serif"
          >
            {t(axis.labelKey)}
          </text>
        );
      })}

      {models.map((model, index) => {
        const color = colors[index] ?? '#67e8f9';
        const isRef = model.id === refId;
        const points = axes
          .map((axis, axisIndex) => point(axisIndex, Math.max(0.035, axis.get(model))).join(','))
          .join(' ');

        return (
          <g key={model.id}>
            <polygon
              points={points}
              fill={color}
              fillOpacity="0.11"
              stroke={color}
              strokeWidth={isRef ? 2.4 : 1.7}
              strokeDasharray={isRef ? '5 4' : undefined}
            />
            {axes.map((axis, axisIndex) => {
              const [x, y] = point(axisIndex, Math.max(0.035, axis.get(model)));
              return <circle key={axisIndex} cx={x} cy={y} r="2" fill={color} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}
