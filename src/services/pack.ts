/** Many short recordings in one file: name → [offset, length] in bytes. */
export type PackIndex = Record<string, number[]>;

/** Downloads the file once and decodes a recording when it is first needed. */
export class Pack {
  private file: Promise<ArrayBuffer> | null = null;
  private ready = new Map<string, Promise<AudioBuffer | null>>();
  readonly buffers = new Map<string, AudioBuffer>();

  constructor(private url: string, readonly index: PackIndex) {}

  /** Downloads the file, or takes it from the offline cache. */
  load() {
    this.file ??= fetch(this.url).then((r) => {
      if (!r.ok) throw new Error(`Audio pack: ${r.status}`);
      return r.arrayBuffer();
    });
    // The next request tries again, for example when the network is back
    this.file.catch(() => { this.file = null; });
    return this.file;
  }

  get(name: string): Promise<AudioBuffer | null> {
    const known = this.ready.get(name);
    if (known) return known;
    const [offset, length] = this.index[name]!;
    // An offline context decodes before the first tap, when a real one is not allowed yet
    const job = this.load()
      .then((file) => new OfflineAudioContext(1, 1, 44_100).decodeAudioData(file.slice(offset!, offset! + length!)))
      .then((b) => {
        this.buffers.set(name, b);
        return b;
      })
      .catch(() => {
        this.ready.delete(name);
        return null;
      });
    this.ready.set(name, job);
    return job;
  }

  preload(names = Object.keys(this.index)) {
    if (typeof OfflineAudioContext !== 'undefined') for (const n of names) void this.get(n);
  }
}
