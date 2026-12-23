/*
 * The night-train cabin before Enter: the project's illustration (public/scene/cabin*.webp). The Enter "dive" scales this element
 * towards the window; see .sl-art and .sl-cabin-art in globals.css.
 */
export function CabinScene({ className = "" }: { className?: string }) {
  return <div className={`sl-art sl-art-cabin ${className}`} aria-hidden="true" />;
}
