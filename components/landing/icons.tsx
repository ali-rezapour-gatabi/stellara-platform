import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

const base: P = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export function SearchIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

export function MoonIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M20.7 14.3A9.3 9.3 0 0 1 9.6 3.2a9.2 9.2 0 1 0 11.1 11.1Z" />
    </svg>
  );
}

export function FullscreenIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M4 9V4h5" />
      <path d="M20 9V4h-5" />
      <path d="M4 15v5h5" />
      <path d="M20 15v5h-5" />
    </svg>
  );
}

export function HomeIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5h13V10" />
      <path d="M10 19.5v-5h4v5" />
    </svg>
  );
}

export function GalaxyIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="3" />
      <ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-28 12 12)" />
      <circle cx="19.2" cy="6.7" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function StarIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M12 2.5l2.3 7.2 7.2 2.3-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3Z" />
    </svg>
  );
}

export function CertificateIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M6 3h12v18l-6-3.5L6 21V3Z" />
      <path d="M12 7.2l1.15 2.4 2.65.38-1.9 1.87.45 2.65L12 13.25l-2.35 1.25.45-2.65-1.9-1.87 2.65-.38Z" />
    </svg>
  );
}

export function ClockIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function PauseIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M9 5.5v13" />
      <path d="M15 5.5v13" />
    </svg>
  );
}

export function PlayIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M8 5.5 18 12 8 18.5Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SlowerIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M5 12h14" />
    </svg>
  );
}

export function FasterIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function CloseIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="m6 6 12 12" />
      <path d="m18 6-12 12" />
    </svg>
  );
}

export function ArrowLeftIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  );
}

export function BookIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M12 6c-2-1.5-4.5-2-7-2v14c2.5 0 5 .5 7 2 2-1.5 4.5-2 7-2V4c-2.5 0-5 .5-7 2Z" />
      <path d="M12 6v14" />
    </svg>
  );
}

export function InfoIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="7.8" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function EyeIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

export function EyeOffIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="M4 4l16 16" />
      <path d="M9.5 6.2A9.7 9.7 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a17 17 0 0 1-3.4 4" />
      <path d="M6.4 7.4A16 16 0 0 0 2.5 12S6 18.2 12 18.2c1.1 0 2.1-.2 3.1-.5" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

export function CompassIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9Z" />
    </svg>
  );
}

export function SparklesIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="m12 3 1.4 4.1L17.5 8.5l-4.1 1.4L12 14l-1.4-4.1-4.1-1.4 4.1-1.4Z" />
      <path d="m18.5 14.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z" />
    </svg>
  );
}

export function ChevronLeftIcon(props: P) {
  return (
    <svg {...base} {...props}>
      <path d="m14.5 6-6 6 6 6" />
    </svg>
  );
}

export function BrandMark(props: P) {
  return (
    <svg viewBox="0 0 40 40" fill="none" {...props}>
      <ellipse
        cx="20"
        cy="20"
        rx="16.5"
        ry="5.6"
        transform="rotate(-24 20 20)"
        stroke="rgba(231,236,245,.62)"
        strokeWidth="1.4"
      />
      <circle cx="20" cy="20" r="8.4" fill="url(#st-brand-grad)" />
      <path
        d="M20 5.8l1.75 4.85 4.85 1.75-4.85 1.75L20 19l-1.75-4.85-4.85-1.75 4.85-1.75Z"
        fill="#fff"
        opacity="0.92"
      />
      <defs>
        <radialGradient
          id="st-brand-grad"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(17 16) rotate(55) scale(14)"
        >
          <stop stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#a9c7ff" />
          <stop offset="0.75" stopColor="#4d7fe0" />
          <stop offset="1" stopColor="#1b2e63" />
        </radialGradient>
      </defs>
    </svg>
  );
}
