import { useState } from 'react';

/** The value, or while it is held, the one from just before. Undefined when it was held from the start. */
export function useHeld<T>(value: T, isHeld: boolean): T | undefined {
  const [last, setLast] = useState(isHeld ? undefined : value);
  if (isHeld) return last;
  if (last !== value) setLast(value);
  return value;
}
