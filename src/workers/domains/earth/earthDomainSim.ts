/**
 * Earth & Environmental Science Deterministic Solver (Pilar 3 — RuangLABmu v2.2)
 * Menyediakan model numerik akurat untuk 4 modul Ilmu Kebumian:
 * 1. Gelombang Seismik P & S (Seismologi & Episentrum Gempa)
 * 2. Efek Rumah Kaca & Neraca Radiasi Termal (Hukum Stefan-Boltzmann)
 * 3. Siklus Hidrologi & Hukum Darcy Aliran Air Tanah
 * 4. Peluruhan Radioaktif & Penanggalan Radiometrik (Karbon-14 / Isotop)
 */

const STEFAN_BOLTZMANN = 5.670374419e-8; // W m^-2 K^-4

export interface SeismicOutput {
  hypocenterDistanceKm: number;
  pArrivalSec: number;
  sArrivalSec: number;
  spLagSec: number;
  peakGroundAccelG: number;
  waveAmplitudeMm: number;
}

export function computeSeismicStep(
  params: Record<string, number>,
  timeSec: number
): SeismicOutput {
  const epicenterKm = Math.max(5, params.epicenterDistance ?? 120);
  const depthKm = Math.max(1, params.focalDepth ?? 15);
  const vp = Math.max(3.0, params.pWaveVelocity ?? 6.5); // km/s
  const vs = Math.max(1.5, Math.min(vp - 0.5, params.sWaveVelocity ?? 3.7)); // km/s
  const magnitude = Math.max(2.0, Math.min(9.5, params.magnitude ?? 6.2));

  const hypocenterDistanceKm = Math.sqrt(epicenterKm * epicenterKm + depthKm * depthKm);
  const pArrivalSec = hypocenterDistanceKm / vp;
  const sArrivalSec = hypocenterDistanceKm / vs;
  const spLagSec = Math.max(0, sArrivalSec - pArrivalSec);

  // Empirical attenuation relation for Peak Ground Acceleration (in g)
  const rawPga = Math.pow(10, 0.5 * magnitude - 1.45 * Math.log10(hypocenterDistanceKm + 10) - 0.8);
  const peakGroundAccelG = Math.max(0.001, Math.min(2.5, rawPga));

  // Simulated seismogram displacement (mm) at timeSec
  const t = Math.max(0, timeSec);
  let waveAmplitudeMm = 0;
  if (t >= pArrivalSec) {
    const dtP = t - pArrivalSec;
    waveAmplitudeMm += Math.exp(-dtP * 0.18) * Math.sin(dtP * 14) * peakGroundAccelG * 35;
  }
  if (t >= sArrivalSec) {
    const dtS = t - sArrivalSec;
    waveAmplitudeMm += Math.exp(-dtS * 0.12) * Math.sin(dtS * 7.5) * peakGroundAccelG * 95;
  }

  return {
    hypocenterDistanceKm: Number(hypocenterDistanceKm.toFixed(2)),
    pArrivalSec: Number(pArrivalSec.toFixed(2)),
    sArrivalSec: Number(sArrivalSec.toFixed(2)),
    spLagSec: Number(spLagSec.toFixed(2)),
    peakGroundAccelG: Number(peakGroundAccelG.toFixed(4)),
    waveAmplitudeMm: Number(waveAmplitudeMm.toFixed(2)),
  };
}

export interface GreenhouseOutput {
  absorbedSolarWm2: number;
  effectiveTempK: number;
  surfaceTempK: number;
  surfaceTempC: number;
  greenhouseWarmingK: number;
  radiativeForcingWm2: number;
}

export function computeGreenhouseStep(
  params: Record<string, number>,
  _timeSec: number
): GreenhouseOutput {
  const solarConstant = Math.max(800, params.solarConstant ?? 1361); // W/m^2
  const albedo = Math.max(0.05, Math.min(0.85, params.albedo ?? 0.3));
  const co2Ppm = Math.max(180, Math.min(1200, params.co2Concentration ?? 420));

  // Radiative forcing relative to pre-industrial 280 ppm: ΔF = 5.35 * ln(C / 280)
  const radiativeForcingWm2 = 5.35 * Math.log(co2Ppm / 280);
  // Atmospheric longwave emissivity (baseline ~0.77 at 280 ppm, rises logarithmically with CO2)
  const emissivity = Math.max(0.1, Math.min(0.96, 0.77 + radiativeForcingWm2 * 0.015));

  const absorbedSolarWm2 = (solarConstant * (1 - albedo)) / 4;
  const effectiveTempK = Math.pow(absorbedSolarWm2 / STEFAN_BOLTZMANN, 0.25);
  // Single-layer greenhouse model: T_surf = T_eff / (1 - emissivity / 2)^(1/4)
  const surfaceTempK = effectiveTempK / Math.pow(1 - emissivity / 2, 0.25);
  const surfaceTempC = surfaceTempK - 273.15;
  const greenhouseWarmingK = surfaceTempK - effectiveTempK;

  return {
    absorbedSolarWm2: Number(absorbedSolarWm2.toFixed(2)),
    effectiveTempK: Number(effectiveTempK.toFixed(2)),
    surfaceTempK: Number(surfaceTempK.toFixed(2)),
    surfaceTempC: Number(surfaceTempC.toFixed(2)),
    greenhouseWarmingK: Number(greenhouseWarmingK.toFixed(2)),
    radiativeForcingWm2: Number(radiativeForcingWm2.toFixed(2)),
  };
}

export interface DarcyHydrologyOutput {
  hydraulicGradient: number;
  darcyFluxMPerDay: number;
  dischargeM3PerDay: number;
  erosionRiskIndex: number;
}

export function computeDarcyHydrologyStep(
  params: Record<string, number>,
  _timeSec: number
): DarcyHydrologyOutput {
  const conductivityK = Math.max(0.05, params.hydraulicConductivity ?? 12); // m/day
  const headDiffM = Math.max(0.1, params.hydraulicHeadDiff ?? 8); // m
  const lengthM = Math.max(5, params.aquiferLength ?? 100); // m
  const areaM2 = Math.max(1, params.crossSectionArea ?? 25); // m^2

  const hydraulicGradient = headDiffM / lengthM;
  const darcyFluxMPerDay = conductivityK * hydraulicGradient;
  const dischargeM3PerDay = darcyFluxMPerDay * areaM2;
  const erosionRiskIndex = Math.min(100, (darcyFluxMPerDay / 2.5) * 35);

  return {
    hydraulicGradient: Number(hydraulicGradient.toFixed(4)),
    darcyFluxMPerDay: Number(darcyFluxMPerDay.toFixed(3)),
    dischargeM3PerDay: Number(dischargeM3PerDay.toFixed(2)),
    erosionRiskIndex: Number(erosionRiskIndex.toFixed(1)),
  };
}

export interface RadioactiveDecayOutput {
  remainingAtoms: number;
  remainingPercent: number;
  decayConstant: number;
  activityBq: number;
  halfLivesElapsed: number;
}

export function computeRadioactiveDecayStep(
  params: Record<string, number>,
  timeSec: number
): RadioactiveDecayOutput {
  const initialAtoms = Math.max(100, params.initialNuclei ?? 10000);
  const halfLife = Math.max(0.5, params.halfLife ?? 5.73); // scaled unit (e.g. ribu tahun / detik)
  const elapsed = Math.max(0, (params.elapsedTime ?? 0) + timeSec * 0.25);

  const decayConstant = Math.LN2 / halfLife;
  const halfLivesElapsed = elapsed / halfLife;
  const remainingAtoms = initialAtoms * Math.pow(0.5, halfLivesElapsed);
  const remainingPercent = (remainingAtoms / initialAtoms) * 100;
  const activityBq = decayConstant * remainingAtoms;

  return {
    remainingAtoms: Number(remainingAtoms.toFixed(1)),
    remainingPercent: Number(remainingPercent.toFixed(2)),
    decayConstant: Number(decayConstant.toFixed(4)),
    activityBq: Number(activityBq.toFixed(2)),
    halfLivesElapsed: Number(halfLivesElapsed.toFixed(2)),
  };
}

export interface PlateVolcanoOutput {
  logViscosityPaS: number;
  magmaPressureMpa: number;
  plumeHeightKm: number;
  veiIndex: number;
  eruptionStyleCode: number; // 1=Efusif (Hawaiian), 2=Strombolian/Vulkanian, 3=Plinian Eksplosif
}

/**
 * 5. Tektonik Lempeng Subduksi & Erupsi Gunung Api (Ring of Fire):
 * Memodelkan hubungan kadar silika (SiO2) terhadap viskositas magma, akumulasi tekanan gas volatil,
 * tinggi kolom erupsi Plinian (H ~ Q^0.25), serta Indeks Eksplosivitas Vulkanik (VEI 0-7).
 */
export function computePlateVolcanoStep(
  params: Record<string, number>,
  _timeSec: number
): PlateVolcanoOutput {
  const subSpeed = Math.max(1, Math.min(18, params.subductionSpeedCmYr ?? 7.0)); // cm/year (Java trench ~7 cm/yr)
  const silicaPct = Math.max(45, Math.min(76, params.magmaSilicaPct ?? 60)); // wt% SiO2 (45 basaltic -> 75 rhyolitic)
  const gasPct = Math.max(0.5, Math.min(7.5, params.volatileGasPct ?? 3.5)); // wt% H2O/CO2/SO2
  const chamberDepthKm = Math.max(2, Math.min(20, params.chamberDepthKm ?? 6)); // km

  // Silicate polymerization increases viscosity exponentially from ~10^2 Pa·s (45% SiO2) to ~10^8.5 Pa·s (75% SiO2)
  const silicaNorm = (silicaPct - 45) / 30; // 0..1
  const logViscosityPaS = Math.max(1.8, 2.0 + silicaNorm * 6.4 - gasPct * 0.14);

  // Overpressure rises with lithostatic confinement + trapped volatile gas inside viscous magma
  const lithostaticMpa = chamberDepthKm * 26.5; // ~26.5 MPa/km
  const gasTrappingFactor = 0.25 + 0.75 * silicaNorm;
  const magmaPressureMpa = lithostaticMpa * 0.22 + gasPct * 24.5 * gasTrappingFactor + subSpeed * 2.1;

  // Mass eruption discharge scales with overpressure & subduction magma supply; plume height H ~ Q^0.25 (Morton-Taylor-Turner)
  const eruptionEnergyFactor = Math.max(0.2, (magmaPressureMpa / 80) * (0.65 + subSpeed / 12) * (0.5 + gasPct / 5));
  const plumeHeightKm = Math.min(48, Math.max(0.8, 4.8 * Math.pow(eruptionEnergyFactor, 0.62) * (0.7 + 0.6 * silicaNorm)));

  const veiRaw = Math.max(0, Math.min(7, 1.45 * Math.log2(Math.max(1, plumeHeightKm)) - 0.3));
  const veiIndex = Number(veiRaw.toFixed(1));
  const eruptionStyleCode = silicaPct < 53 && gasPct < 2.5 ? 1 : plumeHeightKm >= 16 ? 3 : 2;

  return {
    logViscosityPaS: Number(logViscosityPaS.toFixed(2)),
    magmaPressureMpa: Number(magmaPressureMpa.toFixed(1)),
    plumeHeightKm: Number(plumeHeightKm.toFixed(2)),
    veiIndex,
    eruptionStyleCode,
  };
}

export interface TsunamiShoalingOutput {
  deepWaveSpeedMs: number;
  deepWaveSpeedKmh: number;
  wavelengthKm: number;
  coastalAmplitudeM: number;
  runupHeightM: number;
  arrivalEtaMin: number;
}

/**
 * 6. Propagasi Gelombang Tsunami & Pendangkalan Batimetri (Hukum Green):
 * Kecepatan gelombang air dangkal c = sqrt(g * H), amplifikasi shoaling Hukum Green
 * A_pantai = A_0 * (H_0 / H_pantai)^(1/4), serta estimasi waktu tiba (ETA) sistem peringatan dini.
 */
export function computeTsunamiShoalingStep(
  params: Record<string, number>,
  _timeSec: number
): TsunamiShoalingOutput {
  const g = 9.81;
  const hDeep = Math.max(200, Math.min(8000, params.oceanDepthM ?? 4000)); // m
  const amp0 = Math.max(0.1, Math.min(5.0, params.initialWaveAmpM ?? 1.2)); // m
  const hCoast = Math.max(2, Math.min(80, params.coastalDepthM ?? 10)); // m
  const distKm = Math.max(10, Math.min(1000, params.shoreDistanceKm ?? 180)); // km

  const deepWaveSpeedMs = Math.sqrt(g * hDeep);
  const deepWaveSpeedKmh = deepWaveSpeedMs * 3.6;
  // Typical tectonic tsunami period ~15 minutes (900 s)
  const wavePeriodSec = 900;
  const wavelengthKm = (deepWaveSpeedMs * wavePeriodSec) / 1000;

  // Green's Law shoaling amplification
  const shoalingFactor = Math.pow(hDeep / Math.min(hDeep, hCoast), 0.25);
  const coastalAmplitudeM = amp0 * shoalingFactor;
  // Coastal run-up amplification (~1.8x coastal shoaling amplitude on sloping beaches)
  const runupHeightM = coastalAmplitudeM * 1.8;

  // Effective average propagation speed across deep ocean + continental shelf (~0.82 * deep speed)
  const avgSpeedMs = deepWaveSpeedMs * 0.82;
  const arrivalEtaMin = (distKm * 1000) / Math.max(1, avgSpeedMs) / 60;

  return {
    deepWaveSpeedMs: Number(deepWaveSpeedMs.toFixed(1)),
    deepWaveSpeedKmh: Number(deepWaveSpeedKmh.toFixed(1)),
    wavelengthKm: Number(wavelengthKm.toFixed(1)),
    coastalAmplitudeM: Number(coastalAmplitudeM.toFixed(2)),
    runupHeightM: Number(runupHeightM.toFixed(2)),
    arrivalEtaMin: Number(arrivalEtaMin.toFixed(1)),
  };
}

