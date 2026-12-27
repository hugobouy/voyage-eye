import regularUrl from '@ibm/plex-sans/fonts/complete/woff2/IBMPlexSans-Regular.woff2?url';
import semiBoldUrl from '@ibm/plex-sans/fonts/complete/woff2/IBMPlexSans-SemiBold.woff2?url';
import type { Measure, TextStyle } from './text-wrap.ts';

// Under its own name: the page's "IBM Plex Sans" is cut in parts that load when needed, too late for a canvas.
const FAMILY = 'Voyage Eye Video';

export const fontOf = ({ size, weight }: TextStyle): string => `${weight} ${size}px "${FAMILY}", sans-serif`;

let loading: Promise<void> | undefined;

/** Must be awaited before any text is measured or drawn. */
export function loadFonts(): Promise<void> {
  loading ??= addFonts().catch((error) => {
    loading = undefined;
    throw new Error('The fonts of the video could not be loaded', { cause: error });
  });
  return loading;
}

async function addFonts() {
  const faces = await Promise.all([
    new FontFace(FAMILY, `url("${regularUrl}")`, { weight: '400' }).load(),
    new FontFace(FAMILY, `url("${semiBoldUrl}")`, { weight: '600' }).load(),
  ]);
  for (const face of faces) document.fonts.add(face);
}

export function createMeasure(): Measure {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) throw new Error('No 2D canvas');
  return (text, style) => {
    context.font = fontOf(style);
    return context.measureText(text).width;
  };
}
