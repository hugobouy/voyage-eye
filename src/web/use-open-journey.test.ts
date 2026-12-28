import { expect, it } from 'vitest';
import { COVERAGE_ADDRESS, parseAddress } from './use-open-journey.ts';

it('reads the open journey and its view from the address', () => {
  expect(parseAddress('#journey/abc-1')).toEqual({ id: 'abc-1', view: 'route' });
  expect(parseAddress('#journey/abc-1/video')).toEqual({ id: 'abc-1', view: 'video' });
});

it('opens nothing for any other address', () => {
  for (const hash of ['', '#', '#journey/', '#journey//video', '#journey/abc-1/other', COVERAGE_ADDRESS]) {
    expect(parseAddress(hash)).toBeNull();
  }
});
