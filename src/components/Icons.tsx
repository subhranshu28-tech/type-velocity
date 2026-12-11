import type { ReactNode } from 'react'

interface IconProps {
  name: IconName
  size?: number
  className?: string
}

export type IconName =
  | 'bolt'
  | 'meteor'
  | 'target'
  | 'orbit'
  | 'sound'
  | 'mute'
  | 'arrow'
  | 'trophy'
  | 'flame'
  | 'clock'
  | 'chart'
  | 'home'
  | 'refresh'
  | 'close'
  | 'user'
  | 'keyboard'
  | 'check'
  | 'spark'
  | 'car'
  | 'zombie'
  | 'rocket'
  | 'runner'

const PATHS: Record<IconName, ReactNode> = {
  bolt: <path d="M13 2 4.5 13.5H11l-1 8.5 9-12h-6.5L13 2Z" />,
  meteor: (
    <>
      <circle cx="15" cy="9" r="4.2" />
      <path d="M11.3 12.2 3 20.5M13.5 14.5 7 21M9 10 2.5 13.5" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.4" />
      <circle cx="12" cy="12" r="0.8" fill="currentColor" />
    </>
  ),
  orbit: (
    <>
      <circle cx="12" cy="12" r="3" />
      <ellipse cx="12" cy="12" rx="10" ry="4.6" transform="rotate(-28 12 12)" />
      <circle cx="20" cy="6.5" r="1.4" fill="currentColor" />
    </>
  ),
  sound: (
    <>
      <path d="M4 9.5h3.5L13 5v14L7.5 14.5H4Z" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9.5h3.5L13 5v14L7.5 14.5H4Z" />
      <path d="m17 9.5 4 5M21 9.5l-4 5" />
    </>
  ),
  arrow: <path d="M4 12h15m-5.5-5.5L19 12l-5.5 5.5" />,
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 5.5H5a3 3 0 0 0 3 5M16 5.5h3a3 3 0 0 1-3 5M12 13v4M8.5 20.5h7" />
    </>
  ),
  flame: <path d="M12 21c3.9 0 6.5-2.6 6.5-6 0-4.5-4.6-6.6-4.2-11.5C11 5 8 8.2 8 11c0-1.3-.4-2.3-1.2-3C6 9.6 5.5 11.4 5.5 13.4c0 4.2 2.4 7.6 6.5 7.6Z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  chart: <path d="M4 19.5h16M7 16V9M12 16V5M17 16v-4.5" />,
  home: <path d="M4 11 12 4l8 7v9h-5.5v-5.5h-5V20H4Z" />,
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20 4.5V10h-5.5" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c.7-3.6 3.4-5.5 7-5.5s6.3 1.9 7 5.5" />
    </>
  ),
  keyboard: (
    <>
      <rect x="2.5" y="6.5" width="19" height="12" rx="2.5" />
      <path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M8 14h8" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  spark: <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3Z" />,
  car: (
    <>
      <path d="M3 16.5h18M5 16.5v-3.2l1.8-4.1h7.4l2.8 4.1h2.5v3.2" />
      <circle cx="8" cy="17.8" r="1.7" />
      <circle cx="16.6" cy="17.8" r="1.7" />
      <path d="M9 9.2V6.5h4" />
    </>
  ),
  zombie: (
    <>
      <path d="M12 3.2a6.8 6.8 0 0 0-6.8 6.8c0 2 .9 3.4 1.9 4.4v5.1h3v-1.9h1.7v1.9h2.6v-1.9h1.7v1.9h3v-5.1c1-1 1.9-2.4 1.9-4.4A6.8 6.8 0 0 0 12 3.2Z" />
      <circle cx="9.6" cy="10" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.4" cy="10" r="0.9" fill="currentColor" stroke="none" />
      <path d="M10.2 13.6h3.6" />
    </>
  ),
  rocket: (
    <>
      <path d="M12 2.8c2.6 1.7 3.9 4.7 3.9 8L12 16.4 8.1 10.8c0-3.3 1.3-6.3 3.9-8Z" />
      <circle cx="12" cy="8.3" r="1.5" />
      <path d="M8.7 14.6 6.4 20l4.1-2M15.3 14.6 17.6 20l-4.1-2M12 17v4" />
    </>
  ),
  runner: (
    <>
      <circle cx="15.2" cy="4.8" r="1.9" />
      <path d="m13.9 8-2.6 3.8 2.7 2.1 1.3 5.3M11.3 11.8 8 13.1l-2 4.1M14 13.9l3.9 1.7M10.8 6.6 8.2 8" />
    </>
  ),
}

export function Icon({ name, size = 20, className }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="logo-mark"
    >
      <defs>
        <linearGradient id="tv-logo-grad" x1="6" y1="8" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c4b5fd" />
          <stop offset="0.5" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect x="1.2" y="1.2" width="45.6" height="45.6" rx="12" stroke="url(#tv-logo-grad)" strokeOpacity="0.55" />
      <path
        d="M9 29.5 33 10.5l-5.4 14.2L41 21 17 40l5.5-13.6L9 29.5Z"
        fill="url(#tv-logo-grad)"
      />
      <circle cx="37" cy="10" r="2.2" fill="#e9ecff" />
    </svg>
  )
}
