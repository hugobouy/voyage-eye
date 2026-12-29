/** Long enough for someone typing not to send a request for each letter. */
const TYPING_PAUSE_MS = 500;

interface Options<T> {
  save: (value: T) => Promise<void>;
  /** After the newest value was saved, or could not be: then with the error. */
  onSettled: (error?: unknown) => void;
}

/** Saves a value that changes often, without React: one request at a time, and always the newest value last. */
export function createNewestSaver<T>(saved: T, { save, onSettled }: Options<T>) {
  let newest = saved;
  /** What to save now. The newest value only becomes it after a pause. */
  let due = saved;
  let sending: T | undefined;
  let running: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function saveAll() {
    while (due !== saved) {
      sending = due;
      try {
        await save(sending);
        saved = sending;
        if (due === saved) onSettled();
      } catch (error) {
        if (sending !== due) continue;
        onSettled(error);
        break;
      }
    }
    running = undefined;
  }

  /** Without waiting for the pause. Also used to try again. Resolves once all is saved, or could not be. */
  function flush(): Promise<void> {
    clearTimeout(timer);
    due = newest;
    // One already running will send it.
    if (!running && due !== saved) running = saveAll();
    return running ?? Promise.resolve();
  }

  return {
    change(value: T) {
      newest = value;
      clearTimeout(timer);
      timer = setTimeout(flush, TYPING_PAUSE_MS);
    },
    flush,
    /** The page is about to be gone, and with it any request not sent yet: this one cannot wait for its turn. */
    flushAtOnce() {
      const mustWait = running && newest !== sending;
      flush();
      if (mustWait) save(newest).catch(() => {});
    },
  };
}
