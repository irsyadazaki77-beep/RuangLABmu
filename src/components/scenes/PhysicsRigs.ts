import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  applyBorosilicateLiteMode,
  createAnalogGaugeDialTexture,
  createBorosilicateGlassMaterial,
  createGraduatedScaleTexture,
  createInstancedParticlePool,
  createInstrumentPanelTexture,
  createPlanetSurfaceTexture,
  createTerrestrialPbrMaps,
  createVectorArrowGroup,
  orientAndScaleVectorArrow,
  updateInstrumentPanelTexture,
  wavelengthNmToHex,
} from '../../utils/threeStudioKit';
import { PhysicsMetrics, PhysicsParams } from '../../utils/scienceEngine';
import { globalMultiApparatusEngine } from '../../utils/engines/multiApparatusEngine';
import { labSound } from '../../utils/soundEngine';
import {
  computeCollisionCartKinematics,
  computeCollisionShockwaveState,
  computeFaradayInductionVisualState,
  computeMechanicalEnergySplit,
  computeOrbitalAngularVelocity,
  computePhotoelectricElectronX,
  computeStokesDropState,
  computeWheatstoneBranchCurrents,
  computeWheatstoneNeedleAngle,
  computeYoungFringeIntensity,
  photonFrequencyToWavelengthNm,
} from '../../utils/physicsVisualHelpers';

export interface PhysicsRigMaterials {
  darkFrameMat: THREE.Material;
  brushedSteelMat: THREE.Material;
  brassMat: THREE.Material;
  primaryMassMat: THREE.Material;
  airTrackScaleTex: THREE.Texture | null;
}

export interface PhysicsRigUpdateContext {
  params: PhysicsParams;
  metrics: PhysicsMetrics;
  simTime: number;
  nowSec: number;
  showVectors: boolean;
  isLite: boolean;
  particleScale?: number;
  isSimTimeAdvancing: boolean;
}

export interface PhysicsSpecialRigsHandle {
  stokesGroup: THREE.Group;
  wheatstoneGroup: THREE.Group;
  youngSlitGroup: THREE.Group;
  photoelectricGroup: THREE.Group;
  collisionGroup: THREE.Group;
  orbitalGroup: THREE.Group;
  meldeGroup: THREE.Group;
  faradayGroup: THREE.Group;
  archimedesGroup: THREE.Group;
  energyWidgetGroup: THREE.Group;
  stokesSphere: THREE.Mesh;
  cart1Mesh: THREE.Group;
  cart2Mesh: THREE.Group;
  satelliteBody: THREE.Mesh;
  meldeHangingMass: THREE.Mesh;
  archimedesBlock: THREE.Group;
  update: (ctx: PhysicsRigUpdateContext, curEk?: number, curEp?: number) => void;
  dispose: () => void;
}

/**
 * Builds modular 3D Physics Rigs for Stokes Viscosity, Wheatstone Bridge,
 * Young's Double-Slit Interference, Photoelectric Planck Tube, 1D Air-Track Collision,
 * Orbital Gravity, and the real-time 3D Mechanical Energy (Ek / Ep) Column HUD.
 */
export function buildPhysicsSpecialRigs(
  scene: THREE.Scene,
  mats: PhysicsRigMaterials,
  initialLiteMode: boolean
): PhysicsSpecialRigsHandle {
  const { darkFrameMat, brushedSteelMat, brassMat, primaryMassMat, airTrackScaleTex } = mats;
  const disposableTextures: Array<THREE.Texture | null> = [];

  // =========================================================
  // 1. STOKES VISCOSITY 3D GROUP
  // =========================================================
  const stokesGroup = new THREE.Group();
  scene.add(stokesGroup);

  const stokesStand = new THREE.Mesh(
    new RoundedBoxGeometry(3.3, 0.26, 3.1, 3, 0.04),
    darkFrameMat
  );
  stokesStand.position.set(-0.25, 0.13, 0);
  stokesStand.receiveShadow = true;
  stokesGroup.add(stokesStand);

  const stokesPillarFlange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.12, 20),
    brassMat
  );
  stokesPillarFlange.position.set(-1.4, 0.3, 0);
  const stokesPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 5.6, 16),
    brushedSteelMat
  );
  stokesPillar.position.set(-1.4, 3.0, 0);
  stokesPillar.castShadow = true;
  stokesGroup.add(stokesPillarFlange, stokesPillar);

  const glassCylMat = createBorosilicateGlassMaterial(initialLiteMode, {
    color: 0xe8f4fc,
    tintOpacity: 0.34,
    ior: 1.47,
    thickness: 0.55,
  });
  const stokesGlassCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.85, 5.0, 32, 1, true),
    glassCylMat
  );
  stokesGlassCyl.position.set(0, 2.75, 0);
  stokesGroup.add(stokesGlassCyl);

  // Heavy lower glass seat + top flared pouring rim + bottom brass drain spigot
  const stokesBottomSeat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.96, 0.22, 32),
    brushedSteelMat
  );
  stokesBottomSeat.position.set(0, 0.32, 0);
  const stokesTopLip = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.042, 14, 36),
    glassCylMat
  );
  stokesTopLip.rotation.x = Math.PI / 2;
  stokesTopLip.position.set(0, 5.25, 0);
  const stokesDrainValve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.32, 12),
    brassMat
  );
  stokesDrainValve.rotation.z = Math.PI / 2;
  stokesDrainValve.position.set(0.98, 0.36, 0);
  stokesGroup.add(stokesBottomSeat, stokesTopLip, stokesDrainValve);

  // Dual bosshead & ring clamps structurally connecting vertical pillar (-1.4) to glass tube (0)
  [1.65, 4.35].forEach((cy) => {
    const boss = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.24, 0.24, 2, 0.03), darkFrameMat);
    boss.position.set(-1.4, cy, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.58, 12), brushedSteelMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(-1.12, cy, 0);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.035, 10, 32),
      darkFrameMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, cy, 0);
    stokesGroup.add(boss, arm, collar);
  });

  // Graduated centimeter depth scale along the viscometer tube
  const stokesScaleTex = createGraduatedScaleTexture(100, 'cm', 20, {
    invertTopToBottom: true,
    width: 128,
    height: 512,
  });
  disposableTextures.push(stokesScaleTex);
  if (stokesScaleTex) {
    const stokesScaleSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.865, 0.865, 4.4, 24, 1, true, -0.35, 0.7),
      new THREE.MeshBasicMaterial({
        map: stokesScaleTex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    stokesScaleSleeve.position.set(0, 2.65, 0);
    stokesGroup.add(stokesScaleSleeve);
  }

  const liquidMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    transparent: true,
    opacity: 0.65,
    roughness: 0.18,
  });
  const stokesLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.82, 0.82, 4.65, 32),
    liquidMat
  );
  stokesLiquid.position.set(0, 2.68, 0);
  stokesLiquid.userData = {
    draggableParam: 'fluidViscosity',
    min: 0.1,
    max: 2.0,
    step: 0.05,
    label: 'Viskositas η',
  };
  stokesGroup.add(stokesLiquid);

  const gateTop = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.04, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x10b981 })
  );
  gateTop.rotation.x = Math.PI / 2;
  gateTop.position.set(0, 4.2, 0);

  const gateBottom = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.04, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  gateBottom.rotation.x = Math.PI / 2;
  gateBottom.position.set(0, 1.4, 0);
  // Optical sensor pods on timing gates
  [4.2, 1.4].forEach((gy, gIdx) => {
    const pod = new THREE.Mesh(
      new RoundedBoxGeometry(0.22, 0.18, 0.22, 2, 0.02),
      gIdx === 0 ? brushedSteelMat : brassMat
    );
    pod.position.set(0.94, gy, 0);
    stokesGroup.add(pod);
  });
  stokesGroup.add(gateTop, gateBottom);

  const stokesSphere = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 24), brushedSteelMat);
  stokesSphere.position.set(0, 4.5, 0);
  stokesSphere.castShadow = true;
  stokesSphere.userData = {
    draggableParam: 'sphereRadius',
    min: 1,
    max: 20,
    step: 0.5,
    label: 'Jari-jari Bola r',
  };
  stokesGroup.add(stokesSphere);

  // Viscous laminar wake ring trailing behind the falling sphere
  const stokesWakeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.36, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    })
  );
  stokesWakeRing.rotation.x = Math.PI / 2;
  stokesGroup.add(stokesWakeRing);

  const stokesDragArrow = createVectorArrowGroup(0x38bdf8); // Sky: Stokes viscous drag F_d
  const stokesBuoyancyArrow = createVectorArrowGroup(0x10b981); // Emerald: Archimedes buoyancy F_b
  const stokesGravArrow = createVectorArrowGroup(0xf43f5e); // Rose: Weight W = m·g
  stokesGroup.add(stokesDragArrow, stokesBuoyancyArrow, stokesGravArrow);

  // =========================================================
  // 2. OHM & WHEATSTONE BRIDGE 3D GROUP
  // =========================================================
  const wheatstoneGroup = new THREE.Group();
  scene.add(wheatstoneGroup);

  const circuitTable = new THREE.Mesh(
    new RoundedBoxGeometry(9.0, 0.2, 6.0, 3, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.12 })
  );
  circuitTable.position.set(0, 0.1, 0);
  circuitTable.receiveShadow = true;
  wheatstoneGroup.add(circuitTable);

  const powerSupplyBox = new THREE.Mesh(
    new RoundedBoxGeometry(2.2, 1.4, 1.6, 3, 0.05),
    darkFrameMat
  );
  powerSupplyBox.position.set(-3.2, 0.9, -1.8);
  powerSupplyBox.castShadow = true;
  powerSupplyBox.userData = {
    draggableParam: 'circuitVoltage',
    min: 1,
    max: 24,
    step: 1,
    label: 'Tegangan Sumber V',
  };
  wheatstoneGroup.add(powerSupplyBox);

  // Digital OLED Voltage/Current panel + rotary knob + banana terminals on DC Power Supply front (+Z)
  const psuScreenTex = createInstrumentPanelTexture({
    title: 'DC POWER SUPPLY',
    primaryText: '12.0 V',
    secondaryText: 'CC/CV REGULATED',
    accentHex: '#38bdf8',
  });
  disposableTextures.push(psuScreenTex);
  if (psuScreenTex) {
    const psuScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.68),
      new THREE.MeshBasicMaterial({ map: psuScreenTex })
    );
    psuScreen.position.set(-0.28, 0.15, 0.81);
    powerSupplyBox.add(psuScreen);
  }
  const psuDialKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.14, 20),
    brassMat
  );
  psuDialKnob.rotation.x = Math.PI / 2;
  psuDialKnob.position.set(0.68, 0.18, 0.84);
  const psuJackRed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.12, 14),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 })
  );
  psuJackRed.rotation.x = Math.PI / 2;
  psuJackRed.position.set(0.45, -0.36, 0.83);
  const psuJackBlack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.12, 14),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 })
  );
  psuJackBlack.rotation.x = Math.PI / 2;
  psuJackBlack.position.set(0.78, -0.36, 0.83);
  powerSupplyBox.add(psuDialKnob, psuJackRed, psuJackBlack);

  globalMultiApparatusEngine.seedDefaultDomainNodes('Fisika');
  const psuTerminalAnchor = new THREE.Object3D();
  psuTerminalAnchor.name = 'anchor-psu-terminal-pos';
  psuTerminalAnchor.position.set(1.1, 0, 0.4);
  powerSupplyBox.add(psuTerminalAnchor);
  globalMultiApparatusEngine.bindPortAnchor('catu-daya-dc-3d', 'terminal-pos', psuTerminalAnchor);

  const nodePositions = {
    left: new THREE.Vector3(-2.35, 0.28, 0),
    top: new THREE.Vector3(0, 0.28, -1.65),
    bottom: new THREE.Vector3(0, 0.28, 1.65),
    right: new THREE.Vector3(2.35, 0.28, 0),
  };
  const postGeo = new THREE.CylinderGeometry(0.1, 0.12, 0.26, 16);
  Object.values(nodePositions).forEach((pos) => {
    const post = new THREE.Mesh(postGeo, brassMat);
    post.position.copy(pos);
    post.castShadow = true;
    const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16), brushedSteelMat);
    washer.position.set(pos.x, 0.21, pos.z);
    wheatstoneGroup.add(post, washer);
  });

  // Visible copper-clad PCB diamond traces linking the 4 Wheatstone nodes on the board
  const traceMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    metalness: 0.78,
    roughness: 0.28,
  });
  [
    [nodePositions.left, nodePositions.bottom],
    [nodePositions.bottom, nodePositions.right],
    [nodePositions.left, nodePositions.top],
    [nodePositions.top, nodePositions.right],
  ].forEach(([pA, pB]) => {
    const dx = pB.x - pA.x;
    const dz = pB.z - pA.z;
    const len = Math.hypot(dx, dz);
    const trace = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.11), traceMat);
    trace.position.set((pA.x + pB.x) * 0.5, 0.205, (pA.z + pB.z) * 0.5);
    trace.rotation.y = -Math.atan2(dz, dx);
    wheatstoneGroup.add(trace);
  });

  const resistorMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.35,
    metalness: 0.2,
  });
  const createResistorAssembly = (
    x: number,
    z: number,
    rotY: number,
    bodyColorMat: THREE.Material,
    draggable?: Record<string, unknown>
  ) => {
    const rGroup = new THREE.Group();
    rGroup.position.set(x, 0.34, z);
    rGroup.rotation.y = rotY;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.2, 18), bodyColorMat);
    body.rotation.z = Math.PI / 2;
    body.castShadow = true;
    if (draggable) body.userData = draggable;
    const lead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 2.8, 12),
      brushedSteelMat
    );
    lead.rotation.z = Math.PI / 2;
    const capLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 18), brushedSteelMat);
    capLeft.rotation.z = Math.PI / 2;
    capLeft.position.x = -0.56;
    const capRight = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 18), brushedSteelMat);
    capRight.rotation.z = Math.PI / 2;
    capRight.position.x = 0.56;
    const band1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188, 0.188, 0.09, 18),
      new THREE.MeshBasicMaterial({ color: 0x1e293b })
    );
    band1.rotation.z = Math.PI / 2;
    band1.position.x = -0.28;
    const band2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188, 0.188, 0.09, 18),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    band2.rotation.z = Math.PI / 2;
    band2.position.x = 0.0;
    const band3 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188, 0.188, 0.09, 18),
      new THREE.MeshBasicMaterial({ color: 0x7c2d12 })
    );
    band3.rotation.z = Math.PI / 2;
    band3.position.x = 0.26;
    rGroup.add(lead, body, capLeft, capRight, band1, band2, band3);
    return rGroup;
  };

  const r1Assembly = createResistorAssembly(-1.18, 0.82, Math.atan2(1.65, 2.35), resistorMat);
  const r2Assembly = createResistorAssembly(1.18, 0.82, -Math.atan2(1.65, 2.35), resistorMat);
  const r3Assembly = createResistorAssembly(-1.18, -0.82, -Math.atan2(1.65, 2.35), resistorMat);
  const rxAssembly = createResistorAssembly(
    1.18,
    -0.82,
    Math.atan2(1.65, 2.35),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.15 }),
    { draggableParam: 'resistorRx', min: 10, max: 1000, step: 10, label: 'Resistor Rx (Ohm)' }
  );
  wheatstoneGroup.add(r1Assembly, r2Assembly, r3Assembly, rxAssembly);

  const resistorTerminalAnchor = new THREE.Object3D();
  resistorTerminalAnchor.name = 'anchor-resistor-terminal-in';
  resistorTerminalAnchor.position.set(-1.1, 0, 0);
  r1Assembly.add(resistorTerminalAnchor);
  globalMultiApparatusEngine.bindPortAnchor(
    'resistor-beban-3d',
    'terminal-in',
    resistorTerminalAnchor
  );

  const addCurvedWire = (pts: THREE.Vector3[], colorHex: number, radius = 0.042) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const wireGeo = new THREE.TubeGeometry(curve, 28, radius, 10, false);
    const wireMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.42,
      metalness: 0.15,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    wireMesh.castShadow = true;
    wheatstoneGroup.add(wireMesh);
  };

  addCurvedWire(
    [
      new THREE.Vector3(-2.75, 0.54, -0.98),
      new THREE.Vector3(-2.85, 0.88, -0.55),
      new THREE.Vector3(-2.6, 0.52, -0.15),
      new THREE.Vector3(-2.35, 0.34, 0),
    ],
    0xef4444
  );
  addCurvedWire(
    [
      new THREE.Vector3(-2.42, 0.54, -0.98),
      new THREE.Vector3(-0.6, 0.76, -2.25),
      new THREE.Vector3(1.65, 0.62, -1.85),
      new THREE.Vector3(2.35, 0.34, 0),
    ],
    0x0ea5e9
  );
  addCurvedWire(
    [
      new THREE.Vector3(0, 0.34, -1.65),
      new THREE.Vector3(-0.28, 0.64, -1.15),
      new THREE.Vector3(-0.18, 0.46, -0.72),
    ],
    0x10b981,
    0.034
  );
  addCurvedWire(
    [
      new THREE.Vector3(0, 0.34, 1.65),
      new THREE.Vector3(0.28, 0.64, 1.15),
      new THREE.Vector3(0.18, 0.46, 0.72),
    ],
    0xf59e0b,
    0.034
  );

  const galvoBox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.98, 0.36, 36),
    brushedSteelMat
  );
  galvoBox.position.set(0, 0.38, 0);
  galvoBox.castShadow = true;
  wheatstoneGroup.add(galvoBox);

  const galvoDialTex = createAnalogGaugeDialTexture({
    min: -45,
    max: 45,
    unit: 'mA',
    title: 'GALVANOMETER',
    zeroCenter: true,
    majorDivisions: 6,
  });
  disposableTextures.push(galvoDialTex);
  const galvoDialFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.82, 36),
    new THREE.MeshBasicMaterial({
      map: galvoDialTex ?? null,
      color: galvoDialTex ? 0xffffff : 0x0f172a,
    })
  );
  galvoDialFace.rotation.x = -Math.PI / 2;
  galvoDialFace.position.set(0, 0.565, 0);
  wheatstoneGroup.add(galvoDialFace);

  // Animated electrical current-carrier dots along the 4 diamond arms + central bridge wire
  const WHEATSTONE_DOTS_PER_ARM = 5;
  const WHEATSTONE_TOTAL_DOTS = WHEATSTONE_DOTS_PER_ARM * 5;
  const wheatstoneDotPool = createInstancedParticlePool(
    WHEATSTONE_TOTAL_DOTS,
    new THREE.SphereGeometry(0.048, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    wheatstoneGroup
  );
  wheatstoneDotPool.mesh.frustumCulled = false;

  // Balanced-bridge indicator ring + protective glass cover dome around galvanometer bezel
  const galvoBalanceRingMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.25,
  });
  const galvoBalanceRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.032, 12, 36),
    galvoBalanceRingMat
  );
  galvoBalanceRing.rotation.x = Math.PI / 2;
  galvoBalanceRing.position.set(0, 0.57, 0);
  const galvoGlassCover = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.84, 0.06, 32),
    glassCylMat
  );
  galvoGlassCover.position.set(0, 0.61, 0);
  wheatstoneGroup.add(galvoBalanceRing, galvoGlassCover);

  const galvoNeedle = new THREE.Group();
  galvoNeedle.position.set(0, 0.58, 0.15);
  const galvoNeedlePointer = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.76, 12),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    })
  );
  galvoNeedlePointer.rotation.x = -Math.PI / 2;
  galvoNeedlePointer.position.set(0, 0, -0.34);
  const galvoPivotCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16),
    brassMat
  );
  galvoNeedle.add(galvoNeedlePointer, galvoPivotCap);
  wheatstoneGroup.add(galvoNeedle);

  // =========================================================
  // 3. YOUNG'S DOUBLE SLIT OPTICS 3D GROUP
  // =========================================================
  const youngSlitGroup = new THREE.Group();
  scene.add(youngSlitGroup);

  const optBenchRail = new THREE.Mesh(
    new RoundedBoxGeometry(11.2, 0.2, 0.72, 2, 0.03),
    darkFrameMat
  );
  optBenchRail.position.set(0, 0.1, 0);
  optBenchRail.receiveShadow = true;
  const optBenchSlot = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.04, 0.18),
    brushedSteelMat
  );
  optBenchSlot.position.set(0, 0.21, 0);
  youngSlitGroup.add(optBenchRail, optBenchSlot);

  // Graduated 0.0 - 3.0 m Vernier Optical Bench Scale Strip along front rail face
  if (typeof document !== 'undefined') {
    const railCanvas = document.createElement('canvas');
    railCanvas.width = 1024;
    railCanvas.height = 96;
    const rCtx = railCanvas.getContext('2d');
    if (rCtx) {
      rCtx.fillStyle = '#0f172a';
      rCtx.fillRect(0, 0, 1024, 96);
      rCtx.fillStyle = '#cbd5e1';
      rCtx.strokeStyle = '#94a3b8';
      rCtx.font = 'bold 24px monospace';
      rCtx.textAlign = 'center';
      for (let i = 0; i <= 60; i++) {
        const x = 32 + (i / 60) * 960;
        const isMajor = i % 10 === 0;
        const isMid = i % 5 === 0;
        rCtx.lineWidth = isMajor ? 3 : 1.5;
        rCtx.beginPath();
        rCtx.moveTo(x, 0);
        rCtx.lineTo(x, isMajor ? 42 : isMid ? 28 : 18);
        rCtx.stroke();
        if (isMajor) {
          rCtx.fillText(`${(i / 20).toFixed(1)}m`, x, 76);
        }
      }
      const optRailScaleTex = new THREE.CanvasTexture(railCanvas);
      optRailScaleTex.colorSpace = THREE.SRGBColorSpace;
      disposableTextures.push(optRailScaleTex);
      const railScaleStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(10.6, 0.16),
        new THREE.MeshBasicMaterial({ map: optRailScaleTex })
      );
      railScaleStrip.position.set(0, 0.11, 0.365);
      youngSlitGroup.add(railScaleStrip);
    }
  }

  // Composite He-Ne / Diode Cylindrical Laser Emitter Assembly
  const laserEmitter = new THREE.Mesh(
    new RoundedBoxGeometry(1.75, 0.42, 0.88, 2, 0.04),
    darkFrameMat
  );
  laserEmitter.position.set(-4.8, 0.92, 0);
  laserEmitter.castShadow = true;
  laserEmitter.userData = {
    draggableParam: 'lightWavelength',
    min: 400,
    max: 700,
    step: 10,
    label: 'Panjang Gelombang λ',
  };
  const laserBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 1.82, 24),
    brushedSteelMat
  );
  laserBarrel.rotation.z = Math.PI / 2;
  laserBarrel.position.set(0.05, 0.28, 0);
  laserBarrel.castShadow = true;
  laserBarrel.userData = laserEmitter.userData;
  const laserNozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, 0.22, 20),
    brassMat
  );
  laserNozzle.rotation.z = Math.PI / 2;
  laserNozzle.position.set(1.02, 0.28, 0);
  // Cooling fin rings around laser barrel
  [-0.45, -0.15, 0.15, 0.45].forEach((fx) => {
    const fin = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.025, 10, 24),
      darkFrameMat
    );
    fin.rotation.y = Math.PI / 2;
    fin.position.set(fx, 0.28, 0);
    laserEmitter.add(fin);
  });
  laserEmitter.add(laserBarrel, laserNozzle);
  youngSlitGroup.add(laserEmitter);

  const laserMountPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.2, 0.54, 16),
    brushedSteelMat
  );
  laserMountPost.position.set(-4.8, 0.46, 0);
  laserMountPost.castShadow = true;
  const laserRiderClamp = new THREE.Mesh(
    new RoundedBoxGeometry(0.56, 0.18, 0.86, 2, 0.02),
    darkFrameMat
  );
  laserRiderClamp.position.set(-4.8, 0.2, 0);
  youngSlitGroup.add(laserMountPost, laserRiderClamp);

  const laserBeamLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 2.65, 12),
    new THREE.MeshBasicMaterial({ color: 0x10b981 })
  );
  laserBeamLine.rotation.z = Math.PI / 2;
  laserBeamLine.position.set(-2.5, 1.2, 0);
  const laserBeamHaloMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const laserBeamHalo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 2.65, 14),
    laserBeamHaloMat
  );
  laserBeamHalo.rotation.z = Math.PI / 2;
  laserBeamHalo.position.set(-2.5, 1.2, 0);
  youngSlitGroup.add(laserBeamLine, laserBeamHalo);

  // Coherent diffracted fan cone between slit plate (-1.2) and projection screen (+3.8)
  const diffractionConeMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const diffractionCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 5.0, 24, 1, true),
    diffractionConeMat
  );
  diffractionCone.rotation.z = Math.PI / 2;
  diffractionCone.position.set(1.3, 1.2, 0);
  youngSlitGroup.add(diffractionCone);

  const slitPlateGroup = new THREE.Group();
  slitPlateGroup.position.set(-1.2, 1.2, 0);
  youngSlitGroup.add(slitPlateGroup);

  const slitPlate = new THREE.Mesh(
    new RoundedBoxGeometry(0.12, 1.84, 1.46, 2, 0.02),
    darkFrameMat
  );
  slitPlate.castShadow = true;
  slitPlate.userData = {
    draggableParam: 'slitDistance',
    min: 0.05,
    max: 0.8,
    step: 0.02,
    label: 'Jarak Celah d',
  };
  // Precision brass optical aperture window + dual illuminated vertical micro-slits
  const slitApertureFrame = new THREE.Mesh(
    new RoundedBoxGeometry(0.14, 0.78, 0.62, 2, 0.015),
    brassMat
  );
  slitApertureFrame.userData = slitPlate.userData;
  const slitLineMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const slitLeft = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.52, 0.028), slitLineMat);
  slitLeft.position.set(0, 0, -0.09);
  const slitRight = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.52, 0.028), slitLineMat);
  slitRight.position.set(0, 0, 0.09);

  // Precision Brass Micrometer Adjustment Drum mounted atop slit plate (rotates as slit spacing d changes)
  const slitMicroCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.095, 0.18, 16),
    brushedSteelMat
  );
  slitMicroCollar.position.set(0, 1.0, 0);
  const slitMicrometerDrum = new THREE.Group();
  slitMicrometerDrum.position.set(0, 1.18, 0);
  const microThimble = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.24, 20),
    brassMat
  );
  const microIndexPin = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.04, 0.04),
    darkFrameMat
  );
  microIndexPin.position.set(0.06, 0.04, 0);
  slitMicrometerDrum.add(microThimble, microIndexPin);
  slitPlateGroup.add(slitPlate, slitApertureFrame, slitLeft, slitRight, slitMicroCollar, slitMicrometerDrum);

  // 3D Volumetric Dual-Source Huygens Wavefront Interference Arcs propagating from S1 & S2
  const HUYGENS_RINGS_PER_SLIT = 6;
  const huygensArcGeo = new THREE.TorusGeometry(1.0, 0.015, 8, 36, Math.PI * 0.54);
  const huygensArcsS1: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  const huygensArcsS2: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  for (let i = 0; i < HUYGENS_RINGS_PER_SLIT; i++) {
    const mat1 = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const arc1 = new THREE.Mesh(huygensArcGeo, mat1);
    arc1.rotation.x = Math.PI / 2;
    arc1.rotation.z = -Math.PI * 0.27;
    youngSlitGroup.add(arc1);
    huygensArcsS1.push({ mesh: arc1, mat: mat1 });

    const mat2 = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const arc2 = new THREE.Mesh(huygensArcGeo, mat2);
    arc2.rotation.x = Math.PI / 2;
    arc2.rotation.z = -Math.PI * 0.27;
    youngSlitGroup.add(arc2);
    huygensArcsS2.push({ mesh: arc2, mat: mat2 });
  }

  const slitMountPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.14, 0.28, 16),
    brushedSteelMat
  );
  slitMountPost.position.set(0, -0.98, 0);
  const slitRiderBase = new THREE.Mesh(
    new RoundedBoxGeometry(0.46, 0.18, 0.86, 2, 0.02),
    darkFrameMat
  );
  slitRiderBase.position.set(0, -1.02, 0);
  slitPlateGroup.add(slitMountPost, slitRiderBase);

  // Grounded Benchtop Optical Fringe & Spectrometer OLED Console (front-left on open bench)
  const youngConsoleGroup = new THREE.Group();
  youngConsoleGroup.position.set(-2.35, 0.0, 1.88);
  youngConsoleGroup.rotation.y = 0.26;
  const youngConsoleChassis = new THREE.Mesh(
    new RoundedBoxGeometry(1.78, 0.96, 0.52, 2, 0.04),
    darkFrameMat
  );
  youngConsoleChassis.position.y = 0.48;
  youngConsoleChassis.castShadow = true;
  youngConsoleChassis.receiveShadow = true;
  const youngConsoleTrim = new THREE.Mesh(
    new THREE.BoxGeometry(1.82, 0.05, 0.56),
    brassMat
  );
  youngConsoleTrim.position.y = 0.97;
  youngConsoleGroup.add(youngConsoleChassis, youngConsoleTrim);

  const youngConsoleTex = createInstrumentPanelTexture({
    title: 'INTERFEROMETER YOUNG',
    primaryText: 'Δy 3.19 mm',
    secondaryText: '532nm · d 0.25 · L 1.5m',
    accentHex: '#10b981',
  });
  disposableTextures.push(youngConsoleTex);
  if (youngConsoleTex) {
    const youngScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.74),
      new THREE.MeshBasicMaterial({ map: youngConsoleTex })
    );
    youngScreen.position.set(0, 0.5, 0.268);
    youngConsoleGroup.add(youngScreen);
  }
  youngSlitGroup.add(youngConsoleGroup);

  const screenCarrier = new THREE.Group();
  screenCarrier.position.set(3.8, 1.4, 0);
  youngSlitGroup.add(screenCarrier);

  const fringeCanvas = document.createElement('canvas');
  fringeCanvas.width = 512;
  fringeCanvas.height = 256;
  const fringeTexture = new THREE.CanvasTexture(fringeCanvas);
  fringeTexture.colorSpace = THREE.SRGBColorSpace;

  const projScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.45),
    new THREE.MeshBasicMaterial({ map: fringeTexture, side: THREE.DoubleSide })
  );
  projScreen.rotation.y = -Math.PI / 2;
  projScreen.userData = {
    draggableParam: 'screenDistance',
    min: 0.5,
    max: 3.0,
    step: 0.1,
    label: 'Jarak Layar L',
  };
  const projScreenFrame = new THREE.Mesh(
    new RoundedBoxGeometry(0.1, 1.62, 2.78, 2, 0.02),
    darkFrameMat
  );
  projScreenFrame.position.set(0.06, 0, 0);
  projScreenFrame.userData = projScreen.userData;
  const screenMountPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.16, 0.52, 16),
    brushedSteelMat
  );
  screenMountPost.position.set(0.04, -1.04, 0);
  const screenRiderBase = new THREE.Mesh(
    new RoundedBoxGeometry(0.52, 0.18, 0.86, 2, 0.02),
    darkFrameMat
  );
  screenRiderBase.position.set(0.04, -1.22, 0);
  screenCarrier.add(projScreen, projScreenFrame, screenMountPost, screenRiderBase);

  // =========================================================
  // 4. PHOTOELECTRIC PLANCK 3D GROUP
  // =========================================================
  const photoelectricGroup = new THREE.Group();
  scene.add(photoelectricGroup);

  const peBase = new THREE.Mesh(
    new RoundedBoxGeometry(8.2, 0.22, 4.2, 3, 0.04),
    darkFrameMat
  );
  peBase.position.set(0, 0.11, 0);
  peBase.receiveShadow = true;
  photoelectricGroup.add(peBase);

  const peCradleLeft = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.48, 1.25, 2, 0.03),
    darkFrameMat
  );
  peCradleLeft.position.set(-1.1, 0.42, 0);
  const peCradleRight = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.48, 1.25, 2, 0.03),
    darkFrameMat
  );
  peCradleRight.position.set(1.1, 0.42, 0);
  photoelectricGroup.add(peCradleLeft, peCradleRight);

  const peBulb = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 2.8, 32, 1, true), glassCylMat);
  peBulb.rotation.z = Math.PI / 2;
  peBulb.position.set(0, 1.6, 0);
  photoelectricGroup.add(peBulb);

  // Hemispherical quartz vacuum phototube domes & machined end-caps
  const peDomeLeft = new THREE.Mesh(
    new THREE.SphereGeometry(1.16, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    glassCylMat
  );
  peDomeLeft.rotation.z = Math.PI / 2;
  peDomeLeft.position.set(-1.4, 1.6, 0);
  const peDomeRight = new THREE.Mesh(
    new THREE.SphereGeometry(1.16, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    glassCylMat
  );
  peDomeRight.rotation.z = -Math.PI / 2;
  peDomeRight.position.set(1.4, 1.6, 0);
  const peCapLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.24, 20), brassMat);
  peCapLeft.rotation.z = Math.PI / 2;
  peCapLeft.position.set(-2.52, 1.6, 0);
  const peCapRight = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.24, 20), brassMat);
  peCapRight.rotation.z = Math.PI / 2;
  peCapRight.position.set(2.52, 1.6, 0);
  photoelectricGroup.add(peDomeLeft, peDomeRight, peCapLeft, peCapRight);

  const peCathode = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.88, 0.06, 24, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.15 })
  );
  peCathode.rotation.x = Math.PI / 2;
  peCathode.position.set(-1.1, 1.6, 0);
  peCathode.userData = {
    draggableParam: 'targetMetalWorkFunction',
    min: 2.0,
    max: 5.5,
    step: 0.1,
    label: 'Fungsi Kerja W (eV)',
  };
  const peCathodeStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.35, 12),
    brushedSteelMat
  );
  peCathodeStem.rotation.z = Math.PI / 2;
  peCathodeStem.position.set(-1.82, 1.6, 0);
  photoelectricGroup.add(peCathode, peCathodeStem);

  // Grounded UV Monochromator Lamp Housing on Articulated Stand at top-left
  const uvStandRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.09, 3.3, 16),
    brushedSteelMat
  );
  uvStandRod.position.set(-3.1, 1.75, 0);
  const uvLampHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.95, 22),
    darkFrameMat
  );
  uvLampHousing.position.set(-2.58, 3.22, 0);
  uvLampHousing.rotation.z = -0.65;
  const uvLampLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.1, 20),
    new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: 0x8b5cf6,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    })
  );
  uvLampLens.position.set(-2.3, 2.86, 0);
  uvLampLens.rotation.z = -0.65;
  photoelectricGroup.add(uvStandRod, uvLampHousing, uvLampLens);

  // UV / Monochromatic Incident Photon Beam Cone illuminating Cathode from top-left
  const peIncidentBeamMat = new THREE.MeshBasicMaterial({
    color: 0x8b5cf6,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const peIncidentBeam = new THREE.Mesh(
    new THREE.ConeGeometry(0.68, 2.15, 20, 1, true),
    peIncidentBeamMat
  );
  peIncidentBeam.position.set(-1.75, 2.35, 0);
  peIncidentBeam.rotation.z = -0.65;
  photoelectricGroup.add(peIncidentBeam);

  const peAnode = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 12, 28), brassMat);
  peAnode.rotation.y = Math.PI / 2;
  peAnode.position.set(1.1, 1.6, 0);
  peAnode.userData = {
    draggableParam: 'stoppingPotential',
    min: 0,
    max: 5.0,
    step: 0.1,
    label: 'Potensial Penghenti V₀',
  };
  const peAnodeStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.35, 12),
    brassMat
  );
  peAnodeStem.rotation.z = Math.PI / 2;
  peAnodeStem.position.set(1.82, 1.6, 0);
  photoelectricGroup.add(peAnode, peAnodeStem);

  // Grounded Digital Picoammeter & Stopping-Potential Console wired to phototube
  const peMeterConsole = new THREE.Mesh(
    new RoundedBoxGeometry(1.85, 0.92, 1.1, 3, 0.04),
    darkFrameMat
  );
  peMeterConsole.position.set(2.6, 0.65, 1.15);
  peMeterConsole.castShadow = true;
  const peMeterTex = createInstrumentPanelTexture({
    title: 'PICOAMMETER & V₀',
    primaryText: 'V₀ = 1.50 V',
    secondaryText: 'Ek = 0.80 eV',
    accentHex: '#38bdf8',
  });
  disposableTextures.push(peMeterTex);
  if (peMeterTex) {
    const peScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 0.62),
      new THREE.MeshBasicMaterial({ map: peMeterTex })
    );
    peScreen.position.set(0, 0.08, 0.56);
    peMeterConsole.add(peScreen);
  }
  photoelectricGroup.add(peMeterConsole);

  const PE_PARTICLES_COUNT = 30;
  const peParticleGeo = new THREE.SphereGeometry(0.06, 10, 10);
  const peParticleMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const peParticlePool = createInstancedParticlePool(
    PE_PARTICLES_COUNT,
    peParticleGeo,
    peParticleMat,
    photoelectricGroup
  );
  peParticlePool.mesh.frustumCulled = false;

  // Incident monochromatic photon wave-packets streaming from UV monochromator lens to cathode
  const PE_PHOTONS_COUNT = 10;
  const pePhotonMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
  const pePhotonPool = createInstancedParticlePool(
    PE_PHOTONS_COUNT,
    new THREE.SphereGeometry(0.055, 10, 10),
    pePhotonMat,
    photoelectricGroup
  );
  pePhotonPool.mesh.frustumCulled = false;

  // =========================================================
  // 5. 1D COLLISION MOMENTUM 3D GROUP (AIR-TRACK GLIDER CARTS)
  // =========================================================
  const collisionGroup = new THREE.Group();
  scene.add(collisionGroup);

  const airTrackRail = new THREE.Mesh(
    new RoundedBoxGeometry(11.4, 0.28, 1.85, 3, 0.03),
    darkFrameMat
  );
  airTrackRail.position.set(0, 0.14, 0);
  airTrackRail.receiveShadow = true;
  collisionGroup.add(airTrackRail);

  const airTrackRidge = new THREE.Mesh(
    new RoundedBoxGeometry(11.3, 0.12, 0.72, 2, 0.02),
    brushedSteelMat
  );
  airTrackRidge.position.set(0, 0.32, 0);
  airTrackRidge.receiveShadow = true;
  collisionGroup.add(airTrackRidge);

  // Air blower compressor unit + hose at left end of air-track + dual U-shaped IR Photogate arches
  const airBlowerUnit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.64, 0.92, 24),
    darkFrameMat
  );
  airBlowerUnit.position.set(-5.85, 0.52, -0.85);
  airBlowerUnit.castShadow = true;
  const airHoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.85, 0.72, -0.35),
    new THREE.Vector3(-5.95, 0.55, 0.0),
    new THREE.Vector3(-5.65, 0.24, 0.0),
  ]);
  const airHose = new THREE.Mesh(
    new THREE.TubeGeometry(airHoseCurve, 18, 0.09, 12, false),
    brushedSteelMat
  );
  collisionGroup.add(airBlowerUnit, airHose);

  [-2.05, 2.05].forEach((gx, idx) => {
    const gateArchGroup = new THREE.Group();
    gateArchGroup.position.set(gx, 0.28, 0);
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), darkFrameMat);
    legF.position.set(0, 0.58, 0.76);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), darkFrameMat);
    legB.position.set(0, 0.58, -0.76);
    const crossBar = new THREE.Mesh(
      new RoundedBoxGeometry(0.24, 0.18, 1.68, 2, 0.02),
      darkFrameMat
    );
    crossBar.position.set(0, 1.18, 0);
    const ledDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 10),
      new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x38bdf8 : 0xf59e0b })
    );
    ledDot.position.set(0, 1.28, 0);
    gateArchGroup.add(legF, legB, crossBar, ledDot);
    collisionGroup.add(gateArchGroup);
  });

  if (airTrackScaleTex) {
    const airTrackRuler = new THREE.Mesh(
      new THREE.PlaneGeometry(10.8, 0.24),
      new THREE.MeshBasicMaterial({
        map: airTrackScaleTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    airTrackRuler.rotation.z = -Math.PI / 2;
    airTrackRuler.position.set(0, 0.15, 0.935);
    collisionGroup.add(airTrackRuler);
  }

  const createAirTrackGliderCart = (
    hullMat: THREE.Material,
    facingSign: 1 | -1,
    draggable: Record<string, unknown>
  ) => {
    const cartGroup = new THREE.Group();

    const hullMesh = new THREE.Mesh(
      new RoundedBoxGeometry(1.18, 0.44, 0.92, 3, 0.045),
      hullMat
    );
    hullMesh.position.set(0, 0.02, 0);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    hullMesh.userData = draggable;
    cartGroup.add(hullMesh);

    const topDeck = new THREE.Mesh(
      new RoundedBoxGeometry(0.86, 0.16, 0.74, 2, 0.025),
      brushedSteelMat
    );
    topDeck.position.set(0, 0.31, 0);
    topDeck.castShadow = true;
    topDeck.userData = draggable;
    const flagFin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.05), darkFrameMat);
    flagFin.position.set(0, 0.52, 0);
    cartGroup.add(topDeck, flagFin);

    const skirtGeo = new THREE.BoxGeometry(1.16, 0.16, 0.09);
    const skirtFront = new THREE.Mesh(skirtGeo, darkFrameMat);
    skirtFront.position.set(0, -0.22, 0.41);
    const skirtBack = new THREE.Mesh(skirtGeo, darkFrameMat);
    skirtBack.position.set(0, -0.22, -0.41);
    cartGroup.add(skirtFront, skirtBack);

    const bumperStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.24, 14),
      brushedSteelMat
    );
    bumperStem.rotation.z = Math.PI / 2;
    bumperStem.position.set(facingSign * 0.68, 0.02, 0);

    const bumperCoil = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.032, 10, 20),
      brassMat
    );
    bumperCoil.rotation.y = Math.PI / 2;
    bumperCoil.position.set(facingSign * 0.68, 0.02, 0);

    const bumperPlate = new THREE.Mesh(
      new RoundedBoxGeometry(0.06, 0.32, 0.62, 2, 0.015),
      brushedSteelMat
    );
    bumperPlate.position.set(facingSign * 0.81, 0.02, 0);
    bumperPlate.castShadow = true;
    cartGroup.add(bumperStem, bumperCoil, bumperPlate);

    return cartGroup;
  };

  const cart1Mesh = createAirTrackGliderCart(primaryMassMat, 1, {
    draggableParam: 'initialVelocity',
    min: 1,
    max: 30,
    step: 1,
    label: 'Kecepatan Awal v₁',
  });
  cart1Mesh.position.set(-3.2, 0.62, 0);
  collisionGroup.add(cart1Mesh);

  const cart2Mesh = createAirTrackGliderCart(brassMat, -1, {
    draggableParam: 'collisionMass2',
    min: 0.5,
    max: 25,
    step: 0.5,
    label: 'Massa Benda m₂',
  });
  cart2Mesh.position.set(2.4, 0.62, 0);
  collisionGroup.add(cart2Mesh);

  // Impact Shockwave Ring at collision center
  const shockwaveRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const shockwaveRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.48, 32),
    shockwaveRingMat
  );
  shockwaveRing.position.set(0, 0.72, 0);
  shockwaveRing.rotation.y = Math.PI / 2;
  shockwaveRing.visible = false;
  collisionGroup.add(shockwaveRing);

  // Thermal energy dissipation glow orb at impact point when restitution e < 1 (inelastic heat loss)
  const impactHeatMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const impactHeatOrb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 16), impactHeatMat);
  impactHeatOrb.position.set(0, 0.62, 0);
  impactHeatOrb.visible = false;
  collisionGroup.add(impactHeatOrb);

  const collVec1 = createVectorArrowGroup(0x38bdf8);
  const collVec2 = createVectorArrowGroup(0xf59e0b);
  collisionGroup.add(collVec1, collVec2);

  // =========================================================
  // 6. UNIVERSAL GRAVITY & ORBITAL MECHANICS 3D GROUP
  // =========================================================
  const orbitalGroup = new THREE.Group();
  scene.add(orbitalGroup);

  const orbitalPlanetTex = createPlanetSurfaceTexture({
    baseHex: '#0284c7',
    accentHex: '#22c55e',
    style: 'terrestrial',
  });
  const orbitalPbrMaps = createTerrestrialPbrMaps();
  disposableTextures.push(orbitalPlanetTex);
  if (orbitalPbrMaps) {
    disposableTextures.push(orbitalPbrMaps.roughnessMap, orbitalPbrMaps.bumpMap);
  }
  const centralPlanetMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: orbitalPlanetTex ?? null,
    roughnessMap: orbitalPbrMaps?.roughnessMap ?? null,
    bumpMap: orbitalPbrMaps?.bumpMap ?? null,
    bumpScale: 0.032,
    roughness: 0.8,
    metalness: 0.08,
  });
  const centralPlanetBody = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 44, 44),
    centralPlanetMat
  );
  centralPlanetBody.position.set(0, 2.2, 0);
  centralPlanetBody.castShadow = true;
  centralPlanetBody.name = 'Planet Primer (Massa M₁)';
  centralPlanetBody.userData = {
    draggableParam: 'mass',
    min: 1,
    max: 50,
    step: 1,
    label: 'Massa Primer M₁',
  };
  const planetAtmoHalo = new THREE.Mesh(
    new THREE.SphereGeometry(1.27, 36, 36),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.18,
      side: THREE.BackSide,
      depthWrite: false,
    })
  );
  const planetCloudShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.185, 32, 32),
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.16,
      roughness: 0.9,
      depthWrite: false,
    })
  );
  centralPlanetBody.add(planetAtmoHalo, planetCloudShell);
  orbitalGroup.add(centralPlanetBody);

  // 3D Gravitational Potential Well Funnel Grid V(r) = -G*M/r + Concentric Equipotential Rings
  const wellPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const r = 0.7 + u * 4.8;
    const y = 2.0 - 1.58 / Math.pow(r, 0.75);
    wellPts.push(new THREE.Vector2(r, y));
  }
  const gravityWellFunnel = new THREE.Mesh(
    new THREE.LatheGeometry(wellPts, 36),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    })
  );
  orbitalGroup.add(gravityWellFunnel);

  // Equipotential altitude guide rings
  const equipotMat = new THREE.MeshBasicMaterial({
    color: 0x64748b,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
  });
  [2.2, 3.2, 4.2, 5.2].forEach((rEq) => {
    const eqRing = new THREE.Mesh(new THREE.RingGeometry(rEq - 0.015, rEq + 0.015, 64), equipotMat);
    eqRing.rotation.x = -Math.PI / 2;
    eqRing.position.y = 2.18;
    orbitalGroup.add(eqRing);
  });

  // Multi-Part Deep-Space Observatory Satellite (Gold MLI octagonal bus, dual solar wing arrays, dish + feed horn, thruster, nav LED)
  const satelliteBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 8), brassMat);
  satelliteBody.position.set(3.8, 2.2, 0);
  satelliteBody.castShadow = true;
  satelliteBody.name = 'Satelit Observatorium (Massa m₂)';
  satelliteBody.userData = {
    draggableParam: 'separationDistance',
    min: 2,
    max: 30,
    step: 0.5,
    label: 'Jarak Pisah r',
  };
  const solarPanelMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x1e40af,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.68,
  });
  const solarBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.35, 8), brushedSteelMat);
  solarBoom.rotation.x = Math.PI / 2;
  const solarWingLeft = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.028, 0.94), solarPanelMat);
  solarWingLeft.position.set(0, 0, -0.76);
  solarWingLeft.userData = satelliteBody.userData;
  const solarWingRight = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.028, 0.94), solarPanelMat);
  solarWingRight.position.set(0, 0, 0.76);
  solarWingRight.userData = satelliteBody.userData;
  const satDish = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 18, 1, true), brushedSteelMat);
  satDish.rotation.z = Math.PI / 2;
  satDish.position.set(-0.34, 0, 0);
  const satFeedHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), brassMat);
  satFeedHorn.rotation.z = Math.PI / 2;
  satFeedHorn.position.set(-0.42, 0, 0);
  const satThruster = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 12), darkFrameMat);
  satThruster.rotation.z = -Math.PI / 2;
  satThruster.position.set(0.3, 0, 0);
  const satNavLedMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.5,
  });
  const satNavLed = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), satNavLedMat);
  satNavLed.position.set(0, 0.25, 0);
  satelliteBody.add(solarBoom, solarWingLeft, solarWingRight, satDish, satFeedHorn, satThruster, satNavLed);
  orbitalGroup.add(satelliteBody);

  const orbitRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(3.75, 3.83, 72),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
    })
  );
  orbitRingMesh.rotation.x = -Math.PI / 2;
  orbitRingMesh.position.set(0, 2.2, 0);
  orbitalGroup.add(orbitRingMesh);

  // Glowing Orbital Trajectory Wake Trail behind satellite
  const ORBIT_TRAIL_PTS = 36;
  const orbitTrailPos = new Float32Array(ORBIT_TRAIL_PTS * 3);
  const orbitTrailGeo = new THREE.BufferGeometry();
  orbitTrailGeo.setAttribute('position', new THREE.BufferAttribute(orbitTrailPos, 3));
  const orbitTrailLine = new THREE.Line(
    orbitTrailGeo,
    new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.88 })
  );
  orbitalGroup.add(orbitTrailLine);

  // Orbital Telemetry OLED Console (front-right benchtop stand, clear of HUD drawer)
  const orbitalConsole = new THREE.Group();
  orbitalConsole.position.set(2.25, 0.14, 2.45);
  orbitalConsole.rotation.y = -0.32;
  const orbConBody = new THREE.Mesh(new RoundedBoxGeometry(1.92, 1.04, 0.52, 3, 0.04), darkFrameMat);
  orbConBody.position.y = 0.52;
  orbConBody.castShadow = true;
  orbitalConsole.add(orbConBody);
  const orbitalScreenTex = createInstrumentPanelTexture({
    title: 'ORBITAL TELEMETRY',
    primaryText: 'r = 5.0 m',
    secondaryText: 'Fg = 0.00 N · M₁ = 10 kg',
    accentHex: '#38bdf8',
  });
  disposableTextures.push(orbitalScreenTex);
  if (orbitalScreenTex) {
    const orbScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.74, 0.8),
      new THREE.MeshBasicMaterial({ map: orbitalScreenTex })
    );
    orbScreen.position.set(0, 0.55, 0.268);
    orbitalConsole.add(orbScreen);
  }
  orbitalGroup.add(orbitalConsole);
  let lastOrbitalPanelKey = '';

  const gravVec1 = createVectorArrowGroup(0x10b981);
  const gravVec2 = createVectorArrowGroup(0xf43f5e);
  orbitalGroup.add(gravVec1, gravVec2);

  // =========================================================
  // 7. LIVE 3D MECHANICAL ENERGY COLUMN HUD (Ek / Ep / Etot)
  // =========================================================
  const energyWidgetGroup = new THREE.Group();
  energyWidgetGroup.position.set(3.55, 0.15, -2.05);
  scene.add(energyWidgetGroup);

  const energyPedestal = new THREE.Mesh(
    new RoundedBoxGeometry(1.65, 0.14, 0.72, 2, 0.03),
    darkFrameMat
  );
  energyWidgetGroup.add(energyPedestal);

  const createEnergyBar = (xOffset: number, colorHex: number) => {
    const barMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.3,
    });
    const barGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.8, 18);
    barGeo.translate(0, 0.9, 0);
    const barMesh = new THREE.Mesh(barGeo, barMat);
    barMesh.position.set(xOffset, 0.08, 0);
    energyWidgetGroup.add(barMesh);
    return barMesh;
  };

  const ekBarMesh = createEnergyBar(-0.48, 0x38bdf8); // Kinetic Energy (Cyan)
  const epBarMesh = createEnergyBar(0, 0xf59e0b); // Potential Energy (Amber)
  const etotBarMesh = createEnergyBar(0.48, 0x10b981); // Total Energy (Emerald)

  // =========================================================
  // 8. MELDE STANDING WAVE RESONANCE 3D GROUP (VOLUMETRIC RIBBON & SLOTTED WEIGHTS)
  // =========================================================
  const meldeGroup = new THREE.Group();
  scene.add(meldeGroup);

  const meldeBench = new THREE.Mesh(
    new RoundedBoxGeometry(10.8, 0.22, 1.55, 3, 0.04),
    darkFrameMat
  );
  meldeBench.position.set(0, 0.11, 0);
  meldeBench.receiveShadow = true;
  meldeGroup.add(meldeBench);

  if (airTrackScaleTex) {
    const meldeRuler = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 0.38),
      new THREE.MeshBasicMaterial({
        map: airTrackScaleTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    meldeRuler.rotation.x = -Math.PI / 2;
    meldeRuler.rotation.z = -Math.PI / 2;
    meldeRuler.position.set(0, 0.226, 0.5);
    meldeGroup.add(meldeRuler);
  }

  // Electromagnetic Melde Vibrator Assembly on left (-4.35) with copper coil & binding posts
  const vibratorHousing = new THREE.Mesh(
    new RoundedBoxGeometry(1.26, 1.38, 1.18, 3, 0.04),
    darkFrameMat
  );
  vibratorHousing.position.set(-4.35, 0.91, 0);
  vibratorHousing.castShadow = true;
  vibratorHousing.name = 'Generator Vibrator Elektromagnetik Melde';
  vibratorHousing.userData = {
    draggableParam: 'waveFrequency',
    min: 10,
    max: 120,
    step: 1,
    label: 'Frekuensi Vibrator f (Hz)',
  };
  meldeGroup.add(vibratorHousing);

  // Visible wound copper electromagnet coil core & twin binding posts on top of vibrator
  const meldeCopperCoilMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    metalness: 0.85,
    roughness: 0.22,
  });
  const vibratorCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 22), meldeCopperCoilMat);
  vibratorCoil.position.set(-3.98, 1.38, 0);
  const redPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.18, 14),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32 })
  );
  redPost.position.set(-4.68, 1.66, 0.28);
  const blackPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.18, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
  );
  blackPost.position.set(-4.68, 1.66, -0.28);
  const meldeResLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.5,
  });
  const meldeResLed = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14), meldeResLedMat);
  meldeResLed.position.set(-4.35, 1.44, 0.6);
  meldeGroup.add(vibratorCoil, redPost, blackPost, meldeResLed);

  const meldeScreenTex = createInstrumentPanelTexture({
    title: 'MELDE GENERATOR',
    primaryText: '50.0 Hz',
    secondaryText: 'n = 2.0 perut',
    accentHex: '#38bdf8',
  });
  disposableTextures.push(meldeScreenTex);
  if (meldeScreenTex) {
    const meldeScreenPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.02, 0.52),
      new THREE.MeshBasicMaterial({ map: meldeScreenTex })
    );
    meldeScreenPlane.position.set(-4.35, 0.96, 0.6);
    meldeGroup.add(meldeScreenPlane);
  }

  const vibratorProng = new THREE.Mesh(
    new RoundedBoxGeometry(0.62, 0.075, 0.12, 2, 0.02),
    brushedSteelMat
  );
  vibratorProng.position.set(-3.58, 1.35, 0);
  vibratorProng.userData = vibratorHousing.userData;
  meldeGroup.add(vibratorProng);

  // Pulley assembly carrier on right (moves with stringLength)
  const meldePulleyCarrier = new THREE.Group();
  meldePulleyCarrier.position.set(3.6, 0.22, 0);
  meldeGroup.add(meldePulleyCarrier);

  const pulleyBracket = new THREE.Mesh(
    new RoundedBoxGeometry(0.34, 1.28, 0.46, 2, 0.03),
    brushedSteelMat
  );
  pulleyBracket.position.set(0, 0.64, 0);
  pulleyBracket.userData = {
    draggableParam: 'stringLength',
    min: 0.5,
    max: 2.5,
    step: 0.05,
    label: 'Panjang Dawai L (m)',
  };
  const pulleyWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 28), brassMat);
  pulleyWheel.rotation.x = Math.PI / 2;
  pulleyWheel.position.set(0.24, 1.13, 0);
  pulleyWheel.userData = pulleyBracket.userData;
  const pulleyGroove = new THREE.Mesh(
    new THREE.TorusGeometry(0.31, 0.025, 10, 28),
    darkFrameMat
  );
  pulleyGroove.position.set(0.24, 1.13, 0);
  meldePulleyCarrier.add(pulleyBracket, pulleyWheel, pulleyGroove);

  const verticalDropCord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 1.0, 10),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  verticalDropCord.position.set(0.56, 0.65, 0);
  meldePulleyCarrier.add(verticalDropCord);

  // Dynamically stacked slotted brass calibration weights on a hanger rod
  const meldeHangingMass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.32, 0.09, 24),
    brassMat
  );
  meldeHangingMass.position.set(0.56, 0.06, 0);
  meldeHangingMass.castShadow = true;
  meldeHangingMass.name = 'Beban Kalibrasi Kuningan m (kg)';
  meldeHangingMass.userData = {
    draggableParam: 'mass',
    min: 0.05,
    max: 1.5,
    step: 0.05,
    label: 'Massa Beban m (kg)',
  };
  const hangerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.68, 12), brushedSteelMat);
  hangerRod.position.y = 0.34;
  meldeHangingMass.add(hangerRod);
  const slottedWeightDisks: THREE.Mesh[] = [];
  for (let d = 0; d < 6; d++) {
    const disk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 0.075, 22),
      d % 2 === 0 ? brassMat : brushedSteelMat
    );
    disk.position.y = 0.09 + d * 0.082;
    disk.castShadow = true;
    disk.userData = meldeHangingMass.userData;
    meldeHangingMass.add(disk);
    slottedWeightDisks.push(disk);
  }
  meldePulleyCarrier.add(meldeHangingMass);

  const meldeTensionArrow = createVectorArrowGroup(0xf43f5e);
  meldeGroup.add(meldeTensionArrow);

  // 81-sample volumetric standing wave string + translucent glowing harmonic envelope ribbon!
  const MELDE_SAMPLES = 81;
  const MELDE_SEGS = MELDE_SAMPLES - 1;
  const meldeStringSegGeo = new THREE.CylinderGeometry(0.026, 0.026, 1.0, 8);
  meldeStringSegGeo.rotateZ(Math.PI / 2);
  const meldeStringSegMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const meldeStringInst = new THREE.InstancedMesh(meldeStringSegGeo, meldeStringSegMat, MELDE_SEGS);
  meldeGroup.add(meldeStringInst);
  const _meldeDummy = new THREE.Object3D();

  // Translucent persistence-of-vision harmonic envelope ribbon mesh (fills between upper & lower crests!)
  const envRibbonPositions = new Float32Array(MELDE_SAMPLES * 2 * 3);
  const envRibbonIndices: number[] = [];
  for (let i = 0; i < MELDE_SEGS; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    envRibbonIndices.push(a, b, c, b, d, c);
  }
  const meldeEnvRibbonGeo = new THREE.BufferGeometry();
  meldeEnvRibbonGeo.setAttribute('position', new THREE.BufferAttribute(envRibbonPositions, 3));
  meldeEnvRibbonGeo.setIndex(envRibbonIndices);
  const meldeEnvRibbonMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const meldeEnvRibbonMesh = new THREE.Mesh(meldeEnvRibbonGeo, meldeEnvRibbonMat);
  meldeGroup.add(meldeEnvRibbonMesh);

  // Crisp upper & lower envelope boundary curves
  const meldeEnvUpPos = new Float32Array(MELDE_SAMPLES * 3);
  const meldeEnvLowPos = new Float32Array(MELDE_SAMPLES * 3);
  const meldeEnvUpGeo = new THREE.BufferGeometry();
  meldeEnvUpGeo.setAttribute('position', new THREE.BufferAttribute(meldeEnvUpPos, 3));
  const meldeEnvUpLine = new THREE.Line(
    meldeEnvUpGeo,
    new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.72 })
  );
  const meldeEnvLowGeo = new THREE.BufferGeometry();
  meldeEnvLowGeo.setAttribute('position', new THREE.BufferAttribute(meldeEnvLowPos, 3));
  const meldeEnvLowLine = new THREE.Line(
    meldeEnvLowGeo,
    new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.72 })
  );
  meldeGroup.add(meldeEnvUpLine, meldeEnvLowLine);

  // Node (rose spheres) & Antinode (emerald spheres) markers
  const MAX_MELDE_MARKERS = 16;
  const meldeNodePool = createInstancedParticlePool(
    MAX_MELDE_MARKERS,
    new THREE.SphereGeometry(0.072, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
    meldeGroup
  );
  const meldeAntinodePool = createInstancedParticlePool(
    MAX_MELDE_MARKERS,
    new THREE.SphereGeometry(0.08, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0x10b981 }),
    meldeGroup
  );

  // =========================================================
  // 8. FARADAY-LENZ ELECTROMAGNETIC INDUCTION 3D GROUP
  // =========================================================
  const faradayGroup = new THREE.Group();
  faradayGroup.visible = false;
  scene.add(faradayGroup);

  const faradayBase = new THREE.Mesh(
    new RoundedBoxGeometry(8.6, 0.28, 3.4, 3, 0.04),
    darkFrameMat
  );
  faradayBase.position.set(0, 0.14, 0);
  faradayBase.receiveShadow = true;
  faradayGroup.add(faradayBase);

  // Solenoid acrylic bobbin + end flanges centered at (-0.65, 1.48, 0)
  const solenoidPedestal = new THREE.Mesh(
    new RoundedBoxGeometry(2.6, 0.68, 1.35, 2, 0.025),
    darkFrameMat
  );
  solenoidPedestal.position.set(-0.65, 0.62, 0);
  solenoidPedestal.castShadow = true;
  faradayGroup.add(solenoidPedestal);

  const bobbinTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 2.24, 28, 1, true),
    glassCylMat
  );
  bobbinTube.rotation.z = Math.PI / 2;
  bobbinTube.position.set(-0.65, 1.48, 0);
  bobbinTube.name = 'Solenoida Induksi Faraday (N Lilitan)';
  bobbinTube.userData = {
    draggableParam: 'coilTurnsN',
    min: 20,
    max: 400,
    step: 10,
    label: 'Jumlah Lilitan (N)',
  };
  faradayGroup.add(bobbinTube);

  const faradayFlanges: THREE.Mesh[] = [];
  [-1.76, 0.46].forEach((fx) => {
    const flange = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.94, 32),
      new THREE.MeshStandardMaterial({ color: 0x334155, side: THREE.DoubleSide, roughness: 0.45 })
    );
    flange.rotation.y = Math.PI / 2;
    flange.position.set(fx, 1.48, 0);
    faradayGroup.add(flange);
    faradayFlanges.push(flange);
  });

  const copperCoilMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.88,
    roughness: 0.22,
    emissive: 0x78350f,
    emissiveIntensity: 0.15,
  });
  const MAX_FARADAY_COILS = 26;
  const coilRingGeo = new THREE.TorusGeometry(0.7, 0.044, 12, 32);
  coilRingGeo.rotateY(Math.PI / 2);
  const faradayCoilRings: THREE.Mesh[] = [];
  for (let i = 0; i < MAX_FARADAY_COILS; i++) {
    const ring = new THREE.Mesh(coilRingGeo, copperCoilMat);
    ring.position.set(-1.66 + (i / (MAX_FARADAY_COILS - 1)) * 2.02, 1.48, 0);
    ring.castShadow = true;
    ring.userData = bobbinTube.userData;
    faradayGroup.add(ring);
    faradayCoilRings.push(ring);
  }

  // Linear actuator stand + reciprocating Neodymium N-S bar magnet
  const actuatorBox = new THREE.Mesh(
    new RoundedBoxGeometry(1.05, 0.95, 1.2, 2, 0.03),
    darkFrameMat
  );
  actuatorBox.position.set(-3.55, 0.75, 0);
  actuatorBox.castShadow = true;
  actuatorBox.name = 'Aktuator Osilator Magnet Neodymium';
  actuatorBox.userData = {
    draggableParam: 'magnetOscillationHz',
    min: 0.2,
    max: 4.0,
    step: 0.1,
    label: 'Frekuensi Osilasi (Hz)',
  };
  faradayGroup.add(actuatorBox);

  const actuatorShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.2, 12),
    brushedSteelMat
  );
  actuatorShaft.rotation.z = Math.PI / 2;
  actuatorShaft.position.set(-2.95, 1.48, 0);
  faradayGroup.add(actuatorShaft);

  const magnetAssembly = new THREE.Group();
  magnetAssembly.position.set(-2.15, 1.48, 0);
  faradayGroup.add(magnetAssembly);

  const magnetSouth = new THREE.Mesh(
    new RoundedBoxGeometry(0.72, 0.42, 0.42, 2, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.35, roughness: 0.32 })
  );
  magnetSouth.position.x = -0.36;
  magnetSouth.castShadow = true;
  magnetSouth.name = 'Magnet Batang Neodymium (Kutub S–N)';
  magnetSouth.userData = actuatorBox.userData;

  const magnetNorth = new THREE.Mesh(
    new RoundedBoxGeometry(0.72, 0.42, 0.42, 2, 0.025),
    new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.35, roughness: 0.32 })
  );
  magnetNorth.position.x = 0.36;
  magnetNorth.castShadow = true;
  magnetNorth.name = 'Magnet Batang Neodymium (Kutub S–N)';
  magnetNorth.userData = actuatorBox.userData;
  magnetAssembly.add(magnetSouth, magnetNorth);

  // Magnetic flux lines emerging from North pole
  const fluxLineMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.68,
  });
  const fluxLines: THREE.Line[] = [];
  [-0.22, -0.1, 0, 0.1, 0.22].forEach((offsetY) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.7, offsetY * 0.5, 0),
      new THREE.Vector3(1.15, offsetY * 1.4, 0),
      new THREE.Vector3(1.65, offsetY * 2.2, 0),
    ]);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(18));
    const line = new THREE.Line(lineGeo, fluxLineMat);
    magnetAssembly.add(line);
    fluxLines.push(line);
  });

  // Lenz Law opposing induced B-field arrow above solenoid
  const lenzOpposeArrow = createVectorArrowGroup(0xf59e0b);
  lenzOpposeArrow.visible = false;
  faradayGroup.add(lenzOpposeArrow);

  // Right-side Galvanometer + Load Resistor + Incandescent Filament Bulb
  const faradayGalvoBox = new THREE.Mesh(
    new RoundedBoxGeometry(1.38, 1.32, 0.92, 3, 0.04),
    darkFrameMat
  );
  faradayGalvoBox.position.set(2.25, 0.94, 0.22);
  faradayGalvoBox.castShadow = true;
  faradayGroup.add(faradayGalvoBox);

  const faradayGalvoDialTex = createAnalogGaugeDialTexture({
    min: -10,
    max: 10,
    majorDivisions: 4,
    title: 'GALVANO ±',
    unit: 'V / mA',
  });
  disposableTextures.push(faradayGalvoDialTex);
  const faradayGalvoDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 36),
    new THREE.MeshBasicMaterial({ map: faradayGalvoDialTex ?? undefined })
  );
  faradayGalvoDial.position.set(2.25, 1.02, 0.695);
  faradayGroup.add(faradayGalvoDial);

  const faradayNeedlePivot = new THREE.Group();
  faradayNeedlePivot.position.set(2.25, 1.02, 0.71);
  const faradayNeedleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.36, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e })
  );
  faradayNeedleMesh.position.y = 0.14;
  faradayNeedlePivot.add(faradayNeedleMesh);
  faradayGroup.add(faradayNeedlePivot);

  // Load resistor + incandescent filament bulb on pedestal
  const bulbSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.32, 20),
    brassMat
  );
  bulbSocket.position.set(3.55, 0.44, 0.25);
  bulbSocket.userData = {
    draggableParam: 'loadResistanceOhm',
    min: 2,
    max: 50,
    step: 1,
    label: 'Hambatan Beban R (Ω)',
  };
  const bulbGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 24, 24),
    glassCylMat
  );
  bulbGlass.position.set(3.55, 0.86, 0.25);
  bulbGlass.userData = bulbSocket.userData;

  const bulbFilamentMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });
  const bulbFilament = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.022, 8, 20),
    bulbFilamentMat
  );
  bulbFilament.position.set(3.55, 0.84, 0.25);
  const bulbPointLight = new THREE.PointLight(0xfbbf24, 0, 4.5);
  bulbPointLight.position.set(3.55, 0.9, 0.4);
  faradayGroup.add(bulbSocket, bulbGlass, bulbFilament, bulbPointLight);

  // Connecting copper wire from solenoid to galvanometer & bulb
  const faradayWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.38, 0.78, 0.45),
    new THREE.Vector3(1.1, 0.42, 0.55),
    new THREE.Vector3(1.85, 0.52, 0.45),
    new THREE.Vector3(2.95, 0.42, 0.35),
    new THREE.Vector3(3.55, 0.38, 0.25),
    new THREE.Vector3(2.85, 0.42, -0.35),
    new THREE.Vector3(0.38, 0.78, -0.45),
  ]);
  faradayGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(faradayWireCurve, 36, 0.028, 8, false), copperCoilMat)
  );

  // Live Faraday Oscilloscope Board showing Φ(t) vs ε(t) quadrature + numeric telemetry on grounded steel stanchions
  const faradayOscCanvas = document.createElement('canvas');
  faradayOscCanvas.width = 768;
  faradayOscCanvas.height = 336;
  const faradayOscTex = new THREE.CanvasTexture(faradayOscCanvas);
  faradayOscTex.colorSpace = THREE.SRGBColorSpace;
  faradayOscTex.minFilter = THREE.LinearMipmapLinearFilter;
  faradayOscTex.magFilter = THREE.LinearFilter;
  faradayOscTex.anisotropy = 8;
  disposableTextures.push(faradayOscTex);

  const faradayOscHousing = new THREE.Mesh(
    new RoundedBoxGeometry(3.35, 1.56, 0.16, 2, 0.03),
    darkFrameMat
  );
  faradayOscHousing.position.set(1.05, 2.92, -1.28);
  faradayOscHousing.castShadow = true;
  const faradayOscScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.12, 1.36),
    new THREE.MeshBasicMaterial({ map: faradayOscTex })
  );
  faradayOscScreen.position.set(1.05, 2.92, -1.19);
  // Twin brushed-steel mounting stanchions grounding oscilloscope firmly onto faradayBase (y=0.28 -> y=2.16)
  [0.05, 2.05].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 1.92, 16), brushedSteelMat);
    post.position.set(px, 1.24, -1.28);
    post.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.1, 18), darkFrameMat);
    collar.position.set(px, 0.33, -1.28);
    faradayGroup.add(post, collar);
  });
  faradayGroup.add(faradayOscHousing, faradayOscScreen);

  // =========================================================
  // 9. ARCHIMEDES BUOYANCY, OVERFLOW TANK & HYDROMETER 3D RIG
  // =========================================================
  const archimedesGroup = new THREE.Group();
  scene.add(archimedesGroup);

  const archBasePlate = new THREE.Mesh(
    new RoundedBoxGeometry(8.2, 0.24, 3.6, 3, 0.04),
    darkFrameMat
  );
  archBasePlate.position.set(-0.3, 0.12, 0);
  archBasePlate.receiveShadow = true;
  archimedesGroup.add(archBasePlate);

  // Gantry Support Stand holding Overhead Spring Dynamometer
  const archPillarLeft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.105, 5.1, 18),
    brushedSteelMat
  );
  archPillarLeft.position.set(-2.05, 2.72, -0.55);
  archPillarLeft.castShadow = true;
  const archCrossArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 1.95, 16),
    brushedSteelMat
  );
  archCrossArm.rotation.z = Math.PI / 2;
  archCrossArm.position.set(-1.15, 5.12, -0.55);
  const archHookArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.65, 14),
    brassMat
  );
  archHookArm.rotation.x = Math.PI / 2;
  archHookArm.position.set(-0.45, 5.12, -0.25);
  const archClampCollar = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.28, 0.32, 2, 0.03),
    darkFrameMat
  );
  archClampCollar.position.set(-2.05, 5.12, -0.55);
  archimedesGroup.add(archPillarLeft, archCrossArm, archHookArm, archClampCollar);

  // Spring Dynamometer Tube + Internal Brass Scale + Pointer
  const dynTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 1.25, 22),
    glassCylMat
  );
  dynTube.position.set(-0.45, 4.46, 0);
  dynTube.name = 'Dinamometer Pegas Kalibrasi';
  const dynTopCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.14, 20),
    brassMat
  );
  dynTopCap.position.set(-0.45, 5.1, 0);
  const dynBotCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.16, 0.14, 20),
    brassMat
  );
  dynBotCap.position.set(-0.45, 3.82, 0);
  const dynSpringCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.92, 14),
    brushedSteelMat
  );
  dynSpringCore.position.set(-0.45, 4.48, 0);
  const dynPointerMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const dynPointer = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.03, 10, 24),
    dynPointerMat
  );
  dynPointer.rotation.x = Math.PI / 2;
  dynPointer.position.set(-0.45, 4.45, 0);
  archimedesGroup.add(dynTube, dynTopCap, dynBotCap, dynSpringCore, dynPointer);

  // Suspension wire connecting dynamometer bottom hook to test cylinder
  const archWireMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.2,
  });
  const archWire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 1.0, 10),
    archWireMat
  );
  archWire.position.set(-0.45, 3.2, 0);
  archimedesGroup.add(archWire);

  // Main Borosilicate Overflow Tank (Eureka Vessel) at x = -0.45
  const archTankGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.18, 2.72, 36, 1, true),
    glassCylMat
  );
  archTankGlass.position.set(-0.45, 1.6, 0);
  archTankGlass.name = 'Tangki Bejana Pancuran (Eureka)';
  archTankGlass.userData = {
    draggableParam: 'fluidDensity',
    min: 600,
    max: 2000,
    step: 25,
    label: 'Massa Jenis Fluida ρf',
  };
  const archTankRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.036, 12, 36),
    glassCylMat
  );
  archTankRim.rotation.x = Math.PI / 2;
  archTankRim.position.set(-0.45, 2.96, 0);
  const archTankBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.26, 0.14, 32),
    darkFrameMat
  );
  archTankBase.position.set(-0.45, 0.28, 0);
  const archScaleTex = createGraduatedScaleTexture(5, 'L', 1, {
    width: 128,
    height: 512,
  });
  disposableTextures.push(archScaleTex);
  if (archScaleTex) {
    const archTankScale = new THREE.Mesh(
      new THREE.CylinderGeometry(1.195, 1.195, 2.25, 32, 1, true),
      new THREE.MeshBasicMaterial({
        map: archScaleTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    archTankScale.position.set(-0.45, 1.56, 0);
    archTankScale.rotation.y = -Math.PI * 0.35;
    archimedesGroup.add(archTankScale);
  }
  archimedesGroup.add(archTankGlass, archTankRim, archTankBase);

  // Dynamic Fluid Volume inside Main Tank
  const archFluidMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.44,
    roughness: 0.12,
    metalness: 0.05,
    depthWrite: false,
  });
  const archFluidMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.12, 2.02, 32),
    archFluidMat
  );
  archFluidMesh.position.set(-0.45, 1.36, 0);
  const archMeniscusRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.11, 0.025, 12, 36),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 })
  );
  archMeniscusRing.rotation.x = Math.PI / 2;
  archMeniscusRing.position.set(-0.45, 2.37, 0);
  archimedesGroup.add(archFluidMesh, archMeniscusRing);

  // Side Overflow Spout leading to Catch Beaker (x = 1.65)
  const archSpoutTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.095, 1.12, 16),
    glassCylMat
  );
  archSpoutTube.rotation.z = Math.PI * 0.38;
  archSpoutTube.position.set(1.05, 2.16, 0);
  const archStreamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
  });
  const archOverflowStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.048, 1.2, 12),
    archStreamMat
  );
  archOverflowStream.position.set(1.56, 1.38, 0);
  archimedesGroup.add(archSpoutTube, archOverflowStream);

  // Catch Graduated Beaker measuring Displaced Fluid Volume
  const archCatchGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.64, 1.72, 28, 1, true),
    glassCylMat
  );
  archCatchGlass.position.set(1.75, 1.12, 0);
  archCatchGlass.name = 'Gelas Ukur Fluida Tumpah';
  const archCatchBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.72, 0.1, 28),
    darkFrameMat
  );
  archCatchBase.position.set(1.75, 0.28, 0);
  const archDisplacedFluidGeo = new THREE.CylinderGeometry(0.62, 0.6, 1.0, 24);
  archDisplacedFluidGeo.translate(0, 0.5, 0);
  const archDisplacedFluid = new THREE.Mesh(archDisplacedFluidGeo, archFluidMat);
  archDisplacedFluid.position.set(1.75, 0.33, 0);
  archDisplacedFluid.scale.set(1, 0.3, 1);
  archimedesGroup.add(archCatchGlass, archCatchBase, archDisplacedFluid);

  // Multi-Part Test Cylinder (Archimedes Block)
  const archimedesBlock = new THREE.Group();
  archimedesBlock.position.set(-0.45, 1.85, 0);
  const archBlockMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.65,
    roughness: 0.28,
  });
  const archBlockCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.92, 28),
    archBlockMat
  );
  archBlockCore.castShadow = true;
  archBlockCore.name = 'Silinder Uji Massa Jenis';
  archBlockCore.userData = {
    draggableParam: 'objectDensity',
    min: 250,
    max: 4000,
    step: 50,
    label: 'Massa Jenis Benda ρb',
  };
  const archBlockBand1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.025, 10, 28),
    brassMat
  );
  archBlockBand1.rotation.x = Math.PI / 2;
  archBlockBand1.position.y = 0.24;
  const archBlockBand2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.025, 10, 28),
    brassMat
  );
  archBlockBand2.rotation.x = Math.PI / 2;
  archBlockBand2.position.y = -0.24;
  const archBlockHook = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.026, 10, 20),
    brassMat
  );
  archBlockHook.position.y = 0.54;
  archimedesBlock.add(archBlockCore, archBlockBand1, archBlockBand2, archBlockHook);
  archimedesGroup.add(archimedesBlock);

  // 3D Force Vectors for Archimedes: Weight (rose down), Buoyancy (emerald up), Tension (sky up)
  const archWeightArrow = createVectorArrowGroup(0xf43f5e);
  const archBuoyArrow = createVectorArrowGroup(0x10b981);
  const archTensionArrow = createVectorArrowGroup(0x38bdf8);
  archimedesGroup.add(archWeightArrow, archBuoyArrow, archTensionArrow);

  // Live Digital Hydrostatic & Buoyancy Console (x = -3.15)
  const archConsoleBox = new THREE.Mesh(
    new RoundedBoxGeometry(2.15, 1.36, 0.68, 3, 0.04),
    darkFrameMat
  );
  archConsoleBox.position.set(-3.15, 0.96, 0.15);
  archConsoleBox.rotation.y = 0.24;
  archConsoleBox.castShadow = true;
  const archConsoleTex = createInstrumentPanelTexture({
    title: 'ARCHIMEDES HYDROSTATICS',
    primaryText: 'Fa = 14.7 N · W\' = 11.8 N',
    secondaryText: 'Tercelup 100% · Ph = 7.85 kPa',
    accentHex: '#38bdf8',
    width: 320,
    height: 160,
  });
  disposableTextures.push(archConsoleTex);
  const archConsoleScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.92, 1.06),
    new THREE.MeshBasicMaterial({ map: archConsoleTex ?? undefined })
  );
  archConsoleScreen.position.set(0, 0.02, 0.348);
  archConsoleBox.add(archConsoleScreen);
  archimedesGroup.add(archConsoleBox);

  let lastCollisionImpactIndex = -1;
  let lastFringeKey = '';
  let lastPsuKey = '';
  let lastPePanelKey = '';
  let lastMeldePanelKey = '';
  let lastFaradayOscKey = '';
  let lastArchPanelKey = '';

  const _rigOrigin1 = new THREE.Vector3();
  const _rigOrigin2 = new THREE.Vector3();
  const _rigDir1 = new THREE.Vector3();
  const _rigDir2 = new THREE.Vector3();
  const _rigUp = new THREE.Vector3(0, 1, 0);
  const _rigDown = new THREE.Vector3(0, -1, 0);

  const update = (ctx: PhysicsRigUpdateContext, curEk = 0, curEp = 0) => {
    const {
      params: p,
      metrics: m,
      simTime: t,
      nowSec,
      showVectors: showVec,
      isLite,
      particleScale = 1.0,
      isSimTimeAdvancing,
    } = ctx;

    applyBorosilicateLiteMode(glassCylMat, isLite);

    collisionGroup.visible = p.mode === 'collision-momentum';
    orbitalGroup.visible = p.mode === 'orbital-gravity' || (p.mode as string) === 'gravity-orbital';
    stokesGroup.visible = p.mode === 'stokes-viscosity';
    wheatstoneGroup.visible = p.mode === 'ohm-wheatstone';
    youngSlitGroup.visible = p.mode === 'optics-young-slit';
    photoelectricGroup.visible = p.mode === 'photoelectric-planck';
    meldeGroup.visible = p.mode === 'standing-wave-melde';
    faradayGroup.visible = p.mode === 'faraday-induction';
    archimedesGroup.visible = p.mode === 'archimedes-buoyancy';

    const showEnergyBars =
      p.mode === 'newton-incline' ||
      p.mode === 'projectile-gravity' ||
      (p.mode as string) === 'projectile-motion' ||
      p.mode === 'spring-hooke' ||
      p.mode === 'pendulum-harmonic';
    energyWidgetGroup.visible = showEnergyBars;

    if (showEnergyBars) {
      const epFallback = m.mode === 'spring-hooke' ? m.springPotentialEnergy : 0;
      const split = computeMechanicalEnergySplit(
        curEk,
        curEp || epFallback
      );
      ekBarMesh.scale.y = THREE.MathUtils.lerp(ekBarMesh.scale.y, split.ekNorm, 0.25);
      epBarMesh.scale.y = THREE.MathUtils.lerp(epBarMesh.scale.y, split.epNorm, 0.25);
      etotBarMesh.scale.y = THREE.MathUtils.lerp(etotBarMesh.scale.y, split.etotNorm, 0.25);
    }

    if (m.mode === 'collision-momentum') {
      const collState = computeCollisionCartKinematics(p, m, t);
      const impactT = 1.5;
      const cycle = ((t % 3.2) + 3.2) % 3.2;

      const compFactor = 1 - collState.bumperCompression * 0.12;
      cart1Mesh.scale.set(collState.cart1Scale * compFactor, collState.cart1Scale, collState.cart1Scale);
      cart2Mesh.scale.set(collState.cart2Scale * compFactor, collState.cart2Scale, collState.cart2Scale);
      cart1Mesh.position.set(collState.cart1X, 0.56, 0);
      cart2Mesh.position.set(collState.cart2X, 0.56, 0);

      const cycleIndex = Math.floor(t / 3.2);
      if (collState.inPostCollision) {
        if (isSimTimeAdvancing && lastCollisionImpactIndex !== cycleIndex) {
          lastCollisionImpactIndex = cycleIndex;
          labSound.playCollisionThud(p.restitutionCoeff ?? 1.0);
        }
      } else if (cycle < 0.4) {
        lastCollisionImpactIndex = -1;
      }

      const shock = computeCollisionShockwaveState(cycle, impactT);
      shockwaveRing.visible = shock.visible;
      if (shock.visible) {
        shockwaveRing.position.x = 0.5 * (collState.cart1X + collState.cart2X);
        shockwaveRing.scale.setScalar(shock.scale);
        shockwaveRingMat.opacity = shock.opacity;
      }

      impactHeatOrb.visible = collState.impactHeatGlow > 0.02;
      if (impactHeatOrb.visible) {
        impactHeatOrb.position.set(0.5 * (collState.cart1X + collState.cart2X), 0.62, 0);
        impactHeatOrb.scale.setScalar(0.8 + collState.impactHeatGlow * 0.85);
        impactHeatMat.opacity = collState.impactHeatGlow * 0.68;
      }

      if (showVec) {
        const len1 = Math.min(2.2, Math.abs(collState.v1Current) * 0.14);
        if (len1 > 0.05) {
          _rigOrigin1.set(collState.cart1X, 1.38, 0);
          _rigDir1.set(collState.v1Current >= 0 ? 1 : -1, 0, 0);
          orientAndScaleVectorArrow(collVec1, _rigOrigin1, _rigDir1, len1);
        } else {
          collVec1.visible = false;
        }
        const len2 = Math.min(2.2, Math.abs(collState.v2Current) * 0.14);
        if (len2 > 0.05) {
          _rigOrigin2.set(collState.cart2X, 1.38, 0);
          _rigDir2.set(collState.v2Current >= 0 ? 1 : -1, 0, 0);
          orientAndScaleVectorArrow(collVec2, _rigOrigin2, _rigDir2, len2);
        } else {
          collVec2.visible = false;
        }
      } else {
        collVec1.visible = false;
        collVec2.visible = false;
      }
    } else if (m.mode === 'orbital-gravity') {
      const sepDist = Math.max(2, p.separationDistance || 5);
      const orbitRadius = Math.max(2.0, Math.min(5.2, sepDist * 0.35));
      const orbDyn = computeOrbitalAngularVelocity(p.mass, sepDist);
      const angle = t * orbDyn.angularSpeedRadS;
      const sx = Math.cos(angle) * orbitRadius;
      const sz = Math.sin(angle) * orbitRadius;
      centralPlanetBody.rotation.y = nowSec * 0.25;
      planetCloudShell.rotation.y = nowSec * 0.14;
      centralPlanetBody.scale.setScalar(orbDyn.planetScale);
      gravityWellFunnel.scale.set(1, orbDyn.wellDepthScale, 1);
      satelliteBody.position.set(sx, 2.2, sz);
      satelliteBody.rotation.y = -angle;
      satNavLedMat.emissiveIntensity = Math.sin(nowSec * 7.5) > 0.2 ? 1.8 : 0.2;
      orbitRingMesh.scale.setScalar(orbitRadius / 3.79);

      // Update glowing trailing orbital trajectory arc
      const trailAttr = orbitTrailGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < ORBIT_TRAIL_PTS; i++) {
        const u = i / (ORBIT_TRAIL_PTS - 1);
        const aTrail = angle - u * 1.45;
        trailAttr.setXYZ(i, Math.cos(aTrail) * orbitRadius, 2.2, Math.sin(aTrail) * orbitRadius);
      }
      trailAttr.needsUpdate = true;

      // Update Benchtop Orbital Telemetry OLED Console
      const orbKey = `${sepDist.toFixed(1)}|${(p.mass ?? 10).toFixed(0)}|${(m.universalGravityForce ?? 0).toExponential(2)}`;
      if (orbitalScreenTex && orbKey !== lastOrbitalPanelKey) {
        lastOrbitalPanelKey = orbKey;
        const vOrb = (m.escapeVelocitySurface ?? 11.2) / Math.SQRT2;
        updateInstrumentPanelTexture(orbitalScreenTex, {
          title: 'ORBITAL TELEMETRY',
          primaryText: `v = ${vOrb.toFixed(2)} km/s`,
          secondaryText: `r=${sepDist.toFixed(1)}m · Fg=${(m.universalGravityForce ?? 0).toFixed(2)}µN`,
          accentHex: '#38bdf8',
        });
      }

      if (showVec) {
        _rigDir1.set(sx, 0, sz).normalize();
        _rigDir2.copy(_rigDir1).negate();
        const arrowLen = Math.max(
          0.55,
          Math.min(2.1, Math.log10(Math.max(10, m.universalGravityForce * 1e4)) * 0.45)
        );
        _rigOrigin1.set(0, 2.2, 0);
        _rigOrigin2.set(sx, 2.2, sz);
        orientAndScaleVectorArrow(gravVec1, _rigOrigin1, _rigDir1, arrowLen);
        orientAndScaleVectorArrow(gravVec2, _rigOrigin2, _rigDir2, arrowLen);
      } else {
        gravVec1.visible = false;
        gravVec2.visible = false;
      }
    } else if (m.mode === 'stokes-viscosity') {
      const stokesState = computeStokesDropState(p, m, t);
      stokesSphere.position.y = stokesState.sphereY;
      const rScale = Math.max(0.32, Math.min(1.65, (p.sphereRadius ?? 5) / 10));
      stokesSphere.scale.setScalar(rScale);
      liquidMat.color.setHex(stokesState.fluidColorHex);
      liquidMat.opacity = stokesState.fluidOpacity;

      stokesWakeRing.visible = !stokesState.isFloating;
      stokesWakeRing.position.set(0, Math.min(4.7, stokesState.sphereY + 0.22 * rScale), 0);
      stokesWakeRing.scale.setScalar((0.75 + 0.18 * Math.sin(nowSec * 6)) * rScale);

      if (showVec) {
        _rigOrigin1.set(0, stokesState.sphereY, 0);
        orientAndScaleVectorArrow(stokesGravArrow, _rigOrigin1, _rigDown, stokesState.weightArrowLen);

        // Upward Archimedes Buoyancy F_b (emerald, slightly left) & Stokes Drag F_d (sky, slightly right)
        // At terminal velocity, F_b + F_d balances W cleanly!
        _rigOrigin2.set(-0.22, stokesState.sphereY, 0);
        orientAndScaleVectorArrow(
          stokesBuoyancyArrow,
          _rigOrigin2,
          _rigUp,
          stokesState.buoyancyArrowLen
        );
        if (stokesState.dragArrowLen > 0.05) {
          _rigOrigin1.set(0.22, stokesState.sphereY, 0);
          orientAndScaleVectorArrow(stokesDragArrow, _rigOrigin1, _rigUp, stokesState.dragArrowLen);
        } else {
          stokesDragArrow.visible = false;
        }
      } else {
        stokesGravArrow.visible = false;
        stokesBuoyancyArrow.visible = false;
        stokesDragArrow.visible = false;
      }
    } else if (m.mode === 'ohm-wheatstone') {
      const r1 = p.resistorR1 ?? 100;
      const r2 = p.resistorR2 ?? 100;
      const r3 = p.resistorR3 ?? 100;
      const rx = p.resistorRx ?? 100;
      const vSource = p.circuitVoltage ?? 12;

      const needleState = computeWheatstoneNeedleAngle(r1, r2, r3, rx, m.galvanometerCurrent);
      galvoNeedle.rotation.y = THREE.MathUtils.lerp(
        galvoNeedle.rotation.y,
        needleState.angleRad + (!needleState.isBalanced ? Math.sin(nowSec * 6) * 0.012 : 0),
        0.16
      );
      galvoBalanceRingMat.color.setHex(needleState.isBalanced ? 0x10b981 : 0xf59e0b);
      galvoBalanceRingMat.opacity = needleState.isBalanced ? 0.82 : 0.25;

      // Animate electrical current carriers along the 4 diamond arms + central bridge wire (halts when balanced!)
      const currents = computeWheatstoneBranchCurrents(r1, r2, r3, rx, vSource);
      const speedTop = Math.min(2.2, currents.iBranchTopMa * 0.012);
      const speedBot = Math.min(2.2, currents.iBranchBottomMa * 0.012);
      const speedGalvo = currents.isBalanced ? 0 : Math.min(1.8, Math.abs(currents.iGalvoSignedMa) * 0.025);
      const galvoDir = currents.iGalvoSignedMa >= 0 ? 1 : -1;

      let dotIdx = 0;
      const placeArmDots = (a: THREE.Vector3, b: THREE.Vector3, spd: number, colorHex: number) => {
        for (let k = 0; k < WHEATSTONE_DOTS_PER_ARM; k++) {
          const u = ((nowSec * spd + k / WHEATSTONE_DOTS_PER_ARM) % 1 + 1) % 1;
          wheatstoneDotPool.setTransform(
            dotIdx,
            a.x + (b.x - a.x) * u,
            0.26,
            a.z + (b.z - a.z) * u,
            1.0
          );
          wheatstoneDotPool.setColor(dotIdx, colorHex);
          dotIdx++;
        }
      };
      placeArmDots(nodePositions.left, nodePositions.bottom, speedTop, 0x38bdf8);
      placeArmDots(nodePositions.bottom, nodePositions.right, speedTop, 0x38bdf8);
      placeArmDots(nodePositions.left, nodePositions.top, speedBot, 0xf59e0b);
      placeArmDots(nodePositions.top, nodePositions.right, speedBot, 0xf59e0b);
      // Central galvanometer bridge wire dots (top <-> bottom)
      for (let k = 0; k < WHEATSTONE_DOTS_PER_ARM; k++) {
        if (currents.isBalanced) {
          wheatstoneDotPool.setTransform(dotIdx, 0, -5, 0, 0.001);
        } else {
          const rawU = (nowSec * speedGalvo * galvoDir + k / WHEATSTONE_DOTS_PER_ARM) % 1;
          const u = (rawU + 1) % 1;
          const zPos = nodePositions.top.z + (nodePositions.bottom.z - nodePositions.top.z) * u;
          wheatstoneDotPool.setTransform(dotIdx, 0, 0.66, zPos, 1.0);
          wheatstoneDotPool.setColor(dotIdx, 0x10b981);
        }
        dotIdx++;
      }
      wheatstoneDotPool.commit(WHEATSTONE_TOTAL_DOTS);

      const psuKey = `${vSource.toFixed(1)}|${m.galvanometerCurrent.toFixed(2)}|${needleState.isBalanced}`;
      if (psuKey !== lastPsuKey) {
        lastPsuKey = psuKey;
        updateInstrumentPanelTexture(psuScreenTex, {
          title: 'DC POWER SUPPLY',
          primaryText: `${vSource.toFixed(1)} V`,
          secondaryText: needleState.isBalanced
            ? 'SEIMBANG (Ig = 0.00 mA)'
            : `Ig = ${m.galvanometerCurrent.toFixed(2)} mA`,
          accentHex: needleState.isBalanced ? '#10b981' : '#38bdf8',
        });
      }
    } else if (m.mode === 'optics-young-slit') {
      const wl = p.lightWavelength ?? 532;
      const dMm = p.slitDistance ?? 0.25;
      const screenLM = p.screenDistance ?? 1.5;
      const beamColor = wavelengthNmToHex(wl);
      (laserBeamLine.material as THREE.MeshBasicMaterial).color.setHex(beamColor);
      laserBeamHaloMat.color.setHex(beamColor);
      slitLineMat.color.setHex(beamColor);
      diffractionConeMat.color.setHex(beamColor);

      // Physically shift micro-slit separation with d (mm), rotate brass micrometer drum, and slide screen carrier with L (m)
      const visualSlitHalf = Math.max(0.035, Math.min(0.24, 0.035 + (dMm / 0.8) * 0.205));
      slitLeft.position.z = -visualSlitHalf;
      slitRight.position.z = visualSlitHalf;
      slitMicrometerDrum.rotation.y = (dMm / 0.8) * Math.PI * 6;

      const screenX = Math.max(1.2, Math.min(4.8, 1.2 + ((screenLM - 0.5) / 2.5) * 3.6));
      screenCarrier.position.x = screenX;
      const coneLen = Math.max(1.8, screenX - -1.2);
      diffractionCone.scale.set(1, coneLen / 5.0, 1);
      diffractionCone.position.set(-1.2 + coneLen * 0.5, 1.2, 0);

      // Animate 3D Volumetric Dual-Source Huygens Wavefront Interference Arcs from S1 & S2
      const waveSpeed = 1.15 * (550 / Math.max(380, wl));
      const maxArcR = Math.max(0.8, coneLen - 0.18);
      for (let i = 0; i < HUYGENS_RINGS_PER_SLIT; i++) {
        const phase = (nowSec * waveSpeed + i / HUYGENS_RINGS_PER_SLIT) % 1;
        const r = 0.22 + phase * (maxArcR - 0.22);
        const fade = Math.sin(phase * Math.PI) * 0.52;

        const a1 = huygensArcsS1[i];
        a1.mesh.position.set(-1.2, 1.2, -visualSlitHalf);
        a1.mesh.scale.set(r, r, 1);
        a1.mat.color.setHex(beamColor);
        a1.mat.opacity = fade;

        const a2 = huygensArcsS2[i];
        a2.mesh.position.set(-1.2, 1.2, visualSlitHalf);
        a2.mesh.scale.set(r, r, 1);
        a2.mat.color.setHex(beamColor);
        a2.mat.opacity = fade;
      }

      // Exact mm-calibrated Young interference + single-slit diffraction envelope I(y) = cos²(πdy/λL)·sinc²(πay/λL)
      const fringeKey = `${beamColor}:${dMm.toFixed(3)}:${screenLM.toFixed(2)}`;
      if (fringeKey !== lastFringeKey) {
        lastFringeKey = fringeKey;
        const fringeSpacingMm = (wl * 1e-6 * screenLM * 1000) / Math.max(0.02, dMm);
        const accentRgbHex = `#${beamColor.toString(16).padStart(6, '0')}`;
        updateInstrumentPanelTexture(youngConsoleTex, {
          title: 'INTERFEROMETER YOUNG',
          primaryText: `Δy ${fringeSpacingMm.toFixed(2)} mm`,
          secondaryText: `${Math.round(wl)}nm · d ${dMm.toFixed(2)} · L ${screenLM.toFixed(1)}m`,
          accentHex: accentRgbHex,
        });
        const ctx2d = fringeCanvas.getContext('2d');
        if (ctx2d) {
          ctx2d.fillStyle = '#050811';
          ctx2d.fillRect(0, 0, fringeCanvas.width, fringeCanvas.height);
          const rgbHex = beamColor.toString(16).padStart(6, '0');
          const plotH = fringeCanvas.height - 26;
          const midY = plotH * 0.5;
          const pxPerMm = 230 / 20; // matches ruler below: ±20mm spans ±230px around center x=256
          for (let x = 0; x < fringeCanvas.width; x++) {
            const yMm = (x - 256) / pxPerMm;
            const { intensity } = computeYoungFringeIntensity(yMm, wl, dMm, screenLM);
            if (intensity <= 0.004) continue;
            const vGrad = ctx2d.createLinearGradient(0, 8, 0, plotH - 8);
            vGrad.addColorStop(0, `rgba(0,0,0,0)`);
            vGrad.addColorStop(0.28, `#${rgbHex}`);
            vGrad.addColorStop(0.5, intensity > 0.72 ? '#ffffff' : `#${rgbHex}`);
            vGrad.addColorStop(0.72, `#${rgbHex}`);
            vGrad.addColorStop(1, `rgba(0,0,0,0)`);
            ctx2d.fillStyle = vGrad;
            ctx2d.globalAlpha = Math.min(1, intensity * 1.12);
            ctx2d.fillRect(x, 0, 1, plotH);
            if (intensity > 0.65) {
              ctx2d.fillStyle = '#ffffff';
              ctx2d.globalAlpha = (intensity - 0.65) * 0.85;
              ctx2d.fillRect(x, midY - 22, 1, 44);
            }
          }
          // Calibrated mm scale bar along bottom of projection screen
          ctx2d.globalAlpha = 1.0;
          ctx2d.fillStyle = '#0f172a';
          ctx2d.fillRect(0, fringeCanvas.height - 26, fringeCanvas.width, 26);
          ctx2d.strokeStyle = '#94a3b8';
          ctx2d.fillStyle = '#e2e8f0';
          ctx2d.font = 'bold 12px monospace';
          for (let mm = -20; mm <= 20; mm += 5) {
            const sx = 256 + mm * pxPerMm;
            ctx2d.beginPath();
            ctx2d.moveTo(sx, fringeCanvas.height - 26);
            ctx2d.lineTo(sx, fringeCanvas.height - (mm % 10 === 0 ? 12 : 18));
            ctx2d.stroke();
            if (mm % 10 === 0) {
              ctx2d.fillText(`${mm}mm`, sx - 14, fringeCanvas.height - 2);
            }
          }
          fringeTexture.needsUpdate = true;
        }
      }
    } else if (m.mode === 'photoelectric-planck') {
      const emitted = m.photoelectricEmitted;
      // Derive wavelength strictly from photon frequency slider λ = c / f!
      const freq14 = p.photonFrequency ?? 8.5;
      const wl = photonFrequencyToWavelengthNm(freq14);
      const beamHex = wl < 390 ? 0x8b5cf6 : wavelengthNmToHex(wl);
      peIncidentBeamMat.color.setHex(beamHex);
      pePhotonMat.color.setHex(beamHex);
      (uvLampLens.material as THREE.MeshStandardMaterial).color.setHex(beamHex);
      (uvLampLens.material as THREE.MeshStandardMaterial).emissive.setHex(beamHex);
      const stopV = p.stoppingPotential ?? 1.5;
      const maxKe = m.photoelectricMaxKe;

      // Animate incident photon wave-packets streaming from UV lamp (-2.3, 2.86) to cathode (-1.1, 1.6)
      for (let i = 0; i < PE_PHOTONS_COUNT; i++) {
        const u = (nowSec * 1.45 + i / PE_PHOTONS_COUNT) % 1.0;
        const px = -2.3 + u * 1.22;
        const py = 2.86 - u * 1.26;
        const pz = Math.sin(u * Math.PI * 6 + i) * 0.08;
        pePhotonPool.setTransform(i, px, py, pz, 0.85);
      }
      pePhotonPool.commit(PE_PHOTONS_COUNT);

      const peKey = `${stopV.toFixed(2)}|${maxKe.toFixed(2)}|${freq14.toFixed(1)}|${emitted}`;
      if (peKey !== lastPePanelKey) {
        lastPePanelKey = peKey;
        updateInstrumentPanelTexture(peMeterTex, {
          title: 'PICOAMMETER & V₀',
          primaryText: `V₀ = ${stopV.toFixed(2)} V`,
          secondaryText: emitted
            ? `f=${freq14.toFixed(1)}e14 · Ek=${maxKe.toFixed(2)} eV`
            : `CUTOFF (f < f₀ · I=0)`,
          accentHex: emitted ? '#10b981' : '#f43f5e',
        });
      }

      if (!emitted) {
        peParticlePool.mesh.visible = false;
      } else {
        peParticlePool.mesh.visible = true;
        const activePeCount = Math.max(8, Math.round(PE_PARTICLES_COUNT * particleScale));
        const rateSpeed = 0.55 + Math.sqrt(Math.max(0.1, maxKe)) * 0.45;
        for (let idx = 0; idx < activePeCount; idx++) {
          const pFrac = (nowSec * rateSpeed + idx / activePeCount) % 1.0;
          const { x, reachesAnode } = computePhotoelectricElectronX(pFrac, maxKe, stopV);
          peParticlePool.setTransform(
            idx,
            x,
            1.6 + Math.sin(idx * 2) * 0.32,
            Math.cos(idx * 2) * 0.32,
            reachesAnode ? 1.0 : 0.82
          );
          peParticlePool.setColor(idx, reachesAnode ? 0x38bdf8 : 0xf59e0b);
        }
        peParticlePool.commit(activePeCount);
      }
    } else if (m.mode === 'standing-wave-melde') {
      const L = Math.max(0.5, Math.min(2.5, p.stringLength ?? 1.2));
      const freq = Math.max(5, p.waveFrequency ?? 50);
      const mu = Math.max(0.0005, p.linearMassDensity ?? 0.004);
      const nHarmonic = Math.max(0.5, Math.min(12, m.meldeHarmonicNumber || 2));
      const startX = -3.45;
      const visualSpan = 2.6 + ((L - 0.5) / 2.0) * 4.8; // 2.6 .. 7.4 world units
      const endX = startX + visualSpan;

      meldePulleyCarrier.position.set(endX - 0.24, 0.22, 0);
      pulleyWheel.rotation.z = -nowSec * 1.5;

      // Scale vertical drop cord thickness subtly with sqrt(linearMassDensity μ)
      const cordThickness = Math.max(0.7, Math.min(2.2, Math.sqrt(mu / 0.004)));
      verticalDropCord.scale.set(cordThickness, 1, cordThickness);

      // Dynamically show stacked slotted brass weights according to mass m (kg)
      const activeDisks = Math.max(1, Math.min(slottedWeightDisks.length, Math.ceil(((p.mass ?? 0.2) / 1.5) * slottedWeightDisks.length)));
      slottedWeightDisks.forEach((disk, idx) => {
        disk.visible = idx < activeDisks;
      });

      // Resonance amplification when nHarmonic is close to an integer
      const nearestInt = Math.max(1, Math.round(nHarmonic));
      const detune = Math.abs(nHarmonic - nearestInt);
      const isResonant = detune < 0.12;
      const resonanceFactor = 0.3 + 0.36 * Math.exp(-detune * detune * 18);
      const phase = Math.cos(nowSec * Math.min(26, freq * 0.38));

      vibratorProng.position.y = 1.35 + Math.sin(nowSec * 28) * 0.04;
      meldeResLedMat.color.setHex(isResonant ? 0x10b981 : 0x38bdf8);
      meldeResLedMat.emissive.setHex(isResonant ? 0x10b981 : 0x0284c7);
      meldeEnvRibbonMat.color.setHex(isResonant ? 0x10b981 : 0x22d3ee);
      meldeEnvRibbonMat.opacity = isResonant ? 0.32 : 0.18;

      const envUpAttr = meldeEnvUpGeo.getAttribute('position') as THREE.BufferAttribute;
      const envLowAttr = meldeEnvLowGeo.getAttribute('position') as THREE.BufferAttribute;
      const ribbonAttr = meldeEnvRibbonGeo.getAttribute('position') as THREE.BufferAttribute;

      let prevX = startX;
      let prevY = 1.35;
      for (let i = 0; i < MELDE_SAMPLES; i++) {
        const u = i / (MELDE_SAMPLES - 1);
        const x = startX + u * visualSpan;
        const spatialSin = Math.sin(nHarmonic * Math.PI * u) * Math.sin(Math.PI * u * 0.98 + 0.03);
        const envY = resonanceFactor * Math.sin(nearestInt * Math.PI * u);
        const absEnv = Math.abs(envY);
        const liveY = 1.35 + envY * phase + (detune > 0.08 ? 0.06 * spatialSin * Math.sin(nowSec * 15) : 0);

        envUpAttr.setXYZ(i, x, 1.35 + absEnv, 0);
        envLowAttr.setXYZ(i, x, 1.35 - absEnv, 0);
        ribbonAttr.setXYZ(i * 2, x, 1.35 + absEnv, 0);
        ribbonAttr.setXYZ(i * 2 + 1, x, 1.35 - absEnv, 0);

        if (i > 0) {
          const dx = x - prevX;
          const dy = liveY - prevY;
          const segLen = Math.hypot(dx, dy);
          _meldeDummy.position.set((prevX + x) * 0.5, (prevY + liveY) * 0.5, 0);
          _meldeDummy.rotation.set(0, 0, Math.atan2(dy, dx));
          _meldeDummy.scale.set(segLen * 1.04, cordThickness * 0.95, cordThickness * 0.95);
          _meldeDummy.updateMatrix();
          meldeStringInst.setMatrixAt(i - 1, _meldeDummy.matrix);
        }
        prevX = x;
        prevY = liveY;
      }
      meldeStringInst.instanceMatrix.needsUpdate = true;
      envUpAttr.needsUpdate = true;
      envLowAttr.needsUpdate = true;
      ribbonAttr.needsUpdate = true;

      // Update node and antinode markers along string
      const nodeCount = Math.min(MAX_MELDE_MARKERS, nearestInt + 1);
      for (let k = 0; k < nodeCount; k++) {
        const uNode = k / nearestInt;
        meldeNodePool.setTransform(k, startX + uNode * visualSpan, 1.35, 0, 1.0);
      }
      meldeNodePool.commit(nodeCount);

      const antinodeCount = Math.min(MAX_MELDE_MARKERS, nearestInt);
      for (let k = 0; k < antinodeCount; k++) {
        const uAnti = (k + 0.5) / nearestInt;
        const antiY = 1.35 + resonanceFactor * (k % 2 === 0 ? 1 : -1) * phase;
        meldeAntinodePool.setTransform(k, startX + uAnti * visualSpan, antiY, 0, 1.0);
      }
      meldeAntinodePool.commit(antinodeCount);

      if (showVec) {
        _rigOrigin1.set(endX + 0.32, 0.35, 0);
        orientAndScaleVectorArrow(
          meldeTensionArrow,
          _rigOrigin1,
          _rigDown,
          Math.min(1.6, 0.45 + m.meldeTensionForce * 0.08)
        );
      } else {
        meldeTensionArrow.visible = false;
      }

      const meldeKey = `${freq.toFixed(0)}|${nHarmonic.toFixed(2)}|${m.meldeWaveSpeed.toFixed(1)}`;
      if (meldeKey !== lastMeldePanelKey) {
        lastMeldePanelKey = meldeKey;
        updateInstrumentPanelTexture(meldeScreenTex, {
          title: 'MELDE GENERATOR',
          primaryText: `${freq.toFixed(0)} Hz · v=${m.meldeWaveSpeed.toFixed(1)}m/s`,
          secondaryText: `Harmonik n = ${nHarmonic.toFixed(2)} perut`,
          accentHex: detune < 0.12 ? '#10b981' : '#38bdf8',
        });
      }
    } else if (m.mode === 'faraday-induction') {
      const fState = computeFaradayInductionVisualState(p, t);
      const bField = Math.max(0.05, p.magneticFieldTesla ?? 0.45);
      const omega = 2 * Math.PI * Math.max(0.05, p.magnetOscillationHz ?? 1.2);
      const phase = omega * Math.max(0, t);

      magnetAssembly.position.x = fState.magnetCenterX;
      actuatorShaft.scale.y = Math.max(0.4, (fState.magnetCenterX + 3.55) / 2.2);
      actuatorShaft.position.x = -3.55 + (fState.magnetCenterX + 3.55) * 0.5;

      // Update visible solenoid copper windings evenly distributed across the entire bobbin span [-1.66, +0.36]
      const visibleTurns = Math.max(4, Math.min(MAX_FARADAY_COILS, fState.coilTurnsVisible));
      for (let i = 0; i < MAX_FARADAY_COILS; i++) {
        const isVis = i < visibleTurns;
        faradayCoilRings[i].visible = isVis;
        if (isVis) {
          const frac = visibleTurns === 1 ? 0.5 : i / (visibleTurns - 1);
          faradayCoilRings[i].position.x = -1.66 + frac * 2.02;
          faradayCoilRings[i].scale.set(1, fState.coilRadiusScale, fState.coilRadiusScale);
        }
      }
      bobbinTube.scale.set(1, fState.coilRadiusScale, fState.coilRadiusScale);
      faradayFlanges.forEach((fl) => {
        fl.scale.set(fState.coilRadiusScale, fState.coilRadiusScale, 1);
      });

      // Flux line brightness & reach scales with magnetic field strength B
      fluxLineMat.opacity = Math.min(0.95, 0.25 + bField * 0.55);
      const bStretch = 0.75 + Math.min(0.85, bField * 0.65);
      fluxLines.forEach((fl) => fl.scale.set(bStretch, fState.coilRadiusScale, 1));

      // Center-zero Galvanometer needle & incandescent filament glow
      faradayNeedlePivot.rotation.z = THREE.MathUtils.lerp(
        faradayNeedlePivot.rotation.z,
        fState.galvoNeedleAngleRad,
        0.28
      );
      bulbFilamentMat.emissiveIntensity = 0.12 + fState.bulbGlow * 2.6;
      bulbPointLight.intensity = isLite ? 0 : fState.bulbGlow * 2.4;

      // Lenz Law opposing magnetic field vector above solenoid
      if (showVec && fState.lenzOpposingDirectionX !== 0) {
        _rigOrigin1.set(-0.65, 2.55, 0);
        _rigDir1.set(fState.lenzOpposingDirectionX, 0, 0);
        orientAndScaleVectorArrow(
          lenzOpposeArrow,
          _rigOrigin1,
          _rigDir1,
          Math.min(1.85, 0.55 + Math.abs(fState.instantEmfV) * 0.14)
        );
      } else {
        lenzOpposeArrow.visible = false;
      }

      // Live Faraday Oscilloscope canvas redraw (768x336 HiDPI: Φ(t) cyan cosine vs ε(t) amber sine)
      const oscKey = `${Math.round(phase * 18)}_${fState.peakEmfV.toFixed(2)}_${fState.instantFluxMwb.toFixed(2)}`;
      if (oscKey !== lastFaradayOscKey) {
        lastFaradayOscKey = oscKey;
        const oCtx = faradayOscCanvas.getContext('2d');
        if (oCtx) {
          oCtx.save();
          oCtx.scale(1.5, 1.5);
          const W = 512;
          const H = 224;
          oCtx.fillStyle = '#070d19';
          oCtx.fillRect(0, 0, W, H);
          oCtx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          oCtx.lineWidth = 2;
          oCtx.strokeRect(2, 2, W - 4, H - 4);

          oCtx.fillStyle = '#cbd5e1';
          oCtx.font = 'bold 14px "IBM Plex Mono", ui-monospace, monospace';
          oCtx.fillText('OSILOSKOP FARADAY–LENZ · Φ(t) vs ε(t)', 16, 24);

          // Zero centerline
          const midY = 102;
          oCtx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
          oCtx.beginPath();
          oCtx.moveTo(16, midY);
          oCtx.lineTo(W - 16, midY);
          oCtx.stroke();

          // Cyan Flux curve cos(θ)
          oCtx.strokeStyle = '#38bdf8';
          oCtx.lineWidth = 2.6;
          oCtx.beginPath();
          for (let px = 16; px <= W - 16; px += 3) {
            const u = (px - 16) / (W - 32);
            const theta = phase - (1 - u) * Math.PI * 4;
            const py = midY - Math.cos(theta) * 42;
            if (px === 16) oCtx.moveTo(px, py);
            else oCtx.lineTo(px, py);
          }
          oCtx.stroke();

          // Amber EMF curve sin(θ) (90 deg quadrature!)
          oCtx.strokeStyle = '#f59e0b';
          oCtx.lineWidth = 3.0;
          oCtx.beginPath();
          for (let px = 16; px <= W - 16; px += 3) {
            const u = (px - 16) / (W - 32);
            const theta = phase - (1 - u) * Math.PI * 4;
            const py = midY - Math.sin(theta) * 50;
            if (px === 16) oCtx.moveTo(px, py);
            else oCtx.lineTo(px, py);
          }
          oCtx.stroke();

          oCtx.fillStyle = '#38bdf8';
          oCtx.font = 'bold 14px "IBM Plex Mono", ui-monospace, monospace';
          oCtx.fillText(`Φ(t) = ${fState.instantFluxMwb.toFixed(2)} mWb`, 16, 182);

          oCtx.fillStyle = '#f59e0b';
          oCtx.fillText(`ε(t) = ${fState.instantEmfV >= 0 ? '+' : ''}${fState.instantEmfV.toFixed(2)} V (max ${fState.peakEmfV.toFixed(2)} V)`, 210, 182);

          oCtx.fillStyle = '#34d399';
          oCtx.fillText(`I(t) = ${fState.instantCurrentMa.toFixed(1)} mA · Imax = ${m.faradayPeakCurrentMa.toFixed(1)} mA · P = ${m.faradayAvgPowerW.toFixed(2)} W`, 16, 206);
          oCtx.restore();
          faradayOscTex.needsUpdate = true;
        }
      }
    } else if (m.mode === 'archimedes-buoyancy') {
      const rhoObj = p.objectDensity ?? 1800;
      const rhoFlu = p.fluidDensity ?? 1000;
      const volL = p.objectVolumeL ?? 1.5;
      const depthM = p.immersionDepthM ?? 0.8;
      const subFrac = Math.max(0.05, Math.min(1.0, m.archimedesSubmergedPct / 100));

      // Scale test cylinder volume subtly with cube root of objectVolumeL
      const vScale = Math.max(0.68, Math.min(1.38, Math.cbrt(volL / 1.5)));
      archimedesBlock.scale.setScalar(vScale);

      // Material appearance shifts cleanly with density: wood -> ice -> aluminum -> heavy iron/brass
      if (rhoObj < 860) {
        archBlockMat.color.setHex(0xb45309); // warm cedar wood
        archBlockMat.metalness = 0.08;
        archBlockMat.roughness = 0.68;
      } else if (rhoObj < 995) {
        archBlockMat.color.setHex(0xbae6fd); // glacial ice
        archBlockMat.metalness = 0.1;
        archBlockMat.roughness = 0.18;
      } else if (rhoObj < 2800) {
        archBlockMat.color.setHex(0x94a3b8); // brushed aluminum
        archBlockMat.metalness = 0.72;
        archBlockMat.roughness = 0.28;
      } else {
        archBlockMat.color.setHex(0x475569); // dense steel/iron
        archBlockMat.metalness = 0.86;
        archBlockMat.roughness = 0.22;
      }

      // Fluid tint responds to density: oil (amber) -> freshwater (sky) -> glycerin/brine (teal-emerald)
      const fluidHex =
        rhoFlu < 900 ? 0xf59e0b : rhoFlu > 1180 ? 0x10b981 : 0x0ea5e9;
      archFluidMat.color.setHex(fluidHex);
      archStreamMat.color.setHex(fluidHex);

      // Water surface Y inside main tank = 2.37; cylinder half-height = 0.46 * vScale
      const surfaceY = 2.37;
      const halfH = 0.46 * vScale;
      const bob = Math.sin(nowSec * 2.4) * (rhoObj < rhoFlu ? 0.045 : 0.014);
      let targetBlockY: number;
      if (rhoObj < rhoFlu) {
        // Floating equilibrium: submerged height = subFrac * (2 * halfH)
        targetBlockY = surfaceY + halfH - subFrac * 2 * halfH + bob;
      } else {
        // Submerged: sink depth scales smoothly with immersionDepthM inside tank (0.92 .. 1.72)
        const sinkFrac = Math.max(0, Math.min(1, (depthM - 0.1) / 2.9));
        targetBlockY = 1.72 - sinkFrac * 0.78 + bob;
      }
      archimedesBlock.position.y = THREE.MathUtils.lerp(archimedesBlock.position.y, targetBlockY, 0.16);

      // Update suspension wire between dynamometer bottom (y = 3.75) and block top hook
      const hookTopY = archimedesBlock.position.y + 0.54 * vScale;
      const wireLen = Math.max(0.15, 3.78 - hookTopY);
      archWire.scale.set(1, wireLen, 1);
      archWire.position.set(-0.45, hookTopY + wireLen * 0.5, 0);

      // Dynamometer pointer deflects downward proportionally to apparent weight W'
      const wAppNorm = Math.min(1, m.archimedesApparentWeightN / 90);
      dynPointer.position.y = THREE.MathUtils.lerp(dynPointer.position.y, 4.92 - wAppNorm * 0.94, 0.18);

      // Displaced fluid height inside catch beaker proportional to displacedVolumeL
      const dispH = Math.max(0.08, Math.min(1.48, (m.archimedesDisplacedVolumeL / 5.0) * 1.48));
      archDisplacedFluid.scale.y = THREE.MathUtils.lerp(archDisplacedFluid.scale.y, dispH, 0.16);
      archOverflowStream.visible = m.archimedesDisplacedVolumeL > 0.05;
      archStreamMat.opacity = 0.42 + 0.25 * Math.sin(nowSec * 7.5);

      // 3D Vector Force Arrows
      if (showVec) {
        const by = archimedesBlock.position.y;
        const wLen = Math.max(0.35, Math.min(1.85, m.archimedesWeightN * 0.025));
        _rigOrigin1.set(-0.45, by, 0);
        orientAndScaleVectorArrow(archWeightArrow, _rigOrigin1, _rigDown, wLen);

        const faLen = Math.max(0.3, Math.min(1.85, m.archimedesBuoyantForceN * 0.025));
        _rigOrigin2.set(-0.78, by, 0);
        orientAndScaleVectorArrow(archBuoyArrow, _rigOrigin2, _rigUp, faLen);

        if (m.archimedesApparentWeightN > 0.2) {
          const tLen = Math.max(0.25, Math.min(1.65, m.archimedesApparentWeightN * 0.025));
          _rigOrigin1.set(-0.12, by, 0);
          orientAndScaleVectorArrow(archTensionArrow, _rigOrigin1, _rigUp, tLen);
        } else {
          archTensionArrow.visible = false;
        }
      } else {
        archWeightArrow.visible = false;
        archBuoyArrow.visible = false;
        archTensionArrow.visible = false;
      }

      const archKey = `${m.archimedesBuoyantForceN.toFixed(1)}|${m.archimedesApparentWeightN.toFixed(1)}|${m.archimedesSubmergedPct.toFixed(0)}|${m.archimedesHydrostaticKpa.toFixed(1)}`;
      if (archKey !== lastArchPanelKey) {
        lastArchPanelKey = archKey;
        updateInstrumentPanelTexture(archConsoleTex, {
          title: 'ARCHIMEDES HYDROSTATICS',
          primaryText: `Fa ${m.archimedesBuoyantForceN.toFixed(1)} · W' ${m.archimedesApparentWeightN.toFixed(1)}N`,
          secondaryText: `Celup ${m.archimedesSubmergedPct.toFixed(0)}% · Ph=${m.archimedesHydrostaticKpa.toFixed(1)} kPa`,
          accentHex: rhoObj < rhoFlu ? '#10b981' : '#38bdf8',
        });
      }
    }
  };

  return {
    stokesGroup,
    wheatstoneGroup,
    youngSlitGroup,
    photoelectricGroup,
    collisionGroup,
    orbitalGroup,
    meldeGroup,
    faradayGroup,
    archimedesGroup,
    energyWidgetGroup,
    stokesSphere,
    cart1Mesh,
    cart2Mesh,
    satelliteBody,
    meldeHangingMass,
    archimedesBlock,
    update,
    dispose: () => {
      fringeTexture.dispose();
      disposableTextures.forEach((tex) => tex?.dispose());
    },
  };
}

