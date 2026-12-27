import { useEffect, useState } from 'react';

const TYPING_PAUSE_MS = 500;

/** The value once it has stopped changing for a moment. A value that is not valid is passed over. */
export function useSettled<T>(value: T, isValid: boolean): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (!isValid) return;
    const timer = setTimeout(() => setSettled(value), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value, isValid]);
  return settled;
}
