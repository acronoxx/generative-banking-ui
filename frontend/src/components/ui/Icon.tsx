import type { ReactNode, SVGProps } from 'react'

export type IconName =
  | 'agent' | 'arrow-up' | 'arrow-right' | 'arrow-up-right' | 'bank'
  | 'card-lock' | 'check' | 'chevron-down' | 'close' | 'file'
  | 'help' | 'lightbulb' | 'paperclip' | 'plus' | 'search' | 'transfer' | 'user'
  | 'shield' | 'phone' | 'password' | 'edit' | 'download' | 'camera' | 'calendar' | 'mail' | 'bell' | 'card'
  | 'wallet' | 'savings' | 'copy' | 'filter' | 'clock' | 'receipt' | 'more' | 'back'

const paths: Record<IconName, ReactNode> = {
  shield: <path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5l8-3Zm-4 9 3 3 5-5" />,
  phone: <path d="M7 2h10v20H7V2Zm0 3h10M11 19h2" />,
  password: <path d="M3 10h18M5 14v4m-2-2h4m5-2v4m-2-2h4m5-2v4m-2-2h4" />,
  edit: <path d="m15 3 6 6M4 14 17 1l6 6L10 20l-8 2 2-8Z" />,
  download: <path d="M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5" />,
  camera: <><path d="M3 6h4l2-3h6l2 3h4v15H3V6Z" /><circle cx="12" cy="13" r="4" /></>,
  calendar: <path d="M4 5h16v17H4V5Zm3-3v6m10-6v6M4 10h16m-12 4h2m4 0h2m-8 4h2" />,
  mail: <path d="M2 4h20v16H2V4Zm0 1 10 8L22 5" />,
  bell: <path d="M4 18h16l-2-4V8A6 6 0 0 0 6 8v6l-2 4Zm6 3h4M12 1v1" />,
  card: <path d="M2 4h20v16H2V4Zm0 5h20M5 15h5" />,
  agent: <><circle cx="12" cy="7" r="3" /><path d="M6 9V7a6 6 0 0 1 12 0v2M5 8v4h3V8zm11 0v4h3V8zM12 14c-4 0-7 2-7 5v3h14v-3c0-3-3-5-7-5ZM18 12c0 2-2 2-4 2" /></>,
  'arrow-up': <path d="M12 20V4m-6 6 6-6 6 6" />,
  'arrow-right': <path d="M4 12h16m-6-6 6 6-6 6" />,
  'arrow-up-right': <path d="M6 18 18 6M7 6h11v11" />,
  bank: <path d="m2 8 10-6 10 6H2Zm0 14h20M3 19h18M5 10v7m5-7v7m4-7v7m5-7v7" />,
  'card-lock': <path d="M13 18H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h17a1 1 0 0 1 1 1v5M2 8h19M5 13h5M16 15v-2a2 2 0 0 1 4 0v2m-6 0h8v7h-8zM18 18v1" />,
  check: <path d="m5 12 4 4L19 6" />,
  'chevron-down': <path d="m5 9 7 7 7-7" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  file: <path d="M5 2h10l5 5v15H5V2Zm10 0v6h5M8 11h3m-3 4h3m-3 4h3m3-6 1 1 2-2m-3 5 1 1 2-2" />,
  help: <><circle cx="12" cy="12" r="10" /><path d="M9 8a3 3 0 0 1 6 1c0 2-3 2-3 4m0 4v.1" /></>,
  lightbulb: <path d="M9 18h6m-5 3h4m-5-5c0-2-3-3-3-7a6 6 0 0 1 12 0c0 4-3 5-3 7H9Zm3 0v-5m-2-3 2 3 2-3" />,
  paperclip: <path d="m8 13 7-7a3 3 0 0 1 4 4L9 20a5 5 0 0 1-7-7L13 2a3.5 3.5 0 0 1 5 5L8 17a2 2 0 0 1-3-3l9-9" />,
  plus: <path d="M12 3v18M3 12h18" />,
  search: <><circle cx="10" cy="10" r="6" /><path d="m15 15 6 6" /></>,
  transfer: <><path d="M2 6h19m-4-4 4 4-4 4M22 18H3m4-4-4 4 4 4" /><circle cx="11" cy="12" r="4" /></>,
  user: <><circle cx="12" cy="7" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
  wallet: <><path d="M4 6.5h15a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V5a3 3 0 0 1 3-3h13v4" /><path d="M21 11h-5a2 2 0 0 0 0 4h5" /><path d="M16 13h.01" /></>,
  savings: <><path d="M4 8h14a3 3 0 0 1 3 3v8H4a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3Zm2 0V5a2 2 0 0 1 2-2h7" /><path d="M17 13h.01M5 19v2m12-2v2" /></>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
  filter: <path d="M3 5h18l-7 8v5l-4 3v-8L3 5Z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  receipt: <path d="M5 2 7 4l2-2 3 2 3-2 2 2 2-2v20l-2-2-3 2-3-2-3 2-2-2-2 2V2Zm4 7h6m-6 4h8m-8 4h5" />,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  back: <path d="m15 18-6-6 6-6M9 12h12" />,
}

type IconProps = SVGProps<SVGSVGElement> & { name: IconName; size?: number }

export function Icon({ name, size = 20, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true" {...props}>
      {paths[name]}
    </svg>
  )
}
