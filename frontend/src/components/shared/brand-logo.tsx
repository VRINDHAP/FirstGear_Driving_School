import Link from "next/link";
import { cn } from "@/lib/utils";

interface FirstGearMarkProps {
  size?: number;
  className?: string;
}

/**
 * Refined monochrome FirstGear emblem — precision obsidian badge with a subtle
 * inner bezel, dual-ring steering mark, and balanced 3-spoke geometry.
 */
export function FirstGearMark({ size = 34, className }: FirstGearMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <rect width="36" height="36" rx="9.5" fill="#09090B" />
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="8.5"
        stroke="#FFFFFF"
        strokeOpacity="0.14"
        strokeWidth="1"
      />
      {/* Outer precision rim */}
      <circle cx="18" cy="18" r="9.75" stroke="#FFFFFF" strokeWidth="1.9" />
      {/* Subtle inner hub ring */}
      <circle cx="18" cy="18" r="2.6" fill="#FFFFFF" />
      {/* Sculpted steering spokes */}
      <path
        d="M8.6 16.4L15.6 17.5M27.4 16.4L20.4 17.5M18 20.6V27.4"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Precision top-center 12 o'clock marker (first-gear alignment stripe) */}
      <path
        d="M18 8.25V10.75"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
    </svg>
  );
}

interface BrandLogoProps {
  href?: string;
  subtitle?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Shared FirstGear wordmark & emblem with carefully tuned kerning, line height,
 * and breathing room between the company name and location/portal subtitle.
 */
export function BrandLogo({
  href = "/",
  subtitle = "Driving School · Pune",
  compact = false,
  className,
}: BrandLogoProps) {
  const content = (
    <span className={cn("group inline-flex items-center gap-3 select-none", className)}>
      <FirstGearMark
        size={compact ? 30 : 36}
        className="transition-transform duration-150 group-hover:scale-[1.03]"
      />
      <span className="flex flex-col justify-center">
        <span
          className={cn(
            "font-bold text-zinc-950 tracking-[-0.025em] leading-[1.12]",
            compact ? "text-[15px]" : "text-[17px]"
          )}
        >
          First<span className="font-semibold text-zinc-700">Gear</span>
        </span>
        <span
          className={cn(
            "text-zinc-500 leading-[1.2] whitespace-nowrap",
            compact
              ? "mt-[2px] text-[10.5px] font-medium tracking-[0.01em]"
              : "mt-[3px] text-[9.5px] font-semibold uppercase tracking-[0.16em]"
          )}
        >
          {subtitle}
        </span>
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} prefetch={true} className="inline-flex items-center focus:outline-none">
      {content}
    </Link>
  );
}
