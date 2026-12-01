/** EffectComposer stack for Medium/High quality (FEAT-106.3). */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { FXAAPass } from "three/examples/jsm/postprocessing/FXAAPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { QualityPreset } from "../ui/displaySettings.ts";
import { qualityUsesPostProcess } from "../ui/displaySettings.ts";

export interface PostProcess {
  render(): void;
  resize(width: number, height: number): void;
  setQuality(quality: QualityPreset): void;
  enabled(): boolean;
}

export function createPostProcess(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  quality: QualityPreset,
): PostProcess {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), quality === "high" ? 0.18 : 0.08, 0.4, 0.85);
  composer.addPass(bloom);
  composer.addPass(new FXAAPass());
  composer.addPass(new OutputPass());
  let enabled = qualityUsesPostProcess(quality);

  return {
    render() {
      composer.render();
    },
    resize(width, height) {
      composer.setSize(width, height);
      bloom.setSize(width, height);
    },
    setQuality(next) {
      enabled = qualityUsesPostProcess(next);
      bloom.strength = next === "high" ? 0.18 : 0.08;
    },
    enabled() {
      return enabled;
    },
  };
}
