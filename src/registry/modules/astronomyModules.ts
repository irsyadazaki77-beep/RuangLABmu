import { ExperimentModule } from '../experimentRegistry';

export const ASTRONOMY_MODULES: ExperimentModule[] = [
  {
    id: 'solar-kepler',
    title: 'Orbit Tata Surya & Hukum III Kepler',
    domain: 'astronomi',
    subCategory: 'Mekanika Benda Langit',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 1,
    estimatedMinutes: 30,
    objectives: {
      SMP: [
        'Mengenal bentuk orbit elips planet dan letak Matahari di salah satu titik fokusnya.',
        'Mengamati bahwa planet yang lebih jauh dari Matahari memerlukan waktu lebih lama untuk satu putaran.',
      ],
      SMA: [
        'Membuktikan Hukum III Kepler secara matematis bahwa kuadrat periode sebanding dengan pangkat tiga sumbu semi-mayor (T² ∝ a³).',
        'Menghitung variasi kecepatan orbit pada titik perihelion dan aphelion (Hukum II Kepler).',
      ],
      Mahasiswa: [
        'Menurunkan Hukum Kepler tergeneralisasi dari Hukum Gravitasi Universal Newton dengan massa bersama (M* + m).',
        'Menganalisis anomali eksentrisitas dan presesi orbit relativistik.',
      ],
    },
    theorySummary:
      'Johannes Kepler merumuskan tiga hukum gerak planet. Hukum I: orbit planet berbentuk elips dengan Matahari di salah satu fokus. Hukum II: garis hubung planet-Matahari menyapu luasan yang sama dalam selang waktu yang sama (kekekalan momentum sudut). Hukum III: rasio kuadrat periode revolusi terhadap pangkat tiga sumbu semi-mayor bernilai konstan: T² / a³ = 4π² / [G(M + m)].',
    keyEquations: [
      '\\frac{T^2}{a^3} = \\frac{1}{M_*} \\quad (T\\text{ thn},\\ a\\text{ AU},\\ M_*\\ M_\\odot) \\;\\;\\Leftrightarrow\\;\\; T^2 = \\frac{4\\pi^2}{G(M_* + m)} a^3',
      'v_{\\text{peri}} = \\sqrt{\\frac{G M_*}{a} \\frac{1+e}{1-e}}',
      'v_{\\text{aph}} = \\sqrt{\\frac{G M_*}{a} \\frac{1-e}{1+e}}',
      'r(\\theta) = \\frac{a(1 - e^2)}{1 + e \\cos\\theta}',
    ],
    apparatusList: [
      'Simulator efemeris astrodinamika orbit planet Tata Surya',
      'Data teleskopik sumbu semi-mayor (a), eksentrisitas (e), dan periode (T)',
      'Diagram sektor luasan sapuan orbit Keplerian 3D',
    ],
    safetyNotes: [
      'Data orbit telah diskalakan dalam satuan astronomi (AU) dan tahun Bumi untuk mempermudah kalkulasi numerik.',
    ],
    parameters: [
      { key: 'customSemiMajorAxisAu', label: 'Sumbu Semi-Mayor (a)', unit: 'AU', min: 0.2, max: 30.0, step: 0.2, defaultValue: 1.0, variableRole: 'bebas', instrumentType: 'ruler' },
      { key: 'customEccentricity', label: 'Eksentrisitas Orbit (e)', unit: '', min: 0.0, max: 0.85, step: 0.02, defaultValue: 0.017, variableRole: 'bebas' },
      { key: 'centralStarMassSolar', label: 'Massa Bintang Induk (M*)', unit: 'M☉', min: 0.2, max: 5.0, step: 0.1, defaultValue: 1.0, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'orbitalPeriodYears', label: 'Periode Orbit (T)', unit: 'tahun', formulaLatex: 'T = \\sqrt{a^3/M_*}', precision: 3 },
      { key: 'perihelionVelocityKmS', label: 'Kecepatan Perihelion (v peri)', unit: 'km/s', formulaLatex: 'v_{\\text{peri}}', precision: 2 },
      { key: 'aphelionVelocityKmS', label: 'Kecepatan Aphelion (v aph)', unit: 'km/s', formulaLatex: 'v_{\\text{aph}}', precision: 2 },
      { key: 'keplerRatio', label: 'Rasio Kepler (T²/a³)', unit: '', formulaLatex: 'T^2/a^3', precision: 3 },
    ],
    defaultRegressionAxes: { xKey: 'customSemiMajorAxisAu', yKey: 'orbitalPeriodYears', expectedSlopeMeaning: 'Hukum III Kepler (Pangkat 1.5)' },
    preLabQuiz: [
      {
        id: 'kep-q1',
        question: 'Sebuah planet baru ditemukan memiliki sumbu semi-mayor orbit a = 4.0 AU mengitari bintang seperti Matahari. Berapakah periode orbit planet tersebut?',
        options: ['2 tahun', '4 tahun', '8 tahun', '16 tahun'],
        correctIndex: 2,
        explanation: 'Menurut Hukum III Kepler T² = a³. Jika a = 4, maka T² = 4³ = 64, sehingga T = √64 = 8 tahun.',
      },
    ],
    computeStep: (params) => {
      const { customSemiMajorAxisAu = 1.0, customEccentricity = 0.017, centralStarMassSolar = 1.0 } = params;
      const a = Math.max(0.1, customSemiMajorAxisAu);
      const e = Math.min(0.95, Math.max(0, customEccentricity));
      const M = Math.max(0.1, centralStarMassSolar);
      const orbitalPeriodYears = Math.sqrt(Math.pow(a, 3) / M);
      const vMeanKmS = 29.78 * Math.sqrt(M / a);
      const perihelionVelocityKmS = vMeanKmS * Math.sqrt((1 + e) / (1 - e));
      const aphelionVelocityKmS = vMeanKmS * Math.sqrt((1 - e) / (1 + e));
      const keplerRatio = Math.pow(orbitalPeriodYears, 2) / Math.pow(a, 3);
      return { orbitalPeriodYears, perihelionVelocityKmS, aphelionVelocityKmS, keplerRatio };
    },
  },

  {
    id: 'milky-way-rotation',
    title: 'Kurva Rotasi Galaksi & Materi Gelap (Dark Matter)',
    domain: 'astronomi',
    subCategory: 'Astrofisika Galaksi & Kosmologi',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 3,
    estimatedMinutes: 40,
    objectives: {
      SMP: [
        'Mengamati putaran bintang-bintang mengelilingi pusat galaksi Bima Sakti.',
        'Mengenal adanya massa tak kasat mata (materi gelap) di alam semesta.',
      ],
      SMA: [
        'Membandingkan prediksi kurva rotasi Keplerian yang meluruh (v ∝ 1/√r) dengan kurva pengamatan yang datar (v ≈ konstan).',
        'Memahami bukti empiris keberadaan halo materi gelap (Dark Matter) di galaksi spiral.',
      ],
      Mahasiswa: [
        'Memodelkan profil densitas massa materi gelap Navarro-Frenk-White (NFW) atau Isothermal Sphere.',
        'Menghitung fraksi massa materi gelap terhadap massa barionik bercahaya sebagai fungsi radius galaktosentris.',
      ],
    },
    theorySummary:
      'Vera Rubin (1970) menemukan bahwa kecepatan orbit bintang dan awan hidrogen netral (HI 21 cm) di pinggiran galaksi spiral tidak meluruh seperti prediksi gravitasi Newton berbasis materi bercahaya (v ∝ 1/√r), melainkan mendatar pada v ~ 220 km/s hingga jarak puluhan kiloparsek. Hal ini membuktikan bahwa sebagian besar massa galaksi tersusun atas materi gelap non-barionik yang membentuk halo masif.',
    keyEquations: [
      'v_{\\text{obs}}(r) = \\sqrt{v_{\\text{disk}}^2(r) + v_{\\text{bulge}}^2(r) + v_{\\text{halo}}^2(r)}',
      'v_{\\text{Keplerian}}(r) = \\sqrt{\\frac{G M_{\\text{barion}}(r)}{r}} \\propto \\frac{1}{\\sqrt{r}}',
      'M_{\\text{dyn}}(< r) = \\frac{v^2 \\cdot r}{G}',
      '\\rho_{\\text{DM}}(r) = \\frac{\\rho_0}{1 + (r/r_s)^2}',
    ],
    apparatusList: [
      'Data radio astronomi spektroskopi garis 21-cm atom hidrogen netral (HI)',
      'Simulator profil kurva rotasi galaksi spiral terdekomposisi 3D',
      'Basis data katalog kurva rotasi galaksi SPARC',
    ],
    safetyNotes: [
      'Gunakan koordinat galaktosentrik (r dalam satuan kiloparsek, 1 kpc ≈ 3.260 tahun cahaya).',
    ],
    parameters: [
      { key: 'galactocentricRadiusKpc', label: 'Radius Galaktosentris (r)', unit: 'kpc', min: 1, max: 25, step: 1, defaultValue: 8.2, variableRole: 'bebas', instrumentType: 'ruler' },
      { key: 'darkMatterHaloFraction', label: 'Fraksi Halo Materi Gelap', unit: 'x', min: 0.0, max: 3.0, step: 0.2, defaultValue: 1.0, variableRole: 'bebas' },
      { key: 'bulgeDiskMassFactor', label: 'Massa Piringan & Tonjolan Pusat', unit: 'x', min: 0.5, max: 2.5, step: 0.25, defaultValue: 1.0, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'observedVelocityKmS', label: 'Kecepatan Rotasi Teramati (v obs)', unit: 'km/s', formulaLatex: 'v_{\\text{obs}}', precision: 1 },
      { key: 'keplerianExpectedKmS', label: 'Kecepatan Keplerian Teoretis', unit: 'km/s', formulaLatex: 'v_{\\text{baryon}}', precision: 1 },
      { key: 'darkMatterMassEnclosed', label: 'Massa Materi Gelap (< r)', unit: 'x 10¹⁰ M☉', formulaLatex: 'M_{\\text{DM}}(<r)', precision: 2 },
    ],
    defaultRegressionAxes: { xKey: 'galactocentricRadiusKpc', yKey: 'observedVelocityKmS', expectedSlopeMeaning: 'Profil Kurva Datar (Flat Rotation Curve)' },
    preLabQuiz: [
      {
        id: 'mw-q1',
        question: 'Jika galaksi spiral hanya tersusun atas bintang-bintang yang tampak (materi bercahaya yang terpusat di tengah), bagaimanakah pola kecepatan rotasi bintang di pinggiran terluar galaksi?',
        options: ['Kecepatan meningkat tajam', 'Kecepatan mendatar konstan', 'Kecepatan meluruh berbanding terbalik dengan akar jarak (1/√r)', 'Kecepatan menjadi nol seketika'],
        correctIndex: 2,
        explanation: 'Sesuai mekanika Newton / Keplerian, massa terpusat di inti menyebabkan kecepatan orbit di daerah luar meluruh seiring pertambahan jarak: v = √(GM/r) ∝ 1/√r.',
      },
    ],
    computeStep: (params) => {
      const { galactocentricRadiusKpc = 8.2, darkMatterHaloFraction = 1.0, bulgeDiskMassFactor = 1.0 } = params;
      const r = Math.max(0.5, galactocentricRadiusKpc);

      // Baryonic contribution (peaks around 4 kpc then drops)
      const vBaryon = 190 * Math.sqrt(bulgeDiskMassFactor) * (r / (r + 3.0)) * Math.pow(8.0 / (r + 4.0), 0.35);

      // Dark matter halo contribution (rises then flattens)
      const vHalo = 160 * Math.sqrt(darkMatterHaloFraction) * Math.sqrt(r * r / (r * r + 25.0));

      const observedVelocityKmS = Math.sqrt(vBaryon * vBaryon + vHalo * vHalo);
      const keplerianExpectedKmS = vBaryon;
      // G = 4.301e-6 kpc·(km/s)²/M☉ -> M(<r) dalam satuan 10^10 M☉ = v²·r / (4.301e-6 * 1e10)
      const darkMatterMassEnclosed = (vHalo * vHalo * r) / (4.301e-6 * 1e10);

      return { observedVelocityKmS, keplerianExpectedKmS, darkMatterMassEnclosed };
    },
  },

  {
    id: 'exoplanet-transit',
    title: 'Fotometri Transit Eksoplanet & Kurva Cahaya',
    domain: 'astronomi',
    subCategory: 'Astrofisika Bintang & Eksoplanet',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 35,
    objectives: {
      SMP: [
        'Mengamati peredupan cahaya bintang ketika dilintasi oleh planet yang mengorbitnya.',
        'Mengenal keberadaan planet di luar Tata Surya (eksoplanet).',
      ],
      SMA: [
        'Memahami metode fotometri transit untuk mendeteksi planet di luar Tata Surya (eksoplanet).',
        'Menentukan rasio ukuran radius eksoplanet terhadap bintang induknya dari kedalaman peredupan cahaya (transit depth).',
      ],
      Mahasiswa: [
        'Memodelkan profil peredupan tepi bintang (limb darkening) pada kurva cahaya transit.',
        'Menghitung kerapatan rata-rata curah eksoplanet untuk membedakan planet batuan kebumian atau raksasa gas.',
      ],
    },
    theorySummary:
      'Ketika sebuah eksoplanet melintas tepat di depan piringan bintang induknya dari sudut pandang pengamat (transit fotometri), fluks cahaya bintang yang diterima mengalami penurunan sementara sebesar fraksi luas: ΔF / F = (Rp / R*)². Misi Kepler dan TESS telah menemukan ribuan eksoplanet menggunakan teknik presisi tinggi ini.',
    keyEquations: [
      '\\frac{\\Delta F}{F} = \\left( \\frac{R_p}{R_*} \\right)^2',
      'R_p = R_* \\sqrt{\\frac{\\Delta F}{F}}',
      '\\tau_{\\text{durasi}} = \\frac{P}{\\pi} \\arcsin\\left( \\frac{\\sqrt{(R_* + R_p)^2 - (b R_*)^2}}{a} \\right)',
      '\\rho_p = \\frac{3 M_p}{4\\pi R_p^3}',
    ],
    apparatusList: [
      'Teleskop luar angkasa fotometer presisi tinggi (analog Kepler/TESS)',
      'Kamera CCD/CMOS pendingin termoelektrik dengan filter fotometri standar',
      'Perangkat lunak analisis kurva cahaya reduksi data apertur',
    ],
    safetyNotes: [
      'Pastikan orientasi inklinasi orbit eksoplanet berada dekat 90° agar terjadi gerhana geometris dari sudut pandang Bumi.',
    ],
    parameters: [
      { key: 'starRadiusSolar', label: 'Radius Bintang Induk (R*)', unit: 'R☉', min: 0.5, max: 2.5, step: 0.1, defaultValue: 1.0, variableRole: 'kontrol', instrumentType: 'ruler' },
      { key: 'exoplanetRadiusEarth', label: 'Radius Eksoplanet (Rp)', unit: 'R⊕', min: 1.0, max: 20.0, step: 0.5, defaultValue: 11.2, variableRole: 'bebas', instrumentType: 'ruler' },
      { key: 'exoplanetOrbitAu', label: 'Jarak Orbit Bintang (a)', unit: 'AU', min: 0.02, max: 2.0, step: 0.05, defaultValue: 0.05, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'transitDepthPct', label: 'Kedalaman Transit (ΔF/F)', unit: '%', formulaLatex: '\\Delta F/F = (R_p/R_*)^2', precision: 3 },
      { key: 'transitDurationHours', label: 'Durasi Transit (τ)', unit: 'jam', formulaLatex: '\\tau_{\\text{transit}}', precision: 2 },
      { key: 'stellarFluxDipPpm', label: 'Penurunan Fluks', unit: 'ppm', formulaLatex: '\\text{ppm}', precision: 0 },
    ],
    defaultRegressionAxes: { xKey: 'exoplanetRadiusEarth', yKey: 'transitDepthPct', expectedSlopeMeaning: 'Kuadratik Terhadap Radius Planet' },
    preLabQuiz: [
      {
        id: 'exo-q1',
        question: 'Sebuah planet seukuran Jupiter (radius ~ 10 kali radius Bumi) mengitari bintang seperti Matahari (radius ~ 100 kali radius Bumi). Berapakah persentase kedalaman transit peredupan cahaya bintangnya?',
        options: ['Sekitar 0.01%', 'Sekitar 1.0%', 'Sekitar 10.0%', 'Sekitar 50.0%'],
        correctIndex: 1,
        explanation: 'Kedalaman transit ΔF/F = (Rp / R*)^2 = (10 / 100)^2 = (1/10)^2 = 1/100 = 1.0%.',
      },
    ],
    computeStep: (params) => {
      const { starRadiusSolar = 1.0, exoplanetRadiusEarth = 11.2, exoplanetOrbitAu = 0.05 } = params;
      // 1 R_sun ≈ 109.2 R_earth
      const rStarInEarth = starRadiusSolar * 109.2;
      const ratio = exoplanetRadiusEarth / rStarInEarth;
      const transitDepthRaw = Math.pow(ratio, 2);
      const transitDepthPct = transitDepthRaw * 100;
      const stellarFluxDipPpm = transitDepthRaw * 1e6;

      // Approximate duration in hours for circular orbit
      const orbitalPeriodDays = 365.25 * Math.sqrt(Math.pow(exoplanetOrbitAu, 3));
      const transitDurationHours = Math.max(0.5, (orbitalPeriodDays * 24 / Math.PI) * (starRadiusSolar * 0.00465 / exoplanetOrbitAu));

      return { transitDepthPct, transitDurationHours, stellarFluxDipPpm };
    },
  },

  {
    id: 'stellar-wien-spectrum',
    title: 'Spektroskopi Bintang, Hukum Wien & Klasifikasi Harvard',
    domain: 'astronomi',
    subCategory: 'Astrofisika Bintang',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 35,
    objectives: {
      SMP: [
        'Mengamati perbedaan warna bintang panas (biru) dan bintang dingin (merah).',
        'Mengenal bahwa warna bintang menunjukkan suhunya.',
      ],
      SMA: [
        'Memahami hukum pergeseran Wien bahwa bintang yang lebih panas memancarkan radiasi puncak pada panjang gelombang lebih pendek.',
        'Mengenal urutan klasifikasi spektrum bintang Harvard (O, B, A, F, G, K, M) dan kaitan warnanya.',
      ],
      Mahasiswa: [
        'Menghitung luminositas bolometrik total bintang melalui Hukum Stefan-Boltzmann L = 4π·R²·σ·T⁴.',
        'Menganalisis indeks warna fotometri Johnson B - V dan temperatur fotosfer efektif bintang.',
      ],
    },
    theorySummary:
      'Radiasi termal bintang didekati secara akurat oleh kurva radiasi benda hitam Planck. Hukum Pergeseran Wilhelm Wien menyatakan bahwa panjang gelombang emisi maksimum berbanding terbalik dengan suhu mutlak fotosfer: λ maks · T = b = 2.898 × 10⁻³ m·K. Bintang biru sangat panas (kelas O/B, T > 10.000 K), Matahari berwarna kuning (kelas G, T ≈ 5.778 K), dan bintang kerdil merah lebih dingin (kelas M, T < 3.500 K).',
    keyEquations: [
      '\\lambda_{\\max} \\cdot T = b = 2.898 \\times 10^{-3} \\text{ m}\\cdot\\text{K} = 2.898 \\times 10^6 \\text{ nm}\\cdot\\text{K}',
      'L = 4\\pi R_*^2 \\sigma T^4 = L_\\odot \\left( \\frac{R_*}{R_\\odot} \\right)^2 \\left( \\frac{T}{T_\\odot} \\right)^4',
      'F = \\frac{L}{4\\pi d^2}',
      'B - V \\approx \\frac{7000}{T} - 0.56',
    ],
    apparatusList: [
      'Spektrograf kisi transmisi presisi optik tinggi terpasang pada teleskop',
      'Detektor sensor kurva spektral intensitas kalibrasi fotometri fluks',
      'Atlas spektrum bintang terkalibrasi katalog Harvard OBAFGKM',
    ],
    safetyNotes: [
      'Data fotometri fluks radiasi telah dinormalisasi terhadap standar fluks bintang Vega.',
    ],
    parameters: [
      { key: 'starEffectiveTempK', label: 'Suhu Efektif Fotosfer (T)', unit: 'K', min: 2500, max: 35000, step: 250, defaultValue: 5800, variableRole: 'bebas', instrumentType: 'thermometer' },
      { key: 'starRadiusSolar', label: 'Radius Bintang (R*)', unit: 'R☉', min: 0.2, max: 50.0, step: 0.5, defaultValue: 1.0, variableRole: 'kontrol', instrumentType: 'ruler' },
      { key: 'distanceParsecs', label: 'Jarak ke Bintang (d)', unit: 'pc', min: 1.0, max: 500.0, step: 5.0, defaultValue: 10.0, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'peakWavelengthNm', label: 'Panjang Gelombang Puncak (λ maks)', unit: 'nm', formulaLatex: '\\lambda_{\\max} = b / T', precision: 1 },
      { key: 'luminositySolar', label: 'Luminositas Total Bintang (L)', unit: 'L☉', formulaLatex: 'L/L_\\odot', precision: 2 },
      { key: 'colorIndexBMinusV', label: 'Indeks Warna Fotometri (B - V)', unit: '', formulaLatex: 'B - V', precision: 2 },
    ],
    defaultRegressionAxes: { xKey: 'starEffectiveTempK', yKey: 'peakWavelengthNm', expectedSlopeMeaning: 'Invers Hiperbolik (Hukum Wien)' },
    preLabQuiz: [
      {
        id: 'wien-q1',
        question: 'Sebuah bintang raksasa biru memiliki suhu fotosfer T = 10.000 K. Di manakah perkiraan panjang gelombang puncak pancaran radiasinya (λ maks)?',
        options: ['290 nm (daerah ultraviolet)', '500 nm (daerah tampak hijau)', '700 nm (daerah tampak merah)', '1000 nm (daerah inframerah)'],
        correctIndex: 0,
        explanation: 'Berdasarkan Hukum Pergeseran Wien: λ maks = 2.898 × 10⁶ nm·K / 10.000 K ≈ 289.8 nm (berada di wilayah spektrum ultraviolet dekat).',
      },
    ],
    computeStep: (params) => {
      const { starEffectiveTempK = 5800, starRadiusSolar = 1.0 } = params;
      const T = Math.max(1000, starEffectiveTempK);
      const bWien = 2.89777e6; // nm·K
      const peakWavelengthNm = bWien / T;
      const tSun = 5778;
      const luminositySolar = Math.pow(starRadiusSolar, 2) * Math.pow(T / tSun, 4);
      const colorIndexBMinusV = 7000 / T - 0.56;
      return { peakWavelengthNm, luminositySolar, colorIndexBMinusV };
    },
  },

  {
    id: 'hubble-expansion',
    title: 'Redshift Spektrum Galaksi & Hukum Ekspansi Hubble',
    domain: 'astronomi',
    subCategory: 'Kosmologi Observasional',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 3,
    estimatedMinutes: 40,
    objectives: {
      SMP: [
        'Mengamati bahwa galaksi-galaksi di alam semesta saling bergerak menjauh.',
        'Mengenal konsep bahwa alam semesta sedang mengembang.',
      ],
      SMA: [
        'Mengamati pergeseran merah (redshift) garis absorpsi spektrum galaksi-galaksi jauh.',
        'Membuktikan bahwa kecepatan resesi galaksi berbanding lurus dengan jaraknya dari kita (v = H₀·d).',
      ],
      Mahasiswa: [
        'Menentukan nilai konstanta laju ekspansi alam semesta Hubble (H₀) dan mengestimasi usia alam semesta (t Hubble ≈ 1/H₀).',
        'Menganalisis efek kosmologis pergeseran merah relativistik z = Δλ / λ₀.',
      ],
    },
    theorySummary:
      'Edwin Hubble (1929) menemukan bahwa spektrum cahaya dari galaksi-galaksi jauh mengalami pergeseran merah Doppler-kosmologis. Hukum Hubble menyatakan bahwa kecepatan resesi galaksi (v) menjauh berbanding lurus dengan jaraknya (d): v = H₀·d. Kemiringan grafik kecepatan terhadap jarak memberikan Konstanta Hubble H₀ (~70 km/s/Mpc), yang membuktikan bahwa ruang waktu alam semesta sedang mengembang.',
    keyEquations: [
      'v = H_0 \\cdot d',
      'z = \\frac{\\lambda_{\\text{teramati}} - \\lambda_0}{\\lambda_0} = \\frac{\\Delta\\lambda}{\\lambda_0}',
      'v \\approx c \\cdot z \\quad (z \\ll 1)',
      't_{\\text{Hubble}} = \\frac{1}{H_0} \\approx 13.8 \\text{ miliar tahun}',
    ],
    apparatusList: [
      'Data survei spektroskopi digital Sloan Digital Sky Survey (SDSS)',
      'Teleskop optik pemantau gugus galaksi Coma dan Virgo',
      'Spektrogram garis absorpsi Kalsium H (396.8 nm) dan K (393.4 nm)',
    ],
    safetyNotes: [
      'Perhitungan kecepatan resesi menggunakan pendekatan non-relativistik untuk z < 0.2; gunakan koreksi relativistik z = √((1+v/c)/(1-v/c)) - 1 jika kecepatan mendekati kecepatan cahaya c.',
    ],
    parameters: [
      { key: 'galaxyDistanceMpc', label: 'Jarak Galaksi (d)', unit: 'Mpc', min: 20, max: 600, step: 20, defaultValue: 150, variableRole: 'bebas', instrumentType: 'ruler' },
      { key: 'hubbleConstantH0', label: 'Konstanta Hubble (H₀)', unit: 'km/s/Mpc', min: 65, max: 78, step: 1, defaultValue: 70, variableRole: 'kontrol' },
      { key: 'restWavelengthNm', label: 'Panjang Gelombang Garis Diam (λ₀)', unit: 'nm', min: 390, max: 660, step: 10, defaultValue: 393.4, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'recessionVelocityKmS', label: 'Kecepatan Resesi (v)', unit: 'km/s', formulaLatex: 'v = H_0 \\cdot d', precision: 1 },
      { key: 'redshiftZ', label: 'Parameter Redshift (z)', unit: '', formulaLatex: 'z = v / c', precision: 4 },
      { key: 'observedWavelengthNm', label: 'Panjang Gelombang Teramati', unit: 'nm', formulaLatex: '\\lambda_{\\text{obs}} = \\lambda_0(1+z)', precision: 2 },
      { key: 'lookbackTimeGyr', label: 'Waktu Kilas Balik', unit: 'miliar thn', formulaLatex: 't_{\\text{lookback}}', precision: 2 },
    ],
    defaultRegressionAxes: { xKey: 'galaxyDistanceMpc', yKey: 'recessionVelocityKmS', expectedSlopeMeaning: 'Konstanta Hubble H₀ (km/s/Mpc)' },
    preLabQuiz: [
      {
        id: 'hub-q1',
        question: 'Sebuah galaksi berjarak 100 Mpc dari Bumi. Jika konstanta Hubble H₀ = 70 km/s/Mpc, berapakah kecepatan gerak galaksi tersebut menjauh dari kita?',
        options: ['700 km/s', '7.000 km/s', '70.000 km/s', '300.000 km/s'],
        correctIndex: 1,
        explanation: 'Berdasarkan Hukum Hubble: v = H₀ · d = (70 km/s/Mpc) · (100 Mpc) = 7.000 km/s.',
      },
    ],
    computeStep: (params) => {
      const { galaxyDistanceMpc = 150, hubbleConstantH0 = 70, restWavelengthNm = 393.4 } = params;
      const cKmS = 299792;
      const recessionVelocityKmS = hubbleConstantH0 * galaxyDistanceMpc;
      const redshiftZ = recessionVelocityKmS / cKmS;
      const observedWavelengthNm = restWavelengthNm * (1 + redshiftZ);
      // Lookback time approximation: d (Mpc) * 3.26e6 light years / 1e9 years
      const lookbackTimeGyr = (galaxyDistanceMpc * 3.2616) / 1000;
      return { recessionVelocityKmS, redshiftZ, observedWavelengthNm, lookbackTimeGyr };
    },
  },

  {
    id: 'planetary-atmosphere-greenhouse',
    title: 'Atmosfer Planet, Albedo & Efek Rumah Kaca Radiatif',
    domain: 'astronomi',
    subCategory: 'Sains Keplanetan & Atmosfer',
    supportedTiers: ['SMP', 'SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 35,
    objectives: {
      SMP: [
        'Memahami bagaimana selimut atmosfer menjaga suhu permukaan Bumi tetap hangat dan layak huni.',
        'Mengamati peran es kutub (albedo) dalam memantulkan cahaya Matahari kembali ke angkasa.',
      ],
      SMA: [
        'Menghitung suhu kesetimbangan radiatif planet tanpa atmosfer (Tₑq) dari fluks bintang dan albedo.',
        'Menganalisis pengaruh kenaikan konsentrasi gas rumah kaca (CO₂ ppm) terhadap pemanasan suhu permukaan planet (Tₛ).',
      ],
      Mahasiswa: [
        'Memodelkan kesetimbangan energi radiatif atmosfer lapis-tunggal abu-abu (grey-atmosphere radiative transfer): Tₛ = Tₑq · [2 / (2 - ε)]^(1/4).',
        'Membandingkan rezim iklim Bumi, Mars yang tipis-dingin, serta efek rumah kaca ekstrem (runaway greenhouse) di Venus.',
      ],
    },
    theorySummary:
      'Suhu suatu planet ditentukan oleh keseimbangan antara radiasi gelombang pendek bintang yang diserap permukaan S₀(1 - A)/4 dan pancaran termal inframerah benda hitam σT⁴. Tanpa atmosfer, Bumi akan membeku pada suhu ekuilibrium Tₑq ≈ 255 K (-18 °C). Gas rumah kaca (CO₂, H₂O, CH₄) transparan terhadap cahaya tampak namun menyerap dan memancarkan balik radiasi inframerah gelombang panjang (emisivitas ε), menaikkan suhu permukaan menjadi Tₛ = Tₑq · [2 / (2 - ε)]^(1/4).',
    keyEquations: [
      'T_{\\text{eq}} = \\left[\\frac{S_0 (1 - A)}{4 \\sigma}\\right]^{1/4}',
      'T_s = T_{\\text{eq}} \\cdot \\left(\\frac{2}{2 - \\varepsilon}\\right)^{1/4}',
      '\\Delta T_{\\text{GH}} = T_s - T_{\\text{eq}}',
    ],
    apparatusList: [
      'Simulator Bola Planet Kebumian 3D dengan Tutupan Es Kutub & Atmosfer Berlapis',
      'Radiometer Fluks Surya Gelombang Pendek & Spektrometer Inframerah Termal',
      'Kontroler Albedo Permukaan (A) & Konsentrasi Gas Rumah Kaca (CO₂ ekuivalen ppm)',
    ],
    safetyNotes: [
      'Perhatikan umpan-balik es-albedo (ice-albedo feedback): penurunan albedo mempercepat penyerapan kalor surya.',
    ],
    parameters: [
      { key: 'planetaryAlbedo', label: 'Albedo Planet (A)', unit: '', min: 0.05, max: 0.85, step: 0.05, defaultValue: 0.30, variableRole: 'bebas' },
      { key: 'greenhouseGasPpm', label: 'Konsentrasi Gas Rumah Kaca (CO₂)', unit: 'ppm', min: 100, max: 2500, step: 50, defaultValue: 420, variableRole: 'bebas' },
      { key: 'stellarFluxFactor', label: 'Fluks Radiasi Bintang (S / S₀)', unit: 'S⊕', min: 0.4, max: 2.5, step: 0.1, defaultValue: 1.0, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'equilibriumTempK', label: 'Suhu Tanpa Atmosfer (Tₑq)', unit: 'K', formulaLatex: '[S_0(1-A)/(4\\sigma)]^{1/4}', precision: 1 },
      { key: 'surfaceTempK', label: 'Suhu Permukaan Planet (Tₛ)', unit: 'K', formulaLatex: 'T_{\\text{eq}}[2/(2-\\varepsilon)]^{1/4}', precision: 1 },
      { key: 'surfaceTempC', label: 'Suhu Permukaan (°C)', unit: '°C', formulaLatex: 'T_s - 273,15', precision: 1 },
      { key: 'greenhouseWarmingDeltaK', label: 'Pemanasan Rumah Kaca (ΔT)', unit: 'K', formulaLatex: 'T_s - T_{\\text{eq}}', precision: 1 },
    ],
    defaultRegressionAxes: { xKey: 'greenhouseGasPpm', yKey: 'surfaceTempC', expectedSlopeMeaning: 'Sensitivitas Iklim Pemanasan Permukaan terhadap CO₂' },
    preLabQuiz: [
      {
        id: 'ghg-q1',
        question: 'Jika sebuah planet memiliki albedo A yang sangat tinggi (misalnya seluruh permukaannya tertutup salju dan awan putih tebal, A = 0,80), bagaimana pengaruhnya terhadap suhu ekuilibrium planet (Tₑq)?',
        options: [
          'Suhu ekuilibrium meningkat drastis karena salju menghasilkan panas',
          'Suhu ekuilibrium menurun karena 80% radiasi matahari dipantulkan kembali ke angkasa dan hanya 20% yang diserap',
          'Albedo tidak memengaruhi suhu planet sama sekali',
          'Planet berhenti berotasi',
        ],
        correctIndex: 1,
        explanation: 'Albedo A adalah fraksi radiasi bintang yang dipantulkan. Semakin besar A, semakin kecil energi (1 - A) yang diserap permukaan planet, sehingga suhu ekuilibrium Tₑq menjadi lebih dingin.',
      },
      {
        id: 'ghg-q2',
        question: 'Mengapa peningkatan konsentrasi gas rumah kaca (seperti CO₂ dan uap air) di atmosfer menaikkan suhu permukaan planet (Tₛ > Tₑq)?',
        options: [
          'Karena gas rumah kaca menghalangi cahaya tampak Matahari masuk ke permukaan',
          'Karena gas rumah kaca menyerap radiasi inframerah termal dari permukaan planet dan memancarkannya kembali ke bawah (back-radiation)',
          'Karena gas rumah kaca menciptakan reaksi fusi nuklir di troposfer',
          'Karena gas rumah kaca memperkecil gravitasi planet',
        ],
        correctIndex: 1,
        explanation: 'Atmosfer rumah kaca relatif transparan terhadap cahaya tampak matahari, namun menyerap gelombang inframerah panjang yang dipancarkan permukaan planet lalu memancarkan sebagian energinya kembali ke permukaan.',
      },
    ],
    computeStep: (params) => {
      const { planetaryAlbedo = 0.30, greenhouseGasPpm = 420, stellarFluxFactor = 1.0 } = params;
      const S0 = 1361.0 * stellarFluxFactor;
      const sigma = 5.670374419e-8;
      const absorbed = (S0 * (1 - planetaryAlbedo)) / 4.0;
      const equilibriumTempK = Math.pow(Math.max(1e-6, absorbed / sigma), 0.25);
      const eps = Math.max(0.05, Math.min(0.97, 0.78 + 0.085 * Math.log(Math.max(50, greenhouseGasPpm) / 420.0)));
      const surfaceTempK = equilibriumTempK * Math.pow(2.0 / (2.0 - eps), 0.25);
      const surfaceTempC = surfaceTempK - 273.15;
      const greenhouseWarmingDeltaK = surfaceTempK - equilibriumTempK;
      return { equilibriumTempK, surfaceTempK, surfaceTempC, greenhouseWarmingDeltaK };
    },
  },

  {
    id: 'doppler-redshift-binary',
    title: 'Bintang Biner Spektroskopik & Pergeseran Doppler H-α',
    domain: 'astronomi',
    subCategory: 'Astrofisika Bintang & Spektroskopi',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 2,
    estimatedMinutes: 35,
    objectives: {
      SMP: [
        'Mengamati dua bintang yang saling mengorbit titik pusat massa bersama (barisenter) di ruang angkasa.',
        'Memahami mengapa garis spektrum cahaya bintang tampak bergeser ke arah biru saat mendekat dan ke arah merah saat menjauh.',
      ],
      SMA: [
        'Menghitung periode orbit sistem bintang ganda menggunakan Hukum III Kepler umum P = √[a³ / (M₁ + M₂)] tahun.',
        'Menentukan kecepatan radial maksimum bintang primer (K₁) dan sekunder (K₂) serta pergeseran panjang gelombang Doppler garis Hidrogen Alfa (H-α = 656,28 nm).',
      ],
      Mahasiswa: [
        'Memodelkan efek sudut inklinasi bidang orbit sin(i) terhadap kurva kecepatan radial spektroskopik ganda (SB2) dan rasio massa q = M₂/M₁ = K₁/K₂.',
        'Menganalisis bagaimana pengukuran Δλₘₐₓ dan periode P memungkinkan astronom menimbang massa bintang secara langsung tanpa mengunjunginya.',
      ],
    },
    theorySummary:
      'Sebagian besar bintang di galaksi berada dalam sistem bintang ganda (biner) yang saling mengorbit pusat massa bersama (barisenter) dengan periode Hukum III Kepler P = √[a³/(M₁ + M₂)] tahun. Ketika bidang orbit bintang dimiringkan sebesar sudut inklinasi i terhadap garis pandang pengamat, komponen kecepatan sepanjang garis pandang vᵣ = v·sin(i) menghasilkan efek Doppler relativistik-nonrelativistik Δλ/λ₀ = vᵣ/c. Akibatnya, garis serapan Hidrogen Alfa diam (H-α = 656,28 nm) berosilasi periodik antara pergeseran biru (blueshift saat bintang mendekati Bumi) dan pergeseran merah (redshift saat bintang menjauh).',
    keyEquations: [
      'P = \\sqrt{\\frac{a^3}{M_1 + M_2}} \\text{ tahun} \\times 365,25\\text{ hari}',
      'K_1 = v_1 \\sin(i) = \\frac{M_2}{M_1 + M_2} \\cdot 29,785\\sqrt{\\frac{M_1+M_2}{a}}\\sin(i)',
      '\\Delta\\lambda_{\\max} = \\lambda_0 \\cdot \\frac{K_1}{c} \\quad (\\lambda_0 = 656,28\\text{ nm})',
    ],
    apparatusList: [
      'Model Orbit 3D Bintang Biner Sekeliling Barisenter dengan Bidang Inklinasi Variabel (0°–90°)',
      'Spektrograf Resolusi Tinggi Terkalibrasi Garis Hidrogen Alfa (H-α = 656,28 nm)',
      'Perekam Kurva Kecepatan Radial (Radial Velocity Plotter) Bintang Primer & Sekunder',
    ],
    safetyNotes: [
      'Untuk sistem bintang biner dengan bidang orbit tegak lurus garis pandang (face-on, i = 0°), kecepatan radial vᵣ = 0 sehingga pergeseran Doppler tidak terdeteksi.',
    ],
    parameters: [
      { key: 'binaryMass1Solar', label: 'Massa Bintang Primer (M₁)', unit: 'M☉', min: 0.5, max: 8.0, step: 0.1, defaultValue: 2.2, variableRole: 'bebas' },
      { key: 'binaryMass2Solar', label: 'Massa Bintang Sekunder (M₂)', unit: 'M☉', min: 0.3, max: 5.0, step: 0.1, defaultValue: 1.0, variableRole: 'bebas' },
      { key: 'binarySeparationAu', label: 'Jarak Pisah Orbit (a)', unit: 'AU', min: 0.10, max: 2.00, step: 0.05, defaultValue: 0.45, variableRole: 'bebas', instrumentType: 'ruler' },
      { key: 'binaryInclinationDeg', label: 'Inklinasi Bidang Orbit (i)', unit: '°', min: 0, max: 90, step: 5, defaultValue: 75, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'binaryPeriodDays', label: 'Periode Orbit Biner (P)', unit: 'hari', formulaLatex: 'P = 365,25\\sqrt{a^3/(M_1+M_2)}', precision: 1 },
      { key: 'binaryRadialVel1Kms', label: 'Semi-Amplitudo Primer (K₁)', unit: 'km/s', formulaLatex: 'K_1 = v_1 \\sin(i)', precision: 2 },
      { key: 'binaryRadialVel2Kms', label: 'Semi-Amplitudo Sekunder (K₂)', unit: 'km/s', formulaLatex: 'K_2 = v_2 \\sin(i)', precision: 2 },
      { key: 'binaryMaxDopplerShiftNm', label: 'Pergeseran Doppler H-α (Δλ)', unit: 'nm', formulaLatex: '\\Delta\\lambda = 656,28\\cdot K_1/c', precision: 4 },
    ],
    defaultRegressionAxes: { xKey: 'binaryInclinationDeg', yKey: 'binaryMaxDopplerShiftNm', expectedSlopeMeaning: 'Ketergantungan Sinusoidal Pergeseran Doppler H-α terhadap Inklinasi Orbit i' },
    preLabQuiz: [
      {
        id: 'bin-q1',
        question: 'Jika sistem bintang biner memiliki sudut inklinasi orbit i = 0° (bidang orbit terlihat tepat dari atas / face-on dari Bumi), berapakah pergeseran Doppler Δλ garis H-α yang teramati?',
        options: [
          'Maksimum karena seluruh kecepatan orbit mengarah ke Bumi',
          'Nol (Δλ = 0 nm), karena seluruh gerak bintang tegak lurus terhadap garis pandang pengamat sehingga vᵣ = v·sin(0°) = 0',
          'Setengah dari nilai maksimum',
          'Bergeser permanen hanya ke warna merah',
        ],
        correctIndex: 1,
        explanation: 'Efek Doppler garis spektrum hanya peka terhadap komponen kecepatan sepanjang garis pandang (vᵣ = v·sin i). Saat i = 0°, sin(0°) = 0 sehingga tidak ada gerak mendekat/menjauh terhadap pengamat.',
      },
      {
        id: 'bin-q2',
        question: 'Dari kurva spektroskopik bintang ganda teramati bahwa bintang sekunder memiliki semi-amplitudo kecepatan radial K₂ = 80 km/s sedangkan bintang primer hanya K₁ = 40 km/s. Apa kesimpulan tentang perbandingan massanya?',
        options: [
          'Massa bintang primer M₁ sama besar dengan massa bintang sekunder M₂',
          'Massa bintang primer M₁ dua kali lebih besar daripada bintang sekunder M₂ (M₁/M₂ = K₂/K₁ = 2)',
          'Massa bintang sekunder M₂ dua kali lebih besar daripada M₁',
          'Kedua bintang tidak saling terikat gravitasi',
        ],
        correctIndex: 1,
        explanation: 'Karena kedua bintang mengitari pusat massa bersama (M₁·r₁ = M₂·r₂), bintang bermassa lebih kecil mengorbit lebih jauh dan bergerak lebih cepat: M₁/M₂ = K₂/K₁ = 80/40 = 2.',
      },
    ],
    computeStep: (params) => {
      const m1 = Math.max(0.2, params.binaryMass1Solar ?? 2.2);
      const m2 = Math.max(0.1, params.binaryMass2Solar ?? 1.0);
      const a = Math.max(0.05, params.binarySeparationAu ?? 0.45);
      const incRad = (Math.max(0, Math.min(90, params.binaryInclinationDeg ?? 75)) * Math.PI) / 180;
      const totalM = m1 + m2;
      const binaryPeriodDays = Number((Math.sqrt(Math.pow(a, 3) / totalM) * 365.25).toFixed(1));
      const vRel = 29.7847 * Math.sqrt(totalM / a);
      const binaryRadialVel1Kms = Number((vRel * (m2 / totalM) * Math.sin(incRad)).toFixed(2));
      const binaryRadialVel2Kms = Number((vRel * (m1 / totalM) * Math.sin(incRad)).toFixed(2));
      const binaryMaxDopplerShiftNm = Number((656.28 * (binaryRadialVel1Kms / 299792.458)).toFixed(4));
      return {
        binaryPeriodDays,
        binaryRadialVel1Kms,
        binaryRadialVel2Kms,
        binaryMaxDopplerShiftNm,
      };
    },
  },

  {
    id: 'gravitational-lensing',
    title: 'Lensa Gravitasi Einstein & Cincin Relativitas Umum',
    domain: 'astronomi',
    subCategory: 'Relativitas Umum & Kosmologi',
    chapterNumber: 8,
    chapterTitle: 'Astrofisika Observasional & Kosmologi Modern',
    competencyLevel: 'Olimpiade',
    supportedTiers: ['SMA', 'Mahasiswa'],
    difficulty: 3,
    estimatedMinutes: 30,
    objectives: {
      SMP: [
        'Mengamati bagaimana gravitasi galaksi bermassa superbesar mampu membelokkan lintasan cahaya kuasar di belakangnya seperti lensa kaca raksasa.',
      ],
      SMA: [
        'Menghitung radius sudut Cincin Einstein θₑ berdasarkan massa galaksi lensa M dan jarak kosmologis Dₗ serta Dₛ.',
        'Menyelidiki transformasi cincin cahaya simetris menjadi busur ganda asimetris saat kesejajaran sumber β bergeser.',
      ],
      Mahasiswa: [
        'Mengevaluasi faktor magnifikasi fotometrik μ = (u² + 2) / [u√(u² + 4)] sebagai fungsi parameter dampak ternormalisasi u = β / θₑ.',
        'Menentukan massa total galaksi (termasuk halo materi gelap) dan radius Schwarzschild ekuivalen dari separasi bayangan Δθ = √(β² + 4θₑ²).',
      ],
    },
    theorySummary:
      'Teori Relativitas Umum Einstein memprediksi bahwa massa besar melengkungkan ruang-waktu sehingga berkas cahaya dari kuasar latar belakang dibelokkan saat melintasi galaksi lensa di depannya. Bila sumber, lensa, dan pengamat berada dalam satu garis lurus sempurna (β → 0), bayangan cahaya membentuk lingkaran terang simetris bernama Cincin Einstein berjari-jari sudut θₑ = √[(4GM/c²)·(Dₗₛ/(Dₗ·Dₛ))]. Ketika sumber bergeser sejauh β, cincin pecah menjadi dua busur melengkung dengan magnifikasi total μ = (u² + 2)/[u√(u² + 4)].',
    keyEquations: [
      '\\theta_E = \\sqrt{\\frac{4GM}{c^2} \\cdot \\frac{D_{LS}}{D_L D_S}}',
      '\\mu = \\frac{u^2 + 2}{u\\sqrt{u^2 + 4}}, \\qquad u = \\frac{\\beta}{\\theta_E}',
      '\\Delta\\theta = \\sqrt{\\beta^2 + 4\\theta_E^2}',
    ],
    apparatusList: [
      'Simulasi Kelengkungan Ruang-Waktu 3D & Galaksi Lensa Elips Supermasif',
      'Pelacak Berkas Foton Geodesik 3D dari Kuasar Latar Belakang ke Pengamat',
      'Detektor Citra Teleskop Luar Angkasa (Cincin Einstein & Busur Ganda)',
    ],
    safetyNotes: [
      'Pastikan jarak sumber kuasar Dₛ selalu lebih besar daripada jarak galaksi lensa Dₗ agar cahaya melewati medan gravitasi lensa.',
    ],
    parameters: [
      { key: 'lensMass12Solar', label: 'Massa Galaksi Lensa (M)', unit: '×10¹² M☉', min: 0.5, max: 50, step: 0.5, defaultValue: 8.0, variableRole: 'bebas' },
      { key: 'sourceAlignmentArcsec', label: 'Pergeseran Sumber (β)', unit: '″', min: 0.05, max: 3.0, step: 0.05, defaultValue: 0.25, variableRole: 'bebas' },
      { key: 'lensDistanceGpc', label: 'Jarak Galaksi Lensa (Dₗ)', unit: 'Gpc', min: 0.2, max: 3.0, step: 0.1, defaultValue: 1.0, variableRole: 'kontrol' },
      { key: 'sourceDistanceGpc', label: 'Jarak Kuasar Sumber (Dₛ)', unit: 'Gpc', min: 0.6, max: 6.0, step: 0.1, defaultValue: 2.5, variableRole: 'kontrol' },
    ],
    outputs: [
      { key: 'einsteinRadiusArcsec', label: 'Radius Cincin Einstein (θₑ)', unit: '″', formulaLatex: '\\theta_E', precision: 3 },
      { key: 'lensingMagnification', label: 'Magnifikasi Total (μ)', unit: '×', formulaLatex: '(u^2+2)/(u\\sqrt{u^2+4})', precision: 2 },
      { key: 'lensingImageSeparationArcsec', label: 'Separasi Busur (Δθ)', unit: '″', formulaLatex: '\\sqrt{\\beta^2 + 4\\theta_E^2}', precision: 3 },
      { key: 'normalizedImpactU', label: 'Parameter Dampak (u)', unit: '', formulaLatex: 'u = \\beta / \\theta_E', precision: 3 },
    ],
    defaultRegressionAxes: {
      xKey: 'lensMass12Solar',
      yKey: 'einsteinRadiusArcsec',
      expectedSlopeMeaning: 'Pertumbuhan akar kuadrat radius Cincin Einstein θₑ terhadap massa galaksi lensa M',
    },
    preLabQuiz: [
      {
        id: 'lens-q1',
        question: 'Apabila massa galaksi lensa M digandakan menjadi 4 kali lipat semula (jarak Dₗ dan Dₛ tetap), bagaimana perubahan radius sudut Cincin Einstein θₑ?',
        options: [
          'Menjadi 4 kali lipat semula',
          'Menjadi 2 kali lipat semula karena θₑ berbanding lurus dengan √M',
          'Tetap sama karena kecepatan cahaya c konstan',
          'Menyusut menjadi setengahnya',
        ],
        correctIndex: 1,
        explanation: 'Sesuai rumus θₑ = √[(4GM/c²)·(Dₗₛ/(DₗDₛ))], radius Cincin Einstein sebanding dengan akar kuadrat massa lensa √M, sehingga massa 4× menghasilkan θₑ sebesar 2×.',
      },
      {
        id: 'lens-q2',
        question: 'Apa yang tampak melalui teleskop ketika kuasar latar belakang bergeser semakin sejajar dengan pusat massa galaksi lensa (β mendekati nol)?',
        options: [
          'Cahaya kuasar meredup dan lenyap seluruhnya',
          'Busur bayangan memanjang membentuk Cincin Einstein penuh dengan magnifikasi cahaya μ melonjak drastis',
          'Bintang lensa berubah warna menjadi hijau',
          'Jarak antara galaksi lensa dan Bumi memendek',
        ],
        correctIndex: 1,
        explanation: 'Saat β → 0, parameter dampak u = β/θₑ mendekati nol sehingga berkas cahaya terfokus simetris dari segala arah membentuk Cincin Einstein terang bermagnifikasi sangat tinggi.',
      },
    ],
    computeStep: (params) => {
      const m12 = Math.max(0.1, params.lensMass12Solar ?? 8.0);
      const dL = Math.max(0.1, params.lensDistanceGpc ?? 1.0);
      const dS = Math.max(dL + 0.15, params.sourceDistanceGpc ?? 2.5);
      const dLS = Math.max(0.05, dS - dL);
      const beta = Math.max(0.02, params.sourceAlignmentArcsec ?? 0.25);
      const thetaE = 2.854 * Math.sqrt((m12 * dLS) / (dL * dS));
      const u = beta / Math.max(thetaE, 1e-4);
      const mu = Math.min(60, (u * u + 2) / (u * Math.sqrt(u * u + 4)));
      const sep = Math.sqrt(beta * beta + 4 * thetaE * thetaE);
      return {
        einsteinRadiusArcsec: Number(thetaE.toFixed(3)),
        lensingMagnification: Number(mu.toFixed(2)),
        lensingImageSeparationArcsec: Number(sep.toFixed(3)),
        normalizedImpactU: Number(u.toFixed(3)),
      };
    },
  },
];


