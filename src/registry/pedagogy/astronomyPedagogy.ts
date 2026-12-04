import type { ModulePedagogyBundle } from './index';

export const ASTRONOMY_PEDAGOGY: Record<string, ModulePedagogyBundle> = {
  'solar-kepler': {
    keyTakeaways: [
      'Hukum I Kepler: Orbit setiap planet berbentuk elips dengan Matahari berada di salah satu titik fokusnya.',
      'Hukum II Kepler: Planet menyapu luas juring yang sama dalam waktu sama — melaju paling cepat di perihelion dan paling lambat di aphelion.',
      'Hukum III Kepler: Kuadrat periode orbit sebanding dengan pangkat tiga sumbu semi-mayor (T² = a³ / M bintang dalam satuan tahun, AU, M☉).',
    ],
    everydayAnalogy: {
      title: 'Penari Es Mempercepat Putaran Saat Menarik Tangan',
      scenario:
        'Ketika penari seluncur es menarik lengannya mendekati tubuh, putarannya mendadak kencang; saat lengan direntangkan, putaran melambat.',
      connection:
        'Planet mematuhi kekekalan momentum sudut yang sama (L = m·r·v): saat mendekati Matahari (r kecil di perihelion), kecepatannya otomatis melonjak.',
    },
    formulaBreakdown: [
      { symbol: 'a', name: 'Sumbu semi-mayor orbit', unit: 'AU', role: 'bebas', explanation: 'Jarak rata-rata planet ke bintang (1 AU = jarak Bumi–Matahari).' },
      { symbol: 'e', name: 'Eksentrisitas elips', unit: '0–0,9', role: 'bebas', explanation: 'Tingkat kelonjongan orbit (e = 0 lingkaran sempurna; makin dekat 1 makin lonjong).' },
      { symbol: 'M*', name: 'Massa bintang induk', unit: 'M☉', role: 'bebas', explanation: 'Makin masif bintang, makin kuat tarikan gravitasi dan makin singkat periode.' },
      { symbol: 'T', name: 'Periode revolusi orbit', unit: 'tahun', role: 'terikat', explanation: 'Waktu satu putaran penuh planet mengelilingi bintangnya.' },
    ],
    workedExample: {
      question:
        'Sebuah eksoplanet mengorbit bintang bermassa 1,0 M☉ pada jarak rata-rata a = 4,0 AU dengan eksentrisitas e = 0,25. Hitung periode orbit T serta jarak perihelion dan aphelionnya!',
      given: ['a = 4,0 AU', 'e = 0,25', 'M* = 1,0 M☉'],
      steps: [
        'Hitung periode dengan Hukum III Kepler: T = √(a³ / M*) = √(4³ / 1) = √64 = 8,0 tahun.',
        'Hitung jarak terdekat (perihelion): r peri = a·(1 − e) = 4,0 × 0,75 = 3,0 AU.',
        'Hitung jarak terjauh (aphelion): r ap = a·(1 + e) = 4,0 × 1,25 = 5,0 AU.',
      ],
      answer: 'T = 8,0 tahun; r peri = 3,0 AU; r ap = 5,0 AU',
      physicalMeaning:
        'Meskipun jaraknya 4 kali Bumi, lama satu tahunnya 8 kali lebih panjang karena orbitnya jauh lebih luas dan laju orbitnya lebih pelan.',
    },
    glossary: [
      { term: 'Satuan Astronomi (AU)', definition: 'Jarak rata-rata Bumi ke Matahari, sekitar 149,6 juta kilometer.' },
      { term: 'Perihelion', definition: 'Titik terdekat planet terhadap Matahari di mana kelajuan orbit mencapai maksimum.' },
      { term: 'Aphelion', definition: 'Titik terjauh planet dari Matahari di mana kelajuan orbit paling lambat.' },
      { term: 'Eksentrisitas (e)', definition: 'Ukuran penyimpangan bentuk elips dari lingkaran sempurna (0 ≤ e < 1).' },
    ],
    deepDiveContent: {
      historicalContext:
        'Johannes Kepler (1609–1619) menganalisis catatan pengamatan mata telanjang super teliti milik Tycho Brahe selama puluhan tahun untuk merumuskan ketiga hukum orbit planet sebelum teleskop populer.',
      derivationLatex: [
        'T^2 = \\frac{4\\pi^2}{G M_*} a^3 \\implies T_{\\text{thn}} = \\sqrt{\\frac{a_{\\text{AU}}^3}{M_*/M_\\odot}}',
        'v = \\sqrt{G M_* \\left(\\frac{2}{r} - \\frac{1}{a}\\right)} \\quad (\\text{Persamaan Vis-Viva})',
      ],
      advancedConcept:
        'Persamaan Vis-Viva memungkinkan insinyur misi antariksa menghitung tepat besar impuls roket (Δv) yang diperlukan untuk berpindah dari satu orbit elips ke orbit lain.',
    },
    extraPreLabQuestions: [
      {
        id: 'kep-q2',
        question: 'Jika massa bintang induk dinaikkan menjadi 4 kali massa Matahari (4 M☉) sementara planet tetap pada jarak a = 1 AU, berapakah periode orbitnya?',
        options: ['0,5 tahun (setengah tahun Bumi)', '2,0 tahun', '4,0 tahun', 'Tetap 1,0 tahun'],
        correctIndex: 0,
        explanation:
          'Dari T = √(a³ / M*) = √(1 / 4) = 0,5 tahun. Gravitasi yang 4× lebih kuat menarik planet berputar 2× lebih cepat.',
      },
    ],
  },

  'milky-way-rotation': {
    keyTakeaways: [
      'Jika galaksi hanya tersusun dari bintang dan gas yang tampak, kecepatan bintang di pinggiran seharusnya turun mengikuti Hukum Kepler (v ∝ 1/√r).',
      'Pengamatan nyata menunjukkan kurva rotasi galaksi mendatar stabil (~220 km/s) hingga radius sangat jauh dari pusat.',
      'Kelebihan kecepatan rotasi ini menjadi bukti observasional kuat keberadaan halo raksasa Materi Gelap (Dark Matter) yang menyumbang ~85% massa galaksi.',
    ],
    everydayAnalogy: {
      title: 'Komidi Putar yang Tidak Terlempar Keluar Saat Berputar Kencang',
      scenario:
        'Jika kursi di pinggir komidi putar berputar sangat kencang tanpa terlepas, pasti ada rantai pengikat tak terlihat yang sangat kuat menahan kursi itu ke pusat.',
      connection:
        'Bintang di pinggiran Bima Sakti melesat ~220 km/s tanpa terlontar ke ruang antargalaksi karena diikat gravitasi "rantai tak terlihat" berupa halo Materi Gelap.',
    },
    formulaBreakdown: [
      { symbol: 'r', name: 'Radius galaktosentris', unit: 'kpc', role: 'bebas', explanation: 'Jarak bintang dari pusat Bima Sakti (Matahari berada di r ≈ 8,2 kpc).' },
      { symbol: 'f DM', name: 'Fraksi halo materi gelap', unit: 'relatif', role: 'bebas', explanation: 'Mengatur besar massa halo tak tampak yang menopang kurva rotasi datar.' },
      { symbol: 'v obs', name: 'Kecepatan rotasi teramati', unit: 'km/s', role: 'terikat', explanation: 'Kecepatan aktual bintang akibat gabungan materi tampak + materi gelap.' },
      { symbol: 'v Kep', name: 'Kecepatan Keplerian tampak', unit: 'km/s', role: 'terikat', explanation: 'Prediksi kecepatan jika hanya materi bercahaya yang diperhitungkan.' },
    ],
    workedExample: {
      question:
        'Pada radius r = 15 kpc dari pusat galaksi, kecepatan Keplerian dari materi tampak hanya 120 km/s, tetapi pengamatan spektroskopi mengukur v obs = 220 km/s. Berapa rasio massa total terhadap massa tampak di dalam radius tersebut?',
      given: ['v Kep = 120 km/s', 'v obs = 220 km/s', 'M(<r) = r·v² / G'],
      steps: [
        'Karena M(<r) sebanding dengan v² pada radius r yang sama: M total / M tampak = (v obs / v Kep)².',
        'Substitusi nilai: (220 / 120)² = (1,833)² ≈ 3,36.',
      ],
      answer: 'Massa total sekitar 3,36× massa tampak (~70% berupa materi gelap di radius 15 kpc)',
      physicalMeaning:
        'Makin jauh ke pinggiran galaksi, dominasi massa materi gelap makin besar hingga melampaui 85% total massa galaksi.',
    },
    glossary: [
      { term: 'Kiloparsek (kpc)', definition: 'Satuan jarak skala galaksi; 1 kpc ≈ 3.262 tahun cahaya.' },
      { term: 'Kurva Rotasi Datar', definition: 'Profil kecepatan orbit bintang yang tetap tinggi dan mendatar jauh dari pusat galaksi.' },
      { term: 'Materi Gelap (Dark Matter)', definition: 'Materi non-barionik yang tidak berinteraksi dengan cahaya namun menghasilkan gravitasi kuat.' },
      { term: 'Halo Galaksi', definition: 'Selubung sferis raksasa berisi materi gelap dan gugus bola yang membungkus piringan galaksi.' },
    ],
    deepDiveContent: {
      historicalContext:
        'Fritz Zwicky (1933) pertama kali mengusulkan "materi hilang" di gugus galaksi Coma, lalu Vera Rubin dan Kent Ford (1970-an) memberikan bukti kurva rotasi datar yang tak terbantahkan pada galaksi Andromeda dan puluhan galaksi spiral lainnya.',
      derivationLatex: [
        'v(r) = \\sqrt{\\frac{G M(<r)}{r}}',
        'M_{\\text{total}}(<r) = M_{\\text{barion}}(<r) + M_{\\text{halo}}(<r)',
      ],
      advancedConcept:
        'Agar kurva rotasi mendatar sempurna (v ≈ konstan), massa terkurung M(<r) harus tumbuh linear terhadap r, artinya kerapatan halo materi gelap meluruh seperti ρ(r) ∝ 1/r² (profil isotermal/NFW).',
    },
    extraPreLabQuestions: [
      {
        id: 'mw-q2',
        question: 'Apa konsekuensi jika halo materi gelap di Bima Sakti tiba-tiba dihilangkan (fraksi = 0) sementara bintang tetap berputar pada r = 20 kpc?',
        options: [
          'Kecepatan orbit stabil bintang menurun drastis mengikuti kurva Keplerian 1/√r',
          'Kecepatan rotasi bintang meningkat dua kali lipat',
          'Kurva rotasi tetap mendatar pada 220 km/s',
          'Pusat galaksi berhenti memancarkan cahaya',
        ],
        correctIndex: 0,
        explanation:
          'Tanpa massa tambahan dari halo materi gelap, gravitasi luar hanya berasal dari materi tampak pusat sehingga v(r) meluruh turun sebanding dengan 1/√r.',
      },
    ],
  },

  'exoplanet-transit': {
    keyTakeaways: [
      'Metode transit mendeteksi eksoplanet dengan mengukur penurunan kecil kecerlangan bintang saat planet melintas tepat di depan piringan bintang.',
      'Kedalaman transit sebanding dengan rasio luas penampang planet terhadap bintang: ΔF/F = (Rₚ / R*)².',
      'Bentuk dasar lembah kurva cahaya (datar vs berbentuk V) serta durasi transit mengungkap ukuran planet dan kemiringan orbitnya.',
    ],
    everydayAnalogy: {
      title: 'Kumbang Kecil Melintas di Depan Lampu Sorot Stadion',
      scenario:
        'Walau kumbang terlalu kecil untuk dilihat langsung dari kejauhan di depan lampu sorot yang menyilaukan, alat pengukur cahaya presisi dapat mendeteksi sedikit redup sesaat kumbang melintas.',
      connection:
        'Lampu sorot adalah bintang induk, kumbang adalah eksoplanet, dan persentase redupnya cahaya langsung membocorkan jari-jari kumbang relatif terhadap lampu.',
    },
    formulaBreakdown: [
      { symbol: 'Rₚ', name: 'Radius eksoplanet', unit: 'R⊕ (Bumi)', role: 'bebas', explanation: 'Makin besar planet, makin luas cahaya bintang yang terhalang.' },
      { symbol: 'R*', name: 'Radius bintang induk', unit: 'R☉ (Matahari)', role: 'bebas', explanation: 'Bintang kecil (kerdil merah) menghasilkan persentase kedalaman transit lebih besar.' },
      { symbol: 'ΔF/F', name: 'Kedalaman transit', unit: '% / ppm', role: 'terikat', explanation: 'Fraksi penurunan fluks cahaya = (Rₚ / R*)².' },
      { symbol: 'T dur', name: 'Durasi transit', unit: 'jam', role: 'terikat', explanation: 'Lama planet menyeberangi diameter piringan bintang.' },
    ],
    workedExample: {
      question:
        'Planet seukuran Neptunus (Rₚ = 4,0 R⊕) melintas di depan bintang seukuran Matahari (R* = 1,0 R☉ ≈ 109 R⊕). Hitung kedalaman transit dalam persen dan ppm!',
      given: ['Rₚ = 4,0 R⊕', 'R* = 109 R⊕'],
      steps: [
        'Hitung rasio radius: Rₚ / R* = 4,0 / 109 ≈ 0,0367.',
        'Kuadratkan rasio: ΔF/F = (0,0367)² ≈ 0,00135.',
        'Konversi ke persen dan ppm: 0,135% atau sekitar 1.350 ppm.',
      ],
      answer: 'ΔF/F ≈ 0,135% (1.350 ppm)',
      physicalMeaning:
        'Penurunan 0,135% terlalu halus bagi mata manusia, namun mudah terukur jelas oleh fotometer luar angkasa seperti Kepler dan TESS.',
    },
    glossary: [
      { term: 'Kurva Cahaya (Light Curve)', definition: 'Grafik kecerlangan (fluks) bintang terhadap waktu untuk mendeteksi peristiwa transit.' },
      { term: 'ppm (Parts Per Million)', definition: 'Satuan perubahan sangat kecil; 1% = 10.000 ppm (transit Bumi di Matahari hanya ~84 ppm).' },
      { term: 'Penggelapan Tepi (Limb Darkening)', definition: 'Efek optik pinggiran piringan bintang tampak sedikit lebih redup daripada pusatnya.' },
      { term: 'Zona Layak Huni', definition: 'Rentang jarak orbit bintang di mana air cair dapat bertahan di permukaan planet.' },
    ],
    deepDiveContent: {
      historicalContext:
        'Transit eksoplanet pertama diamati pada HD 209458 b (1999); sejak peluncuran teleskop NASA Kepler (2009) dan TESS (2018), lebih dari 4.000 eksoplanet berhasil ditemukan dengan metode ini.',
      derivationLatex: [
        '\\frac{\\Delta F}{F} = \\left(\\frac{R_p}{R_*}\\right)^2',
        'T_{\\text{dur}} \\approx \\frac{P}{\\pi} \\frac{R_*}{a}',
      ],
      advancedConcept:
        'Dengan mengukur kedalaman transit pada berbagai panjang gelombang warna (spektroskopi transmisi), teleskop JWST membaca sidik jari molekul atmosfer eksoplanet seperti H₂O, CO₂, dan CH₄.',
    },
    extraPreLabQuestions: [
      {
        id: 'exo-q2',
        question: 'Mengapa eksoplanet seukuran Bumi lebih mudah dideteksi metode transit jika mengorbit bintang kerdil merah (radius 0,2 R☉) dibandingkan bintang seukuran Matahari (1,0 R☉)?',
        options: [
          'Kedalaman transit (Rₚ/R*)² menjadi 25 kali lebih besar sehingga sinyal jauh lebih jelas',
          'Planet di dekat bintang kecil memancarkan cahayanya sendiri',
          'Bintang kerdil merah tidak memiliki efek penggelapan tepi',
          'Durasi transit menjadi 25 kali lebih lama',
        ],
        correctIndex: 0,
        explanation:
          'Karena ΔF/F = (Rₚ/R*)², memperkecil radius bintang menjadi 1/5 (0,2) membuat kedalaman transit melonjak sebesar 5² = 25 kali lipat.',
      },
    ],
  },

  'stellar-wien-spectrum': {
    keyTakeaways: [
      'Hukum Pergeseran Wien λ maks · T = 2,898 × 10⁶ nm·K menyatakan bintang yang lebih panas memuncak pada panjang gelombang lebih pendek (lebih biru).',
      'Hukum Stefan-Boltzmann L = 4π·R²·σ·T⁴ menunjukkan daya pancar bintang melonjak ekstrem dengan pangkat empat suhu fotosfernya.',
      'Spektrum warna dan garis serapan mengelompokkan bintang ke kelas O-B-A-F-G-K-M dari terpanas (biru) hingga terdingin (merah).',
    ],
    everydayAnalogy: {
      title: 'Besi Panas di Pandai Besi dan Nyala Api Kompor',
      scenario:
        'Besi yang baru dipanaskan berpijar merah redup, lalu jingga, kuning, hingga putih kebiruan saat sangat panas — sama halnya api biru kompor gas jauh lebih panas dari api kuning lilin.',
      connection:
        'Perubahan warna pijar tersebut adalah wujud langsung Hukum Wien yang juga dipakai astronom mengukur suhu bintang sejauh ratusan tahun cahaya tanpa pernah menyentuhnya.',
    },
    formulaBreakdown: [
      { symbol: 'T', name: 'Suhu efektif fotosfer', unit: 'K', role: 'bebas', explanation: 'Menentukan warna dominan dan intensitas radiasi permukaan bintang.' },
      { symbol: 'R*', name: 'Radius bintang', unit: 'R☉', role: 'bebas', explanation: 'Memperbesar luas permukaan pemancar sehingga luminositas naik ∝ R².' },
      { symbol: 'λ maks', name: 'Panjang gelombang puncak', unit: 'nm', role: 'terikat', explanation: 'Panjang gelombang dengan intensitas pancaran benda hitam tertinggi.' },
      { symbol: 'L', name: 'Luminositas total bintang', unit: 'L☉', role: 'terikat', explanation: 'Total energi cahaya yang dipancarkan bintang per detik ke segala arah.' },
    ],
    workedExample: {
      question:
        'Matahari memiliki suhu fotosfer T = 5800 K (L = 1 L☉). Sebuah bintang kelas A memiliki radius sama (1 R☉) tetapi suhunya dua kali lipat (T = 11.600 K). Hitung λ maks dan luminositas bintang tersebut!',
      given: ['T = 11.600 K (2× Matahari)', 'R = 1 R☉', 'b = 2,898 × 10⁶ nm·K'],
      steps: [
        'Hitung puncak spektrum Wien: λ maks = 2,898 × 10⁶ / 11.600 ≈ 250 nm (wilayah ultraviolet).',
        'Hitung rasio luminositas Stefan-Boltzmann: L / L☉ = (R/R☉)² · (T/T☉)⁴ = 1² × 2⁴ = 16.',
      ],
      answer: 'λ maks ≈ 250 nm (biru-UV) dan Luminositas = 16 L☉',
      physicalMeaning:
        'Menggandakan suhu fotosfer saja langsung memancarkan 16 kali lipat energi per detik dan menggeser warna bintang dari putih-kuning menjadi biru cerah.',
    },
    glossary: [
      { term: 'Radiasi Benda Hitam', definition: 'Spektrum cahaya termal kontinu ideal yang hanya bergantung pada suhu pemancarnya.' },
      { term: 'Luminositas (L)', definition: 'Daya pancar energi intrinsik bintang per satuan waktu (Watt atau L☉).' },
      { term: 'Fotosfer', definition: 'Lapisan atmosfer bintang tempat cahaya mulai lepas bebas menuju ruang angkasa.' },
      { term: 'Kelas Spektral (OBAFGKM)', definition: 'Klasifikasi standar bintang dari biru super panas (O) hingga merah dingin (M).' },
    ],
    deepDiveContent: {
      historicalContext:
        'Wilhelm Wien (1893) menurunkan hukum pergeseran puncak termal, dan Max Planck (1900) memecahkan "bencana ultraviolet" kurva benda hitam dengan memperkenalkan kuanta energi — melahirkan fisika kuantum.',
      derivationLatex: [
        '\\lambda_{\\max} \\cdot T = b = 2.898 \\times 10^{-3}\\text{ m}\\cdot\\text{K}',
        'L = 4\\pi R^2 \\sigma T^4',
      ],
      advancedConcept:
        'Indeks warna B−V membandingkan kecerlangan bintang lewat filter Biru (440 nm) dan Visual kuning-hijau (550 nm): nilai negatif menandakan bintang biru panas, nilai positif menandakan bintang merah dingin.',
    },
    extraPreLabQuestions: [
      {
        id: 'wien-q2',
        question: 'Jika dua bintang memiliki jari-jari yang persis sama, tetapi bintang X bersuhu 2 kali suhu bintang Y, berapa kali lebih besar luminositas bintang X dibanding Y?',
        options: ['16 kali lebih besar', '2 kali lebih besar', '4 kali lebih besar', '8 kali lebih besar'],
        correctIndex: 0,
        explanation:
          'Berdasarkan Hukum Stefan-Boltzmann L ∝ R²·T⁴, suhu 2 kali lipat menghasilkan 2⁴ = 16 kali lipat luminositas.',
      },
    ],
  },

  'hubble-expansion': {
    keyTakeaways: [
      'Hukum Hubble-Lemaître menyatakan kecepatan menjauh galaksi sebanding dengan jaraknya: v = H₀·d.',
      'Pergeseran merah kosmologis z = (λ obs − λ₀) / λ₀ terjadi karena peregangan ruang waktu ikut meregangkan panjang gelombang cahaya dalam perjalanannya.',
      'Invers Konstanta Hubble (t ≈ 1/H₀) memberikan estimasi orde usia alam semesta sekitar 13,8 miliar tahun.',
    ],
    everydayAnalogy: {
      title: 'Kismis di Dalam Adonan Roti yang Mengembang di Oven',
      scenario:
        'Saat adonan roti mengembang merata, setiap kismis melihat semua kismis lain menjauh; kismis yang awalnya dua kali lebih jauh bergeser menjauh dua kali lebih cepat.',
      connection:
        'Kismis adalah galaksi dan adonan adalah ruang waktu semesta: tidak ada satu kismis pun yang menjadi pusat tunggal, semua pengamat merasakan hukum ekspansi yang identik.',
    },
    formulaBreakdown: [
      { symbol: 'd', name: 'Jarak galaksi', unit: 'Mpc', role: 'bebas', explanation: '1 Megaparsek ≈ 3,26 juta tahun cahaya.' },
      { symbol: 'H₀', name: 'Konstanta Hubble', unit: 'km/(s·Mpc)', role: 'bebas', explanation: 'Laju ekspansi alam semesta saat ini (~70 km/s/Mpc).' },
      { symbol: 'v', name: 'Kecepatan resesi galaksi', unit: 'km/s', role: 'terikat', explanation: 'Laju menjauh galaksi akibat peregangan metrik ruang.' },
      { symbol: 'z', name: 'Pergeseran merah (redshift)', unit: 'tanpa satuan', role: 'terikat', explanation: 'Fraksi pemanjangan panjang gelombang cahaya: z = Δλ / λ₀ ≈ v / c.' },
    ],
    workedExample: {
      question:
        'Sebuah galaksi berada pada jarak d = 200 Mpc dengan H₀ = 70 km/(s·Mpc). Hitung kecepatan resesinya, nilai redshift z, dan panjang gelombang garis Ca-K (λ₀ = 393,4 nm) yang teramati di Bumi (c = 300.000 km/s)!',
      given: ['d = 200 Mpc', 'H₀ = 70 km/(s·Mpc)', 'λ₀ = 393,4 nm', 'c = 300.000 km/s'],
      steps: [
        'Hitung kecepatan resesi: v = H₀·d = 70 × 200 = 14.000 km/s.',
        'Hitung redshift: z ≈ v / c = 14.000 / 300.000 ≈ 0,0467.',
        'Hitung panjang gelombang teramati: λ obs = λ₀·(1 + z) = 393,4 × 1,0467 ≈ 411,8 nm.',
      ],
      answer: 'v = 14.000 km/s; z ≈ 0,0467; λ obs ≈ 411,8 nm',
      physicalMeaning:
        'Garis spektrum bergeser +18,4 nm ke arah merah; semakin jauh galaksi, semakin jauh pula pergeseran garis spektrumnya.',
    },
    glossary: [
      { term: 'Megaparsek (Mpc)', definition: 'Satuan jarak kosmologi setara 3,26 juta tahun cahaya.' },
      { term: 'Pergeseran Merah (Redshift)', definition: 'Pemanjangan panjang gelombang cahaya dari galaksi jauh akibat ekspansi alam semesta.' },
      { term: 'Konstanta Hubble (H₀)', definition: 'Gradien hubungan kecepatan resesi terhadap jarak galaksi (~67–73 km/s/Mpc).' },
      { term: 'Waktu Hubble (1/H₀)', definition: 'Taksiran skala usia alam semesta jika ekspansi berlangsung dengan laju konstan.' },
    ],
    deepDiveContent: {
      historicalContext:
        'Georges Lemaître (1927) memprediksi ekspansi alam semesta dari Relativitas Umum Einstein, lalu Edwin Hubble (1929) mengonfirmasinya secara observasional di Observatorium Mount Wilson menggunakan bintang variabel Cepheid.',
      derivationLatex: [
        'v = H_0 \\cdot d',
        'z = \\frac{\\lambda_{\\text{obs}} - \\lambda_0}{\\lambda_0} \\approx \\frac{v}{c} \\quad (z \\ll 1)',
        't_H = \\frac{1}{H_0} \\approx 13.8\\text{ miliar tahun}',
      ],
      advancedConcept:
        'Pengamatan supernova Tipe Ia (Nobel Fisika 2011) mengungkap bahwa ekspansi alam semesta saat ini justru mengalami percepatan akibat Energi Gelap (~68% isi energi semesta).',
    },
    extraPreLabQuestions: [
      {
        id: 'hub-q2',
        question: 'Jika galaksi B berjarak 3 kali lebih jauh dari galaksi A, bagaimana perbandingan pergeseran merah (redshift z) galaksi B terhadap A pada jarak kosmologi dekat?',
        options: [
          'Redshift galaksi B sekitar 3 kali lebih besar daripada galaksi A',
          'Redshift keduanya sama karena kecepatan cahaya konstan',
          'Redshift galaksi B sepertiga dari galaksi A',
          'Galaksi B mengalami pergeseran biru',
        ],
        correctIndex: 0,
        explanation:
          'Karena v = H₀·d dan z ≈ v/c, jarak 3 kali lebih jauh menghasilkan kecepatan resesi dan nilai redshift 3 kali lebih besar.',
      },
    ],
  },

  'planetary-atmosphere-greenhouse': {
    keyTakeaways: [
      'Suhu kesetimbangan planet tanpa atmosfer (Tₑq) ditentukan oleh keseimbangan antara fluks surya yang diserap S₀(1 − A)/4 dan pancaran benda hitam Stefan-Boltzmann σT⁴.',
      'Albedo planet (A) adalah fraksi cahaya bintang yang langsung dipantulkan ke angkasa oleh awan, es kutub, dan daratan (Bumi memiliki A ≈ 0,30).',
      'Gas rumah kaca (CO₂, H₂O, CH₄) menyerap pancaran inframerah permukaan (emisivitas ε) dan memancarkannya balik ke bawah, meningkatkan suhu permukaan menjadi Tₛ = Tₑq · [2 / (2 − ε)]^(1/4).',
    ],
    everydayAnalogy: {
      title: 'Selimut Bulu Hangat di Malam Hari vs Kabin Mobil di Bawah Terik',
      scenario:
        'Sinar matahari pagi dengan mudah menembus kaca jendela mobil dan menghangatkan jok di dalamnya, tetapi panas inframerah dari jok tertahan oleh kaca sehingga suhu kabin naik lebih tinggi daripada udara luar.',
      connection:
        'Atmosfer ber-CO₂ bekerja seperti selimut radiatif: membiarkan cahaya tampak gelombang pendek masuk, namun menahan dan memantulkan kembali radiasi termal inframerah gelombang panjang.',
    },
    formulaBreakdown: [
      { symbol: 'A', name: 'Albedo ikatan planet', unit: 'fraksi 0–1', role: 'bebas', explanation: 'Daya pantul rata-rata permukaan & awan planet (0 = hitam pekat, 1 = cermin sempurna).' },
      { symbol: 'CO₂', name: 'Konsentrasi gas rumah kaca', unit: 'ppm', role: 'bebas', explanation: 'Kadar bagian per sejuta CO₂ ekuivalen yang meningkatkan opasitas/emisivitas inframerah ε.' },
      { symbol: 'Tₑq', name: 'Suhu ekuilibrium tanpa atmosfer', unit: 'K', role: 'terikat', explanation: 'Suhu radiatif benda hitam telanjang: Tₑq = [S₀(1 − A) / (4σ)]^(1/4).' },
      { symbol: 'Tₛ', name: 'Suhu rata-rata permukaan', unit: 'K / °C', role: 'terikat', explanation: 'Suhu aktual permukaan setelah ditambah radiasi balik atmosfer rumah kaca.' },
    ],
    workedExample: {
      question:
        'Bumi menerima konstanta surya S₀ = 1361 W/m² dengan albedo rata-rata A = 0,30 (σ = 5,67 × 10⁻⁸ W/m²K⁴). Jika atmosfer Bumi memiliki emisivitas inframerah efektif ε = 0,78, hitung suhu tanpa atmosfer Tₑq dan suhu permukaan Tₛ!',
      given: ['S₀ = 1361 W/m²', 'A = 0,30', 'ε = 0,78', 'σ = 5,67 × 10⁻⁸ W/m²K⁴'],
      steps: [
        'Hitung fluks surya rata-rata yang diserap Bumi: F serap = S₀(1 − A) / 4 = 1361 × 0,70 / 4 ≈ 238,2 W/m².',
        'Hitung suhu ekuilibrium tanpa atmosfer: Tₑq = (238,2 / 5,67 × 10⁻⁸)^(1/4) = (4,20 × 10⁹)^(1/4) ≈ 254,6 K (−18,6 °C).',
        'Hitung suhu permukaan dengan atmosfer: Tₛ = Tₑq × [2 / (2 − 0,78)]^(1/4) = 254,6 × (2 / 1,22)^(1/4) = 254,6 × 1,131 ≈ 288,1 K (+15,0 °C).',
      ],
      answer: 'Tₑq ≈ 254,6 K (−18,6 °C) dan Tₛ ≈ 288,1 K (+15,0 °C)',
      physicalMeaning:
        'Efek rumah kaca alami menghangatkan Bumi sebesar ΔT ≈ +33,5 K sehingga air di samudra tetap berwujud cair, namun lonjakan CO₂ antropogenik menggeser Tₛ melewati batas keseimbangan iklim.',
    },
    glossary: [
      { term: 'Albedo (A)', definition: 'Perbandingan antara fluks radiasi elektromagnetik yang dipantulkan planet terhadap fluks total yang datang.' },
      { term: 'Suhu Ekuilibrium (Tₑq)', definition: 'Suhu teoritis planet jika dianggap sebagai bola benda hitam tanpa selimut atmosfer.' },
      { term: 'Emisivitas Inframerah (ε)', definition: 'Fraksi radiasi termal gelombang panjang dari permukaan planet yang diserap dan dipancarkan ulang oleh lapisan atmosfer.' },
      { term: 'Umpan-Balik Es-Albedo', definition: 'Siklus penguatan iklim di mana mencairnya es kutub menurunkan albedo planet sehingga permukaan makin banyak menyerap panas matahari.' },
    ],
    deepDiveContent: {
      historicalContext:
        'Joseph Fourier (1824) pertama kali menyadari bahwa atmosfer menahan panas bumi, John Tyndall (1859) mengukur penyerapan inframerah oleh gas CO₂ dan uap air, dan Svante Arrhenius (1896) menghitung kenaikan suhu permukaan akibat penggandaan CO₂.',
      derivationLatex: [
        '\\frac{S_0 (1 - A)}{4} = \\sigma T_{\\text{eq}}^4 \\implies T_{\\text{eq}} = \\left[\\frac{S_0(1-A)}{4\\sigma}\\right]^{1/4}',
        '\\sigma T_s^4 = \\sigma T_{\\text{eq}}^4 + \\frac{\\varepsilon}{2}\\sigma T_s^4 \\implies T_s = T_{\\text{eq}}\\left(\\frac{2}{2-\\varepsilon}\\right)^{1/4}',
      ],
      advancedConcept:
        'Di planet Venus, konsentrasi CO₂ mencapai 96,5% dengan tekanan 92 atm (ε mendekati 1 dalam atmosfer berlapis-banyak), memicu efek rumah kaca pelarian (runaway greenhouse) yang memanggang permukaannya hingga 737 K (464 °C).',
    },
  },

  'doppler-redshift-binary': {
    keyTakeaways: [
      'Dua bintang dalam sistem biner saling mengorbit titik pusat massa bersama (barisenter) dengan periode Hukum III Kepler P = √[a³ / (M₁ + M₂)] tahun.',
      'Bintang bermassa lebih kecil mengorbit lebih jauh dari barisenter dengan kecepatan orbit lebih besar: v₁/v₂ = M₂/M₁.',
      'Komponen kecepatan radial vᵣ = v·sin(i) menggeser garis spektrum H-α (656,28 nm) menuju biru saat mendekati Bumi dan menuju merah saat menjauhi Bumi.',
    ],
    everydayAnalogy: {
      title: 'Dua Penari Es Bergandengan Sambil Membunyikan Sirine',
      scenario:
        'Seorang penari dewasa (berat) dan seorang anak kecil (ringan) berpegangan tangan dan berputar mengelilingi titik tengah keseimbangan sambil membunyikan peluit: anak kecil berputar di lingkaran lebih lebar dan lebih cepat.',
      connection:
        'Saat masing-masing penari berputar mendekati penonton, nada peluit terdengar lebih tinggi (pergeseran biru cahaya), lalu terdengar lebih rendah saat berputar menjauh (pergeseran merah).',
    },
    formulaBreakdown: [
      { symbol: 'M₁', name: 'Massa bintang primer', unit: 'M☉', role: 'bebas', explanation: 'Menentukan posisi barisenter dan memperbesar kecepatan orbit pasangan serta total gaya gravitasi.' },
      { symbol: 'a', name: 'Jarak pisah orbit biner', unit: 'AU', role: 'bebas', explanation: 'Sumbu semi-mayor relatif antar dua bintang; jarak makin rapat menghasilkan orbit makin cepat.' },
      { symbol: 'i', name: 'Sudut inklinasi bidang orbit', unit: '°', role: 'bebas', explanation: 'Sudut kemiringan bidang orbit terhadap garis pandang Bumi; proyeksi radialnya mengikuti sin(i).' },
      { symbol: 'Δλ', name: 'Pergeseran Doppler H-α', unit: 'nm', role: 'terikat', explanation: 'Simpangan panjang gelombang maksimum garis Hidrogen 656,28 nm akibat kecepatan radial K₁.' },
    ],
    workedExample: {
      question:
        'Sistem bintang ganda memiliki massa M₁ = 2,0 M☉ dan M₂ = 1,0 M☉ pada jarak pisah a = 0,45 AU dengan inklinasi i = 90° (edge-on). Hitung periode orbit P dalam hari dan kecepatan radial maksimum bintang primer K₁!',
      given: ['M₁ = 2,0 M☉', 'M₂ = 1,0 M☉', 'a = 0,45 AU', 'i = 90° (sin 90° = 1)'],
      steps: [
        'Hitung periode Hukum III Kepler: P = √[0,45³ / (2,0 + 1,0)] = √(0,091125 / 3) ≈ 0,1743 tahun × 365,25 ≈ 63,7 hari.',
        'Hitung kelajuan orbit relatif: v rel = 29,785 × √[(2 + 1) / 0,45] ≈ 76,90 km/s.',
        'Hitung semi-amplitudo kecepatan bintang primer: K₁ = v rel × [M₂ / (M₁ + M₂)] × sin(90°) = 76,90 × (1/3) ≈ 25,63 km/s.',
      ],
      answer: 'P ≈ 63,7 hari dan K₁ ≈ 25,63 km/s (Δλ ≈ 0,0561 nm)',
      physicalMeaning:
        'Bintang sekunder yang massanya setengah primer bergerak dua kali lebih cepat (K₂ ≈ 51,27 km/s), sehingga dua set garis H-α tampak berpisah saling menjauh lalu berhimpit dua kali tiap periode.',
    },
    glossary: [
      { term: 'Barisenter', definition: 'Titik pusat massa sistem dua benda tempat kedua bintang berputar mengelilinginya secara seimbang (M₁·r₁ = M₂·r₂).' },
      { term: 'Garis Hidrogen Alfa (H-α)', definition: 'Garis spektrum khas hidrogen pada panjang gelombang diam 656,28 nm di daerah merah cahaya tampak.' },
      { term: 'Pergeseran Biru & Merah', definition: 'Pemendekan panjang gelombang tampak saat sumber cahaya mendekat (blueshift) dan pemanjangan saat menjauh (redshift).' },
      { term: 'Inklinasi Orbit (i)', definition: 'Sudut antara bidang orbit sistem bintang dan bidang langit pengamat (0° = face-on, 90° = edge-on).' },
    ],
    deepDiveContent: {
      historicalContext:
        'Edward Charles Pickering dan Antonia Maury (1889) menemukan bintang biner spektroskopik pertama (Mizar A) melalui pemisahan periodik garis spektrum pada pelat fotografi Observatorium Harvard.',
      derivationLatex: [
        'P^2 = \\frac{4\\pi^2 a^3}{G(M_1 + M_2)}, \\quad K_1 = \\frac{2\\pi a_1 \\sin i}{P}',
        '\\frac{\\Delta\\lambda}{\\lambda_0} = \\frac{v_r}{c}, \\quad \\frac{M_1}{M_2} = \\frac{K_2}{K_1}',
      ],
      advancedConcept:
        'Pada biner spektroskopik garis-ganda (SB2) yang juga mengalami gerhana (eclipsing binary, i ≈ 90°), gabungan kurva kecepatan radial dan kurva cahaya menghasilkan massa absolut dan radius kedua bintang secara eksak.',
    },
  },

  'gravitational-lensing': {
    keyTakeaways: [
      'Menurut Relativitas Umum Einstein, massa besar melengkungkan ruang-waktu sehingga berkas cahaya dari kuasar jauh ikut membelok saat melintasinya.',
      'Jika sumber, galaksi lensa, dan pengamat segaris sempurna (β = 0), bayangan cahaya melebur menjadi lingkaran bercahaya penuh yang disebut Cincin Einstein.',
      'Radius sudut Cincin Einstein θₑ sebanding dengan akar kuadrat massa lensa (√M), sehingga menjadi neraca paling presisi untuk menimbang materi gelap galaksi.',
    ],
    everydayAnalogy: {
      title: 'Melihat Lilin Melalui Alas Gelas Kaki Kristal',
      scenario:
        'Ketika Anda memandang nyala lilin kecil di kejauhan tepat melalui bagian tengah alas gelas kaki kaca tebal, nyala lilin berubah melengkung menjadi busur kembar atau cincin terang melingkar.',
      connection:
        'Kelengkungan ruang-waktu di sekitar galaksi masif membiaskan lintasan cahaya mirip kaca alas gelas yang tebalnya mengecil ke tepi, menghasilkan busur ganda atau Cincin Einstein penuh.',
    },
    formulaBreakdown: [
      { symbol: 'M', name: 'Massa galaksi lensa', unit: '×10¹² M☉', role: 'bebas', explanation: 'Massa total bintang dan materi gelap di dalam radius Einstein yang melengkungkan ruang-waktu.' },
      { symbol: 'β', name: 'Offset ketidaksegarisan sumber', unit: 'detik busur', role: 'bebas', explanation: 'Jarak sudut sumber terhadap sumbu optik lensa; β = 0 membentuk cincin simetris penuh.' },
      { symbol: 'θₑ', name: 'Radius Cincin Einstein', unit: 'detik busur', role: 'terikat', explanation: 'Skala sudut karakteristik pelensaan kuat yang membesar mengikuti √M.' },
      { symbol: 'μ', name: 'Faktor pembesaran fluks', unit: '×', role: 'terikat', explanation: 'Penguatan kecerahan total bayangan sumber latar belakang yang bertindak sebagai teleskop alami kosmik.' },
    ],
    workedExample: {
      question:
        'Sebuah galaksi lensa bermassa M = 1,0 × 10¹² M☉ terletak pada jarak Dₗ = 1,0 Gpc di depan kuasar latar belakang pada Dₛ = 2,0 Gpc (sehingga Dₗₛ = 1,0 Gpc). Hitung radius sudut Cincin Einstein θₑ dan pembesaran μ jika offset sumber β = 0,50 detik busur!',
      given: ['M = 1,0 × 10¹² M☉', 'Dₗ = 1,0 Gpc', 'Dₛ = 2,0 Gpc', 'Dₗₛ = 1,0 Gpc', 'β = 0,50″'],
      steps: [
        'Hitung radius Einstein: θₑ = 0,902 × √(M / 10¹¹) × √(Dₗₛ / (Dₗ · Dₛ)) = 0,902 × √10 × √(1 / 2) ≈ 2,02 detik busur.',
        'Hitung parameter dampak ternormalisasi: u = β / θₑ = 0,50 / 2,02 ≈ 0,248.',
        'Hitung faktor pembesaran total: μ = (u² + 2) / (u · √(u² + 4)) ≈ (0,061 + 2) / (0,248 × 2,015) ≈ 4,12×.',
      ],
      answer: 'θₑ ≈ 2,02 detik busur; pembesaran total μ ≈ 4,12×',
      physicalMeaning:
        'Galaksi lensa memperkuat cahaya kuasar latar belakang lebih dari empat kali lipat dan membelahnya menjadi dua busur melengkung berlawanan arah.',
    },
    glossary: [
      { term: 'Cincin Einstein', definition: 'Bayangan melingkar simetris sempurna dari objek jauh saat segaris tepat di belakang massa pelensa.' },
      { term: 'Geodesik Ruang-Waktu', definition: 'Lintasan terpendek yang ditempuh foton cahaya di dalam ruang-waktu yang melengkung akibat gravitasi.' },
      { term: 'Pelensaan Gravitasi Kuat', definition: 'Rezim pembelokan cahaya ekstrem yang menghasilkan bayangan ganda, busur raksasa, atau cincin penuh.' },
      { term: 'Radius Schwarzschild', definition: 'Radius batas kelengkungan gravitasi ekstrem r = 2GM/c² yang proporsional langsung terhadap massa objek.' },
    ],
    deepDiveContent: {
      historicalContext:
        'Arthur Eddington (1919) mengonfirmasi prediksi pembelokan cahaya bintang oleh Matahari saat gerhana total, lalu pada 1979 Dennis Walsh menemukan kuasar kembar pertama Q0957+561 yang meluncurkan era astronomi lensa gravitasi.',
      derivationLatex: [
        '\\hat{\\alpha} = \\frac{4GM}{c^2 b}, \\qquad \\theta_E = \\sqrt{\\frac{4GM}{c^2} \\frac{D_{LS}}{D_L D_S}}',
        '\\theta_{\\pm} = \\frac{\\beta \\pm \\sqrt{\\beta^2 + 4\\theta_E^2}}{2}, \\qquad \\mu_{\\text{tot}} = \\frac{u^2 + 2}{u\\sqrt{u^2 + 4}}',
      ],
      advancedConcept:
        'Teleskop James Webb (JWST) memanfaatkan gugus galaksi masif sebagai lensa gravitasi alami untuk mendeteksi galaksi paling redup dan tertua yang terbentuk kurang dari 300 juta tahun setelah Big Bang.',
    },
  },
};



