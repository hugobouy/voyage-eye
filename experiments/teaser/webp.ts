// Joins still WebP pictures into an animated one, because browsers only make still ones. The format is described on
// https://developers.google.com/speed/webp/docs/riff_container

const ANIMATION_FLAG = 0b10;
/** Each picture replaces the one before, without mixing the two. */
const NO_BLENDING = 0b10;

/** @param milliseconds how long each picture is shown */
export async function animatedWebp(pictures: Blob[], width: number, height: number, milliseconds: number) {
  const size = [...uint24(width - 1), ...uint24(height - 1)];
  const frames = await Promise.all(
    pictures.map(async (picture) => {
      const header = [...uint24(0), ...uint24(0), ...size, ...uint24(milliseconds), NO_BLENDING];
      return chunk('ANMF', [new Uint8Array(header), imageChunk(new Uint8Array(await picture.arrayBuffer()))]);
    }),
  );
  const parts = [
    chunk('VP8X', [new Uint8Array([ANIMATION_FLAG, 0, 0, 0, ...size])]),
    // A white background, and no end to the repetition.
    chunk('ANIM', [new Uint8Array([255, 255, 255, 255, 0, 0])]),
    ...frames,
  ];
  return new Blob([chunk('RIFF', [ascii('WEBP'), ...parts])], { type: 'image/webp' });
}

/** The compressed picture of a still file, with its header. */
function imageChunk(file: Uint8Array): Uint8Array<ArrayBuffer> {
  const view = new DataView(file.buffer);
  for (let at = 12; at < file.length; ) {
    const name = String.fromCharCode(...file.subarray(at, at + 4));
    const length = view.getUint32(at + 4, true);
    const next = at + 8 + length + (length % 2);
    if (name === 'VP8 ' || name === 'VP8L') return new Uint8Array(file.slice(at, next));
    at = next;
  }
  throw new Error('Not a WebP picture');
}

function chunk(name: string, contents: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const length = contents.reduce((sum, content) => sum + content.length, 0);
  // Chunks start at even positions.
  const result = new Uint8Array(8 + length + (length % 2));
  result.set(ascii(name));
  new DataView(result.buffer).setUint32(4, length, true);
  let at = 8;
  for (const content of contents) {
    result.set(content, at);
    at += content.length;
  }
  return result;
}

const ascii = (text: string) => new TextEncoder().encode(text);
const uint24 = (value: number) => [value & 255, (value >> 8) & 255, (value >> 16) & 255];
