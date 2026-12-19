import * as THREE from 'three';

/**
 * Generates a dispose-safe, cross-environment (Browser + Node headless test)
 * radial Gaussian glow texture so THREE.Points render as smooth luminous spheres/bubbles
 * rather than hard square pixels.
 */
export function createSoftParticleSpriteTexture(
  size = 64,
  options?: { coreHardness?: number; ringHighlight?: boolean }
): THREE.DataTexture {
  const dim = Math.max(16, Math.floor(size));
  const data = new Uint8Array(dim * dim * 4);
  const coreHardness = options?.coreHardness ?? 3.4;
  const ringHighlight = options?.ringHighlight ?? false;

  for (let y = 0; y < dim; y++) {
    const ny = (y / (dim - 1)) * 2 - 1;
    for (let x = 0; x < dim; x++) {
      const nx = (x / (dim - 1)) * 2 - 1;
      const r = Math.sqrt(nx * nx + ny * ny);
      const idx = (y * dim + x) * 4;

      if (r >= 1.0) {
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = 0;
        continue;
      }

      const edgeFade = Math.max(0, 1 - r * r);
      let alpha = Math.exp(-r * r * coreHardness) * edgeFade;
      let lum = 0.88 + 0.12 * Math.max(0, 1 - r);

      if (ringHighlight) {
        // Subtle bubble refraction rim at r ~ 0.68
        const rim = Math.exp(-Math.pow((r - 0.68) / 0.14, 2)) * 0.55;
        alpha = Math.min(1, alpha * 0.62 + rim * edgeFade);
        lum = Math.min(1, 0.82 + rim * 0.35);
      }

      const c = Math.round(lum * 255);
      data[idx] = c;
      data[idx + 1] = c;
      data[idx + 2] = c;
      data[idx + 3] = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
    }
  }

  const tex = new THREE.DataTexture(data, dim, dim, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts stellar effective temperature (Kelvin) to approximate blackbody RGB colors
 * for photosphere base, hot granules, and limb tint.
 */
export function stellarTempToPhotosphereColors(tempK: number): {
  limbHex: number;
  baseHex: number;
  hotHex: number;
} {
  const t = Math.max(2400, Math.min(28000, tempK));
  if (t < 3900) {
    return { limbHex: 0x991b1b, baseHex: 0xea580c, hotHex: 0xfdba74 };
  }
  if (t < 5200) {
    return { limbHex: 0xb45309, baseHex: 0xf59e0b, hotHex: 0xfef08a };
  }
  if (t < 6400) {
    return { limbHex: 0xc2410c, baseHex: 0xfbbf24, hotHex: 0xfffff0 };
  }
  if (t < 8500) {
    return { limbHex: 0x60a5fa, baseHex: 0xe0f2fe, hotHex: 0xffffff };
  }
  return { limbHex: 0x2563eb, baseHex: 0x93c5fd, hotHex: 0xf8fafc };
}

/**
 * Seam-free 3D procedural solar/stellar photosphere shader with animated convection
 * granulation cells, active faculae, and astrophysical limb darkening.
 */
export function createSolarPhotosphereShaderMaterial(options?: {
  tempK?: number;
  limbHex?: number;
  baseHex?: number;
  hotHex?: number;
}): THREE.ShaderMaterial {
  const palette = stellarTempToPhotosphereColors(options?.tempK ?? 5778);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLimbColor: { value: new THREE.Color(options?.limbHex ?? palette.limbHex) },
      uBaseColor: { value: new THREE.Color(options?.baseHex ?? palette.baseHex) },
      uHotColor: { value: new THREE.Color(options?.hotHex ?? palette.hotHex) },
      uGranuleScale: { value: 12.5 },
    },
    vertexShader: `
      varying vec3 vObjPos;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vObjPos = normalize(position);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uLimbColor;
      uniform vec3 uBaseColor;
      uniform vec3 uHotColor;
      uniform float uGranuleScale;

      varying vec3 vObjPos;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float valueNoise3D(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
            mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
            f.y
          ),
          mix(
            mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
            mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
            f.y
          ),
          f.z
        );
      }

      float fbmGranules(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          float n = valueNoise3D(p);
          // Ridge transform yields sharp bright convection cells separated by crisp dark intergranular lanes
          v += a * (1.0 - abs(n * 2.0 - 1.0));
          p = p * 2.08 + vec3(13.7, -9.2, 5.4);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 p = vObjPos * uGranuleScale;
        float t = uTime * 0.18;
        vec3 warp = vec3(
          valueNoise3D(p * 0.45 + vec3(t, -t * 0.6, 0.0)),
          valueNoise3D(p * 0.45 + vec3(-t * 0.5, t * 0.8, 2.3)),
          valueNoise3D(p * 0.45 + vec3(0.7, t * 0.4, -t * 0.7))
        ) * 1.15;

        float granules = clamp(fbmGranules(p * 0.65 + warp + vec3(t * 0.4, 0.0, -t * 0.3)), 0.0, 1.0);
        float fineCells = valueNoise3D(p * 3.1 - warp * 0.6 + vec3(-t, t * 0.5, 0.0));
        float macroActive = valueNoise3D(vObjPos * 3.4 + vec3(0.0, t * 0.15, 0.0));
        float sunspot = smoothstep(0.18, 0.06, macroActive) * 0.45;
        float cells = clamp(granules * 0.78 + fineCells * 0.22 - sunspot, 0.0, 1.0);

        float mu = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
        // Physical Eddington limb darkening
        float limbFactor = pow(mu, 0.58);
        // Bright magnetic faculae near the solar limb
        float faculae = smoothstep(0.62, 0.92, cells) * exp(-pow((mu - 0.32) / 0.2, 2.0)) * 0.32;

        vec3 plasma = mix(uLimbColor, uBaseColor, smoothstep(0.0, 0.88, limbFactor));
        plasma = mix(plasma * 0.74, plasma * 1.06, smoothstep(0.25, 0.68, cells));
        plasma = mix(plasma, uHotColor, smoothstep(0.56, 0.92, cells) * (0.45 + 0.55 * limbFactor) + faculae);
        gl_FragColor = vec4(plasma * (0.94 + 0.2 * limbFactor), 1.0);
      }
    `,
  });
}

export function updateSolarPhotosphereMaterial(
  material: THREE.Material | null | undefined,
  timeSec: number,
  tempK?: number
): void {
  if (!material || !(material instanceof THREE.ShaderMaterial) || !material.uniforms?.uTime) return;
  material.uniforms.uTime.value = timeSec;
  if (tempK !== undefined && material.uniforms.uBaseColor) {
    const palette = stellarTempToPhotosphereColors(tempK);
    material.uniforms.uLimbColor.value.setHex(palette.limbHex);
    material.uniforms.uBaseColor.value.setHex(palette.baseHex);
    material.uniforms.uHotColor.value.setHex(palette.hotHex);
  }
}

/**
 * Volumetric additive coronal halo shell for stars and high-energy emitters.
 */
export function createSolarCoronaShaderMaterial(
  colorHex = 0xfbbf24,
  intensity = 0.68
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vObjPos;
      void main() {
        vObjPos = normalize(position);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vObjPos;

      void main() {
        float ndotv = clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 2.8);
        float streamers = 0.86 + 0.14 * sin(atan(vObjPos.y, vObjPos.x) * 7.0 + uTime * 1.1) * cos(vObjPos.z * 5.0 - uTime * 0.8);
        float alpha = clamp(rim * uIntensity * streamers, 0.0, 0.88);
        gl_FragColor = vec4(uColor * (1.1 + rim * 0.4), alpha);
      }
    `,
  });
}

/**
 * Fresnel rim-glow shader for planetary atmospheres, cell membranes, and organic tissues.
 * Supports non-additive blending so rims remain clearly visible against bright Light/Sepia studio backgrounds.
 */
export function createFresnelAtmosphereMaterial(options?: {
  colorHex?: number;
  power?: number;
  intensity?: number;
  baseOpacity?: number;
  additive?: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(options?.colorHex ?? 0x38bdf8) },
      uPower: { value: options?.power ?? 2.3 },
      uIntensity: { value: options?.intensity ?? 0.92 },
      uBaseOpacity: { value: options?.baseOpacity ?? 0.14 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: options?.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uIntensity;
      uniform float uBaseOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        float ndotv = clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uPower);
        float alpha = clamp(uBaseOpacity + fresnel * uIntensity, 0.0, 0.92);
        gl_FragColor = vec4(uColor * (0.9 + fresnel * 0.45), alpha);
      }
    `,
  });
}

/**
 * Real-time Young double-slit diffraction + interference intensity shader:
 * I(u) = cos^2(fringeFreq * x) * sinc^2(envelopeFreq * x) * exp(-y^2 / beamHeight)
 */
export function createInterferenceFringeShaderMaterial(options?: {
  colorHex?: number;
  fringeDensity?: number;
  envelopeWidth?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(options?.colorHex ?? 0x22c55e) },
      uFringeFreq: { value: options?.fringeDensity ?? 26.0 },
      uEnvelopeFreq: { value: options?.envelopeWidth ?? 5.2 },
      uContrast: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uFringeFreq;
      uniform float uEnvelopeFreq;
      uniform float uContrast;
      varying vec2 vUv;

      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float y = (vUv.y - 0.5) * 2.0;

        float beta = x * uFringeFreq;
        float alpha = x * uEnvelopeFreq;
        float sinc = abs(alpha) < 0.001 ? 1.0 : sin(alpha) / alpha;
        float interference = pow(cos(beta), 2.0) * (sinc * sinc);
        float verticalBeam = exp(-y * y * 3.4);
        float intensity = clamp(interference * verticalBeam * uContrast, 0.0, 1.0);

        vec3 bg = vec3(0.05, 0.07, 0.11);
        vec3 col = mix(bg, uColor * 1.35 + vec3(0.18) * pow(intensity, 3.0), intensity);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Procedural two-zone laboratory Bunsen burner flame shader (inner blue reduction cone + outer reactive mantle).
 */
export function createVolumetricFlameShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uInnerColor: { value: new THREE.Color(0x38bdf8) },
      uOuterColor: { value: new THREE.Color(0xf97316) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float h = clamp(uv.y, 0.0, 1.0);
        float sway = sin(uTime * 11.0 + h * 5.0) * 0.025 * h * uIntensity;
        float flutter = cos(uTime * 17.0 - h * 8.0) * 0.015 * h;
        pos.x += sway;
        pos.z += flutter;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        float h = clamp(vUv.y, 0.0, 1.0);
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float radialCore = pow(ndotv, 1.4);
        float verticalFade = smoothstep(0.0, 0.14, h) * pow(1.0 - h, 1.25);
        float flicker = 0.9 + 0.1 * sin(uTime * 23.0 + h * 9.0);

        float innerCone = smoothstep(0.55, 0.08, h) * smoothstep(0.35, 0.85, radialCore);
        vec3 flameCol = mix(uOuterColor, uInnerColor * 1.35, clamp(innerCone * 1.25, 0.0, 1.0));
        float alpha = clamp(verticalFade * radialCore * flicker * uIntensity * 1.25, 0.0, 0.95);
        gl_FragColor = vec4(flameCol * 1.15, alpha);
      }
    `,
  });
}
