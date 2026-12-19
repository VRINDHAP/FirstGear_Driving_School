// Surya (Instructor Portal) — Crisp monochrome SVG artwork for Black & White cards.
// Every illustration uses `currentColor` so it automatically adapts to white cards
// (black line art) and inverted black cards (white line art).

interface SvgProps {
  className?: string;
}

/** Subtle architectural dot-grid accent for dark / highlighted cards. */
export function CardDotPattern({ className = "text-white/10" }: SvgProps) {
  return (
    <svg
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      aria-hidden="true"
    >
      <defs>
        <pattern id="fg-dot-grid" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#fg-dot-grid)" />
    </svg>
  );
}

/** Minimal geometric steering wheel — used on lesson count / active lesson cards. */
export function SteeringWheelSvg({ className = "h-12 w-12" }: SvgProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="24" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="18" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" opacity="0.55" />
      <circle cx="32" cy="32" r="5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 28L27 31M55 28L37 31M32 37V56" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M22 14L26 20M42 14L38 20" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.45" />
    </svg>
  );
}

/** Minimal lined evaluation card — used on notes-to-write / progress cards. */
export function NotebookSvg({ className = "h-12 w-12" }: SvgProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="12" y="8" width="40" height="48" rx="6" stroke="currentColor" strokeWidth="1.5" />
      <path d="M22 8V14H42V8" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M20 26H44M20 34H38M20 42H32" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="42" cy="43" r="5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M39.8 43L41.4 44.6L44.5 41.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Architectural speedometer / dial — used on hours taught & earnings cards. */
export function SpeedGaugeSvg({ className = "h-12 w-12" }: SvgProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path d="M10 44A22 22 0 1 1 54 44" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M16 44A16 16 0 1 1 48 44" stroke="currentColor" strokeWidth="1" strokeDasharray="2 4" opacity="0.6" />
      <path d="M32 44L43 27" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="32" cy="44" r="3.5" fill="currentColor" />
      <path d="M18 51H46" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

/** Stylized route / road path — used on timetable & pick-up cards. */
export function RouteMapSvg({ className = "h-12 w-12" }: SvgProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 48C16 36 28 36 32 32C36 28 48 28 48 16"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="4 4"
        strokeLinecap="round"
      />
      <circle cx="16" cy="48" r="4.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="16" cy="48" r="1.5" fill="currentColor" />
      <circle cx="48" cy="16" r="6" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="48" cy="16" r="2" fill="currentColor" />
      <rect x="8" y="8" width="48" height="48" rx="10" stroke="currentColor" strokeWidth="1" opacity="0.25" />
    </svg>
  );
}

/** Check seal — used on completed lessons / success cards. */
export function CheckSealSvg({ className = "h-12 w-12" }: SvgProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="22" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="16" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
      <path d="M23 32.5L29 38.5L41.5 25.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Minimal geometric road horizon — used inside empty state cards. */
export function EmptyRoadSvg({ className = "h-20 w-36" }: SvgProps) {
  return (
    <svg viewBox="0 0 160 88" fill="none" className={className} aria-hidden="true">
      <path d="M12 68H148" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.35" />
      <path d="M62 68L76 26H84L98 68" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M80 32V38M80 44V51M80 57V64" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="80" cy="17" r="4" stroke="currentColor" strokeWidth="1.3" opacity="0.6" />
      <path d="M28 68C32 54 44 54 48 68" stroke="currentColor" strokeWidth="1.2" opacity="0.4" />
      <path d="M114 68C118 58 128 58 132 68" stroke="currentColor" strokeWidth="1.2" opacity="0.4" />
    </svg>
  );
}

/** Minimal warning prism — used on breakdown / leave alert cards. */
export function AlertPrismSvg({ className = "h-12 w-12" }: SvgProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M32 10L55 50H9L32 10Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M32 24V37" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="43.5" r="1.8" fill="currentColor" />
      <path d="M16 54H48" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" opacity="0.45" />
    </svg>
  );
}
