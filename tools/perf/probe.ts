/**
 * Runs in the page before the game (`page.addInitScript(installProbe)`), so it must not refer to
 * anything outside itself. It wraps the game's WebGL context and animation frames to record, for
 * every frame that drew something: the time since the previous such frame, the main-thread time of
 * the frame callback, the GPU time of its draw calls (timer query, where the driver has one), and
 * the draw calls and triangles actually issued. It also adds up the sizes of the textures,
 * render buffers and vertex buffers the game allocates. That is a content size: the browser does
 * not report GPU memory, and driver padding and the canvas's own buffers are not in it.
 */

export interface Frames {
  /** The animation-frame time of each recorded frame, on the page's clock. */
  at: number[];
  intervals: number[];
  cpu: number[];
  gpu: number[];
  draws: number[];
  triangles: number[];
}

export interface Probe {
  start(): void;
  stop(): Frames;
  count(): number;
  longTasks: { at: number; ms: number }[];
  bytes(): { textures: number; renderbuffers: number; buffers: number };
  renderer(): string;
}

declare global {
  interface Window {
    __perf: Probe;
  }
}

export function installProbe(): void {
  // An automated window need not have focus, and the game halves its frame rate without it.
  document.hasFocus = () => true;

  let draws = 0;
  let triangles = 0;
  // Timer queries waiting for their result. A lost context takes them with it.
  const pending: { query: WebGLQuery; into: Frames }[] = [];
  let context: WebGL2RenderingContext | null = null;
  const sizes = { textures: new Map<object, Map<string, number>>(), renderbuffers: new Map<object, number>(), buffers: new Map<object, number>() };

  const wrap = (gl: WebGL2RenderingContext): void => {
    context = gl;
    // A lost context frees everything on the GPU without a delete call for each object.
    (gl.canvas as HTMLCanvasElement).addEventListener("webglcontextlost", () => {
      pending.length = 0;
      sizes.textures.clear();
      sizes.renderbuffers.clear();
      sizes.buffers.clear();
    });
    const target = gl as unknown as Record<string, (...args: never[]) => unknown>;
    const after = (name: string, then: (args: number[], raw: unknown[]) => void): void => {
      const original = target[name]!.bind(gl) as (...args: unknown[]) => unknown;
      const wrapper = (...args: unknown[]) => {
        const result = original(...args);
        then(args as number[], args);
        return result;
      };
      // Named, so that a CPU profile says which GL call took the time.
      Object.defineProperty(wrapper, "name", { value: `gl.${name}` });
      (target as unknown as Record<string, unknown>)[name] = wrapper;
    };
    const tally = (mode: number, count: number, instances = 1): void => {
      draws++;
      if (mode === gl.TRIANGLES) triangles += (count / 3) * instances;
    };
    after("drawArrays", (a) => tally(a[0]!, a[2]!));
    after("drawElements", (a) => tally(a[0]!, a[1]!));
    after("drawArraysInstanced", (a) => tally(a[0]!, a[2]!, a[3]));
    after("drawElementsInstanced", (a) => tally(a[0]!, a[1]!, a[4]));

    /** Bytes per texel by internal format; anything unlisted is taken as four. */
    const texel = new Map<number, number>([
      [gl.R8, 1], [gl.RG8, 2], [gl.R16F, 2], [gl.RG16F, 4], [gl.R32F, 4], [gl.RGBA16F, 8], [gl.RGBA32F, 16],
      [gl.DEPTH_COMPONENT16, 2], [gl.LUMINANCE, 1], [gl.ALPHA, 1], [gl.RED, 1],
    ]);
    const bound = (to: number): object | null => {
      const cube = to >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && to <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z;
      const binding = cube || to === gl.TEXTURE_CUBE_MAP ? gl.TEXTURE_BINDING_CUBE_MAP
        : to === gl.TEXTURE_3D ? gl.TEXTURE_BINDING_3D
          : to === gl.TEXTURE_2D_ARRAY ? gl.TEXTURE_BINDING_2D_ARRAY : gl.TEXTURE_BINDING_2D;
      return gl.getParameter(binding) as object | null;
    };
    const image = (to: number, level: string, bytes: number): void => {
      const texture = bound(to);
      if (!texture) return;
      let levels = sizes.textures.get(texture);
      if (!levels) sizes.textures.set(texture, (levels = new Map()));
      levels.set(level, bytes);
    };
    const storage = (to: number, levels: number, format: number, width: number, height: number, depth: number): void => {
      let bytes = 0;
      for (let i = 0; i < levels; i++) {
        bytes += Math.max(1, width >> i) * Math.max(1, height >> i) * (to === gl.TEXTURE_3D ? Math.max(1, depth >> i) : depth);
      }
      image(to, "storage", bytes * (texel.get(format) ?? 4) * (to === gl.TEXTURE_CUBE_MAP ? 6 : 1));
    };
    after("texStorage2D", (a) => storage(a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, 1));
    after("texStorage3D", (a) => storage(a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!));
    after("texImage2D", (a, raw) => {
      const source = raw.length === 6 ? (raw[5] as { width: number; height: number }) : null;
      const [width, height] = source ? [source.width, source.height] : [a[3]!, a[4]!];
      image(a[0]!, `${a[0]}:${a[1]}`, width * height * (texel.get(a[2]!) ?? 4));
    });
    after("texImage3D", (a) => image(a[0]!, `${a[0]}:${a[1]}`, a[3]! * a[4]! * a[5]! * (texel.get(a[2]!) ?? 4)));
    after("generateMipmap", (a) => {
      const levels = sizes.textures.get(bound(a[0]!)!);
      if (!levels || levels.has("storage")) return;
      const base = [...levels].filter(([key]) => key.endsWith(":0")).reduce((sum, [, v]) => sum + v, 0);
      levels.set("mipmaps", base / 3);
    });
    after("deleteTexture", (_, raw) => sizes.textures.delete(raw[0] as object));
    const renderbuffer = (samples: number, format: number, width: number, height: number): void => {
      const buffer = gl.getParameter(gl.RENDERBUFFER_BINDING) as object | null;
      if (buffer) sizes.renderbuffers.set(buffer, Math.max(1, samples) * (texel.get(format) ?? 4) * width * height);
    };
    after("renderbufferStorage", (a) => renderbuffer(1, a[1]!, a[2]!, a[3]!));
    after("renderbufferStorageMultisample", (a) => renderbuffer(a[1]!, a[2]!, a[3]!, a[4]!));
    after("deleteRenderbuffer", (_, raw) => sizes.renderbuffers.delete(raw[0] as object));
    after("bufferData", (a, raw) => {
      const binding = a[0] === gl.ELEMENT_ARRAY_BUFFER ? gl.ELEMENT_ARRAY_BUFFER_BINDING
        : a[0] === gl.UNIFORM_BUFFER ? gl.UNIFORM_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING;
      const buffer = gl.getParameter(binding) as object | null;
      const data = raw[1] as number | ArrayBufferView;
      if (buffer) sizes.buffers.set(buffer, typeof data === "number" ? data : data.byteLength);
    });
    after("deleteBuffer", (_, raw) => sizes.buffers.delete(raw[0] as object));
  };

  const getContext = HTMLCanvasElement.prototype.getContext;
  const wrapped = new WeakSet<object>();
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
    const found = (getContext as (...a: unknown[]) => unknown).apply(this, args) as WebGL2RenderingContext | null;
    if (found && this.id === "view" && args[0] === "webgl2" && !wrapped.has(found)) {
      wrapped.add(found);
      wrap(found);
    }
    return found;
  } as typeof getContext;

  let recording: Frames | null = null;
  let last: number | null = null;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => raf((now) => {
    const gl = context;
    const timer = recording && gl ? gl.getExtension("EXT_disjoint_timer_query_webgl2") : null;
    if (gl && timer) {
      while (pending[0] && gl.getQueryParameter(pending[0].query, gl.QUERY_RESULT_AVAILABLE)) {
        const done = pending.shift()!;
        const ms = Number(gl.getQueryParameter(done.query, gl.QUERY_RESULT)) / 1e6;
        // A query with nothing in it belongs to a callback that drew nothing.
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT) && ms > 0) done.into.gpu.push(ms);
        gl.deleteQuery(done.query);
      }
    }
    // Only one query may be open at a time, and only the game's own callback draws.
    const query = timer ? gl!.createQuery() : null;
    if (query) gl!.beginQuery(timer!.TIME_ELAPSED_EXT, query);
    const drawsBefore = draws;
    const trianglesBefore = triangles;
    const began = performance.now();
    try {
      callback(now);
    } finally {
      const cpu = performance.now() - began;
      const drew = draws > drawsBefore;
      if (query) {
        gl!.endQuery(timer!.TIME_ELAPSED_EXT);
        if (drew) pending.push({ query, into: recording! });
        else gl!.deleteQuery(query);
      }
      if (drew && recording) {
        if (last !== null) recording.intervals.push(now - last);
        last = now;
        recording.at.push(now);
        recording.cpu.push(cpu);
        recording.draws.push(draws - drawsBefore);
        recording.triangles.push(Math.round(triangles - trianglesBefore));
      }
    }
  });

  const longTasks: Probe["longTasks"] = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) longTasks.push({ at: entry.startTime, ms: entry.duration });
  }).observe({ type: "longtask", buffered: true });

  const total = (values: Iterable<number>): number => [...values].reduce((sum, v) => sum + v, 0);
  window.__perf = {
    start() {
      last = null;
      recording = { at: [], intervals: [], cpu: [], gpu: [], draws: [], triangles: [] };
    },
    stop() {
      const done = recording!;
      recording = null;
      return done;
    },
    count: () => recording?.cpu.length ?? 0,
    longTasks,
    bytes: () => ({
      textures: total([...sizes.textures.values()].map((levels) => total(levels.values()))),
      renderbuffers: total(sizes.renderbuffers.values()),
      buffers: total(sizes.buffers.values()),
    }),
    renderer() {
      const gl = context!;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    },
  };
}
