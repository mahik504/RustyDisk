import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
} from 'react';
import { cn } from '@/lib/utils';

export const DITHER_PATTERNS = [
  'horizon',
  'glow',
  'aurora',
  'waves',
  'clouds',
  'contour',
  'ridgeline',
  'orbit',
  'meridian',
  'eclipse',
] as const;

export type DitherPattern = (typeof DITHER_PATTERNS)[number];

const NOISE = {
  11: 'goQ2w/RYi3UkakR4a9LzHhmb912vxHS0W8EmReyg1FPw6dEzPty6eq3tRhhsn5wwJQ/HqYkhpH00Uk9wl74rzSCrAR0NShE5ecAvCJPW+xLMFLxQP0cDgKLq+oZ/ss+ot2XLI7U8hZhk/arnWusiF5UVYQm45tAWkqcGYDoM2Zot2qVmSeHJj6Yn/4H1ux9yoe5uSP6s43v4OPEOQG/vvSlpxQteTQdV5N2DSxqjrsYEnXOH/OhxHAUsX9hBMc62bZHIji5DuT3lyvZXiLOWCjJCjOAbKmgA8mKemQK/wlHX4n4odxNj1ds7VpBcsUxZlHY3NflU342w0958imcQTsii5sFMpFe/YiffsL6PyHKQEI7QtM1/4RzfXxeedG3ZI51qh38ig9wsAxF1+Av9iR9rNbaKSUHdw29nvPgUKVyBEg44Yr2cBwtz3+ld4u1ovl0nkxapzulyHube95esXy9KuFOwgHL3Knwp731VK5dmIAhklYTm6O/MeoZlZgvMPwd3t29dqCoDl4fdasgFB5k6ESFgVpDiXS+TAWJRYw2Nn7/0WqdxN+O+8NHqIQQzaa9wg8ISrQw/uK5nS9NGCD8Fzx/4Nk6VT2EbYwY56EhFreFLYLbKnS4uwbTlx2si47GTrmJYk3u179hjX+xlzBhzhM7gJ52gJ9WN9TCGUqQ=',
  5: 'rE8+VuhkVChfFxEVsyKSA2+kmmc5PZ3r9roEobFdGv1CegfFasZyWFqTFpErL+RXLhQMUTx9oOBg86OAlhvS/KdJXu+5Y7xGTf7/HcmE3sPljh47nIhwMSwnRPHRJgE2Zcr5IOJmHxk1YjffAm4F2NNBE2F3qnE6m+oAr3X3i/toKtvaCa7BtqtLe1ui1UCYnykQid1SzMuyGIby3M+38EyN7EXImdSmnhxzg2wLUIwjDZU45nlpqePXsILHBhK7lHTW6Vm4XErC4Yf0zb4kSC34R+eXMw+K+jRrfq1T0A542SFDML8IvU5tf1WBkKW0tc4yxIWPCu18dj/AJfXuqD/cKrBAETGtgIx0Rn3rM7tAMVMY710tAA83a5n64z6c6xraZcdSoIEbwtJ7Y/Jf4GtfXA9HOxCKcQYo6iJf8h1pzAUR7a5Dej/k8hKGL2e9tjBVbGOuyVZxEV7xgI6bkc1CUeJ/9SPIeXnhIYNAV9BmyAP/9K0ypzFfCRIoLtY+0gIPEO7QBO46Q5U0+V2Skki7/ZgVzqp9p0NNgxGWL0Hllj6y/uXMVZWVF7GFhbwUNvxMQRJQjwpKQSfK9elwEVmGYbq95Xg96OEgNqjR9QUwbIzGjoQ9ppXxMCBaU3QstNIC6BdOfGw3utY6KoQm8NnVaclkdRsKqzH0kJPkTAM=',
} as const;

type Seed = keyof typeof NOISE;

type PatternSpec = {
  field: string;
  seed?: Seed;
};

const PATTERNS: Record<DitherPattern, PatternSpec> = {
  horizon: {
    field: `
float field(vec2 uv, float t) {
  vec2 p = uv * uSize;
  float r = max(min(uSize.x * 0.42, uSize.y * 0.8), 90.0);
  vec2 d = (p - vec2(0.5 * uSize.x, -0.15 * r)) / vec2(1.25 * r, r);
  float wobble = fbm(vec2(atan(d.y, d.x) * 1.8, t * 0.04)) - 0.5;
  float rim = length(d) * (1.0 + 0.14 * wobble);
  float sun = exp(-3.4 * max(rim - 0.42, 0.0)) * 0.78;
  float h = p.y / r;
  float drift = (fbm(vec2(p.x / 320.0, t * 0.03)) - 0.5) * 2.4;
  float band = 0.5 + 0.5 * sin(log(1.0 + 7.0 * h) * 8.0 - t * 0.45 + drift);
  float haze = smoothstep(0.25, 0.95, band) * exp(-1.9 * h) * 0.5;
  float sides = smoothstep(0.0, 0.2, uv.x) * smoothstep(1.0, 0.8, uv.x);
  return (sun * (1.0 + haze) + haze * 0.35) * sides;
}`,
  },
  glow: {
    field: `
float field(vec2 uv, float t) {
  vec2 p = uv * uSize;
  vec2 c = 0.5 * uSize + vec2(sin(t * 0.21), cos(t * 0.17)) * 0.05 * uSize;
  float r = 0.5 * min(uSize.x, uSize.y);
  float d = length(p - c) / r;
  float n = fbm(p / 170.0 + vec2(t * 0.05, -t * 0.04));
  return exp(-1.7 * d * d) * (0.75 + 0.45 * n) + 0.12 * n * exp(-d);
}`,
  },
  aurora: {
    field: `
float field(vec2 uv, float t) {
  vec2 p = uv * uSize;
  float sway = fbm(vec2(p.x / 600.0, t * 0.05));
  float d = uv.y - (0.45 + 0.35 * (sway - 0.5));
  float curtain = d > 0.0 ? exp(-d * 4.0) : exp(d * 22.0);
  float rays = fbm(vec2(p.x / 70.0 + sway * 6.0, p.y / 900.0 - t * 0.08));
  return curtain * (0.25 + 0.75 * smoothstep(0.3, 0.75, rays));
}`,
  },
  waves: {
    field: `
float field(vec2 uv, float t) {
  vec2 q = uv * uSize / 32.0;
  float warp = fbm(q * 0.09 + vec2(t * 0.035, t * 0.02));
  float s = 0.5 + 0.5 * sin(q.x * 0.9 + q.y * 0.6 + warp * 5.0 - t * 0.4);
  return pow(s, 4.0) * (0.5 + 0.5 * uv.y) + 0.12 * warp;
}`,
  },
  clouds: {
    field: `
float field(vec2 uv, float t) {
  vec2 p = uv * uSize;
  float n = fbm(p / 210.0 + vec2(t * 0.03, t * 0.012));
  float m = fbm(p / 80.0 - vec2(t * 0.02, 0.0));
  return smoothstep(0.28, 0.78, n) * (0.7 + 0.5 * m);
}`,
  },
  contour: {
    seed: 5,
    field: `
float level(vec2 q, float k) {
  float sc = 0.95;
  float wx = fbmN(vec2(q.x * sc + 4.0, q.y * sc), 3, 0.5);
  float wy = fbmN(vec2(q.x * sc, q.y * sc + 9.0), 3, 0.5);
  float e = fbmN(vec2(q.x * 1.1 * sc + wx * 0.8, q.y * 1.1 * sc + wy * 0.8), 4, 0.4);
  e = ss(0.32, 0.82, e);
  return e * 9.0 + k * 0.22;
}
float field(vec2 uv, float t) {
  float k = t * 0.22;
  vec2 q = vec2(uv.x * uAspect, 1.0 - uv.y);
  float px = 1.0 / max(uSize.y, 1.0);
  float lv = level(q, k);
  float terrace = floor(lv);
  float frac = lv - terrace;
  float tl = clamp(terrace / 9.0, 0.0, 1.0);
  float gx = (level(q + vec2(px, 0.0), k) - level(q - vec2(px, 0.0), k)) * 0.5;
  float gy = (level(q + vec2(0.0, px), k) - level(q - vec2(0.0, px), k)) * 0.5;
  float g = length(vec2(gx, gy));
  bool edge = frac < clamp(g * 2.0, 0.02, 0.45);
  return clamp((tl * 0.65) + (edge && terrace >= 1.0 ? 0.35 : 0.0), 0.0, 1.0);
}`,
  },
  ridgeline: {
    seed: 11,
    field: `
float field(vec2 uv, float t) {
  float x = uv.x * uAspect;
  float y = 1.0 - uv.y;
  float r = fbmN(vec2((x + t * 0.04) * 2.2, 1.5), 4, 0.55);
  float ridge = 0.72 - 0.14 * (r - 0.5) * 2.4;
  float d = abs(y - ridge);
  return y > ridge ? exp(-d * 4.5) * 0.6 : exp(-d * 14.0) * 0.35;
}`,
  },
  orbit: {
    field: `
float field(vec2 uv, float t) {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * uSize;
  float cx = uSize.x * 0.5, cy = uSize.y * 0.5;
  float r = min(uSize.x, uSize.y) * 0.34 * (1.0 + 0.03 * sin(t * 0.4));
  float d = length(vec2(p.x - cx, p.y - cy));
  float ring = exp(-pow((d - r) / (0.045 * uSize.x), 2.0));
  float halo = exp(-pow((d - r) / (0.18 * uSize.x), 2.0));
  return clamp(0.45 * halo + 0.85 * ring, 0.0, 1.0);
}`,
  },
  meridian: {
    field: `
float field(vec2 uv, float t) {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * uSize;
  float u = p.x * 0.866 + p.y * 0.5;
  float unit = max(uSize.x * 0.15, 32.0);
  float c0 = uSize.x * 0.45 * 0.866 + unit * 0.4 * sin(t * 0.3);
  float f = 0.0;
  for (int k = 0; k < 3; k++) {
    float e = abs(u - (c0 + float(k) * unit * 1.5));
    f = max(f, (1.0 - float(k) * 0.25) * (1.0 - ss(unit * 0.38, unit * 0.52, e)));
  }
  return f * 0.72;
}`,
  },
  eclipse: {
    field: `
float field(vec2 uv, float t) {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * uSize;
  float cx = uSize.x * 0.5, cy = uSize.y * 0.5, r = min(uSize.x, uSize.y) * 0.34;
  float ox = r * (0.18 + 0.08 * sin(t * 0.25));
  float d1 = length(vec2(p.x - cx, p.y - cy));
  float d2 = length(vec2(p.x - cx - ox, p.y - cy + r * 0.1));
  float disc = 1.0 - ss(r * 0.94, r * 1.04, d1);
  float shadow = ss(r * 0.8, r * 1.08, d2);
  float glow = exp(-pow(max(d1 - r, 0.0) / (r * 0.5), 2.0)) * (1.0 - disc);
  return clamp(disc * shadow * 0.9 + 0.55 * glow, 0.0, 1.0);
}`,
  },
};

export interface DitherFieldProps extends Omit<ComponentProps<'div'>, 'children' | 'color'> {
  pattern?: DitherPattern;
  colors?: string | readonly string[];
  matrix?: 2 | 4 | 8;
  dotSize?: number;
  intensity?: number;
  speed?: number;
  fps?: number;
  interactive?: boolean;
}

type Rgba = [number, number, number, number];
type Drawn = 'ok' | 'pending' | 'failed';
type Status = 'pending' | 'ready' | 'dots' | 'blank';
type Target = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null };

interface Entry {
  program: WebGLProgram | null;
  shaders: WebGLShader[];
  state: 'pending' | 'ready' | 'failed';
  uniforms: readonly string[];
  samplers: Record<string, number>;
  loc: Record<string, WebGLUniformLocation | null>;
}

interface Member {
  detach: () => void;
  attach: () => void;
}

interface Hub {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  parallel: boolean;
  maxDots: number;
  programs: Map<string, Entry>;
  noise: Map<number, WebGLTexture | null>;
  refs: number;
  timer: number;
  members: Set<Member>;
  owner: Member | null;
  listeners: Set<(event: 'lost' | 'restored') => void>;
  destroy: () => void;
}

const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const BAYER = `
uniform int uMatrix;
float bayer(vec2 cell) {
  vec2 c = floor(cell);
  float sum = 0.0;
  float cells = float(uMatrix * uMatrix);
  float weight = cells * 0.25;
  int levels = uMatrix == 8 ? 3 : (uMatrix == 4 ? 2 : 1);
  for (int i = 0; i < 3; i++) {
    if (i >= levels) break;
    vec2 b = mod(c, 2.0);
    sum += weight * mod(2.0 * b.x + 3.0 * b.y, 4.0);
    c = floor(c * 0.5);
    weight *= 0.25;
  }
  return (sum + 0.5) / cells;
}`;

const FIELD_HEAD = `precision highp float;
precision highp sampler2D;
uniform vec2 uView;
uniform vec2 uSize;
uniform float uAspect;
uniform float uTime;
uniform vec2 uPointer;
uniform float uPointerOn;
uniform sampler2D uNoise;
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0; float amp = 0.5; mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) { sum += amp * noise(p); p = turn * p * 2.0 + 11.7; amp *= 0.5; }
  return sum;
}
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float hv(ivec2 p) { return texelFetch(uNoise, ivec2(p.x & 255, p.y & 255), 0).r; }
float v2(vec2 p) {
  vec2 i = floor(p); vec2 f = p - i; vec2 s = f * f * (3.0 - 2.0 * f); ivec2 ii = ivec2(i);
  return (hv(ii) + (hv(ii + ivec2(1, 0)) - hv(ii)) * s.x) * (1.0 - s.y) + (hv(ii + ivec2(0, 1)) + (hv(ii + ivec2(1, 1)) - hv(ii + ivec2(0, 1))) * s.x) * s.y;
}
float fbmN(vec2 p, int octaves, float gain) {
  float total = 0.0; float amp = 1.0; float norm = 0.0; float f = 1.0;
  for (int o = 0; o < 5; o++) {
    if (o >= octaves) break;
    float fo = float(o);
    total += amp * v2(vec2(p.x * f + 17.3 * fo, p.y * f - 9.1 * fo));
    norm += amp; amp *= gain; f *= 2.03;
  }
  return total / norm;
}`;

const LIGHT_MAIN = `
void main() {
  float v = field(gl_FragCoord.xy / uView, uTime);
  outColor = vec4(clamp(v, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;

const DITHER = `#version 300 es
precision highp float;
uniform sampler2D uField;
uniform vec2 uView;
uniform vec2 uSize;
uniform vec4 uStops[8];
uniform int uCount;
uniform float uIntensity;
uniform vec2 uPointer;
uniform float uPointerOn;
out vec4 outColor;
${BAYER}
void main() {
  vec2 uv = gl_FragCoord.xy / uView;
  float base = texture(uField, uv).r;
  float halo = textureLod(uField, uv, 1.0).r * 0.45 + textureLod(uField, uv, 2.2).r * 0.35 + textureLod(uField, uv, 3.4).r * 0.2;
  float v = clamp((base + 0.48 * halo) * uIntensity, 0.0, 1.0);
  vec2 away = (uv - uPointer) * uSize;
  v = min(v + uPointerOn * exp(-dot(away, away) / 28000.0) * (0.35 + 0.5 * v), 1.0);
  v = max(v - 0.02, 0.0) / 0.98;
  float on = step(bayer(gl_FragCoord.xy), v);
  float at = v * float(uCount - 1);
  int i = int(min(floor(at), float(uCount - 2)));
  outColor = mix(uStops[i], uStops[i + 1], at - float(i)) * on;
}`;

const FIELD_SCALE = 0.6;
const POINTER_EASE = 6;
const LIGHT_START = 10;
const MAX_STOPS = 8;
const FADES = [0.35, 0.75, 1];
const MAX_DOTS = 4096;
const HUB_GRACE_MS = 2000;
const COMPLETION_STATUS = 0x91_b1;
const FIELD_UNIFORMS = ['uView', 'uSize', 'uAspect', 'uTime', 'uPointer', 'uPointerOn'] as const;
const DITHER_UNIFORMS = ['uView', 'uSize', 'uStops', 'uCount', 'uIntensity', 'uPointer', 'uPointerOn', 'uMatrix'] as const;

let shared: Hub | null = null;
let probeContext: CanvasRenderingContext2D | null = null;

function createHub(): Hub | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!gl) return null;
    const listeners = new Set<(event: 'lost' | 'restored') => void>();
    const onLost = (event: Event) => {
      event.preventDefault();
      if (shared === hub) shared = null;
      for (const listener of listeners) listener('lost');
    };
    const onRestored = () => {
      for (const listener of listeners) listener('restored');
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    const hub: Hub = {
      canvas,
      gl,
      parallel: Boolean(gl.getExtension('KHR_parallel_shader_compile')),
      maxDots: Math.min(MAX_DOTS, gl.getParameter(gl.MAX_TEXTURE_SIZE)),
      programs: new Map(),
      noise: new Map(),
      refs: 0,
      timer: 0,
      members: new Set(),
      owner: null,
      listeners,
      destroy() {
        if (shared === hub) shared = null;
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
    return hub;
  } catch {
    return null;
  }
}

function acquireHub(): Hub | null {
  shared ??= createHub();
  if (!shared) return null;
  window.clearTimeout(shared.timer);
  shared.refs += 1;
  shared.owner?.detach();
  return shared;
}

function releaseHub(hub: Hub, member: Member | null) {
  if (member) hub.members.delete(member);
  hub.refs -= 1;
  if (hub.refs === 1) {
    for (const last of hub.members) last.attach();
  }
  if (hub.refs > 0) return;
  hub.timer = window.setTimeout(() => {
    if (hub.refs <= 0) hub.destroy();
  }, HUB_GRACE_MS);
}

function compileProgram(
  hub: Hub,
  key: string,
  text: string,
  uniforms: readonly string[],
  samplers: Record<string, number>,
): Entry {
  const cached = hub.programs.get(key);
  if (cached) return cached;
  const { gl } = hub;
  const entry: Entry = {
    program: gl.createProgram(),
    shaders: [],
    state: 'pending',
    uniforms,
    samplers,
    loc: {},
  };
  hub.programs.set(key, entry);
  if (!entry.program) {
    entry.state = 'failed';
    return entry;
  }
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, text],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      entry.state = 'failed';
      continue;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(entry.program, shader);
    entry.shaders.push(shader);
  }
  gl.linkProgram(entry.program);
  return entry;
}

function pollProgram(hub: Hub, entry: Entry) {
  const { gl, parallel } = hub;
  const linked = entry.program;
  if (entry.state !== 'pending' || !linked) return entry.state;
  if (parallel && !gl.getProgramParameter(linked, COMPLETION_STATUS)) {
    return 'pending';
  }
  const ok = Boolean(gl.getProgramParameter(linked, gl.LINK_STATUS));
  for (const shader of entry.shaders) gl.deleteShader(shader);
  entry.shaders = [];
  if (!ok) {
    entry.state = 'failed';
    return 'failed';
  }
  for (const name of entry.uniforms) {
    entry.loc[name] = gl.getUniformLocation(linked, name);
  }
  gl.useProgram(linked);
  for (const [name, unit] of Object.entries(entry.samplers)) {
    gl.uniform1i(gl.getUniformLocation(linked, name), unit);
  }
  entry.state = 'ready';
  return 'ready';
}

function createTexture(gl: WebGL2RenderingContext, mipmaps: boolean) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

function bindNoise(hub: Hub, seed: Seed) {
  const { gl } = hub;
  gl.activeTexture(gl.TEXTURE2);
  const cached = hub.noise.get(seed);
  if (cached) {
    gl.bindTexture(gl.TEXTURE_2D, cached);
    return;
  }
  const bytes = Uint8Array.from(atob(NOISE[seed]), (char) => char.charCodeAt(0));
  const table = new Uint8Array(256 * 256);
  for (let iy = 0; iy < 256; iy += 1) {
    for (let ix = 0; ix < 256; ix += 1) {
      const bIx = bytes[ix] ?? 0;
      table[iy * 256 + ix] = bytes[256 + ((bIx + iy) % 256)] ?? 0;
    }
  }
  const texture = createTexture(gl, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, table);
  hub.noise.set(seed, texture);
}

function resolveStops(host: HTMLElement, values: readonly string[]): Rgba[] {
  try {
    probeContext ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  } catch {
    probeContext = null;
  }
  const ctx = probeContext;
  const probe = document.createElement('span');
  probe.style.display = 'none';
  host.appendChild(probe);
  let colors = values.map((val): Rgba => {
    probe.style.color = '';
    probe.style.color = val;
    if (!ctx) return [0.55, 0.55, 0.55, 0.75];
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#808080';
    ctx.fillStyle = getComputedStyle(probe).color;
    ctx.fillRect(0, 0, 1, 1);
    const [r = 128, g = 128, b = 128, a = 255] = ctx.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255, a / 255];
  });
  probe.remove();

  if (colors.length === 1) {
    const firstColor = colors[0] ?? ([0.55, 0.55, 0.55, 0.75] as Rgba);
    const [r, g, b, a] = firstColor;
    colors = FADES.map((fade): Rgba => [r, g, b, a * fade]);
  }
  const premultiplied = colors.map(([r, g, b, a]): Rgba => [r * a, g * a, b * a, a]);
  const count = Math.min(premultiplied.length, MAX_STOPS);
  const last = premultiplied.length - 1;
  return Array.from({ length: count }, (_, idx): Rgba => {
    const at = (idx / Math.max(count - 1, 1)) * last;
    const from = Math.floor(at);
    const fallback: Rgba = [0.55, 0.55, 0.55, 0.75];
    const low = premultiplied[from] ?? fallback;
    const high = premultiplied[Math.min(from + 1, last)] ?? low;
    const k = at - from;
    return [
      low[0] + (high[0] - low[0]) * k,
      low[1] + (high[1] - low[1]) * k,
      low[2] + (high[2] - low[2]) * k,
      low[3] + (high[3] - low[3]) * k,
    ];
  });
}

const ease = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-rate * dt));

export function DitherField({
  pattern = 'contour',
  colors = ['rgb(var(--border))', 'rgb(var(--primary))'],
  matrix = 4,
  dotSize = 2,
  intensity = 0.72,
  speed = 0.45,
  fps = 30,
  interactive = true,
  className,
  style,
  ref,
  ...props
}: DitherFieldProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  const [status, setStatus] = useState<Status>('pending');
  const [contextKey, setContextKey] = useState(0);

  const stops = useMemo(
    () => (typeof colors === 'string' ? [colors] : [...colors]),
    [colors],
  );
  const colorKey = stops.join('|');
  const live = useRef({ stops, matrix, intensity, speed, fps, interactive });
  useEffect(() => {
    live.current = { stops, matrix, intensity, speed, fps, interactive };
  });

  const repaint = useRef<(() => void) | null>(null);
  const clock = useRef(0);
  const shown = useRef(false);

  const setRoot = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => setNear(Boolean(entries[0]?.isIntersecting)),
      { rootMargin: '100px' },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!near || !root || typeof window === 'undefined') return;

    const hub = acquireHub();
    const copyCanvas = document.createElement('canvas');
    const copyCtx = copyCanvas.getContext('2d');
    const target: Target | null =
      hub && (hub.refs === 1 ? { canvas: hub.canvas, ctx: null } : copyCtx ? { canvas: copyCanvas, ctx: copyCtx } : null);
    if (!hub || !target) {
      if (hub) releaseHub(hub, null);
      setStatus('dots');
      return;
    }

    const spec = PATTERNS[pattern];
    const fieldText = `#version 300 es\n${FIELD_HEAD}${spec.field}\n${LIGHT_MAIN}`;
    const fieldProg = compileProgram(hub, `field:${pattern}`, fieldText, FIELD_UNIFORMS, {
      uNoise: 2,
    });
    const ditherProg = compileProgram(hub, 'dither:core', DITHER, DITHER_UNIFORMS, {
      uField: 0,
    });

    const { gl } = hub;
    const fieldTexture = createTexture(gl, true);
    const framebuffer = gl.createFramebuffer();
    const stopFloats = new Float32Array(MAX_STOPS * 4);
    target.canvas.className =
      'absolute top-0 left-0 opacity-0 transition-opacity duration-500 [image-rendering:pixelated] data-[ready]:opacity-100 motion-reduce:transition-none';
    if (shown.current) target.canvas.dataset.ready = '';
    root.appendChild(target.canvas);

    const reducedMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} } as unknown as MediaQueryList);

    const pointer = { x: 0, y: 0, clientX: 0, clientY: 0, on: false, hover: 0 };
    let previous = 0;
    let frame = 0;
    let retry = 0;
    let cssWidth = 0;
    let cssHeight = 0;
    let viewW = 1;
    let viewH = 1;
    let fieldW = 1;
    let fieldH = 1;
    let glowing = false;
    let stopped = false;
    let presented = false;
    let resolvedRgba = resolveStops(root, live.current.stops);

    const draw = (): Drawn => {
      if (!cssHeight || stopped) return 'failed';
      const s1 = pollProgram(hub, fieldProg);
      const s2 = pollProgram(hub, ditherProg);
      if (s1 === 'failed' || s2 === 'failed') return 'failed';
      if (s1 === 'pending' || s2 === 'pending') return 'pending';

      if (hub.canvas.width < viewW) {
        hub.canvas.width = Math.min(Math.ceil(viewW / 256) * 256, hub.maxDots);
      }
      if (hub.canvas.height < viewH) {
        hub.canvas.height = Math.min(Math.ceil(viewH / 256) * 256, hub.maxDots);
      }

      gl.useProgram(fieldProg.program);
      bindNoise(hub, spec.seed ?? 11);
      gl.uniform2f(fieldProg.loc.uView ?? null, fieldW, fieldH);
      gl.uniform2f(fieldProg.loc.uSize ?? null, cssWidth, cssHeight);
      gl.uniform1f(fieldProg.loc.uAspect ?? null, cssWidth / Math.max(cssHeight, 1));
      gl.uniform1f(fieldProg.loc.uTime ?? null, LIGHT_START + clock.current);
      gl.uniform2f(fieldProg.loc.uPointer ?? null, pointer.x / Math.max(cssWidth, 1), pointer.y / Math.max(cssHeight, 1));
      gl.uniform1f(fieldProg.loc.uPointerOn ?? null, pointer.hover);

      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0, 0, fieldW, fieldH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
      gl.generateMipmap(gl.TEXTURE_2D);

      for (const [idx, col] of resolvedRgba.entries()) {
        stopFloats.set(col, idx * 4);
      }
      gl.useProgram(ditherProg.program);
      gl.uniform2f(ditherProg.loc.uView ?? null, viewW, viewH);
      gl.uniform2f(ditherProg.loc.uSize ?? null, cssWidth, cssHeight);
      gl.uniform4fv(ditherProg.loc.uStops ?? null, stopFloats);
      gl.uniform1i(ditherProg.loc.uCount ?? null, resolvedRgba.length);
      gl.uniform1f(ditherProg.loc.uIntensity ?? null, live.current.intensity);
      gl.uniform1i(ditherProg.loc.uMatrix ?? null, live.current.matrix);
      gl.uniform2f(ditherProg.loc.uPointer ?? null, pointer.x / Math.max(cssWidth, 1), pointer.y / Math.max(cssHeight, 1));
      gl.uniform1f(ditherProg.loc.uPointerOn ?? null, pointer.hover);
      gl.viewport(0, 0, viewW, viewH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (target.ctx) {
        target.ctx.globalCompositeOperation = 'copy';
        target.ctx.drawImage(
          hub.canvas,
          0,
          hub.canvas.height - viewH,
          viewW,
          viewH,
          0,
          0,
          viewW,
          viewH,
        );
      }

      target.canvas.dataset.ready = '';
      if (!presented) {
        setStatus('ready');
        shown.current = true;
        presented = true;
      }
      return 'ok';
    };

    const attemptDraw = () => {
      const res = draw();
      if (res === 'failed') {
        stopped = true;
        setStatus('dots');
      } else if (res === 'pending' && !retry) {
        retry = requestAnimationFrame(() => {
          retry = 0;
          if (!presented) attemptDraw();
        });
      }
    };

    repaint.current = () => {
      resolvedRgba = resolveStops(root, live.current.stops);
      attemptDraw();
    };

    const resize = () => {
      const width = root.clientWidth;
      const height = root.clientHeight;
      if (!width || !height) return;
      const dpr = window.devicePixelRatio || 1;
      let devicePerDot = Math.max(1, Math.round(dotSize * dpr));
      while (
        Math.ceil((width * dpr) / devicePerDot) > hub.maxDots ||
        Math.ceil((height * dpr) / devicePerDot) > hub.maxDots
      ) {
        devicePerDot += 1;
      }
      const cssPerDot = devicePerDot / dpr;
      viewW = Math.ceil((width * dpr) / devicePerDot);
      viewH = Math.ceil((height * dpr) / devicePerDot);
      cssWidth = viewW * cssPerDot;
      cssHeight = viewH * cssPerDot;
      fieldW = Math.max(1, Math.round(cssWidth * FIELD_SCALE));
      fieldH = Math.max(1, Math.round(cssHeight * FIELD_SCALE));

      target.canvas.width = viewW;
      target.canvas.height = viewH;
      target.canvas.style.width = `${cssWidth}px`;
      target.canvas.style.height = `${cssHeight}px`;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fieldW, fieldH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTexture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      attemptDraw();
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const { speed: sp, fps: targetFps, interactive: inter } = live.current;
      if (previous && now - previous < 1000 / Math.max(targetFps, 1) - 2) return;
      const dt = previous ? Math.min((now - previous) / 1000, 2) : 0;
      previous = now;
      clock.current += dt * sp;

      let inside = false;
      if (inter && pointer.on) {
        const box = root.getBoundingClientRect();
        inside =
          pointer.clientX >= box.left &&
          pointer.clientX <= box.right &&
          pointer.clientY >= box.top &&
          pointer.clientY <= box.bottom;
        const x = pointer.clientX - box.left;
        const y = box.top + cssHeight - pointer.clientY;
        const track = inside || pointer.hover > 0.002;
        pointer.x = track ? ease(pointer.x, x, POINTER_EASE, dt) : x;
        pointer.y = track ? ease(pointer.y, y, POINTER_EASE, dt) : y;
      }
      const fading = pointer.hover > 0.002;
      pointer.hover = ease(pointer.hover, inside ? 1 : 0, 4, dt);
      if (!inside && !fading) pointer.hover = 0;
      const animated = sp !== 0;
      const moving = inside || fading || glowing;
      glowing = inside || fading;
      if (animated || moving) attemptDraw();
    };

    const sync = () => {
      const running = !stopped && !document.hidden && !reducedMotion.matches;
      if (running && !frame) {
        previous = 0;
        frame = requestAnimationFrame(tick);
      } else if (!running && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && e.buttons === 0) return;
      pointer.clientX = e.clientX;
      pointer.clientY = e.clientY;
      pointer.on = true;
    };
    const onLeave = () => {
      pointer.on = false;
    };

    const member: Member = {
      detach: () => {
        hub.owner = null;
        if (!copyCtx) return;
        const old = target.canvas;
        copyCanvas.className = old.className;
        copyCanvas.style.cssText = old.style.cssText;
        copyCanvas.width = old.width;
        copyCanvas.height = old.height;
        if (old.dataset.ready !== undefined) copyCanvas.dataset.ready = '';
        old.replaceWith(copyCanvas);
        target.canvas = copyCanvas;
        target.ctx = copyCtx;
        attemptDraw();
      },
      attach: () => {
        if (stopped || !target.ctx) return;
        const copy = target.canvas;
        hub.canvas.className = copy.className;
        if (copy.dataset.ready !== undefined) hub.canvas.dataset.ready = '';
        copy.replaceWith(hub.canvas);
        target.canvas = hub.canvas;
        target.ctx = null;
        hub.owner = member;
        resize();
      },
    };
    hub.members.add(member);
    if (!target.ctx) hub.owner = member;

    const onHub = (ev: 'lost' | 'restored') => {
      if (ev === 'restored') setContextKey((k) => k + 1);
      else {
        stopped = true;
        sync();
        setStatus('dots');
      }
    };
    hub.listeners.add(onHub);

    let paintFrame = 0;
    const schedulePaint = () => {
      cancelAnimationFrame(paintFrame);
      paintFrame = requestAnimationFrame(() => repaint.current?.());
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(root);
    const themeObs = new MutationObserver(schedulePaint);
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-mode'],
    });
    reducedMotion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    resize();
    sync();

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(retry);
      cancelAnimationFrame(paintFrame);
      repaint.current = null;
      ro?.disconnect();
      themeObs.disconnect();
      reducedMotion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      hub.listeners.delete(onHub);
      gl.deleteTexture(fieldTexture);
      gl.deleteFramebuffer(framebuffer);
      if (hub.owner === member) hub.owner = null;
      releaseHub(hub, member);
      target.canvas.remove();
    };
  }, [near, pattern, dotSize, contextKey]);

  useEffect(() => {
    repaint.current?.();
  }, [colorKey, intensity, matrix]);

  const fallbackStyle: CSSProperties = {
    backgroundImage: `radial-gradient(${stops.at(-1)} 0.8px, transparent 1px)`,
    backgroundSize: `${3 * dotSize}px ${3 * dotSize}px`,
    opacity: Math.min(0.45, intensity),
  };

  return (
    <div
      ref={setRoot}
      data-slot="dither"
      data-state={status === 'dots' || status === 'blank' ? 'fallback' : status}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
      style={status === 'dots' ? { ...style, ...fallbackStyle } : style}
      {...props}
    />
  );
}
