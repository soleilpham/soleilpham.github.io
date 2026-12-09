import { useEffect, useRef } from "react";
import { publicUrl } from "../utils";

const isVideo = (src: string) => /\.(mp4|webm)$/i.test(src);

/**
 * Image or looping video. Videos are lazy: only a small poster image loads up front
 * (`<name>.poster.jpg` next to the video); the video itself downloads and plays only
 * while it is on screen, and pauses when scrolled away. Respects reduced-motion.
 */
export function Media({
  src, alt = "", className, style, eager = false,
}: { src: string; alt?: string; className?: string; style?: React.CSSProperties; eager?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const url = publicUrl(src);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return; // keep showing the poster
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (v.preload !== "auto") v.preload = "auto";
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      },
      { rootMargin: "200px 0px", threshold: 0.01 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [url]);

  if (!isVideo(src)) {
    return <img src={url} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" className={className} style={style} />;
  }
  return (
    <video
      ref={ref}
      src={url}
      poster={url.replace(/\.(mp4|webm)$/i, ".poster.jpg")}
      muted
      loop
      playsInline
      preload="none"
      aria-label={alt || undefined}
      className={className}
      style={style}
    />
  );
}
