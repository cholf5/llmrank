import type { CSSProperties } from 'react';
import type { Model } from '../lib/types';
import { RADAR_AXES, radarReading } from '../lib/radar';
import { useI18n } from '../lib/locale-context';

const MISSING_MARK = 0.56;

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
  const n = RADAR_AXES.length;

  const point = (index: number, value: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / n;
    return [cx + Math.cos(angle) * R * value, cy + Math.sin(angle) * R * value] as const;
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('radar.aria')}>
      {[1, 2, 3, 4].map((ring) => {
        const ratio = ring / 4;
        const points = RADAR_AXES.map((_, index) => point(index, ratio).join(',')).join(' ');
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

      {RADAR_AXES.map((_, index) => {
        const [x, y] = point(index, 1);
        return <line key={index} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(148,163,184,.12)" />;
      })}

      {RADAR_AXES.map((axis, index) => {
        const [x, y] = point(index, 1.17);
        const anchor = Math.abs(x - cx) < 12 ? 'middle' : x > cx ? 'start' : 'end';
        return (
          <text
            key={axis.key}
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
        const readings = RADAR_AXES.map((axis) => radarReading(model, axis));
        const available = readings
          .map((reading, axisIndex) => (reading.pct == null ? -1 : axisIndex))
          .filter((axisIndex) => axisIndex >= 0);
        const complete = available.length === n;

        return (
          <g key={model.id}>
            {complete ? (
              <polygon
                points={readings
                  .map((reading, axisIndex) =>
                    point(axisIndex, Math.max(0.035, (reading.pct ?? 0) / 100)).join(','),
                  )
                  .join(' ')}
                fill={color}
                fillOpacity="0.11"
                stroke={color}
                strokeWidth={isRef ? 2.4 : 1.7}
                strokeDasharray={isRef ? '5 4' : undefined}
              />
            ) : (
              // A missing board breaks the outline instead of inventing a
              // vertex at zero: segments only join neighbouring axes that
              // both have a measured rank.
              available.slice(1).map((axisIndex, position) => {
                const previous = available[position];
                const [x1, y1] = point(
                  previous,
                  Math.max(0.035, (readings[previous].pct ?? 0) / 100),
                );
                const [x2, y2] = point(
                  axisIndex,
                  Math.max(0.035, (readings[axisIndex].pct ?? 0) / 100),
                );
                return (
                  <line
                    key={axisIndex}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={color}
                    strokeWidth={isRef ? 2.2 : 1.5}
                    strokeDasharray={isRef ? '5 4' : '4 3'}
                  />
                );
              })
            )}
            {readings.map((reading, axisIndex) => {
              if (reading.pct == null) return null;
              const [x, y] = point(axisIndex, Math.max(0.035, reading.pct / 100));
              return <circle key={axisIndex} cx={x} cy={y} r="2" fill={color} />;
            })}
            {readings.map((reading, axisIndex) => {
              if (reading.pct != null) return null;
              const [x, y] = point(axisIndex, MISSING_MARK);
              return (
                <text
                  key={`missing-${axisIndex}`}
                  x={x}
                  y={y + 3}
                  fill="#64748b"
                  fontSize="11"
                  textAnchor="middle"
                >
                  –
                </text>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Compact board positions under the radar. The chart communicates shape; this
 * strip keeps the literal "第 N / 共 M" the ladder ranks use.
 */
export function RadarRanks({ models, colors }: { models: Model[]; colors: string[] }) {
  const { t } = useI18n();

  return (
    <table className="radar-ranks">
      <caption className="sr-only">{t('radar.rankCaption')}</caption>
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">{t('radar.rankDimension')}</span>
          </th>
          {models.map((model, index) => (
            <th key={model.id} scope="col" title={model.name}>
              <i aria-hidden="true" style={{ background: colors[index] } as CSSProperties} />
              <span className="sr-only">{model.name}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {RADAR_AXES.map((axis) => {
          const readings = models.map((model) => radarReading(model, axis));
          const ranks = readings
            .map((reading) => reading.rank)
            .filter((rank): rank is number => rank != null);
          const best = ranks.length ? Math.min(...ranks) : null;
          return (
            <tr key={axis.key}>
              <th scope="row">{t(axis.labelKey)}</th>
              {readings.map((reading, index) => (
                <td
                  key={models[index].id}
                  className={reading.rank != null && reading.rank === best ? 'best' : undefined}
                  title={
                    reading.rank == null
                      ? undefined
                      : t('radar.rankCell', {
                          rank: reading.rank,
                          total: reading.total,
                        })
                  }
                >
                  {reading.rank == null ? '—' : `${reading.rank}/${reading.total}`}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
