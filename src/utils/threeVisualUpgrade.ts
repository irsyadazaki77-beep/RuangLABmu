import * as THREE from 'three';

export type StudioThemeTone = 'light' | 'sepia' | 'dark';

export interface StudioCycloramaPalette {
  zenithHex: number;
  horizonHex: number;
  nadirHex: number;
  softboxTintHex: number;
  softboxStrength: number;
}

/**
 * Classifies a scene background color into light / sepia / dark studio polarity.
 */
export function detectStudioThemeTone(backgroundHex: number): StudioThemeTone {
  const r = ((backgroundHex >> 16) & 0xff) / 255;
  const g = ((backgroundHex >> 8) & 0xff) / 255;
  const b = (backgroundHex & 0xff) / 255;
  const luma = r * 0.299 + g * 0.587 + b * 0.114;
  if (luma < 0.36) return 'dark';
  if (r - b > 0.04) return 'sepia';
  return 'light';
}

/**
 * Computes photography-calibrated studio cyclorama dome colors (zenith, luminous horizon,
 * warm/cool floor bounce, and overhead softbox skylight glow) so 3D scenes never sit in a flat void.
 */
export function getStudioCycloramaPalette(
  tone: StudioThemeTone,
  backgroundHex?: number
): StudioCycloramaPalette {
  if (tone === 'dark') {
    return {
      zenithHex: 0x060b16,
      horizonHex: 0x16243d,
      nadirHex: 0x050811,
      softboxTintHex: 0x38bdf8,
      softboxStrength: 0.18,
    };
  }
  if (tone === 'sepia') {
    return {
      zenithHex: 0xd8cbb6,
      horizonHex: 0xf4ecdd,
      nadirHex: 0xc2b299,
      softboxTintHex: 0xfff7e6,
      softboxStrength: 0.24,
    };
  }
  const baseHorizon = backgroundHex ?? 0xe8eff7;
  return {
    zenithHex: 0xcbd9eb,
    horizonHex: baseHorizon,
    nadirHex: 0xb9c8da,
    softboxTintHex: 0xffffff,
    softboxStrength: 0.22,
  };
}

/**
 * Pure Sobel 3x3 tangent-space normal map generator from a normalized [0..1] grayscale height field.
 * Produces RGBA Uint8Array encoded for THREE.DataTexture (NoColorSpace):
 * R = nx * 0.5 + 0.5, G = ny * 0.5 + 0.5, B = nz * 0.5 + 0.5, A = 255.
 */
export function heightFieldToNormalMapData(
  heights: ArrayLike<number>,
  width: number,
  height: number,
  strength = 2.0
): Uint8Array {
  const w = Math.max(2, Math.floor(width));
  const h = Math.max(2, Math.floor(height));
  const safeStrength = Number.isFinite(strength) ? Math.max(0.05, strength) : 2.0;
  const out = new Uint8Array(w * h * 4);

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    const v = heights[wy * w + wx];
    return Number.isFinite(v) ? v : 0.5;
  };

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * safeStrength;
      let ny = -dY * safeStrength;
      let nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1.0;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  return out;
}

/**
 * Converts a 2D HTMLCanvasElement grayscale height/bump map into a crisp tangent-space THREE.DataTexture normal map.
 * Safe in headless Node environments (returns null when canvas context is unavailable).
 */
export function canvasHeightToNormalTexture(
  canvas: HTMLCanvasElement,
  strength = 1.8,
  repeatX = 1,
  repeatY = 1
): THREE.DataTexture | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const w = canvas.width;
  const h = canvas.height;
  if (w < 2 || h < 2) return null;
  const img = ctx.getImageData(0, 0, w, h).data;
  const heights = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    heights[i] = img[i * 4] / 255;
  }
  const normalData = heightFieldToNormalMapData(heights, w, h, strength);
  const tex = new THREE.DataTexture(normalData, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export interface StudioCycloramaDomeHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  updateTheme: (backgroundHex: number) => void;
  dispose: () => void;
}

/**
 * Builds a seamless photography studio cyclorama sky dome (`BackSide`, `fog: false`, `depthWrite: false`)
 * with zenith-to-horizon studio light falloff and subtle overhead softbox skylight wash.
 */
export function createStudioCycloramaDome(
  initialBackgroundHex = 0xe6edf6,
  radius = 78
): StudioCycloramaDomeHandle {
  const initialTone = detectStudioThemeTone(initialBackgroundHex);
  const palette = getStudioCycloramaPalette(initialTone, initialBackgroundHex);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uZenithColor: { value: new THREE.Color(palette.zenithHex) },
      uHorizonColor: { value: new THREE.Color(palette.horizonHex) },
      uNadirColor: { value: new THREE.Color(palette.nadirHex) },
      uSoftboxTint: { value: new THREE.Color(palette.softboxTintHex) },
      uSoftboxStrength: { value: palette.softboxStrength },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uNadirColor;
      uniform vec3 uSoftboxTint;
      uniform float uSoftboxStrength;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = dir.y;
        vec3 baseCol = y >= 0.0
          ? mix(uHorizonColor, uZenithColor, pow(clamp(y, 0.0, 1.0), 0.72))
          : mix(uHorizonColor, uNadirColor, pow(clamp(-y, 0.0, 1.0), 0.65));

        // Gentle studio cyclorama overhead softbox pool + horizon luminous band
        float horizonGlow = exp(-pow((y - 0.04) / 0.22, 2.0)) * 0.12;
        float overheadPool = pow(max(dot(dir, normalize(vec3(0.18, 0.94, 0.28))), 0.0), 6.0) * uSoftboxStrength;
        float coolRimPool = pow(max(dot(dir, normalize(vec3(-0.62, 0.55, -0.56))), 0.0), 5.0) * (uSoftboxStrength * 0.55);

        vec3 finalCol = baseCol + uSoftboxTint * (horizonGlow + overheadPool + coolRimPool);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(radius, 32, 20);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'studio-cyclorama-dome';
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  const updateTheme = (backgroundHex: number) => {
    const tone = detectStudioThemeTone(backgroundHex);
    const next = getStudioCycloramaPalette(tone, backgroundHex);
    material.uniforms.uZenithColor.value.setHex(next.zenithHex);
    material.uniforms.uHorizonColor.value.setHex(next.horizonHex);
    material.uniforms.uNadirColor.value.setHex(next.nadirHex);
    material.uniforms.uSoftboxTint.value.setHex(next.softboxTintHex);
    material.uniforms.uSoftboxStrength.value = next.softboxStrength;
  };

  const dispose = () => {
    geo.dispose();
    material.dispose();
  };

  return { mesh, material, updateTheme, dispose };
}

/**
 * Generates a high-contrast 512x256 procedural architectural studio softbox equirectangular IBL map
 * for Software WebGL (SwiftShader / 3T Chromebooks) so brushed aluminum, brass, ceramic, and borosilicate
 * glass gleam with realistic multi-panel studio highlights without needing expensive PMREM shader passes.
 */
export function createHighContrastStudioEnvTexture(width = 512, height = 256): THREE.DataTexture {
  const w = Math.max(64, Math.floor(width));
  const h = Math.max(32, Math.floor(height));
  const data = new Uint8Array(w * h * 4);

  for (let y = 0; y < h; y += 1) {
    const v = y / (h - 1); // 0 = nadir/floor, 1 = zenith/ceiling
    for (let x = 0; x < w; x += 1) {
      const u = x / (w - 1);
      const idx = (y * w + x) * 4;

      // Crisp studio room gradient with strong upper/lower contrast for metal reflections
      const horizonBand = Math.exp(-Math.pow((v - 0.5) / 0.065, 2));
      const upperSky = Math.max(0, (v - 0.48) / 0.52);
      const floorDark = Math.max(0, (0.48 - v) / 0.48);

      let r = 40 + upperSky * 106 + horizonBand * 54 - floorDark * 6;
      let g = 48 + upperSky * 114 + horizonBand * 56 - floorDark * 5;
      let b = 62 + upperSky * 124 + horizonBand * 62 - floorDark * 4;

      // Three razor-clean overhead linear studio LED softbox panels
      const stripLat = Math.exp(-Math.pow((v - 0.84) / 0.036, 2));
      const stripMask =
        (u > 0.08 && u < 0.31 ? 1.05 : 0) +
        (u > 0.39 && u < 0.61 ? 1.25 : 0) +
        (u > 0.69 && u < 0.92 ? 1.05 : 0);
      const overhead = stripLat * stripMask * 165;

      // Primary warm key softbox (upper right studio bank)
      const keyBox =
        Math.exp(-Math.pow((u - 0.21) / 0.075, 2)) *
        Math.exp(-Math.pow((v - 0.66) / 0.085, 2)) *
        155;

      // Secondary cool daylight frosted lab window (opposite flank)
      const windowLat = Math.exp(-Math.pow((v - 0.6) / 0.11, 2));
      const windowPan =
        (u > 0.71 && u < 0.79 ? 1.0 : 0) +
        (u > 0.81 && u < 0.89 ? 1.0 : 0);
      const windowGlow = windowLat * windowPan * 128;

      // Crisp metallic rim accent line along horizon
      const rimLine = Math.exp(-Math.pow((v - 0.52) / 0.018, 2)) * 42;

      // Warm benchtop bounce reflection below horizon for sculpted anodized metal undersides
      const benchBounce = Math.exp(-Math.pow((v - 0.34) / 0.095, 2)) * 38;

      r += overhead + keyBox * 1.12 + windowGlow * 0.78 + rimLine * 0.95 + benchBounce * 1.06;
      g += overhead * 0.99 + keyBox * 1.0 + windowGlow * 0.96 + rimLine + benchBounce;
      b += overhead * 0.97 + keyBox * 0.84 + windowGlow * 1.22 + rimLine * 1.1 + benchBounce * 0.9;

      data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an understated architectural laboratory studio back-wall texture featuring
 * vertical frosted-glass daylight bays, fine satin aluminum mullions, and soft vertical light falloff.
 * Neutral luminance design so MeshStandardMaterial.color tints it seamlessly across Light, Sepia, and Dark themes.
 */
export function createArchitecturalLabWallTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Refined photography-studio wall lighting gradient (soft warm overhead wash, grounded architectural dado)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#dce2ea');
  bg.addColorStop(0.24, '#f3f5f8');
  bg.addColorStop(0.62, '#e8ecf2');
  bg.addColorStop(1.0, '#c6cedb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft warm key-light wall bounce pool behind central apparatus
  const keyPool = ctx.createRadialGradient(w * 0.52, h * 0.44, 18, w * 0.52, h * 0.44, w * 0.42);
  keyPool.addColorStop(0, 'rgba(255, 251, 245, 0.42)');
  keyPool.addColorStop(0.65, 'rgba(248, 250, 252, 0.12)');
  keyPool.addColorStop(1, 'rgba(226, 232, 240, 0)');
  ctx.fillStyle = keyPool;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural acoustic wall panel vertical seams
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.08)';
  ctx.lineWidth = 1.5;
  for (let x = 64; x < w; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Three recessed frosted laboratory observation glass bays in the upper-middle wall (softened for low visual distraction)
  const bayWidths = 204;
  const bayTop = 62;
  const bayHeight = 224;
  const bayXs = [132, 410, 688];
  bayXs.forEach((bx) => {
    const bayGrad = ctx.createLinearGradient(bx, bayTop, bx, bayTop + bayHeight);
    bayGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    bayGrad.addColorStop(0.55, 'rgba(248, 250, 252, 0.22)');
    bayGrad.addColorStop(1, 'rgba(215, 224, 236, 0.1)');
    ctx.fillStyle = bayGrad;
    ctx.fillRect(bx, bayTop, bayWidths, bayHeight);

    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, bayTop, bayWidths, bayHeight);
    ctx.clip();
    const sheen = ctx.createLinearGradient(bx, bayTop, bx + bayWidths, bayTop + bayHeight);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.46, 'rgba(255, 255, 255, 0.16)');
    sheen.addColorStop(0.54, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(bx, bayTop, bayWidths, bayHeight);
    ctx.restore();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, bayTop, bayWidths, bayHeight);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx, bayTop + bayHeight * 0.66);
    ctx.lineTo(bx + bayWidths, bayTop + bayHeight * 0.66);
    ctx.stroke();
  });

  // Architectural horizontal dado reveal line
  ctx.fillStyle = 'rgba(100, 116, 139, 0.14)';
  ctx.fillRect(0, 326, w, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(0, 329, w, 1.5);

  // Balanced studio vignette anchoring focus on central apparatus
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.46, w * 0.16, w * 0.5, h * 0.5, w * 0.6);
  vig.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
  vig.addColorStop(0.62, 'rgba(15, 23, 42, 0)');
  vig.addColorStop(1, 'rgba(15, 23, 42, 0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface LiquidCausticDiscHandle {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  setColorHex: (hex: number) => void;
  setColorStyle: (cssColor: string) => void;
  setIntensity: (opacity: number) => void;
  dispose: () => void;
}

/**
 * Builds a subtle optical caustic light-refraction disc meant to sit directly underneath
 * borosilicate glassware (beakers, Erlenmeyer flasks, calorimeters) on the workbench or porcelain plate.
 */
export function createLiquidCausticGlowDisc(
  radius = 1.05,
  colorHex = 0x38bdf8,
  opacity = 0.24
): LiquidCausticDiscHandle {
  let tex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size * 0.5;
      const cy = size * 0.5;
      const g = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.48);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 0.42)');
      g.addColorStop(0.45, 'rgba(255, 255, 255, 0.22)');
      g.addColorStop(0.74, 'rgba(255, 255, 255, 0.58)'); // Concentrated refractive ring near glass heel
      g.addColorStop(0.88, 'rgba(255, 255, 255, 0.16)');
      g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);

      // Subtle optical caustic arcs
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx + 6, cy - 4, size * 0.28, -0.7, 1.15);
      ctx.stroke();

      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
    }
  }

  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const material = new THREE.MeshBasicMaterial({
    map: tex,
    color: colorHex,
    transparent: true,
    opacity: Math.max(0, Math.min(0.65, opacity)),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 2;
  mesh.name = 'liquid-caustic-glow';

  return {
    mesh,
    material,
    setColorHex: (hex) => {
      material.color.setHex(hex);
    },
    setColorStyle: (cssColor) => {
      material.color.setStyle(cssColor);
    },
    setIntensity: (nextOpacity) => {
      material.opacity = Math.max(0, Math.min(0.65, nextOpacity));
    },
    dispose: () => {
      geo.dispose();
      tex?.dispose();
      material.dispose();
    },
  };
}

export interface GeologicalStrataTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture | null;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates procedural geological rock/sediment strata PBR textures (albedo + tangent-space normal + roughness)
 * so Earth Science cutaway blocks show layered sandstone, basalt, and metamorphic mineral relief.
 */
export function createGeologicalStrataTextures(
  variant: 'crust' | 'mantle' | 'sediment' = 'crust'
): GeologicalStrataTextureSet | null {
  if (typeof document === 'undefined') return null;
  const w = 256;
  const h = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = w;
  heightCanvas.height = h;
  const hCtx = heightCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');
  if (!aCtx || !hCtx || !rCtx) return null;

  const palettes: Record<'crust' | 'mantle' | 'sediment', [string, string, string]> = {
    crust: ['#475569', '#64748b', '#334155'],
    mantle: ['#9a3412', '#c2410c', '#7c2d12'],
    sediment: ['#92400e', '#b45309', '#78350f'],
  };
  const [c1, c2, c3] = palettes[variant];

  const grad = aCtx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.5, c2);
  grad.addColorStop(1, c3);
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, w, h);

  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = 'rgb(205,205,205)';
  rCtx.fillRect(0, 0, w, h);

  // Undulating horizontal sedimentary/tectonic bedding bands
  for (let band = 0; band < 18; band += 1) {
    const baseY = (band / 18) * h;
    const isLight = band % 2 === 0;
    aCtx.strokeStyle = isLight ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.22)';
    aCtx.lineWidth = 4 + (band % 3) * 3;
    hCtx.strokeStyle = isLight ? 'rgb(168,168,168)' : 'rgb(88,88,88)';
    hCtx.lineWidth = aCtx.lineWidth;

    aCtx.beginPath();
    hCtx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const wave = Math.sin(x * 0.045 + band * 1.1) * 5 + Math.cos(x * 0.09 - band * 0.6) * 2.5;
      const py = baseY + wave;
      if (x === 0) {
        aCtx.moveTo(x, py);
        hCtx.moveTo(x, py);
      } else {
        aCtx.lineTo(x, py);
        hCtx.lineTo(x, py);
      }
    }
    aCtx.stroke();
    hCtx.stroke();
  }

  // Mineral grain speckles & micro-fissures
  for (let i = 0; i < 950; i += 1) {
    const px = ((i * 73.17) % w);
    const py = ((i * 41.93) % h);
    const s = 1 + (i % 3);
    const bright = i % 3 === 0;
    aCtx.fillStyle = bright ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.2)';
    aCtx.fillRect(px, py, s, s);
    hCtx.fillStyle = bright ? 'rgb(176,176,176)' : 'rgb(84,84,84)';
    hCtx.fillRect(px, py, s, s);
    rCtx.fillStyle = bright ? 'rgb(168,168,168)' : 'rgb(232,232,232)';
    rCtx.fillRect(px, py, s, s);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.needsUpdate = true;

  const normalMap = canvasHeightToNormalTexture(heightCanvas, 2.2, 1, 1);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      normalMap?.dispose();
    },
  };
}
