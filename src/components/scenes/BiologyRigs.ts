import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  buildLatheFromProfile,
  createBeakerProfilePoints,
  createContactShadowPlane,
  createGraduatedScaleTexture,
  createInstancedParticlePool,
  createInstrumentPanelTexture,
  type InstancedParticlePool,
  updateInstrumentPanelTexture,
  wavelengthNmToHex,
} from '../../utils/threeStudioKit';
import { createFresnelAtmosphereMaterial } from '../../utils/threeShaders';
import {
  computeCatalaseFormulaVisualState,
  computeDnaPcrVisualState,
  computeEcosystemVisualCounts,
  computeLotkaVolterraVisualState,
  computeOsmosisVisualState,
  computePhotosynthesisVisualState,
} from '../../utils/biologyVisualHelpers';
import {
  calculateMendelDihybrid,
  calculateMicrobiologyAntibiotic,
} from '../../utils/engines/biologyEngine';

export interface BiologyConceptAnchors {
  c1?: { pos: THREE.Vector3; text: string };
  c2?: { pos: THREE.Vector3; text: string };
  c3?: { pos: THREE.Vector3; text: string };
}

export interface BiologyRigSharedContext {
  apparatusGroup: THREE.Group;
  scene: THREE.Scene;
  slideGlassMat: THREE.Material;
  chloroMat: THREE.Material;
  protoMembraneTex: THREE.Texture | null;
  protoBump: THREE.Texture | null;
  createCellularOrganellesGroup: (scale?: number) => THREE.Group;
  isLiteInitial?: boolean;
}

export interface BiologyRigHandle {
  update: (
    t: number,
    params: Record<string, number>,
    isLite: boolean,
    showConceptLabels: boolean,
    particleScale?: number
  ) => BiologyConceptAnchors;
  dispose: () => void;
}

/**
 * Creates a soft view-space Fresnel-feathered volumetric light cone shader
 * so optical lab beams glow smoothly without hard geometric triangle edges.
 */
function createVolumetricBeamMaterial(initialHex = 0xef4444): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(initialHex) },
      uOpacity: { value: 0.24 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;

      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float edgeFeather = pow(facing, 1.85);
        float axialFade = smoothstep(0.0, 0.26, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        float shimmer = 0.92 + 0.08 * sin(vUv.y * 18.0 - uTime * 2.8 + vUv.x * 6.283);
        float alpha = edgeFeather * axialFade * uOpacity * shimmer;
        vec3 col = uColor * (1.1 + 0.35 * edgeFeather);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

// =====================================================================
// RIG 1: INGENHOUSZ PHOTOSYNTHESIS (HYDRILLA + VOLUMETRIC BEAM + O2 TRAP)
// =====================================================================
export function buildPhotosynthesisRig(ctx: BiologyRigSharedContext): BiologyRigHandle {
  const { apparatusGroup, scene, slideGlassMat, chloroMat, createCellularOrganellesGroup } = ctx;
  const disposableItems: { dispose: () => void }[] = [];

  // Grounded AO contact shadows under beaker, lamp stand, and specimen pedestal
  const beakerShadow = createContactShadowPlane(1.92, 1.92, 0.32);
  beakerShadow.position.set(0, 0.008, 0);
  const lampShadow = createContactShadowPlane(0.92, 0.92, 0.28);
  lampShadow.position.set(-3.75, 0.008, 0);
  const specimenShadow = createContactShadowPlane(0.95, 0.95, 0.28);
  specimenShadow.position.set(2.45, 0.008, 0);
  apparatusGroup.add(beakerShadow, lampShadow, specimenShadow);

  // Thick-walled 1000 mL Borosilicate Glass Beaker (LatheGeometry with poured lip)
  const beakerGeo = buildLatheFromProfile(createBeakerProfilePoints(1.5, 3.2, 0.055), 48);
  const beaker = new THREE.Mesh(beakerGeo, slideGlassMat);
  beaker.position.y = 0.01;
  beaker.renderOrder = 3;
  beaker.name = 'Gelas Beker Kaca Borosilikat 1000 mL';
  apparatusGroup.add(beaker);

  // Etched 1000 mL graduation scale along front of beaker
  const beakerScaleTex = createGraduatedScaleTexture(1000, 'mL', 10, {
    width: 256,
    height: 512,
  });
  if (beakerScaleTex) disposableItems.push(beakerScaleTex);
  const beakerScaleMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.512, 1.512, 2.52, 28, 1, true, -0.34, 0.68),
    new THREE.MeshBasicMaterial({
      map: beakerScaleTex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beakerScaleMesh.position.y = 1.52;
  beakerScaleMesh.renderOrder = 4;
  apparatusGroup.add(beakerScaleMesh);

  const glassRimMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    metalness: 0.22,
    transparent: true,
    opacity: 0.62,
  });

  // Translucent NaHCO3 aqueous column + crisp meniscus ring + underwater caustic light pool
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.22,
    roughness: 0.14,
    metalness: 0.05,
    depthWrite: false,
  });
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(1.43, 1.43, 2.66, 36),
    waterMat
  );
  water.position.y = 1.4;
  water.renderOrder = 1;
  water.name = 'Larutan Air & NaHCO₃';
  apparatusGroup.add(water);

  const meniscusRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.425, 0.02, 10, 48),
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.65,
      roughness: 0.1,
    })
  );
  meniscusRing.rotation.x = Math.PI / 2;
  meniscusRing.position.y = 2.73;
  meniscusRing.renderOrder = 2;
  apparatusGroup.add(meniscusRing);

  const causticMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const causticDisc = new THREE.Mesh(new THREE.CircleGeometry(1.32, 32), causticMat);
  causticDisc.rotation.x = -Math.PI / 2;
  causticDisc.position.y = 0.072;
  causticDisc.renderOrder = 1;
  apparatusGroup.add(causticDisc);

  const funnel = new THREE.Mesh(
    new THREE.ConeGeometry(1.06, 1.18, 32, 1, true),
    glassRimMat
  );
  funnel.position.y = 0.74;
  funnel.rotation.x = Math.PI;
  funnel.renderOrder = 2;
  funnel.name = 'Corong Kaca & Tabung O₂';
  funnel.userData = {
    draggableParam: 'wavelengthNm',
    min: 400,
    max: 700,
    step: 10,
    label: 'Panjang Gelombang λ (nm)',
  };
  const funnelRim = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.026, 10, 36), glassRimMat);
  funnelRim.rotation.x = Math.PI / 2;
  funnelRim.position.y = 0.16;
  apparatusGroup.add(funnel, funnelRim);

  // Brass support blocks under funnel rim so water & NaHCO3 circulate freely
  const brassSpacerMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.84,
    roughness: 0.24,
  });
  [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].forEach((ang) => {
    const spacer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), brassSpacerMat);
    spacer.position.set(Math.cos(ang) * 1.02, 0.11, Math.sin(ang) * 1.02);
    spacer.rotation.y = -ang;
    apparatusGroup.add(spacer);
  });

  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 1.9, 24, 1, true),
    glassRimMat
  );
  tube.position.y = 2.05;
  tube.renderOrder = 2;
  tube.name = 'Tabung Reaksi Penampung Gas O₂';
  const tubeTopDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    glassRimMat
  );
  tubeTopDome.position.y = 3.0;
  tubeTopDome.renderOrder = 2;
  apparatusGroup.add(tube, tubeTopDome);

  // Calibrated mL scale strip along the inverted tube
  const tubeScaleTex = createGraduatedScaleTexture(10, 'mL', 10, {
    invertTopToBottom: true,
    width: 128,
    height: 512,
  });
  if (tubeScaleTex) disposableItems.push(tubeScaleTex);
  const tubeScaleMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.252, 0.252, 1.7, 18, 1, true, -0.5, 1.0),
    new THREE.MeshBasicMaterial({
      map: tubeScaleTex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  tubeScaleMesh.position.y = 2.05;
  tubeScaleMesh.renderOrder = 3;
  apparatusGroup.add(tubeScaleMesh);

  // Expanding O2 Gas Pocket trapped at top of inverted test tube
  const gasPocketMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.85,
    roughness: 0.12,
  });
  const gasPocket = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 1.0, 18), gasPocketMat);
  gasPocket.position.y = 2.8;
  gasPocket.renderOrder = 2;
  gasPocket.name = 'Ruang Akumulasi Gas O₂ Murni';
  apparatusGroup.add(gasPocket);

  // Organic Articulated Hydrilla verticillata Stems & Whorled Lanceolate Leaves
  const plantGroup = new THREE.Group();
  plantGroup.position.set(0, 0.16, 0);
  plantGroup.name = '🌱 Tanaman Hydrilla verticillata';
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.48, metalness: 0.04 });
  // Flattened botanical lance-shaped leaf pivoted cleanly at its stem node
  const leafGeo = new THREE.SphereGeometry(1, 8, 6);
  leafGeo.scale(0.044, 0.19, 0.014);
  leafGeo.translate(0, 0.16, 0);
  disposableItems.push(leafGeo);

  const leafTipMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.36,
    metalness: 0.04,
    emissive: 0x15803d,
    emissiveIntensity: 0.28,
  });

  [
    { x: 0, z: 0, h: 1.12, tiltZ: 0.03, tiltX: -0.02 },
    { x: -0.2, z: 0.15, h: 0.88, tiltZ: 0.15, tiltX: 0.08 },
    { x: 0.18, z: -0.13, h: 0.94, tiltZ: -0.14, tiltX: -0.06 },
    { x: 0.06, z: 0.2, h: 0.78, tiltZ: -0.05, tiltX: 0.14 },
  ].forEach((branch, bIdx) => {
    const branchGroup = new THREE.Group();
    branchGroup.position.set(branch.x, 0, branch.z);
    branchGroup.rotation.set(branch.tiltX, bIdx * 0.7, branch.tiltZ);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, branch.h, 8), stemMat);
    stem.position.y = branch.h * 0.5;
    branchGroup.add(stem);

    const whorls = 6;
    for (let i = 0; i < whorls; i++) {
      const y = 0.14 + i * ((branch.h - 0.16) / whorls);
      const leafScale = 1.0 - (i / whorls) * 0.28;
      const leavesPerWhorl = 5;
      for (let j = 0; j < leavesPerWhorl; j++) {
        const angle = (j * Math.PI * 2) / leavesPerWhorl + i * 0.48;
        const leafPivot = new THREE.Group();
        leafPivot.position.set(0, y, 0);
        leafPivot.rotation.y = angle;
        const leaf = new THREE.Mesh(leafGeo, (i + j) % 3 === 0 ? leafTipMat : chloroMat);
        leaf.rotation.z = -1.08 + (i / whorls) * 0.24;
        leaf.scale.setScalar(leafScale);
        leaf.name = '🌿 Daun Hydrilla & Kloroplas Fotosistem II';
        leafPivot.add(leaf);
        branchGroup.add(leafPivot);
      }
    }
    plantGroup.add(branchGroup);
  });
  apparatusGroup.add(plantGroup);

  // Grounded circular specimen dish for zoomed cellular chloroplast & organelle inspection
  const specimenStandGroup = new THREE.Group();
  specimenStandGroup.position.set(2.45, 0, 0.35);
  specimenStandGroup.scale.setScalar(0.86);
  const pedestalBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.78, 0.12, 32),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.34 })
  );
  pedestalBase.position.y = 0.06;
  pedestalBase.castShadow = true;
  pedestalBase.receiveShadow = true;
  const pedestalStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.15, 0.32, 18),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.24 })
  );
  pedestalStem.position.y = 0.26;
  pedestalStem.castShadow = true;
  const specimenDishRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.66, 0.032, 12, 36),
    brassSpacerMat
  );
  specimenDishRim.rotation.x = Math.PI / 2;
  specimenDishRim.position.y = 0.46;
  const specimenGlassDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.64, 0.07, 32),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.52,
      roughness: 0.15,
      metalness: 0.15,
    })
  );
  specimenGlassDisc.position.y = 0.46;
  const organellesGroup = createCellularOrganellesGroup(0.4);
  organellesGroup.position.set(0, 0.56, 0);
  specimenStandGroup.add(pedestalBase, pedestalStem, specimenDishRim, specimenGlassDisc, organellesGroup);
  specimenStandGroup.name = 'Pembesaran Sel & Kloroplas Hydrilla';
  apparatusGroup.add(specimenStandGroup);

  // Grounded Laboratory Stand + Digital PAR/Spectrum Console + Articulated Arm for Variable Spectrum Lamp
  const standDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.34 });
  const standSteelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
  const lampStandBase = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.64, 0.14, 24), standDarkMat);
  lampStandBase.position.set(-3.75, 0.07, 0);
  lampStandBase.castShadow = true;
  lampStandBase.receiveShadow = true;
  const lampStandRod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 16), standSteelMat);
  lampStandRod.position.set(-3.75, 1.4, 0);
  lampStandRod.castShadow = true;
  const lampBosshead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), standDarkMat);
  lampBosshead.position.set(-3.75, 2.68, 0);
  const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 12), standSteelMat);
  lampArm.rotation.z = Math.PI / 2 - 0.28;
  lampArm.position.set(-3.48, 2.6, 0);
  apparatusGroup.add(lampStandBase, lampStandRod, lampBosshead, lampArm);

  // Digital PAR / Lux Meter Console mounted on the lamp stand
  const parConsoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.42), standDarkMat);
  parConsoleBox.position.set(-3.45, 0.46, 0.42);
  parConsoleBox.castShadow = true;
  const parScreenTex = createInstrumentPanelTexture({
    title: 'PAR QUANTUM SENSOR',
    primaryText: '1200 Lux',
    secondaryText: 'λ = 660 nm · O₂ 65%',
    accentHex: '#38bdf8',
  });
  if (parScreenTex) disposableItems.push(parScreenTex);
  const parScreenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.42),
    new THREE.MeshBasicMaterial({ map: parScreenTex })
  );
  parScreenMesh.position.set(-3.45, 0.46, 0.64);
  apparatusGroup.add(parConsoleBox, parScreenMesh);

  // Variable Spectrum Lamp Housing + Filter Ring + Glowing Bulb + Soft Volumetric Photon Cone
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-3.2, 2.5, 0);
  lampGroup.rotation.z = -Math.PI / 3;
  const lamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.45, 0.55, 24),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.28 })
  );
  lamp.castShadow = true;
  lamp.name = 'Lampu Spektrum Variabel';
  lamp.userData = {
    draggableParam: 'lightIntensityLux',
    min: 100,
    max: 3000,
    step: 50,
    label: 'Intensitas Cahaya (Lux)',
  };
  const filterMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  const filterLens = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.08, 24), filterMat);
  filterLens.position.y = -0.28;
  lampGroup.add(lamp, filterLens);
  apparatusGroup.add(lampGroup);

  // Soft Volumetric Fresnel-Feathered Light Beam Cone aimed toward Hydrilla (replaces rigid PowerPoint arrow)
  const beamMat = createVolumetricBeamMaterial(0xef4444);
  disposableItems.push(beamMat);
  const beamCone = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 1.38, 3.65, 32, 1, true), beamMat);
  beamCone.position.set(-1.62, 1.66, 0);
  beamCone.rotation.z = Math.PI / 2 - 0.52;
  beamCone.renderOrder = 4;
  apparatusGroup.add(beamCone);

  const innerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposableItems.push(innerBeamMat);
  const innerBeamCone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.72, 3.45, 24, 1, true), innerBeamMat);
  innerBeamCone.position.set(-1.68, 1.7, 0);
  innerBeamCone.rotation.z = Math.PI / 2 - 0.52;
  innerBeamCone.renderOrder = 4;
  apparatusGroup.add(innerBeamCone);

  const lightSpot = new THREE.SpotLight(0xef4444, 4.0, 10, Math.PI / 4, 0.5);
  lightSpot.position.set(-3.2, 2.5, 0);
  lightSpot.target = plantGroup;
  scene.add(lightSpot);

  const BUBBLE_COUNT = 44;
  const particleGeo = new THREE.SphereGeometry(0.048, 12, 12);
  const particleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0f9ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.86,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.45,
  });
  disposableItems.push(particleGeo, particleMat);
  const instancedPool: InstancedParticlePool = createInstancedParticlePool(
    BUBBLE_COUNT,
    particleGeo,
    particleMat,
    apparatusGroup
  );
  const particleSeeds = new Float32Array(BUBBLE_COUNT);
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    particleSeeds[i] = ((i * 19) % 100) / 10;
  }

  const worldPosA = new THREE.Vector3();
  const worldPosB = new THREE.Vector3();
  const anchors: BiologyConceptAnchors = {
    c1: { pos: worldPosB, text: '' },
    c3: { pos: worldPosA, text: '' },
  };
  const emptyAnchors: BiologyConceptAnchors = {};
  let lastParKey = '';

  return {
    update: (t, curParams, isLite, showConceptLabels, particleScale = isLite ? 0.5 : 1) => {
      const wavelength = curParams.wavelengthNm || 660;
      const lux = curParams.lightIntensityLux ?? 1200;
      const bicarb = curParams.bicarbonateConc ?? 2.5;
      const waterTempC = curParams.waterTempC ?? 28;
      const hex = wavelengthNmToHex(wavelength);

      filterMat.color.setHex(hex);
      filterMat.emissive.setHex(hex);
      beamMat.uniforms.uColor.value.setHex(hex);
      beamMat.uniforms.uOpacity.value = Math.min(0.56, 0.14 + (lux / 3000) * 0.42);
      beamMat.uniforms.uTime.value = t;
      innerBeamMat.color.setHex(hex);
      innerBeamMat.opacity = Math.min(0.28, 0.06 + (lux / 3000) * 0.22);
      causticMat.color.setHex(hex);
      causticMat.opacity = Math.min(0.24, 0.04 + (lux / 3000) * 0.18) * (0.9 + 0.1 * Math.sin(t * 2.6));
      lightSpot.color.setHex(hex);
      lightSpot.intensity = lux / 300;
      plantGroup.rotation.y = Math.sin(t * 0.7) * 0.045;

      // Subtle thermal tint on water bath (cold icy blue -> optimal cyan -> overheated warm teal)
      waterMat.color.setHex(waterTempC >= 38 ? 0x2dd4bf : waterTempC <= 18 ? 0x38bdf8 : 0x0ea5e9);

      // Exact Ingenhousz formula state (light saturation * chlorophyll action spectrum * CO2 * thermal enzyme curve)
      const photoState = computePhotosynthesisVisualState(lux, wavelength, bicarb, waterTempC);
      const pocketHeight = photoState.gasPocketLevel * 0.9;
      gasPocket.scale.y = pocketHeight;
      gasPocket.position.y = 2.95 - pocketHeight * 0.5;

      const parKey = `${Math.round(lux)}_${Math.round(wavelength)}_${Math.round(waterTempC)}_${photoState.bubbleRatePerMin.toFixed(1)}`;
      if (parKey !== lastParKey) {
        lastParKey = parKey;
        updateInstrumentPanelTexture(parScreenTex, {
          title: 'PAR QUANTUM SENSOR',
          primaryText: `${photoState.bubbleRatePerMin.toFixed(1)} gel/m`,
          secondaryText: `${Math.round(lux)}Lx · ${Math.round(wavelength)}nm · ${Math.round(waterTempC)}°C`,
          accentHex: photoState.tempFactor < 0.45 ? '#fb923c' : '#38bdf8',
        });
      }

      const effectiveScale = isLite ? Math.min(0.5, particleScale) : particleScale;
      if (photoState.bubbleRatePerMin < 0.5) {
        instancedPool.commit(0);
      } else {
        const rateNorm = Math.min(1, photoState.bubbleRatePerMin / 95);
        const bubbleSpeed = 0.25 + rateNorm * 1.95;
        const activeCount = Math.max(
          4,
          Math.round(BUBBLE_COUNT * effectiveScale * (0.2 + 0.8 * rateNorm))
        );
        for (let idx = 0; idx < activeCount; idx++) {
          const seed = particleSeeds[idx] ?? idx;
          const span = 2.4;
          const phase = (seed * 0.41 + t * bubbleSpeed) % span;
          const py = 0.4 + (phase < 0 ? phase + span : phase);
          const px = Math.sin(t * 3 + seed) * 0.12;
          const pz = Math.cos(seed * 1.7) * 0.1;
          instancedPool.setTransform(idx, px, py, pz, 0.72 + (py / 2.8) * 0.45);
        }
        instancedPool.commit(activeCount);
      }

      if (!showConceptLabels) return emptyAnchors;

      worldPosA.set(-3.2, 3.05, 0).applyMatrix4(apparatusGroup.matrixWorld);
      worldPosB.set(0, 3.35, 0).applyMatrix4(apparatusGroup.matrixWorld);
      anchors.c1!.text = `O₂: ${photoState.o2VolumeProducedMl.toFixed(2)} mL/m (${photoState.bubbleRatePerMin.toFixed(0)} gel/m)`;
      anchors.c3!.text = `λ = ${Math.round(wavelength)} nm · Ef. Klorofil ${photoState.chlorophyllEfficiencyPct.toFixed(0)}%`;
      return anchors;
    },
    dispose: () => {
      scene.remove(lightSpot);
      disposableItems.forEach((d) => d.dispose());
    },
  };
}

// =====================================================================
// RIG 2: CATALASE ENZYME KINETICS (PH COLORIMETRY + THERMAL PROBE + FROTH)
// =====================================================================
export function buildCatalaseRig(ctx: BiologyRigSharedContext): BiologyRigHandle {
  const { apparatusGroup, slideGlassMat, createCellularOrganellesGroup } = ctx;
  const disposableItems: { dispose: () => void }[] = [];

  const woodRackMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.65,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.84,
    roughness: 0.25,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.34,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.86,
    roughness: 0.24,
  });

  // Complete 2-Tier Laboratory Wooden & Brass Test-Tube Rack
  const rackBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.16, 1.3),
    woodRackMat
  );
  rackBase.position.y = 0.08;
  rackBase.castShadow = true;
  rackBase.receiveShadow = true;
  rackBase.name = 'Rak Tabung Reaksi Kayu 2-Tingkat';
  apparatusGroup.add(rackBase);

  [-1.62, 1.62].forEach((px) => {
    const rackPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.56, 1.05),
      woodRackMat
    );
    rackPillar.position.set(px, 0.88, 0);
    rackPillar.castShadow = true;
    apparatusGroup.add(rackPillar);
  });

  const rackUpperDeck = new THREE.Mesh(
    new THREE.BoxGeometry(3.52, 0.14, 1.15),
    woodRackMat
  );
  rackUpperDeck.position.y = 1.65;
  rackUpperDeck.castShadow = true;
  apparatusGroup.add(rackUpperDeck);

  // Brass guide collar grommets for 3 test-tube slots (x = -1.1, 0, +1.1)
  [-1.1, 0, 1.1].forEach((slotX, idx) => {
    const holeRadius = idx === 1 ? 0.56 : 0.36;
    const grommet = new THREE.Mesh(
      new THREE.TorusGeometry(holeRadius, 0.032, 12, 28),
      brassMat
    );
    grommet.rotation.x = Math.PI / 2;
    grommet.position.set(slotX, 1.73, 0);
    apparatusGroup.add(grommet);
  });

  // Main Central Catalase Reaction Test Tube (x = 0) with hemispherical bottom, top rolled lip & scale
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 3.0, 28, 1, true),
    slideGlassMat
  );
  tube.position.y = 1.85;
  tube.castShadow = true;
  tube.name = '🧪 Tabung Reaksi Utama Katalase';
  tube.userData = {
    draggableParam: 'substrateConcMm',
    min: 1,
    max: 50,
    step: 1,
    label: 'Konsentrasi Substrat [S] (mM)',
  };
  const tubeBottomDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    slideGlassMat
  );
  tubeBottomDome.position.y = 0.35;
  const tubeTopRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.035, 12, 32),
    slideGlassMat
  );
  tubeTopRim.rotation.x = Math.PI / 2;
  tubeTopRim.position.y = 3.35;
  apparatusGroup.add(tube, tubeBottomDome, tubeTopRim);

  const catalaseScaleTex = createGraduatedScaleTexture(25, 'mL', 10);
  if (catalaseScaleTex) {
    disposableItems.push(catalaseScaleTex);
    const catalaseScaleSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.562, 0.562, 2.7, 24, 1, true, -0.55, 1.1),
      new THREE.MeshBasicMaterial({
        map: catalaseScaleTex,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    catalaseScaleSleeve.position.y = 1.85;
    apparatusGroup.add(catalaseScaleSleeve);
  }

  // Two flanking control test tubes (x = -1.1 Acid Control, x = +1.1 Neutral Blank Control)
  [
    { x: -1.1, colorHex: 0xf43f5e, label: 'Tabung Kontrol A (pH Asam)' },
    { x: 1.1, colorHex: 0x38bdf8, label: 'Tabung Kontrol B (Blanko H₂O₂)' },
  ].forEach((ctrl) => {
    const ctrlTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 2.45, 22, 1, true),
      slideGlassMat
    );
    ctrlTube.position.set(ctrl.x, 1.55, 0);
    ctrlTube.name = ctrl.label;
    const ctrlDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      slideGlassMat
    );
    ctrlDome.position.set(ctrl.x, 0.325, 0);
    const ctrlRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.025, 10, 24),
      slideGlassMat
    );
    ctrlRim.rotation.x = Math.PI / 2;
    ctrlRim.position.set(ctrl.x, 2.775, 0);
    const ctrlLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.305, 0.305, 0.72, 20),
      new THREE.MeshStandardMaterial({
        color: ctrl.colorHex,
        transparent: true,
        opacity: 0.72,
        roughness: 0.2,
      })
    );
    ctrlLiquid.position.set(ctrl.x, 0.72, 0);
    apparatusGroup.add(ctrlTube, ctrlDome, ctrlRim, ctrlLiquid);
  });

  const liquidMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.78,
    roughness: 0.2,
  });
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.65, 24), liquidMat);
  liquid.position.y = 0.55;
  liquid.name = 'Campuran Enzim & H₂O₂';
  liquid.userData = {
    draggableParam: 'solutionPH',
    min: 2,
    max: 12,
    step: 0.5,
    label: 'pH Larutan',
  };
  apparatusGroup.add(liquid);

  // Cloudy coagulated protein flocculation haze visible when catalase thermally/pH denatures
  const denatFlocMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.92,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  disposableItems.push(denatFlocMat);
  const denatFlocMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.47, 0.62, 20), denatFlocMat);
  denatFlocMesh.position.y = 0.55;
  denatFlocMesh.visible = false;
  denatFlocMesh.name = 'Koagulasi Protein Enzim Terdenaturasi';
  apparatusGroup.add(denatFlocMesh);

  const foamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 1.2, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      roughness: 0.85,
      transparent: true,
      opacity: 0.86,
    })
  );
  foamMesh.position.y = 1.38;
  foamMesh.name = '🎯 Kolom Busa O₂ Berbusa';
  apparatusGroup.add(foamMesh);

  // Grounded Digital Incubation Thermometer Console + Stand + Immersion Probe
  const thermConsoleBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.68, 0.56),
    darkMetalMat
  );
  thermConsoleBox.position.set(-2.55, 0.34, 0.15);
  thermConsoleBox.castShadow = true;
  const thermScreenTex = createInstrumentPanelTexture({
    title: 'ENZYME ASSAY MONITOR',
    primaryText: '37.0 °C',
    secondaryText: 'pH 7.0 · [S] = 10 mM',
    accentHex: '#34d399',
  });
  if (thermScreenTex) disposableItems.push(thermScreenTex);
  const thermScreenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 0.48),
    new THREE.MeshBasicMaterial({ map: thermScreenTex })
  );
  thermScreenMesh.position.set(-2.55, 0.36, 0.44);

  const thermSupportPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 2.35, 14),
    brushedSteelMat
  );
  thermSupportPost.position.set(-2.25, 1.55, 0.15);
  const thermSupportArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 2.1, 12),
    brushedSteelMat
  );
  thermSupportArm.rotation.z = Math.PI / 2;
  thermSupportArm.position.set(-1.22, 2.68, 0.15);
  apparatusGroup.add(thermConsoleBox, thermScreenMesh, thermSupportPost, thermSupportArm);

  // Digital Immersion Thermal Probe dipping into the central reaction tube (draggable temperatureC)
  const thermStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 2.35, 14),
    brushedSteelMat
  );
  thermStem.position.set(-0.22, 1.82, 0.15);
  thermStem.name = '🌡️ Probe Termometer Inkubasi';
  thermStem.userData = {
    draggableParam: 'temperatureC',
    min: 5,
    max: 75,
    step: 5,
    label: 'Suhu Inkubasi (°C)',
  };
  const thermIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.8,
  });
  const thermBulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 16), thermIndicatorMat);
  thermBulb.position.set(-0.22, 2.98, 0.15);
  apparatusGroup.add(thermStem, thermBulb);

  // Grounded specimen pedestal for cellular peroxisome & organelle zoom view (never floating!)
  const catPedestalGroup = new THREE.Group();
  catPedestalGroup.position.set(2.55, 0, 0);
  const catPedBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.76, 0.14, 32),
    darkMetalMat
  );
  catPedBase.position.y = 0.07;
  catPedBase.castShadow = true;
  catPedBase.receiveShadow = true;
  const catPedStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.14, 0.62, 18),
    brushedSteelMat
  );
  catPedStem.position.y = 0.45;
  catPedStem.castShadow = true;
  const catDishRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.66, 0.032, 12, 36),
    brassMat
  );
  catDishRim.rotation.x = Math.PI / 2;
  catDishRim.position.y = 0.78;
  const catGlassDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.64, 0.08, 32),
    slideGlassMat
  );
  catGlassDisc.position.y = 0.78;
  const organellesGroup = createCellularOrganellesGroup(0.46);
  organellesGroup.position.set(0, 0.92, 0);
  catPedestalGroup.add(catPedBase, catPedStem, catDishRim, catGlassDisc, organellesGroup);
  apparatusGroup.add(catPedestalGroup);

  const FOAM_BUBBLES = 64;
  const particleGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const particleMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.2,
    roughness: 0.35,
  });
  disposableItems.push(particleGeo, particleMat);
  const instancedPool = createInstancedParticlePool(
    FOAM_BUBBLES,
    particleGeo,
    particleMat,
    apparatusGroup
  );
  const particleSeeds = new Float32Array(FOAM_BUBBLES);
  for (let i = 0; i < FOAM_BUBBLES; i++) {
    particleSeeds[i] = ((i * 23) % 100) / 10;
  }

  const worldPosA = new THREE.Vector3();
  const worldPosB = new THREE.Vector3();
  const anchors: BiologyConceptAnchors = {
    c1: { pos: worldPosA, text: '' },
    c3: { pos: worldPosB, text: '' },
  };
  const emptyAnchors: BiologyConceptAnchors = {};
  let lastThermKey = '';

  return {
    update: (t, curParams, isLite, showConceptLabels, particleScale = isLite ? 0.5 : 1) => {
      const ph = curParams.solutionPH ?? curParams.solutionPh ?? 7.0;
      const tempC = curParams.temperatureC ?? curParams.tempCelsius ?? 37;
      const sub = curParams.substrateConcMm ?? 10;
      const enzymeVol = curParams.enzymeVolumeMl ?? 1.0;

      // Exact Michaelis-Menten + Arrhenius + Bell pH + Thermal Denaturation state
      const catState = computeCatalaseFormulaVisualState({
        substrateConcMm: sub,
        solutionPH: ph,
        temperatureC: tempC,
        enzymeVolumeMl: enzymeVol,
      });

      liquidMat.color.setHex(catState.liquidPhHex);
      const thermHex = catState.isDenatured ? 0xef4444 : tempC < 22 ? 0x38bdf8 : 0x10b981;
      thermIndicatorMat.color.setHex(thermHex);
      thermIndicatorMat.emissive.setHex(thermHex);

      // Visible protein coagulation/cloudiness when enzyme denatures (>15%)
      denatFlocMesh.visible = catState.denaturationDegreePct > 15;
      denatFlocMat.opacity = Math.min(0.62, Math.max(0, (catState.denaturationDegreePct - 15) / 85) * 0.62);

      const thermKey = `${tempC.toFixed(1)}_${ph.toFixed(1)}_${sub.toFixed(1)}_${enzymeVol.toFixed(1)}`;
      if (thermKey !== lastThermKey) {
        lastThermKey = thermKey;
        updateInstrumentPanelTexture(thermScreenTex, {
          title: 'ENZYME ASSAY MONITOR',
          primaryText: `${catState.reactionRateV.toFixed(1)} μM/s`,
          secondaryText: `${tempC.toFixed(0)}°C · pH ${ph.toFixed(1)} · Denat ${Math.round(catState.denaturationDegreePct)}%`,
          accentHex: catState.isDenatured ? '#f87171' : '#34d399',
        });
      }

      // Exact foam column height scaled from Michaelis-Menten v (0..15 cm)
      const foamTarget = catState.foamScaleY;
      foamMesh.visible = catState.foamHeightCm > 0.08;
      foamMesh.scale.y = foamTarget;
      foamMesh.position.y = 0.82 + (1.2 * foamTarget) / 2;

      const effectiveScale = isLite ? Math.min(0.5, particleScale) : particleScale;
      if (catState.bubbleRiseSpeed <= 0.01) {
        instancedPool.commit(0);
      } else {
        const activeCount = Math.max(
          6,
          Math.round(FOAM_BUBBLES * effectiveScale * Math.min(1, 0.25 + catState.relativeActivityPct / 100))
        );
        for (let idx = 0; idx < activeCount; idx++) {
          const seed = particleSeeds[idx] ?? idx * 0.7;
          const span = Math.max(0.45, 1.2 * foamTarget + 0.25);
          const phase = (seed + t * catState.bubbleRiseSpeed) % span;
          const py = 0.85 + (phase < 0 ? phase + span : phase);
          const rad = 0.15 + ((idx % 5) / 5) * 0.3;
          const px = Math.cos(seed * 4.3 + t * 0.9) * rad;
          const pz = Math.sin(seed * 3.1 + t * 0.8) * rad;
          instancedPool.setTransform(idx, px, py, pz, 0.65 + (idx % 3) * 0.25);
        }
        instancedPool.commit(activeCount);
      }

      if (!showConceptLabels) return emptyAnchors;
      foamMesh.getWorldPosition(worldPosA);
      worldPosA.y += 0.85;
      worldPosB.set(-0.22, 2.98, 0.15).applyMatrix4(apparatusGroup.matrixWorld);
      worldPosB.y += 0.35;
      anchors.c1!.text = `Busa O₂: ${catState.foamHeightCm.toFixed(1)} cm (v = ${catState.reactionRateV.toFixed(1)} μM/s)`;
      anchors.c3!.text = catState.isDenatured
        ? `Denaturasi ${Math.round(catState.denaturationDegreePct)}% (T=${tempC.toFixed(0)}°C, pH ${ph.toFixed(1)})`
        : `Aktivitas ${catState.relativeActivityPct.toFixed(0)}% · T=${tempC.toFixed(0)}°C`;
      return anchors;
    },
    dispose: () => {
      disposableItems.forEach((d) => d.dispose());
    },
  };
}

function mergeNormalizedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    // Keep only position + normal so mergeGeometries never fails on UV mismatches
    Object.keys(g.attributes).forEach((attr) => {
      if (attr !== 'position' && attr !== 'normal') {
        g.deleteAttribute(attr);
      }
    });
    raw.dispose();
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged ?? new THREE.SphereGeometry(0.1, 10, 10);
}

function createSculptedRabbitGeometry(): THREE.BufferGeometry {
  const body = new THREE.SphereGeometry(0.088, 12, 10);
  body.scale(1.32, 0.92, 0.86);
  body.translate(0, 0.085, 0);

  const head = new THREE.SphereGeometry(0.056, 10, 10);
  head.scale(1.08, 0.96, 0.92);
  head.translate(0.105, 0.148, 0);

  const earL = new THREE.CapsuleGeometry(0.016, 0.075, 4, 6);
  earL.rotateZ(-0.22);
  earL.translate(0.088, 0.235, 0.028);

  const earR = new THREE.CapsuleGeometry(0.016, 0.075, 4, 6);
  earR.rotateZ(-0.22);
  earR.translate(0.088, 0.235, -0.028);

  const tail = new THREE.SphereGeometry(0.036, 8, 8);
  tail.translate(-0.125, 0.105, 0);

  const hindL = new THREE.SphereGeometry(0.042, 8, 8);
  hindL.scale(1.15, 0.72, 0.72);
  hindL.translate(-0.055, 0.036, 0.046);

  const hindR = new THREE.SphereGeometry(0.042, 8, 8);
  hindR.scale(1.15, 0.72, 0.72);
  hindR.translate(-0.055, 0.036, -0.046);

  const frontPaws = new THREE.CylinderGeometry(0.018, 0.02, 0.065, 6);
  frontPaws.translate(0.072, 0.034, 0);

  return mergeNormalizedParts([body, head, earL, earR, tail, hindL, hindR, frontPaws]);
}

function createSculptedFoxGeometry(): THREE.BufferGeometry {
  const torso = new THREE.CapsuleGeometry(0.068, 0.18, 6, 10);
  torso.rotateZ(Math.PI / 2);
  torso.translate(0, 0.14, 0);

  const head = new THREE.SphereGeometry(0.062, 10, 10);
  head.translate(0.165, 0.185, 0);

  const snout = new THREE.ConeGeometry(0.036, 0.095, 8);
  snout.rotateZ(-Math.PI / 2);
  snout.translate(0.24, 0.175, 0);

  const earL = new THREE.ConeGeometry(0.024, 0.068, 6);
  earL.translate(0.155, 0.255, 0.036);

  const earR = new THREE.ConeGeometry(0.024, 0.068, 6);
  earR.translate(0.155, 0.255, -0.036);

  const tail = new THREE.ConeGeometry(0.046, 0.24, 8);
  tail.rotateZ(Math.PI * 0.68);
  tail.translate(-0.205, 0.185, 0);

  const legs: THREE.BufferGeometry[] = [];
  const legOffsets: Array<[number, number]> = [
    [0.095, 0.044],
    [0.095, -0.044],
    [-0.088, 0.044],
    [-0.088, -0.044],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.CylinderGeometry(0.018, 0.014, 0.125, 6);
    leg.translate(lx, 0.062, lz);
    legs.push(leg);
  });

  return mergeNormalizedParts([torso, head, snout, earL, earR, tail, ...legs]);
}

// =====================================================================
// RIG 3: LOTKA-VOLTERRA ECOSYSTEM TERRARIUM (SCULPTED PREY & PREDATORS)
// =====================================================================
export function buildPredatorPreyRig(ctx: BiologyRigSharedContext): BiologyRigHandle {
  const { apparatusGroup, slideGlassMat } = ctx;
  const disposableItems: { dispose: () => void }[] = [];

  // 1. Stratified Cutaway Bedrock + Soil + Meadow Terrarium Diorama
  const bedrockBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.74, 2.8, 0.16, 44),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88, metalness: 0.12 })
  );
  bedrockBase.position.y = 0.08;
  bedrockBase.receiveShadow = true;
  apparatusGroup.add(bedrockBase);

  const soilBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.67, 2.72, 0.26, 44),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 })
  );
  soilBase.position.y = 0.28;
  soilBase.receiveShadow = true;
  soilBase.name = 'Substrat Tanah Ekosistem';
  apparatusGroup.add(soilBase);

  const meadowMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.78,
    metalness: 0.02,
  });
  const meadowTop = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.64, 0.08, 44), meadowMat);
  meadowTop.position.y = 0.44;
  meadowTop.receiveShadow = true;
  meadowTop.name = 'Padang Rumput Ekosistem';
  apparatusGroup.add(meadowTop);

  // Subtle rolling grassy hills inside terrarium
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.84 });
  [
    [-1.45, -1.15, 0.85, 0.22],
    [1.45, -0.85, 0.95, 0.28],
    [-1.35, 1.05, 0.72, 0.18],
  ].forEach(([hx, hz, hr, hh]) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(hr, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hillMat);
    hill.scale.set(1, hh / hr, 1);
    hill.position.set(hx, 0.46, hz);
    hill.receiveShadow = true;
    apparatusGroup.add(hill);
  });

  // Glass enclosure wall + twin brass reinforcing rims
  const terrariumWall = new THREE.Mesh(
    new THREE.CylinderGeometry(2.68, 2.68, 1.12, 44, 1, true),
    slideGlassMat
  );
  terrariumWall.position.y = 0.88;
  terrariumWall.name = 'Dinding Kaca Terarium Bioma';
  apparatusGroup.add(terrariumWall);

  const terrariumBrassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.82,
    roughness: 0.24,
  });
  const terrariumTopRim = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.04, 12, 52), terrariumBrassMat);
  terrariumTopRim.rotation.x = Math.PI / 2;
  terrariumTopRim.position.y = 1.44;
  const terrariumBotRim = new THREE.Mesh(new THREE.TorusGeometry(2.74, 0.042, 12, 52), terrariumBrassMat);
  terrariumBotRim.rotation.x = Math.PI / 2;
  terrariumBotRim.position.y = 0.16;
  apparatusGroup.add(terrariumTopRim, terrariumBotRim);

  // 2. Oasis Water Pond + Shore Stones + Animated Ripple Ring
  const pond = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.62, 0.06, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.22,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.86,
    })
  );
  pond.position.set(0.15, 0.47, 0.15);
  pond.name = 'Sumber Air Ekosistem';
  apparatusGroup.add(pond);

  const statusRingMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
  });
  const statusRing = new THREE.Mesh(new THREE.RingGeometry(0.71, 0.8, 40), statusRingMat);
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.set(0.15, 0.505, 0.15);
  apparatusGroup.add(statusRing);

  const rippleRingMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const rippleRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.22, 32), rippleRingMat);
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.set(0.15, 0.51, 0.15);
  apparatusGroup.add(rippleRing);

  // Sculpted river pebbles around oasis shore
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + (i % 3) * 0.03, 1), rockMat);
    pebble.scale.set(1.2, 0.6, 0.95);
    pebble.position.set(0.15 + Math.cos(a) * 0.72, 0.49, 0.15 + Math.sin(a) * 0.72);
    apparatusGroup.add(pebble);
  }

  // 3. Interactive Sculpted Pasture Feeding Patch & Rocky Predator Den (replaces crude dodecahedron/cone)
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
  const preyBeaconGroup = new THREE.Group();
  preyBeaconGroup.position.set(-1.38, 0.48, 0.82);
  const preyDragData = {
    draggableParam: 'preyPopulationX',
    min: 5,
    max: 120,
    step: 5,
    label: 'Populasi Mangsa (x)',
    hoverColor: 0x22c55e,
  };
  const cloverMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 })
  );
  cloverMound.scale.set(1.2, 0.65, 1.0);
  cloverMound.castShadow = true;
  cloverMound.name = 'Zona Padang Rumput Mangsa';
  cloverMound.userData = preyDragData;
  const hayPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 8), woodMat);
  hayPost.position.set(0, 0.24, 0);
  hayPost.userData = preyDragData;
  const haySign = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.16, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.25, roughness: 0.5 })
  );
  haySign.position.set(0, 0.44, 0);
  haySign.rotation.y = 0.45;
  haySign.userData = preyDragData;
  preyBeaconGroup.add(cloverMound, hayPost, haySign);
  apparatusGroup.add(preyBeaconGroup);

  const predBeaconGroup = new THREE.Group();
  predBeaconGroup.position.set(1.42, 0.48, -0.78);
  const predDragData = {
    draggableParam: 'predatorPopulationY',
    min: 2,
    max: 50,
    step: 1,
    label: 'Populasi Predator (y)',
    hoverColor: 0xf97316,
  };
  const denBoulderA = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.34, 1),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.78 })
  );
  denBoulderA.scale.set(1.15, 0.9, 1.0);
  denBoulderA.position.set(0, 0.22, 0);
  denBoulderA.castShadow = true;
  denBoulderA.name = 'Sarang Predator Ekosistem';
  denBoulderA.userData = predDragData;
  const denBoulderB = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.24, 1),
    new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.82 })
  );
  denBoulderB.position.set(0.24, 0.14, 0.12);
  denBoulderB.userData = predDragData;
  const denCaveArch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 })
  );
  denCaveArch.rotation.z = Math.PI / 2;
  denCaveArch.position.set(-0.22, 0.14, 0.1);
  denCaveArch.userData = predDragData;
  predBeaconGroup.add(denBoulderA, denBoulderB, denCaveArch);
  apparatusGroup.add(predBeaconGroup);

  // 4. Multi-Tier Conifer & Deciduous Trees + Instanced Swaying Grass Tufts
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b3a19, roughness: 0.88 });
  const pineDarkMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.74 });
  const pineMidMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.72 });
  const pineLightMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.68 });

  [
    [-1.68, -1.08, 1.05],
    [-2.0, 0.22, 0.88],
    [1.76, 0.92, 1.12],
    [0.68, -1.78, 0.95],
    [-0.55, -1.85, 0.84],
    [1.92, -0.1, 0.82],
  ].forEach(([tx, tz, s]) => {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(tx, 0.48, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * s, 0.064 * s, 0.44 * s, 8), trunkMat);
    trunk.position.y = 0.22 * s;
    trunk.castShadow = true;
    const tier1 = new THREE.Mesh(new THREE.ConeGeometry(0.26 * s, 0.36 * s, 8), pineDarkMat);
    tier1.position.y = 0.48 * s;
    tier1.castShadow = true;
    const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.2 * s, 0.32 * s, 8), pineMidMat);
    tier2.position.y = 0.69 * s;
    tier2.castShadow = true;
    const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.13 * s, 0.24 * s, 8), pineLightMat);
    tier3.position.y = 0.88 * s;
    treeGroup.add(trunk, tier1, tier2, tier3);
    apparatusGroup.add(treeGroup);
  });

  // Instanced grass tufts scattered across meadow
  const GRASS_COUNT = 96;
  const grassGeo = new THREE.ConeGeometry(0.028, 0.14, 5);
  grassGeo.translate(0, 0.07, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.76 });
  disposableItems.push(grassGeo, grassMat);
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, GRASS_COUNT);
  const grassDummy = new THREE.Object3D();
  for (let i = 0; i < GRASS_COUNT; i++) {
    const a = i * 2.39996;
    const rad = 0.88 + ((i * 31) % 100) / 100 * 1.56;
    grassDummy.position.set(Math.cos(a) * rad, 0.47, Math.sin(a) * rad);
    grassDummy.rotation.set(0.12 * Math.sin(i), a, 0.12 * Math.cos(i));
    grassDummy.scale.setScalar(0.75 + (i % 4) * 0.22);
    grassDummy.updateMatrix();
    grassInst.setMatrixAt(i, grassDummy.matrix);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  apparatusGroup.add(grassInst);

  // 5. Sculpted Multi-Part Rabbit (Prey) & Fox (Predator) InstancedMesh Pools
  const MAX_PREY = 64;
  const preyGeo = createSculptedRabbitGeometry();
  const preyMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.58, metalness: 0.04 });
  disposableItems.push(preyGeo, preyMat);
  const preyMesh = new THREE.InstancedMesh(preyGeo, preyMat, MAX_PREY);
  preyMesh.castShadow = true;
  apparatusGroup.add(preyMesh);

  const MAX_PRED = 28;
  const predGeo = createSculptedFoxGeometry();
  const predMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.48, metalness: 0.06 });
  disposableItems.push(predGeo, predMat);
  const predMesh = new THREE.InstancedMesh(predGeo, predMat, MAX_PRED);
  predMesh.castShadow = true;
  apparatusGroup.add(predMesh);

  // 6. Mounted Lotka-Volterra Ecological Telemetry OLED Console (front-right beside terrarium)
  const ecoConsole = new THREE.Group();
  ecoConsole.position.set(2.95, 0, 1.85);
  ecoConsole.rotation.y = -0.46;
  const ecoStandBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.08, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.52, roughness: 0.36 })
  );
  ecoStandBase.position.y = 0.54;
  ecoStandBase.castShadow = true;
  ecoConsole.add(ecoStandBase);

  const ecoPanelTex = createInstrumentPanelTexture({
    title: 'LOTKA-VOLTERRA BIOME',
    primaryText: 'x=40 · y=9',
    secondaryText: 'STATUS: SEIMBANG',
    accentHex: '#10b981',
  });
  if (ecoPanelTex) {
    disposableItems.push(ecoPanelTex);
    const ecoScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 0.8),
      new THREE.MeshBasicMaterial({ map: ecoPanelTex })
    );
    ecoScreen.position.set(0, 0.56, 0.288);
    ecoConsole.add(ecoScreen);
  }
  apparatusGroup.add(ecoConsole);

  let lastEcoPanelKey = '';
  const dummy = new THREE.Object3D();
  const worldPosA = new THREE.Vector3();
  const worldPosB = new THREE.Vector3();
  const worldPosC = new THREE.Vector3();
  const anchors: BiologyConceptAnchors = {
    c1: { pos: worldPosA, text: '' },
    c2: { pos: worldPosC, text: '' },
    c3: { pos: worldPosB, text: '' },
  };
  const emptyAnchors: BiologyConceptAnchors = {};

  return {
    update: (t, curParams, isLite, showConceptLabels, particleScale = isLite ? 0.5 : 1) => {
      const preyPop = curParams.preyPopulationX ?? 40;
      const predPop = curParams.predatorPopulationY ?? 9;

      const lvState = computeLotkaVolterraVisualState(curParams);
      const vis = computeEcosystemVisualCounts(preyPop, predPop, isLite, MAX_PREY, MAX_PRED);
      const scaleMult = isLite ? 1 : particleScale;
      const preyCount = Math.max(4, Math.min(MAX_PREY, Math.round(vis.preyInstances * scaleMult)));
      const predCount = Math.max(1, Math.min(MAX_PRED, Math.round(vis.predatorInstances * scaleMult)));

      statusRingMat.color.setHex(
        vis.status === 'seimbang'
          ? 0x10b981
          : vis.status === 'ledakan_mangsa'
          ? 0x38bdf8
          : 0xf43f5e
      );

      // Animated pond water ripple
      const ripPhase = (t * 0.55) % 1;
      rippleRing.scale.setScalar(0.65 + ripPhase * 2.1);
      rippleRingMat.opacity = (1 - ripPhase) * 0.58;

      // Vegetative richness responds to herbivore grazing pressure
      meadowMat.color.setHex(preyPop > 90 ? 0x65a30d : 0x16a34a);

      // Update OLED Ecology Console
      const statusText =
        vis.status === 'seimbang'
          ? 'SEIMBANG'
          : vis.status === 'ledakan_mangsa'
          ? 'LEDAKAN MANGSA'
          : 'TEKANAN PREDATOR';
      const ecoKey = `${Math.round(preyPop)}_${Math.round(predPop)}_${vis.status}`;
      if (ecoPanelTex && ecoKey !== lastEcoPanelKey) {
        lastEcoPanelKey = ecoKey;
        updateInstrumentPanelTexture(ecoPanelTex, {
          title: 'LOTKA-VOLTERRA BIOME',
          primaryText: `x=${Math.round(preyPop)} · y=${Math.round(predPop)}`,
          secondaryText: `${statusText} · x*=${Math.round(lvState.equilibriumPreyX)}`,
          accentHex:
            vis.status === 'seimbang'
              ? '#10b981'
              : vis.status === 'ledakan_mangsa'
              ? '#38bdf8'
              : '#f43f5e',
        });
      }

      // Sculpted rabbits hopping along curved foraging tracks (facing forward along tangent!)
      preyMesh.count = preyCount;
      for (let i = 0; i < preyCount; i++) {
        const seed = i * 1.37;
        const dirSign = i % 2 === 0 ? 1 : -0.82;
        const radius = 0.82 + ((i * 19) % 100) / 100 * 1.48;
        const theta = seed + t * lvState.grazeSpeed * dirSign;
        const hopPhase = Math.abs(Math.sin(t * 5.8 + seed * 3));
        const hop = hopPhase * 0.085;
        const px = Math.cos(theta) * radius + Math.sin(seed * 2 + t * 0.5) * 0.14;
        const pz = Math.sin(theta) * radius + Math.cos(seed * 2 + t * 0.4) * 0.14;
        const heading = dirSign > 0 ? -theta - Math.PI / 2 : -theta + Math.PI / 2;
        dummy.position.set(px, 0.48 + hop, pz);
        dummy.rotation.set(0, heading, hopPhase * 0.16);
        dummy.scale.setScalar(0.92 + (i % 3) * 0.1);
        dummy.updateMatrix();
        preyMesh.setMatrixAt(i, dummy.matrix);
      }
      preyMesh.instanceMatrix.needsUpdate = true;

      // Sculpted foxes prowling along pursuit orbits (head oriented along chase velocity!)
      predMesh.count = predCount;
      for (let i = 0; i < predCount; i++) {
        const seed = i * 2.13;
        const radius = 0.92 + ((i * 29) % 100) / 100 * 1.28;
        const theta = seed - t * lvState.chaseSpeed;
        const stride = Math.sin(t * 8.5 + seed * 2) * 0.045;
        const px = Math.cos(theta) * radius;
        const pz = Math.sin(theta) * radius;
        dummy.position.set(px, 0.48 + Math.abs(stride) * 0.5, pz);
        dummy.rotation.set(0, -theta + Math.PI / 2, stride * 0.8);
        dummy.scale.setScalar(0.96 + (i % 3) * 0.08);
        dummy.updateMatrix();
        predMesh.setMatrixAt(i, dummy.matrix);
      }
      predMesh.instanceMatrix.needsUpdate = true;

      if (!showConceptLabels) return emptyAnchors;
      preyBeaconGroup.getWorldPosition(worldPosA);
      worldPosA.y += 0.72;
      predBeaconGroup.getWorldPosition(worldPosB);
      worldPosB.y += 0.72;
      worldPosC.set(0.15, 1.35, 0.15).applyMatrix4(apparatusGroup.matrixWorld);

      anchors.c1!.text = `Mangsa x=${Math.round(preyPop)} (dx/dt ${lvState.dPreyDt >= 0 ? '+' : ''}${lvState.dPreyDt.toFixed(1)})`;
      anchors.c2!.text = `Ekuilibrium (x*=${Math.round(lvState.equilibriumPreyX)}, y*=${Math.round(lvState.equilibriumPredatorY)})`;
      anchors.c3!.text = `Predator y=${Math.round(predPop)} (dy/dt ${lvState.dPredatorDt >= 0 ? '+' : ''}${lvState.dPredatorDt.toFixed(1)})`;
      return anchors;
    },
    dispose: () => {
      disposableItems.forEach((d) => d.dispose());
    },
  };
}

// =====================================================================
// RIG 4: PLANT CELL OSMOSIS, CENTRAL VACUOLE & CHLOROPLAST CYCLOSIS
// =====================================================================
export function buildOsmosisRig(ctx: BiologyRigSharedContext): BiologyRigHandle {
  const {
    apparatusGroup,
    slideGlassMat,
    protoMembraneTex,
    protoBump,
    createCellularOrganellesGroup,
  } = ctx;
  const disposableItems: { dispose: () => void }[] = [];

  const petri = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 0.36, 36, 1, true),
    slideGlassMat
  );
  petri.position.y = 0.22;
  petri.castShadow = true;
  petri.name = 'Cawan Petri & Kaca Preparat Sukrosa';
  const petriBottom = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 0.04, 36),
    slideGlassMat
  );
  petriBottom.position.y = 0.05;
  const petriRim = new THREE.Mesh(
    new THREE.TorusGeometry(2.4, 0.028, 12, 48),
    slideGlassMat
  );
  petriRim.rotation.x = Math.PI / 2;
  petriRim.position.y = 0.4;
  const sucroseBath = new THREE.Mesh(
    new THREE.CylinderGeometry(2.33, 2.33, 0.22, 36),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.2,
      roughness: 0.15,
      depthWrite: false,
    })
  );
  sucroseBath.position.y = 0.18;
  apparatusGroup.add(petri, petriBottom, petriRim, sucroseBath);

  // Architectural Rigid Plant Cell Wall Pillars & Solid 3D Cellulose Frame Beams (with Plasmodesmata pores)
  const cellWallGroup = new THREE.Group();
  cellWallGroup.position.y = 1.35;
  cellWallGroup.name = '🧱 Dinding Selulosa Kaku';
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x15803d,
    emissiveIntensity: 0.32,
    roughness: 0.48,
  });

  // 4 Vertical corner cellulose columns extending down to the Petri dish base so the cell is grounded
  const postGeo = new THREE.CylinderGeometry(0.062, 0.068, 1.98, 12);
  const cornerX = 1.16;
  const cornerY = 0.84;
  const cornerZ = 0.73;
  [
    [-cornerX, -cornerZ],
    [cornerX, -cornerZ],
    [-cornerX, cornerZ],
    [cornerX, cornerZ],
  ].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(postGeo, wallMat);
    col.position.set(cx, -0.14, cz);
    col.castShadow = true;
    cellWallGroup.add(col);
  });

  // 4 Top & 4 Bottom Horizontal Cellulose Frame Beams + 8 Corner Nodes
  const beamXGeo = new THREE.CylinderGeometry(0.052, 0.052, cornerX * 2, 12);
  beamXGeo.rotateZ(Math.PI / 2);
  const beamZGeo = new THREE.CylinderGeometry(0.052, 0.052, cornerZ * 2, 12);
  beamZGeo.rotateX(Math.PI / 2);
  const nodeGeo = new THREE.SphereGeometry(0.082, 12, 12);

  [-cornerY, cornerY].forEach((cy) => {
    [-cornerZ, cornerZ].forEach((cz) => {
      const bx = new THREE.Mesh(beamXGeo, wallMat);
      bx.position.set(0, cy, cz);
      cellWallGroup.add(bx);
    });
    [-cornerX, cornerX].forEach((cx) => {
      const bz = new THREE.Mesh(beamZGeo, wallMat);
      bz.position.set(cx, cy, 0);
      cellWallGroup.add(bz);
      [-cornerZ, cornerZ].forEach((cz) => {
        const node = new THREE.Mesh(nodeGeo, wallMat);
        node.position.set(cx, cy, cz);
        cellWallGroup.add(node);
      });
    });
  });

  // Golden Plasmodesmata intercellular channel rings on left and right cell walls
  const plasmodesmataMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  [-cornerX, cornerX].forEach((px) => {
    [-0.28, 0.28].forEach((py) => {
      const pore = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 10, 20), plasmodesmataMat);
      pore.rotation.y = Math.PI / 2;
      pore.position.set(px, py, 0);
      pore.name = 'Kanal Plasmodesmata Dinding Sel';
      cellWallGroup.add(pore);
    });
  });
  apparatusGroup.add(cellWallGroup);

  // Grounded Digital Osmometer & Refractometer Console on the left side of the Petri dish
  const osmConsoleMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.34,
  });
  const osmConsoleBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.64, 0.48),
    osmConsoleMat
  );
  osmConsoleBox.position.set(-2.95, 0.32, 0.2);
  osmConsoleBox.castShadow = true;
  const osmScreenTex = createInstrumentPanelTexture({
    title: 'DIGITAL OSMOMETER',
    primaryText: '0.30 M',
    secondaryText: 'ISOTONIK · Ψs Seimbang',
    accentHex: '#38bdf8',
  });
  if (osmScreenTex) disposableItems.push(osmScreenTex);
  const osmScreenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 0.46),
    new THREE.MeshBasicMaterial({ map: osmScreenTex })
  );
  osmScreenMesh.position.set(-2.95, 0.34, 0.45);
  apparatusGroup.add(osmConsoleBox, osmScreenMesh);

  // Inner Plasma Membrane & Protoplast (draggable sucroseConcMolar)
  const protoMat = new THREE.MeshPhysicalMaterial({
    color: 0x86efac,
    map: protoMembraneTex,
    bumpMap: protoBump,
    bumpScale: 0.015,
    transparent: true,
    opacity: ctx.isLiteInitial ? 0.56 : 0.44,
    roughness: 0.16,
    ...(ctx.isLiteInitial ? {} : { transmission: 0.62, thickness: 0.5 }),
  });
  const protoplastMesh = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.48, 1.32), protoMat);
  protoplastMesh.position.y = 1.35;
  protoplastMesh.name = '🎯 Protoplas & Membran Sel Tumbuhan';
  protoplastMesh.userData = {
    draggableParam: 'sucroseConcMolar',
    min: 0.0,
    max: 1.0,
    step: 0.05,
    label: 'Molaritas Sukrosa (M)',
  };
  apparatusGroup.add(protoplastMesh);

  // Translucent Central Vacuole nested inside Protoplast
  const vacuoleMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.42,
    roughness: 0.1,
  });
  const vacuoleMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 24), vacuoleMat);
  vacuoleMesh.scale.set(1.35, 0.85, 0.8);
  vacuoleMesh.name = '💧 Vakuola Sentral (Penyimpan Air & Turgor)';
  protoplastMesh.add(vacuoleMesh);

  const organellesGroup = createCellularOrganellesGroup(0.92);
  protoplastMesh.add(organellesGroup);

  // Bioluminescent Fresnel lipid-bilayer rim shell hugging the plasma membrane
  const protoFresnelGeo = new THREE.BoxGeometry(2.14, 1.5, 1.34);
  const protoFresnelMat = createFresnelAtmosphereMaterial({
    colorHex: 0x4ade80,
    power: 2.3,
    intensity: 0.78,
    baseOpacity: 0.04,
  });
  disposableItems.push(protoFresnelGeo, protoFresnelMat);
  const protoFresnelRim = new THREE.Mesh(protoFresnelGeo, protoFresnelMat);
  protoplastMesh.add(protoFresnelRim);

  // Solute (amber) & Water (cyan) InstancedPool
  const OSMOSIS_DOTS = 56;
  const particleGeo = new THREE.SphereGeometry(0.045, 8, 8);
  const particleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  disposableItems.push(particleGeo, particleMat);
  const instancedPool = createInstancedParticlePool(
    OSMOSIS_DOTS,
    particleGeo,
    particleMat,
    apparatusGroup
  );
  const particleSeeds = new Float32Array(OSMOSIS_DOTS);
  for (let i = 0; i < OSMOSIS_DOTS; i++) {
    particleSeeds[i] = i * 0.9 + ((i * 7) % 10) * 0.05;
    instancedPool.setColor(i, i % 3 === 0 ? 0xf59e0b : 0x38bdf8);
  }
  instancedPool.commit(OSMOSIS_DOTS);

  const osmosisArrowLeft = new THREE.ArrowHelper(
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(-1.35, 1.35, 0.2),
    0.85,
    0xf97316,
    0.22,
    0.11
  );
  const osmosisArrowRight = new THREE.ArrowHelper(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(1.35, 1.35, 0.2),
    0.85,
    0xf97316,
    0.22,
    0.11
  );
  apparatusGroup.add(osmosisArrowLeft, osmosisArrowRight);

  const worldPosA = new THREE.Vector3();
  const dirNegX = new THREE.Vector3(-1, 0, 0);
  const dirPosX = new THREE.Vector3(1, 0, 0);
  const anchors: BiologyConceptAnchors = {
    c2: { pos: worldPosA, text: '' },
  };
  const emptyAnchors: BiologyConceptAnchors = {};
  let cyclosisAngle = 0;
  let lastT = 0;
  let lastOsmKey = '';

  return {
    update: (t, curParams, isLite, showConceptLabels, particleScale = isLite ? 0.5 : 1) => {
      const dt = Math.max(0, Math.min(0.1, Math.abs(t - lastT)));
      lastT = t;

      const sucrose = curParams.sucroseConcMolar ?? 0.3;
      const solutionTempC = curParams.solutionTempC ?? 25;
      const osmState = computeOsmosisVisualState(sucrose, solutionTempC);
      const isHyper = osmState.state === 'hypertonic';
      const isHypo = osmState.state === 'hypotonic';

      const osmKey = `${sucrose.toFixed(2)}_${Math.round(solutionTempC)}_${osmState.state}`;
      if (osmKey !== lastOsmKey) {
        lastOsmKey = osmKey;
        updateInstrumentPanelTexture(osmScreenTex, {
          title: 'DIGITAL OSMOMETER',
          primaryText: `${osmState.solutePotentialMpa.toFixed(2)} MPa`,
          secondaryText: `Ψs · ${sucrose.toFixed(2)}M · ${Math.round(solutionTempC)}°C · ${
            isHyper ? 'PLASMOLISIS' : isHypo ? 'TURGID' : 'ISOTONIK'
          }`,
          accentHex: isHyper ? '#fb923c' : isHypo ? '#38bdf8' : '#34d399',
        });
      }

      protoplastMesh.scale.setScalar(osmState.protoplastScale);
      vacuoleMesh.scale.set(
        1.35 * osmState.vacuoleScale,
        0.85 * osmState.vacuoleScale,
        0.8 * osmState.vacuoleScale
      );

      // Cytoplasmic streaming (cyclosis) rotation inside protoplast
      cyclosisAngle += dt * osmState.cyclosisSpeed * 0.8;
      organellesGroup.rotation.y = cyclosisAngle;

      // Directional water diffusion across plasma membrane + extracellular sucrose solutes
      const effectiveScale = isLite ? Math.min(0.5, particleScale) : particleScale;
      const activeCount = Math.max(12, Math.round(OSMOSIS_DOTS * effectiveScale));
      const fluxDir = osmState.netWaterPotentialAtm < -0.15 ? 1 : osmState.netWaterPotentialAtm > 0.15 ? -1 : 0;
      const fluxSpeed = 0.28 + osmState.fluxArrowScale * 0.55;
      for (let idx = 0; idx < activeCount; idx++) {
        const seed = particleSeeds[idx] ?? idx * 0.9;
        const isSolute = idx % 3 === 0;
        const angle = seed * 1.45 + t * (isSolute ? 0.35 : 0.25);
        let radial: number;
        if (isSolute) {
          // Impermeant sucrose molecules remain outside the semipermeable cell wall (r = 1.4..2.2)
          const showSolute = sucrose > 0.02;
          radial = showSolute ? 1.42 + ((idx * 17) % 10) * 0.078 : 0;
          const px = Math.cos(angle) * radial;
          const pz = Math.sin(angle) * radial;
          const py = 0.42 + (idx % 7) * 0.22;
          instancedPool.setTransform(
            idx,
            px,
            py,
            pz,
            showSolute ? Math.min(1.45, 0.72 + sucrose * 0.7) : 0.001
          );
        } else {
          // Water molecules migrate radially outward (plasmolysis) or inward (turgor) along ΔΨ
          const u = ((t * fluxSpeed + seed * 0.19) % 1 + 1) % 1;
          radial =
            fluxDir > 0
              ? 0.45 + u * 1.65 // H2O exiting cell into hypertonic bath
              : fluxDir < 0
              ? 2.1 - u * 1.65 // H2O entering cell from hypotonic bath
              : 0.75 + Math.abs(Math.sin(t * 0.9 + seed)) * 1.15;
          const px = Math.cos(angle) * radial;
          const pz = Math.sin(angle) * radial;
          const py = 0.58 + (idx % 6) * 0.24;
          instancedPool.setTransform(idx, px, py, pz, 0.92);
        }
      }
      instancedPool.commit(activeCount);

      if (showConceptLabels && (isHyper || isHypo)) {
        const arrowLen = 0.45 + osmState.fluxArrowScale * 0.55;
        osmosisArrowLeft.visible = true;
        osmosisArrowRight.visible = true;
        osmosisArrowLeft.setLength(arrowLen, 0.22, 0.11);
        osmosisArrowRight.setLength(arrowLen, 0.22, 0.11);
        if (isHyper) {
          osmosisArrowLeft.position.set(-1.1, 1.35, 0.2);
          osmosisArrowLeft.setDirection(dirNegX);
          osmosisArrowLeft.setColor(0xf97316);
          osmosisArrowRight.position.set(1.1, 1.35, 0.2);
          osmosisArrowRight.setDirection(dirPosX);
          osmosisArrowRight.setColor(0xf97316);
        } else {
          osmosisArrowLeft.position.set(-2.0, 1.35, 0.2);
          osmosisArrowLeft.setDirection(dirPosX);
          osmosisArrowLeft.setColor(0x38bdf8);
          osmosisArrowRight.position.set(2.0, 1.35, 0.2);
          osmosisArrowRight.setDirection(dirNegX);
          osmosisArrowRight.setColor(0x38bdf8);
        }
      } else {
        osmosisArrowLeft.visible = false;
        osmosisArrowRight.visible = false;
      }

      if (!showConceptLabels) return emptyAnchors;
      protoplastMesh.getWorldPosition(worldPosA);
      worldPosA.y += 1.08;
      anchors.c2!.text = isHyper
        ? `Plasmolisis · Ψs=${osmState.solutePotentialMpa.toFixed(2)} MPa · H₂O Keluar`
        : isHypo
        ? `Sel Turgid · P_turgor=${osmState.turgorPressureAtm.toFixed(1)} atm · H₂O Masuk`
        : `Isotonik · Ψs=${osmState.solutePotentialMpa.toFixed(2)} MPa (Fluks Seimbang)`;
      return anchors;
    },
    dispose: () => {
      disposableItems.forEach((d) => d.dispose());
    },
  };
}

// =====================================================================
// RIG 5: MENDEL DIHYBRID GENETICS (4x4 PUNNETT 3D + DNA HELIX + CHI-SQUARE)
// =====================================================================
export function buildMendelGeneticsRig(ctx: BiologyRigSharedContext): BiologyRigHandle {
  const { apparatusGroup, slideGlassMat } = ctx;
  const disposableItems: { dispose: () => void }[] = [];

  // Grounded contact shadows beneath all three specimen stations
  const dnaShadow = createContactShadowPlane(1.75, 1.75, 0.34);
  dnaShadow.position.set(-2.65, 0.008, 0);
  const boardShadow = createContactShadowPlane(3.9, 3.9, 0.38);
  boardShadow.position.set(0, 0.008, 0);
  const chartShadow = createContactShadowPlane(1.75, 2.85, 0.35);
  chartShadow.position.set(2.28, 0.008, 0);
  apparatusGroup.add(dnaShadow, boardShadow, chartShadow);

  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.62,
    roughness: 0.34,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.84,
    roughness: 0.24,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.84,
    roughness: 0.24,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.35,
    roughness: 0.45,
  });
  disposableItems.push(darkFrameMat, steelMat, brassMat, tileMat);

  // 1. Center 4x4 Punnett Square 3D Specimen Matrix Board
  const boardBaseGeo = new THREE.BoxGeometry(3.48, 0.24, 3.48);
  const boardBase = new THREE.Mesh(boardBaseGeo, darkFrameMat);
  boardBase.position.set(0, 0.12, 0);
  boardBase.castShadow = true;
  boardBase.receiveShadow = true;
  boardBase.name = 'Matriks Punnett 3D 4×4 (RrYy × RrYy)';
  boardBase.userData = {
    draggableParam: 'sampleSizeN',
    min: 32,
    max: 640,
    step: 16,
    label: 'Ukuran Sampel Keturunan N',
  };
  disposableItems.push(boardBaseGeo);
  apparatusGroup.add(boardBase);

  // Brass corner alignment studs on Punnett board
  const studGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.06, 12);
  disposableItems.push(studGeo);
  [
    [-1.62, -1.62],
    [1.62, -1.62],
    [-1.62, 1.62],
    [1.62, 1.62],
  ].forEach(([sx, sz]) => {
    const stud = new THREE.Mesh(studGeo, brassMat);
    stud.position.set(sx, 0.26, sz);
    apparatusGroup.add(stud);
  });

  const glassCoverGeo = new THREE.BoxGeometry(3.32, 0.03, 3.32);
  const glassCover = new THREE.Mesh(glassCoverGeo, slideGlassMat);
  glassCover.position.set(0, 0.25, 0);
  disposableItems.push(glassCoverGeo);
  apparatusGroup.add(glassCover);

  // Engraved Gamete Header Strips (RY, Ry, rY, ry) along Top (Male ♂) and Left (Female ♀) edges
  const createGameteHeaderTex = (labels: string[], accent: string): THREE.CanvasTexture | null => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const g = c.getContext('2d');
    if (!g) return null;
    g.fillStyle = '#0b1220';
    g.fillRect(0, 0, 512, 96);
    g.strokeStyle = accent;
    g.lineWidth = 4;
    g.strokeRect(3, 3, 506, 90);
    g.font = 'bold 42px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    labels.forEach((lbl, idx) => {
      const cx = (idx + 0.5) * (512 / labels.length);
      if (idx > 0) {
        g.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(idx * (512 / labels.length), 10);
        g.lineTo(idx * (512 / labels.length), 86);
        g.stroke();
      }
      g.fillStyle = accent;
      g.fillText(lbl, cx, 50);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const gametes = ['RY', 'Ry', 'rY', 'ry'];
  const topHeaderTex = createGameteHeaderTex(gametes, '#38bdf8');
  const leftHeaderTex = createGameteHeaderTex(gametes, '#34d399');
  if (topHeaderTex) {
    disposableItems.push(topHeaderTex);
    const topStripGeo = new THREE.PlaneGeometry(2.6, 0.36);
    const topStripMat = new THREE.MeshBasicMaterial({ map: topHeaderTex });
    disposableItems.push(topStripGeo, topStripMat);
    const topStrip = new THREE.Mesh(topStripGeo, topStripMat);
    topStrip.rotation.x = -Math.PI / 2;
    topStrip.position.set(0.24, 0.272, -1.36);
    apparatusGroup.add(topStrip);
  }
  if (leftHeaderTex) {
    disposableItems.push(leftHeaderTex);
    const leftStripGeo = new THREE.PlaneGeometry(2.6, 0.36);
    const leftStripMat = new THREE.MeshBasicMaterial({ map: leftHeaderTex });
    disposableItems.push(leftStripGeo, leftStripMat);
    const leftStrip = new THREE.Mesh(leftStripGeo, leftStripMat);
    leftStrip.rotation.x = -Math.PI / 2;
    leftStrip.rotation.z = Math.PI / 2;
    leftStrip.position.set(-1.36, 0.272, 0.24);
    apparatusGroup.add(leftStrip);
  }

  // 16 Dihybrid Seed Phenotype pattern in classic 4x4 Punnett layout:
  // 0 = Round-Yellow (9), 1 = Round-Green (3), 2 = Wrinkled-Yellow (3), 3 = Wrinkled-Green (1)
  const punnettPhenotypeGrid = [
    0, 0, 0, 0,
    0, 1, 0, 1,
    0, 0, 2, 2,
    0, 1, 2, 3,
  ];

  const roundGeo = new THREE.SphereGeometry(0.19, 24, 24);
  const wrinkledGeo = new THREE.DodecahedronGeometry(0.195, 1);
  // Subtle vertex irregularity on wrinkled pea seeds for authentic botanical texture
  const wPos = wrinkledGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < wPos.count; i++) {
    const vx = wPos.getX(i);
    const vy = wPos.getY(i);
    const vz = wPos.getZ(i);
    const crease = 0.88 + 0.16 * Math.sin(vx * 24 + vy * 19) * Math.cos(vz * 22);
    wPos.setXYZ(i, vx * crease, vy * crease, vz * crease);
  }
  wrinkledGeo.computeVertexNormals();

  const yellowRoundMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.16,
    roughness: 0.24,
    metalness: 0.08,
  });
  const yellowWrinkledMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    emissive: 0xa16207,
    emissiveIntensity: 0.12,
    roughness: 0.62,
    metalness: 0.04,
  });
  const greenRoundMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x15803d,
    emissiveIntensity: 0.18,
    roughness: 0.26,
    metalness: 0.08,
  });
  const greenWrinkledMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    emissive: 0x14532d,
    emissiveIntensity: 0.14,
    roughness: 0.64,
    metalness: 0.04,
  });
  const hilumGeo = new THREE.SphereGeometry(0.036, 8, 8);
  const hilumMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });
  const cellPadGeo = new THREE.BoxGeometry(0.56, 0.04, 0.56);
  const petriRimGeo = new THREE.TorusGeometry(0.22, 0.016, 8, 22);
  disposableItems.push(
    roundGeo,
    wrinkledGeo,
    yellowRoundMat,
    yellowWrinkledMat,
    greenRoundMat,
    greenWrinkledMat,
    hilumGeo,
    hilumMat,
    cellPadGeo,
    petriRimGeo
  );

  const seedMeshes: THREE.Mesh[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const idx = row * 4 + col;
      const pheno = punnettPhenotypeGrid[idx];
      const cx = -0.74 + col * 0.65;
      const cz = -0.74 + row * 0.65;

      const cellPad = new THREE.Mesh(cellPadGeo, tileMat);
      cellPad.position.set(cx, 0.27, cz);
      apparatusGroup.add(cellPad);

      const petriRim = new THREE.Mesh(petriRimGeo, brassMat);
      petriRim.rotation.x = Math.PI / 2;
      petriRim.position.set(cx, 0.30, cz);
      apparatusGroup.add(petriRim);

      const isRound = pheno === 0 || pheno === 1;
      const isYellow = pheno === 0 || pheno === 2;
      const seedMat = isRound
        ? isYellow
          ? yellowRoundMat
          : greenRoundMat
        : isYellow
        ? yellowWrinkledMat
        : greenWrinkledMat;
      const seed = new THREE.Mesh(isRound ? roundGeo : wrinkledGeo, seedMat);
      seed.position.set(cx, 0.49, cz);
      seed.castShadow = true;
      seed.name = isRound
        ? isYellow
          ? 'Biji Bulat-Kuning (R·Y· · 9/16)'
          : 'Biji Bulat-Hijau (R·yy · 3/16)'
        : isYellow
        ? 'Biji Keriput-Kuning (rrY· · 3/16)'
        : 'Biji Keriput-Hijau (rryy · 1/16)';
      seed.userData = boardBase.userData;

      // Botanical hilum scar on side of pea seed
      const hilum = new THREE.Mesh(hilumGeo, hilumMat);
      hilum.scale.set(1.4, 0.7, 0.6);
      hilum.position.set(0, 0.02, 0.178);
      seed.add(hilum);

      apparatusGroup.add(seed);
      seedMeshes.push(seed);
    }
  }

  // 2. Left Rotating 3D Double-Helix DNA Pedestal with Continuous TubeGeometry Backbones (x = -2.65)
  const dnaPedGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.22, 32);
  const dnaPedestal = new THREE.Mesh(dnaPedGeo, darkFrameMat);
  dnaPedestal.position.set(-2.65, 0.11, 0);
  dnaPedestal.castShadow = true;
  dnaPedestal.receiveShadow = true;
  const dnaCollarGeo = new THREE.TorusGeometry(0.67, 0.032, 10, 32);
  const dnaCollar = new THREE.Mesh(dnaCollarGeo, brassMat);
  dnaCollar.rotation.x = Math.PI / 2;
  dnaCollar.position.set(-2.65, 0.22, 0);
  const dnaGlowRingGeo = new THREE.TorusGeometry(0.46, 0.018, 8, 28);
  const dnaGlowRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });
  const dnaGlowRing = new THREE.Mesh(dnaGlowRingGeo, dnaGlowRingMat);
  dnaGlowRing.rotation.x = Math.PI / 2;
  dnaGlowRing.position.set(-2.65, 0.23, 0);
  disposableItems.push(dnaPedGeo, dnaCollarGeo, dnaGlowRingGeo, dnaGlowRingMat);
  apparatusGroup.add(dnaPedestal, dnaCollar, dnaGlowRing);

  const dnaHelixGroup = new THREE.Group();
  dnaHelixGroup.position.set(-2.65, 0.24, 0);
  dnaHelixGroup.name = 'Heliks Ganda DNA Lokus R/r & Y/y';
  apparatusGroup.add(dnaHelixGroup);

  const dnaDragData = {
    draggableParam: 'alleleFreqR',
    min: 0.2,
    max: 0.8,
    step: 0.05,
    label: 'Frekuensi Alel Dominan p(R)',
  };

  const strandAMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.48,
    roughness: 0.2,
    metalness: 0.18,
  });
  const strandBMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.48,
    roughness: 0.2,
    metalness: 0.18,
  });
  const baseAMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.35, roughness: 0.3 });
  const baseTMat = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.35, roughness: 0.3 });
  const baseGMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.3 });
  const baseCMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.35, roughness: 0.3 });

  // Continuous double-helix sugar-phosphate backbone tubes
  const HELIX_SAMPLES = 44;
  const HELIX_HEIGHT = 2.52;
  const HELIX_TURNS = 1.65;
  const HELIX_RADIUS = 0.38;
  const ptsA: THREE.Vector3[] = [];
  const ptsB: THREE.Vector3[] = [];
  for (let s = 0; s <= HELIX_SAMPLES; s++) {
    const u = s / HELIX_SAMPLES;
    const ang = u * Math.PI * 2 * HELIX_TURNS;
    const y = 0.08 + u * HELIX_HEIGHT;
    ptsA.push(new THREE.Vector3(Math.cos(ang) * HELIX_RADIUS, y, Math.sin(ang) * HELIX_RADIUS));
    ptsB.push(new THREE.Vector3(Math.cos(ang + Math.PI) * HELIX_RADIUS, y, Math.sin(ang + Math.PI) * HELIX_RADIUS));
  }
  const backboneAGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsA), 64, 0.038, 10, false);
  const backboneBGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsB), 64, 0.038, 10, false);
  const backboneA = new THREE.Mesh(backboneAGeo, strandAMat);
  const backboneB = new THREE.Mesh(backboneBGeo, strandBMat);
  backboneA.userData = dnaDragData;
  backboneB.userData = dnaDragData;
  backboneA.castShadow = true;
  backboneB.castShadow = true;
  dnaHelixGroup.add(backboneA, backboneB);

  const nodeGeo = new THREE.SphereGeometry(0.062, 12, 12);
  const halfRungGeo = new THREE.CylinderGeometry(0.022, 0.022, HELIX_RADIUS - 0.04, 8);
  halfRungGeo.rotateZ(Math.PI / 2);
  const hBondGeo = new THREE.SphereGeometry(0.03, 8, 8);
  disposableItems.push(
    strandAMat,
    strandBMat,
    baseAMat,
    baseTMat,
    baseGMat,
    baseCMat,
    backboneAGeo,
    backboneBGeo,
    nodeGeo,
    halfRungGeo,
    hBondGeo
  );

  const DNA_RUNGS = 14;
  for (let i = 0; i < DNA_RUNGS; i++) {
    const u = (i + 0.5) / DNA_RUNGS;
    const y = 0.08 + u * HELIX_HEIGHT;
    const angle = u * Math.PI * 2 * HELIX_TURNS;
    const pairGroup = new THREE.Group();
    pairGroup.position.y = y;
    pairGroup.rotation.y = -angle;

    const nodeA = new THREE.Mesh(nodeGeo, strandAMat);
    nodeA.position.x = HELIX_RADIUS;
    nodeA.userData = dnaDragData;
    const nodeB = new THREE.Mesh(nodeGeo, strandBMat);
    nodeB.position.x = -HELIX_RADIUS;
    nodeB.userData = dnaDragData;

    const isAT = i % 2 === 0;
    const rungLeft = new THREE.Mesh(halfRungGeo, isAT ? baseAMat : baseGMat);
    rungLeft.position.x = -HELIX_RADIUS * 0.5;
    rungLeft.userData = dnaDragData;
    const rungRight = new THREE.Mesh(halfRungGeo, isAT ? baseTMat : baseCMat);
    rungRight.position.x = HELIX_RADIUS * 0.5;
    rungRight.userData = dnaDragData;
    const hBond = new THREE.Mesh(hBondGeo, brassMat);
    hBond.userData = dnaDragData;

    pairGroup.add(nodeA, nodeB, rungLeft, rungRight, hBond);
    dnaHelixGroup.add(pairGroup);
  }

  // 3. Right 3D Phenotype Ratio Bar Columns & Grounded Chi-Square Console (x = 2.28, clear of right drawer)
  const chartBaseGeo = new THREE.BoxGeometry(1.42, 0.22, 2.62);
  const chartBase = new THREE.Mesh(chartBaseGeo, darkFrameMat);
  chartBase.position.set(2.28, 0.11, 0);
  chartBase.castShadow = true;
  chartBase.receiveShadow = true;
  disposableItems.push(chartBaseGeo);
  apparatusGroup.add(chartBase);

  // Engraved 9 : 3 : 3 : 1 Ratio Legend Plate on front face of chartBase
  if (typeof document !== 'undefined') {
    const legCanvas = document.createElement('canvas');
    legCanvas.width = 256;
    legCanvas.height = 64;
    const lCtx = legCanvas.getContext('2d');
    if (lCtx) {
      lCtx.fillStyle = '#0b1220';
      lCtx.fillRect(0, 0, 256, 64);
      lCtx.strokeStyle = '#d97706';
      lCtx.lineWidth = 3;
      lCtx.strokeRect(2, 2, 252, 60);
      lCtx.fillStyle = '#f8fafc';
      lCtx.font = 'bold 18px monospace';
      lCtx.textAlign = 'center';
      lCtx.textBaseline = 'middle';
      lCtx.fillText('RASIO 9 : 3 : 3 : 1', 128, 33);
      const legTex = new THREE.CanvasTexture(legCanvas);
      legTex.colorSpace = THREE.SRGBColorSpace;
      const legGeo = new THREE.PlaneGeometry(1.3, 0.17);
      const legMat = new THREE.MeshBasicMaterial({ map: legTex });
      disposableItems.push(legTex, legGeo, legMat);
      const legPlate = new THREE.Mesh(legGeo, legMat);
      legPlate.position.set(2.28, 0.11, 1.318);
      apparatusGroup.add(legPlate);
    }
  }

  // Grounded Chi-Square (χ²) OLED Console mounted on twin steel posts terminating cleanly beneath chassis
  const postGeo = new THREE.CylinderGeometry(0.036, 0.042, 1.74, 12);
  disposableItems.push(postGeo);
  const postL = new THREE.Mesh(postGeo, steelMat);
  postL.position.set(1.88, 1.06, -1.16);
  const postR = new THREE.Mesh(postGeo, steelMat);
  postR.position.set(2.68, 1.06, -1.16);
  apparatusGroup.add(postL, postR);

  const chiConsoleGroup = new THREE.Group();
  chiConsoleGroup.position.set(2.28, 2.28, -1.1);
  chiConsoleGroup.rotation.y = -0.16;
  chiConsoleGroup.rotation.x = 0.06;
  const chiBezelGeo = new THREE.BoxGeometry(1.48, 0.78, 0.16);
  const chiBezel = new THREE.Mesh(chiBezelGeo, darkFrameMat);
  chiBezel.castShadow = true;
  const chiTrimGeo = new THREE.BoxGeometry(1.52, 0.05, 0.18);
  const chiTrimTop = new THREE.Mesh(chiTrimGeo, brassMat);
  chiTrimTop.position.y = 0.4;
  disposableItems.push(chiBezelGeo, chiTrimGeo);
  chiConsoleGroup.add(chiBezel, chiTrimTop);

  const chiScreenTex = createInstrumentPanelTexture({
    title: 'CHI-SQUARE (χ²) TEST',
    primaryText: 'χ² = 0.04',
    secondaryText: 'N=160 · H₀ DITERIMA',
    accentHex: '#10b981',
  });
  if (chiScreenTex) disposableItems.push(chiScreenTex);
  const chiScreenGeo = new THREE.PlaneGeometry(1.34, 0.64);
  const chiScreenMat = new THREE.MeshBasicMaterial({ map: chiScreenTex });
  disposableItems.push(chiScreenGeo, chiScreenMat);
  const chiScreenMesh = new THREE.Mesh(chiScreenGeo, chiScreenMat);
  chiScreenMesh.position.set(0, 0, 0.086);
  chiConsoleGroup.add(chiScreenMesh);
  apparatusGroup.add(chiConsoleGroup);

  const barColors = [0xfacc15, 0x22c55e, 0xeab308, 0x15803d];
  const barFootGeo = new THREE.CylinderGeometry(0.24, 0.27, 0.05, 16);
  disposableItems.push(barFootGeo);
  const phenoBars: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const bz = -0.68 + i * 0.54;
    const foot = new THREE.Mesh(barFootGeo, brassMat);
    foot.position.set(2.28, 0.24, bz);
    apparatusGroup.add(foot);

    const barGeo = new THREE.BoxGeometry(0.34, 1.0, 0.34);
    barGeo.translate(0, 0.5, 0);
    const barMat = new THREE.MeshStandardMaterial({
      color: barColors[i],
      emissive: barColors[i],
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.12,
    });
    disposableItems.push(barGeo, barMat);
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(2.28, 0.26, bz);
    bar.castShadow = true;
    apparatusGroup.add(bar);
    phenoBars.push(bar);
  }

  const worldPosA = new THREE.Vector3();
  const worldPosB = new THREE.Vector3();
  const worldPosC = new THREE.Vector3();
  const anchors: BiologyConceptAnchors = {
    c1: { pos: worldPosA, text: '' },
    c2: { pos: worldPosB, text: '' },
    c3: { pos: worldPosC, text: '' },
  };
  const emptyAnchors: BiologyConceptAnchors = {};
  let lastChiKey = '';

  return {
    update: (t, curParams, _isLite, showConceptLabels) => {
      const sampleSizeN = curParams.sampleSizeN ?? 160;
      const alleleFreqR = curParams.dominantAlleleFreqR ?? curParams.alleleFreqR ?? 0.5;
      const alleleFreqY = curParams.dominantAlleleFreqY ?? curParams.alleleFreqY ?? 0.5;

      const metrics = calculateMendelDihybrid({
        sampleSizeN,
        dominantAlleleFreqR: alleleFreqR,
        dominantAlleleFreqY: alleleFreqY,
      });

      dnaHelixGroup.rotation.y = t * 0.72;

      // Subtle floating hover pulse on the 16 Punnett seeds inside their brass petri wells
      for (let i = 0; i < seedMeshes.length; i++) {
        seedMeshes[i].position.y = 0.49 + Math.sin(t * 2.2 + i * 0.45) * 0.025;
        seedMeshes[i].rotation.y = t * 0.45 + i * 0.3;
      }

      // Scale 4 phenotype bars according to observed counts relative to sampleSizeN
      const counts = [
        metrics.observedRoundYellow,
        metrics.observedRoundGreen,
        metrics.observedWrinkledYellow,
        metrics.observedWrinkledGreen,
      ];
      const maxCount = Math.max(1, sampleSizeN * 0.62);
      for (let i = 0; i < 4; i++) {
        const targetH = Math.max(0.14, (counts[i] / maxCount) * 1.68);
        phenoBars[i].scale.y = THREE.MathUtils.lerp(phenoBars[i].scale.y, targetH, 0.2);
      }

      const chiKey = `${sampleSizeN}_${alleleFreqR.toFixed(2)}_${alleleFreqY.toFixed(2)}`;
      if (chiKey !== lastChiKey) {
        lastChiKey = chiKey;
        updateInstrumentPanelTexture(chiScreenTex, {
          title: 'CHI-SQUARE (χ²) TEST',
          primaryText: `χ² = ${metrics.chiSquareValue.toFixed(2)}`,
          secondaryText: `N=${Math.round(sampleSizeN)} · ${
            metrics.mendelHypothesisAccepted ? 'H₀ DITERIMA' : 'H₀ DITOLAK'
          }`,
          accentHex: metrics.mendelHypothesisAccepted ? '#10b981' : '#f43f5e',
        });
      }

      if (!showConceptLabels) return emptyAnchors;
      worldPosA.set(-2.65, 2.95, 0).applyMatrix4(apparatusGroup.matrixWorld);
      worldPosB.set(0, 1.15, 0).applyMatrix4(apparatusGroup.matrixWorld);
      worldPosC.set(2.28, 2.95, -0.8).applyMatrix4(apparatusGroup.matrixWorld);

      anchors.c1!.text = `Lokus Gen p(R)=${alleleFreqR.toFixed(2)} · q(Y)=${alleleFreqY.toFixed(2)}`;
      anchors.c2!.text = `Kisi Punnett F₂: ${metrics.observedRoundYellow} : ${metrics.observedRoundGreen} : ${metrics.observedWrinkledYellow} : ${metrics.observedWrinkledGreen}`;
      anchors.c3!.text = `Uji χ² = ${metrics.chiSquareValue.toFixed(2)} (${
        metrics.mendelHypothesisAccepted ? '< 7,815 Valid' : '> 7,815 Menyimpang'
      })`;
      return anchors;
    },
    dispose: () => {
      disposableItems.forEach((d) => d.dispose());
    },
  };
}

// =====================================================================
// RIG 6: DNA PCR THERMAL CYCLER & AGAROSE GEL ELECTROPHORESIS
// =====================================================================
export function buildDnaPcrRig(ctx: BiologyRigSharedContext): BiologyRigHandle {
  const { apparatusGroup, slideGlassMat } = ctx;
  const disposableItems: { dispose: () => void }[] = [];

  const cyclerShadow = createContactShadowPlane(2.4, 2.2, 0.36);
  cyclerShadow.position.set(-2.35, 0.008, 0);
  const gelShadow = createContactShadowPlane(4.2, 2.7, 0.36);
  gelShadow.position.set(1.25, 0.008, 0);
  apparatusGroup.add(cyclerShadow, gelShadow);

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.45,
    roughness: 0.38,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.3,
    roughness: 0.35,
  });
  const platinumMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.18,
  });
  disposableItems.push(chassisMat, accentMat, platinumMat);

  // 1. Left PCR Thermal Cycler Machine (x = -2.35)
  const cyclerBodyGeo = new THREE.BoxGeometry(2.1, 0.92, 1.92);
  const cyclerBody = new THREE.Mesh(cyclerBodyGeo, chassisMat);
  cyclerBody.position.set(-2.35, 0.46, 0);
  cyclerBody.castShadow = true;
  cyclerBody.name = 'Mesin Thermal Cycler PCR';
  cyclerBody.userData = {
    draggableParam: 'annealingTempC',
    min: 42,
    max: 72,
    step: 1,
    label: 'Suhu Annealing Tₐ (°C)',
  };
  disposableItems.push(cyclerBodyGeo);
  apparatusGroup.add(cyclerBody);

  const cyclerLidGeo = new THREE.BoxGeometry(1.75, 0.22, 1.48);
  const cyclerLid = new THREE.Mesh(cyclerLidGeo, chassisMat);
  cyclerLid.position.set(-2.35, 1.08, -0.15);
  cyclerLid.rotation.x = -0.18;
  cyclerLid.castShadow = true;
  cyclerLid.userData = cyclerBody.userData;
  disposableItems.push(cyclerLidGeo);
  apparatusGroup.add(cyclerLid);

  // 8-strip glowing PCR microcentrifuge reaction tubes inside thermal block
  const tubeGeo = new THREE.CylinderGeometry(0.055, 0.032, 0.24, 12);
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.88,
  });
  disposableItems.push(tubeGeo, tubeMat);
  for (let i = 0; i < 6; i++) {
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.position.set(-2.75 + i * 0.16, 0.94, 0.26);
    tube.userData = cyclerBody.userData;
    apparatusGroup.add(tube);
  }

  const pcrScreenTex = createInstrumentPanelTexture({
    title: 'THERMAL CYCLER PCR',
    primaryText: 'Denaturasi 95°C · c=25',
    secondaryText: 'Eff=96% · Amp=10^7.3x',
    accentHex: '#38bdf8',
  });
  if (pcrScreenTex) disposableItems.push(pcrScreenTex);
  const pcrScreenGeo = new THREE.PlaneGeometry(1.72, 0.68);
  const pcrScreenMat = new THREE.MeshBasicMaterial({ map: pcrScreenTex ?? undefined });
  disposableItems.push(pcrScreenGeo, pcrScreenMat);
  const pcrScreen = new THREE.Mesh(pcrScreenGeo, pcrScreenMat);
  pcrScreen.position.set(-2.35, 0.52, 0.97);
  pcrScreen.userData = cyclerBody.userData;
  apparatusGroup.add(pcrScreen);

  // 2. Right UV Transilluminator & Agarose Gel Electrophoresis Box (x = 1.25)
  const gelBaseGeo = new THREE.BoxGeometry(3.85, 0.34, 2.45);
  const gelBase = new THREE.Mesh(gelBaseGeo, chassisMat);
  gelBase.position.set(1.25, 0.17, 0);
  gelBase.castShadow = true;
  gelBase.name = 'Tangki Elektroforesis Gel Agarosa UV';
  disposableItems.push(gelBaseGeo);
  apparatusGroup.add(gelBase);

  const uvBedGeo = new THREE.BoxGeometry(3.32, 0.08, 1.96);
  const uvBedMat = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    emissive: 0x6d28d9,
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });
  const uvBed = new THREE.Mesh(uvBedGeo, uvBedMat);
  uvBed.position.set(1.25, 0.36, 0);
  disposableItems.push(uvBedGeo, uvBedMat);
  apparatusGroup.add(uvBed);

  // Agarose gel slab
  const gelSlabGeo = new THREE.BoxGeometry(2.96, 0.14, 1.72);
  const gelSlabMat = new THREE.MeshPhysicalMaterial({
    color: 0xc7d2fe,
    transparent: true,
    opacity: 0.44,
    roughness: 0.12,
    transmission: 0.35,
  });
  const gelSlab = new THREE.Mesh(gelSlabGeo, gelSlabMat);
  gelSlab.position.set(1.25, 0.46, 0);
  gelSlab.name = 'Gel Agarosa & Pita DNA UV';
  gelSlab.userData = {
    draggableParam: 'dnaFragmentBp',
    min: 100,
    max: 3000,
    step: 50,
    label: 'Ukuran Fragmen DNA (bp)',
  };
  disposableItems.push(gelSlabGeo, gelSlabMat);
  apparatusGroup.add(gelSlab);

  // Clear acrylic electrophoresis lid
  const gelCoverGeo = new THREE.BoxGeometry(3.65, 0.42, 2.28);
  const gelCover = new THREE.Mesh(gelCoverGeo, slideGlassMat);
  gelCover.position.set(1.25, 0.62, 0);
  gelCover.renderOrder = 3;
  disposableItems.push(gelCoverGeo);
  apparatusGroup.add(gelCover);

  // Platinum cathode (-) & anode (+) electrodes
  const elecBarGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.72, 10);
  elecBarGeo.rotateX(Math.PI / 2);
  disposableItems.push(elecBarGeo);
  const cathodeBar = new THREE.Mesh(elecBarGeo, platinumMat);
  cathodeBar.position.set(-0.22, 0.48, 0);
  const anodeBar = new THREE.Mesh(elecBarGeo, platinumMat);
  anodeBar.position.set(2.72, 0.48, 0);
  apparatusGroup.add(cathodeBar, anodeBar);

  // Sample comb loading wells at x = -0.02
  const wellGeo = new THREE.BoxGeometry(0.08, 0.08, 0.44);
  const wellMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  disposableItems.push(wellGeo, wellMat);
  [-0.44, 0.14, 0.62].forEach((wz) => {
    const well = new THREE.Mesh(wellGeo, wellMat);
    well.position.set(-0.02, 0.52, wz);
    apparatusGroup.add(well);
  });

  // Lane 1: 5 reference DNA Ladder rungs (3000, 1500, 750, 400, 150 bp)
  const bandGeo = new THREE.BoxGeometry(0.085, 0.065, 0.42);
  const ladderMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  disposableItems.push(bandGeo, ladderMat);
  const ladderBands: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const rung = new THREE.Mesh(bandGeo, ladderMat);
    rung.position.set(0.35 + i * 0.45, 0.51, -0.44);
    apparatusGroup.add(rung);
    ladderBands.push(rung);
  }

  // Lane 2: Amplified Target DNA Band (brightness tracks UV fluorescence %, position tracks bp & V)
  const sampleBandMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  disposableItems.push(sampleBandMat);
  const sampleBand = new THREE.Mesh(bandGeo, sampleBandMat);
  sampleBand.position.set(1.2, 0.515, 0.14);
  sampleBand.name = 'Pita DNA Target PCR (UV Fluoresen)';
  sampleBand.userData = gelSlab.userData;
  apparatusGroup.add(sampleBand);

  // Soft SYBR-Safe / Ethidium UV transilluminator glow sheet beneath agarose gel & band halo
  const sybrGlowGeo = new THREE.PlaneGeometry(2.48, 1.68);
  const sybrGlowMat = new THREE.MeshBasicMaterial({
    color: 0x6d28d9,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sybrGlowSheet = new THREE.Mesh(sybrGlowGeo, sybrGlowMat);
  sybrGlowSheet.rotation.x = -Math.PI / 2;
  sybrGlowSheet.position.set(1.25, 0.36, 0.08);
  const bandHaloGeo = new THREE.PlaneGeometry(0.28, 0.62);
  const bandHaloMat = new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sampleBandHalo = new THREE.Mesh(bandHaloGeo, bandHaloMat);
  sampleBandHalo.rotation.x = -Math.PI / 2;
  sampleBandHalo.position.set(0, -0.02, 0);
  sampleBand.add(sampleBandHalo);
  disposableItems.push(sybrGlowGeo, sybrGlowMat, bandHaloGeo, bandHaloMat);
  apparatusGroup.add(sybrGlowSheet);

  // DC Electrophoresis Power Supply elevated cleanly behind gel box (x = 1.25, z = -1.65)
  const psuGeo = new THREE.BoxGeometry(2.35, 1.15, 0.68);
  const psuBox = new THREE.Mesh(psuGeo, chassisMat);
  psuBox.position.set(1.25, 0.72, -1.62);
  psuBox.castShadow = true;
  psuBox.userData = {
    draggableParam: 'electrophoresisVoltageV',
    min: 30,
    max: 200,
    step: 10,
    label: 'Tegangan Elektroforesis V (Volt)',
  };
  disposableItems.push(psuGeo);
  apparatusGroup.add(psuBox);

  const gelPsuTex = createInstrumentPanelTexture({
    title: 'ELECTROPHORESIS DC',
    primaryText: '100 V · Agarosa 1.2%',
    secondaryText: 'd=41.2 mm · Rf=0.55',
    accentHex: '#22c55e',
  });
  if (gelPsuTex) disposableItems.push(gelPsuTex);
  const gelPsuGeo = new THREE.PlaneGeometry(2.05, 0.68);
  const gelPsuMat = new THREE.MeshBasicMaterial({ map: gelPsuTex ?? undefined });
  disposableItems.push(gelPsuGeo, gelPsuMat);
  const gelPsuScreen = new THREE.Mesh(gelPsuGeo, gelPsuMat);
  gelPsuScreen.position.set(1.25, 0.92, -1.27);
  gelPsuScreen.userData = psuBox.userData;
  apparatusGroup.add(gelPsuScreen);

  // Drifting negative DNA-buffer ion indicator pool moving from Cathode (-) -> Anode (+)
  const PCR_IONS_MAX = 18;
  const ionGeo = new THREE.SphereGeometry(0.038, 10, 10);
  const ionMat = new THREE.MeshBasicMaterial({ color: 0xa78bfa });
  disposableItems.push(ionGeo, ionMat);
  const ionPool = createInstancedParticlePool(PCR_IONS_MAX, ionGeo, ionMat, apparatusGroup);

  const worldPosA = new THREE.Vector3();
  const worldPosB = new THREE.Vector3();
  const worldPosC = new THREE.Vector3();
  const anchors: BiologyConceptAnchors = {
    c1: { pos: worldPosA, text: '' },
    c2: { pos: worldPosB, text: '' },
    c3: { pos: worldPosC, text: '' },
  };
  const emptyAnchors: BiologyConceptAnchors = {};
  let lastCyclerKey = '';
  let lastGelPsuKey = '';

  return {
    update: (t, curParams, _isLite, showConceptLabels, particleScale = 1) => {
      const pcrState = computeDnaPcrVisualState(curParams, t);
      const { metrics } = pcrState;
      const voltage = curParams.electrophoresisVoltageV ?? 100;
      const agarose = curParams.agaroseConcPct ?? 1.2;
      const bp = curParams.dnaFragmentBp ?? 750;
      const cycles = curParams.pcrCycles ?? 25;

      // Tube thermal glow color tracks current PCR thermal cycler phase (red 95°C, cyan Ta, emerald 72°C)
      const phaseHex =
        pcrState.liveCyclerTempC >= 90
          ? 0xf43f5e
          : pcrState.liveCyclerTempC >= 70
          ? 0x10b981
          : 0x38bdf8;
      tubeMat.color.setHex(phaseHex);
      tubeMat.emissive.setHex(phaseHex);

      // Update DNA Ladder bands & amplified sample band along the agarose gel span (x = 0.08 -> 2.52)
      const gelStartX = 0.08;
      const gelSpanX = 2.44;
      for (let i = 0; i < ladderBands.length; i++) {
        const frac = pcrState.ladderMigrationFracs[i] ?? 0.5;
        ladderBands[i].position.x = gelStartX + frac * gelSpanX;
      }

      const targetBandX = gelStartX + pcrState.bandMigrationFrac * gelSpanX;
      sampleBand.position.x = THREE.MathUtils.lerp(sampleBand.position.x, targetBandX, 0.25);
      sampleBandMat.emissiveIntensity = 0.18 + pcrState.uvGlowIntensity * 2.2;
      sampleBandMat.opacity = 0.35 + pcrState.uvGlowIntensity * 0.65;
      sampleBandMat.transparent = true;

      // Drifting DNA/TAE buffer ions from - cathode toward + anode
      const activeIons = Math.max(6, Math.round(PCR_IONS_MAX * particleScale));
      const driftSpd = 0.2 + (voltage / 180) * 0.9;
      for (let i = 0; i < activeIons; i++) {
        const u = ((t * driftSpd + i / activeIons) % 1 + 1) % 1;
        ionPool.setTransform(
          i,
          -0.02 + u * 2.58,
          0.5,
          -0.65 + ((i * 0.29) % 1.3),
          0.85
        );
      }
      ionPool.commit(activeIons);

      const cyclerKey = `${pcrState.liveCyclerTempC}_${pcrState.activeCycleNumber}_${Math.round(cycles)}_${metrics.log10DnaCopies.toFixed(1)}`;
      if (cyclerKey !== lastCyclerKey) {
        lastCyclerKey = cyclerKey;
        const shortPhase = pcrState.cyclePhaseName.startsWith('Denat')
          ? 'Denat'
          : pcrState.cyclePhaseName.startsWith('Anneal')
          ? 'Anneal'
          : 'Ekst';
        updateInstrumentPanelTexture(pcrScreenTex, {
          title: 'THERMAL CYCLER PCR',
          primaryText: `${pcrState.liveCyclerTempC.toFixed(0)}°C · ${shortPhase} (${pcrState.activeCycleNumber}/${Math.round(cycles)})`,
          secondaryText: `Eff=${metrics.pcrEfficiencyPct.toFixed(0)}% · N=10^${metrics.log10DnaCopies.toFixed(1)}`,
          accentHex: pcrState.liveCyclerTempC >= 90 ? '#f43f5e' : '#38bdf8',
        });
      }

      const gelKey = `${Math.round(voltage)}_${agarose.toFixed(1)}_${Math.round(bp)}_${metrics.migrationDistanceMm.toFixed(1)}`;
      if (gelKey !== lastGelPsuKey) {
        lastGelPsuKey = gelKey;
        updateInstrumentPanelTexture(gelPsuTex, {
          title: 'ELECTROPHORESIS UV',
          primaryText: `${Math.round(voltage)} V · Gel ${agarose.toFixed(1)}% · ${Math.round(bp)} bp`,
          secondaryText: `d=${metrics.migrationDistanceMm.toFixed(1)}mm · Rf=${metrics.relativeMobilityRf.toFixed(2)} · UV=${metrics.bandFluorescencePct.toFixed(0)}%`,
          accentHex: '#22c55e',
        });
      }

      if (!showConceptLabels) return emptyAnchors;
      worldPosA.set(-2.35, 1.85, 0).applyMatrix4(apparatusGroup.matrixWorld);
      worldPosB.set(sampleBand.position.x, 1.15, 0.14).applyMatrix4(apparatusGroup.matrixWorld);
      worldPosC.set(1.25, 1.45, -1.45).applyMatrix4(apparatusGroup.matrixWorld);

      anchors.c1!.text = `PCR ${pcrState.cyclePhaseName} · Eff=${metrics.pcrEfficiencyPct.toFixed(0)}%`;
      anchors.c2!.text = `Pita ${Math.round(bp)} bp · Jarak ${metrics.migrationDistanceMm.toFixed(1)} mm`;
      anchors.c3!.text = `Gel ${agarose.toFixed(1)}% · ${Math.round(voltage)} V · Rf=${metrics.relativeMobilityRf.toFixed(2)}`;
      return anchors;
    },
    dispose: () => {
      disposableItems.forEach((d) => d.dispose());
    },
  };
}

export function buildMicrobiologyAntibioticRig(
  ctx: BiologyRigSharedContext
): BiologyRigHandle {
  const { apparatusGroup } = ctx;
  const disposableItems: Array<{ dispose: () => void }> = [];

  // 1. Backlit Digital Colony Counter Stage (grounded at y = 0, centered nicely between drawers)
  const dishCenterX = -0.82;
  const dishCenterZ = 0.12;
  const dishRadius = 1.52; // Represents 90 mm standard Petri dish
  const mmToScene = dishRadius / 45.0;

  const counterShadow = createContactShadowPlane(4.4, 4.4, 0.34);
  counterShadow.position.set(dishCenterX, 0.008, dishCenterZ);
  apparatusGroup.add(counterShadow);

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.58,
    roughness: 0.34,
  });
  const brushedMetalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.86,
    roughness: 0.22,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.82,
    roughness: 0.24,
  });
  disposableItems.push(chassisMat, brushedMetalMat, brassMat);

  const basePlinthGeo = new THREE.CylinderGeometry(1.98, 2.12, 0.22, 48);
  const basePlinth = new THREE.Mesh(basePlinthGeo, chassisMat);
  basePlinth.position.set(dishCenterX, 0.11, dishCenterZ);
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  basePlinth.name = 'Meja Penghitung Koloni Berpenerangan (Colony Counter)';
  disposableItems.push(basePlinthGeo);
  apparatusGroup.add(basePlinth);

  const stageRingGeo = new THREE.TorusGeometry(1.74, 0.045, 14, 48);
  const stageRing = new THREE.Mesh(stageRingGeo, brushedMetalMat);
  stageRing.rotation.x = Math.PI / 2;
  stageRing.position.set(dishCenterX, 0.23, dishCenterZ);
  disposableItems.push(stageRingGeo);
  apparatusGroup.add(stageRing);

  const backlightGeo = new THREE.CylinderGeometry(1.66, 1.66, 0.025, 44);
  const backlightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.32,
    roughness: 0.25,
  });
  const backlightDisc = new THREE.Mesh(backlightGeo, backlightMat);
  backlightDisc.position.set(dishCenterX, 0.228, dishCenterZ);
  disposableItems.push(backlightGeo, backlightMat);
  apparatusGroup.add(backlightDisc);

  // 2. 90 mm Borosilicate Petri Dish & Mueller-Hinton Agar Gel
  const agarGeo = new THREE.CylinderGeometry(dishRadius - 0.04, dishRadius - 0.04, 0.14, 48);
  const agarMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6d48b,
    roughness: 0.18,
    metalness: 0.02,
    transmission: 0.22,
    transparent: true,
    opacity: 0.92,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const agarSlab = new THREE.Mesh(agarGeo, agarMat);
  agarSlab.position.set(dishCenterX, 0.31, dishCenterZ);
  agarSlab.receiveShadow = true;
  agarSlab.name = 'Media Agar Mueller–Hinton (Cawan Petri 90 mm)';
  disposableItems.push(agarGeo, agarMat);
  apparatusGroup.add(agarSlab);

  const dishWallGeo = new THREE.CylinderGeometry(dishRadius, dishRadius, 0.34, 48, 1, true);
  const dishWallMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dishWall = new THREE.Mesh(dishWallGeo, dishWallMat);
  dishWall.position.set(dishCenterX, 0.41, dishCenterZ);
  dishWall.name = 'Dinding Kaca Borosilikat Cawan Petri';
  disposableItems.push(dishWallGeo, dishWallMat);
  apparatusGroup.add(dishWall);

  const dishRimGeo = new THREE.TorusGeometry(dishRadius, 0.022, 12, 48);
  const dishRim = new THREE.Mesh(dishRimGeo, dishWallMat);
  dishRim.rotation.x = Math.PI / 2;
  dishRim.position.set(dishCenterX, 0.58, dishCenterZ);
  disposableItems.push(dishRimGeo);
  apparatusGroup.add(dishRim);

  // 3. Central 6 mm Antibiotic Filter Paper Disc (draggable -> antibioticDoseUg)
  const agarSurfaceY = 0.382;
  const discGeo = new THREE.CylinderGeometry(3.5 * mmToScene, 3.5 * mmToScene, 0.032, 24);
  const discMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.18,
    roughness: 0.65,
  });
  const antibioticDisc = new THREE.Mesh(discGeo, discMat);
  antibioticDisc.position.set(dishCenterX, agarSurfaceY + 0.016, dishCenterZ);
  antibioticDisc.castShadow = true;
  antibioticDisc.name = 'Cakram Kertas Antibiotik (6 mm Kirby–Bauer)';
  antibioticDisc.userData = {
    draggableParam: 'antibioticDoseUg',
    min: 0,
    max: 100,
    step: 5,
    label: 'Dosis Antibiotik (µg)',
    hoverColor: 0x38bdf8,
  };
  disposableItems.push(discGeo, discMat);
  apparatusGroup.add(antibioticDisc);

  // 4. Kirby-Bauer Zone of Inhibition Glowing Ring + Subtle Clear Halo Disc
  const zoneHaloGeo = new THREE.CircleGeometry(1.0, 48);
  const zoneHaloMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const zoneHaloDisc = new THREE.Mesh(zoneHaloGeo, zoneHaloMat);
  zoneHaloDisc.rotation.x = -Math.PI / 2;
  zoneHaloDisc.position.set(dishCenterX, agarSurfaceY + 0.004, dishCenterZ);
  disposableItems.push(zoneHaloGeo, zoneHaloMat);
  apparatusGroup.add(zoneHaloDisc);

  const zoneRingGeo = new THREE.TorusGeometry(1.0, 0.018, 12, 64);
  const zoneRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const zoneRing = new THREE.Mesh(zoneRingGeo, zoneRingMat);
  zoneRing.rotation.x = Math.PI / 2;
  zoneRing.position.set(dishCenterX, agarSurfaceY + 0.012, dishCenterZ);
  zoneRing.name = 'Batas Zona Hambat Bening (Kirby–Bauer)';
  disposableItems.push(zoneRingGeo, zoneRingMat);
  apparatusGroup.add(zoneRing);

  // 5. Bacterial Lawn Colonies (240 golden-cream colonies in deterministic phyllotaxis spiral)
  const COLONY_COUNT = 240;
  const colonyGeo = new THREE.SphereGeometry(0.052, 10, 8);
  colonyGeo.scale(1.0, 0.42, 1.0);
  const colonyMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xca8a04,
    emissiveIntensity: 0.22,
    roughness: 0.36,
    metalness: 0.04,
  });
  disposableItems.push(colonyGeo, colonyMat);
  const colonyMesh = new THREE.InstancedMesh(colonyGeo, colonyMat, COLONY_COUNT);
  colonyMesh.castShadow = false;
  colonyMesh.receiveShadow = true;
  colonyMesh.name = 'Koloni Bakteri pada Permukaan Agar';
  apparatusGroup.add(colonyMesh);

  const colonyRadiiMm = new Float32Array(COLONY_COUNT);
  const colonyAngles = new Float32Array(COLONY_COUNT);
  const colonyBaseScales = new Float32Array(COLONY_COUNT);
  const goldenAngle = 2.399963229728653;
  for (let i = 0; i < COLONY_COUNT; i++) {
    const frac = (i + 0.5) / COLONY_COUNT;
    const rMm = 3.8 + Math.sqrt(frac) * 37.8; // 3.8 mm to 41.6 mm across 90 mm dish
    colonyRadiiMm[i] = rMm;
    colonyAngles[i] = i * goldenAngle;
    colonyBaseScales[i] = 0.72 + ((i * 37) % 100) / 160;
  }

  // 6. Sliding Brass Digital Vernier Caliper Measuring Zone Diameter
  const caliperRailGeo = new THREE.BoxGeometry(3.55, 0.055, 0.14);
  const caliperRail = new THREE.Mesh(caliperRailGeo, brushedMetalMat);
  caliperRail.position.set(dishCenterX, 0.74, dishCenterZ - 0.85);
  caliperRail.castShadow = true;
  disposableItems.push(caliperRailGeo);
  apparatusGroup.add(caliperRail);

  const jawGeo = new THREE.BoxGeometry(0.06, 0.36, 0.08);
  const leftJaw = new THREE.Mesh(jawGeo, brassMat);
  const rightJaw = new THREE.Mesh(jawGeo, brassMat);
  leftJaw.position.set(dishCenterX - 0.5, 0.57, dishCenterZ - 0.85);
  rightJaw.position.set(dishCenterX + 0.5, 0.57, dishCenterZ - 0.85);
  leftJaw.name = 'Rahang Jangka Sorong Digital (Kiri)';
  rightJaw.name = 'Rahang Jangka Sorong Digital (Kanan)';
  disposableItems.push(jawGeo);
  apparatusGroup.add(leftJaw, rightJaw);

  // Caliper support posts anchored behind Petri dish
  const postGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.74, 14);
  [-1.72, 1.72].forEach((ox) => {
    const post = new THREE.Mesh(postGeo, chassisMat);
    post.position.set(dishCenterX + ox, 0.37, dishCenterZ - 0.85);
    post.castShadow = true;
    apparatusGroup.add(post);
  });
  disposableItems.push(postGeo);

  // 7. Incubator Thermostat & Live CLSI OLED Readout Console (right side, centered cleanly in viewport)
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(1.78, 0, -0.58);
  consoleGroup.rotation.y = -0.32;
  apparatusGroup.add(consoleGroup);

  const consoleBodyGeo = new THREE.BoxGeometry(2.15, 1.55, 0.88);
  const consoleBody = new THREE.Mesh(consoleBodyGeo, chassisMat);
  consoleBody.position.set(0, 0.775, 0);
  consoleBody.castShadow = true;
  consoleBody.receiveShadow = true;
  consoleBody.name = 'Inkubator & Konsol Uji CLSI Kirby–Bauer';
  disposableItems.push(consoleBodyGeo);
  consoleGroup.add(consoleBody);

  // Draggable incubator temperature knob
  const knobGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.16, 20);
  const tempKnob = new THREE.Mesh(knobGeo, brassMat);
  tempKnob.rotation.x = Math.PI / 2;
  tempKnob.position.set(0.68, 0.3, 0.48);
  tempKnob.name = 'Kenop Suhu Inkubator (°C)';
  tempKnob.userData = {
    draggableParam: 'incubationTempC',
    min: 15,
    max: 55,
    step: 1,
    label: 'Suhu Inkubasi (°C)',
    hoverColor: 0xf59e0b,
  };
  disposableItems.push(knobGeo);
  consoleGroup.add(tempKnob);

  // Status indicator LED on console
  const ledGeo = new THREE.SphereGeometry(0.065, 14, 14);
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.5,
  });
  const statusLed = new THREE.Mesh(ledGeo, ledMat);
  statusLed.position.set(-0.72, 0.3, 0.45);
  disposableItems.push(ledGeo, ledMat);
  consoleGroup.add(statusLed);

  const oledTex = createInstrumentPanelTexture({
    title: 'KIRBY-BAUER CLSI',
    primaryText: 'Zona: 22.0 mm · Sensitif (S)',
    secondaryText: 'N=420 jt CFU · T=37°C · 18 jam',
    accentHex: '#22c55e',
  });
  if (oledTex) disposableItems.push(oledTex);
  const oledGeo = new THREE.PlaneGeometry(1.9, 0.78);
  const oledMat = new THREE.MeshBasicMaterial({ map: oledTex ?? undefined });
  const oledScreen = new THREE.Mesh(oledGeo, oledMat);
  oledScreen.position.set(0, 1.04, 0.452);
  oledScreen.userData = antibioticDisc.userData;
  disposableItems.push(oledGeo, oledMat);
  consoleGroup.add(oledScreen);

  const dummy = new THREE.Object3D();
  const worldPosA = new THREE.Vector3();
  const worldPosB = new THREE.Vector3();
  const worldPosC = new THREE.Vector3();
  const anchors: BiologyConceptAnchors = {
    c1: { pos: worldPosA, text: '' },
    c2: { pos: worldPosB, text: '' },
    c3: { pos: worldPosC, text: '' },
  };
  const emptyAnchors: BiologyConceptAnchors = {};
  let lastOledKey = '';
  let lastColonyKey = '';

  return {
    update: (t, curParams, _isLite, showConceptLabels) => {
      const doseUg = curParams.antibioticDoseUg ?? 30;
      const tempC = curParams.incubationTempC ?? 37;
      const hours = curParams.incubationHours ?? 18;
      const mic = curParams.bacterialResistanceFactor ?? 2.0;

      const metrics = calculateMicrobiologyAntibiotic({
        antibioticDoseUg: doseUg,
        incubationTempC: tempC,
        incubationHours: hours,
        bacterialResistanceFactor: mic,
      });

      const clearRadiusMm = metrics.inhibitionZoneMm * 0.5;
      const clearRadiusScene = Math.max(0.14, Math.min(dishRadius - 0.12, clearRadiusMm * mmToScene));

      // Update Kirby-Bauer clear zone ring, halo, and sliding vernier jaws
      zoneRing.scale.set(clearRadiusScene, clearRadiusScene, 1);
      zoneHaloDisc.scale.set(clearRadiusScene, clearRadiusScene, 1);
      leftJaw.position.x = THREE.MathUtils.lerp(leftJaw.position.x, dishCenterX - clearRadiusScene, 0.25);
      rightJaw.position.x = THREE.MathUtils.lerp(rightJaw.position.x, dishCenterX + clearRadiusScene, 0.25);

      const clsiHex =
        metrics.clsiCode === 3 ? 0x22c55e : metrics.clsiCode === 2 ? 0xf59e0b : 0xf43f5e;
      zoneRingMat.color.setHex(clsiHex);
      zoneRingMat.emissive.setHex(clsiHex);
      zoneHaloMat.color.setHex(clsiHex);
      zoneRingMat.emissiveIntensity = 0.95 + Math.sin(t * 2.8) * 0.25;
      ledMat.color.setHex(clsiHex);
      ledMat.emissive.setHex(clsiHex);

      // Rotate thermostat knob according to incubation temperature
      tempKnob.rotation.y = ((tempC - 15) / 40) * Math.PI * 1.4 - 0.7;
      // Subtle disc glow proportional to antibiotic dose
      discMat.emissiveIntensity = 0.08 + (doseUg / 100) * 0.45;

      // Update 240 instanced bacterial colonies only when params change
      const colonyKey = `${doseUg.toFixed(1)}_${tempC.toFixed(1)}_${hours.toFixed(1)}_${mic.toFixed(2)}`;
      if (colonyKey !== lastColonyKey) {
        lastColonyKey = colonyKey;
        const densityScale = Math.max(0.18, Math.min(1.22, Math.pow(metrics.bacterialPopMillions / 650, 0.45)));
        for (let i = 0; i < COLONY_COUNT; i++) {
          const rMm = colonyRadiiMm[i];
          const angle = colonyAngles[i];
          const edgeDelta = rMm - clearRadiusMm;
          if (edgeDelta <= -0.35) {
            dummy.scale.setScalar(0.0001);
          } else {
            const borderRamp = Math.min(1.0, Math.max(0.15, (edgeDelta + 0.35) / 2.2));
            const s = colonyBaseScales[i] * densityScale * borderRamp;
            dummy.scale.set(s, s, s);
          }
          const rScene = rMm * mmToScene;
          dummy.position.set(
            dishCenterX + Math.cos(angle) * rScene,
            agarSurfaceY + 0.012,
            dishCenterZ + Math.sin(angle) * rScene
          );
          dummy.rotation.set(0, angle, 0);
          dummy.updateMatrix();
          colonyMesh.setMatrixAt(i, dummy.matrix);
        }
        colonyMesh.instanceMatrix.needsUpdate = true;
      }

      // Update OLED readout screen
      const oledKey = `${metrics.inhibitionZoneMm.toFixed(1)}_${metrics.bacterialPopMillions.toFixed(0)}_${Math.round(tempC)}_${Math.round(hours)}`;
      if (oledKey !== lastOledKey) {
        lastOledKey = oledKey;
        const shortClsi = metrics.clsiCode === 3 ? 'Sensitif' : metrics.clsiCode === 2 ? 'Intermed' : 'Resisten';
        updateInstrumentPanelTexture(oledTex, {
          title: 'KIRBY-BAUER CLSI',
          primaryText: `${metrics.inhibitionZoneMm.toFixed(1)}mm · ${shortClsi}`,
          secondaryText: `N=${metrics.bacterialPopMillions.toFixed(0)} jt · ${Math.round(tempC)}°C · ${Math.round(hours)}j`,
          accentHex:
            metrics.clsiCode === 3 ? '#22c55e' : metrics.clsiCode === 2 ? '#f59e0b' : '#f43f5e',
        });
      }

      if (!showConceptLabels) return emptyAnchors;
      worldPosA
        .set(dishCenterX + clearRadiusScene * 0.72, agarSurfaceY + 0.34, dishCenterZ + clearRadiusScene * 0.45)
        .applyMatrix4(apparatusGroup.matrixWorld);
      worldPosB
        .set(dishCenterX, agarSurfaceY + 0.42, dishCenterZ)
        .applyMatrix4(apparatusGroup.matrixWorld);
      worldPosC
        .set(1.78, 1.78, -0.58)
        .applyMatrix4(apparatusGroup.matrixWorld);

      anchors.c1!.text = `Zona Hambat: ${metrics.inhibitionZoneMm.toFixed(1)} mm (${metrics.clsiStatus})`;
      anchors.c2!.text = `Cakram ${Math.round(doseUg)} µg · MIC ${mic.toFixed(1)}×`;
      anchors.c3!.text = `Koloni: ${metrics.bacterialPopMillions.toFixed(0)} jt CFU/mL · r = ${metrics.effectiveGrowthRatePerHr.toFixed(2)}/jam`;
      return anchors;
    },
    dispose: () => {
      disposableItems.forEach((d) => d.dispose());
    },
  };
}



