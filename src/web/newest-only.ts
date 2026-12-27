/**
 * Draws one frame at a time. Frames asked for meanwhile are skipped, except the newest one, which is always drawn.
 * Resolves once nothing is left to draw.
 */
export function newestOnly(draw: (frame: number) => Promise<void>): (frame: number) => Promise<void> {
  let wanted: number | null = null;
  let drawing: Promise<void> | null = null;

  async function drawAll() {
    try {
      while (wanted !== null) {
        const frame = wanted;
        wanted = null;
        await draw(frame);
      }
    } finally {
      drawing = null;
    }
  }

  return (frame) => {
    wanted = frame;
    drawing ??= drawAll();
    return drawing;
  };
}
