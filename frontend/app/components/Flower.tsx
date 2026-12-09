/** Five-petal purple flower (favicon shape, no centre detail). Decorative only. */
export function Flower({ size = 40, className = "", style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  const petals = [0, 72, 144, 216, 288].map((deg) => {
    const r = (deg - 90) * (Math.PI / 180);
    return { cx: 50 + 24 * Math.cos(r), cy: 50 + 24 * Math.sin(r) };
  });
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" focusable="false" className={className} style={style}>
      <g fill="#5F63B5">
        {petals.map((p, i) => <circle key={i} cx={p.cx} cy={p.cy} r={22} />)}
        <circle cx={50} cy={50} r={24} />
      </g>
      <circle cx={50} cy={50} r={9} fill="#fff" />
    </svg>
  );
}

/** Small cluster of three flowers used beside headings and in corners. */
export function FlowerCluster({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex items-end gap-0.5 ${className}`}>
      <Flower size={14} style={{ transform: "rotate(-12deg)", opacity: 0.55 }} />
      <Flower size={20} style={{ transform: "rotate(18deg)" }} />
      <Flower size={11} style={{ transform: "rotate(40deg)", opacity: 0.4 }} />
    </span>
  );
}
