import type { SVGProps } from "react";

export type IconName =
  | "play"
  | "quiz"
  | "cards"
  | "match"
  | "order"
  | "terminal"
  | "subnet"
  | "scenario"
  | "project"
  | "check"
  | "close"
  | "install"
  | "library"
  | "progress"
  | "plus"
  | "trash"
  | "sparkles"
  | "back"
  | "next"
  | "refresh"
  | "clock"
  | "video"
  | "settings"
  | "bolt";

const paths: Record<IconName, React.ReactNode> = {
  play: <path d="M8 5l11 7-11 7V5z" fill="currentColor" stroke="none" />,
  quiz: <><path d="M9 9a3 3 0 1 1 4.6 2.5c-.9.6-1.6 1.2-1.6 2.5" /><path d="M12 17h.01" /></>,
  cards: <><rect x="3" y="6" width="14" height="13" rx="2" /><path d="M7 6V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-2" /></>,
  match: <><path d="M4 7h6M4 12h6M4 17h6" /><path d="M18 7h2M17 12h3M16 17h4" /></>,
  order: <><path d="M5 6h14M5 12h14M5 18h14" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>,
  terminal: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9l3 3-3 3M13 15h4" /></>,
  subnet: <><rect x="9" y="3" width="6" height="6" rx="1" /><rect x="3" y="15" width="6" height="6" rx="1" /><rect x="15" y="15" width="6" height="6" rx="1" /><path d="M12 9v3M6 15v-3h12v3" /></>,
  scenario: <><path d="M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3z" /><path d="M9 22h6" /></>,
  project: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5V3h6v1.5M8 9h8M8 13h8M8 17h5" /></>,
  check: <path d="M5 12l4 4L19 6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  install: <><path d="M12 3v12M7 10l5 5 5-5" /><path d="M4 19h16" /></>,
  library: <><path d="M4 5h6v14H4zM14 5h6v14h-6z" /><path d="M10 9h4" /></>,
  progress: <><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>,
  sparkles: <><path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z" /><path d="M19 15l.7 1.8L21.5 17l-1.8.7L19 19.5l-.7-1.8L16.5 17l1.8-.2L19 15z" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  refresh: <><path d="M20 11a8 8 0 1 0-2 6" /><path d="M20 5v6h-6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  video: <><rect x="3" y="5" width="14" height="14" rx="2" /><path d="M17 10l4-3v10l-4-3z" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></>,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />,
};

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 18, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}
