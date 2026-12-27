import { expect, test } from 'vitest';
import { METRES_PER_DEGREE } from '../../core/distance.ts';
import type { Call, LngLat } from '../../core/journey.ts';
import type { Path, ViaPoint } from '../../core/path.ts';
import { buildRailNetwork, type Way } from './network.ts';
import { parseOplWay } from './opl.ts';
import { createRailPathFinder } from './path-finder.ts';

// Networks are drawn on a flat map around the equator: x and y are kilometres to the east and north.
type Point = [x: number, y: number];
const KM_PER_DEGREE = METRES_PER_DEGREE / 1000;
const at = ([x, y]: Point): LngLat => [x / KM_PER_DEGREE, y / KM_PER_DEGREE];

/** A track through these points. Tracks are connected where they have a point in common. */
function track(points: Point[], tags = {}): Way {
  return {
    tags: { railway: 'rail', ...tags },
    nodes: points.map(([x, y]) => ({
      id: Math.round((x + 100) * 100) * 100_000 + Math.round((y + 100) * 100),
      position: at([x, y]),
    })),
  };
}

function callAt(point: Point): Call {
  return { station: { id: `${point}`, name: `${point}`, position: at(point), timeZone: 'UTC' } };
}

async function find(ways: Way[], stops: Point[], via: ViaPoint[] = []): Promise<Path> {
  return createRailPathFinder(await buildRailNetwork(ways)).find(stops.map(callAt), { via });
}

function passes(path: Path, point: Point): boolean {
  const [x, y] = at(point);
  return path.line.some(([lng, lat]) => Math.hypot(lng - x, lat - y) * KM_PER_DEGREE < 0.001);
}

const kilometres = (path: Path) => path.distance / 1000;

// A slow direct line of 20 km, and a fast line beside it that is slightly longer.
const SLOW_MIDDLE: Point = [10, 0];
const FAST_MIDDLE: Point = [10, 2];
const slowAndFast = [
  track([
    [0, 0],
    [2, 0],
  ]),
  track([[2, 0], SLOW_MIDDLE, [18, 0]], { maxspeed: '60' }),
  track([[2, 0], [6, 2], FAST_MIDDLE, [14, 2], [18, 0]], { maxspeed: '300' }),
  track([
    [18, 0],
    [20, 0],
  ]),
];

// A terminus at x = 10. The branch to (0, 3) leaves the line backwards: only trains from the terminus can take it.
const TERMINUS: Point = [10, 0];
const terminusLine = [
  track([[0, 0], [5, 0], TERMINUS]),
  track([
    [5, 0],
    [4, 0.5],
    [0, 3],
  ]),
];

test('follows the faster line, not the shorter one', async () => {
  const path = await find(slowAndFast, [
    [0, 0],
    [20, 0],
  ]);
  expect(passes(path, FAST_MIDDLE)).toBe(true);
  expect(passes(path, SLOW_MIDDLE)).toBe(false);
});

test('gives the line in travel order, with its length', async () => {
  const path = await find(
    [
      track([
        [0, 0],
        [3, 0],
      ]),
    ],
    [
      [3, 0],
      [0, 0],
    ],
  );
  expect(path.line[0]).toEqual(at([3, 0]));
  expect(path.line.at(-1)).toEqual(at([0, 0]));
  expect(path.distance).toBeCloseTo(3000, 3);
  expect(new Set(path.line.map(String)).size).toBe(path.line.length);
});

test('does not turn sharply at a junction', async () => {
  await expect(
    find(terminusLine, [
      [0, 0],
      [0, 3],
    ]),
  ).rejects.toMatchObject({
    failure: { reason: 'no-connection', from: { kind: 'call', index: 0 }, to: { kind: 'call', index: 1 } },
  });
  // The same junction is fine from the other side.
  expect(kilometres(await find(terminusLine, [TERMINUS, [0, 3]]))).toBeCloseTo(10.8, 1);
});

test('reverses at a stop', async () => {
  const path = await find(terminusLine, [[0, 0], TERMINUS, [0, 3]]);
  expect(passes(path, TERMINUS)).toBe(true);
  expect(kilometres(path)).toBeCloseTo(20.8, 1);
});

test('prefers going straight on over a reversal that would be a little shorter', async () => {
  // After the stop at x = 10, a loop leads forwards to (0, 3). Reversing is shorter but costs more.
  const loop = track([TERMINUS, [12, 0.5], [12.5, 1.75], [12, 3], [10, 3.5], [0, 3]]);
  const path = await find([...terminusLine, loop], [[0, 0], TERMINUS, [0, 3]]);
  expect(passes(path, [12.5, 1.75])).toBe(true);
});

test('picks the station track that lets the train continue, even if another one is closer', async () => {
  const station: Point = [10, 0.1];
  const ways = [
    track([
      [0, 0],
      [8, 0],
    ]),
    track([[8, 0], [9, 0.1], station, [10.3, 0.1]]), // Ends at a buffer.
    track([
      [8, 0],
      [9, -0.1],
      [10, -0.1],
      [20, -0.1],
    ]),
  ];
  const path = await find(ways, [[0, 0], station, [20, -0.1]]);
  expect(passes(path, [10, -0.1])).toBe(true);
  expect(kilometres(path)).toBeCloseTo(20, 1);
});

test('a via point forces the slower line, even far from any junction', async () => {
  // Between two points of the map, not on one.
  const path = await find(
    slowAndFast,
    [
      [0, 0],
      [20, 0],
    ],
    [{ position: at([7.3, 0]), afterCall: 0 }],
  );
  expect(passes(path, SLOW_MIDDLE)).toBe(true);
  expect(kilometres(path)).toBeCloseTo(20, 3);
});

test('a via point is not a place to reverse', async () => {
  const via = [{ position: at(TERMINUS), afterCall: 0 }];
  await expect(
    find(
      terminusLine,
      [
        [0, 0],
        [0, 3],
      ],
      via,
    ),
  ).rejects.toMatchObject({
    failure: { reason: 'no-connection', from: { kind: 'via', index: 0 }, to: { kind: 'call', index: 1 } },
  });
});

test('a via point can be reached the long way round when only that direction leads on', async () => {
  const VIA: Point = [10, 0];
  const FAR_SIDE: Point = [13, 0.8];
  const ways = [
    track([
      [-5, 0],
      [0, 0],
    ]),
    track([[0, 0], [8, 0], VIA]),
    track([[0, 0], [3, 1.6], [12, 1.6], FAR_SIDE, [12, 0], VIA], { maxspeed: '40' }),
    track([
      [8, 0],
      [7, -0.5],
      [0, -3],
    ]), // Can only be taken by a train coming back from the via point.
  ];
  const path = await find(
    ways,
    [
      [-5, 0],
      [0, -3],
    ],
    [{ position: at(VIA), afterCall: 0 }],
  );
  expect(passes(path, FAR_SIDE)).toBe(true);
});

test('takes via points with the same afterCall in array order', async () => {
  const line = [
    track([
      [0, 0],
      [10, 0],
    ]),
  ];
  const early = { position: at([3, 0]), afterCall: 0 };
  const late = { position: at([7, 0]), afterCall: 0 };
  expect(
    kilometres(
      await find(
        line,
        [
          [0, 0],
          [10, 0],
        ],
        [early, late],
      ),
    ),
  ).toBeCloseTo(10, 3);
  await expect(
    find(
      line,
      [
        [0, 0],
        [10, 0],
      ],
      [late, early],
    ),
  ).rejects.toMatchObject({
    failure: { reason: 'no-connection', from: { kind: 'via', index: 0 }, to: { kind: 'via', index: 1 } },
  });
});

test('says which point has no track nearby', async () => {
  const line = [
    track([
      [0, 0],
      [10, 0],
    ]),
  ];
  await expect(
    find(line, [
      [0, 0],
      [10, 0.6],
    ]),
  ).rejects.toMatchObject({
    name: 'PathNotFoundError',
    failure: { reason: 'no-track', point: { kind: 'call', index: 1 } },
  });
  await expect(
    find(
      line,
      [
        [0, 0],
        [10, 0],
      ],
      [{ position: at([5, 3]), afterCall: 0 }],
    ),
  ).rejects.toMatchObject({
    failure: { reason: 'no-track', point: { kind: 'via', index: 0 } },
  });
});

test('tells where there is track nearby', async () => {
  const line = track([
    [0, 0],
    [10, 0],
  ]);
  const finder = createRailPathFinder(await buildRailNetwork([line]));
  const nearby: [Point, boolean][] = [
    [[10, 0.4], true],
    [[5.2, 0.3], true], // Far from both ends of the way.
    [[10, 0.6], false],
    [[10.6, 0], false],
  ];
  for (const [point, expected] of nearby) expect(finder.hasTrackNear(at(point))).toBe(expected);
});

test('rejects calls and via points that make no sense', async () => {
  const line = [
    track([
      [0, 0],
      [10, 0],
    ]),
  ];
  await expect(find(line, [[0, 0]])).rejects.toThrow(RangeError);
  for (const afterCall of [-1, 1, 0.5]) {
    await expect(
      find(
        line,
        [
          [0, 0],
          [10, 0],
        ],
        [{ position: at([5, 0]), afterCall }],
      ),
    ).rejects.toThrow(RangeError);
  }
});

test.each([
  ['railway=rail', true],
  ['railway=rail,gauge=1435', true],
  ['railway=tram', false],
  ['railway=rail,gauge=1668', true],
  ['railway=rail,gauge=1000', false],
  ['railway=rail,service=yard', false],
])('OpenStreetMap way with %s: usable is %s', async (tags, usable) => {
  const way = parseOplWay(`w1 v1 T${tags} Nn1x0y0,n2x0.05y0`) as Way;
  const result = find(
    [way],
    [
      [0, 0],
      [5.5, 0],
    ],
  );
  if (usable) expect(kilometres(await result)).toBeCloseTo(5.56, 2);
  else await expect(result).rejects.toMatchObject({ failure: { reason: 'no-track' } });
});

// A standard gauge line to (10, 0), then an Iberian gauge line to (20, 0).
const GAUGE_BREAK: Point = [10, 0];
const standardLine = track([[0, 0], GAUGE_BREAK], { gauge: '1435' });
const iberianLine = track([GAUGE_BREAK, [20, 0]], { gauge: '1668' });
const bothLines: Point[] = [
  [0, 0],
  [20, 0],
];

test('does not pass from one gauge to another where the tracks only meet', async () => {
  await expect(find([standardLine, iberianLine], bothLines)).rejects.toMatchObject({
    failure: { reason: 'no-connection' },
  });
});

test('changes gauge at a gauge changer', async () => {
  const withChanger = [standardLine, iberianLine].map(({ tags, nodes }) => ({
    tags,
    nodes: nodes.map((node) => ({ ...node, changesGauge: node.position[0] === at(GAUGE_BREAK)[0] })),
  }));
  expect(kilometres(await find(withChanger, bothLines))).toBeCloseTo(20, 3);
});

test.each([['1435;1668'], [undefined]])(
  'trains of both gauges use a track with gauge %s, but stay on theirs',
  async (gauge) => {
    const shared = track(
      [
        [10, 0],
        [20, 0],
      ],
      gauge ? { gauge } : {},
    );
    const branch = (from: Point, to: Point, own: string) => track([from, to], { gauge: own });
    const ways = [
      branch([0, 0], [10, 0], '1435'),
      branch([0, -2], [10, 0], '1668'),
      shared,
      branch([20, 0], [30, 0], '1435'),
      branch([20, 0], [30, -2], '1668'),
    ];
    expect(
      kilometres(
        await find(ways, [
          [0, 0],
          [30, 0],
        ]),
      ),
    ).toBeCloseTo(30, 1);
    expect(
      kilometres(
        await find(ways, [
          [0, -2],
          [30, -2],
        ]),
      ),
    ).toBeCloseTo(30.4, 1);
    await expect(
      find(ways, [
        [0, 0],
        [30, -2],
      ]),
    ).rejects.toMatchObject({ failure: { reason: 'no-connection' } });
  },
);

test('reads speed limits in miles per hour', async () => {
  const ways = [
    track(
      [
        [0, 0],
        [10, 0.1],
        [20, 0],
      ],
      { maxspeed: '100' },
    ),
    track(
      [
        [0, 0],
        [10, -0.1],
        [20, 0],
      ],
      { maxspeed: '70 mph' },
    ),
  ];
  expect(
    passes(
      await find(ways, [
        [0, 0],
        [20, 0],
      ]),
      [10, -0.1],
    ),
  ).toBe(true);
});

test('goes up to a slow terminus before reversing', async () => {
  const ways = [
    track([
      [0, 0],
      [5, 0],
    ]),
    track([[5, 0], TERMINUS], { maxspeed: '30' }),
    track([
      [5, 0],
      [4, 0.5],
      [0, 3],
    ]),
  ];
  const path = await find(ways, [[0, 0], TERMINUS, [0, 3]]);
  expect(passes(path, TERMINUS)).toBe(true);
});

test('reverses rather than taking a very long detour', async () => {
  const detour = track([TERMINUS, [20, 1], [22, 5], [20, 9], [0, 9], [-2, 6], [0, 3]], { maxspeed: '60' });
  const path = await find([...terminusLine, detour], [[0, 0], TERMINUS, [0, 3]]);
  expect(kilometres(path)).toBeCloseTo(20.8, 1);
});

test('pulls out of the station to reverse, when the points are further than the platforms', async () => {
  // Two lines from the west pass the station side by side. Only the points beyond it join them, 0.7 km away.
  const station: Point = [10, 0];
  const points: Point = [10.7, 0];
  const ways = [track([[0, 0], [5, 0], station, points, [10.9, 0]]), track([points, [10, 0.1], [5, 0.1], [0, 3]])];
  const path = await find(ways, [[0, 0], station, [0, 3]]);
  expect(passes(path, points)).toBe(true);
  expect(kilometres(path)).toBeCloseTo(22.6, 1);
  // It is not a place to stop: without reversing, the train stays at the platform.
  expect(passes(await find(ways, [[0, 0], station]), points)).toBe(false);
});

test('finds the track that leads on from a stop, even if a dead end is reached long before', async () => {
  const ways = [
    track([
      [-5, 0],
      [0, 0],
    ]),
    track([
      [0, 0],
      [10, 0],
    ]), // Ends at a buffer in the station.
    track(
      [
        [0, 0],
        [1, 0.5],
        [2, 2],
        [4, 6],
        [8, 6],
        [9.5, 3],
        [10, 0.1],
        [10.2, -3],
        [10.2, -10],
      ],
      { maxspeed: '40' },
    ),
  ];
  const path = await find(ways, [
    [-5, 0],
    [10, 0],
    [10.2, -10],
  ]);
  expect(passes(path, [8, 6])).toBe(true);
  expect(kilometres(path)).toBeCloseTo(32.8, 1);
});

test('does not turn from one line to another where they cross', async () => {
  const crossing: Point = [5, 0];
  const ways = [track([[0, 0], crossing, [10, 0]]), track([[6.5, -5], crossing, [3.5, 5]])];
  for (const end of [
    [3.5, 5],
    [6.5, -5],
  ] as Point[]) {
    await expect(find(ways, [[0, 0], end])).rejects.toMatchObject({ failure: { reason: 'no-connection' } });
  }
});

test('follows a loop drawn as a single way that returns to its own junction', async () => {
  const farSide: Point = [9, 0];
  const ways = [track([[0, 0], [5, 0], [8, 1], farSide, [8, -1], [5, 0]])];
  const path = await find(
    ways,
    [
      [0, 0],
      [0, 0],
    ],
    [{ position: at(farSide), afterCall: 0 }],
  );
  expect(passes(path, farSide)).toBe(true);
  expect(path.line.at(-1)).toEqual(at([0, 0]));
  expect(kilometres(path)).toBeCloseTo(19.15, 1);
});

test.each<[string, stops: Point[], via: [x: number, afterCall: number][]]>([
  [
    'a stop, then two via points',
    [
      [0, 0],
      [5, 0],
      [10, 0],
    ],
    [
      [5.1, 1],
      [5.2, 1],
    ],
  ],
  [
    'three via points in the same place',
    [
      [0, 0],
      [10, 0],
    ],
    [
      [5, 0],
      [5, 0],
      [5, 0],
    ],
  ],
  [
    'the first stop and via points',
    [
      [0, 0],
      [10, 0],
    ],
    [
      [0, 0],
      [0.1, 0],
    ],
  ],
  [
    'the last stop and via points',
    [
      [0, 0],
      [10, 0],
    ],
    [
      [9.9, 0],
      [10, 0],
    ],
  ],
])('accepts points close together: %s', async (_, stops, via) => {
  const points = via.map(([x, afterCall]) => ({ position: at([x, 0]), afterCall }));
  const path = await find(
    [
      track([
        [0, 0],
        [10, 0],
      ]),
    ],
    stops,
    points,
  );
  expect(kilometres(path)).toBeCloseTo(10, 3);
  // Straight from one end to the other: no point is missing, repeated or out of order.
  const x = path.line.map(([lng]) => lng);
  expect(x).toEqual([...new Set(x)].sort((a, b) => a - b));
  expect([path.line[0], path.line.at(-1)]).toEqual([at([0, 0]), at([10, 0])]);
});

test('reverses once at a terminus that is also a via point', async () => {
  const position = at(TERMINUS);
  const via = [
    { position, afterCall: 0 },
    { position, afterCall: 1 },
  ];
  const path = await find(terminusLine, [[0, 0], TERMINUS, [0, 3]], via);
  expect(passes(path, TERMINUS)).toBe(true);
  expect(kilometres(path)).toBeCloseTo(20.8, 1);
});

test('gives a single point when all calls are in the same place', async () => {
  expect(await find(terminusLine, [TERMINUS, TERMINUS])).toEqual({
    line: [at(TERMINUS)],
    distance: 0,
    passes: [0, 0],
  });
});

test.each<[string, ways: Way[], stops: Point[], via: Point[], expected: Point[]]>([
  [
    'the ends of a direct train',
    slowAndFast,
    [
      [0, 0],
      [20, 0],
    ],
    [],
    [
      [0, 0],
      [20, 0],
    ],
  ],
  [
    'a via point between its two calls',
    slowAndFast,
    [
      [0, 0],
      [20, 0],
    ],
    [SLOW_MIDDLE],
    [[0, 0], SLOW_MIDDLE, [20, 0]],
  ],
  ['a reversal, where the line turns back', terminusLine, [[0, 0], TERMINUS, [0, 3]], [], [[0, 0], TERMINUS, [0, 3]]],
  [
    'two points in the same place, twice',
    terminusLine,
    [[0, 0], TERMINUS, [0, 3]],
    [[0, 0], TERMINUS],
    [[0, 0], [0, 0], TERMINUS, TERMINUS, [0, 3]],
  ],
])('says where the train passes each point: %s', async (_, ways, stops, via, expected) => {
  const path = await find(
    ways,
    stops,
    via.map((point) => ({ position: at(point), afterCall: 0 })),
  );
  const inKilometres = path.passes.map((index) =>
    path.line[index]?.map((degrees) => +(degrees * KM_PER_DEGREE).toFixed(3)),
  );
  expect(inKilometres).toEqual(expected);
  expect(path.passes).toEqual(path.passes.toSorted((a, b) => a - b));
  expect([path.passes[0], path.passes.at(-1)]).toEqual([0, path.line.length - 1]);
});
