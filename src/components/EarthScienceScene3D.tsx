import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createInstrumentPanelTexture,
  createStudioWorkbenchGroup,
  smoothCameraDamp,
  updateInstrumentPanelTexture,
  type CameraSyncPose,
} from '../utils/threeStudioKit';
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

export const EarthScienceScene3D: React.FC<EarthScienceScene3DProps> = ({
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
    cameraCtrlRef.current?.setPreset('isometric');
  }, [moduleId, cameraCtrlRef]);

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
      shadowMapSize: isSoftwareGl ? 512 : 1024,
    });
    host.registerShadowLight(lightingRig.keyLight);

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
    let earthMesh: THREE.Mesh | null = null;
    let polarCapMesh: THREE.Mesh | null = null;
    let atmoShell: THREE.Mesh | null = null;
    let atmoRimRing: THREE.Mesh | null = null;
    let irTrappedGroup: THREE.Group | null = null;
    let huluWaterCol: THREE.Mesh | null = null;
    let waterParticles: THREE.Points | null = null;
    let sampleCore: THREE.Mesh | null = null;
    let decayParticles: THREE.Points | null = null;
    let gmScreenTex: THREE.CanvasTexture | null = null;
    let lastGmKey = '';
    const extraDisposables: Array<{ dispose: () => void }> = [];

    if (moduleId === 'earth-seismic-waves') {
      // Geological block pushed slightly back so the front cross-section cutaway (z = +0.9..+2.0) reveals the underground hypocenter
      const mantle = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 1.0, 2.8),
        new THREE.MeshStandardMaterial({
          color: 0x9a3412,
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
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.84 })
      );
      sedimentaryStratum.position.set(0, 1.06, -0.5);
      rootGroup.add(sedimentaryStratum);

      const crust = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 0.38, 2.8),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7, metalness: 0.1 })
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

      stationGroup = new THREE.Group();
      stationGroup.position.set(1.8, 1.52, 0.25);
      stationGroup.userData = {
        draggableParam: 'epicenterDistance',
        min: 10,
        max: 500,
        step: 10,
        label: 'Jarak Episentrum D (km)',
        hoverColor: 0x10b981,
      };
      const stationPlinth = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.14, 0.78),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.4 })
      );
      stationPlinth.position.y = 0.07;
      stationPlinth.castShadow = true;
      stationGroup.add(stationPlinth);

      const stationBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.34, 0.56),
        new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.3, roughness: 0.35 })
      );
      stationBody.position.y = 0.3;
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
      recordingDrum.position.set(0, 0.58, -0.06);
      stationGroup.add(recordingDrum);

      stationNeedle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.02, 0.55, 10),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xeab308, emissiveIntensity: 0.65 })
      );
      stationNeedle.position.set(0, 0.74, 0.12);
      stationGroup.add(stationNeedle);
      rootGroup.add(stationGroup);

      interactiveObjects.push(stationGroup, focusSphere);
      anchorDefs.push(
        { id: 'focus', text: 'Hiposentrum (h)', obj: focusSphere, offsetY: 0.45, dotColor: '#f43f5e' },
        { id: 'station', text: 'Stasiun Seismograf P/S', obj: stationGroup, offsetY: 1.32, dotColor: '#10b981' }
      );
    } else if (moduleId === 'earth-greenhouse-radiation') {
      const standBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 1.15, 0.22, 32),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35 })
      );
      standBase.position.y = 0.11;
      standBase.castShadow = true;
      standBase.receiveShadow = true;
      rootGroup.add(standBase);

      const standStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, 0.7, 16),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.28 })
      );
      standStem.position.y = 0.5;
      rootGroup.add(standStem);

      earthMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.55, 36, 36),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.48, metalness: 0.12 })
      );
      earthMesh.position.y = 2.25;
      earthMesh.castShadow = true;
      earthMesh.userData = {
        draggableParam: 'co2Concentration',
        min: 180,
        max: 1000,
        step: 10,
        label: 'Konsentrasi CO₂ (ppm)',
        hoverColor: 0x38bdf8,
      };
      rootGroup.add(earthMesh);

      // Stylized equatorial landmass patches rotating with Earth
      const continentMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
      const patch1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 16), continentMat);
      patch1.scale.set(1.2, 0.8, 0.35);
      patch1.position.set(0.3, 0.25, 1.38);
      earthMesh.add(patch1);
      const patch2 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 16), continentMat);
      patch2.scale.set(0.95, 1.1, 0.35);
      patch2.position.set(-1.1, -0.15, -0.95);
      patch2.rotation.y = Math.PI * 0.7;
      earthMesh.add(patch2);

      // Polar ice cap highlight reacting visually to albedo
      polarCapMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 20, 14),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32 })
      );
      polarCapMesh.scale.set(1.15, 0.32, 1.15);
      polarCapMesh.position.set(0, 1.42, 0);
      earthMesh.add(polarCapMesh);

      const fresnelAtmoMat = createFresnelAtmosphereMaterial({
        colorHex: 0x0284c7,
        power: 2.15,
        intensity: 0.92,
        baseOpacity: 0.16,
        additive: false,
      });
      extraDisposables.push(fresnelAtmoMat);
      atmoShell = new THREE.Mesh(new THREE.SphereGeometry(1.94, 36, 36), fresnelAtmoMat);
      atmoShell.position.y = 2.25;
      rootGroup.add(atmoShell);

      // High-contrast atmospheric greenhouse boundary halo (clearly visible in Light & Dark studio themes)
      atmoRimRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.95, 0.03, 12, 64),
        new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.78 })
      );
      atmoRimRing.position.y = 2.25;
      rootGroup.add(atmoRimRing);

      // Solar rays incoming from left with golden-amber arrow heads (high contrast on light/dark backgrounds)
      const sunGroup = new THREE.Group();
      const solarRayMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
      });
      for (let i = -1; i <= 1; i++) {
        const yPos = 2.25 + i * 0.72;
        const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 12), solarRayMat);
        ray.rotation.z = Math.PI / 2;
        ray.position.set(-3.7, yPos, 0);
        sunGroup.add(ray);

        const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 12), solarRayMat);
        arrowHead.rotation.z = -Math.PI / 2;
        arrowHead.position.set(-2.45, yPos, 0);
        sunGroup.add(arrowHead);
      }
      rootGroup.add(sunGroup);

      // Trapped Thermal Infrared (IR) upward reflection arrows inside CO2 shell
      irTrappedGroup = new THREE.Group();
      irTrappedGroup.position.y = 2.25;
      const irMat = new THREE.MeshBasicMaterial({ color: 0xea580c });
      const irAngles = [0.35, -0.45, 2.2];
      irAngles.forEach((ang, idx) => {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8), irMat);
        stem.position.set(Math.cos(ang) * 1.65, 0.35 + idx * 0.22, Math.sin(ang) * 1.65);
        stem.rotation.z = -0.35;
        irTrappedGroup?.add(stem);

        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 10), irMat);
        tip.position.set(Math.cos(ang) * 1.72, 0.65 + idx * 0.22, Math.sin(ang) * 1.72);
        tip.rotation.z = -0.35;
        irTrappedGroup?.add(tip);
      });
      rootGroup.add(irTrappedGroup);

      interactiveObjects.push(earthMesh);
      anchorDefs.push(
        { id: 'earth', text: 'Bumi & Albedo Permukaan', obj: earthMesh, offsetY: 0.25, dotColor: '#0ea5e9' },
        { id: 'atmo', text: 'Selubung Gas CO₂ & IR', obj: atmoShell, offsetY: 2.08, dotColor: '#ea580c' }
      );
    } else if (moduleId === 'earth-hydrology-darcy') {
      const tankGroup = new THREE.Group();
      tankGroup.position.y = 1.35;

      const tank = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 2.3, 2.6),
        new THREE.MeshPhysicalMaterial({
          color: 0xcbd5e1,
          transparent: true,
          opacity: 0.22,
          roughness: 0.08,
          depthWrite: false,
        })
      );
      const tankEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(6.82, 2.32, 2.62)),
        new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.65 })
      );
      tankGroup.add(tank, tankEdges);

      // Stratified geological core pushed back (-z) exposing a front transparent Darcy dye-tracer channel (+z)
      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(6.6, 0.85, 1.66),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.92 })
      );
      soil.position.set(0, -0.36, -0.36);
      soil.castShadow = true;
      soil.receiveShadow = true;
      const gravelBed = new THREE.Mesh(
        new THREE.BoxGeometry(6.6, 0.34, 1.66),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 })
      );
      gravelBed.position.set(0, -0.95, -0.36);
      const sandCap = new THREE.Mesh(
        new THREE.BoxGeometry(6.6, 0.16, 1.66),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 })
      );
      sandCap.position.set(0, 0.14, -0.36);

      // Translucent saturated groundwater cutaway channel in front (+z = 0.5..1.2)
      const waterTableZone = new THREE.Mesh(
        new THREE.BoxGeometry(6.6, 1.35, 0.72),
        new THREE.MeshBasicMaterial({
          color: 0x0284c7,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        })
      );
      waterTableZone.position.set(0, -0.45, 0.84);
      tankGroup.add(soil, gravelBed, sandCap, waterTableZone);

      // Piezometer glass tubes + interactive hydraulic head column
      const pipeMat = new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.38,
        roughness: 0.1,
      });
      const huluPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.1, 18), pipeMat);
      huluPipe.position.set(-2.3, 1.65, 0);
      tankGroup.add(huluPipe);

      huluWaterCol = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 1.4, 18),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.35 })
      );
      huluWaterCol.position.set(-2.3, 1.35, 0);
      huluWaterCol.userData = {
        draggableParam: 'hydraulicHeadDiff',
        min: 1,
        max: 30,
        step: 1,
        label: 'Beda Tinggi Hidrolik Δh (m)',
        hoverColor: 0x38bdf8,
      };
      tankGroup.add(huluWaterCol);

      const hilirPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.7, 18), pipeMat);
      hilirPipe.position.set(2.3, 1.45, 0);
      tankGroup.add(hilirPipe);

      const hilirWater = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.55, 18),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 })
      );
      hilirWater.position.set(2.3, 0.9, 0);
      tankGroup.add(hilirWater);

      const count = 160;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 6.2;
        positions[i * 3 + 1] = -1.04 + Math.random() * 1.18;
        // Spawn directly inside the front clear observation channel (+z = 0.52..1.16) so droplets are never occluded
        positions[i * 3 + 2] = 0.52 + Math.random() * 0.64;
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
          size: 0.26,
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
        { id: 'hulu', text: 'Piezometer Hulu (Δh)', obj: huluPipe, offsetY: 1.25, dotColor: '#38bdf8' },
        { id: 'aquifer', text: 'Media Akuifer Berpori (K)', obj: soil, offsetY: 0.75, dotColor: '#f59e0b' }
      );
    } else {
      const leadStand = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.25, 0.36, 24),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.32 })
      );
      leadStand.position.set(-1.55, 0.18, 0);
      leadStand.castShadow = true;
      leadStand.receiveShadow = true;
      rootGroup.add(leadStand);

      sampleCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 1),
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x16a34a,
          emissiveIntensity: 0.75,
          roughness: 0.28,
        })
      );
      sampleCore.position.set(-1.55, 1.38, 0);
      sampleCore.castShadow = true;
      sampleCore.userData = {
        draggableParam: 'elapsedTime',
        min: 0,
        max: 30,
        step: 0.5,
        label: 'Waktu Peluruhan t (kyr)',
        hoverColor: 0x22c55e,
      };
      rootGroup.add(sampleCore);

      const gmMount = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.72, 0.88),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.4 })
      );
      gmMount.position.set(1.9, 0.36, 0);
      gmMount.castShadow = true;
      gmScreenTex = createInstrumentPanelTexture({
        title: 'GEIGER-MÜLLER COUNTER',
        primaryText: '100.0% ¹⁴C',
        secondaryText: 'T½ = 5.73 kyr · AKTIF',
        accentHex: '#4ade80',
      });
      if (gmScreenTex) {
        extraDisposables.push(gmScreenTex);
        const gmScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(1.02, 0.48),
          new THREE.MeshBasicMaterial({ map: gmScreenTex })
        );
        gmScreen.position.set(1.9, 0.38, 0.45);
        rootGroup.add(gmScreen);
      }
      rootGroup.add(gmMount);

      const gmTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 2.3, 20),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.26 })
      );
      gmTube.rotation.z = Math.PI / 2;
      gmTube.position.set(1.9, 1.38, 0);
      gmTube.castShadow = true;
      rootGroup.add(gmTube);

      const count = 95;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = -1.55 + Math.random() * 3.4;
        positions[i * 3 + 1] = 0.55 + Math.random() * 1.65;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 1.8;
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
          size: 0.22,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      rootGroup.add(decayParticles);

      interactiveObjects.push(sampleCore);
      anchorDefs.push(
        { id: 'sample', text: 'Isotop Karbon-14 (N₀)', obj: sampleCore, offsetY: 1.25, dotColor: '#22c55e' },
        { id: 'geiger', text: 'Pencacah Geiger-Müller', obj: gmTube, offsetY: 0.65, dotColor: '#38bdf8' }
      );
    }

    const projectionVec = new THREE.Vector3();
    const labelSlotIds = ['c1', 'c2'] as const;
    const syncConceptLabels = () => {
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 380;
      const visible = showConceptLabelsRef.current;
      const entries: ConceptLabelProjectionEntry[] = anchorDefs.slice(0, 2).map((def, idx) => {
        def.obj.getWorldPosition(projectionVec);
        const worldPos = projectionVec.clone();
        worldPos.y += def.offsetY;
        const slotId = labelSlotIds[idx] ?? 'c1';
        return {
          dom: conceptDomRef.current[slotId],
          worldPos,
          text: def.text,
          active: visible,
        };
      });
      updateProjectedConceptLabels(entries, camera, w, h, visible, projectionVec);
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
        if (earthMesh && atmoShell) {
          earthMesh.rotation.y += dt * 0.25;
          const co2 = latestRef.current.params.co2Concentration ?? 420;
          const albedo = latestRef.current.params.surfaceAlbedo ?? 0.3;
          const heatRatio = Math.max(0, Math.min(1, (co2 - 200) / 800));
          const mat = atmoShell.material as THREE.ShaderMaterial;
          if (mat.uniforms?.uColor) {
            mat.uniforms.uColor.value.setRGB(
              0.08 + heatRatio * 0.86,
              0.56 - heatRatio * 0.34,
              0.82 - heatRatio * 0.65
            );
            mat.uniforms.uBaseOpacity.value = 0.1 + heatRatio * 0.22;
            mat.uniforms.uIntensity.value = 0.78 + heatRatio * 0.32;
          }
          if (polarCapMesh) {
            const iceScale = 0.68 + Math.max(0.05, Math.min(0.85, albedo)) * 0.92;
            polarCapMesh.scale.set(iceScale, 0.28 + albedo * 0.18, iceScale);
          }
          if (atmoRimRing) {
            const rimMat = atmoRimRing.material as THREE.MeshBasicMaterial;
            rimMat.color.setRGB(0.15 + heatRatio * 0.82, 0.55 - heatRatio * 0.25, 0.78 - heatRatio * 0.65);
            rimMat.opacity = 0.65 + heatRatio * 0.3;
          }
          if (irTrappedGroup) {
            irTrappedGroup.rotation.y = -earthMesh.rotation.y * 0.5;
            const irScale = 0.72 + heatRatio * 0.58;
            irTrappedGroup.scale.setScalar(irScale);
          }
        }
        if (huluWaterCol) {
          const dh = Math.max(1, Math.min(30, latestRef.current.params.hydraulicHeadDiff ?? 8));
          const colScale = 0.45 + (dh / 30) * 0.85;
          huluWaterCol.scale.y = colScale;
          huluWaterCol.position.y = 0.65 + colScale * 0.7;
        }
        if (waterParticles) {
          const flux = Math.max(0.2, latestRef.current.outputs.darcyFluxMPerDay ?? 1.0);
          const posAttr = waterParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < posAttr.count; i++) {
            let x = posAttr.getX(i) + dt * Math.min(4, flux * 0.7);
            if (x > 3.1) x = -3.1;
            posAttr.setX(i, x);
          }
          posAttr.needsUpdate = true;
        }
        if (sampleCore && decayParticles) {
          const remPct = latestRef.current.outputs.remainingPercent ?? 50;
          const frac = Math.max(0.08, remPct / 100);
          sampleCore.rotation.y += dt * 0.45;
          const mat = sampleCore.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = 0.2 + frac * 0.85;

          const gmKey = `${remPct.toFixed(1)}_${(latestRef.current.params.elapsedTime ?? 5.73).toFixed(1)}`;
          if (gmScreenTex && gmKey !== lastGmKey) {
            lastGmKey = gmKey;
            updateInstrumentPanelTexture(gmScreenTex, {
              title: 'GEIGER-MÜLLER COUNTER',
              primaryText: `${remPct.toFixed(1)}% ¹⁴C`,
              secondaryText: `t = ${(latestRef.current.params.elapsedTime ?? 5.73).toFixed(1)} kyr · CPM ${Math.round(frac * 480)}`,
              accentHex: remPct > 25 ? '#4ade80' : '#f59e0b',
            });
          }

          const posAttr = decayParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < posAttr.count; i++) {
            let x = posAttr.getX(i) + dt * (1.2 + frac * 2.6);
            if (x > 2.3) x = -1.55;
            posAttr.setX(i, x);
          }
          posAttr.needsUpdate = true;
        }

        controls.update();
        if (frameIdx % 3 === 0) {
          syncConceptLabels();
        }
        host.renderFrame(dt);
      },
    });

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
        <div className="pointer-events-none absolute bottom-[96px] lg:bottom-[100px] left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-xl studio-hud-surface border border-emerald-500/45 px-4 py-1.5 shadow-2xl z-30 text-xs font-mono text-[var(--comfort-hud-text)]">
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
