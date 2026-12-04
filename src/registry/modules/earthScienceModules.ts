import type { ExperimentModule } from '../experimentRegistry';
import {
  computeSeismicStep,
  computeGreenhouseStep,
  computeDarcyHydrologyStep,
  computeRadioactiveDecayStep,
  computePlateVolcanoStep,
  computeTsunamiShoalingStep,
} from '../../workers/domains/earth/earthDomainSim';

export const EARTH_SCIENCE_MODULES: ExperimentModule[] = [
  {
    id: 'earth-seismic-waves',
    title: 'Gelombang Seismik P & S (Episentrum Gempa)',
    domain: 'kebumian',
    subCategory: 'Geofisika & Seismologi',
    chapterNumber: 9,
    chapterTitle: 'Ilmu Kebumian, Iklim & Radiometrik',
    competencyLevel: 'Menengah',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 20,
    objectives: {
      SMP: [
        'Membedakan kecepatan rambat gelombang primer (P) dan gelombang sekunder (S).',
        'Menghubungkan jarak episentrum gempa dengan selisih waktu kedatangan S-P.',
      ],
      SMA: [
        'Menentukan jarak hiposentrum gempa menggunakan rumus selisih waktu kedatangan S-P.',
        'Menganalisis pelemahan percepatan tanah puncak (PGA) terhadap jarak dan magnitudo.',
      ],
      Mahasiswa: [
        'Memodelkan propagasi gelombang elastik kerak bumi dan atenuasi seismik empiris.',
        'Mengevaluasi ketidakpastian penentuan episentrum dari regresi linier selisih waktu S-P.',
      ],
    },
    theorySummary:
      'Gelombang gempa bumi merambat melalui kerak bumi sebagai gelombang longitudinal primer (P) yang lebih cepat dan gelombang transversal sekunder (S) yang lebih lambat. Selisih waktu kedatangan (tₛ − tₚ) berbanding lurus dengan jarak hiposentrum d.',
    keyEquations: [
      'd = \\sqrt{D^2 + h^2}',
      '\\Delta t = t_s - t_p = d \\cdot \\left(\\frac{1}{v_s} - \\frac{1}{v_p}\\right)',
      'v_p > v_s \\quad (\\text{Kerak Benua: } v_p \\approx 6.5\\text{ km/s},\\; v_s \\approx 3.7\\text{ km/s})',
    ],
    apparatusList: [
      'Seismograf Digital 3-Komponen',
      'Model Lapisan Kerak Tektonik 3D',
      'Kronometer Presisi (0.01 s)',
    ],
    safetyNotes: [
      'Simulasi menggunakan data seismik sintetik; pahami prosedur evakuasi gempa (Drop, Cover, Hold On).',
      'Periksa kalibrasi skala magnitudo sebelum mencatat amplitudo puncak.',
    ],
    parameters: [
      {
        key: 'epicenterDistance',
        label: 'Jarak Episentrum (D)',
        unit: 'km',
        min: 10,
        max: 500,
        step: 10,
        defaultValue: 120,
        variableRole: 'bebas',
        instrumentType: 'ruler',
      },
      {
        key: 'focalDepth',
        label: 'Kedalaman Hiposentrum (h)',
        unit: 'km',
        min: 5,
        max: 150,
        step: 5,
        defaultValue: 15,
        variableRole: 'kontrol',
        instrumentType: 'ruler',
      },
      {
        key: 'magnitude',
        label: 'Magnitudo Gempa (Mw)',
        unit: 'Mw',
        min: 3.0,
        max: 8.5,
        step: 0.1,
        defaultValue: 6.2,
        variableRole: 'kontrol',
      },
      {
        key: 'pWaveVelocity',
        label: 'Kecepatan Gelombang P (vₚ)',
        unit: 'km/s',
        min: 5.0,
        max: 8.0,
        step: 0.1,
        defaultValue: 6.5,
        variableRole: 'kontrol',
      },
      {
        key: 'sWaveVelocity',
        label: 'Kecepatan Gelombang S (vₛ)',
        unit: 'km/s',
        min: 2.8,
        max: 4.5,
        step: 0.1,
        defaultValue: 3.7,
        variableRole: 'kontrol',
      },
    ],
    outputs: [
      { key: 'spLagSec', label: 'Selisih Waktu (tₛ − tₚ)', unit: 's', formulaLatex: '\\Delta t = d(1/v_s - 1/v_p)', precision: 2 },
      { key: 'pArrivalSec', label: 'Waktu Tiba Gelombang P', unit: 's', formulaLatex: 't_p = d / v_p', precision: 2 },
      { key: 'sArrivalSec', label: 'Waktu Tiba Gelombang S', unit: 's', formulaLatex: 't_s = d / v_s', precision: 2 },
      { key: 'peakGroundAccelG', label: 'Percepatan Tanah Puncak (PGA)', unit: 'g', formulaLatex: 'a_{max}', precision: 4 },
    ],
    defaultRegressionAxes: {
      xKey: 'epicenterDistance',
      yKey: 'spLagSec',
      expectedSlopeMeaning: 'Gradien (1/v_s - 1/v_p) dalam s/km untuk menentukan struktur kecepatan kerak',
    },
    preLabQuiz: [
      {
        id: 'q-seis-1',
        question: 'Gelombang seismik manakah yang pertama kali tercatat oleh stasiun seismograf?',
        options: [
          'Gelombang Primer (P) karena merupakan gelombang longitudinal berkecepatan tertinggi',
          'Gelombang Sekunder (S) karena memiliki amplitudo terbesar',
          'Gelombang Permukaan Love',
          'Keduanya tiba bersamaan pada semua jarak',
        ],
        correctIndex: 0,
        explanation: 'Gelombang P (kompresional) merambat paling cepat melalui medium padat maupun cair sehingga selalu tiba pertama kali.',
      },
      {
        id: 'q-seis-2',
        question: 'Jika selisih waktu tiba gelombang S−P di stasiun A dua kali lebih lama dibanding stasiun B pada struktur kerak yang seragam, apa kesimpulannya?',
        options: [
          'Jarak hiposentrum gempa ke stasiun A sekitar dua kali lebih jauh dibanding stasiun B',
          'Magnitudo gempa di stasiun A dua kali lebih besar daripada di stasiun B',
          'Kedalaman fokus gempa berubah menjadi setengahnya',
          'Gelombang P tidak merambat menuju stasiun A',
        ],
        correctIndex: 0,
        explanation: 'Karena Δt = d · (1/vₛ − 1/vₚ), selisih waktu tiba S−P berbanding lurus dengan jarak hiposentrum d dari stasiun pencatat.',
      },
    ],
    computeStep: (params, timeSec) => {
      const res = computeSeismicStep(params, timeSec);
      return {
        hypocenterDistanceKm: res.hypocenterDistanceKm,
        pArrivalSec: res.pArrivalSec,
        sArrivalSec: res.sArrivalSec,
        spLagSec: res.spLagSec,
        peakGroundAccelG: res.peakGroundAccelG,
        waveAmplitudeMm: res.waveAmplitudeMm,
      };
    },
  },
  {
    id: 'earth-greenhouse-radiation',
    title: 'Efek Rumah Kaca & Neraca Radiasi Bumi',
    domain: 'kebumian',
    subCategory: 'Klimatologi & Atmosfer',
    chapterNumber: 9,
    chapterTitle: 'Ilmu Kebumian, Iklim & Radiometrik',
    competencyLevel: 'Dasar',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 20,
    objectives: {
      SMP: [
        'Menjelaskan peran gas rumah kaca (CO₂) dan albedo permukaan dalam menjaga suhu bumi.',
      ],
      SMA: [
        'Menghitung suhu efektif planet menggunakan Hukum Stefan-Boltzmann dan model atmosfer satu lapis.',
        'Menganalisis sensitivitas suhu permukaan terhadap perubahan konsentrasi CO₂ (ppm).',
      ],
      Mahasiswa: [
        'Mengevaluasi radiative forcing logaritmik ΔF = 5.35 ln(C/C₀) dan umpan balik albedo es.',
      ],
    },
    theorySummary:
      'Keseimbangan termal Bumi ditentukan oleh radiasi surya yang diserap (1 - α)S₀/4 dan radiasi inframerah yang dipancarkan kembali. Atmosfer yang mengandung gas rumah kaca menyerap sebagian radiasi inframerah sehingga menaikkan suhu permukaan di atas suhu efektif benda hitam.',
    keyEquations: [
      'T_{\\text{eff}} = \\left[\\frac{S_0(1 - \\alpha)}{4\\sigma}\\right]^{1/4}',
      '\\Delta F = 5.35 \\cdot \\ln\\left(\\frac{\\text{CO}_2}{280}\\right)',
      'T_{\\text{surf}} = \\frac{T_{\\text{eff}}}{(1 - \\varepsilon / 2)^{1/4}}',
    ],
    apparatusList: [
      'Pyranometer Radiasi Surya',
      'Spektrometer Inframerah Atmosfer',
      'Model Bola Bumi & Lapisan Atmosfer 3D',
    ],
    safetyNotes: [
      'Perhatikan rentang fisik albedo (0.05 – 0.85) agar tidak melewati batas pemantulan alami permukaan planet.',
    ],
    parameters: [
      {
        key: 'co2Concentration',
        label: 'Konsentrasi CO₂ Atmosfer',
        unit: 'ppm',
        min: 180,
        max: 1000,
        step: 10,
        defaultValue: 420,
        variableRole: 'bebas',
      },
      {
        key: 'albedo',
        label: 'Albedo Permukaan (α)',
        unit: '',
        min: 0.1,
        max: 0.75,
        step: 0.02,
        defaultValue: 0.3,
        variableRole: 'kontrol',
      },
      {
        key: 'solarConstant',
        label: 'Konstanta Surya (S₀)',
        unit: 'W/m²',
        min: 1100,
        max: 1600,
        step: 10,
        defaultValue: 1361,
        variableRole: 'kontrol',
      },
    ],
    outputs: [
      { key: 'surfaceTempC', label: 'Suhu Permukaan Bumi', unit: '°C', formulaLatex: 'T_{surf} - 273.15', precision: 2 },
      { key: 'effectiveTempK', label: 'Suhu Efektif Tanpa Atmosfer', unit: 'K', formulaLatex: 'T_{eff}', precision: 2 },
      { key: 'greenhouseWarmingK', label: 'Pemanasan Efek Rumah Kaca', unit: 'K', formulaLatex: '\\Delta T_{GH}', precision: 2 },
      { key: 'radiativeForcingWm2', label: 'Radiative Forcing (ΔF)', unit: 'W/m²', formulaLatex: '5.35 \\ln(C/280)', precision: 2 },
    ],
    defaultRegressionAxes: {
      xKey: 'co2Concentration',
      yKey: 'surfaceTempC',
      expectedSlopeMeaning: 'Sensitivitas kenaikan suhu permukaan bumi (°C) terhadap peningkatan CO₂ (ppm)',
    },
    preLabQuiz: [
      {
        id: 'q-gh-1',
        question: 'Apa yang terjadi pada suhu permukaan Bumi jika nilai albedo es kutub meningkat drastis?',
        options: [
          'Suhu menurun karena lebih banyak energi surya dipantulkan kembali ke angkasa',
          'Suhu meningkat karena lebih banyak energi diserap',
          'Suhu tidak berubah karena albedo tidak memengaruhi neraca energi',
          'Konstanta Stefan-Boltzmann berubah nilainya',
        ],
        correctIndex: 0,
        explanation: 'Albedo (α) menyatakan fraksi radiasi matahari yang dipantulkan; semakin tinggi α, semakin kecil energi (1 - α)S₀/4 yang diserap.',
      },
      {
        id: 'q-gh-2',
        question: 'Mengapa gas rumah kaca seperti CO₂ dan uap air mampu menghangatkan permukaan Bumi?',
        options: [
          'Karena gas rumah kaca menghalangi seluruh cahaya tampak Matahari masuk ke Bumi',
          'Karena gas rumah kaca meloloskan radiasi surya gelombang pendek namun menyerap dan memancarkan kembali radiasi inframerah gelombang panjang dari permukaan Bumi',
          'Karena gas rumah kaca menghasilkan reaksi fusi termonuklir di troposfer',
          'Karena gas rumah kaca menurunkan konstanta surya Matahari',
        ],
        correctIndex: 1,
        explanation: 'Molekul CO₂ dan H₂O menyerap pita radiasi inframerah termal yang dipancarkan permukaan Bumi lalu memancarkannya kembali ke segala arah, termasuk kembali ke permukaan.',
      },
    ],
    computeStep: (params, timeSec) => {
      const res = computeGreenhouseStep(params, timeSec);
      return {
        absorbedSolarWm2: res.absorbedSolarWm2,
        effectiveTempK: res.effectiveTempK,
        surfaceTempK: res.surfaceTempK,
        surfaceTempC: res.surfaceTempC,
        greenhouseWarmingK: res.greenhouseWarmingK,
        radiativeForcingWm2: res.radiativeForcingWm2,
      };
    },
  },
  {
    id: 'earth-hydrology-darcy',
    title: 'Siklus Hidrologi & Aliran Air Tanah (Hukum Darcy)',
    domain: 'kebumian',
    subCategory: 'Hidrogeologi & Lingkungan',
    chapterNumber: 9,
    chapterTitle: 'Ilmu Kebumian, Iklim & Radiometrik',
    competencyLevel: 'Menengah',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 18,
    objectives: {
      SMP: ['Memahami pengaruh jenis tanah/pasir terhadap kecepatan resapan air hujan.'],
      SMA: ['Menentukan debit aliran air tanah (Q) berdasarkan Hukum Darcy Q = K · A · (Δh/L).'],
      Mahasiswa: ['Menganalisis konduktivitas hidrolik akuifer dan risiko erosi aliran bawah permukaan.'],
    },
    theorySummary:
      'Hukum Darcy menggambarkan aliran fluida laminer melalui media berpori seperti pasir, kerikil, atau akuifer batuan. Debit aliran Q berbanding lurus dengan konduktivitas hidrolik K, luas penampang A, dan gradien hidrolik Δh/L.',
    keyEquations: [
      'Q = K \\cdot A \\cdot \\frac{\\Delta h}{L}',
      'q = K \\cdot i',
      'i = \\frac{\\Delta h}{L}',
    ],
    apparatusList: ['Tabung Permeameter Darcy', 'Piezometer Tekanan Hidrolik', 'Gelas Ukur Debit'],
    safetyNotes: ['Pastikan selang piezometer bebas dari gelembung udara agar pembacaan beda tinggi Δh akurat.'],
    parameters: [
      {
        key: 'hydraulicHeadDiff',
        label: 'Beda Tinggi Hidrolik (Δh)',
        unit: 'm',
        min: 1,
        max: 30,
        step: 1,
        defaultValue: 8,
        variableRole: 'bebas',
        instrumentType: 'ruler',
      },
      {
        key: 'hydraulicConductivity',
        label: 'Konduktivitas Hidrolik (K)',
        unit: 'm/hari',
        min: 0.5,
        max: 50,
        step: 0.5,
        defaultValue: 12,
        variableRole: 'kontrol',
      },
      {
        key: 'aquiferLength',
        label: 'Panjang Akuifer (L)',
        unit: 'm',
        min: 20,
        max: 300,
        step: 10,
        defaultValue: 100,
        variableRole: 'kontrol',
        instrumentType: 'ruler',
      },
      {
        key: 'crossSectionArea',
        label: 'Luas Penampang (A)',
        unit: 'm²',
        min: 5,
        max: 100,
        step: 5,
        defaultValue: 25,
        variableRole: 'kontrol',
      },
    ],
    outputs: [
      { key: 'dischargeM3PerDay', label: 'Debit Aliran (Q)', unit: 'm³/hari', formulaLatex: 'Q = K A (\\Delta h/L)', precision: 2 },
      { key: 'darcyFluxMPerDay', label: 'Fluks Darcy (q)', unit: 'm/hari', formulaLatex: 'q = K \\cdot i', precision: 3 },
      { key: 'hydraulicGradient', label: 'Gradien Hidrolik (i)', unit: '', formulaLatex: 'i = \\Delta h / L', precision: 4 },
      { key: 'erosionRiskIndex', label: 'Indeks Risiko Erosi', unit: '%', formulaLatex: 'E_{idx}', precision: 1 },
    ],
    defaultRegressionAxes: {
      xKey: 'hydraulicHeadDiff',
      yKey: 'dischargeM3PerDay',
      expectedSlopeMeaning: 'Gradien K·A/L menunjukkan kapasitas permeabilitas akuifer terhadap beda tinggi',
    },
    preLabQuiz: [
      {
        id: 'q-darcy-1',
        question: 'Jika panjang lintasan akuifer L digandakan sementara Δh tetap, bagaimana perubahan debit Q?',
        options: [
          'Debit Q berkurang menjadi setengahnya',
          'Debit Q menjadi dua kali lipat',
          'Debit Q tetap sama',
          'Debit Q menjadi nol',
        ],
        correctIndex: 0,
        explanation: 'Karena Q = K·A·(Δh/L), debit berbanding terbalik dengan panjang lintasan akuifer L.',
      },
      {
        id: 'q-darcy-2',
        question: 'Manakah material akuifer di bawah ini yang umumnya memiliki konduktivitas hidrolik (K) paling tinggi sehingga menghasilkan debit aliran air tanah terbesar?',
        options: [
          'Kerikil dan pasir kasar dengan pori besar yang saling terhubung',
          'Lapisan lempung padat (clay) berbutir sangat halus',
          'Batuan granit masif tanpa rekahan',
          'Lapisan beton kedap air',
        ],
        correctIndex: 0,
        explanation: 'Kerikil dan pasir kasar memiliki ruang pori besar dan permeabilitas tinggi sehingga hambatan aliran fluida kecil dan nilai K jauh lebih besar dibanding lempung.',
      },
    ],
    computeStep: (params, timeSec) => {
      const res = computeDarcyHydrologyStep(params, timeSec);
      return {
        hydraulicGradient: res.hydraulicGradient,
        darcyFluxMPerDay: res.darcyFluxMPerDay,
        dischargeM3PerDay: res.dischargeM3PerDay,
        erosionRiskIndex: res.erosionRiskIndex,
      };
    },
  },
  {
    id: 'earth-radioactive-decay',
    title: 'Peluruhan Radioaktif & Penanggalan Karbon-14',
    domain: 'kebumian',
    subCategory: 'Geokronologi & Fisika Nuklir',
    chapterNumber: 9,
    chapterTitle: 'Ilmu Kebumian, Iklim & Radiometrik',
    competencyLevel: 'Lanjut',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 3,
    estimatedMinutes: 20,
    objectives: {
      SMP: ['Memahami konsep waktu paruh (T₁/₂) isotop radioaktif.'],
      SMA: ['Menghitung jumlah inti tersisa N(t) dan umur sampel fosil menggunakan Karbon-14.'],
      Mahasiswa: ['Menentukan konstanta peluruhan λ = ln(2)/T₁/₂ dan aktivitas radiasi A(t) = λN(t) dari pencacah Geiger-Müller.'],
    },
    theorySummary:
      'Peluruhan radioaktif mengikuti kinetika orde pertama eksponensial. Setiap satu waktu paruh T₁/₂, setengah dari jumlah inti induk radioaktif meluruh menjadi inti anak yang stabil, memungkinkan penentuan umur geologis batuan dan fosil.',
    keyEquations: [
      'N(t) = N_0 \\cdot \\left(\\frac{1}{2}\\right)^{t / T_{1/2}}',
      '\\lambda = \\frac{\\ln(2)}{T_{1/2}}',
      'A(t) = \\lambda \\cdot N(t)',
    ],
    apparatusList: ['Pencacah Geiger-Müller Digital', 'Sampel Isotop C-14 / U-238 (Virtual)', 'Perisai Timbal K3 Radiasi'],
    safetyNotes: ['Simulasi radiasi virtual: dalam laboratorium nyata selalu terapkan prinsip ALARA (Jarak, Waktu, Perisai).'],
    parameters: [
      {
        key: 'elapsedTime',
        label: 'Waktu Peluruhan (t)',
        unit: 'kyr',
        min: 0,
        max: 30,
        step: 0.5,
        defaultValue: 5.73,
        variableRole: 'bebas',
        instrumentType: 'stopwatch',
      },
      {
        key: 'halfLife',
        label: 'Waktu Paruh (T₁/₂)',
        unit: 'kyr',
        min: 1.0,
        max: 15.0,
        step: 0.1,
        defaultValue: 5.73,
        variableRole: 'kontrol',
      },
      {
        key: 'initialNuclei',
        label: 'Jumlah Inti Awal (N₀)',
        unit: 'inti',
        min: 1000,
        max: 50000,
        step: 1000,
        defaultValue: 10000,
        variableRole: 'kontrol',
      },
    ],
    outputs: [
      { key: 'remainingAtoms', label: 'Inti Tersisa N(t)', unit: 'inti', formulaLatex: 'N_0 (1/2)^{t/T_{1/2}}', precision: 1 },
      { key: 'remainingPercent', label: 'Persentase Tersisa', unit: '%', formulaLatex: 'N(t)/N_0 \\times 100\\%', precision: 2 },
      { key: 'activityBq', label: 'Aktivitas Pencacah (A)', unit: 'Bq', formulaLatex: 'A = \\lambda N(t)', precision: 2 },
      { key: 'decayConstant', label: 'Konstanta Peluruhan (λ)', unit: 'kyr⁻¹', formulaLatex: '\\ln(2)/T_{1/2}', precision: 4 },
    ],
    defaultRegressionAxes: {
      xKey: 'elapsedTime',
      yKey: 'remainingPercent',
      expectedSlopeMeaning: 'Kurva peluruhan eksponensial isotop untuk kalibrasi penanggalan radiometrik',
    },
    preLabQuiz: [
      {
        id: 'q-rad-1',
        question: 'Setelah melewati 3 kali waktu paruh (3 · T₁/₂), berapakah persentase inti radioaktif yang masih tersisa?',
        options: ['12.5%', '25%', '33.3%', '50%'],
        correctIndex: 0,
        explanation: 'Setelah 3 waktu paruh: (1/2)³ = 1/8 = 12.5% inti induk tersisa.',
      },
      {
        id: 'q-rad-2',
        question: 'Mengapa metode penanggalan Karbon-14 (T₁/₂ = 5,73 ribu tahun) efektif untuk artefak purba ribuan tahun, namun tidak dipakai untuk menentukan umur batuan berumur miliaran tahun?',
        options: [
          'Karena batuan purba tidak mengandung atom apa pun',
          'Karena waktu paruh Karbon-14 berubah menjadi nol pada suhu dingin',
          'Karena setelah sekitar 50–60 ribu tahun, jumlah Karbon-14 tersisa terlalu kecil untuk dideteksi secara akurat',
          'Karena Karbon-14 hanya meluruh di laboratorium',
        ],
        correctIndex: 2,
        explanation: 'Setelah ~10 waktu paruh (~57 ribu tahun), sisa Karbon-14 kurang dari 0,1% sehingga berada di bawah batas deteksi presisi; batuan miliaran tahun diukur dengan isotop berwaktu paruh panjang seperti U-238.',
      },
    ],
    computeStep: (params, timeSec) => {
      const res = computeRadioactiveDecayStep(params, timeSec);
      return {
        remainingAtoms: res.remainingAtoms,
        remainingPercent: res.remainingPercent,
        decayConstant: res.decayConstant,
        activityBq: res.activityBq,
        halfLivesElapsed: res.halfLivesElapsed,
      };
    },
  },

  {
    id: 'earth-plate-volcano',
    title: 'Tektonik Lempeng Subduksi & Erupsi Gunung Api (Ring of Fire)',
    domain: 'kebumian',
    subCategory: 'Vulkanologi & Tektonik Lempeng',
    chapterNumber: 9,
    chapterTitle: 'Ilmu Kebumian, Iklim & Radiometrik',
    competencyLevel: 'Menengah',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 25,
    objectives: {
      SMP: [
        'Menjelaskan bagaimana penunjaman lempeng samudra di bawah lempeng benua membentuk deretan gunung api di Cincin Api Nusantara.',
        'Membedakan letusan efusif (aliran lava encer) dan letusan eksplosif (kolom abu tinggi) berdasarkan kekentalan magma.',
      ],
      SMA: [
        'Menganalisis pengaruh kadar silika SiO₂ dan gas volatil H₂O/SO₂ terhadap viskositas magma, tekanan dapur magma, serta tinggi kolom erupsi.',
        'Menentukan Indeks Eksplosivitas Vulkanik (VEI) dan klasifikasi tipe erupsi dari skenario gunung api Nusantara.',
      ],
      Mahasiswa: [
        'Memodelkan polimerisasi silikat log₁₀(η) terhadap perangkap gas volatil dan hukum skala kolom Plinian H ∝ Q⁰·²⁵.',
      ],
    },
    theorySummary:
      'Di zona subduksi seperti Palung Jawa–Sumatra, lempeng samudra yang menunjam ke dalam mantel melepaskan air yang menurunkan titik leleh batuan sehingga terbentuk magma. Kadar silika (SiO₂) menentukan panjang rantai polimer silikat yang mengatur kekentalan (viskositas) magma secara eksponensial. Magma basaltik berkadar silika rendah (~48%) mengalir encer (efusif), sedangkan magma andesitik–riolitik berkadar silika tinggi (>60%) memerangkap gas volatil hingga tekanannya meledak menghasilkan kolom abu Plinian menjulang puluhan kilometer.',
    keyEquations: [
      '\\log_{10}\\eta \\propto [\\text{SiO}_2] - k \\cdot [\\text{Gas}]',
      'H_{\\text{plume}} \\propto Q_{\\text{erupsi}}^{1/4}',
      '\\text{VEI} = f(\\log_2 H_{\\text{plume}})',
    ],
    apparatusList: [
      'Penampang Diorama 3D Zona Subduksi Lempeng Samudra–Benua & Stratovolkano',
      'Sensor Tekanan Dapur Magma (MPa) & Viscometer Magma Silikat',
      'Radar Pengukur Tinggi Kolom Abu Erupsi (km) & Skala VEI PVMBG',
    ],
    safetyNotes: [
      'Kenali radius kawasan rawan bencana (KRB) gunung api serta bahaya awan panas guguran (piroklastik) saat status Awas.',
      'Simulasi bersifat edukatif berbasis model vulkanologi standar.',
    ],
    parameters: [
      { key: 'magmaSilicaPct', label: 'Kadar Silika Magma (SiO₂)', unit: '%', min: 45, max: 75, step: 1, defaultValue: 60, variableRole: 'bebas' },
      { key: 'volatileGasPct', label: 'Kadar Gas Volatil (H₂O/SO₂)', unit: '%', min: 0.5, max: 7.0, step: 0.5, defaultValue: 3.5, variableRole: 'bebas' },
      { key: 'subductionSpeedCmYr', label: 'Laju Subduksi Lempeng', unit: 'cm/thn', min: 1, max: 15, step: 0.5, defaultValue: 7.0, variableRole: 'kontrol' },
      { key: 'chamberDepthKm', label: 'Kedalaman Dapur Magma', unit: 'km', min: 2, max: 20, step: 1, defaultValue: 6, variableRole: 'kontrol', instrumentType: 'ruler' },
    ],
    outputs: [
      { key: 'plumeHeightKm', label: 'Tinggi Kolom Abu (H)', unit: 'km', formulaLatex: 'H_{\\text{plume}}', precision: 2 },
      { key: 'veiIndex', label: 'Indeks Eksplosivitas (VEI)', unit: 'VEI', formulaLatex: '\\text{VEI}', precision: 1 },
      { key: 'magmaPressureMpa', label: 'Tekanan Dapur Magma', unit: 'MPa', formulaLatex: 'P_{\\text{magma}}', precision: 1 },
      { key: 'logViscosityPaS', label: 'Log Viskositas (log₁₀ η)', unit: 'Pa·s', formulaLatex: '\\log_{10}\\eta', precision: 2 },
    ],
    defaultRegressionAxes: {
      xKey: 'magmaSilicaPct',
      yKey: 'plumeHeightKm',
      expectedSlopeMeaning: 'Peningkatan eksplosivitas dan tinggi kolom erupsi seiring naiknya kadar silika magma',
    },
    preLabQuiz: [
      {
        id: 'volc-q1',
        question: 'Mengapa magma dengan kadar silika SiO₂ tinggi (misalnya 68–72%) cenderung memicu letusan eksplosif hebat dibanding magma basaltik berkadar silika rendah (~48%)?',
        options: [
          'Karena silika membuat magma menjadi sangat encer seperti air',
          'Karena rantai polimer silika meningkatkan viskositas magma secara drastis sehingga gelembung gas volatil terperangkap dan membangun tekanan ekstrem',
          'Karena magma bersilika tinggi bersuhu lebih panas 3000 °C',
          'Karena lempeng benua tidak memiliki dapur magma',
        ],
        correctIndex: 1,
        explanation: 'Silika membentuk ikatan jaringan Si–O yang sangat kental sehingga gas terlarut sulit lepas perlahan dan akhirnya meledak secara eksplosif saat mencapai permukaan.',
      },
      {
        id: 'volc-q2',
        question: 'Apa mekanisme utama terbentuknya magma di zona subduksi Cincin Api Indonesia (seperti busur gunung api Jawa dan Sumatra)?',
        options: [
          'Pencairan kerak samudra akibat gesekan angin permukaan',
          'Pelepasan air dari lempeng samudra yang menunjam menurunkan titik leleh batuan mantel di atasnya (flux melting)',
          'Pendinginan air laut di palung dalam',
          'Tumbukan meteorit secara berkala',
        ],
        correctIndex: 1,
        explanation: 'Air dan mineral terhidrasi yang terbawa lempeng samudra masuk ke mantel atas menurunkan titik lebur peridotit sehingga memicu pelelehan parsial (flux melting) pembentuk magma.',
      },
    ],
    computeStep: (params, timeSec) => {
      const res = computePlateVolcanoStep(params, timeSec);
      return {
        logViscosityPaS: res.logViscosityPaS,
        magmaPressureMpa: res.magmaPressureMpa,
        plumeHeightKm: res.plumeHeightKm,
        veiIndex: res.veiIndex,
        eruptionStyleCode: res.eruptionStyleCode,
      };
    },
  },

  {
    id: 'earth-tsunami-shoaling',
    title: 'Propagasi Gelombang Tsunami & Pendangkalan Batimetri (Hukum Green)',
    domain: 'kebumian',
    subCategory: 'Oseanografi & Mitigasi Bencana',
    chapterNumber: 9,
    chapterTitle: 'Ilmu Kebumian, Iklim & Radiometrik',
    competencyLevel: 'Menengah',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 22,
    objectives: {
      SMP: [
        'Memahami mengapa gelombang tsunami tampak kecil di laut dalam namun menjulang tinggi saat mendekati pantai dangkal.',
        'Menghitung perkiraan waktu tempuh tsunami menuju garis pantai untuk kesiapsiagaan evakuasi dini.',
      ],
      SMA: [
        'Menghitung kecepatan gelombang air dangkal c = √(g · H) dan panjang gelombang λ = c · T di samudra dalam.',
        'Membuktikan Hukum Green Aₚ = A₀ · (H₀ / Hₚ)^(1/4) tentang amplifikasi amplitudo gelombang saat mengalami pendangkalan (shoaling).',
      ],
      Mahasiswa: [
        'Menganalisis kekekalan fluks energi gelombang panjang (c · A² = konstan), estimasi run-up pesisir, dan parameter sistem peringatan dini InaTEWS.',
      ],
    },
    theorySummary:
      'Tsunami tektonik memiliki panjang gelombang sangat besar (ratusan kilometer) dibanding kedalaman samudra sehingga berperilaku sebagai gelombang air dangkal dengan kecepatan c = √(g · H). Di laut dalam (H₀ = 4000 m), tsunami melaju secepat pesawat jet (~710 km/jam) dengan amplitudo kecil (~1 m). Saat memasuki paparan benua yang dangkal, kecepatannya melambat drastis dan energinya memampat secara vertikal mengikuti Hukum Green Aₚ = A₀ · (H₀ / Hₚ)^(1/4), menimbulkan gelombang tinggi dan run-up daratan.',
    keyEquations: [
      'c = \\sqrt{g \\cdot H}',
      'A_{\\text{pantai}} = A_0 \\cdot \\left(\\frac{H_0}{H_{\\text{pantai}}}\\right)^{1/4}',
      't_{\\text{ETA}} = \\frac{D}{c_{\\text{rata}}}',
    ],
    apparatusList: [
      'Kanal Batimetri Samudra 3D Berlereng dari Palung Dalam ke Garis Pantai',
      'Pelampung Detektor Tsunami DART & Stasiun Pemantau Pasang Surut',
      'Alat Ukur Amplitudo Gelombang & Timer Peringatan Dini (ETA)',
    ],
    safetyNotes: [
      'Prinsip mitigasi nyata: jika merasakan gempa kuat di pesisir lebih dari 20 detik, segera evakuasi ke tempat tinggi tanpa menunggu air laut surut.',
    ],
    parameters: [
      { key: 'oceanDepthM', label: 'Kedalaman Laut Dalam (H₀)', unit: 'm', min: 500, max: 6000, step: 250, defaultValue: 4000, variableRole: 'bebas', instrumentType: 'ruler' },
      { key: 'initialWaveAmpM', label: 'Amplitudo Awal Laut Dalam (A₀)', unit: 'm', min: 0.2, max: 4.0, step: 0.2, defaultValue: 1.2, variableRole: 'bebas' },
      { key: 'coastalDepthM', label: 'Kedalaman Perairan Pantai (Hₚ)', unit: 'm', min: 2, max: 50, step: 2, defaultValue: 10, variableRole: 'kontrol', instrumentType: 'ruler' },
      { key: 'shoreDistanceKm', label: 'Jarak Sumber ke Pantai (D)', unit: 'km', min: 20, max: 600, step: 20, defaultValue: 180, variableRole: 'kontrol', instrumentType: 'ruler' },
    ],
    outputs: [
      { key: 'deepWaveSpeedKmh', label: 'Kecepatan Laut Dalam (c)', unit: 'km/jam', formulaLatex: 'c = \\sqrt{g H_0}', precision: 1 },
      { key: 'coastalAmplitudeM', label: 'Amplitudo Pantai (Hukum Green)', unit: 'm', formulaLatex: 'A_0(H_0/H_p)^{1/4}', precision: 2 },
      { key: 'runupHeightM', label: 'Estimasi Run-Up Daratan', unit: 'm', formulaLatex: 'R_{\\text{runup}}', precision: 2 },
      { key: 'arrivalEtaMin', label: 'Waktu Tiba Peringatan (ETA)', unit: 'menit', formulaLatex: 't = D / c_{\\text{rata}}', precision: 1 },
    ],
    defaultRegressionAxes: {
      xKey: 'oceanDepthM',
      yKey: 'deepWaveSpeedKmh',
      expectedSlopeMeaning: 'Pertumbuhan akar kuadrat kecepatan propagasi tsunami c terhadap kedalaman samudra H₀',
    },
    preLabQuiz: [
      {
        id: 'tsun-q1',
        question: 'Sebuah tsunami merambat di samudra berkedalaman 4000 m (g ≈ 10 m/s²). Berapakah kecepatan rambat gelombang tersebut di laut dalam?',
        options: ['20 m/s (72 km/jam)', '200 m/s (720 km/jam)', '400 m/s (1440 km/jam)', '4000 m/s'],
        correctIndex: 1,
        explanation: 'Menggunakan rumus gelombang air dangkal c = √(g·H) = √(10 × 4000) = √40000 = 200 m/s atau 720 km/jam, secepat pesawat jet komersial.',
      },
      {
        id: 'tsun-q2',
        question: 'Menurut Hukum Green Aₚ = A₀·(H₀/Hₚ)^(1/4), apa yang terjadi ketika tsunami bergerak dari laut dalam (H₀ = 4000 m) menuju perairan dangkal dekat pantai (Hₚ = 10 m)?',
        options: [
          'Kecepatan bertambah cepat dan tinggi gelombang mengecil',
          'Kecepatan melambat drastis, panjang gelombang memendek, dan amplitudo gelombang melonjak lebih dari 4 kali lipat',
          'Amplitudo tetap persis sama seperti di laut dalam',
          'Gelombang berhenti total sebelum mencapai pantai',
        ],
        correctIndex: 1,
        explanation: 'Pendangkalan (shoaling) memperlambat kecepatan rambat c = √(gH) sehingga energi gelombang memampat vertikal dengan faktor (4000/10)^(1/4) = 400^(1/4) ≈ 4,47 kali lipat.',
      },
    ],
    computeStep: (params, timeSec) => {
      const res = computeTsunamiShoalingStep(params, timeSec);
      return {
        deepWaveSpeedMs: res.deepWaveSpeedMs,
        deepWaveSpeedKmh: res.deepWaveSpeedKmh,
        wavelengthKm: res.wavelengthKm,
        coastalAmplitudeM: res.coastalAmplitudeM,
        runupHeightM: res.runupHeightM,
        arrivalEtaMin: res.arrivalEtaMin,
      };
    },
  },
];
