import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  createGeologicalStrataTextures,
  createHighContrastStudioEnvTexture,
  createLiquidCausticGlowDisc,
  createStudioCycloramaDome,
  detectStudioThemeTone,
  getStudioCycloramaPalette,
  heightFieldToNormalMapData,
} from './threeVisualUpgrade';

test('detectStudioThemeTone distinguishes light, sepia, and dark studio backgrounds', () => {
  assert.equal(detectStudioThemeTone(0xe6edf6), 'light');
  assert.equal(detectStudioThemeTone(0xebe2d2), 'sepia');
  assert.equal(detectStudioThemeTone(0x0b1220), 'dark');
});

test('getStudioCycloramaPalette returns distinct zenith/horizon/nadir studio palettes per theme', () => {
  const light = getStudioCycloramaPalette('light', 0xe6edf6);
  const sepia = getStudioCycloramaPalette('sepia');
  const dark = getStudioCycloramaPalette('dark');

  assert.notEqual(light.zenithHex, light.horizonHex);
  assert.notEqual(sepia.zenithHex, sepia.horizonHex);
  assert.notEqual(dark.zenithHex, dark.horizonHex);
  assert.ok(light.softboxStrength > 0 && dark.softboxStrength > 0);
});

test('heightFieldToNormalMapData produces neutral +Z normals for flat heightfields and tilted normals for slopes', () => {
  const flat = new Float32Array(16).fill(0.5);
  const flatNormals = heightFieldToNormalMapData(flat, 4, 4, 2.0);
  assert.equal(flatNormals.length, 4 * 4 * 4);
  // Center pixel should encode (0, 0, 1) -> (128, 128, 255, 255)
  const centerIdx = (1 * 4 + 1) * 4;
  assert.equal(flatNormals[centerIdx], 128);
  assert.equal(flatNormals[centerIdx + 1], 128);
  assert.equal(flatNormals[centerIdx + 2], 255);
  assert.equal(flatNormals[centerIdx + 3], 255);

  // Horizontal ramp increasing left-to-right should tilt normal toward -X (R < 128)
  const slope = new Float32Array([
    0.0, 0.33, 0.66, 1.0,
    0.0, 0.33, 0.66, 1.0,
    0.0, 0.33, 0.66, 1.0,
    0.0, 0.33, 0.66, 1.0,
  ]);
  const slopeNormals = heightFieldToNormalMapData(slope, 4, 4, 2.0);
  assert.ok(slopeNormals[centerIdx] < 110, 'Ascending X heightfield must tilt normal toward -X');
  assert.ok(slopeNormals[centerIdx + 2] > 128, 'Normal Z component must remain positive');
});

test('createStudioCycloramaDome initializes BackSide dome and updates cleanly across theme changes', () => {
  const dome = createStudioCycloramaDome(0xe6edf6, 80);
  assert.equal(dome.mesh.name, 'studio-cyclorama-dome');
  assert.equal(dome.material.side, THREE.BackSide);
  assert.equal(dome.material.depthWrite, false);
  assert.equal(dome.material.fog, false);

  const lightZenith = dome.material.uniforms.uZenithColor.value.getHex();
  dome.updateTheme(0x0b1220);
  const darkZenith = dome.material.uniforms.uZenithColor.value.getHex();
  assert.notEqual(lightZenith, darkZenith);

  dome.dispose();
});

test('createHighContrastStudioEnvTexture generates 512x256 equirectangular studio softbox DataTexture', () => {
  const envTex = createHighContrastStudioEnvTexture(128, 64);
  assert.equal(envTex.image.width, 128);
  assert.equal(envTex.image.height, 64);
  assert.equal(envTex.mapping, THREE.EquirectangularReflectionMapping);
  assert.equal(envTex.colorSpace, THREE.SRGBColorSpace);
  const data = envTex.image.data as Uint8Array;
  // Overhead softbox band near v = 0.84, u = 0.5 should be noticeably brighter than floor near v = 0.1
  const ceilingIdx = (Math.round(0.84 * 63) * 128 + 64) * 4;
  const floorIdx = (Math.round(0.1 * 63) * 128 + 64) * 4;
  assert.ok(data[ceilingIdx] > data[floorIdx] + 80, 'Overhead LED softbox must be much brighter than floor');
  envTex.dispose();
});

test('createLiquidCausticGlowDisc updates tint/opacity cleanly and geological strata returns null in headless Node', () => {
  const caustic = createLiquidCausticGlowDisc(1.2, 0x38bdf8, 0.25);
  assert.equal(caustic.material.blending, THREE.AdditiveBlending);
  assert.equal(caustic.material.depthWrite, false);
  caustic.setColorStyle('#f472b6');
  assert.equal(caustic.material.color.getHex(), 0xf472b6);
  caustic.setIntensity(0.4);
  assert.equal(caustic.material.opacity, 0.4);
  caustic.dispose();

  assert.equal(createGeologicalStrataTextures('crust'), null);
});
