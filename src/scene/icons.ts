import type { Mode } from '../core/journey.ts';

/** Icons are drawn on a square of this side. */
export const ICON_GRID = 32;

/**
 * One icon for each type of transport, as SVG path data to fill with the "evenodd" rule. All are our own drawings, seen
 * from the front, so that they suit any direction of travel. They are solid: thin lines vanish on a phone.
 */
export const ICONS: Record<Mode, string> = {
  rail: [
    'M12 2h8a6 6 0 0 1 6 6v12a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5V8a6 6 0 0 1 6-6z',
    // Windscreen and lights.
    'M11.5 7h9a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 11.5 7z',
    'M11.5 18a1.75 1.75 0 1 1 0 3.5a1.75 1.75 0 1 1 0-3.5z',
    'M20.5 18a1.75 1.75 0 1 1 0 3.5a1.75 1.75 0 1 1 0-3.5z',
    // Rails.
    'M9.8 26.5h3.4l-1.7 3.5H7.8z',
    'M22.2 26.5h-3.4l1.7 3.5h3.7z',
  ].join(''),
  bus: [
    'M9 3h14a3 3 0 0 1 3 3v19H6V6a3 3 0 0 1 3-3z',
    // Windscreen and lights.
    'M9 7h14v9.5H9z',
    'M9 19.5h4v2.5H9z',
    'M19 19.5h4v2.5h-4z',
    // Mirrors and wheels.
    'M2 9h2.8v6H2z',
    'M27.2 9H30v6h-2.8z',
    'M7.5 26h4.5v3.5H7.5z',
    'M20 26h4.5v3.5H20z',
  ].join(''),
  ferry: [
    // Funnel and cabin, then the hull, seen from the bow.
    'M13 1h6v4h5a1.5 1.5 0 0 1 1.5 1.5v6L16 9.6l-9.5 2.9v-6A1.5 1.5 0 0 1 8 5h5z',
    'M16 12.2l13 4L25 25.5H7L3 16.2z',
    // Sea.
    'M3 27c2.2 0 2.2 1.3 4.3 1.3S9.5 27 11.7 27s2.2 1.3 4.3 1.3S18.2 27 20.3 27s2.2 1.3 4.4 1.3S26.8 27 29 27v2.7c-2.2 0-2.2 1.3-4.3 1.3s-2.2-1.3-4.4-1.3s-2.2 1.3-4.3 1.3s-2.2-1.3-4.3-1.3S9.5 31 7.3 31S5.2 29.7 3 29.7z',
  ].join(''),
};
