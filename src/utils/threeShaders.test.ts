import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  createFresnelAtmosphereMaterial,
  createInterferenceFringeShaderMaterial,
  createSoftParticleSpriteTexture,
  createSolarCoronaShaderMaterial,
  createSolarPhotosphereShaderMaterial,
  createVolumetricFlameShaderMaterial,
  stellarTempToPhotosphereColors,
  updateSolarPhotosphereMaterial,
} from './threeShaders';

test('createSoftParticleSpriteTexture builds smooth radial RGBA DataTexture with zero corner alpha', () => {
  const tex = createSoftParticleSpriteTexture(32);
  assert.equal(tex.image.width, 32);
  assert.equal(tex.image.height, 32);
  const data = tex.image.data as Uint8Array;
  // Top-left corner (r > 1) must be completely transparent
  assert.equal(data[3], 0);
  // Center pixel should be opaque glow
  const centerIdx = (16 * 32 + 16) * 4;
  assert.ok(data[centerIdx + 3] > 200);
  tex.dispose();
});

test('createSoftParticleSpriteTexture ringHighlight mode boosts bubble rim alpha cleanly', () => {
  const bubbleTex = createSoftParticleSpriteTexture(48, { ringHighlight: true });
  const data = bubbleTex.image.data as Uint8Array;
  assert.equal(data[3], 0);
  const rimX = Math.round(((0.68 + 1) * 0.5) * 47);
  const rimIdx = (24 * 48 + rimX) * 4;
  assert.ok(data[rimIdx + 3] > 60);
  bubbleTex.dispose();
});

test('solar, corona, fresnel, interference, and volumetric flame shaders initialize valid uniforms', () => {
  const sunMat = createSolarPhotosphereShaderMaterial({ tempK: 5778 });
  assert.ok(sunMat instanceof THREE.ShaderMaterial);
  updateSolarPhotosphereMaterial(sunMat, 2.5, 9500);
  assert.equal(sunMat.uniforms.uTime.value, 2.5);
  const hotBlue = stellarTempToPhotosphereColors(9500);
  assert.equal(sunMat.uniforms.uBaseColor.value.getHex(), hotBlue.baseHex);

  const coronaMat = createSolarCoronaShaderMaterial(0xfbbf24, 0.7);
  assert.equal(coronaMat.blending, THREE.AdditiveBlending);
  assert.equal(coronaMat.depthWrite, false);

  const atmoMat = createFresnelAtmosphereMaterial({ colorHex: 0x38bdf8, additive: false });
  assert.equal(atmoMat.blending, THREE.NormalBlending);

  const fringeMat = createInterferenceFringeShaderMaterial({ fringeDensity: 30 });
  assert.equal(fringeMat.uniforms.uFringeFreq.value, 30);

  const flameMat = createVolumetricFlameShaderMaterial();
  assert.equal(flameMat.uniforms.uIntensity.value, 1.0);

  sunMat.dispose();
  coronaMat.dispose();
  atmoMat.dispose();
  fringeMat.dispose();
  flameMat.dispose();
});
