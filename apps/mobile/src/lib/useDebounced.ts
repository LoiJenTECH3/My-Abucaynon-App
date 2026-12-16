import { useEffect, useState } from "react";

/** The value, once it has stopped changing for `ms` (e.g. search typed into a box). */
export function useDebounced(value: string, ms = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}
