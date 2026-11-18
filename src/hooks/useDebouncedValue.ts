import { useEffect, useState } from "react";

/** The value, once it has stopped changing for `ms` (e.g. a search box, so each keystroke isn't a query). */
export function useDebouncedValue<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}
