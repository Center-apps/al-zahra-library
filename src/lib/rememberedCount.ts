"use client";
// How many items a "Show more" list is showing, remembered for this browser tab, so that going
// Back to the list brings back the same results (and the page is tall enough for the scroll
// position to be restored). Each list passes its own key, e.g. the page address or the search.
import { useCallback, useEffect, useState } from "react";

const PREFIX = "count:";

export function useRememberedCount(key: string, initial: number) {
  const [state, setState] = useState({ key, n: initial });

  // When the list (key) changes, start from what was remembered for it, or the usual first page.
  // Read after loading, so the built page and the first render in the browser always match.
  useEffect(() => {
    let n = initial;
    try {
      const saved = Number(sessionStorage.getItem(PREFIX + key));
      if (saved > initial) n = saved;
    } catch {
      // storage blocked: always start with the first page
    }
    setState({ key, n });
  }, [key, initial]);

  const n = state.key === key ? state.n : initial;

  const setCount = useCallback(
    (next: number | ((current: number) => number)) =>
      setState((s) => {
        const current = s.key === key ? s.n : initial;
        const value = typeof next === "function" ? next(current) : next;
        try {
          sessionStorage.setItem(PREFIX + key, String(value));
        } catch {
          // not remembered; the list still works
        }
        return { key, n: value };
      }),
    [key, initial],
  );

  return [n, setCount] as const;
}
