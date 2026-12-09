import { useEffect, useRef, useState } from "react";
import { Media } from "./Media";
import type { CardNav } from "./useCardNav";

/**
 * Compact card that opens a detail popup when clicked or tapped.
 *
 * - The whole card is one <button>, so it works with mouse, touch, and keyboard alike.
 * - The popup is a native <dialog> (showModal): Esc closes it, focus is trapped inside it
 *   and returned to the card afterwards. Clicking the dimmed backdrop also closes it.
 * - `image` (a file in /public) is shown as a thumbnail on the card and as a banner in the popup.
 */
export function DetailCard({
  label,
  image,
  imageAlt,
  imageFit = "cover",
  summary,
  details,
  style,
  nav,
}: {
  /** Used for the accessible names of the card and dialog, e.g. the project title. */
  label: string;
  image?: string;
  imageAlt?: string;
  imageFit?: "cover" | "contain";
  /** Content shown on the card itself. */
  summary: React.ReactNode;
  /** Content shown in the popup below the image. */
  details: React.ReactNode;
  style?: React.CSSProperties;
  /** Optional shared state from useCardNav: enables ← / → between items on the page. */
  nav?: CardNav;
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = nav ? nav.open : localOpen;
  // Arrows show only when the page has more than one item; a missing side keeps its space.
  const hasNav = !!(nav?.onPrev || nav?.onNext);
  const setOpen = (v: boolean) => (nav ? (v ? nav.onOpen() : nav.onClose()) : setLocalOpen(v));
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // Focus the panel, not the first arrow, so no focus ring shows on open.
      d.querySelector<HTMLElement>(".detail-dialog-panel")?.focus({ preventScroll: true });
    }
    if (!open && d.open) d.close();
  }, [open]);


  return (
    <>
      <button
        type="button"
        className="detail-card animate-fade-up"
        style={style}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${label}: show details`}
      >
        {image && (
          <Media src={image} className="detail-card-thumb" style={imageFit === "contain" ? { objectFit: "contain", aspectRatio: "auto", background: "#fff" } : undefined} />
        )}
        <span className="detail-card-body brand-gradient">
          {summary}
          <span className="detail-card-hint" aria-hidden="true">
            View details <span className="detail-card-arrow">→</span>
          </span>
        </span>
      </button>

      <dialog
        ref={dialogRef}
        className="detail-dialog"
        aria-label={label}
        onClose={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" && nav?.onPrev) { e.preventDefault(); nav.onPrev(); }
          if (e.key === "ArrowRight" && nav?.onNext) { e.preventDefault(); nav.onNext(); }
        }}
        onClick={(e) => {
          // Clicks on the dimmed area (outside the white panel and arrows) close the popup.
          const t = e.target as HTMLElement;
          if (t === e.currentTarget || t.classList.contains("detail-dialog-row")) setOpen(false);
        }}
      >
        {open && (
          <div className="detail-dialog-row">
          {hasNav && (
            nav?.onPrev
              ? <button type="button" className="detail-side-arrow" aria-label="Previous item" onClick={nav.onPrev}>←</button>
              : <span className="detail-side-arrow detail-side-arrow--empty" aria-hidden="true" />
          )}
          <div className="detail-dialog-panel" tabIndex={-1}>
            <button
              type="button"
              className="detail-dialog-close"
              aria-label="Close"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>
            {image && (
              <Media
                src={image}
                alt={imageAlt ?? label}
                className="detail-dialog-image"
                eager
                style={imageFit === "contain"
                  ? { aspectRatio: "auto", objectFit: "contain", width: "92%", maxHeight: "60vh", margin: "1rem auto 0", background: "#fff" }
                  : undefined}
              />
            )}
            <div className="detail-dialog-body">{details}</div>
          </div>
          {hasNav && (
            nav?.onNext
              ? <button type="button" className="detail-side-arrow" aria-label="Next item" onClick={nav.onNext}>→</button>
              : <span className="detail-side-arrow detail-side-arrow--empty" aria-hidden="true" />
          )}
          </div>
        )}
      </dialog>
    </>
  );
}
