import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { areScene3DPropsEqual } from '../utils/simulationClockHelper';
import {
  buildLatheFromProfile,
  createAnalogGaugeDialTexture,
  createBeakerProfilePoints,
  createBorosilicateGlassMaterial,
  createContactShadowPlane,
  createGraduatedScaleTexture,
  createInstrumentPanelTexture,
  createPlanetSurfaceTexture,
  createStudioWorkbenchGroup,
  createTerrestrialPbrMaps,
  smoothCameraDamp,
  updateInstrumentPanelTexture,
  type CameraSyncPose,
} from '../utils/threeStudioKit';
import { createGeologicalStrataTextures } from '../utils/threeVisualUpgrade';
import {
  createFresnelAtmosphereMaterial,
  createSoftParticleSpriteTexture,
} from '../utils/threeShaders';
import {
  createStudioThreePointLighting,
  initThreeStudioHost,
  startStudioRenderLoop,
} from '../utils/threeStudioHost';
import { ThreeInteractionManager } from '../utils/threeInteractionHelper';
import { labSound } from '../utils/soundEngine';
import { toggleImmersiveVRSession } from '../utils/webXRStudioAdapter';
import { useLabStore } from '../stores/useLabStore';
import { useUIStore } from '../stores/useUIStore';
import { ComfortThemeMode, getSceneThemeColors } from './ui/VisualComfortToolbar';
import {
  ConceptLabelsLayer,
  updateProjectedConceptLabels,
  type ConceptLabelProjectionEntry,
} from './ui/ConceptLabelsOverlay';
import { Scene3DHoverBadge } from './ui/Scene3DHoverBadge';
import { Scene3DControlDock } from './ui/Scene3DControlDock';
import { Scene3DInspectorCard } from './ui/Scene3DInspectorCard';
import {
  getAdaptiveCameraPose,
  resolveApparatusInspection,
  type ApparatusInspectionInfo,
} from '../utils/studio3DCatalog';
import { useThreeStudioScene } from './scenes/useThreeStudioScene';

export interface EarthScienceScene3DProps {
  moduleId: string;
  params: Record<string, number>;
  outputs: Record<string, number>;
  onUpdateParam?: (paramKey: string, value: number) => void;
  onCaptureSnapshot?: (dataUrl: string) => void;
  snapshotCount?: number;
  comfortTheme?: ComfortThemeMode;
  cameraSyncPose?: CameraSyncPose | null;
  onCameraSyncChange?: (pose: Omit<CameraSyncPose, 'seq'>) => void;
}

type EarthCameraPreset = 'isometric' | 'front' | 'top' | 'focus';
const EARTH_ORDERED_PRESETS: readonly EarthCameraPreset[] = ['isometric', 'front', 'top', 'focus'];

const EarthScienceScene3DInner: React.FC<EarthScienceScene3DProps> = ({
  moduleId,
  params,
  outputs,
  onUpdateParam,
  onCaptureSnapshot,
  comfortTheme,
  cameraSyncPose,
  onCameraSyncChange,
}) => {
  const {
    activeComfortTheme,
    themeColors,
    showConceptLabels,
    showConceptLabelsRef,
    mountRef,
    containerRef,
    conceptDomRef,
    bindConceptSlot,
    isFullscreen,
    handleToggleFullscreen,
    activePreset,
    setActivePreset,
    handleSelectCameraPreset,
    dragToast,
    setDragToast,
    hoveredPartLabel,
    setHoveredPartLabel,
    sceneKey,
    triggerSceneRebuild,
    cameraCtrlRef,
    cameraSyncHandleRef,
    onCameraSyncChangeRef,
  } = useThreeStudioScene<EarthCameraPreset>({
    domain: 'Kebumian',
    orderedPresets: EARTH_ORDERED_PRESETS,
    defaultPreset: 'isometric',
    comfortTheme,
    cameraSyncPose,
    onCameraSyncChange,
    onCaptureSnapshot,
  });

  const isSimulating = useLabStore((s) => s.isSimulating);
  const liteDeviceMode = useUIStore((s) => s.liteDeviceMode);

  const [inspectedPart, setInspectedPart] = useState<ApparatusInspectionInfo | null>(null);
  const latestRef = useRef({
    moduleId,
    params,
    outputs,
    isSimulating,
    onUpdateParam,
  });
  latestRef.current = { moduleId, params, outputs, isSimulating, onUpdateParam };

  const syncConceptLabelsRef = useRef<(() => void) | null>(null);
  const dragToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (dragToastTimerRef.current) {
        clearTimeout(dragToastTimerRef.current);
        dragToastTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setInspectedPart(null);
    setActivePreset('isometric');
    cameraCtrlRef.current?.setPreset('isometric');
  }, [moduleId, cameraCtrlRef, setActivePreset]);

  useEffect(() => {
    syncConceptLabelsRef.current?.();
  }, [moduleId, params, outputs, showConceptLabels]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialThemeColors = getSceneThemeColors(activeComfortTheme, 'Kebumian');
    const initialPose = getAdaptiveCameraPose('earth', moduleId, 'isometric');
    let camTransitionActive = false;

    const host = initThreeStudioHost({
      container,
      fallbackSize: { width: 760, height: 380 },
      backgroundHex: initialThemeColors.backgroundHex,
      fogDensity: 0.014,
      domainPreset: 'benchtop',
      camera: {
        fov: 45,
        near: 0.1,
        far: 200,
        position: initialPose.pos,
        lookAt: initialPose.target,
      },
      controls: {
        target: initialPose.target,
        maxPolarAngle: Math.PI * 0.48,
        minDistance: 3.0,
        maxDistance: 20,
        autoRotateSpeed: 1.3,
      },
      onContextRestored: triggerSceneRebuild,
      onResize: () => syncConceptLabelsRef.current?.(),
      onUserControlsStart: () => {
        camTransitionActive = false;
      },
      onCameraSyncChange: (pose) => onCameraSyncChangeRef.current?.(pose),
    });
    if (!host) return;

    const { scene, camera, renderer, controls, fpsMonitor, isSoftwareGl } = host;
    const desiredCamPos = new THREE.Vector3(...initialPose.pos);
    const desiredTarget = new THREE.Vector3(...initialPose.target);

    cameraSyncHandleRef.current = {
      applyPose: (pose) => {
        camTransitionActive = false;
        host.applyExternalCameraPose(pose);
      },
    };

    const applyCameraPreset = (preset: EarthCameraPreset) => {
      const pose = getAdaptiveCameraPose('earth', latestRef.current.moduleId, preset);
      desiredCamPos.set(...pose.pos);
      desiredTarget.set(...pose.target);
      camTransitionActive = true;
    };

    const lightingRig = createStudioThreePointLighting(scene, initialThemeColors, {
      keyPosition: [8, 13, 8],
      rimPosition: [-8, 6, -7],
      shadowBound: 10,
      shadowNear: 1,
      shadowFar: 35,
      shadowMapSize: isSoftwareGl ? 512 : 2048,
    });
    host.registerShadowLight(lightingRig.keyLight);
    const isLiteOrSw = isSoftwareGl || useUIStore.getState().liteDeviceMode;

    const workbench = createStudioWorkbenchGroup(initialThemeColors, {
      width: 12.6,
      depth: 6.8,
      thickness: 0.28,
      benchY: -0.14,
      floorY: -0.28,
      gridSize: 28,
      gridDivisions: 28,
    });
    workbench.group.name = 'Meja Laboratorium Kebumian';
    scene.add(workbench.group);

    cameraCtrlRef.current = {
      setPreset: applyCameraPreset,
      setOrbit: (orbit: boolean) => {
        controls.autoRotate = orbit;
      },
      captureCanvas: () => host.captureSnapshot(),
      applyTheme: (colors) => lightingRig.applyTheme(colors, scene, 0.014, workbench),
    };

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const interactiveObjects: THREE.Object3D[] = [];
    const anchorDefs: Array<{
      id: string;
      text: string;
      obj: THREE.Object3D;
      offsetY: number;
      dotColor?: string;
    }> = [];

    // Per-module dynamic handles
    let pRing: THREE.Mesh | null = null;
    let sRing: THREE.Mesh | null = null;
    let pSubDome: THREE.Mesh | null = null;
    let sSubDome: THREE.Mesh | null = null;
    let focusSphere: THREE.Mesh | null = null;
    let focusSubsurfacePulse: THREE.Mesh | null = null;
    let focalRayBeam: THREE.Mesh | null = null;
    let travelVectorLine: THREE.Line | null = null;
    let stationGroup: THREE.Group | null = null;
    let stationNeedle: THREE.Mesh | null = null;
    let recordingDrum: THREE.Mesh | null = null;
    let seismicLiveCanvas: HTMLCanvasElement | null = null;
    let seismicLiveTex: THREE.CanvasTexture | null = null;
    let seismicBuildingA: THREE.Group | null = null;
    let seismicBuildingB: THREE.Group | null = null;
    let earthMesh: THREE.Mesh | null = null;
    let earthCloudMesh: THREE.Mesh | null = null;
    let polarCapMesh: THREE.Mesh | null = null;
    let southPolarCapMesh: THREE.Mesh | null = null;
    let atmoShell: THREE.Mesh | null = null;
    let atmoRimRing: THREE.Mesh | null = null;
    let irTrappedGroup: THREE.Group | null = null;
    let irEscapeArrow: THREE.Group | null = null;
    let albedoReflectBeam: THREE.Mesh | null = null;
    let solarPhotonsInst: THREE.InstancedMesh | null = null;
    let greenhouseScreenTex: THREE.CanvasTexture | null = null;
    let lastGreenhouseKey = '';
    let huluWaterCol: THREE.Mesh | null = null;
    let hglSlopeBar: THREE.Mesh | null = null;
    let aquiferGrainsInst: THREE.InstancedMesh | null = null;
    let outflowStreamMesh: THREE.Mesh | null = null;
    let outflowBeakerWater: THREE.Mesh | null = null;
    let darcyScreenTex: THREE.CanvasTexture | null = null;
    let lastDarcyKey = '';
    let waterParticles: THREE.Points | null = null;
    let sampleCore: THREE.Object3D | null = null;
    let isotopeAtomsInst: THREE.InstancedMesh | null = null;
    let gmAnalogNeedle: THREE.Object3D | null = null;
    let gmBlinkLed: THREE.Mesh | null = null;
    let decayParticles: THREE.Points | null = null;
    let gmScreenTex: THREE.CanvasTexture | null = null;
    let lastGmKey = '';
    const tempMatrix = new THREE.Matrix4();
    const tempScaleVec = new THREE.Vector3();
    const tempColor = new THREE.Color();
    // Plate Volcano handles
    let magmaChamberMesh: THREE.Mesh | null = null;
    let magmaConduitMesh: THREE.Mesh | null = null;
    let volcanoCraterGlow: THREE.Mesh | null = null;
    let volcanoPlumePoints: THREE.Points | null = null;
    let volcanoPlumeSeeds: Float32Array | null = null;
    let volcanoBombsInst: THREE.InstancedMesh | null = null;
    let magmaDiapirsInst: THREE.InstancedMesh | null = null;
    let lavaFlowMat: THREE.MeshStandardMaterial | null = null;
    let volcanoScreenTex: THREE.CanvasTexture | null = null;
    let lastVolcanoKey = '';
    const benioffDots: THREE.Mesh[] = [];
    // Tsunami Shoaling handles
    let tsunamiWaveGeo: THREE.PlaneGeometry | null = null;
    let tsunamiWaveBaseX: Float32Array | null = null;
    let tsunamiBuoyGroup: THREE.Group | null = null;
    let tsunamiFoamInst: THREE.InstancedMesh | null = null;
    let tsunamiOrbitalInst: THREE.InstancedMesh | null = null;
    let lighthouseBeamPivot: THREE.Group | null = null;
    let tsunamiScreenTex: THREE.CanvasTexture | null = null;
    let lastTsunamiKey = '';
    const extraDisposables: Array<{ dispose: () => void }> = [];

    if (moduleId === 'earth-seismic-waves') {
      const mantleStrata = createGeologicalStrataTextures('mantle');
      const crustStrata = createGeologicalStrataTextures('crust');
      const sedStrata = createGeologicalStrataTextures('sediment');
      if (mantleStrata) extraDisposables.push(mantleStrata);
      if (crustStrata) extraDisposables.push(crustStrata);
      if (sedStrata) extraDisposables.push(sedStrata);

      const seismicBlockShadow = createContactShadowPlane(4.45, 2.45, 0.38);
      seismicBlockShadow.position.set(0, 0.008, 0.15);
      rootGroup.add(seismicBlockShadow);

      // Geological block pushed slightly back so the front cross-section cutaway (z = +0.9..+2.0) reveals the underground hypocenter
      const mantle = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 1.0, 2.8),
        new THREE.MeshStandardMaterial({
          color: mantleStrata ? 0xffffff : 0x9a3412,
          map: mantleStrata?.map ?? null,
          normalMap: mantleStrata?.normalMap ?? null,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: mantleStrata?.roughnessMap ?? null,
          emissive: 0x7c2d12,
          emissiveIntensity: 0.34,
          roughness: 0.78,
        })
      );
      mantle.position.set(0, 0.5, -0.5);
      mantle.castShadow = true;
      mantle.receiveShadow = true;
      rootGroup.add(mantle);

      const sedimentaryStratum = new THREE.Mesh(
        new THREE.BoxGeometry(7.82, 0.16, 2.82),
        new THREE.MeshStandardMaterial({
          color: sedStrata ? 0xffffff : 0xb45309,
          map: sedStrata?.map ?? null,
          normalMap: sedStrata?.normalMap ?? null,
          normalScale: new THREE.Vector2(0.45, 0.45),
          roughnessMap: sedStrata?.roughnessMap ?? null,
          roughness: 0.84,
        })
      );
      sedimentaryStratum.position.set(0, 1.06, -0.5);
      rootGroup.add(sedimentaryStratum);

      const crust = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 0.38, 2.8),
        new THREE.MeshStandardMaterial({
          color: crustStrata ? 0xffffff : 0x475569,
          map: crustStrata?.map ?? null,
          normalMap: crustStrata?.normalMap ?? null,
          normalScale: new THREE.Vector2(0.52, 0.52),
          roughnessMap: crustStrata?.roughnessMap ?? null,
          roughness: 0.72,
          metalness: 0.08,
        })
      );
      crust.position.set(0, 1.32, -0.5);
      crust.castShadow = true;
      crust.receiveShadow = true;
      rootGroup.add(crust);

      const topsoilCap = new THREE.Mesh(
        new THREE.BoxGeometry(7.84, 0.05, 2.84),
        new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.88 })
      );
      topsoilCap.position.set(0, 1.535, -0.5);
      topsoilCap.receiveShadow = true;
      rootGroup.add(topsoilCap);

      // Transparent glass geological cutaway chamber in front (+z) showing crust/mantle strata
      const frontCutawayChamber = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 1.52, 1.2),
        new THREE.MeshPhysicalMaterial({
          color: 0x94a3b8,
          transparent: true,
          opacity: 0.16,
          roughness: 0.12,
          depthWrite: false,
        })
      );
      frontCutawayChamber.position.set(0, 0.76, 1.5);
      rootGroup.add(frontCutawayChamber);

      const stratumHorizon = new THREE.Mesh(
        new THREE.BoxGeometry(7.82, 0.03, 1.22),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.5 })
      );
      stratumHorizon.position.set(0, 1.0, 1.5);
      rootGroup.add(stratumHorizon);

      focusSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 22, 22),
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xe11d48,
          emissiveIntensity: 1.15,
          roughness: 0.2,
        })
      );
      focusSphere.position.set(-2.3, 0.65, 1.25);
      focusSphere.name = 'Hiposentrum Gempa';
      focusSphere.userData = {
        draggableParam: 'focalDepth',
        min: 5,
        max: 150,
        step: 5,
        label: 'Kedalaman Hiposentrum h (km)',
        hoverColor: 0xf43f5e,
      };
      rootGroup.add(focusSphere);

      focusSubsurfacePulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 20, 20),
        new THREE.MeshBasicMaterial({
          color: 0xfb7185,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })
      );
      focusSubsurfacePulse.position.copy(focusSphere.position);
      rootGroup.add(focusSubsurfacePulse);

      // Vertical focal ray connecting underground Hiposentrum straight up to surface Episentrum
      focalRayBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.9, 12),
        new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.85 })
      );
      focalRayBeam.position.set(-2.3, 1.1, 1.25);
      rootGroup.add(focalRayBeam);

      const epicenterMarker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.14, 0.24, 16),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.65 })
      );
      epicenterMarker.position.set(-2.3, 1.62, 0.25);
      epicenterMarker.name = 'Episentrum Permukaan';
      rootGroup.add(epicenterMarker);

      // Travel path ray connecting subsurface Hypocenter -> surface Seismograph Station
      const travelGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-2.3, 0.65, 1.25),
        new THREE.Vector3(1.8, 1.56, 0.25),
      ]);
      travelVectorLine = new THREE.Line(
        travelGeom,
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
      );
      rootGroup.add(travelVectorLine);

      pRing = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.42, 40),
        new THREE.MeshBasicMaterial({
          color: 0x0ea5e9,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
        })
      );
      pRing.rotation.x = -Math.PI / 2;
      pRing.position.set(-2.3, 1.54, 0.25);
      rootGroup.add(pRing);

      sRing = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.47, 40),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      sRing.rotation.x = -Math.PI / 2;
      sRing.position.set(-2.3, 1.56, 0.25);
      rootGroup.add(sRing);

      // Subsurface hemispherical 3D P-wave (cyan) & S-wave (amber) wavefront domes propagating inside cutaway
      pSubDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          wireframe: true,
          transparent: true,
          opacity: 0.42,
        })
      );
      pSubDome.position.copy(focusSphere.position);
      sSubDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          wireframe: true,
          transparent: true,
          opacity: 0.48,
        })
      );
      sSubDome.position.copy(focusSphere.position);
      rootGroup.add(pSubDome, sSubDome);

      // Diagonal Tectonic Fault Plane Fracture visible on cutaway front face
      const faultPlane = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 1.85, 3.85),
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xbe123c,
          emissiveIntensity: 0.65,
          transparent: true,
          opacity: 0.52,
        })
      );
      faultPlane.position.set(-2.3, 0.78, 0.2);
      faultPlane.rotation.z = -0.34;
      rootGroup.add(faultPlane);

      // Miniature surface town buildings near epicenter & mid-field that vibrate during S-wave arrival
      const buildSeismicTower = (xPos: number, zPos: number, h: number) => {
        const bGroup = new THREE.Group();
        bGroup.position.set(xPos, 1.56, zPos);
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, h, 0.34),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 })
        );
        tower.position.y = h * 0.5;
        tower.castShadow = true;
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.06, 0.38),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
        );
        roof.position.y = h + 0.03;
        const winBand = new THREE.Mesh(
          new THREE.BoxGeometry(0.37, h * 0.58, 0.24),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5, roughness: 0.2 })
        );
        winBand.position.y = h * 0.52;
        bGroup.add(tower, roof, winBand);
        rootGroup.add(bGroup);
        return bGroup;
      };
      seismicBuildingA = buildSeismicTower(-1.42, -0.45, 0.58);
      seismicBuildingB = buildSeismicTower(-0.62, -0.92, 0.42);

      // Precision Glass-Domed Drum Seismograph Observatory Station
      stationGroup = new THREE.Group();
      stationGroup.position.set(1.8, 1.54, 0.25);
      stationGroup.userData = {
        draggableParam: 'epicenterDistance',
        min: 10,
        max: 500,
        step: 10,
        label: 'Jarak Episentrum D (km)',
        hoverColor: 0x10b981,
      };
      const brassSeisMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.84, roughness: 0.24 });
      const steelSeisMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.24 });
      const stationPlinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.64, 0.14, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.35 })
      );
      stationPlinth.position.y = 0.07;
      stationPlinth.castShadow = true;
      const brassRim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.032, 10, 28), brassSeisMat);
      brassRim.rotation.x = Math.PI / 2;
      brassRim.position.y = 0.14;
      stationGroup.add(stationPlinth, brassRim);

      const stationBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.2, 0.54),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.42, roughness: 0.32 })
      );
      stationBody.position.y = 0.24;
      stationBody.castShadow = true;
      stationGroup.add(stationBody);

      // Procedural Seismogram Paper Trace Texture wrapped around the spinning recording drum
      let drumTraceTex: THREE.CanvasTexture | null = null;
      if (typeof document !== 'undefined') {
        const dCanvas = document.createElement('canvas');
        dCanvas.width = 256;
        dCanvas.height = 128;
        const dCtx = dCanvas.getContext('2d');
        if (dCtx) {
          dCtx.fillStyle = '#f8fafc';
          dCtx.fillRect(0, 0, 256, 128);
          dCtx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
          dCtx.lineWidth = 1;
          for (let gx = 0; gx < 256; gx += 16) {
            dCtx.beginPath();
            dCtx.moveTo(gx, 0);
            dCtx.lineTo(gx, 128);
            dCtx.stroke();
          }
          dCtx.strokeStyle = '#e11d48';
          dCtx.lineWidth = 2.2;
          dCtx.beginPath();
          for (let px = 0; px < 256; px++) {
            const pWave = px > 54 && px < 110 ? Math.sin((px - 54) * 0.8) * 10 * Math.exp(-(px - 54) * 0.025) : 0;
            const sWave = px > 132 ? Math.sin((px - 132) * 0.55) * 32 * Math.exp(-(px - 132) * 0.018) : 0;
            const py = 64 + pWave + sWave;
            if (px === 0) dCtx.moveTo(px, py);
            else dCtx.lineTo(px, py);
          }
          dCtx.stroke();
        }
        drumTraceTex = new THREE.CanvasTexture(dCanvas);
        drumTraceTex.colorSpace = THREE.SRGBColorSpace;
        extraDisposables.push(drumTraceTex);
      }

      recordingDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.44, 24),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: drumTraceTex,
          roughness: 0.42,
        })
      );
      recordingDrum.rotation.z = Math.PI / 2;
      recordingDrum.position.set(0, 0.52, -0.06);
      stationGroup.add(recordingDrum);

      // Pendulum Pivot Post + Counterweight Mass + Ink Stylus Needle
      const pendPost = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.62, 12), brassSeisMat);
      pendPost.position.set(-0.32, 0.48, 0.14);
      const pendMass = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 16), brassSeisMat);
      pendMass.position.set(-0.18, 0.56, 0.14);
      stationGroup.add(pendPost, pendMass);

      stationNeedle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.014, 0.52, 10),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xeab308, emissiveIntensity: 0.65 })
      );
      stationNeedle.position.set(0, 0.68, 0.12);
      stationGroup.add(stationNeedle);

      // Clear Borosilicate Weather Dome + Telemetry Antenna Mast
      const weatherDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.54, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
        createBorosilicateGlassMaterial(isLiteOrSw, { tintOpacity: 0.24, color: 0xe0f2fe })
      );
      weatherDome.position.y = 0.14;
      const antennaMast = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.52, 10), steelSeisMat);
      antennaMast.position.set(0.46, 0.4, -0.22);
      const antennaTip = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.4 })
      );
      antennaTip.position.set(0.46, 0.68, -0.22);
      stationGroup.add(weatherDome, antennaMast, antennaTip);
      rootGroup.add(stationGroup);

      // Grounded Benchtop BMKG Live 3-Component Seismogram Console (front-left bench facing isometric camera)
      const seisConsoleGroup = new THREE.Group();
      seisConsoleGroup.position.set(-2.15, 0, 2.24);
      seisConsoleGroup.rotation.y = 0.28;
      const seisConsoleShadow = createContactShadowPlane(1.42, 0.56, 0.36);
      seisConsoleShadow.position.set(0, 0.008, 0);
      seisConsoleGroup.add(seisConsoleShadow);
      const seisConsoleBody = new THREE.Mesh(
        new THREE.BoxGeometry(2.32, 1.16, 0.62),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.34 })
      );
      seisConsoleBody.position.y = 0.58;
      seisConsoleBody.castShadow = true;
      const seisConsoleTrim = new THREE.Mesh(
        new THREE.BoxGeometry(2.36, 0.05, 0.66),
        brassSeisMat
      );
      seisConsoleTrim.position.y = 1.18;
      seisConsoleGroup.add(seisConsoleBody, seisConsoleTrim);

      if (typeof document !== 'undefined') {
        seismicLiveCanvas = document.createElement('canvas');
        seismicLiveCanvas.width = 512;
        seismicLiveCanvas.height = 256;
        seismicLiveTex = new THREE.CanvasTexture(seismicLiveCanvas);
        seismicLiveTex.colorSpace = THREE.SRGBColorSpace;
        extraDisposables.push(seismicLiveTex);

        // Draw initial frame synchronously so console is populated immediately on frame 0
        const initCtx = seismicLiveCanvas.getContext('2d');
        if (initCtx) {
          initCtx.fillStyle = '#060c18';
          initCtx.fillRect(0, 0, 512, 256);
          initCtx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
          initCtx.lineWidth = 3;
          initCtx.strokeRect(4, 4, 504, 248);
          initCtx.fillStyle = '#94a3b8';
          initCtx.font = 'bold 16px monospace';
          initCtx.fillText('BMKG SEISMOGRAM · LIVE P/S', 18, 28);
          initCtx.strokeStyle = '#38bdf8';
          initCtx.lineWidth = 2.6;
          initCtx.beginPath();
          for (let x = 18; x < 494; x += 2) {
            const env = x > 180 ? Math.exp(-(x - 180) * 0.01) * 42 : x > 95 ? Math.exp(-(x - 95) * 0.018) * 18 : 2;
            const py = 128 + Math.sin(x * 0.42) * env;
            if (x === 18) initCtx.moveTo(x, py);
            else initCtx.lineTo(x, py);
          }
          initCtx.stroke();
          initCtx.fillStyle = '#34d399';
          initCtx.font = 'bold 17px monospace';
          initCtx.fillText('Δt(S-P) = 14.1 s', 18, 238);
          seismicLiveTex.needsUpdate = true;
        }

        const seisScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(2.12, 0.96),
          new THREE.MeshBasicMaterial({ map: seismicLiveTex })
        );
        seisScreen.position.set(0, 0.6, 0.318);
        seisConsoleGroup.add(seisScreen);
      }
      rootGroup.add(seisConsoleGroup);

      interactiveObjects.push(stationGroup, focusSphere);
      anchorDefs.push(
        { id: 'focus', text: 'Hiposentrum & Bidang Sesar', obj: focusSphere, offsetY: 0.48, dotColor: '#f43f5e' },
        { id: 'station', text: 'Stasiun Seismograf & Drum P/S', obj: stationGroup, offsetY: 1.24, dotColor: '#10b981' }
      );
    } else if (moduleId === 'earth-greenhouse-radiation') {
      // 1. Observatory Globe Pedestal & Calibrated Brass Meridian Gimbal
      const standGroup = new THREE.Group();
      standGroup.position.set(-0.35, 0, 0);

      const basePlinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.26, 0.2, 36),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.35 })
      );
      basePlinth.position.y = 0.1;
      basePlinth.castShadow = true;
      basePlinth.receiveShadow = true;
      standGroup.add(basePlinth);

      const brassCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.92, 0.98, 0.08, 36),
        new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.82, roughness: 0.24 })
      );
      brassCollar.position.y = 0.24;
      standGroup.add(brassCollar);

      const standStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.15, 0.52, 20),
        new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.26 })
      );
      standStem.position.y = 0.52;
      standStem.castShadow = true;
      standGroup.add(standStem);

      // Tilted 23.4° calibrated brass meridian C-cradle
      const meridianCradle = new THREE.Mesh(
        new THREE.TorusGeometry(1.76, 0.048, 14, 56, Math.PI * 1.15),
        new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.25 })
      );
      meridianCradle.position.set(0, 2.38, 0);
      meridianCradle.rotation.z = -Math.PI * 0.575;
      meridianCradle.castShadow = true;
      standGroup.add(meridianCradle);

      const axisPinMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 });
      const topPin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.32, 12), axisPinMat);
      topPin.position.set(0, 4.02, 0);
      const botPin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 12), axisPinMat);
      botPin.position.set(0, 0.78, 0);
      standGroup.add(topPin, botPin);

      // 2. High-detail Procedural PBR Earth Globe (oceans, continents, mountains, glossy/matte roughness)
      const earthAlbedoTex = createPlanetSurfaceTexture({
        baseHex: '#0369a1',
        accentHex: '#2f855a',
        style: 'terrestrial',
      });
      const earthPbrMaps = createTerrestrialPbrMaps();
      if (earthAlbedoTex) extraDisposables.push(earthAlbedoTex);
      if (earthPbrMaps) {
        extraDisposables.push(earthPbrMaps.roughnessMap, earthPbrMaps.bumpMap);
      }

      const earthPivot = new THREE.Group();
      earthPivot.position.set(0, 2.38, 0);
      earthPivot.rotation.z = 0.24; // axial tilt

      earthMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.48, 48, 48),
        new THREE.MeshStandardMaterial({
          map: earthAlbedoTex ?? undefined,
          roughnessMap: earthPbrMaps?.roughnessMap ?? undefined,
          bumpMap: earthPbrMaps?.bumpMap ?? undefined,
          bumpScale: 0.035,
          color: earthAlbedoTex ? 0xffffff : 0x1d4ed8,
          roughness: 0.82,
          metalness: 0.08,
        })
      );
      earthMesh.castShadow = true;
      earthMesh.receiveShadow = true;
      earthMesh.name = 'Bola Bumi & Albedo Permukaan';
      earthMesh.userData = {
        draggableParam: 'surfaceAlbedo',
        min: 0.08,
        max: 0.8,
        step: 0.02,
        label: 'Albedo Permukaan A',
        hoverColor: 0x38bdf8,
      };
      earthPivot.add(earthMesh);

      // Dynamic North & South Polar Ice Caps responding to surfaceAlbedo
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.24,
        metalness: 0.05,
        emissive: 0xe0f2fe,
        emissiveIntensity: 0.14,
      });
      polarCapMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.495, 32, 16, 0, Math.PI * 2, 0, 0.52),
        iceMat
      );
      earthMesh.add(polarCapMesh);

      southPolarCapMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.495, 32, 16, 0, Math.PI * 2, Math.PI - 0.48, 0.48),
        iceMat
      );
      earthMesh.add(southPolarCapMesh);

      // Procedural swirling atmospheric cloud layer
      let cloudTex: THREE.CanvasTexture | null = null;
      if (typeof document !== 'undefined') {
        const cCanvas = document.createElement('canvas');
        cCanvas.width = 256;
        cCanvas.height = 128;
        const cCtx = cCanvas.getContext('2d');
        if (cCtx) {
          cCtx.clearRect(0, 0, 256, 128);
          for (let i = 0; i < 65; i++) {
            const cx = ((i * 53.7) % 256);
            const cy = 18 + ((i * 37.3) % 92);
            const rx = 14 + (i % 5) * 7;
            const ry = 4 + (i % 3) * 3;
            const g = cCtx.createRadialGradient(cx, cy, 1, cx, cy, rx);
            g.addColorStop(0, 'rgba(255,255,255,0.68)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            cCtx.fillStyle = g;
            cCtx.beginPath();
            cCtx.ellipse(cx, cy, rx, ry, 0.15 * Math.sin(i), 0, Math.PI * 2);
            cCtx.fill();
          }
          cloudTex = new THREE.CanvasTexture(cCanvas);
          cloudTex.colorSpace = THREE.SRGBColorSpace;
          cloudTex.wrapS = THREE.RepeatWrapping;
          extraDisposables.push(cloudTex);
        }
      }
      earthCloudMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.535, 36, 36),
        new THREE.MeshStandardMaterial({
          map: cloudTex ?? undefined,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
          roughness: 0.9,
        })
      );
      earthPivot.add(earthCloudMesh);
      standGroup.add(earthPivot);

      // 3. Fresnel CO2 Greenhouse Shell & Interactive Rim Ring
      const fresnelAtmoMat = createFresnelAtmosphereMaterial({
        colorHex: 0x0284c7,
        power: 2.1,
        intensity: 0.95,
        baseOpacity: 0.14,
        additive: false,
      });
      extraDisposables.push(fresnelAtmoMat);
      atmoShell = new THREE.Mesh(new THREE.SphereGeometry(1.9, 40, 40), fresnelAtmoMat);
      atmoShell.position.set(0, 2.38, 0);
      standGroup.add(atmoShell);

      atmoRimRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.92, 0.042, 14, 72),
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          emissive: 0xd97706,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.85,
          roughness: 0.28,
        })
      );
      atmoRimRing.position.set(0, 2.38, 0);
      atmoRimRing.name = 'Selubung Gas Rumah Kaca CO₂';
      atmoRimRing.userData = {
        draggableParam: 'co2Concentration',
        min: 180,
        max: 1000,
        step: 10,
        label: 'Konsentrasi CO₂ (ppm)',
        hoverColor: 0xf97316,
      };
      standGroup.add(atmoRimRing);

      // 4. Solar Collimator Emitter (left) + Animated Shortwave Photon Pulses + Albedo Reflection Beam
      const lampStand = new THREE.Group();
      lampStand.position.set(-4.35, 0, 0);
      const lampFoot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.55, 0.16, 20),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 })
      );
      lampFoot.position.y = 0.08;
      lampFoot.castShadow = true;
      const lampPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 2.25, 14),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.28 })
      );
      lampPost.position.y = 1.24;
      const lampHousing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.44, 0.72, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.3 })
      );
      lampHousing.rotation.z = Math.PI / 2;
      lampHousing.position.set(0.15, 2.38, 0);
      lampHousing.castShadow = true;
      const lampLens = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 24, 24),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.45,
          roughness: 0.15,
        })
      );
      lampLens.scale.set(0.55, 1, 1);
      lampLens.position.set(0.52, 2.38, 0);
      lampStand.add(lampFoot, lampPost, lampHousing, lampLens);
      rootGroup.add(lampStand);

      // Static subtle guide rays + animated instanced shortwave solar photons
      const guideRayMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.24,
      });
      for (let i = -1; i <= 1; i++) {
        const guideRay = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.1, 8), guideRayMat);
        guideRay.rotation.z = Math.PI / 2;
        guideRay.position.set(-2.95, 2.38 + i * 0.62, 0);
        rootGroup.add(guideRay);
      }

      const photonCount = 24;
      solarPhotonsInst = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.075, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xfde047 }),
        photonCount
      );
      rootGroup.add(solarPhotonsInst);

      // Reflected Albedo Ray bouncing off Earth back to upper-left space
      albedoReflectBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.052, 1.85, 12),
        new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.75,
          transparent: true,
          opacity: 0.68,
        })
      );
      albedoReflectBeam.position.set(-2.35, 3.65, 0.18);
      albedoReflectBeam.rotation.z = 0.78;
      rootGroup.add(albedoReflectBeam);

      // 5. Trapped Back-Radiation IR Loops inside CO2 layer + Escaping IR Arrow
      irTrappedGroup = new THREE.Group();
      irTrappedGroup.position.set(-0.35, 2.38, 0);
      const irLoopMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      });
      const irAngles = [0.25, 1.3, 2.35, -0.75, -1.95];
      irAngles.forEach((ang, idx) => {
        const yOff = (idx % 2 === 0 ? 1 : -1) * (0.25 + (idx % 3) * 0.16);
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(Math.cos(ang) * 1.52, yOff - 0.18, Math.sin(ang) * 1.52),
          new THREE.Vector3(Math.cos(ang + 0.25) * 1.92, yOff + 0.16, Math.sin(ang + 0.25) * 1.92),
          new THREE.Vector3(Math.cos(ang + 0.45) * 1.54, yOff + 0.26, Math.sin(ang + 0.45) * 1.54)
        );
        const arcMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.026, 8, false), irLoopMat);
        irTrappedGroup?.add(arcMesh);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.17, 10), irLoopMat);
        tip.position.copy(curve.getPoint(1));
        tip.lookAt(0, yOff, 0);
        tip.rotateX(Math.PI / 2);
        irTrappedGroup?.add(tip);
      });
      rootGroup.add(irTrappedGroup);

      // Escaping Outgoing Longwave IR arrow (top-right, shrinks as CO2 traps more IR)
      irEscapeArrow = new THREE.Group();
      irEscapeArrow.position.set(1.52, 3.25, 0);
      irEscapeArrow.rotation.z = -0.62;
      const escMat = new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.65,
      });
      const escShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.15, 10), escMat);
      escShaft.position.y = 0.55;
      const escCone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.26, 12), escMat);
      escCone.position.y = 1.2;
      irEscapeArrow.add(escShaft, escCone);
      rootGroup.add(irEscapeArrow);

      rootGroup.add(standGroup);

      // 6. Benchtop Radiative Energy Budget OLED Console (right front)
      const radConsoleGroup = new THREE.Group();
      radConsoleGroup.position.set(3.25, 0, 0.85);
      radConsoleGroup.rotation.y = -0.35;
      const consoleBody = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 1.28, 0.88),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.52, roughness: 0.36 })
      );
      consoleBody.position.y = 0.64;
      consoleBody.castShadow = true;
      consoleBody.receiveShadow = true;
      radConsoleGroup.add(consoleBody);

      const bezelFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.04, 1.06, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 })
      );
      bezelFrame.position.set(0, 0.72, 0.43);
      radConsoleGroup.add(bezelFrame);

      greenhouseScreenTex = createInstrumentPanelTexture({
        title: 'NERACA RADIASI BUMI',
        primaryText: 'Ts = 15.0 °C',
        secondaryText: 'CO₂ 420 ppm · A 0.30',
        accentHex: '#38bdf8',
      });
      if (greenhouseScreenTex) {
        extraDisposables.push(greenhouseScreenTex);
        const screenPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1.9, 0.94),
          new THREE.MeshBasicMaterial({ map: greenhouseScreenTex })
        );
        screenPlane.position.set(0, 0.72, 0.478);
        radConsoleGroup.add(screenPlane);
      }
      rootGroup.add(radConsoleGroup);

      interactiveObjects.push(earthMesh, atmoRimRing);
      anchorDefs.push(
        { id: 'earth', text: 'Bumi & Albedo Permukaan (A)', obj: earthMesh, offsetY: 1.72, dotColor: '#0ea5e9' },
        { id: 'atmo', text: 'Selubung CO₂ & Balik Radiasi IR', obj: atmoRimRing, offsetY: 2.08, dotColor: '#ea580c' }
      );
    } else if (moduleId === 'earth-hydrology-darcy') {
      // 1. Precision Hydrogeology Darcy Permeameter Flume Chassis
      const tankGroup = new THREE.Group();
      tankGroup.position.set(-0.45, 1.38, 0);

      // Base steel plinth under flume
      const flumeBase = new THREE.Mesh(
        new THREE.BoxGeometry(6.95, 0.22, 2.75),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.62, roughness: 0.34 })
      );
      flumeBase.position.set(0, -1.27, 0);
      flumeBase.castShadow = true;
      flumeBase.receiveShadow = true;
      tankGroup.add(flumeBase);

      // Four anodized aluminum corner struts & top/bottom perimeter bars
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.25 });
      const cornerCoords: Array<[number, number]> = [
        [-3.36, -1.28],
        [3.36, -1.28],
        [-3.36, 1.28],
        [3.36, 1.28],
      ];
      cornerCoords.forEach(([cx, cz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.42, 0.11), frameMat);
        post.position.set(cx, 0.02, cz);
        post.castShadow = true;
        tankGroup.add(post);
      });
      const topFrontBar = new THREE.Mesh(new THREE.BoxGeometry(6.82, 0.08, 0.09), frameMat);
      topFrontBar.position.set(0, 1.19, 1.28);
      const topBackBar = new THREE.Mesh(new THREE.BoxGeometry(6.82, 0.08, 0.09), frameMat);
      topBackBar.position.set(0, 1.19, -1.28);
      tankGroup.add(topFrontBar, topBackBar);

      // Graduated horizontal distance ruler L (m) mounted on front plinth edge
      if (typeof document !== 'undefined') {
        const rulerCanvas = document.createElement('canvas');
        rulerCanvas.width = 512;
        rulerCanvas.height = 64;
        const rCtx = rulerCanvas.getContext('2d');
        if (rCtx) {
          rCtx.fillStyle = '#0f172a';
          rCtx.fillRect(0, 0, 512, 64);
          rCtx.strokeStyle = '#38bdf8';
          rCtx.lineWidth = 2;
          rCtx.strokeRect(2, 2, 508, 60);
          rCtx.fillStyle = '#e2e8f0';
          rCtx.font = 'bold 18px "IBM Plex Mono", monospace';
          rCtx.textAlign = 'center';
          for (let tick = 0; tick <= 10; tick++) {
            const x = 26 + tick * 46;
            rCtx.strokeStyle = tick % 2 === 0 ? '#f8fafc' : '#64748b';
            rCtx.beginPath();
            rCtx.moveTo(x, 4);
            rCtx.lineTo(x, tick % 2 === 0 ? 24 : 15);
            rCtx.stroke();
            if (tick % 2 === 0) {
              rCtx.fillText(`${tick * 10}m`, x, 48);
            }
          }
          const rulerTex = new THREE.CanvasTexture(rulerCanvas);
          rulerTex.colorSpace = THREE.SRGBColorSpace;
          extraDisposables.push(rulerTex);
          const rulerPlate = new THREE.Mesh(
            new THREE.PlaneGeometry(6.5, 0.24),
            new THREE.MeshBasicMaterial({ map: rulerTex })
          );
          rulerPlate.position.set(0, -1.27, 1.385);
          tankGroup.add(rulerPlate);
        }
      }

      // Borosilicate acrylic viewing tank
      const darcyCrustTex = createGeologicalStrataTextures('crust');
      const darcySedTex = createGeologicalStrataTextures('sediment');
      if (darcyCrustTex) extraDisposables.push(darcyCrustTex);
      if (darcySedTex) extraDisposables.push(darcySedTex);

      const darcyTankShadow = createContactShadowPlane(3.9, 1.75, 0.36);
      darcyTankShadow.position.set(0, -1.352, 0);
      tankGroup.add(darcyTankShadow);

      const tank = new THREE.Mesh(
        new THREE.BoxGeometry(6.68, 2.32, 2.52),
        createBorosilicateGlassMaterial(isLiteOrSw, { tintOpacity: 0.22, color: 0xdbeafe })
      );
      tankGroup.add(tank);

      // 2. Stratified Aquifer Core + Instanced Porous Mineral Grains
      const bedrock = new THREE.Mesh(
        new THREE.BoxGeometry(6.54, 0.34, 1.68),
        new THREE.MeshStandardMaterial({
          color: darcyCrustTex ? 0xffffff : 0x475569,
          map: darcyCrustTex?.map ?? null,
          normalMap: darcyCrustTex?.normalMap ?? null,
          normalScale: new THREE.Vector2(0.5, 0.5),
          roughnessMap: darcyCrustTex?.roughnessMap ?? null,
          roughness: 0.9,
        })
      );
      bedrock.position.set(0, -0.98, -0.34);
      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(6.54, 0.96, 1.68),
        new THREE.MeshStandardMaterial({
          color: darcySedTex ? 0xffffff : 0x92400e,
          map: darcySedTex?.map ?? null,
          normalMap: darcySedTex?.normalMap ?? null,
          normalScale: new THREE.Vector2(0.5, 0.5),
          roughnessMap: darcySedTex?.roughnessMap ?? null,
          roughness: 0.92,
        })
      );
      soil.position.set(0, -0.33, -0.34);
      soil.castShadow = true;
      soil.receiveShadow = true;
      const capillaryZone = new THREE.Mesh(
        new THREE.BoxGeometry(6.54, 0.16, 1.68),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.86 })
      );
      capillaryZone.position.set(0, 0.23, -0.34);
      const topsoilCap = new THREE.Mesh(
        new THREE.BoxGeometry(6.54, 0.18, 1.68),
        new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.88 })
      );
      topsoilCap.position.set(0, 0.4, -0.34);

      const waterTableZone = new THREE.Mesh(
        new THREE.BoxGeometry(6.54, 1.38, 0.72),
        new THREE.MeshBasicMaterial({
          color: 0x0284c7,
          transparent: true,
          opacity: 0.17,
          depthWrite: false,
        })
      );
      waterTableZone.position.set(0, -0.45, 0.86);
      tankGroup.add(bedrock, soil, capillaryZone, topsoilCap, waterTableZone);

      // Instanced porous aquifer grains along the cutaway front face (reflects K conductivity)
      const grainCount = 150;
      aquiferGrainsInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.085, 0),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.82, metalness: 0.06 }),
        grainCount
      );
      for (let i = 0; i < grainCount; i++) {
        const gx = -3.05 + ((i * 37.13) % 6.1);
        const gy = -0.82 + ((i * 19.37) % 1.02);
        const gz = 0.46 + ((i * 7.11) % 0.14);
        const sc = 0.65 + ((i * 13) % 10) * 0.08;
        tempMatrix.makeTranslation(gx, gy, gz);
        tempMatrix.scale(new THREE.Vector3(sc, sc * 0.85, sc * 0.7));
        aquiferGrainsInst.setMatrixAt(i, tempMatrix);
      }
      aquiferGrainsInst.instanceMatrix.needsUpdate = true;
      tankGroup.add(aquiferGrainsInst);

      // 3. Twin Graduated Borosilicate Piezometer Standpipes + Brass Compression Collars
      const pipeMat = createBorosilicateGlassMaterial(isLiteOrSw, { tintOpacity: 0.36, color: 0xe2e8f0 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.24 });
      const piezoScaleTex = createGraduatedScaleTexture(30, 'm', 15, {
        strokeColor: 'rgba(241, 245, 249, 0.95)',
        width: 192,
        height: 384,
      });
      if (piezoScaleTex) extraDisposables.push(piezoScaleTex);

      const buildPiezometerCollar = (xPos: number) => {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.16, 20), brassMat);
        collar.position.set(xPos, 0.56, 0);
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 20), frameMat);
        flange.position.set(xPos, 0.48, 0);
        tankGroup.add(collar, flange);
      };

      const huluPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.35, 22), pipeMat);
      huluPipe.position.set(-2.25, 1.78, 0);
      tankGroup.add(huluPipe);
      buildPiezometerCollar(-2.25);

      if (piezoScaleTex) {
        const huluScale = new THREE.Mesh(
          new THREE.CylinderGeometry(0.248, 0.248, 2.15, 22, 1, true, -0.8, 1.6),
          new THREE.MeshBasicMaterial({ map: piezoScaleTex, transparent: true, depthWrite: false })
        );
        huluScale.position.set(-2.25, 1.78, 0);
        tankGroup.add(huluScale);
      }

      huluWaterCol = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 1.5, 20),
        new THREE.MeshStandardMaterial({
          color: 0x0ea5e9,
          emissive: 0x0284c7,
          emissiveIntensity: 0.42,
          roughness: 0.15,
        })
      );
      huluWaterCol.position.set(-2.25, 1.4, 0);
      huluWaterCol.name = 'Piezometer Hulu (Δh)';
      huluWaterCol.userData = {
        draggableParam: 'hydraulicHeadDiff',
        min: 1,
        max: 30,
        step: 1,
        label: 'Beda Tinggi Hidrolik Δh (m)',
        hoverColor: 0x38bdf8,
      };
      tankGroup.add(huluWaterCol);

      const hilirPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.95, 22), pipeMat);
      hilirPipe.position.set(2.25, 1.58, 0);
      tankGroup.add(hilirPipe);
      buildPiezometerCollar(2.25);

      if (piezoScaleTex) {
        const hilirScale = new THREE.Mesh(
          new THREE.CylinderGeometry(0.248, 0.248, 1.75, 22, 1, true, -0.8, 1.6),
          new THREE.MeshBasicMaterial({ map: piezoScaleTex, transparent: true, depthWrite: false })
        );
        hilirScale.position.set(2.25, 1.58, 0);
        tankGroup.add(hilirScale);
      }

      const hilirWater = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.62, 20),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.18 })
      );
      hilirWater.position.set(2.25, 0.94, 0);
      tankGroup.add(hilirWater);

      // Dynamic Hydraulic Grade Line (HGL) meniscus rod linking Hulu h1 -> Hilir h2
      hglSlopeBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 1.0, 12),
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        })
      );
      tankGroup.add(hglSlopeBar);

      // 4. Right-Side Brass Outflow Spigot + Pouring Water Stream + Graduated Collection Beaker
      const spigotPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.68, 14), brassMat);
      spigotPipe.rotation.z = Math.PI / 2;
      spigotPipe.position.set(3.64, -0.45, 0.35);
      const spigotNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.22, 14), brassMat);
      spigotNozzle.position.set(3.96, -0.56, 0.35);
      const valveWheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.12, 0.024, 10, 20),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.35, roughness: 0.38 })
      );
      valveWheel.rotation.x = Math.PI / 2;
      valveWheel.position.set(3.62, -0.26, 0.35);
      tankGroup.add(spigotPipe, spigotNozzle, valveWheel);

      outflowStreamMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.048, 0.72, 12),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.82,
        })
      );
      outflowStreamMesh.position.set(3.96, -0.94, 0.35);
      tankGroup.add(outflowStreamMesh);

      const beakerProfile = createBeakerProfilePoints(0.46, 0.96, 0.032);
      const beakerGeo = buildLatheFromProfile(beakerProfile, 32);
      const beakerMesh = new THREE.Mesh(beakerGeo, createBorosilicateGlassMaterial(isLiteOrSw, { tintOpacity: 0.34, color: 0xe0f2fe }));
      beakerMesh.position.set(3.96, -1.36, 0.35);
      tankGroup.add(beakerMesh);

      outflowBeakerWater = new THREE.Mesh(
        new THREE.CylinderGeometry(0.41, 0.41, 0.76, 24),
        new THREE.MeshStandardMaterial({
          color: 0x0ea5e9,
          emissive: 0x0284c7,
          emissiveIntensity: 0.3,
          transparent: true,
          opacity: 0.78,
          roughness: 0.14,
        })
      );
      outflowBeakerWater.position.set(3.96, -0.95, 0.35);
      tankGroup.add(outflowBeakerWater);

      // 5. Darcy Flowmeter Digital OLED Console (mounted front-left on open bench)
      const darcyConsole = new THREE.Group();
      darcyConsole.position.set(-2.15, -1.36, 2.24);
      darcyConsole.rotation.y = 0.28;
      const darcyConsoleShadow = createContactShadowPlane(1.12, 0.52, 0.36);
      darcyConsoleShadow.position.set(0, 0.008, 0);
      darcyConsole.add(darcyConsoleShadow);
      const dBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.74, 0.98, 0.56),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.35 })
      );
      dBody.position.y = 0.49;
      dBody.castShadow = true;
      darcyConsole.add(dBody);

      darcyScreenTex = createInstrumentPanelTexture({
        title: 'DARCY FLOWMETER',
        primaryText: 'q = 1.60 m/d',
        secondaryText: 'Q = 16.0 m³/d · i = 0.08',
        accentHex: '#22d3ee',
      });
      if (darcyScreenTex) {
        extraDisposables.push(darcyScreenTex);
        const dScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(1.56, 0.76),
          new THREE.MeshBasicMaterial({ map: darcyScreenTex })
        );
        dScreen.position.set(0, 0.52, 0.288);
        darcyConsole.add(dScreen);
      }
      tankGroup.add(darcyConsole);

      // 6. Front Groundwater Dye-Tracer Streamline Particles
      const count = 175;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 6.2;
        positions[i * 3 + 1] = -1.04 + Math.random() * 1.18;
        positions[i * 3 + 2] = 0.52 + Math.random() * 0.66;
      }
      const waterSprite = createSoftParticleSpriteTexture(48, { ringHighlight: true });
      extraDisposables.push(waterSprite);
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      waterParticles = new THREE.Points(
        geom,
        new THREE.PointsMaterial({
          color: 0x22d3ee,
          map: waterSprite,
          size: 0.25,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        })
      );
      waterParticles.renderOrder = 3;
      tankGroup.add(waterParticles);
      rootGroup.add(tankGroup);

      interactiveObjects.push(huluWaterCol);
      anchorDefs.push(
        { id: 'hulu', text: 'Piezometer Hulu (Δh) & Garis HGL', obj: huluPipe, offsetY: 1.32, dotColor: '#38bdf8' },
        { id: 'aquifer', text: 'Media Akuifer Berpori (K) & Debit Q', obj: soil, offsetY: 0.78, dotColor: '#f59e0b' }
      );
    } else if (moduleId === 'earth-plate-volcano') {
      // 1. Cutaway Tectonic Subduction Block & Asthenosphere Base
      const mantleMat = new THREE.MeshStandardMaterial({
        color: 0x9a3412,
        emissive: 0x7c2d12,
        emissiveIntensity: 0.42,
        roughness: 0.76,
      });
      const asthenosphere = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.92, 3.0), mantleMat);
      asthenosphere.position.set(0, 0.46, 0);
      asthenosphere.castShadow = true;
      asthenosphere.receiveShadow = true;
      rootGroup.add(asthenosphere);

      // Continental Crust Block (Right side, x = -0.35 -> +3.8)
      const contCrust = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.62, 3.02),
        new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.82 })
      );
      contCrust.position.set(1.7, 1.23, 0);
      contCrust.castShadow = true;
      contCrust.receiveShadow = true;
      rootGroup.add(contCrust);

      const contSurface = new THREE.Mesh(
        new THREE.BoxGeometry(4.22, 0.08, 3.04),
        new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.88 })
      );
      contSurface.position.set(1.7, 1.56, 0);
      contSurface.receiveShadow = true;
      rootGroup.add(contSurface);

      // Oceanic Lithosphere Slab (Left horizontal + diving subducting slab into mantle)
      const oceanSlabMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.68,
        metalness: 0.14,
      });
      const oceanPlateFlat = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.3, 2.98), oceanSlabMat);
      oceanPlateFlat.position.set(-2.02, 1.07, 0);
      oceanPlateFlat.castShadow = true;
      oceanPlateFlat.receiveShadow = true;
      rootGroup.add(oceanPlateFlat);

      const subductingSlab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 2.94), oceanSlabMat);
      subductingSlab.position.set(0.35, 0.68, 0.02);
      subductingSlab.rotation.z = -0.52;
      subductingSlab.castShadow = true;
      subductingSlab.name = 'Lempeng Samudra Subduksi (Palung Jawa–Sumatra)';
      rootGroup.add(subductingSlab);

      // Deep Oceanic Trench Water Layer on Left
      const trenchWater = new THREE.Mesh(
        new THREE.BoxGeometry(3.48, 0.34, 2.94),
        new THREE.MeshPhysicalMaterial({
          color: 0x0284c7,
          roughness: 0.14,
          transparent: true,
          opacity: 0.68,
        })
      );
      trenchWater.position.set(-2.05, 1.38, 0);
      rootGroup.add(trenchWater);

      // Wadati-Benioff Seismic Focus Dots embedded flush along cutaway Subduction Interface (z = 1.47 inside ±1.50 block)
      const benioffGeo = new THREE.SphereGeometry(0.068, 12, 12);
      for (let i = 0; i < 4; i++) {
        const bMat = new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xf43f5e,
          emissiveIntensity: 1.35,
        });
        const dot = new THREE.Mesh(benioffGeo, bMat);
        dot.position.set(-0.45 + i * 0.56, 0.98 - i * 0.28, 1.47);
        rootGroup.add(dot);
        benioffDots.push(dot);
      }

      // Glowing Magma Chamber & Rising Conduit (draggable -> volatileGasPct)
      const chamberMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 1.55,
        roughness: 0.32,
      });
      magmaChamberMesh = new THREE.Mesh(new THREE.SphereGeometry(0.54, 24, 20), chamberMat);
      magmaChamberMesh.scale.set(1.32, 0.72, 0.94);
      magmaChamberMesh.position.set(1.45, 0.92, 0.92);
      magmaChamberMesh.name = 'Dapur Magma (Tekanan Gas Volatil)';
      magmaChamberMesh.userData = {
        draggableParam: 'volatileGasPct',
        min: 0.5,
        max: 7.0,
        step: 0.5,
        label: 'Kadar Gas Volatil (%)',
        hoverColor: 0xf97316,
      };
      rootGroup.add(magmaChamberMesh);

      magmaConduitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.24, 2.05, 16),
        chamberMat
      );
      magmaConduitMesh.position.set(1.45, 1.95, 0.2);
      rootGroup.add(magmaConduitMesh);

      // Sculpted Multi-Layered Stratovolcano Caldera via LatheGeometry (concave flanks + summit rim)
      const coneProfile: THREE.Vector2[] = [
        new THREE.Vector2(1.78, 0.0),
        new THREE.Vector2(1.42, 0.28),
        new THREE.Vector2(1.06, 0.72),
        new THREE.Vector2(0.72, 1.24),
        new THREE.Vector2(0.46, 1.68),
        new THREE.Vector2(0.36, 1.76),
        new THREE.Vector2(0.26, 1.62),
        new THREE.Vector2(0.0, 1.56),
      ];
      const volcanoCone = new THREE.Mesh(
        new THREE.LatheGeometry(coneProfile, 36),
        new THREE.MeshStandardMaterial({
          color: 0x44403c,
          roughness: 0.88,
          metalness: 0.06,
        })
      );
      volcanoCone.position.set(1.45, 1.56, 0);
      volcanoCone.scale.set(1.0, 1.0, 0.82);
      volcanoCone.castShadow = true;
      volcanoCone.receiveShadow = true;
      volcanoCone.name = 'Kerucut Stratovolkano (Kadar Silika SiO₂)';
      volcanoCone.userData = {
        draggableParam: 'magmaSilicaPct',
        min: 45,
        max: 75,
        step: 1,
        label: 'Kadar Silika Magma SiO₂ (%)',
        hoverColor: 0xf59e0b,
      };
      rootGroup.add(volcanoCone);

      // Glowing 3D Branching Lava Flow Rivulets descending flanks (reacts to magma viscosity/silica)
      lavaFlowMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 1.4,
        roughness: 0.35,
      });
      const lavaPaths = [
        [
          new THREE.Vector3(1.45, 3.26, 0.2),
          new THREE.Vector3(1.22, 2.75, 0.54),
          new THREE.Vector3(0.95, 2.18, 0.78),
          new THREE.Vector3(0.68, 1.62, 1.0),
        ],
        [
          new THREE.Vector3(1.62, 3.24, 0.12),
          new THREE.Vector3(1.98, 2.68, 0.4),
          new THREE.Vector3(2.38, 2.08, 0.64),
          new THREE.Vector3(2.74, 1.62, 0.78),
        ],
      ];
      lavaPaths.forEach((pts) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.055, 8, false), lavaFlowMat!);
        rootGroup.add(tube);
      });

      // Accretionary Prism Wedge at oceanic trench (scaled z=2.55 so ±1.43 stays strictly inside ±1.50 block)
      const prismWedge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.56, 0.42, 4),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
      );
      prismWedge.position.set(-0.42, 1.38, 0);
      prismWedge.scale.set(1.05, 1, 2.55);
      rootGroup.add(prismWedge);

      const diapirCount = 16;
      magmaDiapirsInst = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xfb923c,
          emissive: 0xf97316,
          emissiveIntensity: 1.5,
          roughness: 0.25,
        }),
        diapirCount
      );
      magmaDiapirsInst.frustumCulled = false;
      rootGroup.add(magmaDiapirsInst);

      // Miniature Volcanology Observatory Dome + Conifer Grove on right continental plain
      const obsDomeBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.26, 0.18, 16),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 })
      );
      obsDomeBase.position.set(3.25, 1.69, 0.72);
      const obsDomeCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.35, roughness: 0.22 })
      );
      obsDomeCap.position.set(3.25, 1.78, 0.72);
      rootGroup.add(obsDomeBase, obsDomeCap);

      const treeFoliageMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
      const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
      [
        [3.12, -0.68],
        [3.48, -0.35],
        [2.88, -1.02],
        [0.18, -1.05],
      ].forEach(([tx, tz]) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.18, 8), treeTrunkMat);
        trunk.position.set(tx, 1.68, tz);
        const foliage = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 10), treeFoliageMat);
        foliage.position.set(tx, 1.92, tz);
        rootGroup.add(trunk, foliage);
      });

      // Incandescent Summit Crater
      volcanoCraterGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.2, 0.12, 20),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf97316,
          emissiveIntensity: 2.0,
          roughness: 0.2,
        })
      );
      volcanoCraterGlow.position.set(1.45, 3.24, 0);
      rootGroup.add(volcanoCraterGlow);

      // Ballistic Incandescent Volcanic Bombs arcing from crater
      const bombCount = 20;
      volcanoBombsInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.068, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf97316,
          emissiveIntensity: 2.2,
          roughness: 0.3,
        }),
        bombCount
      );
      volcanoBombsInst.frustumCulled = false;
      rootGroup.add(volcanoBombsInst);

      // Rising Volcanic Plume / Ash Column Particle Cloud
      const plumeCount = 150;
      const plumePos = new Float32Array(plumeCount * 3);
      volcanoPlumeSeeds = new Float32Array(plumeCount * 3);
      for (let i = 0; i < plumeCount; i++) {
        volcanoPlumeSeeds[i * 3] = Math.random();
        volcanoPlumeSeeds[i * 3 + 1] = Math.random() * Math.PI * 2;
        volcanoPlumeSeeds[i * 3 + 2] = 0.25 + Math.random() * 0.75;
        plumePos[i * 3] = 1.45;
        plumePos[i * 3 + 1] = 3.3;
        plumePos[i * 3 + 2] = 0;
      }
      const ashSprite = createSoftParticleSpriteTexture(64);
      extraDisposables.push(ashSprite);
      const plumeGeo = new THREE.BufferGeometry();
      plumeGeo.setAttribute('position', new THREE.BufferAttribute(plumePos, 3));
      const plumeMat = new THREE.PointsMaterial({
        color: 0xd6d3d1,
        map: ashSprite,
        size: 0.78,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      });
      volcanoPlumePoints = new THREE.Points(plumeGeo, plumeMat);
      volcanoPlumePoints.name = 'Kolom Abu Erupsi Vulkanik';
      rootGroup.add(volcanoPlumePoints);

      // Grounded PVMBG Volcano Telemetry Console on Steel Pedestal Stand (left-front bench)
      const pvStandGroup = new THREE.Group();
      pvStandGroup.position.set(-2.35, 0, 2.08);
      pvStandGroup.rotation.y = 0.28;
      const pvBase = new THREE.Mesh(
        new THREE.BoxGeometry(2.42, 0.12, 0.62),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 })
      );
      pvBase.position.y = 0.06;
      const pvBody = new THREE.Mesh(
        new THREE.BoxGeometry(2.28, 1.06, 0.44),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.34 })
      );
      pvBody.position.y = 0.64;
      pvBody.castShadow = true;
      pvStandGroup.add(pvBase, pvBody);

      volcanoScreenTex = createInstrumentPanelTexture({
        title: 'MONITOR VULKANOLOGI VEI',
        primaryText: 'VEI 3.2 · H = 12.5 km',
        secondaryText: 'P=140 MPa · log η=6.8 Pa·s',
        accentHex: '#f97316',
      });
      if (volcanoScreenTex) {
        extraDisposables.push(volcanoScreenTex);
        const vScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(2.08, 0.84),
          new THREE.MeshBasicMaterial({ map: volcanoScreenTex })
        );
        vScreen.position.set(0, 0.66, 0.228);
        pvStandGroup.add(vScreen);
      }
      rootGroup.add(pvStandGroup);

      interactiveObjects.push(volcanoCone, magmaChamberMesh);
      anchorDefs.push(
        { id: 'volcano', text: 'Stratovolkano, Lava & Kolom Erupsi', obj: volcanoCraterGlow, offsetY: 0.92, dotColor: '#f97316' },
        { id: 'slab', text: 'Zona Subduksi & Diapir Magma', obj: subductingSlab, offsetY: 0.85, dotColor: '#38bdf8' }
      );
    } else if (moduleId === 'earth-tsunami-shoaling') {
      // 1. Bathymetric Ocean Flume Tank Frame (7.8 x 2.3 x 2.8)
      const flumeLength = 7.6;
      const flumeDepth = 2.6;
      const baseBed = new THREE.Mesh(
        new THREE.BoxGeometry(flumeLength + 0.16, 0.18, flumeDepth + 0.16),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
      );
      baseBed.position.set(0, 0.09, 0);
      baseBed.castShadow = true;
      baseBed.receiveShadow = true;
      rootGroup.add(baseBed);

      // Sloped Bathymetric Seabed Profile (Deep trench left x=-3.8 -> Continental Shelf -> Coastal Beach right x=+3.8)
      const seabedShape = new THREE.Shape();
      seabedShape.moveTo(-3.8, 0.18);
      seabedShape.lineTo(3.8, 0.18);
      seabedShape.lineTo(3.8, 1.92); // Coastal land plateau
      seabedShape.lineTo(2.45, 1.62); // Shoreline beach slope
      seabedShape.lineTo(1.25, 1.15); // Shallow coastal shelf
      seabedShape.lineTo(-0.45, 0.45); // Continental slope
      seabedShape.lineTo(-3.8, 0.34); // Deep abyssal ocean trench
      seabedShape.closePath();

      const tsunamiCrustTex = createGeologicalStrataTextures('crust');
      if (tsunamiCrustTex) extraDisposables.push(tsunamiCrustTex);
      const seabedGeo = new THREE.ExtrudeGeometry(seabedShape, {
        depth: flumeDepth - 0.06,
        bevelEnabled: false,
      });
      seabedGeo.translate(0, 0, -(flumeDepth - 0.06) * 0.5);
      const seabedMesh = new THREE.Mesh(
        seabedGeo,
        new THREE.MeshStandardMaterial({
          color: tsunamiCrustTex ? 0xc8c3bc : 0x78716c,
          map: tsunamiCrustTex?.map ?? null,
          normalMap: tsunamiCrustTex?.normalMap ?? null,
          normalScale: new THREE.Vector2(0.8, 0.8),
          roughnessMap: tsunamiCrustTex?.roughnessMap ?? null,
          roughness: 0.88,
          metalness: 0.04,
        })
      );
      seabedMesh.castShadow = true;
      seabedMesh.receiveShadow = true;
      seabedMesh.name = 'Batimetri Dasar Laut (Palung ke Pantai)';
      seabedMesh.userData = {
        draggableParam: 'oceanDepthM',
        min: 500,
        max: 6000,
        step: 250,
        label: 'Kedalaman Laut Dalam H₀ (m)',
        hoverColor: 0x38bdf8,
      };
      rootGroup.add(seabedMesh);

      // Coastal Sand Beach Apron + Muted Olive Coastal Bluff Plateau
      const beachApron = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.06, flumeDepth - 0.1),
        new THREE.MeshStandardMaterial({ color: 0xd6c39c, roughness: 0.94, metalness: 0.0 })
      );
      beachApron.position.set(2.38, 1.62, 0);
      beachApron.rotation.z = 0.24;
      beachApron.receiveShadow = true;
      rootGroup.add(beachApron);

      const coastGrass = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, 0.09, flumeDepth - 0.08),
        new THREE.MeshStandardMaterial({ color: 0x5c7a3b, roughness: 0.9, metalness: 0.02 })
      );
      coastGrass.position.set(3.12, 1.93, 0);
      coastGrass.receiveShadow = true;
      rootGroup.add(coastGrass);

      // Coastal Concrete Seawall with Cap Coping, Architectural Coastal Buildings & Multi-Tier Pines
      const seawall = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.38, flumeDepth - 0.12),
        new THREE.MeshStandardMaterial({ color: 0x8b95a5, roughness: 0.82, metalness: 0.08 })
      );
      seawall.position.set(2.48, 1.76, 0);
      const seawallCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.045, flumeDepth - 0.1),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.68, metalness: 0.12 })
      );
      seawallCap.position.set(2.48, 1.97, 0);
      rootGroup.add(seawall, seawallCap);

      const plasterWallMat = new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.78 });
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
      const terracottaRoofMat = new THREE.MeshStandardMaterial({ color: 0xa8553b, roughness: 0.72 });
      const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.18 });
      const shelterWallMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.58 });
      const windowBandMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.22, metalness: 0.55 });
      [
        [2.98, -0.62, 0.24, false],
        [3.42, 0.4, 0.26, false],
        [3.38, -0.16, 0.42, true],
      ].forEach(([hx, hz, hh, isShelter]) => {
        const x = hx as number;
        const z = hz as number;
        const h = hh as number;
        const shelter = isShelter as boolean;
        const bGroup = new THREE.Group();
        bGroup.position.set(x, 1.975, z);
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.04, 0.31), plinthMat);
        plinth.position.y = 0.02;
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, 0.28), shelter ? shelterWallMat : plasterWallMat);
        body.position.y = 0.04 + h * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        const winBand = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.055, 0.18), windowBandMat);
        winBand.position.y = 0.04 + h * 0.58;
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(0.26, 0.14, 4),
          shelter ? slateRoofMat : terracottaRoofMat
        );
        roof.position.y = 0.04 + h + 0.07;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        bGroup.add(plinth, body, winBand, roof);
        rootGroup.add(bGroup);
      });

      const coastalPineMats = [
        new THREE.MeshStandardMaterial({ color: 0x2d5a3c, roughness: 0.88 }),
        new THREE.MeshStandardMaterial({ color: 0x366b46, roughness: 0.86 }),
        new THREE.MeshStandardMaterial({ color: 0x244c33, roughness: 0.9 }),
      ];
      const coastalTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 });
      [
        [2.82, -0.95, 0.95],
        [3.12, 0.92, 1.08],
        [3.52, -0.82, 0.88],
        [3.58, 0.82, 0.78],
      ].forEach(([tx, tz, sc], idx) => {
        const tGroup = new THREE.Group();
        tGroup.position.set(tx, 1.975, tz);
        tGroup.scale.setScalar(sc);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.18, 8), coastalTrunkMat);
        tr.position.y = 0.09;
        const mat = coastalPineMats[idx % coastalPineMats.length];
        const tier1 = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.16, 9), mat);
        tier1.position.y = 0.22;
        const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.112, 0.15, 9), mat);
        tier2.position.y = 0.31;
        const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.074, 0.12, 9), mat);
        tier3.position.y = 0.39;
        tGroup.add(tr, tier1, tier2, tier3);
        rootGroup.add(tGroup);
      });

      // Multi-part Red & White Striped Coastal Lighthouse + Lantern Room + Rotating Searchlight Beam
      const lighthouseGroup = new THREE.Group();
      lighthouseGroup.position.set(2.74, 1.97, 0.68);
      const lhWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
      const lhRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });
      const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 16), lhWhiteMat);
      lhBase.position.y = 0.06;
      const lhBand1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.18, 16), lhRedMat);
      lhBand1.position.y = 0.21;
      const lhBand2 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.18, 16), lhWhiteMat);
      lhBand2.position.y = 0.39;
      const lhBand3 = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.085, 0.16, 16), lhRedMat);
      lhBand3.position.y = 0.56;
      const lhGallery = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.11, 0.035, 16),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
      );
      lhGallery.position.y = 0.65;
      const lhLantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.14, 14),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.8 })
      );
      lhLantern.position.y = 0.74;
      const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.11, 14), lhRedMat);
      lhRoof.position.y = 0.86;
      lighthouseBeamPivot = new THREE.Group();
      lighthouseBeamPivot.position.y = 0.74;
      const searchBeam = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 1.35, 14, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      searchBeam.rotation.z = Math.PI / 2;
      searchBeam.position.x = -0.68;
      lighthouseBeamPivot.add(searchBeam);
      lighthouseGroup.add(lhBase, lhBand1, lhBand2, lhBand3, lhGallery, lhLantern, lhRoof, lighthouseBeamPivot);
      rootGroup.add(lighthouseGroup);

      // 2. Live Deforming 3D Ocean Wave Surface (Shoaling & Green's Law Amplification)
      const waveSpanX = 6.55;
      tsunamiWaveGeo = new THREE.PlaneGeometry(waveSpanX, flumeDepth - 0.12, 72, 14);
      tsunamiWaveGeo.rotateX(-Math.PI / 2);
      const wPos = tsunamiWaveGeo.getAttribute('position') as THREE.BufferAttribute;
      tsunamiWaveBaseX = new Float32Array(wPos.count);
      for (let i = 0; i < wPos.count; i++) {
        tsunamiWaveBaseX[i] = wPos.getX(i);
      }
      const waveMat = new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        emissive: 0x0369a1,
        emissiveIntensity: 0.25,
        roughness: 0.12,
        metalness: 0.05,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      const tsunamiWaveMesh = new THREE.Mesh(tsunamiWaveGeo, waveMat);
      tsunamiWaveMesh.position.set(-0.52, 1.56, 0);
      tsunamiWaveMesh.name = 'Muka Gelombang Tsunami (Efek Shoaling Hukum Green)';
      rootGroup.add(tsunamiWaveMesh);

      // Dynamic Shoaling Whitecap Foam Streaks along shallow wave fronts (sleek flattened translucent foam)
      const foamCount = 54;
      tsunamiFoamInst = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.064, 8, 6),
        new THREE.MeshStandardMaterial({
          color: 0xf0f9ff,
          emissive: 0xe0f2fe,
          emissiveIntensity: 0.32,
          roughness: 0.55,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
        foamCount
      );
      tsunamiFoamInst.frustumCulled = false;
      rootGroup.add(tsunamiFoamInst);

      // Underwater Orbital Water-Particle Tracers visible through front acrylic wall
      const orbitalTracerCount = 18;
      tsunamiOrbitalInst = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.058, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        }),
        orbitalTracerCount
      );
      tsunamiOrbitalInst.frustumCulled = false;
      rootGroup.add(tsunamiOrbitalInst);

      // Filled Translucent Deep-Ocean Water Body Volume beneath the wave down to the bathymetric seabed
      const waterBodyShape = new THREE.Shape();
      waterBodyShape.moveTo(-3.8, 0.34);
      waterBodyShape.lineTo(-0.45, 0.45);
      waterBodyShape.lineTo(1.25, 1.15);
      waterBodyShape.lineTo(2.42, 1.56);
      waterBodyShape.lineTo(-3.8, 1.56);
      waterBodyShape.closePath();
      const waterBodyGeo = new THREE.ExtrudeGeometry(waterBodyShape, {
        depth: flumeDepth - 0.14,
        bevelEnabled: false,
      });
      waterBodyGeo.translate(0, 0, -(flumeDepth - 0.14) * 0.5);
      const waterBodyMesh = new THREE.Mesh(
        waterBodyGeo,
        new THREE.MeshPhysicalMaterial({
          color: 0x0284c7,
          roughness: 0.18,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
        })
      );
      rootGroup.add(waterBodyMesh);

      // Translucent Flume Glass Side Walls + Steel Frame Corner Posts
      const glassWallMat = createBorosilicateGlassMaterial(isLiteOrSw, { tintOpacity: 0.18, color: 0xe0f2fe });
      [-flumeDepth * 0.5, flumeDepth * 0.5].forEach((gz) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(flumeLength, 2.25, 0.05), glassWallMat);
        wall.position.set(0, 1.3, gz);
        rootGroup.add(wall);
      });

      // 3. Bobbing Yellow DART Deep-Ocean Tsunami Buoy (draggable -> initialWaveAmpM)
      tsunamiBuoyGroup = new THREE.Group();
      tsunamiBuoyGroup.position.set(-2.1, 1.56, 0.1);
      const buoyFloat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.2, 0.16, 20),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 })
      );
      buoyFloat.name = 'Pelampung Detektor Tsunami DART';
      buoyFloat.userData = {
        draggableParam: 'initialWaveAmpM',
        min: 0.2,
        max: 4.0,
        step: 0.2,
        label: 'Amplitudo Awal Laut Dalam A₀ (m)',
        hoverColor: 0xfacc15,
      };
      const buoyMast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.03, 0.42, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 })
      );
      buoyMast.position.y = 0.26;
      const buoyBeacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.6 })
      );
      buoyBeacon.position.y = 0.48;
      tsunamiBuoyGroup.add(buoyFloat, buoyMast, buoyBeacon);
      rootGroup.add(tsunamiBuoyGroup);

      // 4. Grounded InaTEWS Early Warning OLED Console bolted on Twin Steel Pedestal Posts
      const inatewsMountGroup = new THREE.Group();
      inatewsMountGroup.position.set(-1.95, 0, -1.48);
      const postMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.24 });
      [-0.95, 0.95].forEach((px) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 2.72, 14), postMat);
        leg.position.set(px, 1.36, 0);
        leg.castShadow = true;
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.08, 16), postMat);
        foot.position.set(px, 0.04, 0);
        inatewsMountGroup.add(leg, foot);
      });
      const inatewsBox = new THREE.Mesh(
        new THREE.BoxGeometry(2.65, 1.06, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.52, roughness: 0.34 })
      );
      inatewsBox.position.set(0, 3.02, 0);
      inatewsBox.castShadow = true;
      inatewsMountGroup.add(inatewsBox);

      tsunamiScreenTex = createInstrumentPanelTexture({
        title: 'InaTEWS · HUKUM GREEN',
        primaryText: 'c 713 · Ap 5.4m',
        secondaryText: 'Run-up 10.7 m · ETA 18.2 mnt',
        accentHex: '#38bdf8',
      });
      if (tsunamiScreenTex) {
        extraDisposables.push(tsunamiScreenTex);
        const tScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(2.45, 0.86),
          new THREE.MeshBasicMaterial({ map: tsunamiScreenTex })
        );
        tScreen.position.set(0, 0, 0.188);
        inatewsBox.add(tScreen);
      }
      rootGroup.add(inatewsMountGroup);

      interactiveObjects.push(buoyFloat, seabedMesh);
      anchorDefs.push(
        { id: 'dart', text: 'Pelampung DART Laut Dalam', obj: buoyFloat, offsetY: 0.52, dotColor: '#facc15' },
        { id: 'shoaling', text: 'Amplifikasi Pantai (Hukum Green)', obj: lighthouseGroup, offsetY: 1.05, dotColor: '#38bdf8' }
      );
    } else {
      // Museum-Grade Lead-Shielded Radiocarbon Dating & Geiger-Müller Spectrometer
      const leadMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.68, roughness: 0.42 });
      const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.58, roughness: 0.34 });
      const brushedSteelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.82, roughness: 0.22 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.24 });

      // 1. Lead-Brick Radiation Shielding Castle (left, x = -2.1)
      const castleGroup = new THREE.Group();
      castleGroup.position.set(-2.1, 0, 0);

      const castleBase = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.28, 2.4), leadMat);
      castleBase.position.y = 0.14;
      castleBase.castShadow = true;
      castleBase.receiveShadow = true;
      castleGroup.add(castleBase);

      // Interlocking U-shaped lead shielding walls (back & left, open on right toward G-M detector)
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.55, 0.32), leadMat);
      backWall.position.set(0, 1.05, -0.98);
      backWall.castShadow = true;
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.55, 2.0), leadMat);
      leftWall.position.set(-1.12, 1.05, -0.08);
      leftWall.castShadow = true;
      const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.36), darkSteelMat);
      sideTrim.position.set(0, 1.85, -0.98);
      castleGroup.add(backWall, leftWall, sideTrim);

      // Radiation Trefoil Warning Badge on front base apron
      if (typeof document !== 'undefined') {
        const badgeCanvas = document.createElement('canvas');
        badgeCanvas.width = 256;
        badgeCanvas.height = 96;
        const bCtx = badgeCanvas.getContext('2d');
        if (bCtx) {
          bCtx.fillStyle = '#facc15';
          bCtx.fillRect(0, 0, 256, 96);
          bCtx.strokeStyle = '#0f172a';
          bCtx.lineWidth = 6;
          bCtx.strokeRect(4, 4, 248, 88);
          // Trefoil symbol on left
          const cx = 48;
          const cy = 48;
          bCtx.fillStyle = '#0f172a';
          for (let k = 0; k < 3; k++) {
            const a0 = k * ((Math.PI * 2) / 3) - Math.PI / 6;
            bCtx.beginPath();
            bCtx.moveTo(cx, cy);
            bCtx.arc(cx, cy, 26, a0, a0 + Math.PI / 3);
            bCtx.closePath();
            bCtx.fill();
          }
          bCtx.fillStyle = '#facc15';
          bCtx.beginPath();
          bCtx.arc(cx, cy, 9, 0, Math.PI * 2);
          bCtx.fill();
          bCtx.fillStyle = '#0f172a';
          bCtx.beginPath();
          bCtx.arc(cx, cy, 5, 0, Math.PI * 2);
          bCtx.fill();
          bCtx.font = 'bold 20px "IBM Plex Mono", monospace';
          bCtx.fillText('¹⁴C ISOTOPE', 92, 42);
          bCtx.font = 'bold 14px "IBM Plex Mono", monospace';
          bCtx.fillText('PB SHIELD · β⁻', 92, 68);
          const badgeTex = new THREE.CanvasTexture(badgeCanvas);
          badgeTex.colorSpace = THREE.SRGBColorSpace;
          extraDisposables.push(badgeTex);
          const badgePlate = new THREE.Mesh(
            new THREE.PlaneGeometry(1.15, 0.42),
            new THREE.MeshBasicMaterial({ map: badgeTex })
          );
          badgePlate.position.set(0.15, 0.14, 1.21);
          castleGroup.add(badgePlate);
        }
      }

      // Brass specimen turntable pedestal inside lead castle
      const turntableBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.86, 0.24, 28), brassMat);
      turntableBase.position.set(0.1, 0.4, 0.05);
      turntableBase.castShadow = true;
      castleGroup.add(turntableBase);

      // 2. Interactive Sculpted Sedimentary Fossil Matrix + Ribbed Ammonite Spiral + 14C/14N Isotope Lattice
      const specimenGroup = new THREE.Group();
      specimenGroup.position.set(0.1, 0.62, 0.05);
      specimenGroup.name = 'Sampel Fosil Karbon-14 (¹⁴C)';
      specimenGroup.userData = {
        draggableParam: 'elapsedTime',
        min: 0,
        max: 30,
        step: 0.5,
        label: 'Waktu Peluruhan t (kyr)',
        hoverColor: 0x22c55e,
      };

      const rockMatrix = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.74, 0.34, 18),
        new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, metalness: 0.04 })
      );
      rockMatrix.position.y = 0.17;
      rockMatrix.castShadow = true;
      rockMatrix.userData = { ...specimenGroup.userData };
      specimenGroup.add(rockMatrix);

      // Logarithmic Ammonite spiral shell sculpted with TubeGeometry
      const ammonitePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 42; i++) {
        const theta = (i / 42) * Math.PI * 4.2;
        const rad = 0.07 + Math.exp(theta * 0.145) * 0.068;
        ammonitePts.push(new THREE.Vector3(Math.cos(theta) * rad, 0.42 + (i / 42) * 0.16, Math.sin(theta) * rad));
      }
      const ammoniteCurve = new THREE.CatmullRomCurve3(ammonitePts);
      const ammoniteMesh = new THREE.Mesh(
        new THREE.TubeGeometry(ammoniteCurve, 56, 0.115, 12, false),
        new THREE.MeshStandardMaterial({
          color: 0xd6c7a9,
          emissive: 0x16a34a,
          emissiveIntensity: 0.25,
          roughness: 0.65,
          metalness: 0.08,
        })
      );
      ammoniteMesh.castShadow = true;
      ammoniteMesh.userData = { ...specimenGroup.userData };
      specimenGroup.add(ammoniteMesh);

      // Instanced Isotope Lattice (84 atoms: parent 14C glowing emerald -> daughter 14N slate-blue)
      const atomCount = 84;
      isotopeAtomsInst = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.055, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0x15803d,
          emissiveIntensity: 0.45,
          roughness: 0.24,
        }),
        atomCount
      );
      for (let i = 0; i < atomCount; i++) {
        const goldenAngle = i * 2.399963;
        const r = 0.16 + Math.sqrt(i / atomCount) * 0.56;
        const h = 0.36 + (i % 5) * 0.16;
        tempMatrix.makeTranslation(Math.cos(goldenAngle) * r, h, Math.sin(goldenAngle) * r);
        isotopeAtomsInst.setMatrixAt(i, tempMatrix);
        isotopeAtomsInst.setColorAt(i, tempColor.setHex(0x22c55e));
      }
      isotopeAtomsInst.instanceMatrix.needsUpdate = true;
      if (isotopeAtomsInst.instanceColor) isotopeAtomsInst.instanceColor.needsUpdate = true;
      specimenGroup.add(isotopeAtomsInst);

      castleGroup.add(specimenGroup);
      sampleCore = specimenGroup;
      rootGroup.add(castleGroup);

      // 3. Articulated Clamp Stand + Multi-Part Stainless Geiger-Müller Detector Wand
      const wandStand = new THREE.Group();
      wandStand.position.set(0.38, 0, -0.68);
      const retortBase = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.72), darkSteelMat);
      retortBase.position.y = 0.07;
      retortBase.castShadow = true;
      const retortRod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 2.05, 14), brushedSteelMat);
      retortRod.position.set(0, 1.08, 0);
      retortRod.castShadow = true;
      const bosshead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.22), darkSteelMat);
      bosshead.position.set(0, 1.38, 0.08);
      const clampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.68, 12), brushedSteelMat);
      clampArm.rotation.x = Math.PI / 2;
      clampArm.position.set(0, 1.38, 0.38);
      const clampRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 12, 24), darkSteelMat);
      clampRing.rotation.y = Math.PI / 2;
      clampRing.position.set(0, 1.38, 0.68);
      wandStand.add(retortBase, retortRod, bosshead, clampArm, clampRing);
      rootGroup.add(wandStand);

      // G-M Tube pointing directly at specimen on left
      const gmWandGroup = new THREE.Group();
      gmWandGroup.position.set(0.42, 1.38, 0.05);
      const gmBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.75, 24), brushedSteelMat);
      gmBody.rotation.z = Math.PI / 2;
      gmBody.castShadow = true;
      gmWandGroup.add(gmBody);

      // Cooling fins along G-M probe body
      for (let f = -2; f <= 2; f++) {
        const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.045, 24), darkSteelMat);
        fin.rotation.z = Math.PI / 2;
        fin.position.x = f * 0.22;
        gmWandGroup.add(fin);
      }

      // Dark Mica End-Window + Brass Protective Mesh Collar facing fossil (-X)
      const micaCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 24), brassMat);
      micaCollar.rotation.z = Math.PI / 2;
      micaCollar.position.x = -0.92;
      const micaWindow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.04, 20),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.12 })
      );
      micaWindow.rotation.z = Math.PI / 2;
      micaWindow.position.x = -0.99;

      // Red HV BNC rear connector cap (+X)
      const hvCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.24, 20),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.2 })
      );
      hvCap.rotation.z = Math.PI / 2;
      hvCap.position.x = 0.98;
      gmWandGroup.add(micaCollar, micaWindow, hvCap);
      rootGroup.add(gmWandGroup);

      // Sweeping Coaxial HV Cable connecting G-M wand rear cap -> Scaler Console
      const coaxCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.52, 1.38, 0.05),
        new THREE.Vector3(2.05, 1.28, -0.35),
        new THREE.Vector3(2.38, 0.65, -0.58),
        new THREE.Vector3(2.55, 0.55, -0.18),
      ]);
      const coaxCable = new THREE.Mesh(
        new THREE.TubeGeometry(coaxCurve, 28, 0.042, 10, false),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.68 })
      );
      coaxCable.castShadow = true;
      rootGroup.add(coaxCable);

      // 4. Benchtop Geiger-Müller Dual-Display Scaler Console (Analog CPM Dial + Digital OLED + Detection LED)
      const consoleGroup = new THREE.Group();
      consoleGroup.position.set(2.85, 0, 0.38);
      consoleGroup.rotation.y = -0.26;

      const gmConsoleChassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.38, 1.12), darkSteelMat);
      gmConsoleChassis.position.y = 0.69;
      gmConsoleChassis.castShadow = true;
      gmConsoleChassis.receiveShadow = true;
      consoleGroup.add(gmConsoleChassis);

      // Left half of front panel: Digital OLED Counter
      gmScreenTex = createInstrumentPanelTexture({
        title: 'GEIGER-MÜLLER SCALER',
        primaryText: '50.0% ¹⁴C',
        secondaryText: 't = 5.7 kyr · 240 CPM',
        accentHex: '#4ade80',
      });
      if (gmScreenTex) {
        extraDisposables.push(gmScreenTex);
        const gmScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(1.18, 0.72),
          new THREE.MeshBasicMaterial({ map: gmScreenTex })
        );
        gmScreen.position.set(-0.46, 0.78, 0.568);
        consoleGroup.add(gmScreen);
      }

      // Right half of front panel: Calibrated Analog CPM Needle Dial
      const dialTex = createAnalogGaugeDialTexture({
        min: 0,
        max: 500,
        unit: 'CPM',
        title: 'BETA RATE',
        majorDivisions: 5,
      });
      if (dialTex) extraDisposables.push(dialTex);
      const dialFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 32),
        new THREE.MeshBasicMaterial({ map: dialTex ?? undefined, color: dialTex ? 0xffffff : 0x0f172a })
      );
      dialFace.position.set(0.62, 0.78, 0.568);
      const dialBezel = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.032, 12, 32), brushedSteelMat);
      dialBezel.position.set(0.62, 0.78, 0.572);
      consoleGroup.add(dialFace, dialBezel);

      // Live rotating analog needle pivot
      const needlePivot = new THREE.Group();
      needlePivot.position.set(0.62, 0.78, 0.582);
      const needleBlade = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.34, 0.015),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e })
      );
      needleBlade.position.y = 0.14;
      const needleHub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 14), brassMat);
      needleHub.rotation.x = Math.PI / 2;
      needlePivot.add(needleBlade, needleHub);
      consoleGroup.add(needlePivot);
      gmAnalogNeedle = needlePivot;

      // Detection Pulse LED + Range Rotary Knob
      gmBlinkLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 14, 14),
        new THREE.MeshStandardMaterial({
          color: 0x4ade80,
          emissive: 0x22c55e,
          emissiveIntensity: 1.2,
        })
      );
      gmBlinkLed.position.set(-0.92, 0.24, 0.57);
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 16), brushedSteelMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(-0.45, 0.24, 0.6);
      consoleGroup.add(gmBlinkLed, knob);

      rootGroup.add(consoleGroup);

      // 5. Collimated Beta-Particle (e⁻) Stream from Fossil into G-M Mica Window
      const count = 90;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const u = Math.random();
        positions[i * 3] = -1.95 + u * 1.48;
        positions[i * 3 + 1] = 1.05 + u * 0.33 + (Math.random() - 0.5) * (0.48 - u * 0.28);
        positions[i * 3 + 2] = 0.05 + (Math.random() - 0.5) * (0.48 - u * 0.28);
      }
      const betaSprite = createSoftParticleSpriteTexture(48);
      extraDisposables.push(betaSprite);
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      decayParticles = new THREE.Points(
        geom,
        new THREE.PointsMaterial({
          color: 0x4ade80,
          map: betaSprite,
          size: 0.18,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      rootGroup.add(decayParticles);

      interactiveObjects.push(rockMatrix, ammoniteMesh);
      anchorDefs.push(
        { id: 'sample', text: 'Fosil Amonit & Isotop ¹⁴C → ¹⁴N', obj: specimenGroup, offsetY: 1.32, dotColor: '#22c55e' },
        { id: 'geiger', text: 'Tabung Geiger-Müller & Scaler CPM', obj: gmWandGroup, offsetY: 0.68, dotColor: '#38bdf8' }
      );
    }

    const projectionVec = new THREE.Vector3();
    const labelSlotIds = ['c1', 'c2'] as const;
    const reusableLabelEntries: ConceptLabelProjectionEntry[] = [
      { dom: undefined, worldPos: new THREE.Vector3(), text: '', active: false },
      { dom: undefined, worldPos: new THREE.Vector3(), text: '', active: false },
    ];
    const syncConceptLabels = () => {
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 380;
      const visible = showConceptLabelsRef.current;
      const count = Math.min(2, anchorDefs.length);
      for (let i = 0; i < 2; i++) {
        const entry = reusableLabelEntries[i];
        const slotId = labelSlotIds[i];
        entry.dom = conceptDomRef.current[slotId];
        if (i < count) {
          const def = anchorDefs[i];
          def.obj.getWorldPosition(entry.worldPos);
          entry.worldPos.y += def.offsetY;
          entry.text = def.text;
          entry.active = visible;
        } else {
          entry.text = '';
          entry.active = false;
        }
      }
      updateProjectedConceptLabels(reusableLabelEntries, camera, w, h, visible, projectionVec);
    };
    syncConceptLabelsRef.current = syncConceptLabels;

    const interactionManager = new ThreeInteractionManager({
      camera,
      domElement: renderer.domElement,
      controls,
      sceneForCursor: scene,
      defaultHoverColor: 0x10b981,
      dragSpanPx: 260,
      getInteractiveObjects: () => interactiveObjects,
      getParamValue: (key) => latestRef.current.params[key],
      onHoverChange: (obj) => {
        setHoveredPartLabel(obj ? (obj.userData?.label ?? obj.name ?? 'Aparatus Kebumian 3D') : null);
      },
      onDragStart: (obj, paramKey) => {
        if (paramKey) {
          labSound.playClick(620);
          const curVal = latestRef.current.params[paramKey] ?? 0;
          setDragToast({ label: obj.userData?.label ?? paramKey, value: `${curVal}` });
        }
      },
      onDragUpdate: (_obj, paramKey, newValue, label) => {
        latestRef.current.onUpdateParam?.(paramKey, newValue);
        setDragToast({ label: label ?? paramKey, value: `${newValue}` });
      },
      onDragEnd: () => {
        if (dragToastTimerRef.current) clearTimeout(dragToastTimerRef.current);
        dragToastTimerRef.current = setTimeout(() => {
          dragToastTimerRef.current = null;
          setDragToast(null);
        }, 1200);
      },
      onClick: (obj) => {
        labSound.playClick(640);
        setInspectedPart(
          resolveApparatusInspection(
            'earth',
            latestRef.current.moduleId,
            String(obj.userData?.label ?? obj.name ?? '')
          )
        );
      },
    });

    let simClock = 0;
    let frameIdx = 0;
    const loopHandle = startStudioRenderLoop({
      renderer,
      isSoftwareGl,
      fpsMonitor,
      onFrame: ({ dt }) => {
        frameIdx += 1;
        if (latestRef.current.isSimulating) {
          simClock += dt;
        }
        if (camTransitionActive) {
          const settled = smoothCameraDamp(camera, controls, desiredCamPos, desiredTarget, dt, 6.2);
          if (settled) camTransitionActive = false;
        }

        if (pRing && sRing) {
          const pScale = 1 + ((simClock * 2.5) % 8.5);
          const sScale = 1 + ((simClock * 1.4) % 8.5);
          pRing.scale.set(pScale, pScale, 1);
          sRing.scale.set(sScale, sScale, 1);
        }
        if (focusSphere && focalRayBeam && focusSubsurfacePulse) {
          const depthRatio = Math.max(
            0,
            Math.min(1, ((latestRef.current.params.focalDepth ?? 15) - 5) / 145)
          );
          const focusY = 1.28 - depthRatio * 0.96;
          focusSphere.position.y = focusY;
          focusSubsurfacePulse.position.y = focusY;
          const pulseScale = 0.85 + ((simClock * 2.2) % 1.4);
          focusSubsurfacePulse.scale.setScalar(pulseScale);
          const shaftLen = Math.max(0.18, 1.54 - focusY);
          focalRayBeam.scale.y = shaftLen / 0.9;
          focalRayBeam.position.y = focusY + shaftLen / 2;
          if (pSubDome && sSubDome) {
            pSubDome.position.y = focusY;
            sSubDome.position.y = focusY;
            pSubDome.scale.setScalar(1 + ((simClock * 2.6) % 5.2));
            sSubDome.scale.setScalar(1 + ((simClock * 1.45) % 5.2));
          }
        }
        if (stationGroup) {
          const distRatio = Math.max(
            0,
            Math.min(1, ((latestRef.current.params.epicenterDistance ?? 120) - 10) / 490)
          );
          stationGroup.position.x = -0.3 + distRatio * 3.6;
        }
        if (travelVectorLine && focusSphere && stationGroup) {
          const posAttr = travelVectorLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          posAttr.setXYZ(0, focusSphere.position.x, focusSphere.position.y, focusSphere.position.z);
          posAttr.setXYZ(1, stationGroup.position.x, stationGroup.position.y + 0.08, stationGroup.position.z);
          posAttr.needsUpdate = true;
        }
        if (recordingDrum) {
          recordingDrum.rotation.x += dt * (latestRef.current.isSimulating ? 1.8 : 0.25);
        }
        if (stationNeedle) {
          const amp = Math.min(0.45, Math.abs(latestRef.current.outputs.waveAmplitudeMm ?? 0) * 0.015);
          stationNeedle.rotation.z = Math.sin(simClock * 18) * (0.06 + amp);
        }
        // Subtle S-wave shear vibration on surface buildings & live scrolling BMKG seismogram
        if (seismicBuildingA && seismicBuildingB) {
          const mag = latestRef.current.params.magnitude ?? 5.5;
          const shake = Math.max(0.012, (mag - 3.5) * 0.018);
          seismicBuildingA.rotation.z = Math.sin(simClock * 16) * shake;
          seismicBuildingB.rotation.z = Math.sin(simClock * 16 - 0.8) * shake * 0.75;
        }
        if (seismicLiveCanvas && seismicLiveTex && (frameIdx === 1 || frameIdx % 3 === 0)) {
          const sCtx = seismicLiveCanvas.getContext('2d');
          if (sCtx) {
            const W = seismicLiveCanvas.width;
            const H = seismicLiveCanvas.height;
            const spLag = latestRef.current.outputs.spLagSec ?? 14.2;
            const distKm = latestRef.current.params.epicenterDistance ?? 120;
            const mag = latestRef.current.params.magnitude ?? 5.5;
            sCtx.fillStyle = '#060c18';
            sCtx.fillRect(0, 0, W, H);
            sCtx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
            sCtx.lineWidth = 2;
            sCtx.strokeRect(3, 3, W - 6, H - 6);
            // Oscilloscope grid
            sCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
            sCtx.lineWidth = 1;
            for (let gx = 48; gx < W; gx += 48) {
              sCtx.beginPath();
              sCtx.moveTo(gx, 36);
              sCtx.lineTo(gx, H - 40);
              sCtx.stroke();
            }
            sCtx.fillStyle = '#94a3b8';
            sCtx.font = 'bold 15px monospace';
            sCtx.fillText(`BMKG SEISMOGRAM · Mw ${mag.toFixed(1)} · D=${Math.round(distKm)}km`, 16, 26);

            // Live scrolling P-wave (cyan) + S-wave (amber) envelope trace
            const pArrivalX = 95;
            const sArrivalX = Math.min(W - 95, pArrivalX + Math.max(45, spLag * 4.2));
            sCtx.strokeStyle = '#38bdf8';
            sCtx.lineWidth = 2.6;
            sCtx.beginPath();
            for (let x = 16; x < W - 16; x += 2) {
              let yOff = Math.sin(x * 0.18 - simClock * 9) * 2.5;
              if (x > pArrivalX && x < sArrivalX) {
                const envP = Math.exp(-(x - pArrivalX) * 0.015);
                yOff += Math.sin((x - pArrivalX) * 0.55 - simClock * 16) * 24 * envP;
              } else if (x >= sArrivalX) {
                const envS = Math.exp(-(x - sArrivalX) * 0.0085);
                yOff += Math.sin((x - sArrivalX) * 0.34 - simClock * 12) * Math.min(62, 26 + mag * 5.2) * envS;
              }
              const py = 128 + yOff;
              if (x === 16) sCtx.moveTo(x, py);
              else sCtx.lineTo(x, py);
            }
            sCtx.stroke();

            // P and S markers
            sCtx.strokeStyle = '#22d3ee';
            sCtx.setLineDash([4, 3]);
            sCtx.beginPath();
            sCtx.moveTo(pArrivalX, 42);
            sCtx.lineTo(pArrivalX, H - 42);
            sCtx.stroke();
            sCtx.strokeStyle = '#f59e0b';
            sCtx.beginPath();
            sCtx.moveTo(sArrivalX, 42);
            sCtx.lineTo(sArrivalX, H - 42);
            sCtx.stroke();
            sCtx.setLineDash([]);

            sCtx.fillStyle = '#22d3ee';
            sCtx.font = 'bold 14px monospace';
            sCtx.fillText('P', pArrivalX + 5, 58);
            sCtx.fillStyle = '#f59e0b';
            sCtx.fillText('S', sArrivalX + 5, 58);
            sCtx.fillStyle = '#34d399';
            sCtx.font = 'bold 16px monospace';
            sCtx.fillText(`Δt(S-P) = ${spLag.toFixed(1)} s`, 16, H - 14);
            seismicLiveTex.needsUpdate = true;
          }
        }
        if (earthMesh && atmoShell) {
          earthMesh.rotation.y += dt * 0.24;
          if (earthCloudMesh) {
            earthCloudMesh.rotation.y += dt * 0.34;
          }
          const co2 = latestRef.current.params.co2Concentration ?? 420;
          const albedo = latestRef.current.params.surfaceAlbedo ?? 0.3;
          const surfTempC = latestRef.current.outputs.surfaceTempC ?? 15.0;
          const eqTempC = latestRef.current.outputs.equilibriumTempC ?? -18.0;
          const heatRatio = Math.max(0, Math.min(1, (co2 - 180) / 820));
          const mat = atmoShell.material as THREE.ShaderMaterial;
          if (mat.uniforms?.uColor) {
            mat.uniforms.uColor.value.setRGB(
              0.08 + heatRatio * 0.86,
              0.56 - heatRatio * 0.34,
              0.82 - heatRatio * 0.65
            );
            mat.uniforms.uBaseOpacity.value = 0.09 + heatRatio * 0.24;
            mat.uniforms.uIntensity.value = 0.78 + heatRatio * 0.36;
          }
          const iceExtent = 0.55 + Math.max(0.08, Math.min(0.85, albedo)) * 0.78;
          if (polarCapMesh) {
            polarCapMesh.scale.set(1, iceExtent, 1);
          }
          if (southPolarCapMesh) {
            southPolarCapMesh.scale.set(1, iceExtent, 1);
          }
          if (atmoRimRing) {
            const rimMat = atmoRimRing.material as THREE.MeshStandardMaterial;
            rimMat.color.setRGB(0.14 + heatRatio * 0.82, 0.56 - heatRatio * 0.28, 0.8 - heatRatio * 0.68);
            rimMat.emissive.copy(rimMat.color);
            rimMat.opacity = 0.62 + heatRatio * 0.34;
          }
          if (solarPhotonsInst) {
            for (let i = 0; i < solarPhotonsInst.count; i++) {
              const lane = (i % 3) - 1;
              const phase = ((simClock * 0.75 + i * 0.13) % 1);
              const px = -3.85 + phase * 2.15;
              const py = 2.38 + lane * 0.62 + Math.sin(phase * Math.PI * 4 + i) * 0.06;
              const pz = Math.cos(phase * Math.PI * 2 + i) * 0.05;
              tempMatrix.makeTranslation(px, py, pz);
              solarPhotonsInst.setMatrixAt(i, tempMatrix);
            }
            solarPhotonsInst.instanceMatrix.needsUpdate = true;
          }
          if (albedoReflectBeam) {
            const beamMat = albedoReflectBeam.material as THREE.MeshStandardMaterial;
            beamMat.opacity = 0.18 + Math.max(0.08, Math.min(0.85, albedo)) * 0.88;
            const s = 0.55 + albedo * 1.15;
            albedoReflectBeam.scale.set(s, 0.85 + albedo * 0.35, s);
          }
          if (irTrappedGroup) {
            irTrappedGroup.rotation.y = -earthMesh.rotation.y * 0.45;
            const irPulse = 0.78 + heatRatio * 0.32 + Math.sin(simClock * 3.6) * 0.04;
            irTrappedGroup.scale.setScalar(irPulse);
          }
          if (irEscapeArrow) {
            const escScale = Math.max(0.42, 1.15 - heatRatio * 0.65);
            irEscapeArrow.scale.set(1, escScale, 1);
          }
          const ghKey = `${surfTempC.toFixed(1)}_${co2.toFixed(0)}_${albedo.toFixed(2)}`;
          if (greenhouseScreenTex && ghKey !== lastGreenhouseKey) {
            lastGreenhouseKey = ghKey;
            const deltaGrk = surfTempC - eqTempC;
            updateInstrumentPanelTexture(greenhouseScreenTex, {
              title: 'NERACA RADIASI BUMI',
              primaryText: `Ts ${surfTempC.toFixed(1)} °C`,
              secondaryText: `ΔT +${deltaGrk.toFixed(1)}°C · CO₂ ${Math.round(co2)}ppm`,
              accentHex: surfTempC > 22 ? '#f97316' : surfTempC < 5 ? '#38bdf8' : '#34d399',
            });
          }
        }
        if (huluWaterCol) {
          const dh = Math.max(1, Math.min(30, latestRef.current.params.hydraulicHeadDiff ?? 8));
          const kVal = latestRef.current.params.hydraulicConductivity ?? 12;
          const flux = Math.max(0.1, latestRef.current.outputs.darcyFluxMPerDay ?? 1.0);
          const discharge = latestRef.current.outputs.dischargeM3PerDay ?? flux * 10;
          const gradI = latestRef.current.outputs.hydraulicGradient ?? dh / 100;

          const colScale = 0.42 + (dh / 30) * 0.92;
          huluWaterCol.scale.y = colScale;
          huluWaterCol.position.y = 0.64 + colScale * 0.75;
          const h1TopY = 0.64 + colScale * 1.5;
          const h2TopY = 1.25;

          if (hglSlopeBar) {
            const dx = 4.5;
            const dy = h2TopY - h1TopY;
            const len = Math.hypot(dx, dy);
            hglSlopeBar.position.set(0, (h1TopY + h2TopY) * 0.5, 0.26);
            hglSlopeBar.scale.set(1, len, 1);
            hglSlopeBar.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
          }
          if (aquiferGrainsInst) {
            const kNorm = Math.max(0, Math.min(1, Math.log10(Math.max(0.5, kVal)) / 2.2));
            const grainMat = aquiferGrainsInst.material as THREE.MeshStandardMaterial;
            grainMat.color.setRGB(0.58 + kNorm * 0.28, 0.34 + kNorm * 0.32, 0.14 + kNorm * 0.36);
          }
          if (outflowStreamMesh && outflowBeakerWater) {
            const flowNorm = Math.max(0.15, Math.min(1.4, flux / 6));
            outflowStreamMesh.scale.set(0.55 + flowNorm * 0.55, 1, 0.55 + flowNorm * 0.55);
            const fillPhase = 0.25 + ((simClock * (0.06 + flowNorm * 0.14)) % 0.72);
            outflowBeakerWater.scale.y = fillPhase;
            outflowBeakerWater.position.y = -1.32 + fillPhase * 0.38;
          }
          const dKey = `${flux.toFixed(2)}_${discharge.toFixed(1)}_${gradI.toFixed(3)}`;
          if (darcyScreenTex && dKey !== lastDarcyKey) {
            lastDarcyKey = dKey;
            updateInstrumentPanelTexture(darcyScreenTex, {
              title: 'DARCY FLOWMETER',
              primaryText: `q = ${flux.toFixed(2)} m/d`,
              secondaryText: `Q ${discharge.toFixed(1)} m³/d · i ${gradI.toFixed(2)}`,
              accentHex: '#22d3ee',
            });
          }
        }
        if (waterParticles) {
          const flux = Math.max(0.2, latestRef.current.outputs.darcyFluxMPerDay ?? 1.0);
          const posAttr = waterParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < posAttr.count; i++) {
            let x = posAttr.getX(i) + dt * Math.min(4.2, flux * 0.72);
            if (x > 3.1) x = -3.1;
            posAttr.setX(i, x);
          }
          posAttr.needsUpdate = true;
        }
        if (sampleCore && decayParticles) {
          const remPct = latestRef.current.outputs.remainingPercent ?? 50;
          const elapsedKyr = latestRef.current.params.elapsedTime ?? 5.73;
          const frac = Math.max(0.02, Math.min(1, remPct / 100));
          sampleCore.rotation.y += dt * 0.32;

          // Update parent 14C (vivid emerald) vs stable daughter 14N (slate-blue) isotope lattice
          if (isotopeAtomsInst && isotopeAtomsInst.instanceColor) {
            const activeParents = Math.round(frac * isotopeAtomsInst.count);
            for (let i = 0; i < isotopeAtomsInst.count; i++) {
              if (i < activeParents) {
                const pulse = 0.85 + 0.15 * Math.sin(simClock * 5 + i);
                tempColor.setRGB(0.14 * pulse, 0.86 * pulse, 0.38 * pulse);
              } else {
                tempColor.setHex(0x64748b);
              }
              isotopeAtomsInst.setColorAt(i, tempColor);
            }
            isotopeAtomsInst.instanceColor.needsUpdate = true;
          }

          // Analog CPM needle sweep + Poisson micro-jitter
          const cpm = Math.round(frac * 480);
          if (gmAnalogNeedle) {
            const jitter = Math.sin(simClock * 23) * 0.035 * frac;
            const normRate = Math.min(1, cpm / 500);
            const targetAngle = 2.12 - normRate * 4.24 + jitter;
            gmAnalogNeedle.rotation.z = targetAngle;
          }
          if (gmBlinkLed) {
            const ledMat = gmBlinkLed.material as THREE.MeshStandardMaterial;
            const blinkOn = Math.sin(simClock * (4 + frac * 22)) > 0.35;
            ledMat.emissiveIntensity = blinkOn ? 1.8 : 0.18;
          }

          const gmKey = `${remPct.toFixed(1)}_${elapsedKyr.toFixed(1)}`;
          if (gmScreenTex && gmKey !== lastGmKey) {
            lastGmKey = gmKey;
            updateInstrumentPanelTexture(gmScreenTex, {
              title: 'GEIGER-MÜLLER SCALER',
              primaryText: `${remPct.toFixed(1)}% ¹⁴C`,
              secondaryText: `t = ${elapsedKyr.toFixed(1)} kyr · ${cpm} CPM`,
              accentHex: remPct > 25 ? '#4ade80' : '#f59e0b',
            });
          }

          // Collimated beta rays flying from fossil into G-M mica window
          const posAttr = decayParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
          const pMat = decayParticles.material as THREE.PointsMaterial;
          pMat.opacity = 0.22 + frac * 0.76;
          for (let i = 0; i < posAttr.count; i++) {
            let x = posAttr.getX(i) + dt * (1.1 + frac * 2.8);
            if (x > -0.56) {
              x = -1.98;
              posAttr.setY(i, 0.92 + (i % 7) * 0.09);
            }
            posAttr.setX(i, x);
          }
          posAttr.needsUpdate = true;
        }
        if (volcanoPlumePoints && volcanoPlumeSeeds && magmaChamberMesh) {
          const p = latestRef.current.params;
          const out = latestRef.current.outputs;
          const silica = p.magmaSilicaPct ?? 60;
          const gas = p.volatileGasPct ?? 3.5;
          const depthKm = p.chamberDepthKm ?? 6;
          const plumeKm = out.plumeHeightKm ?? 12;
          const vei = out.veiIndex ?? 3.0;
          const pressureMpa = out.magmaPressureMpa ?? 120;
          const logEta = out.logViscosityPaS ?? 6.5;

          // Chamber depth & pressure pulse
          const chamberY = 1.15 - ((depthKm - 2) / 18) * 0.58;
          const pulse = 1 + Math.sin(simClock * (2.2 + gas * 0.5)) * (0.04 + (gas / 7) * 0.08);
          magmaChamberMesh.position.y = chamberY;
          magmaChamberMesh.scale.set(1.35 * pulse, 0.72 * pulse, 1.05 * pulse);
          if (magmaConduitMesh) {
            const conduitH = Math.max(0.8, 3.2 - chamberY);
            magmaConduitMesh.scale.y = conduitH / 2.05;
            magmaConduitMesh.position.y = chamberY + conduitH * 0.5;
          }
          if (volcanoCraterGlow) {
            const cMat = volcanoCraterGlow.material as THREE.MeshStandardMaterial;
            cMat.emissiveIntensity = 1.4 + Math.sin(simClock * 5.2) * 0.45 + (gas / 7) * 0.7;
          }

          // Benioff seismic focus pulsing along subduction zone
          benioffDots.forEach((dot, idx) => {
            const s = 0.75 + 0.55 * Math.max(0, Math.sin(simClock * 2.6 - idx * 1.15));
            dot.scale.setScalar(s);
          });

          // Animate rising volcanic ash plume scaling with plumeHeightKm
          const maxPlumeH = 0.9 + Math.min(3.1, (plumeKm / 35) * 2.8);
          const riseSpeed = 0.28 + (gas / 7) * 0.36;
          const pAttr = volcanoPlumePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          const pMat = volcanoPlumePoints.material as THREE.PointsMaterial;
          // High silica -> towering dark ash Plinian column; low silica -> glowing orange lava fountain
          pMat.color.setHex(silica < 54 ? 0xfb923c : silica < 63 ? 0xcbd5e1 : 0x94a3b8);
          for (let i = 0; i < pAttr.count; i++) {
            const life = (volcanoPlumeSeeds[i * 3] + simClock * riseSpeed) % 1;
            const ang = volcanoPlumeSeeds[i * 3 + 1] + life * 1.4;
            const spreadSeed = volcanoPlumeSeeds[i * 3 + 2];
            // Umbrella mushroom cap near top of Plinian column
            const umbrella = life > 0.72 ? (life - 0.72) * 3.8 : 0;
            const r = (0.12 + life * 0.52 + umbrella * (silica > 58 ? 0.85 : 0.25)) * spreadSeed;
            pAttr.setXYZ(
              i,
              1.45 + Math.cos(ang) * r - life * 0.22,
              3.25 + life * maxPlumeH,
              Math.sin(ang) * r * 0.8
            );
          }
          pAttr.needsUpdate = true;

          // Animate lava rivulet glow (low silica = fluid incandescent; high silica = cooler viscous crust)
          if (lavaFlowMat) {
            const effusive = Math.max(0.25, Math.min(1.65, (74 - silica) / 22));
            lavaFlowMat.emissiveIntensity = effusive * (1.15 + 0.35 * Math.sin(simClock * 4.2));
          }
          // Animate partial-melting magma diapirs rising from subducting slab into magma chamber
          if (magmaDiapirsInst) {
            for (let i = 0; i < magmaDiapirsInst.count; i++) {
              const u = ((simClock * 0.28 + i / magmaDiapirsInst.count) % 1);
              const px = 0.25 + u * 1.15 + Math.sin(i * 2.1 + simClock) * 0.08;
              const py = 0.36 + u * (chamberY - 0.36);
              const pz = 0.25 + ((i % 5) - 2) * 0.16;
              const sc = 0.55 + Math.sin(u * Math.PI) * 0.65;
              tempMatrix.makeTranslation(px, py, pz);
              tempScaleVec.set(sc, sc * 1.2, sc);
              tempMatrix.scale(tempScaleVec);
              magmaDiapirsInst.setMatrixAt(i, tempMatrix);
            }
            magmaDiapirsInst.instanceMatrix.needsUpdate = true;
          }
          // Animate ballistic volcanic bombs arcing out of summit crater
          if (volcanoBombsInst) {
            const bombHeight = 0.9 + (gas / 7) * 1.45;
            for (let i = 0; i < volcanoBombsInst.count; i++) {
              const phase = ((simClock * (0.55 + (i % 4) * 0.08) + i * 0.17) % 1);
              const ang = i * 1.92;
              const rad = 0.18 + phase * (1.35 + (i % 3) * 0.25);
              const bx = 1.45 + Math.cos(ang) * rad;
              const bz = Math.sin(ang) * rad * 0.82;
              const by = 3.24 + (4 * phase * (1 - phase)) * bombHeight - phase * phase * 1.25;
              const sc = Math.max(0.01, (1 - phase * 0.55) * (0.7 + (gas / 7) * 0.55));
              tempMatrix.makeTranslation(bx, by, bz);
              tempScaleVec.set(sc, sc, sc);
              tempMatrix.scale(tempScaleVec);
              volcanoBombsInst.setMatrixAt(i, tempMatrix);
            }
            volcanoBombsInst.instanceMatrix.needsUpdate = true;
          }

          const vKey = `${vei.toFixed(1)}_${plumeKm.toFixed(1)}_${pressureMpa.toFixed(0)}_${logEta.toFixed(1)}`;
          if (volcanoScreenTex && vKey !== lastVolcanoKey) {
            lastVolcanoKey = vKey;
            updateInstrumentPanelTexture(volcanoScreenTex, {
              title: 'MONITOR VULKANOLOGI VEI',
              primaryText: `VEI ${vei.toFixed(1)} · ${plumeKm.toFixed(1)}km`,
              secondaryText: `P=${pressureMpa.toFixed(0)} MPa · log η=${logEta.toFixed(1)}`,
              accentHex: vei >= 4 ? '#f43f5e' : vei >= 2.5 ? '#f97316' : '#facc15',
            });
          }
        }
        if (tsunamiWaveGeo && tsunamiWaveBaseX) {
          const p = latestRef.current.params;
          const out = latestRef.current.outputs;
          const h0 = p.oceanDepthM ?? 4000;
          const a0 = p.initialWaveAmpM ?? 1.2;
          const hp = p.coastalDepthM ?? 10;
          const cKmh = out.deepWaveSpeedKmh ?? 713;
          const aCoastal = out.coastalAmplitudeM ?? 5.4;
          const runup = out.runupHeightM ?? 10.7;
          const eta = out.arrivalEtaMin ?? 18.2;

          const wAttr = tsunamiWaveGeo.getAttribute('position') as THREE.BufferAttribute;
          const speedVisual = 1.6 + Math.sqrt(Math.max(100, h0) / 4000) * 1.5;
          const ampScale = Math.max(0.06, Math.min(0.28, a0 * 0.085));
          const greenRatio = Math.min(3.4, Math.pow(Math.max(1, h0) / Math.max(2, hp), 0.25) * 0.68);
          for (let i = 0; i < wAttr.count; i++) {
            const x = tsunamiWaveBaseX[i]; // -3.275 (deep left) to +3.275 (shallow right)
            const u = Math.max(0, Math.min(1, (x + 3.275) / 6.55)); // Clamped 0..1 prevents NaN in Math.pow
            // Local depth narrows toward coast -> wavelength compresses (phase warps) & amplitude grows per Green's Law
            const shoalBoost = 1 + Math.pow(u, 2.2) * (greenRatio - 1);
            const warpedPhase = u * 7.2 + Math.pow(u, 2.5) * 4.6 - simClock * speedVisual;
            const waveY = Math.sin(warpedPhase) * ampScale * shoalBoost;
            // Steepened solitary crest near shore
            const crestBoost = Math.pow(Math.max(0, Math.sin(warpedPhase)), 3) * ampScale * shoalBoost * 0.55;
            wAttr.setY(i, waveY + crestBoost);
          }
          wAttr.needsUpdate = true;
          tsunamiWaveGeo.computeVertexNormals();

          if (tsunamiBuoyGroup) {
            // Buoy sits around u = 0.26 (deep ocean)
            const uBuoy = 0.26;
            const ph = uBuoy * 7.2 + Math.pow(uBuoy, 2.5) * 4.6 - simClock * speedVisual;
            tsunamiBuoyGroup.position.y = 1.58 + Math.sin(ph) * ampScale * 1.15;
            tsunamiBuoyGroup.rotation.z = -Math.cos(ph) * ampScale * 1.4;
          }
          if (lighthouseBeamPivot) {
            lighthouseBeamPivot.rotation.y = simClock * 1.35;
          }
          // Dynamic whitecap foam crests riding shallow steepening wave peaks
          if (tsunamiFoamInst) {
            for (let i = 0; i < tsunamiFoamInst.count; i++) {
              const u = 0.56 + ((i * 0.037) % 0.42);
              const xWorld = -0.52 - 3.275 + u * 6.55;
              const zWorld = -1.08 + ((i * 0.41) % 2.16);
              const shoalBoost = 1 + Math.pow(u, 2.2) * (greenRatio - 1);
              const warpedPhase = u * 7.2 + Math.pow(u, 2.5) * 4.6 - simClock * speedVisual;
              const sinP = Math.sin(warpedPhase);
              const ySurf = 1.58 + sinP * ampScale * shoalBoost + Math.pow(Math.max(0, sinP), 3) * ampScale * shoalBoost * 0.55;
              const crestVis = sinP > 0.38 ? (sinP - 0.38) * 1.48 * Math.min(1.25, 0.6 + u * 0.65) : 0.001;
              tempMatrix.makeTranslation(xWorld, ySurf + 0.01, zWorld);
              tempScaleVec.set(crestVis * 1.15, crestVis * 0.22, crestVis * 1.85);
              tempMatrix.scale(tempScaleVec);
              tsunamiFoamInst.setMatrixAt(i, tempMatrix);
            }
            tsunamiFoamInst.instanceMatrix.needsUpdate = true;
          }
          // Underwater orbital water-particle ellipses flattening as bathymetry shallows
          if (tsunamiOrbitalInst) {
            for (let i = 0; i < tsunamiOrbitalInst.count; i++) {
              const col = i % 6;
              const row = Math.floor(i / 6);
              const u = 0.12 + col * 0.145;
              const xBase = -3.1 + u * 5.2;
              const yBase = 1.24 - row * 0.28 + Math.pow(u, 1.8) * 0.35;
              const ph = u * 7.2 + Math.pow(u, 2.5) * 4.6 - simClock * speedVisual;
              const rx = (0.1 + u * 0.12) * (1 - row * 0.18);
              const ry = (0.1 - u * 0.045) * (1 - row * 0.22);
              const px = xBase + Math.cos(ph) * rx;
              const py = Math.max(0.52, yBase + Math.sin(ph) * ry);
              tempMatrix.makeTranslation(px, py, 1.12);
              tsunamiOrbitalInst.setMatrixAt(i, tempMatrix);
            }
            tsunamiOrbitalInst.instanceMatrix.needsUpdate = true;
          }

          const tKey = `${cKmh.toFixed(0)}_${aCoastal.toFixed(1)}_${runup.toFixed(1)}_${eta.toFixed(1)}`;
          if (tsunamiScreenTex && tKey !== lastTsunamiKey) {
            lastTsunamiKey = tKey;
            updateInstrumentPanelTexture(tsunamiScreenTex, {
              title: 'InaTEWS · HUKUM GREEN',
              primaryText: `c${cKmh.toFixed(0)} · Ap ${aCoastal.toFixed(1)}m`,
              secondaryText: `Run-up ${runup.toFixed(1)}m · ETA ${eta.toFixed(1)}m`,
              accentHex: aCoastal >= 4 ? '#f43f5e' : aCoastal >= 2 ? '#f59e0b' : '#38bdf8',
            });
          }
        }

        controls.update();
        if (frameIdx % 3 === 0) {
          syncConceptLabels();
        }
        host.renderFrame(dt);
      },
    });

    controls.update();
    syncConceptLabels();

    return () => {
      loopHandle.stop();
      interactionManager.dispose();
      extraDisposables.forEach((d) => d.dispose());
      workbench.dispose();
      host.dispose();
    };
  }, [moduleId, liteDeviceMode, sceneKey]);

  return (
    <div
      ref={containerRef}
      data-testid="earth-science-3d-canvas"
      className={`relative w-full h-full ${themeColors.containerBgClass} overflow-hidden select-none transition-colors duration-200 ${
        isFullscreen ? 'fixed inset-0 z-50 w-screen h-screen' : ''
      }`}
    >
      <div ref={mountRef} className="w-full h-full" />

      <ConceptLabelsLayer
        slots={[
          { id: 'c1', accentHex: '#10b981' },
          { id: 'c2', accentHex: '#38bdf8' },
        ]}
        visible={showConceptLabels}
        onBindSlot={bindConceptSlot}
        onSelectSlot={(slotId, labelText) => {
          setInspectedPart(resolveApparatusInspection('earth', moduleId, `${slotId} ${labelText}`));
        }}
      />

      {dragToast && (
        <div className="pointer-events-none absolute bottom-[calc(var(--lab-dock-clearance,118px)+44px)] lg:bottom-[calc(var(--lab-dock-clearance,92px)+44px)] left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-xl studio-hud-surface border border-emerald-500/45 px-4 py-1.5 shadow-2xl z-30 text-xs font-mono text-[var(--comfort-hud-text)]">
          <span>
            Menyetel 3D: {dragToast.label} ={' '}
            <b className="text-emerald-700 dark:text-emerald-300">{dragToast.value}</b>
          </span>
        </div>
      )}

      <Scene3DInspectorCard
        info={inspectedPart}
        onClose={() => setInspectedPart(null)}
      />

      <Scene3DControlDock
        accentTone="emerald"
        activePreset={activePreset}
        onResetCamera={() => handleSelectCameraPreset('isometric')}
        onSelectPreset={handleSelectCameraPreset}
        isVRSupported={true}
        onEnterVR={() => {
          labSound.playClick(700);
          void toggleImmersiveVRSession();
        }}
        onOpenInspector={() =>
          setInspectedPart((prev) =>
            prev ? null : resolveApparatusInspection('earth', moduleId, hoveredPartLabel ?? undefined)
          )
        }
        inspectorActive={Boolean(inspectedPart)}
        onToggleFullscreen={handleToggleFullscreen}
        isFullscreen={isFullscreen}
      />

      <Scene3DHoverBadge hoveredLabel={dragToast ? null : hoveredPartLabel} accent="emerald" />
    </div>
  );
};

export const EarthScienceScene3D = React.memo(EarthScienceScene3DInner, (prev, next) =>
  areScene3DPropsEqual(prev, next)
);
EarthScienceScene3D.displayName = 'EarthScienceScene3D';

export default EarthScienceScene3D;
