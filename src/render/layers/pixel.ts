/**
 * Pixel look (ART-102): the scene is drawn at a low internal height, graded, and shown with a
 * whole-number nearest-neighbour upscale. HUD text is HTML, so it stays at native resolution.
 *
 * The canvas itself is made small and CSS upscales it. Anything another layer sizes in pixels
 * (point sprites, lines) therefore keeps its proportion to the picture.
 *
 * Anti-shimmer: the scene is multisampled at the internal size, so thin edges fade between
 * pixels instead of popping. Nothing in the pass changes with time, and the optional dither
 * pattern is fixed to the pixel grid.
 */
import * as THREE from "three";
import { compileShaders } from "../compile.ts";
import type { LayerFactory } from "../layer.ts";
import { BAYER, VIGNETTE, LEVELS, LUT_SIZE, MAX_LINES, STORAGE_KEY, gradeLut, measuredProfile, pixelPreference, pixelSize } from "./pixelMath.ts";

const VERTEX = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp sampler3D;
uniform sampler2D uScene;
uniform sampler3D uGrade;
uniform float uBayer[16];
uniform float uDither;
out vec4 outColor;

void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  // The target is stored as sRGB and read back as linear; grade in display space.
  vec3 color = sRGBTransferOETF(vec4(texelFetch(uScene, pixel, 0).rgb, 1.0)).rgb;
  color = texture(uGrade, color * ${(LUT_SIZE - 1) / LUT_SIZE} + ${0.5 / LUT_SIZE}).rgb;
  float threshold = mix(0.5, uBayer[(pixel.y & 3) * 4 + (pixel.x & 3)], uDither);
  // The same rule as bandColor(): step the brightness and keep the hue.
  float y = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float stepped = floor(y * ${(LEVELS - 1).toFixed(1)} + threshold) / ${(LEVELS - 1).toFixed(1)};
  vec3 banded = clamp(color + (stepped - y), 0.0, 1.0);
  // A soft vignette keeps the eye on the middle of the picture; a few percent in the far corners.
  vec2 edge = (gl_FragCoord.xy / vec2(textureSize(uScene, 0)) - 0.5) * 2.0;
  float vignette = 1.0 - ${VIGNETTE.toFixed(2)} * smoothstep(0.55, 1.5, dot(edge, edge));
  outColor = vec4(banded * vignette, 1.0);
}
`;

function savedChoice(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export const pixel: LayerFactory = ({ renderer, scene, camera }) => {
  const query = new URLSearchParams(location.search);
  const canvas = renderer.domElement;
  // The ratio to restore while the look is off: the quality setting's, once it has said.
  let nativeRatio = renderer.getPixelRatio();
  let enabled = pixelPreference(query.get("pixel"), savedChoice());
  let view = { width: window.innerWidth, height: window.innerHeight };
  let ratio = window.devicePixelRatio;
  let maxLines = MAX_LINES;

  const makeTarget = (width: number, height: number, samples: number): THREE.WebGLRenderTarget =>
    new THREE.WebGLRenderTarget(width, height, {
      samples,
      colorSpace: THREE.SRGBColorSpace,
      magFilter: THREE.NearestFilter,
      minFilter: THREE.NearestFilter,
    });
  let target = makeTarget(1, 1, 4);
  const grade = new THREE.Data3DTexture(gradeLut(), LUT_SIZE, LUT_SIZE, LUT_SIZE);
  grade.magFilter = grade.minFilter = THREE.LinearFilter;
  grade.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uScene: { value: target.texture },
      uGrade: { value: grade },
      uBayer: { value: BAYER },
      // Off by default: the art direction prefers flat bands, and flat walls showed the
      // pattern even at half strength. `?dither=1` turns it on.
      uDither: { value: query.get("dither") === "1" ? 1 : 0 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /**
   * What the canvas was last sized to. Setting a canvas size, even to the size it has, makes the browser
   * allocate its drawing buffer again, which is 50-180 ms of one task at 1080p with multisampling.
   */
  let sized = "";
  const sizeCanvas = (width: number, height: number, pixelRatio: number): void => {
    const key = `${width}x${height}@${pixelRatio}`;
    if (key === sized) return;
    sized = key;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
  };
  const apply = (): void => {
    ratio = window.devicePixelRatio;
    if (enabled) {
      const size = pixelSize(view.width, view.height, ratio, maxLines);
      sizeCanvas(size.width, size.height, 1);
      target.setSize(size.width, size.height);
      canvas.style.width = `${size.cssWidth}px`;
      canvas.style.height = `${size.cssHeight}px`;
      canvas.style.imageRendering = "pixelated";
    } else {
      sizeCanvas(view.width, view.height, nativeRatio);
      canvas.style.width = canvas.style.height = canvas.style.imageRendering = "";
      // Free the GPU memory; three allocates it again if the look is switched back on.
      target.dispose();
    }
    // With two passes per frame, the draw statistics must not reset between them.
    renderer.info.autoReset = !enabled;
  };

  // After a lost context the GPU objects of the old target are gone, but three still holds the listener
  // that deletes them when the target is disposed, and a delete of a dead object logs a WebGL warning.
  // So the old target is dropped, not disposed, and a new one (no GPU objects yet) takes its place. This
  // listener captures, so it runs before other handlers of the event, which may resize or change quality.
  canvas.addEventListener("webglcontextrestored", () => {
    const next = makeTarget(target.width, target.height, target.samples);
    target = next;
    material.uniforms.uScene!.value = next.texture;
  }, true);

  const toggle = document.querySelector<HTMLInputElement>("#pixel-look");
  if (toggle) {
    // The control ships hidden, so it only shows when this layer is running (not with ?look=gray).
    toggle.closest("label")!.hidden = false;
    toggle.checked = enabled;
    toggle.addEventListener("change", () => {
      enabled = toggle.checked;
      try {
        localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
      } catch {
        // The choice still applies to this visit.
      }
      apply();
    });
  }

  return {
    active: () => enabled,
    compile() {
      // A shader is built for the target it draws into, so each pass is compiled with its own bound.
      // The target is read before the call returns, so it can be unbound straight away.
      renderer.setRenderTarget(enabled ? target : null);
      const world = compileShaders(renderer, scene, camera);
      renderer.setRenderTarget(null);
      return Promise.all(enabled ? [world, compileShaders(renderer, quad, quadCamera)] : [world]);
    },
    setQuality(profile) {
      profile = measuredProfile(profile, query);
      if (profile.samples !== target.samples) {
        // The multisampled buffers are made again, at the size apply() sets.
        target.samples = profile.samples;
        target.dispose();
      }
      if (profile.maxLines === maxLines) return;
      maxLines = profile.maxLines;
      apply();
    },
    resize(width, height, pixelRatio) {
      view = { width, height };
      nativeRatio = pixelRatio ?? nativeRatio;
      apply();
    },
    render(overlay) {
      // Moving to a screen with another pixel density does not always fire a resize.
      if (window.devicePixelRatio !== ratio) apply();
      if (!enabled) {
        renderer.render(scene, camera);
        overlay?.();
        return;
      }
      renderer.info.reset();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      // The first-person hand: into the same low-resolution target, so it is pixelated and graded with the world.
      overlay?.();
      renderer.setRenderTarget(null);
      renderer.render(quad, quadCamera);
    },
  };
};
