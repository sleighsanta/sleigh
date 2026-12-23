import { BRAND_ASSETS } from "@/config/brandArt";

/* The SLEIGH mark: a reindeer and loaded sleigh on a transparent background. */
export function Mark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return <img src={BRAND_ASSETS.mark} alt="" aria-hidden="true" width={size} height={size} className={`inline-block shrink-0 object-contain ${className}`} style={{ width: size, height: size }} />;
}

export function Wordmark({ className = "", size = 26 }: { className?: string; size?: number }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Mark size={size} />
      <span style={{ fontSize: size * 0.78, fontWeight: 700, letterSpacing: "0.04em", lineHeight: 1 }}>
        SLEIGH
      </span>
    </span>
  );
}
