import { useId } from 'react'

interface Props {
  samples: number[]
  average: number
  accent: string
}

/** Lightweight SVG speed-over-time chart (no chart library). */
export function PerformanceChart({ samples, average, accent }: Props) {
  const gradientId = useId().replace(/:/g, '')
  const width = 640
  const height = 190
  const padX = 14
  const padTop = 18
  const padBottom = 26

  const series =
    samples.length >= 2
      ? samples
      : [Math.max(0, average * 0.82), average, Math.max(0, average * 0.94), average]

  const max = Math.max(20, ...series, average) * 1.22
  const innerW = width - padX * 2
  const innerH = height - padTop - padBottom
  const stepX = series.length > 1 ? innerW / (series.length - 1) : innerW

  const points = series.map((v, i) => {
    const x = padX + i * stepX
    const y = padTop + innerH - (Math.max(0, v) / max) * innerH
    return [x, Math.round(y * 10) / 10] as const
  })

  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y}`).join(' ')
  const area = `${line} L${points[points.length - 1][0].toFixed(1)} ${padTop + innerH} L${points[0][0].toFixed(1)} ${padTop + innerH} Z`
  const avgY = padTop + innerH - (average / max) * innerH

  const gridLines = [0.25, 0.5, 0.75, 1].map((f) => padTop + innerH - f * innerH)
  const labelStep = Math.max(1, Math.ceil(series.length / 6))

  return (
    <svg
      className="perf-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Speed over time, averaging ${Math.round(average)} words per minute`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.42" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {gridLines.map((y) => (
        <line
          key={y}
          x1={padX}
          x2={width - padX}
          y1={y}
          y2={y}
          stroke="rgba(148,163,224,0.12)"
          strokeDasharray="3 6"
        />
      ))}

      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={line}
        fill="none"
        stroke={accent}
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      <line
        x1={padX}
        x2={width - padX}
        y1={avgY}
        y2={avgY}
        stroke="rgba(233,236,255,0.28)"
        strokeDasharray="5 5"
      />

      {points.map(([x, y], i) =>
        series.length <= 40 || i % 4 === 0 || i === series.length - 1 ? (
          <circle key={i} cx={x} cy={y} r="2.6" fill="#0a0b1a" stroke={accent} strokeWidth="1.6" />
        ) : null,
      )}

      {series.map((_, i) =>
        i % labelStep === 0 || i === series.length - 1 ? (
          <text
            key={`t${i}`}
            x={padX + i * stepX}
            y={height - 6}
            fill="rgba(150,158,196,0.75)"
            fontSize="11"
            textAnchor={i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle'}
          >
            {i}s
          </text>
        ) : null,
      )}
    </svg>
  )
}
