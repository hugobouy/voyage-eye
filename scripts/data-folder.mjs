import { join, resolve } from 'node:path';

/** Where the app keeps its data. The setting is described in docs/in-depth/architecture.md. */
export const DATA = resolve(process.env.VOYAGE_EYE_DATA || join(import.meta.dirname, '..', 'data'));
