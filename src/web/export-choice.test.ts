import { describe, expect, it } from 'vitest';
import { checkSupport, type ExportChoice, exportChoiceOf } from './export-choice.ts';

it('is the largest and smoothest file when nothing was chosen', () => {
  expect(exportChoiceOf({})).toEqual({ size: '3840x2160', fps: 60 });
  expect(exportChoiceOf({ size: '1920x1080', fps: 30 })).toEqual({ size: '1920x1080', fps: 30 });
});

describe('when the browser cannot encode the choice', () => {
  const only =
    (...supported: string[]) =>
    async ({ size, fps }: ExportChoice) =>
      supported.includes(`${size} ${fps}`);

  it('proposes nothing if it can', async () => {
    expect(await checkSupport({ size: '3840x2160', fps: 60 }, async () => true)).toEqual({ isSupported: true });
  });

  it('proposes the next smaller size at the same speed first', async () => {
    const canExport = only('3840x2160 30', '2560x1440 60', '1920x1080 60');
    expect(await checkSupport({ size: '3840x2160', fps: 60 }, canExport)).toEqual({
      isSupported: false,
      alternative: { size: '2560x1440', fps: 60 },
    });
  });

  it('proposes 30 frames per second when no size works at 60', async () => {
    const canExport = only('2560x1440 30', '1920x1080 30');
    expect(await checkSupport({ size: '3840x2160', fps: 60 }, canExport)).toEqual({
      isSupported: false,
      alternative: { size: '2560x1440', fps: 30 },
    });
  });

  it('never proposes a larger size or a higher speed', async () => {
    const canExport = only('3840x2160 30', '1920x1080 60');
    expect(await checkSupport({ size: '1920x1080', fps: 30 }, canExport)).toEqual({ isSupported: false });
  });
});
