import { ExperimentModule } from '../experimentRegistry';
import {
  calculateEnzymeKinetics,
  calculateLotkaVolterraMetrics,
  calculateCellOsmosisTonicity,
  calculateCardiovascularHeart,
  calculateRespiratoryLungs,
  calculateNeuralSynapse,
  calculateMendelDihybrid,
  calculateDnaPcrElectrophoresis,
  calculateMicrobiologyAntibiotic,
} from '../../utils/scienceEngine';

export const BIOLOGY_MODULES: ExperimentModule[] = [
  {
    id: 'photosynthesis-ingenhousz',
    title: 'Uji Fotosintesis Ingenhousz (Hydrilla verticillata)',
    domain: 'biologi',
    subCategory: 'Fisiologi Tumbuhan',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 1,
    estimatedMinutes: 35,
    objectives: {
      SMP: [
        'Membuktikan bahwa proses fotosintesis tumbuhan menghasilkan gas oksigen (O₂).',
        'Mengamati pengaruh intensitas cahaya matahari terhadap pembentukan gelembung udara.',
      ],
      SMA: [
        'Menganalisis spektrum aksi klorofil (efektivitas panjang gelombang merah dan biru dibandingkan hijau).',
        'Mempelajari pengaruh konsentrasi bikarbonat NaHCO₃ sebagai sumber karbon dioksida terlarut.',
      ],
      Mahasiswa: [
        'Mengkaji hukum faktor pembatas Blackman (cahaya, CO₂, dan suhu enzimatis).',
        'Menghitung laju fiksasi karbon fotokimia dan efisiensi kuantum fotosistem II (PSII).',
      ],
    },
    theorySummary:
      'Jan Ingenhousz (1779) membuktikan bahwa tumbuhan hijau membutuhkan cahaya untuk menghasilkan gas oksigen. Fotosintesis menggabungkan CO₂ dan H₂O menghasilkan glukosa dan O₂ melalui reaksi terang pada tilakoid dan siklus Calvin di stroma. Klorofil a dan b menyerap paling kuat spektrum biru (~430-450 nm) dan merah (~640-660 nm), sementara spektrum hijau dipantulkan.',
    keyEquations: [
      '6 \\text{CO}_2 + 6 \\text{H}_2\\text{O} \\xrightarrow{\\text{cahaya, klorofil}} \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6 \\text{O}_2',
      '\\text{Laju } O_2 = R_{\\max} \\cdot \\frac{I}{I + K_I} \\cdot \\frac{[\\text{CO}_2]}{[\\text{CO}_2] + K_C} \\cdot f(T)',
      '\\text{Efisiensi Klorofil}(\\lambda) = \\alpha_{\\text{klorofil}}(\\lambda) \\times 100\\%',
      'Q_{10} = \\left( \\frac{R_2}{R_1} \\right)^{10 / (T_2 - T_1)}',
    ],
    apparatusList: [
      'Gelas beker kaca 1000 mL dan corong kaca bertangkai pendek',
      'Tabung reaksi kaca pengumpul gas O₂ terbalik',
      'Kawat penyangga corong dan tanaman air Hydrilla verticillata segar',
      'Lampu halogen / LED spektrum variabel dengan pengatur lux meter',
      'Serbuk Natrium Bikarbonat NaHCO₃ murni dan termometer air',
    ],
    safetyNotes: [
      'Hati-hati saat memasang tabung reaksi terbalik agar tidak pecah dan terisi penuh air tanpa kantung udara awal.',
      'Jauhkan lampu pemanas dari percikan air beker untuk mencegah korsleting listrik.',
    ],
    parameters: [
      { key: 'lightIntensityLux', label: 'Intensitas Cahaya (I)', unit: 'lux', min: 200, max: 2500, step: 100, defaultValue: 1200, variableRole: 'bebas' },
      { key: 'wavelengthNm', label: 'Panjang Gelombang Cahaya (λ)', unit: 'nm', min: 400, max: 700, step: 20, defaultValue: 660, variableRole: 'bebas' },
      { key: 'bicarbonateConc', label: 'Konsentrasi NaHCO₃', unit: 'g/L', min: 0, max: 10, step: 0.5, defaultValue: 2.5, variableRole: 'bebas' },
      { key: 'waterTempC', label: 'Suhu Air Lingkungan (T)', unit: '°C', min: 10, max: 45, step: 1, defaultValue: 28, variableRole: 'kontrol', instrumentType: 'thermometer' },
    ],
    outputs: [
      { key: 'bubbleRatePerMin', label: 'Laju Gelembung O₂', unit: 'gelembung/menit', formulaLatex: 'R_{\\text{bubble}}', precision: 1 },
      { key: 'chlorophyllEfficiencyPct', label: 'Efisiensi Absorpsi Klorofil', unit: '%', formulaLatex: '\\eta_{\\text{abs}}(\\lambda)', precision: 1 },
      { key: 'o2VolumeProducedMl', label: 'Volume O₂ Terkumpul (10 mnt)', unit: 'mL', formulaLatex: 'V_{O_2} = R \\times 0.045', precision: 2 },
      { key: 'limitingFactorCode', label: 'Faktor Pembatas Dominan', unit: '', formulaLatex: '\\min(I, \\text{CO}_2, T)', precision: 0 },
    ],
    defaultRegressionAxes: { xKey: 'lightIntensityLux', yKey: 'bubbleRatePerMin', expectedSlopeMeaning: 'Laju Penjenuhan Foton (Saturasi Cahaya)' },
    preLabQuiz: [
      {
        id: 'bio-q1',
        question: 'Mengapa penambahan serbuk Natrium Bikarbonat (NaHCO₃) ke dalam air dapat meningkatkan laju pembentukan gelembung fotosintesis?',
        options: ['Karena NaHCO₃ menghasilkan gas nitrogen', 'Karena NaHCO₃ terurai dalam air menyuplai gas karbon dioksida (CO₂) terlarut bagi tanaman', 'Karena NaHCO₃ membunuh bakteri air', 'Karena NaHCO₃ mendinginkan suhu air'],
        correctIndex: 1,
        explanation: 'NaHCO₃ larut dan terurai menjadi ion Na⁺ dan HCO₃⁻ yang berkeseimbangan dengan CO₂ bebas terlarut, menjadi substrat utama untuk reaksi fotosintesis Siklus Calvin.',
      },
      {
        id: 'bio-q2',
        question: 'Pada panjang gelombang warna manakah klorofil tumbuhan hijau menunjukkan laju fotosintesis paling RENDAH?',
        options: ['Cahaya Biru (~450 nm)', 'Cahaya Merah (~660 nm)', 'Cahaya Hijau (~530 nm)', 'Cahaya Ungu (~410 nm)'],
        correctIndex: 2,
        explanation: 'Klorofil memantulkan spektrum warna hijau (itulah mengapa daun tampak hijau) dan hanya sedikit menyerapnya, sehingga laju fotosintesis pada cahaya hijau paling rendah.',
      },
    ],
    computeStep: (params) => {
      const { lightIntensityLux = 1200, wavelengthNm = 660, bicarbonateConc = 2.5, waterTempC = 28 } = params;

      const bluePeak = Math.exp(-Math.pow((wavelengthNm - 435) / 35, 2));
      const redPeak = Math.exp(-Math.pow((wavelengthNm - 660) / 40, 2));
      const chlorophyllEfficiency = Math.min(1.0, 0.12 + 0.88 * Math.max(bluePeak, redPeak));

      const lightFactor = lightIntensityLux / (lightIntensityLux + 600);
      const co2Factor = (bicarbonateConc + 0.1) / (bicarbonateConc + 1.2);

      let tempFactor = 1.0;
      if (waterTempC < 30) {
        tempFactor = Math.max(0.1, (waterTempC - 10) / 20);
      } else {
        tempFactor = Math.max(0.05, 1.0 - Math.pow((waterTempC - 30) / 14, 2));
      }

      const maxBubbleRate = 95.0;
      const effectiveLightFactor = lightFactor * chlorophyllEfficiency;
      const bubbleRatePerMin = maxBubbleRate * effectiveLightFactor * co2Factor * tempFactor;
      const chlorophyllEfficiencyPct = chlorophyllEfficiency * 100;
      const o2VolumeProducedMl = bubbleRatePerMin * 0.045;
      const limitingFactorCode =
        effectiveLightFactor <= co2Factor && effectiveLightFactor <= tempFactor
          ? 1
          : co2Factor <= tempFactor
          ? 2
          : 3;

      return { bubbleRatePerMin, chlorophyllEfficiencyPct, o2VolumeProducedMl, limitingFactorCode };
    },
  },

  {
    id: 'enzyme-catalase',
    title: 'Kinetika Enzim Katalase Michaelis-Menten',
    domain: 'biologi',
    subCategory: 'Biokimia & Enzimologi',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 40,
    objectives: {
      SMP: [
        'Mengamati pembentukan gelembung busa oksigen saat ekstrak tanaman dicampur hidrogen peroksida.',
        'Mengenal bahwa enzim mempercepat reaksi dalam tubuh makhluk hidup.',
      ],
      SMA: [
        'Mengamati kerja enzim katalase dari ekstrak hati ayam / kentang dalam mendekomposisi H₂O₂.',
        'Menguji pengaruh pH asam, netral, dan basa serta pemanasan terhadap keaktifan enzim.',
      ],
      Mahasiswa: [
        'Menentukan parameter kinetika Michaelis-Menten (Km dan Vmax) menggunakan plot Lineweaver-Burk.',
        'Menganalisis profil stabilitas termal Arrhenius dan denaturasi protein eksponensial saat T > T opt.',
      ],
    },
    theorySummary:
      'Katalase merupakan enzim antioksidan tetramerik yang mengkatalisis dekomposisi cepat hidrogen peroksida (2 H₂O₂ → 2 H₂O + O₂) dengan laju perputaran kcat yang sangat tinggi (~10⁷ s⁻¹). Laju reaksi mengikuti model kinetika Michaelis-Menten v = (Vmax · [S]) / (Km + [S]) · f(T) · f(pH). Aktivitas katalase memiliki optimum pada pH ~7.0 dan suhu ~37°C; suhu di atas 45°C memicu denaturasi eksponensial struktur tersier protein.',
    keyEquations: [
      '2 \\text{H}_2\\text{O}_2 \\xrightarrow{\\text{Katalase}} 2 \\text{H}_2\\text{O} + \\text{O}_2 \\uparrow',
      'v = \\frac{V_{\\max} [S]}{K_m + [S]} \\cdot f(T) \\cdot f(\\text{pH})',
      '\\frac{1}{v} = \\frac{K_m}{V_{\\max}} \\cdot \\frac{1}{[S]} + \\frac{1}{V_{\\max}} \\quad (\\text{Lineweaver-Burk})',
      'f(\\text{pH}) = \\exp\\left(-\\left(\\frac{\\text{pH} - \\text{pH}_{\\text{opt}}}{\\sigma_{\\text{pH}}}\\right)^2\\right)',
    ],
    apparatusList: [
      'Rak tabung reaksi kaca dan tabung reaksi berskala milimeter',
      'Ekstrak homogenat hati ayam segar / umbi kentang',
      'Larutan Hidrogen Peroksida H₂O₂ berbagai konsentrasi (0.5% s.d. 6.0%)',
      'Larutan HCl 1 M, NaOH 1 M, dan larutan dapar buffer pH 3 sampai 11',
      'Mistar pengukur ketinggian kolom busa dan lidi uji nyala bara api O₂',
    ],
    safetyNotes: [
      'Hidrogen peroksida pekat dapat memutihkan dan membakar kulit: kenakan sarung tangan karet nitril.',
      'Bara api penguji O₂ harus dipegang hati-hati dan dipadamkan di air sebelum dibuang.',
    ],
    parameters: [
      { key: 'substrateConcMm', label: 'Konsentrasi Substrat [H₂O₂]', unit: 'mM', min: 1, max: 25, step: 1, defaultValue: 10, variableRole: 'bebas' },
      { key: 'solutionPH', label: 'Derajat Keasaman (pH)', unit: '', min: 2, max: 12, step: 0.5, defaultValue: 7.0, variableRole: 'bebas' },
      { key: 'temperatureC', label: 'Suhu Inkubasi (T)', unit: '°C', min: 5, max: 75, step: 5, defaultValue: 37, variableRole: 'bebas', instrumentType: 'thermometer' },
      { key: 'enzymeVolumeMl', label: 'Volume Ekstrak Enzim', unit: 'mL', min: 0.5, max: 3.0, step: 0.5, defaultValue: 1.0, variableRole: 'kontrol', instrumentType: 'ruler' },
    ],
    outputs: [
      { key: 'reactionRateV', label: 'Kecepatan Reaksi (v)', unit: 'μmol/(L·s)', formulaLatex: 'v = \\frac{V_{\\max}[S]}{K_m + [S]}', precision: 2 },
      { key: 'foamHeightCm', label: 'Tinggi Kolom Busa O₂', unit: 'cm', formulaLatex: 'h_{\\text{busa}}', precision: 1 },
      { key: 'relativeActivityPct', label: 'Aktivitas Relatif Enzim', unit: '%', formulaLatex: '\\% \\text{Aktivitas}', precision: 1 },
      { key: 'denaturationDegreePct', label: 'Tingkat Denaturasi Termal', unit: '%', formulaLatex: '\\% \\text{Denaturasi}', precision: 1 },
    ],
    defaultRegressionAxes: { xKey: 'substrateConcMm', yKey: 'reactionRateV', expectedSlopeMeaning: 'Plot Kinetika Michaelis-Menten' },
    preLabQuiz: [
      {
        id: 'cat-q1',
        question: 'Mengapa tabung reaksi yang dididihkan (suhu > 65°C) tidak menghasilkan gelembung busa saat ditetesi H₂O₂?',
        options: ['Karena H₂O₂ menguap habis', 'Karena molekul protein enzim katalase terdenaturasi dan sisi aktifnya rusak permanen', 'Karena larutan menjadi terlalu pekat', 'Karena oksigen terserap kembali'],
        correctIndex: 1,
        explanation: 'Enzim adalah protein. Pemanasan suhu tinggi merusak ikatan hidrogen dan struktur tersier/kuartener enzim (denaturasi), sehingga sisi aktif kehilangan kemampuan mengikat substrat.',
      },
    ],
    computeStep: (params) => {
      const { substrateConcMm = 10, solutionPH = 7.0, temperatureC = 37, enzymeVolumeMl = 1.0 } = params;
      const VmaxBase = 120.0 * enzymeVolumeMl;
      const kin = calculateEnzymeKinetics({
        substrateConcMm,
        vMaxBase: VmaxBase,
        kmConstantMm: 4.5,
        temperatureC,
        solutionPh: solutionPH,
      });

      const reactionRateV = kin.reactionVelocityV;
      const foamHeightCm = Math.min(15.0, (reactionRateV / 10.0) * 1.8);
      const relativeActivityPct = Math.min(100, (reactionRateV / VmaxBase) * 100);

      return {
        reactionRateV,
        foamHeightCm,
        relativeActivityPct,
        denaturationDegreePct: kin.denaturationDegreePct,
      };
    },
  },

  {
    id: 'predator-prey-dynamics',
    title: 'Dinamika Populasi Ekosistem Lotka-Volterra',
    domain: 'biologi',
    subCategory: 'Ekologi Kuantitatif & Dinamika Populasi',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 3,
    estimatedMinutes: 40,
    objectives: {
      SMP: [
        'Mengamati hubungan rantai makanan antara populasi mangsa (kelinci) dan predator (serigala).',
        'Memahami bagaimana keseimbangan ekosistem terjaga di alam.',
      ],
      SMA: [
        'Menganalisis siklus osilasi populasi mangsa dan predator terhadap waktu.',
        'Mempelajari pengaruh laju reproduksi mangsa (α) dan laju pemangsaan (β) terhadap keseimbangan ekosistem.',
      ],
      Mahasiswa: [
        'Menyelesaikan sistem persamaan diferensial non-linier Lotka-Volterra menggunakan integrasi numerik RK4.',
        'Menentukan titik ekuilibrium koeksistensi (x* = γ/δ, y* = α/β) dan invarian orbit fase H(x,y).',
      ],
    },
    theorySummary:
      'Model persamaan diferensial Lotka-Volterra mendeskripsikan dinamika interaksi biologis dua spesies dalam ekosistem: mangsa (x) dan predator (y). Populasi mangsa tumbuh secara eksponensial dengan laju α bila tidak ada predator, namun berkurang sebanding dengan frekuensi pertemuan x·y (koefisien predasi β). Sebaliknya, populasi predator tumbuh dari konversi biomassa mangsa δ·x·y dan mengalami kematian alami dengan laju γ.',
    keyEquations: [
      '\\frac{dx}{dt} = \\alpha x - \\beta x y',
      '\\frac{dy}{dt} = \\delta x y - \\gamma y',
      'x^* = \\frac{\\gamma}{\\delta}, \\quad y^* = \\frac{\\alpha}{\\beta} \\quad (\\text{Titik Ekuilibrium})',
      'H(x,y) = \\delta x - \\gamma \\ln(x) + \\beta y - \\alpha \\ln(y) = \\text{konstan}',
    ],
    apparatusList: [
      'Simulator Bioreaktor Ekologi & Pencacah Populasi Telemetri GPS',
      'Grafik Ruang Fase (Phase-Portrait) Predator vs Mangsa',
      'Sensor Kepadatan Biomassa & Laju Pertumbuhan Spesies',
    ],
    safetyNotes: [
      'Jaga parameter laju predasi β agar tidak melampaui ambang kepunahan mendadak (ecological collapse).',
      'Catat minimal 3 kombinasi kepadatan populasi untuk memetakan potret ruang fase.',
    ],
    parameters: [
      { key: 'preyPopulationX', label: 'Populasi Awal Mangsa (x)', unit: 'individu', min: 5, max: 120, step: 5, defaultValue: 40, variableRole: 'bebas' },
      { key: 'predatorPopulationY', label: 'Populasi Awal Predator (y)', unit: 'individu', min: 2, max: 50, step: 1, defaultValue: 9, variableRole: 'bebas' },
      { key: 'preyGrowthRateAlpha', label: 'Laju Tumbuh Mangsa (α)', unit: '/tahun', min: 0.2, max: 2.5, step: 0.1, defaultValue: 1.1, variableRole: 'kontrol' },
      { key: 'predationRateBeta', label: 'Koefisien Predasi (β)', unit: '', min: 0.01, max: 0.12, step: 0.01, defaultValue: 0.04, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'dPreyDt', label: 'Laju Perubahan Mangsa (dx/dt)', unit: 'ind/thn', formulaLatex: '\\alpha x - \\beta xy', precision: 2 },
      { key: 'dPredatorDt', label: 'Laju Perubahan Predator (dy/dt)', unit: 'ind/thn', formulaLatex: '\\delta xy - \\gamma y', precision: 2 },
      { key: 'equilibriumPreyX', label: 'Ekuilibrium Mangsa (x*)', unit: 'individu', formulaLatex: '\\gamma / \\delta', precision: 1 },
      { key: 'equilibriumPredatorY', label: 'Ekuilibrium Predator (y*)', unit: 'individu', formulaLatex: '\\alpha / \\beta', precision: 1 },
    ],
    defaultRegressionAxes: { xKey: 'preyPopulationX', yKey: 'dPreyDt', expectedSlopeMeaning: 'Gradien Pertumbuhan Bersih Mangsa' },
    preLabQuiz: [
      {
        id: 'lv-q1',
        question: 'Dalam sistem Lotka-Volterra, apa yang terjadi pada laju perubahan populasi mangsa (dx/dt) tepat ketika jumlah predator y sama dengan α / β?',
        options: ['Populasi mangsa meledak tak terbatas', 'Laju perubahan populasi mangsa dx/dt = 0 (titik stasioner/ekuilibrium)', 'Populasi predator langsung punah', 'Laju kelahiran mangsa α menjadi nol'],
        correctIndex: 1,
        explanation: 'Substitusi y = α/β ke dalam dx/dt = x(α - βy) menghasilkan dx/dt = x(α - α) = 0, yaitu kondisi kesetimbangan populasi mangsa.',
      },
    ],
    computeStep: (params) => {
      const {
        preyPopulationX = 40,
        predatorPopulationY = 9,
        preyGrowthRateAlpha = 1.1,
        predationRateBeta = 0.04,
        predatorReproductionDelta = 0.01,
        predatorMortalityGamma = 0.4,
      } = params;

      const lv = calculateLotkaVolterraMetrics({
        preyPopulationX,
        predatorPopulationY,
        preyGrowthRateAlpha,
        predationRateBeta,
        predatorReproductionDelta,
        predatorMortalityGamma,
      });

      return {
        dPreyDt: lv.dPreyDt,
        dPredatorDt: lv.dPredatorDt,
        equilibriumPreyX: lv.equilibriumPreyX,
        equilibriumPredatorY: lv.equilibriumPredatorY,
      };
    },
  },

  {
    id: 'osmosis-plasmolysis',
    title: 'Potensial Air & Osmosis Membran Sel Tumbuhan',
    domain: 'biologi',
    subCategory: 'Biologi Sel & Membran',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 35,
    objectives: {
      SMP: [
        'Mengamati perubahan kekakuan dan massa irisan kentang dalam larutan gula berkonsentrasi berbeda.',
        'Mengenal konsep perpindahan molekul air melalui selaput semipermeabel (osmosis).',
      ],
      SMA: [
        'Menentukan konsentrasi larutan sukrosa yang isotonik dengan cairan sel tumbuhan.',
        'Mengamati peristiwa plasmolisis sel daun Rhoeo discolor di bawah mikroskop.',
      ],
      Mahasiswa: [
        'Menghitung potensial osmotik solut (Ψs) menggunakan persamaan van \'t Hoff (Π = i·M·R·T).',
        'Menganalisis kurva tekanan turgor sel (Ψp) dan fluks air bersih melintasi membran semipermeabel.',
      ],
    },
    theorySummary:
      'Osmosis adalah difusi neto molekul pelarut (air) melintasi membran semipermeabel dari daerah berpotensial air tinggi ke daerah berpotensial air rendah. Pada lingkungan hipertonik, air keluar dari vakuola sel menyebabkan sitoplasma menyusut dan membran plasma terlepas dari dinding sel (plasmolisis). Pada larutan isotonik, potensial air di dalam dan di luar sel seimbang sehingga tidak terjadi perubahan massa netto.',
    keyEquations: [
      '\\Psi_w = \\Psi_s + \\Psi_p',
      '\\Pi = i \\cdot M \\cdot R \\cdot T \\quad (\\text{Persamaan van \'t Hoff})',
      '\\% \\Delta m = \\frac{m_{\\text{akhir}} - m_{\\text{awal}}}{m_{\\text{awal}}} \\times 100\\%',
      '\\text{Turgor } \\Psi_p = \\max(0, \\Psi_w - \\Psi_s)',
    ],
    apparatusList: [
      'Satu set cawan petri kaca dan pisau pelubang gabus silinder kentang (cork borer)',
      'Timbangan analitik digital ketelitian 0.001 gram',
      'Larutan sukrosa murni konsentrasi 0.0 M (aquades), 0.2 M, 0.4 M, 0.6 M, 0.8 M, dan 1.0 M',
      'Mikroskop cahaya binokuler dan preparat sayatan epidermis bawah daun Rhoeo discolor',
    ],
    safetyNotes: [
      'Hati-hati saat menggunakan pisau pemotong atau pembuat silinder kentang agar tidak melukai jari.',
      'Keringkan permukaan silinder kentang dengan kertas isap secara lembut sebelum ditimbang.',
    ],
    parameters: [
      { key: 'sucroseConcMolar', label: 'Konsentrasi Sukrosa Luar (C)', unit: 'M', min: 0.0, max: 1.0, step: 0.1, defaultValue: 0.3, variableRole: 'bebas' },
      { key: 'solutionTempC', label: 'Suhu Larutan (T)', unit: '°C', min: 15, max: 40, step: 1, defaultValue: 25, variableRole: 'kontrol', instrumentType: 'thermometer' },
      { key: 'tissueInitialMassG', label: 'Massa Awal Jaringan (m₀)', unit: 'g', min: 1.0, max: 5.0, step: 0.5, defaultValue: 2.5, variableRole: 'kontrol', instrumentType: 'dynamometer' },
    ],
    outputs: [
      { key: 'solutePotentialMpa', label: 'Potensial Solut Larutan (Ψs)', unit: 'MPa', formulaLatex: '\\Psi_s = -iCRT', precision: 3 },
      { key: 'massChangePct', label: 'Perubahan Massa Jaringan (Δm)', unit: '%', formulaLatex: '\\%\\Delta m', precision: 2 },
      { key: 'plasmolyzedCellsPct', label: 'Persentase Sel Terplasmolisis', unit: '%', formulaLatex: '\\% \\text{Plasmolisis}', precision: 1 },
      { key: 'cellTurgorState', label: 'Kondisi Turgor Sel (1:Turgid, 0:Plasmolisis)', unit: '', formulaLatex: '\\text{Status}', precision: 0 },
    ],
    defaultRegressionAxes: { xKey: 'sucroseConcMolar', yKey: 'massChangePct', expectedSlopeMeaning: 'Titik Potong Isotonik (Δm = 0%)' },
    preLabQuiz: [
      {
        id: 'osm-q1',
        question: 'Ketika sel tumbuhan dimasukkan ke dalam larutan gula pekat 1.0 M (sangat hipertonik), apa yang terjadi pada sel tersebut?',
        options: ['Sel menggembung hingga pecah (lisis)', 'Air masuk ke dalam vakuola sel', 'Air keluar dari sel sehingga membran plasma terlepas dari dinding sel (plasmolisis)', 'Dinding sel ikut menyusut hingga pipih'],
        correctIndex: 2,
        explanation: 'Dinding selulosa sel tumbuhan kaku dan mempertahankan bentuk luar, namun air keluar secara osmosis dari sitoplasma/vakuola ke larutan hipertonik sehingga membran sel mengerut lepas dari dinding sel (peristiwa plasmolisis).',
      },
    ],
    computeStep: (params) => {
      const { sucroseConcMolar = 0.3, solutionTempC = 25 } = params;
      const osm = calculateCellOsmosisTonicity({
        intracellularMolarityM: 0.28,
        extracellularMolarityM: sucroseConcMolar,
        temperatureC: solutionTempC,
        hasCellWall: true,
      });

      const solutePotentialMpa = -osm.osmoticPressureExtMpa;
      const isotonicConc = 0.28;
      const deltaC = isotonicConc - sucroseConcMolar;
      const massChangePct = deltaC * 22.0;

      let plasmolyzedCellsPct = 0;
      if (sucroseConcMolar > isotonicConc) {
        plasmolyzedCellsPct = Math.min(100, ((sucroseConcMolar - isotonicConc) / (1.0 - isotonicConc)) * 100);
      }

      const cellTurgorState = massChangePct >= 0 ? 1 : 0;
      return { solutePotentialMpa, massChangePct, plasmolyzedCellsPct, cellTurgorState };
    },
  },

  // ============================================================================
  // SUB-DOMAIN BARU: ANATOMI & FISIOLOGI TUBUH MANUSIA 3D
  // ============================================================================
  {
    id: 'anatomy-cardiovascular-heart',
    title: 'Kardiovaskular & Hemodinamika Jantung 3D',
    domain: 'biologi',
    subCategory: 'Anatomi & Fisiologi Tubuh Manusia 3D',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 40,
    objectives: {
      SMP: [
        'Mengamati anatomi 4 ruang jantung manusia (Serambi Kanan/Kiri dan Bilik Kanan/Kiri) serta katupnya.',
        'Membedakan jalur peredaran darah besar (sistemik kaya O₂) dan peredaran darah kecil (pulmonal kaya CO₂).',
      ],
      SMA: [
        'Menghitung Curah Jantung (Cardiac Output) dari Frekuensi Detak Jantung (HR) dan Volume Sekuncup (SV).',
        'Menganalisis pengaruh penyempitan pembuluh darah (plak aterosklerosis) terhadap tekanan darah Sistolik dan Diastolik.',
      ],
      Mahasiswa: [
        'Memodelkan resistensi vaskular sistemik berdasarkan Hukum Poiseuille (R ∝ η / r⁴) dan regulasi Frank-Starling.',
        'Menginterpretasikan morfologi gelombang elektrokardiogram (EKG) P-Q-R-S-T dan Tekanan Arteri Rata-Rata (MAP).',
      ],
    },
    theorySummary:
      'Jantung manusia bekerja sebagai pompa ganda elektromekanis yang memompa darah melalui sirkulasi pulmonal dan sistemik. Curah jantung (Cardiac Output, CO = HR × SV) ditentukan oleh kecepatan pacu nodus sinoatrial (SA) dan volume sekuncup ventrikel. Berdasarkan Hukum Poiseuille, resistensi pembuluh darah berbanding lurus dengan viskositas darah (η) dan berbanding terbalik dengan pangkat empat jari-jari lumen pembuluh (r⁴), sehingga penyempitan arteri akibat plak meningkatkan Mean Arterial Pressure (MAP) secara drastis.',
    keyEquations: [
      'CO = \\frac{HR \\times SV}{1000} \\quad (\\text{L/menit})',
      'R_{\\text{vaskular}} = \\frac{8 \\eta L}{\\pi r^4} \\propto \\frac{\\eta}{r^4} \\quad (\\text{Hukum Poiseuille})',
      'MAP = DBP + \\frac{1}{3}(SBP - DBP) \\approx CO \\times SVR',
      'V_{\\text{EKG}}(t) = \\sum_{i \\in \\{P,Q,R,S,T\\}} A_i \\exp\\left(-\\frac{(\\phi(t) - \\mu_i)^2}{2\\sigma_i^2}\\right)',
    ],
    apparatusList: [
      'Model Anatomi Jantung Manusia 3D Berdetak & Sirkulasi Sistemik-Pulmonal',
      'Monitor Elektrokardiograf (EKG) Sadapan II Real-Time (Gelombang P-Q-R-S-T)',
      'Sphygmomanometer Digital Pengukur Tekanan Sistolik / Diastolik & MAP',
      'Doppler Flowmeter Vaskular & Simulator Viskositas Darah Poiseuille',
    ],
    safetyNotes: [
      'Perhatikan perubahan tajam pada tekanan sistolik (> 160 mmHg) saat rasio radius pembuluh diperkecil di bawah 0.6 (simulasi krisis hipertensi).',
      'Pada frekuensi jantung ekstrem (> 150 bpm), amati penurunan waktu pengisian diastolik yang membatasi Volume Sekuncup (SV).',
    ],
    parameters: [
      { key: 'heartRateBpm', label: 'Frekuensi Detak Jantung (HR)', unit: 'bpm', min: 40, max: 200, step: 2, defaultValue: 72, variableRole: 'bebas', instrumentType: 'stopwatch' },
      { key: 'vesselRadiusRatio', label: 'Rasio Radius Pembuluh (r/r₀)', unit: 'rasio', min: 0.4, max: 1.2, step: 0.05, defaultValue: 1.0, variableRole: 'bebas', instrumentType: 'ruler' },
      { key: 'bloodViscosity', label: 'Viskositas Darah (η)', unit: 'cP', min: 1.0, max: 5.0, step: 0.2, defaultValue: 3.5, variableRole: 'kontrol' },
      { key: 'exerciseIntensity', label: 'Intensitas Aktivitas Fisik', unit: '%', min: 0, max: 100, step: 5, defaultValue: 20, variableRole: 'bebas' },
    ],
    outputs: [
      { key: 'cardiacOutputLMin', label: 'Curah Jantung (CO)', unit: 'L/mnt', formulaLatex: 'CO = \\frac{HR \\cdot SV}{1000}', precision: 2 },
      { key: 'strokeVolumeMl', label: 'Volume Sekuncup (SV)', unit: 'mL', formulaLatex: 'SV = EDV - ESV', precision: 1 },
      { key: 'vascularResistance', label: 'Resistensi Vaskular (R)', unit: 'PRU', formulaLatex: 'R \\propto \\eta / r^4', precision: 2 },
      { key: 'systolicMmHg', label: 'Tekanan Sistolik (SBP)', unit: 'mmHg', formulaLatex: 'P_{\\text{sys}}', precision: 1 },
      { key: 'diastolicMmHg', label: 'Tekanan Diastolik (DBP)', unit: 'mmHg', formulaLatex: 'P_{\\text{dia}}', precision: 1 },
      { key: 'meanArterialPressure', label: 'Tekanan Arteri Rata-Rata (MAP)', unit: 'mmHg', formulaLatex: 'DBP + \\frac{1}{3}PP', precision: 1 },
    ],
    defaultRegressionAxes: { xKey: 'heartRateBpm', yKey: 'cardiacOutputLMin', expectedSlopeMeaning: 'Volume Sekuncup Efektif (SV dalam L/detak)' },
    preLabQuiz: [
      {
        id: 'cv-q1',
        question: 'Berdasarkan Hukum Poiseuille (R ∝ η / r⁴), jika jari-jari pembuluh darah arteri menyempit menjadi setengahnya (r = 0.5 r₀) akibat plak kolesterol, berapa kali lipat kenaikan resistensi vaskularnya?',
        options: ['Meningkat 2 kali lipat', 'Meningkat 4 kali lipat', 'Meningkat 8 kali lipat', 'Meningkat 16 kali lipat'],
        correctIndex: 3,
        explanation: 'Karena resistensi berbanding terbalik dengan pangkat empat jari-jari (1 / 0.5⁴ = 1 / 0.0625 = 16), penyempitan radius menjadi separuhnya melipatgandakan hambatan aliran darah sebesar 16 kali lipat.',
      },
      {
        id: 'cv-q2',
        question: 'Kompleks gelombang apakah pada rekaman EKG yang merepresentasikan depolarisasi listrik ventrikel kiri dan kanan tepat sebelum kontraksi sistolik?',
        options: ['Gelombang P', 'Kompleks QRS', 'Gelombang T', 'Segmen PR'],
        correctIndex: 1,
        explanation: 'Kompleks QRS terjadi akibat depolarisasi cepat otot ventrikel kanan dan kiri yang memicu kontraksi pemompaan darah (sistolik), sedangkan gelombang P adalah depolarisasi atrium dan gelombang T adalah repolarisasi ventrikel.',
      },
    ],
    computeStep: (params, timeSec = 0) => {
      const cv = calculateCardiovascularHeart({
        heartRateBpm: params.heartRateBpm ?? 72,
        vesselRadiusRatio: params.vesselRadiusRatio ?? 1.0,
        bloodViscosity: params.bloodViscosity ?? 3.5,
        exerciseIntensity: params.exerciseIntensity ?? 20,
        timeSec,
      });
      return {
        cardiacOutputLMin: cv.cardiacOutputLMin,
        strokeVolumeMl: cv.strokeVolumeMl,
        vascularResistance: cv.vascularResistance,
        systolicMmHg: cv.systolicMmHg,
        diastolicMmHg: cv.diastolicMmHg,
        meanArterialPressure: cv.meanArterialPressure,
        ecgVoltageMv: cv.ecgVoltageMv,
      };
    },
  },

  {
    id: 'anatomy-respiratory-lungs',
    title: 'Mekanika Respirasi & Spirometri Paru-Paru 3D',
    domain: 'biologi',
    subCategory: 'Anatomi & Fisiologi Tubuh Manusia 3D',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 40,
    objectives: {
      SMP: [
        'Mengamati mekanisme pernapasan perut (otot diafragma mendatar saat inspirasi dan melengkung saat ekspirasi).',
        'Mengenal jalur saluran pernapasan dari trakea, bronkus, bronkiolus, hingga pertukaran gas di alveolus.',
      ],
      SMA: [
        'Menghitung Volume Tidal (TV) dan Ventilasi Semenit (V̇E = RR × TV) pada berbagai beban pernapasan.',
        'Menganalisis dampak penyempitan jalan napas (bronkokonstriksi/asma) terhadap volume udara paru-paru.',
      ],
      Mahasiswa: [
        'Menghitung tekanan parsial oksigen alveolus (PAO₂) sebagai fungsi ketinggian barometrik (0–8000 mdpl).',
        'Memodelkan persentase saturasi oksihemoglobin darah (SpO₂) menggunakan kurva disosiasi sigmoid Hill.',
      ],
    },
    theorySummary:
      'Ventilasi paru-paru digerakkan oleh kontraksi otot diafragma dan interkostal yang menciptakan tekanan negatif intrapleura (Hukum Boyle). Jumlah udara yang keluar-masuk tiap menit adalah Ventilasi Semenit (V̇E = RR × TV). Di alveolus, difusi O₂ ke kapiler darah bergantung pada tekanan parsial oksigen alveolus (PAO₂) yang menurun secara eksponensial terhadap ketinggian (mdpl). Pengikatan O₂ oleh hemoglobin mengikuti kurva kooperatif sigmoid Hill dengan P₅₀ ≈ 26.6 mmHg.',
    keyEquations: [
      '\\dot{V}_E = \\frac{RR \\times TV}{1000} \\quad (\\text{L/menit})',
      'P_B(h) = 760 \\cdot \\exp\\left(-\\frac{h}{7990}\\right) \\quad (\\text{mmHg})',
      'P_{A\\text{O}_2} = F_{I\\text{O}_2}(P_B - 47) - \\frac{P_{A\\text{CO}_2}}{R}',
      'S_{\\text{O}_2} = \\frac{P_{A\\text{O}_2}^n}{P_{50}^n + P_{A\\text{O}_2}^n} \\times 100\\% \\quad (n = 2.7, P_{50} = 26.6\\text{ mmHg})',
    ],
    apparatusList: [
      'Model 3D Toraks, Cabang Trakea-Bronkiolus, Lobus Paru Transparan & Kubah Diafragma',
      'Spirometer Digital Pencatat Volume Tidal (TV) dan Ventilasi Semenit',
      'Pulse Oximeter (SpO₂) & Ruang Simulasi Hipobarik Ketinggian Ekstrem (0–8000 mdpl)',
      'Sensor Aliran Udara Bronkial & Simulator Bronkokonstriksi',
    ],
    safetyNotes: [
      'Amati gejala hipoksia hipobarik saat ketinggian dinaikkan di atas 4500 mdpl di mana SpO₂ turun di bawah 85%.',
      'Saat resistensi jalan napas dinaikkan (simulasi serangan asma), perhatikan kompensasi usaha diafragma yang dibutuhkan untuk menjaga ventilasi.',
    ],
    parameters: [
      { key: 'respirationRate', label: 'Frekuensi Napas (RR)', unit: '/menit', min: 6, max: 40, step: 1, defaultValue: 15, variableRole: 'bebas', instrumentType: 'stopwatch' },
      { key: 'diaphragmEffort', label: 'Usaha Kontraksi Diafragma', unit: '%', min: 20, max: 100, step: 5, defaultValue: 50, variableRole: 'bebas' },
      { key: 'airwayResistance', label: 'Resistensi Jalan Napas (Asma)', unit: 'rasio', min: 1.0, max: 4.0, step: 0.2, defaultValue: 1.0, variableRole: 'bebas' },
      { key: 'altitudeMeters', label: 'Ketinggian Tempat (Alt)', unit: 'mdpl', min: 0, max: 8000, step: 250, defaultValue: 0, variableRole: 'bebas', instrumentType: 'ruler' },
    ],
    outputs: [
      { key: 'tidalVolumeMl', label: 'Volume Tidal (TV)', unit: 'mL', formulaLatex: 'TV', precision: 1 },
      { key: 'minuteVentilationLMin', label: 'Ventilasi Semenit (V̇E)', unit: 'L/mnt', formulaLatex: 'RR \\times TV', precision: 2 },
      { key: 'alveolarPo2MmHg', label: 'Tekanan O₂ Alveolus (PAO₂)', unit: 'mmHg', formulaLatex: 'P_{I\\text{O}_2} - P_{A\\text{CO}_2}/R', precision: 1 },
      { key: 'spo2Percent', label: 'Saturasi Oksigen Darah (SpO₂)', unit: '%', formulaLatex: '\\frac{P_{\\text{O}_2}^n}{P_{50}^n + P_{\\text{O}_2}^n}', precision: 1 },
    ],
    defaultRegressionAxes: { xKey: 'altitudeMeters', yKey: 'spo2Percent', expectedSlopeMeaning: 'Penurunan Saturasi Oksihemoglobin terhadap Ketinggian' },
    preLabQuiz: [
      {
        id: 'resp-q1',
        question: 'Mengapa pendaki gunung di ketinggian 6000–8000 mdpl mengalami penurunan saturasi oksigen darah (SpO₂) meskipun persentase oksigen di udara tetap ~21%?',
        options: ['Karena oksigen berubah menjadi nitrogen di udara dingin', 'Karena tekanan barometrik total udara menurun drastis sehingga tekanan parsial oksigen alveolus (PAO₂) ikut anjlok', 'Karena paru-paru berhenti berkontraksi', 'Karena hemoglobin membeku'],
        correctIndex: 1,
        explanation: 'Fraksi oksigen tetap ~20.93%, tetapi tekanan atmosfer barometrik (PB) turun secara eksponensial terhadap ketinggian, sehingga tekanan parsial O₂ yang mendorong difusi ke kapiler alveolus menjadi sangat rendah.',
      },
    ],
    computeStep: (params, timeSec = 0) => {
      const resp = calculateRespiratoryLungs({
        respirationRate: params.respirationRate ?? 15,
        diaphragmEffort: params.diaphragmEffort ?? 50,
        airwayResistance: params.airwayResistance ?? 1.0,
        altitudeMeters: params.altitudeMeters ?? 0,
        timeSec,
      });
      return {
        tidalVolumeMl: resp.tidalVolumeMl,
        minuteVentilationLMin: resp.minuteVentilationLMin,
        alveolarPo2MmHg: resp.alveolarPo2MmHg,
        spo2Percent: resp.spo2Percent,
      };
    },
  },

  {
    id: 'anatomy-neural-synapse',
    title: 'Neurofisiologi & Potensial Aksi Neuron 3D',
    domain: 'biologi',
    subCategory: 'Anatomi & Fisiologi Tubuh Manusia 3D',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 3,
    estimatedMinutes: 45,
    objectives: {
      SMP: [
        'Mengamati bagian-bagian sel saraf (neuron): dendrit, badan sel (soma), akson, selubung mielin, dan sinapsis.',
        'Memahami bagaimana sinyal listrik merambat dari satu sel saraf ke sel lainnya.',
      ],
      SMA: [
        'Membuktikan Hukum All-or-None (ambang batas potensial aksi -55 mV) pada perambatan impuls saraf.',
        'Membandingkan kecepatan konduksi saltatorik pada akson bermielin tebal vs akson tanpa mielin.',
      ],
      Mahasiswa: [
        'Menghitung potensial kesetimbangan ion Nernst (ENa dan EK) serta potensial istirahat Goldman-Hodgkin-Katz.',
        'Menganalisis fase pembukaan kanal Na⁺/K⁺ berpintu tegangan (Depolarisasi, Repolarisasi, Hiperpolarisasi Refrakter) dan eksositosis neurotransmiter di celah sinapsis.',
      ],
    },
    theorySummary:
      'Neuron menghantarkan informasi melalui perubahan potensial listrik lintas membran (potensial aksi). Dalam keadaan istirahat (~-70 mV), membran terpolarisasi oleh gradien pompa Na⁺/K⁺-ATPase dan permeabilitas dominan ion K⁺. Jika tegangan stimulus melampaui ambang batas (-55 mV), kanal Na⁺ berpintu tegangan terbuka secara eksplosif (Hukum All-or-None) memicu depolarisasi hingga mendekati potensial Nernst ENa. Pada akson bermielin, impuls melompat antar-Nodus Ranvier (konduksi saltatorik) dengan kecepatan hingga >100 m/s dan memicu pelepasan vesikel neurotransmiter di terminal sinapsis.',
    keyEquations: [
      'E_{\\text{ion}} = \\frac{RT}{zF} \\ln\\left(\\frac{[\\text{Ion}]_{\\text{luar}}}{[\\text{Ion}]_{\\text{dalam}}}\\right) \\approx \\pm 61.5 \\log_{10}\\left(\\frac{[\\text{Ion}]_{\\text{luar}}}{[\\text{Ion}]_{\\text{dalam}}}\\right)',
      'V_{\\text{rest}} = 61.5 \\log_{10}\\left(\\frac{P_K[\\text{K}^+]_o + P_{Na}[\\text{Na}^+]_o}{P_K[\\text{K}^+]_i + P_{Na}[\\text{Na}^+]_i}\\right)',
      '\\text{Hukum All-or-None: } V_{\\text{stim}} \\ge -55\\text{ mV} \\implies \\text{Potensial Aksi Penuh}',
      'v_{\\text{konduksi}} = v_0 + k_{\\text{saltatorik}} \\cdot d_{\\text{mielin}}',
    ],
    apparatusList: [
      'Model 3D Neuron Multipolar (Soma, Dendrit, Akson Bermielin, Nodus Ranvier & Bonggol Sinapsis)',
      'Elektroda Patch-Clamp Intraseluler & Stimulator Tegangan Mikrovolt',
      'Osiloskop Potensial Membran Hodgkin-Huxley Real-Time',
      'Kompartemen Perfusi Ion Ekstraseluler ([Na⁺]ₒ dan [K⁺]ₒ Variabel)',
    ],
    safetyNotes: [
      'Perhatikan bahwa stimulus di bawah -55 mV (misal -62 mV) hanya menghasilkan potensial lokal sub-ambang yang padam dan tidak merambat ke terminal sinapsis.',
      'Kenaikan konsentrasi kalium ekstraseluler [K⁺]ₒ di atas 8 mM (hiperkalemia) menggeser potensial istirahat menjadi kurang negatif.',
    ],
    parameters: [
      { key: 'stimulusVoltageMv', label: 'Tegangan Stimulus (V stim)', unit: 'mV', min: -70, max: 50, step: 5, defaultValue: -40, variableRole: 'bebas', instrumentType: 'voltmeter' },
      { key: 'myelinThickness', label: 'Ketebalan Selubung Mielin', unit: '%', min: 0, max: 100, step: 5, defaultValue: 75, variableRole: 'bebas', instrumentType: 'ruler' },
      { key: 'extracellularNaMm', label: 'Konsentrasi [Na⁺] Luar', unit: 'mM', min: 50, max: 200, step: 5, defaultValue: 145, variableRole: 'kontrol' },
      { key: 'extracellularKMm', label: 'Konsentrasi [K⁺] Luar', unit: 'mM', min: 2, max: 15, step: 0.5, defaultValue: 4.5, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'nernstNaMv', label: 'Potensial Nernst Natrium (ENa)', unit: 'mV', formulaLatex: '61.5 \\log([\\text{Na}]_o/[\\text{Na}]_i)', precision: 1 },
      { key: 'nernstKMv', label: 'Potensial Nernst Kalium (EK)', unit: 'mV', formulaLatex: '61.5 \\log([\\text{K}]_o/[\\text{K}]_i)', precision: 1 },
      { key: 'conductionVelocityMs', label: 'Kecepatan Konduksi Impuls', unit: 'm/s', formulaLatex: 'v_{\\text{akson}}', precision: 1 },
      { key: 'membranePotentialMv', label: 'Potensial Membran Puncak (Vm)', unit: 'mV', formulaLatex: 'V_m(t)', precision: 1 },
      { key: 'allOrNoneCode', label: 'Status All-or-None (1:Terpicu, 0:Sub-Ambang)', unit: '', formulaLatex: 'V_{\\text{stim}} \\ge -55\\text{ mV}', precision: 0 },
    ],
    defaultRegressionAxes: { xKey: 'myelinThickness', yKey: 'conductionVelocityMs', expectedSlopeMeaning: 'Peningkatan Kecepatan Konduksi Saltatorik terhadap Ketebalan Mielin' },
    preLabQuiz: [
      {
        id: 'neu-q1',
        question: 'Apa yang dimaksud dengan prinsip "All-or-None" (Semua-atau-Tidak Sama Sekali) pada pembangkitan potensial aksi neuron?',
        options: [
          'Semakin besar tegangan stimulus, semakin tinggi kecepatan cahaya di sinapsis',
          'Jika stimulus gagal mencapai ambang batas (-55 mV) potensial aksi tidak terbentuk; namun jika mencapai ambang batas, lonjakan potensial aksi terjadi secara penuh tanpa bergantung pada kuatnya stimulus tambahan',
          'Seluruh neuron di otak menyala secara bersamaan',
          'Selubung mielin menghambat seluruh aliran listrik',
        ],
        correctIndex: 1,
        explanation: 'Ambang batas sekitar -55 mV adalah titik kritis pembukaan umpan-balik positif kanal Na⁺ berpintu tegangan. Di bawah nilai tersebut impuls gagal terbentuk, sedangkan di atas nilai tersebut amplitudo potensial aksi selalu penuh.',
      },
      {
        id: 'neu-q2',
        question: 'Mengapa akson yang dilapisi selubung mielin memiliki kecepatan rambat impuls jauh lebih cepat dibandingkan akson tanpa mielin?',
        options: [
          'Karena mielin terbuat dari logam tembaga',
          'Karena mielin bertindak sebagai isolator listrik sehingga depolarisasi melompat dari satu Nodus Ranvier ke Nodus Ranvier berikutnya (konduksi saltatorik)',
          'Karena mielin memperpendek jarak dendrit ke inti sel',
          'Karena mielin memompa oksigen ke dalam sinapsis',
        ],
        correctIndex: 1,
        explanation: 'Selubung mielin mencegah kebocoran muatan ion di sepanjang internodus, sehingga arus lokal mengalir cepat di dalam aksoplasma dan hanya perlu diregenerasi di celah Nodus Ranvier (konduksi saltatorik).',
      },
    ],
    computeStep: (params, timeSec = 0.25) => {
      const neu = calculateNeuralSynapse({
        stimulusVoltageMv: params.stimulusVoltageMv ?? -40,
        myelinThickness: params.myelinThickness ?? 75,
        extracellularNaMm: params.extracellularNaMm ?? 145,
        extracellularKMm: params.extracellularKMm ?? 4.5,
        timeSec,
      });
      return {
        nernstNaMv: neu.nernstNaMv,
        nernstKMv: neu.nernstKMv,
        conductionVelocityMs: neu.conductionVelocityMs,
        membranePotentialMv: neu.membranePotentialMv,
        allOrNoneCode: neu.actionPotentialTriggered ? 1 : 0,
      };
    },
  },

  {
    id: 'mendel-genetics-dihybrid',
    title: 'Genetika Mendel, Persilangan Dihibrid & Uji Chi-Square (χ²)',
    domain: 'biologi',
    subCategory: 'Genetika & Biologi Molekuler',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 35,
    objectives: {
      SMP: [
        'Mengenal sifat dominan (biji bulat-kuning) dan sifat resesif (biji keriput-hijau) pada kacang ercis Pisum sativum.',
        'Membaca papan catur Punnett 4×4 untuk memprediksi sifat keturunan F₂.',
      ],
      SMA: [
        'Membuktikan Hukum II Mendel (Asortasi Bebas) pada persilangan dihibrid RrYy × RrYy yang menghasilkan rasio fenotipe 9:3:3:1.',
        'Membandingkan jumlah anakan hasil pengamatan (Observed) terhadap rasio harapan teoritis (Expected) pada berbagai ukuran sampel N.',
      ],
      Mahasiswa: [
        'Melakukan uji statistik Goodness-of-Fit Chi-Square (χ² = Σ(O - E)² / E) dengan derajat kebebasan df = 3 (nilai kritis 7,815 pada α = 0,05).',
        'Menganalisis efek ukuran sampel populasi (Hukum Bilangan Besar) dan penyimpangan frekuensi alel gamet terhadap penerimaan hipotesis nol Mendel.',
      ],
    },
    theorySummary:
      'Hukum II Mendel (Asortasi Bebas) menyatakan bahwa alel dari dua lokus gen yang berbeda (bentuk biji R/r dan warna kotiledon Y/y) berpisah secara independen saat pembentukan gamet meiosis. Persilangan dihibrid heterozigot RrYy × RrYy menghasilkan 16 kombinasi genotipe pada papan Punnett dengan rasio fenotipe ideal 9 Bulat-Kuning : 3 Bulat-Hijau : 3 Keriput-Kuning : 1 Keriput-Hijau. Uji Chi-Square (χ²) digunakan untuk memvalidasi apakah deviasi sampel pengamatan dari rasio 9:3:3:1 hanya disebabkan oleh peluang acak (χ² ≤ 7,815).',
    keyEquations: [
      'P(R\\_Y\\_) = \\frac{9}{16}, \\quad P(R\\_yy) = \\frac{3}{16}, \\quad P(rrY\\_) = \\frac{3}{16}, \\quad P(rryy) = \\frac{1}{16}',
      '\\chi^2 = \\sum_{i=1}^{4} \\frac{(O_i - E_i)^2}{E_i} \\quad (df = 4 - 1 = 3)',
      '\\chi^2 \\le 7,815 \\implies H_0\\text{ Mendel Diterima } (p > 0,05)',
    ],
    apparatusList: [
      'Matriks Papan Punnett 3D 4×4 Interaktif dengan 16 Spesimen Biji Pisum sativum',
      'Model Heliks Ganda DNA & Lokus Alel Kromosom Homolog 3D',
      'Penghitung Fenotipe Otomatis & Kalkulator Statistik Uji Chi-Square (χ²)',
    ],
    safetyNotes: [
      'Gunakan ukuran sampel N minimal 64 biji agar syarat ekspektasi minimum Eᵢ ≥ 5 pada uji Chi-Square terpenuhi secara statistik.',
    ],
    parameters: [
      { key: 'sampleSizeN', label: 'Jumlah Sampel Biji F₂ (N)', unit: 'biji', min: 32, max: 640, step: 16, defaultValue: 160, variableRole: 'bebas' },
      { key: 'dominantAlleleFreqR', label: 'Peluang Gamet Alel R (pR)', unit: '', min: 0.20, max: 0.80, step: 0.05, defaultValue: 0.50, variableRole: 'kontrol' },
      { key: 'dominantAlleleFreqY', label: 'Peluang Gamet Alel Y (pY)', unit: '', min: 0.20, max: 0.80, step: 0.05, defaultValue: 0.50, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'observedRoundYellow', label: 'Biji Bulat-Kuning (9/16)', unit: 'biji', formulaLatex: 'O_{RY}', precision: 0 },
      { key: 'observedRoundGreen', label: 'Biji Bulat-Hijau (3/16)', unit: 'biji', formulaLatex: 'O_{Ry}', precision: 0 },
      { key: 'observedWrinkledYellow', label: 'Biji Keriput-Kuning (3/16)', unit: 'biji', formulaLatex: 'O_{rY}', precision: 0 },
      { key: 'observedWrinkledGreen', label: 'Biji Keriput-Hijau (1/16)', unit: 'biji', formulaLatex: 'O_{ry}', precision: 0 },
      { key: 'chiSquareValue', label: 'Nilai Chi-Square (χ²)', unit: '', formulaLatex: '\\sum (O_i - E_i)^2 / E_i', precision: 3 },
      { key: 'dominantPhenotypePct', label: 'Proporsi Fenotipe Dominan', unit: '%', formulaLatex: '(O_{RY}/N)\\times 100\\%', precision: 1 },
    ],
    defaultRegressionAxes: { xKey: 'sampleSizeN', yKey: 'observedRoundYellow', expectedSlopeMeaning: 'Proporsi Fenotipe Dominan Bulat-Kuning (9/16 = 0,5625)' },
    preLabQuiz: [
      {
        id: 'mendel-q1',
        question: 'Pada persilangan dihibrid kacang ercis heterozigot RrYy × RrYy dengan total keturunan N = 160 biji, berapakah jumlah harapan teoritis (Expected) untuk fenotipe resesif ganda Keriput-Hijau (rryy)?',
        options: ['90 biji', '30 biji', '10 biji', '16 biji'],
        correctIndex: 2,
        explanation: 'Peluang fenotipe resesif ganda Keriput-Hijau (rryy) pada rasio 9:3:3:1 adalah 1/16. Untuk N = 160 biji, jumlah harapan teoritisnya adalah (1/16) × 160 = 10 biji.',
      },
      {
        id: 'mendel-q2',
        question: 'Dalam uji Chi-Square (χ²) untuk persilangan dihibrid dengan 4 kelas fenotipe (derajat kebebasan df = 3, nilai kritis χ² = 7,815 pada α = 0,05), apa arti dari hasil perhitungan χ² = 1,42?',
        options: [
          'Hipotesis Mendel ditolak karena nilai χ² lebih kecil dari 7,815',
          'Hipotesis Mendel diterima karena selisih antara data pengamatan dan rasio 9:3:3:1 tidak berbeda nyata (hanya variasi acak sampel)',
          'Terjadi mutasi letal pada seluruh biji',
          'Gen bentuk biji dan warna biji terpaut sempurna pada satu titik',
        ],
        correctIndex: 1,
        explanation: 'Jika nilai χ² hitung (1,42) lebih kecil atau sama dengan nilai kritis tabel (7,815), maka hipotesis nol (H₀) diterima: distribusi fenotipe pengamatan sesuai dengan Hukum II Mendel 9:3:3:1.',
      },
    ],
    computeStep: (params) => {
      const res = calculateMendelDihybrid({
        sampleSizeN: params.sampleSizeN ?? 160,
        dominantAlleleFreqR: params.dominantAlleleFreqR ?? 0.50,
        dominantAlleleFreqY: params.dominantAlleleFreqY ?? 0.50,
      });
      return {
        observedRoundYellow: res.observedRoundYellow,
        observedRoundGreen: res.observedRoundGreen,
        observedWrinkledYellow: res.observedWrinkledYellow,
        observedWrinkledGreen: res.observedWrinkledGreen,
        chiSquareValue: res.chiSquareValue,
        dominantPhenotypePct: res.dominantPhenotypePct,
      };
    },
  },

  {
    id: 'dna-pcr-electrophoresis',
    title: 'Amplifikasi DNA PCR & Elektroforesis Gel Agarosa',
    domain: 'biologi',
    subCategory: 'Bioteknologi & Biologi Molekuler',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 35,
    objectives: {
      SMP: [
        'Memahami bagaimana mesin PCR menggandakan sepotong kecil DNA menjadi jutaan salinan identik.',
        'Mengamati pemisahan fragmen DNA berukuran berbeda pada gel agarosa di bawah sinar UV.',
      ],
      SMA: [
        'Menganalisis pertumbuhan eksponensial jumlah salinan DNA N = N₀·(1 + E)^c terhadap jumlah siklus PCR dan suhu penempelan primer (Ta).',
        'Menyelidiki pengaruh ukuran fragmen DNA (bp), konsentrasi gel agarosa (%), dan tegangan listrik (V) terhadap jarak migrasi pita elektroforesis.',
      ],
      Mahasiswa: [
        'Memodelkan jendela efisiensi hibridisasi primer termal E(Ta) serta mobilitas log-linier Ferguson d ∝ V · (1 / log₁₀(bp)) · exp(−Kr · C).',
        'Mengevaluasi nilai mobilitas relatif (Rf) dan intensitas fluoresensi pita pewarna interkalasi DNA terhadap DNA Ladder standar.',
      ],
    },
    theorySummary:
      'Polymerase Chain Reaction (PCR) menggandakan fragmen DNA target secara eksponensial melalui siklus berulang denaturasi (95 °C), penempelan primer (annealing Ta ≈ 58 °C), dan pemanjangan Taq polimerase (72 °C) mengikuti persamaan N = N₀·(1 + E)^c. Hasil amplifikasi kemudian dipisahkan melalui elektroforesis gel agarosa: karena rangka fosfat DNA bermuatan negatif, DNA bermigrasi dari katoda (−) ke anoda (+) dengan jarak migrasi berbanding terbalik terhadap log₁₀ panjang fragmen (bp) dan menurun secara eksponensial seiring peningkatan kerapatan pori gel agarosa.',
    keyEquations: [
      'N_c = N_0 (1 + E)^c, \\qquad \\log_{10} N_c = \\log_{10} N_0 + c \\log_{10}(1 + E)',
      'E(T_a) = \\exp\\!\\left[-\\left(\\frac{T_a - 58}{7,5}\\right)^2\\right]',
      'd_{\\text{migrasi}} \\propto \\frac{V}{\\log_{10}(\\text{bp})} \\cdot e^{-K_r \\cdot [\\text{Agarosa}]}',
    ],
    apparatusList: [
      'Mesin Thermal Cycler PCR dengan layar siklus suhu real-time (95 °C → Ta → 72 °C)',
      'Tangki Elektroforesis Gel Agarosa Horizontal dengan elektroda Pt Katoda (−) & Anoda (+)',
      'Lampu Transiluminator UV 312 nm & Lajur Referensi DNA Ladder (100–3000 bp)',
    ],
    safetyNotes: [
      'Selalu gunakan pelindung wajah/kacamata anti-UV saat menyalakan lampu transiluminator UV untuk membaca pita fluoresens gel agarosa.',
      'Matikan catu daya tegangan tinggi elektroforesis sebelum membuka penutup tangki penyangga TAE/TBE.',
    ],
    parameters: [
      { key: 'pcrCycles', label: 'Jumlah Siklus PCR (c)', unit: 'siklus', min: 5, max: 35, step: 1, defaultValue: 25, variableRole: 'bebas' },
      { key: 'annealingTempC', label: 'Suhu Penempelan Primer (Ta)', unit: '°C', min: 45, max: 72, step: 1, defaultValue: 58, variableRole: 'bebas', instrumentType: 'thermometer' },
      { key: 'agaroseConcPct', label: 'Konsentrasi Gel Agarosa', unit: '%', min: 0.6, max: 2.5, step: 0.1, defaultValue: 1.2, variableRole: 'kontrol' },
      { key: 'electrophoresisVoltageV', label: 'Tegangan Elektroforesis (V)', unit: 'V', min: 40, max: 180, step: 10, defaultValue: 100, variableRole: 'bebas', instrumentType: 'voltmeter' },
      { key: 'dnaFragmentBp', label: 'Panjang Fragmen Target DNA', unit: 'bp', min: 100, max: 3000, step: 50, defaultValue: 750, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'pcrEfficiencyPct', label: 'Efisiensi Primer PCR (E)', unit: '%', formulaLatex: 'E(T_a) \\times 100\\%', precision: 1 },
      { key: 'log10DnaCopies', label: 'Skala Log Salinan DNA', unit: 'log₁₀', formulaLatex: '\\log_{10}(N_0(1+E)^c)', precision: 2 },
      { key: 'migrationDistanceMm', label: 'Jarak Migrasi Pita Gel (d)', unit: 'mm', formulaLatex: 'd_{\\text{migrasi}}', precision: 1 },
      { key: 'relativeMobilityRf', label: 'Mobilitas Relatif (Rf)', unit: '', formulaLatex: 'R_f = d / d_{\\max}', precision: 3 },
      { key: 'bandFluorescencePct', label: 'Kecerahan Pita UV', unit: '%', formulaLatex: 'I_{\\text{UV}}', precision: 1 },
    ],
    defaultRegressionAxes: { xKey: 'pcrCycles', yKey: 'log10DnaCopies', expectedSlopeMeaning: 'Pertumbuhan Eksponensial Log Salinan DNA terhadap Siklus PCR' },
    preLabQuiz: [
      {
        id: 'pcr-q1',
        question: 'Mengapa pita fragmen DNA berukuran kecil (misalnya 250 bp) bermigrasi lebih jauh ke arah elektroda positif (+) dibanding fragmen besar (2000 bp) di dalam gel agarosa?',
        options: [
          'Karena fragmen DNA kecil bermuatan listrik lebih positif',
          'Karena matriks pori gel agarosa menyaring molekul: fragmen pendek lebih mudah menembus pori gel sehingga bergerak lebih cepat',
          'Karena fragmen besar tertarik kembali ke katoda negatif',
          'Karena fragmen kecil tahan terhadap suhu denaturasi 95 °C',
        ],
        correctIndex: 1,
        explanation: 'Gel agarosa bertindak sebagai ayakan molekuler berpori. Karena seluruh DNA bermuatan negatif seragam per satuan panjangnya, fragmen lebih pendek mengalami hambatan gesek pori lebih kecil sehingga bermigrasi lebih jauh.',
      },
      {
        id: 'pcr-q2',
        question: 'Jika suhu annealing (Ta) disetel jauh di atas suhu optimal primer (misalnya Ta = 70 °C saat suhu leleh primer ~58 °C), apa dampak langsungnya terhadap pita DNA hasil PCR di gel?',
        options: [
          'Salinan DNA meledak menjadi jutaan kali lebih terang',
          'Primer gagal menempel stabil pada DNA templat sehingga efisiensi E anjlok dan pita UV tampak sangat redup atau hilang',
          'Ukuran fragmen DNA target memendek menjadi setengahnya',
          'Gel agarosa langsung mencair akibat tegangan listrik',
        ],
        correctIndex: 1,
        explanation: 'Pada suhu annealing terlalu tinggi, ikatan hidrogen antara primer dan cetakan DNA sulit terbentuk sehingga efisiensi amplifikasi E turun drastis dan produk PCR hampir tidak terbentuk.',
      },
    ],
    computeStep: (params) => {
      const res = calculateDnaPcrElectrophoresis({
        pcrCycles: params.pcrCycles ?? 25,
        annealingTempC: params.annealingTempC ?? 58,
        agaroseConcPct: params.agaroseConcPct ?? 1.2,
        electrophoresisVoltageV: params.electrophoresisVoltageV ?? 100,
        dnaFragmentBp: params.dnaFragmentBp ?? 750,
      });
      return {
        pcrEfficiencyPct: res.pcrEfficiencyPct,
        log10DnaCopies: res.log10DnaCopies,
        migrationDistanceMm: res.migrationDistanceMm,
        relativeMobilityRf: res.relativeMobilityRf,
        bandFluorescencePct: res.bandFluorescencePct,
      };
    },
  },

  {
    id: 'microbiology-antibiotic',
    title: 'Pertumbuhan Bakteri & Uji Zona Hambat Antibiotik (Kirby–Bauer)',
    domain: 'biologi',
    subCategory: 'Mikrobiologi & Imunologi Terapan',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 35,
    objectives: {
      SMP: [
        'Mengamati pertumbuhan koloni bakteri pada cawan agar nutrisi selama waktu inkubasi.',
        'Membandingkan lebar zona bening (zona hambat) di sekitar cakram antibiotik untuk menentukan kepekaan bakteri.',
      ],
      SMA: [
        'Menganalisis kurva pertumbuhan logistik bakteri N(t) = K / (1 + ((K − N₀)/N₀)·e^(−r·t)) terhadap suhu inkubasi dan waktu.',
        'Menyelidiki pengaruh dosis cakram antibiotik (µg) dan faktor resistensi bakteri terhadap diameter zona hambat Kirby–Bauer (mm).',
      ],
      Mahasiswa: [
        'Mengevaluasi klasifikasi klinis CLSI (Sensitif ≥ 21 mm, Intermediet 15–20 mm, Resisten < 15 mm) berdasarkan difusi radial cakram agar Mueller–Hinton.',
        'Memodelkan pergeseran Minimum Inhibitory Concentration (MIC) pada galur bakteri resisten terhadap persentase inhibisi populasi total.',
      ],
    },
    theorySummary:
      'Dalam media agar nutrisi tertutup, populasi bakteri tumbuh mengikuti kurva logistik sigmoid (fase lag, eksponensial, hingga stasioner pada daya dukung K) dengan laju tumbuh optimum mendekati suhu tubuh 37 °C. Pada uji difusi cakram Kirby–Bauer, antibiotik berdifusi radial membentuk gradien konsentrasi; di area tempat konsentrasi melebihi Minimum Inhibitory Concentration (MIC), pertumbuhan bakteri terhenti sehingga terbentuk lingkaran bening (zona hambat) yang diameternya mencerminkan tingkat kepekaan atau resistensi galur bakteri.',
    keyEquations: [
      'N(t) = \\frac{K}{1 + \\left(\\frac{K - N_0}{N_0}\\right)e^{-r(T)\\cdot t}}',
      'D_{\\text{zona}} = D_{\\text{cakram}} + \\frac{k \\cdot \\ln(1 + \\text{Dosis}/\\text{MIC})}{R_{\\text{res}}}',
      '\\text{Inhibisi} = \\left(1 - \\frac{N_{\\text{terpapar}}}{N_{\\text{kontrol}}}\\right) \\times 100\\%',
    ],
    apparatusList: [
      'Cawan Petri kaca steril berisi media agar Mueller–Hinton dengan hamparan koloni bakteri',
      'Cakram kertas saring antibiotik (6 mm) di pusat agar dengan difusi radial aktif',
      'Inkubator termostatik (15–55 °C) & jangka sorong digital (vernier caliper) pengukur diameter zona bening',
    ],
    safetyNotes: [
      'Lakukan seluruh teknik inokulasi secara aseptis di dekat lampu Bunsen atau Laminar Air Flow untuk mencegah kontaminasi silang.',
      'Sterilkan cawan Petri bekas kultur bakteri menggunakan autoklaf 121 °C sebelum dibuang sebagai limbah biohazard.',
    ],
    parameters: [
      { key: 'antibioticDoseUg', label: 'Dosis Cakram Antibiotik', unit: 'µg', min: 0, max: 50, step: 1, defaultValue: 20, variableRole: 'bebas' },
      { key: 'incubationTempC', label: 'Suhu Inkubasi', unit: '°C', min: 15, max: 55, step: 1, defaultValue: 37, variableRole: 'bebas', instrumentType: 'thermometer' },
      { key: 'incubationHours', label: 'Durasi Inkubasi (t)', unit: 'jam', min: 0, max: 24, step: 0.5, defaultValue: 16, variableRole: 'bebas', instrumentType: 'stopwatch' },
      { key: 'bacterialResistanceFactor', label: 'Faktor Resistensi Galur', unit: '×', min: 1.0, max: 4.0, step: 0.1, defaultValue: 1.0, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'inhibitionZoneMm', label: 'Diameter Zona Hambat (D)', unit: 'mm', formulaLatex: 'D_{\\text{zona}}', precision: 1 },
      { key: 'bacterialCountLog10', label: 'Populasi Bakteri (log₁₀ CFU)', unit: 'log₁₀', formulaLatex: '\\log_{10} N(t)', precision: 2 },
      { key: 'growthRatePerHour', label: 'Laju Tumbuh Spesifik (r)', unit: '/jam', formulaLatex: 'r(T)', precision: 3 },
      { key: 'inhibitionPct', label: 'Efektivitas Inhibisi', unit: '%', formulaLatex: '\\%\\text{Inhibisi}', precision: 1 },
      { key: 'doublingTimeHours', label: 'Waktu Generasi (td)', unit: 'jam', formulaLatex: 't_d = \\ln 2 / r', precision: 2 },
    ],
    defaultRegressionAxes: { xKey: 'antibioticDoseUg', yKey: 'inhibitionZoneMm', expectedSlopeMeaning: 'Pertumbuhan Logaritmik Diameter Zona Hambat terhadap Dosis Antibiotik' },
    preLabQuiz: [
      {
        id: 'micro-q1',
        question: 'Apa arti terbentuknya lingkaran bening yang lebar (misalnya 24 mm) di sekeliling cakram antibiotik pada cawan agar Kirby–Bauer?',
        options: [
          'Bakteri tumbuh paling subur tepat di dekat antibiotik',
          'Galur bakteri tersebut bersifat sensitif (peka) sehingga pertumbuhannya dihambat kuat oleh antibiotik',
          'Media agar telah mencair akibat suhu ruangan',
          'Bakteri telah bermutasi menjadi resisten penuh terhadap antibiotik',
        ],
        correctIndex: 1,
        explanation: 'Lingkaran bening menunjukkan area di mana konsentrasi difusi antibiotik melampaui MIC sehingga koloni bakteri tidak dapat tumbuh. Sesuai standar CLSI, diameter 21 mm ke atas menandakan galur sensitif.',
      },
      {
        id: 'micro-q2',
        question: 'Jika galur bakteri mengalami mutasi resistensi sehingga faktor resistensinya meningkat dari 1,0× menjadi 3,5× pada dosis antibiotik yang sama, apa yang terjadi pada diameter zona hambat?',
        options: [
          'Diameter zona hambat melebar drastis hingga memenuhi seluruh cawan',
          'Diameter zona hambat menyusut mendekati diameter cakram (6 mm) karena bakteri mampu bertahan di konsentrasi antibiotik lebih tinggi',
          'Suhu inkubator otomatis turun ke 15 °C',
          'Populasi bakteri langsung punah pada jam ke-0',
        ],
        correctIndex: 1,
        explanation: 'Resistensi antibiotik meningkatkan nilai MIC bakteri secara drastis sehingga antibiotik hanya mampu menghambat pertumbuhan sangat dekat dengan tepi cakram kertas (atau bahkan tidak menghambat sama sekali).',
      },
    ],
    computeStep: (params) => {
      const res = calculateMicrobiologyAntibiotic({
        antibioticDoseUg: params.antibioticDoseUg ?? 20,
        incubationTempC: params.incubationTempC ?? 37,
        incubationHours: params.incubationHours ?? 16,
        bacterialResistanceFactor: params.bacterialResistanceFactor ?? 1.0,
      });
      const bacterialCountLog10 = Number(
        Math.log10(Math.max(1, res.bacterialPopMillions * 1e6)).toFixed(2)
      );
      const growthRatePerHour = Number(res.effectiveGrowthRatePerHr.toFixed(3));
      const inhibitionPct = Number(Math.max(0, Math.min(100, 100 - res.survivalFractionPct)).toFixed(1));
      const doublingTimeHours = Number((Math.LN2 / Math.max(0.01, res.effectiveGrowthRatePerHr)).toFixed(2));
      return {
        inhibitionZoneMm: res.inhibitionZoneMm,
        bacterialCountLog10,
        growthRatePerHour,
        inhibitionPct,
        doublingTimeHours,
      };
    },
  },
];



