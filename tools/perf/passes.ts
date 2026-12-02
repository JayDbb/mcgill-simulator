/**
 * PERF-501.3: where the GPU time of a frame goes. Runs in the page before the game, like the probe.
 * Every draw call gets its own timer query (only one may be open at a time, and none is nested), and
 * is filed under the render target it drew into and the program that drew it. Programs are told apart
 * by the SHADER_NAME three writes into the source and by the custom uniforms they declare. Query
 * overhead makes the sum larger than the plain frame timer, so read the shares, not the sum.
 */

export interface PassRow {
  key: string;
  /** Median over the recorded frames of the summed GPU time of this key in one frame. */
  ms: number;
  draws: number;
  triangles: number;
}

export interface PassProbe {
  start(): void;
  /** Waits for the queries still in flight, then summarises. */
  stop(): Promise<{ rows: PassRow[]; frames: number }>;
  /** Draw calls a set of programs (a substring of the key) must skip, for ablation. */
  skip(substring: string | null): void;
  keys(): string[];
  count(): number;
  stats(): { resolved: number; nonzero: number; disjoint: number; pending: number };
}

declare global {
  interface Window {
    __passes: PassProbe;
  }
}

export function installPassProbe(): void {
  type Key = string;
  interface Tally { ms: number; draws: number; triangles: number }
  const frames: Map<Key, Tally>[] = [];
  let recording = false;
  let skipping: string | null = null;
  const seen = new Set<string>();
  const pending: { query: WebGLQuery; frame: Map<Key, Tally>; key: Key }[] = [];
  let current: Map<Key, Tally> | null = null;
  const stats = { resolved: 0, nonzero: 0, disjoint: 0 };
  let drainNow: () => void = () => undefined;

  const getContext = HTMLCanvasElement.prototype.getContext;
  const wrapped = new WeakSet<object>();
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
    const gl = (getContext as (...a: unknown[]) => unknown).apply(this, args) as WebGL2RenderingContext | null;
    if (gl && this.id === "view" && args[0] === "webgl2" && !wrapped.has(gl)) {
      wrapped.add(gl);
      wrap(gl);
    }
    return gl;
  } as typeof getContext;

  const wrap = (gl: WebGL2RenderingContext): void => {
    const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
    const target = gl as unknown as Record<string, (...args: unknown[]) => unknown>;
    const programKey = new Map<WebGLProgram, string>();
    const shaderSource = new Map<WebGLShader, string>();
    const shaderOf = target.shaderSource!.bind(gl);
    target.shaderSource = (shader: unknown, source: unknown) => {
      shaderSource.set(shader as WebGLShader, String(source));
      return shaderOf(shader, source);
    };
    const link = target.linkProgram!.bind(gl);
    const attached = new Map<WebGLProgram, WebGLShader[]>();
    const attach = target.attachShader!.bind(gl);
    target.attachShader = (program: unknown, shader: unknown) => {
      attached.set(program as WebGLProgram, [...(attached.get(program as WebGLProgram) ?? []), shader as WebGLShader]);
      return attach(program, shader);
    };
    target.linkProgram = (program: unknown) => {
      const sources = (attached.get(program as WebGLProgram) ?? []).map((s) => shaderSource.get(s) ?? "");
      const joined = sources.join("\n");
      const name = (joined.match(/#define SHADER_TYPE (\w+)/)?.[1] ?? "?") + (joined.match(/#define SHADER_NAME (\w+)/)?.[1] ? `:${joined.match(/#define SHADER_NAME (\w+)/)![1]}` : "");
      // Custom uniforms and defines say which layer's shader it is; three's own start with a lowercase word.
      const custom = [...new Set([...joined.matchAll(/uniform\s+\w+\s+(u[A-Z]\w*)/g)].map((m) => m[1]!))].slice(0, 3).join(",");
      const shadow = /DEPTH_PACKING|depthPacking/.test(joined) || name === "MeshDepthMaterial" ? "depth" : "";
      const frag = sources[1] ?? "";
      const flags = [/\bPOINTS\b|gl_PointSize/.test(joined) ? "points" : "", /#define USE_INSTANCING\b/.test(joined) ? "inst" : "",
        /#define NUM_POINT_LIGHTS\s+[1-9]/.test(frag) ? "pointlights" : "", /#define USE_SHADOWMAP\b/.test(frag) ? "shadowed" : ""].filter(Boolean).join("+");
      programKey.set(program as WebGLProgram, `${name}${custom ? `[${custom}]` : ""}${flags ? `{${flags}}` : ""}${shadow ? "{depth}" : ""}`);
      return link(program);
    };

    let program: WebGLProgram | null = null;
    const use = target.useProgram!.bind(gl);
    target.useProgram = (p: unknown) => {
      program = p as WebGLProgram | null;
      return use(p);
    };
    let fbo: WebGLFramebuffer | null = null;
    const bind = target.bindFramebuffer!.bind(gl);
    target.bindFramebuffer = (to: unknown, f: unknown) => {
      if (to === gl.FRAMEBUFFER || to === gl.DRAW_FRAMEBUFFER) fbo = f as WebGLFramebuffer | null;
      return bind(to, f);
    };

    const drain = (): void => {
      while (pending[0] && gl.getQueryParameter(pending[0].query, gl.QUERY_RESULT_AVAILABLE)) {
        const done = pending.shift()!;
        const ms = Number(gl.getQueryParameter(done.query, gl.QUERY_RESULT)) / 1e6;
        stats.resolved++;
        if (ms > 0) stats.nonzero++;
        if (gl.getParameter(timer!.GPU_DISJOINT_EXT)) stats.disjoint++;
        else {
          const tally = done.frame.get(done.key)!;
          tally.ms += ms;
        }
        gl.deleteQuery(done.query);
      }
    };

    drainNow = drain;
    const timed = (name: string, count: (a: number[]) => number): void => {
      const original = target[name]!.bind(gl);
      target[name] = (...args: unknown[]) => {
        const a = args as number[];
        const size = gl.getParameter(gl.VIEWPORT) as Int32Array;
        const key = `${fbo === null ? "canvas" : "target"} ${size[2]}x${size[3]} ${programKey.get(program!) ?? "?"}`;
        seen.add(key);
        if (skipping && key.includes(skipping)) return undefined;
        if (!recording || !current || !timer) return original(...args);
        const query = gl.createQuery()!;
        gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
        const result = original(...args);
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        let tally = current.get(key);
        if (!tally) current.set(key, (tally = { ms: 0, draws: 0, triangles: 0 }));
        tally.draws++;
        tally.triangles += count(a);
        pending.push({ query, frame: current, key });
        return result;
      };
    };
    timed("drawArrays", (a) => (a[0] === gl.TRIANGLES ? a[2]! / 3 : 0));
    timed("drawElements", (a) => (a[0] === gl.TRIANGLES ? a[1]! / 3 : 0));
    timed("drawArraysInstanced", (a) => (a[0] === gl.TRIANGLES ? (a[2]! / 3) * a[3]! : 0));
    timed("drawElementsInstanced", (a) => (a[0] === gl.TRIANGLES ? (a[1]! / 3) * a[4]! : 0));

    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => raf((now) => {
      if (timer) drain();
      if (recording) {
        current = new Map();
        frames.push(current);
      }
      callback(now);
    });
  };

  window.__passes = {
    start() {
      frames.length = 0;
      recording = true;
    },
    async stop() {
      recording = false;
      for (let i = 0; i < 200 && pending.length > 0; i++) {
        drainNow();
        await new Promise((done) => setTimeout(done, 25));
      }
      const complete = frames.filter((f) => f.size > 0);
      const keys = new Set(complete.flatMap((f) => [...f.keys()]));
      const median = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
      const rows = [...keys].map((key) => {
        const tallies = complete.map((f) => f.get(key) ?? { ms: 0, draws: 0, triangles: 0 });
        return { key, ms: median(tallies.map((t) => t.ms)), draws: median(tallies.map((t) => t.draws)), triangles: Math.round(median(tallies.map((t) => t.triangles))) };
      });
      return { rows: rows.sort((a, b) => b.ms - a.ms), frames: complete.length };
    },
    skip(substring) {
      skipping = substring;
    },
    keys: () => [...seen],
    count: () => frames.length,
    stats: () => ({ ...stats, pending: pending.length }),
  };
}
