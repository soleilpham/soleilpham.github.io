import { Flower } from "./Flower";

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((b, i) => (
        <li key={i} className="flex gap-2.5 text-base text-slate-600 leading-relaxed">
          <Flower size={13} className="shrink-0 mt-[0.45rem]" />
          <span>{b}</span>
        </li>
      ))}
    </ul>
  );
}
