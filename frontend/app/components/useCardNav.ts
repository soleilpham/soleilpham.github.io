import { useCallback, useState } from "react";

/** Props that let one popup step to its neighbours on the same page. */
export type CardNav = {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
};

/**
 * Shared open-state for a list of cards so the popup can show ← / → arrows
 * that move through every item listed on the current page.
 */
export function useCardNav(count: number, initialIndex: number | null = null) {
  const [openIndex, setOpenIndex] = useState<number | null>(initialIndex);
  return useCallback(
    (i: number): CardNav => ({
      open: openIndex === i,
      onOpen: () => setOpenIndex(i),
      // A dialog closing because we moved to a neighbour must not close the new one.
      onClose: () => setOpenIndex((cur) => (cur === i ? null : cur)),
      // No wrap-around: no ← on the first item, no → on the last.
      onPrev: i > 0 ? () => setOpenIndex(i - 1) : undefined,
      onNext: i < count - 1 ? () => setOpenIndex(i + 1) : undefined,
    }),
    [openIndex, count],
  );
}
