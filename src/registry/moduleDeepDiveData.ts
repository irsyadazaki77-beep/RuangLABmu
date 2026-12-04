export interface ModuleDeepDiveInfo {
  chapterNumber: number;
  chapterTitle: string;
  competencyLevel: 'Dasar' | 'Menengah' | 'Lanjut' | 'Olimpiade';
  commonMisconceptions: string[];
  realWorldApplications: string[];
  stepByStepGuide: string[];
  deepDiveContent?: {
    derivationLatex?: string[];
    historicalContext?: string;
    advancedConcept?: string;
  };
}

export const MODULE_DEEP_DIVE_MAP: Record<string, ModuleDeepDiveInfo> = {
  // ==========================================
  // FISIKA (10 MODUL)
  // ==========================================
  'newton-incline': {
    chapterNumber: 1,
    chapterTitle: 'Bab 1: Kinematika & Dinamika Gerak Klasik',
    competencyLevel: 'Dasar',
    commonMisconceptions: [
      'Gaya normal (N) selalu sama dengan berat benda (m·g). Faktanya: Pada bidang miring, gaya normal adalah komponen tegak lurus permukaan N = m·g·cos(θ), yang semakin mengecil saat sudut kemiringan bertambah.',
      'Benda membutuhkan gaya dorong terus-menerus agar tetap bergerak. Faktanya: Sesuai Hukum I Newton (Inersia), tanpa gaya gesek atau hambatan, benda akan terus meluncur selamanya dengan kecepatan konstan.',
    ],
    realWorldApplications: [
      'Desain tanjakan jalan raya dan jalan tol pegunungan (misal Tol Cipularang & Kelok 9) dengan sudut kemiringan terkontrol untuk mencegah selip kendaraan.',
      'Sistem sabuk konveyor pengangkut material di pabrik semen dan pelabuhan bongkar muat barang.',
      'Prinsip jalur penyelamat darurat rem blong (runaway truck ramp) berpasir di turunan curam.',
    ],
    stepByStepGuide: [
      '1. Atur sudut kemiringan bidang miring θ = 15° dan massa balok m = 4.0 kg.',
      '2. Naikkan gaya dorong luar (F) secara bertahap: 20 N, 40 N, 60 N, dan 80 N.',
      '3. Catat percepatan luncur (a) pada setiap gaya dorong dan amati bagaimana gaya gesek kinetis fk menahan gerak.',
      '4. Periksa kurva regresi percepatan vs gaya dorong; gradien garis merepresentasikan invers massa benda (1/m).',
    ],
    deepDiveContent: {
      historicalContext:
        'Sir Isaac Newton menerbitkan Philosophiae Naturalis Principia Mathematica pada tahun 1687, menyatukan pengamatan gerak Galileo dengan kalkulus diferensial untuk merumuskan hukum gerak universal.',
      derivationLatex: [
        '\\Sigma F_x = F - m g \\sin\\theta - f_k = m \\cdot a',
        '\\Sigma F_y = N - m g \\cos\\theta = 0 \\implies N = m g \\cos\\theta',
        'f_k = \\mu_k N = \\mu_k m g \\cos\\theta',
        'a = \\frac{F - m g (\\sin\\theta + \\mu_k \\cos\\theta)}{m}',
      ],
      advancedConcept:
        'Transisi Gesek Statis-Kinetis: Benda hanya akan mulai meluncur jika gaya dorong neto melebihi ambang gesek statis maksimum fs,max = μs·N.',
    },
  },

  'projectile-motion': {
    chapterNumber: 1,
    chapterTitle: 'Bab 1: Kinematika & Dinamika Gerak Klasik',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Kecepatan peluru di titik puncak lintasan bernilai nol total. Faktanya: Hanya kecepatan vertikal vy yang bernilai nol; kecepatan horizontal vx tetap ada dan konstan sebesar v0·cos(θ).',
      'Sudut tembak 45° selalu menghasilkan jarak terjauh pada semua kondisi. Faktanya: Sudut 45° optimum hanya jika elevasi awal h0 = 0. Jika diluncurkan dari tebing (h0 > 0), sudut optimum lebih kecil dari 45°.',
    ],
    realWorldApplications: [
      'Kalkulasi trajektori peluncuran roket sonda suborbital (seri RX-200/RX-320/RX-450) di Stasiun Peluncuran Roket BRIN (eks-LAPAN) Pameungpeuk, Garut.',
      'Analisis sudut tembakan bola basket (shooting arc) atlet nasional untuk mengoptimalkan persentase bola masuk.',
      'Perhitungan pancaran air meriam pemadam kebakaran (water cannon) untuk menjangkau lantai atas gedung.',
    ],
    stepByStepGuide: [
      '1. Atur kecepatan awal v₀ = 25 m/s pada ketinggian awal h₀ = 0 m.',
      '2. Ubah sudut elevasi θ berturut-turut: 15°, 30°, 45°, 60°, dan 75°.',
      '3. Buktikan bahwa pasangan sudut komplementer (misal 30° dan 60°) menghasilkan jarak jangkauan datar R yang sama.',
      '4. Uji sudut 45° untuk memverifikasi jarak jangkauan horizontal maksimum.',
    ],
    deepDiveContent: {
      historicalContext:
        'Galileo Galilei (1638) membuktikan bahwa lintasan proyektil merupakan parabola sempurna dengan mendemonstrasikan bahwa gerak horizontal (GLB) dan gerak vertikal (GLBB) saling bebas (independen).',
      derivationLatex: [
        'x(t) = v_0 \\cos\\theta \\cdot t \\implies t = \\frac{x}{v_0 \\cos\\theta}',
        'y(x) = h_0 + x \\tan\\theta - \\frac{g x^2}{2 v_0^2 \\cos^2\\theta}',
        'R = \\frac{v_0^2 \\sin(2\\theta)}{g} \\quad (\\text{saat } h_0 = 0)',
        'H_{\\max} = h_0 + \\frac{v_0^2 \\sin^2\\theta}{2g}',
      ],
      advancedConcept:
        'Persamaan sudut tembak optimum dari tebing tinggi h₀: θ opt = arcsin(1 / √(2 + 2gh₀/v₀²)).',
    },
  },

  'gravity-orbital': {
    chapterNumber: 1,
    chapterTitle: 'Bab 1: Kinematika & Dinamika Gerak Klasik',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Astronot di stasiun luar angkasa mengapung karena tidak ada gravitasi. Faktanya: Gravitasi di orbit rendah Bumi (~400 km) masih sekitar 90% gravitasi permukaan; astronot mengapung karena stasiun dan seisinya sedang jatuh bebas bersama mengitari Bumi.',
      'Kecepatan lepas bergantung pada bobot wahana roket. Faktanya: Kecepatan lepas v lepas = √(2GM/R) hanya ditentukan oleh massa dan radius benda langit sentral, sama sekali tidak bergantung pada massa wahana.',
    ],
    realWorldApplications: [
      'Penentuan kecepatan peluncuran Satelit Republik Indonesia (SATRIA-1) menuju orbit geostasioner (GEO 36.000 km).',
      'Manuver bantuan gravitasi (gravity assist / slingshot) pada wahana penjelajah antariksa antarplanet.',
      'Penentuan batas radius horizon peristiwa (Schwarzschild) pada lubang hitam astrofisika.',
    ],
    stepByStepGuide: [
      '1. Pilih planet Bumi (M = 5.97 × 10²⁴ kg, R = 6.37 × 10³ km).',
      '2. Amati kecepatan orbit lingkaran v orbit (~7.91 km/s) dan kecepatan lepas v lepas (~11.18 km/s).',
      '3. Buktikan secara matematis bahwa rasio v lepas / v orbit selalu bernilai tepat √2 ≈ 1.414.',
      '4. Ganti parameter massa benda sentral ke Jupiter untuk mengamati lonjakan kecepatan lepas hingga > 59 km/s.',
    ],
  },

  'pendulum-harmonic': {
    chapterNumber: 2,
    chapterTitle: 'Bab 2: Getaran Harmonik, Elastisitas & Dinamika Fluida',
    competencyLevel: 'Dasar',
    commonMisconceptions: [
      'Beban yang lebih berat membuat bandul mengayun lebih cepat. Faktanya: Massa beban sama sekali tidak memengaruhi periode ayunan bandul sederhana (T = 2π√(L/g)). Hanya panjang tali dan gravitasi yang menentukannya.',
      'Rumus T = 2π√(L/g) berlaku mutlak untuk sudut berapa pun. Faktanya: Rumus ini adalah hampiran sudut kecil (θ ≤ 15° di mana sin θ ≈ θ). Untuk sudut besar, waktu ayunan memanjang mengikuti koreksi Legendre.',
    ],
    realWorldApplications: [
      'Mekanisme jam dinding bandul mekanik kuno yang menjaga presisi waktu dengan ayunan isokronik.',
      'Peredam massa tertala (Tuned Mass Damper) seperti bandul baja 660 ton pada gedung pencakar langit Taipei 101 untuk meredam goyangan gempa dan angin badai.',
      'Gravimeter geofisika eksplorasi minyak bumi untuk memetakan variasi gravitasi lokal di bawah tanah.',
    ],
    stepByStepGuide: [
      '1. Atur panjang tali L = 1.0 m dan sudut simpangan kecil θ = 10°.',
      '2. Variasikan massa beban dari 0.05 kg hingga 0.5 kg, lalu buktikan bahwa periode ayunan T tetap konstan ~2.00 detik.',
      '3. Variasikan panjang tali L dari 0.25 m hingga 1.5 m, lalu catat waktu 10 kali ayunan penuh.',
      '4. Plot grafik T² terhadap L; kemiringan garis regresi bernilai 4π²/g sehingga nilai gravitasi lokal dapat dihitung presisi.',
    ],
  },

  'spring-hooke': {
    chapterNumber: 2,
    chapterTitle: 'Bab 2: Getaran Harmonik, Elastisitas & Dinamika Fluida',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Pegas yang lebih kaku berosilasi lebih lambat. Faktanya: Pegas kaku memiliki konstanta k besar sehingga gaya pemulihnya lebih kuat dan frekuensi osilasinya justru jauh lebih tinggi (periode T berbanding terbalik dengan √k).',
      'Gaya pemulih pegas selalu searah dengan tarikan beban. Faktanya: Sesuai tanda minus pada F = -k·Δx, gaya pemulih selalu berlawanan arah dengan simpangan untuk mengembalikan benda ke posisi seimbang.',
    ],
    realWorldApplications: [
      'Sistem suspensi per keong (coil spring) dan peredam kejut (shock absorber) pada sepeda motor dan mobil di jalan bergelombang.',
      'Timbangan pegas gantung di pasar tradisional dan dinamometer laboratorium sains.',
      'Mekanisme pegas katup pada mesin pembakaran dalam silinder otomotif.',
    ],
    stepByStepGuide: [
      '1. Pasang pegas dengan konstanta k = 100 N/m.',
      '2. Gantungkan massa m = 0.5 kg, lalu variasikan simpangan awal dari 0.05 m hingga 0.3 m.',
      '3. Amati bahwa periode osilasi alami T tidak terpengaruh oleh besarnya amplitudo simpangan.',
      '4. Tambahkan massa beban secara bertahap dan buktikan hubungan kuadrat T² sebanding dengan massa m.',
    ],
  },

  'stokes-viscosity': {
    chapterNumber: 2,
    chapterTitle: 'Bab 2: Getaran Harmonik, Elastisitas & Dinamika Fluida',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Benda yang jatuh dalam zat cair akan dipercepat terus-menerus tanpa batas. Faktanya: Benda akan mencapai kecepatan terminal konstan ketika gaya berat ke bawah diimbangi sempurna oleh gaya apung Archimedes dan gaya gesek kental Stokes ke atas.',
      'Viskositas cairan sama dengan massa jenisnya. Faktanya: Viskositas adalah hambatan geser gesekan molekuler fluida, sedangkan massa jenis adalah kerapatan massa per volume. Minyak pelumas memiliki massa jenis lebih rendah dari air, namun viskositasnya jauh lebih tinggi.',
    ],
    realWorldApplications: [
      'Penentuan spesifikasi grade oli mesin kendaraan (SAE 10W-40 vs SAE 20W-50) untuk perlindungan gesekan piston pada suhu ekstrem.',
      'Industri pengolahan minyak kelapa sawit mentah (Crude Palm Oil / CPO) di Sumatera dan Kalimantan.',
      'Uji Laju Endap Darah (LED) pada laboratorium diagnostik medis untuk mendeteksi peradangan dalam tubuh.',
    ],
    stepByStepGuide: [
      '1. Isi tabung dengan gliserol murni (viskositas η = 0.95 Pa·s).',
      '2. Jatuhkan kelereng baja dengan jari-jari r = 3 mm, 5 mm, dan 8 mm.',
      '3. Catat waktu tempuh dan buktikan bahwa kecepatan terminal vt berbanding lurus dengan kuadrat jari-jari bola (r²).',
      '4. Periksa Bilangan Reynolds Re < 1 untuk memvalidasi bahwa rezim aliran laminar Stokes terpenuhi.',
    ],
  },

  'collision-momentum': {
    chapterNumber: 3,
    chapterTitle: 'Bab 3: Momentum, Kelistrikan, Optika & Fisika Kuantum',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Energi kinetik selalu kekal pada setiap peristiwa tabrakan. Faktanya: Energi kinetik hanya kekal pada tumbukan lenting sempurna (e = 1). Pada tumbukan tidak lenting sama sekali (e = 0), sebagian energi kinetik terdisipasi menjadi energi termal (panas), deformasi bodi, dan gelombang suara.',
      'Benda yang diam tidak memiliki inersia. Faktanya: Benda diam memiliki inersia yang menolak perubahan gerak; semakin besar massanya, semakin besar momentum yang harus ditransfer oleh benda penabrak.',
    ],
    realWorldApplications: [
      'Zona benturan remuk (crumple zone) dan kantung udara (airbag) pada mobil modern untuk memperpanjang waktu impuls dan mereduksi gaya benturan fatal.',
      'Dinamika pukulan bola biliar dan ayunan bandul momentum Newton Cradle.',
      'Mekanisme pemancangan tiang paku bumi pada konstruksi jembatan dan gedung bertingkat.',
    ],
    stepByStepGuide: [
      '1. Atur massa troli 1 (m1 = 2 kg, v1 = 4 m/s) dan troli 2 (m2 = 2 kg, diam).',
      '2. Set koefisien restitusi e = 1.0 (lenting sempurna) dan amati transfer kecepatan total.',
      '3. Ubah koefisien restitusi e = 0.0 (tidak lenting sama sekali) dan buktikan kedua troli menyatu meluncur bersama dengan kecepatan akhir v = 2.0 m/s.',
      '4. Hitung disipasi energi kinetik sistem (ΔEk) pada variasi elastisitas tumbukan.',
    ],
  },

  'ohm-wheatstone': {
    chapterNumber: 3,
    chapterTitle: 'Bab 3: Momentum, Kelistrikan, Optika & Fisika Kuantum',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Arus listrik habis dikonsumsi oleh lampu dalam rangkaian. Faktanya: Muatan listrik bersifat kekal (Hukum I Kirchhoff); laju elektron yang masuk ke lampu persis sama dengan yang keluar. Yang diserap lampu adalah energi potensial listrik (tegangan), bukan elektronnya.',
      'Voltmeter dirangkai seri dengan beban. Faktanya: Voltmeter memiliki resistansi internal sangat tinggi dan wajib dirangkai paralel; amperemeter memiliki resistansi mendekati nol dan dirangkai seri.',
    ],
    realWorldApplications: [
      'Sensor regangan jembatan (strain gauge) berbasis jembatan Wheatstone untuk memonitor integritas struktur jembatan bentang panjang.',
      'Termometer resistansi platina presisi (RTD PT100) pada tangki reaktor industri kimia.',
      'Sensor gas semikonduktor pada detektor kebocoran tabung LPG rumah tangga.',
    ],
    stepByStepGuide: [
      '1. Rangkai jembatan Wheatstone dengan R1 = 100 Ω, R2 = 200 Ω, dan resistor uji Rx = 300 Ω.',
      '2. Geser nilai resistor variabel R3 secara perlahan menuju 150 Ω.',
      '3. Amati indikator galvanometer hingga beda potensial jembatan VG tepat mencapai 0.0 mV (kondisi seimbang).',
      '4. Buktikan bahwa nilai Rx terhitung tepat sama dengan R3 × (R2 / R1) = 150 × (200 / 100) = 300 Ω.',
    ],
  },

  'optics-young-slit': {
    chapterNumber: 3,
    chapterTitle: 'Bab 3: Momentum, Kelistrikan, Optika & Fisika Kuantum',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Cahaya yang melewati dua celah sempit hanya menghasilkan dua garis bayangan di layar. Faktanya: Gelombang cahaya dari kedua celah mengalami difraksi lenturan dan berinterferensi menghasilkan puluhan pita garis terang dan gelap bergantian.',
      'Pita gelap terbentuk karena partikel foton saling menghancurkan secara fisik. Faktanya: Pita gelap adalah peristiwa interferensi destruktif akibat selisih fase 180° (beda lintasan setengah panjang gelombang).',
    ],
    realWorldApplications: [
      'Lapisan tipis anti-silau (anti-reflective coating) pada lensa kacamata dan kamera DSLR profesional.',
      'Spektrometer kisi difraksi astronomi untuk menganalisis komposisi unsur kimia atmosfer bintang.',
      'Perekaman keamanan hologram pada uang kertas Rupiah emisi terbaru dan paspor RI.',
    ],
    stepByStepGuide: [
      '1. Nyalakan sumber laser merah (λ = 650 nm) dengan jarak celah d = 0.25 mm dan jarak layar L = 1.5 m.',
      '2. Amati pola pita terang-gelap di layar dan ukur jarak antar-pita terang Δy (~3.9 mm).',
      '3. Ganti sumber laser ke warna hijau (λ = 532 nm) dan amati bahwa pita terang merapat karena panjang gelombangnya lebih pendek.',
      '4. Periksa korelasi linear antara jarak layar L dan jarak antar-terang Δy.',
    ],
  },

  'photoelectric-planck': {
    chapterNumber: 3,
    chapterTitle: 'Bab 3: Momentum, Kelistrikan, Optika & Fisika Kuantum',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Menaikkan intensitas cahaya redup akan meningkatkan energi kinetik elektron yang lepas. Faktanya: Teori gelombang klasik gagal di sini! Menambah intensitas hanya memperbanyak jumlah foton (arus listrik), tetapi energi kinetik per elektron hanya ditentukan oleh frekuensi atau panjang gelombang foton.',
      'Cahaya merah yang sangat terang mampu melepaskan elektron jika disorot berjam-jam. Faktanya: Jika frekuensi foton berada di bawah frekuensi ambang f0 (hf < W0), tidak ada satu pun elektron yang terlepas berapa pun terangnya cahaya tersebut.',
    ],
    realWorldApplications: [
      'Panel surya fotovoltaik pembangkit listrik tenaga surya (PLTS Terapung Cirata Jawa Barat).',
      'Sensor kamera penglihatan malam (night vision goggles) dan sensor fotodioda sensorik.',
      'Sensor keselamatan pintu lift otomatis dan pemindai barcode optik retail.',
    ],
    stepByStepGuide: [
      '1. Pilih katoda Cesium dengan fungsi kerja W0 = 2.14 eV.',
      '2. Sorotkan cahaya merah (λ = 650 nm, E = 1.91 eV) dan buktikan tidak ada elektron foto yang terlepas.',
      '3. Pendekkan panjang gelombang ke warna violet (λ = 400 nm, E = 3.10 eV) dan amati terbentuknya elektron foto dengan potensial henti V0 = 0.96 V.',
      '4. Plot kurva potensial henti V0 terhadap frekuensi f untuk mengukur nilai konstanta Planck h.',
    ],
  },

  // ==========================================
  // KIMIA (6 MODUL)
  // ==========================================
  'thermo-calorimetry': {
    chapterNumber: 4,
    chapterTitle: 'Bab 4: Termodinamika & Kinetika Reaksi Kimia',
    competencyLevel: 'Dasar',
    commonMisconceptions: [
      'Suhu dan kalor adalah besaran fisik yang identik. Faktanya: Suhu adalah ukuran energi kinetik rata-rata partikel zat (°C atau K), sedangkan kalor adalah perpindahan energi termal (Joule) akibat perbedaan suhu.',
      'Reaksi eksotermik menyerap panas karena terasa panas di tangan. Faktanya: Reaksi melepaskan kalor ke lingkungan; tangan kita terasa hangat karena kalor dari larutan berpindah mengalir ke kulit kita (ΔH bertanda negatif).',
    ],
    realWorldApplications: [
      'Kalorimeter bom di industri pangan untuk menentukan nilai kalori energi pada label informasi nilai gizi BPOM.',
      'Kompres dingin instan (cold pack ammonium nitrat endotermik) dan kantung penghangat darurat (heat pack eksotermik).',
      'Perhitungan efisiensi bahan bakar minyak bumi dan gas alam di kilang pengolahan Pertamina.',
    ],
    stepByStepGuide: [
      '1. Masukkan 125 mL HCl 1.0 M dan 125 mL NaOH 1.0 M ke dalam kalorimeter pada suhu awal 25.0°C.',
      '2. Nyalakan pengaduk magnetik pada 240 RPM untuk menjamin homogenitas campuran.',
      '3. Catat kenaikan suhu puncak ΔT (~6.85°C).',
      '4. Hitung kalor reaksi q = m·c·ΔT dan buktikan entalpi netralisasi molar standar ΔH ≈ -57.3 kJ/mol.',
    ],
  },

  'ideal-gas-boyle': {
    chapterNumber: 4,
    chapterTitle: 'Bab 4: Termodinamika & Kinetika Reaksi Kimia',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Gas ideal benar-benar berwujud nyata di alam semesta. Faktanya: Gas ideal adalah model pendekatan teoritis di mana gaya tarik antarmolekul dan volume partikel diabaikan; gas nyata mendekati sifat ideal pada tekanan rendah dan suhu tinggi.',
      'Menekan gas secara cepat suhunya selalu konstan. Faktanya: Penekanan cepat berlangsung secara adiabatik (tanpa waktu pertukaran kalor Q = 0) sehingga kerja kompresi langsung meningkatkan suhu gas secara tajam.',
    ],
    realWorldApplications: [
      'Prinsip kerja pompa ban sepeda dan kompresor tabung udara penyelam (scuba diving).',
      'Mesin diesel kendaraan yang menyalakan bahan bakar solar melalui panas kompresi udara murni tanpa busi.',
      'Sistem penyimpanan gas bertekanan tinggi pada tabung oksigen medis rumah sakit dan tabung elpiji.',
    ],
    stepByStepGuide: [
      '1. Atur jumlah mol gas n = 1.0 mol pada suhu T = 300 K.',
      '2. Pada mode Isotermal, ubah volume silinder dari 20 L, 15 L, 10 L, hingga 5 L.',
      '3. Amati kurva hiperbolik tekanan P vs volume V sesuai Hukum Boyle (P ∝ 1/V).',
      '4. Beralih ke mode Adiabatik dan amati tekanan naik jauh lebih curam akibat eksponen adiabatik γ = 1.4.',
    ],
  },

  'reaction-kinetics-arrhenius': {
    chapterNumber: 4,
    chapterTitle: 'Bab 4: Termodinamika & Kinetika Reaksi Kimia',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Semua tumbukan antarmolekul pasti menghasilkan reaksi kimia baru. Faktanya: Hanya tumbukan efektif yang menghasilkan reaksi, yakni tumbukan dengan orientasi geometri yang tepat dan energi kinetik melampaui energi aktivasi (E ≥ Ea).',
      'Katalis mempercepat reaksi dengan cara menambah energi molekul pereaksi. Faktanya: Katalis tidak menambah energi, melainkan menyediakan rute mekanisme reaksi alternatif dengan energi aktivasi yang jauh lebih rendah.',
    ],
    realWorldApplications: [
      'Penyimpanan bahan pangan di lemari es (freezer) untuk memperlambat laju reaksi biokimia pembusukan bakteri.',
      'Penggunaan konverter katalitik logam platina pada knalpot kendaraan untuk mereduksi gas buang beracun CO dan NOx.',
      'Sintesis pupuk urea amonia skala besar pada industri pupuk nasional dengan proses Haber-Bosch berkatalis besi.',
    ],
    stepByStepGuide: [
      '1. Atur konsentrasi reaktan [A] = 0.8 M dan energi aktivasi Ea = 52 kJ/mol.',
      '2. Catat laju reaksi pada variasi suhu: 20°C, 30°C, 40°C, 50°C, dan 60°C.',
      '3. Amati bagaimana waktu paruh reaksi (t½) menyusut eksponensial seiring peningkatan suhu.',
      '4. Plot kurva ln(k) vs 1/T untuk membuktikan gradien garis lurus bernilai -Ea / R.',
    ],
  },

  'acid-base-titration': {
    chapterNumber: 5,
    chapterTitle: 'Bab 5: Larutan, Titrasi Volumetri & Elektrokimia Modern',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Titik ekuivalen selalu berada tepat pada pH 7 untuk semua jenis titrasi. Faktanya: pH 7 hanya terjadi pada titrasi asam kuat dengan basa kuat. Pada titrasi asam lemah dengan basa kuat, hidrolisis garam menghasilkan titik ekuivalen pada pH basa (> 7).',
      'Titik akhir titrasi persis sama dengan titik ekuivalen. Faktanya: Titik ekuivalen adalah kondisi stoikiometri mol H+ tepat bereaksi habis dengan mol OH-, sedangkan titik akhir titrasi adalah momen saat indikator visual berubah warna.',
    ],
    realWorldApplications: [
      'Standardisasi kadar keasaman cuka makan dapur di industri pangan olahan nusantara.',
      'Pemantauan baku mutu pH air limbah industri tekstil sebelum dibuang ke aliran sungai.',
      'Uji kendali mutu penetralan asam lambung pada sediaan obat antasida di industri farmasi.',
    ],
    stepByStepGuide: [
      '1. Isi buret dengan titran NaOH 0.25 M dan Erlenmeyer dengan 25 mL analit HCl 0.20 M.',
      '2. Teteskan titran bertahap: 5 mL, 10 mL, 15 mL, 19 mL, dan 20 mL.',
      '3. Amati lonjakan tajam kurva pH sigmoidal tepat mencapai pH netral 7.00 saat volume NaOH = 20.0 mL.',
      '4. Tambahkan sedikit kelebihan titran (21 mL) dan amati pH langsung melonjak tinggi ke suasana basa pekat.',
    ],
  },

  'redox-electrochemistry': {
    chapterNumber: 5,
    chapterTitle: 'Bab 5: Larutan, Titrasi Volumetri & Elektrokimia Modern',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Elektron mengalir menyeberangi jembatan garam di dalam larutan cair. Faktanya: Elektron hanya mengalir melalui kawat konduktor logam eksternal; jembatan garam menghantarkan ion kation dan anion untuk menetralkan penumpukan muatan.',
      'Tegangan baterai selalu konstan 1.10 V selama digunakan sampai habis. Faktanya: Menurut Persamaan Nernst, seiring menumpuknya ion anoda dan menipisnya ion katoda, potensial sel terukur perlahan menurun hingga nol volt.',
    ],
    realWorldApplications: [
      'Hilirisasi industri baterai sekunder Lithium-Ion dan sel nikel untuk kendaraan listrik nasional di Morowali.',
      'Pencegahan korosi pipa baja minyak bawah laut menggunakan sistem proteksi katodik anoda korban (sacrificial anode).',
      'Pelapisan logam krom dan emas (electroplating) untuk proteksi karat dan estetika perhiasan.',
    ],
    stepByStepGuide: [
      '1. Siapkan sel Daniell Zn/Cu dengan konsentrasi awal [Zn²⁺] = 1.0 M dan [Cu²⁺] = 1.0 M.',
      '2. Baca tegangan sel standar E° = 1.100 V pada voltmeter digital.',
      '3. Encerkan konsentrasi anoda [Zn²⁺] menjadi 0.01 M dan amati potensial sel terukur naik menjadi ~1.159 V.',
      '4. Buktikan keabsahan Persamaan Nernst E = E° - (0.0592/2)·log([Zn²⁺]/[Cu²⁺]).',
    ],
  },

  'spectrophotometry-beer': {
    chapterNumber: 5,
    chapterTitle: 'Bab 5: Larutan, Titrasi Volumetri & Elektrokimia Modern',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Absorbansi dan transmitansi berbanding lurus secara linier. Faktanya: Hubungannya adalah logaritmik terbalik A = -log10(T). Larutan yang meneruskan 10% cahaya memiliki absorbansi 1.0; meneruskan 1% cahaya memiliki absorbansi 2.0.',
      'Hukum Lambert-Beer berlaku tanpa batas untuk konsentrasi pekat berapa pun. Faktanya: Pada larutan pekat (> 0.01 M), jarak antarmolekul yang terlalu rapat memicu deviasi negatif akibat interaksi medan elektrostatik.',
    ],
    realWorldApplications: [
      'Uji laboratorium BPOM untuk mendeteksi zat pewarna berbahaya terlarang (Rhodamin-B) pada pangan olahan.',
      'Pengukuran kadar hemoglobin dan bilirubin pada uji laboratorium darah klinis rumah sakit.',
      'Analisis pencemaran logam berat terlarut pada air danau dan muara sungai.',
    ],
    stepByStepGuide: [
      '1. Atur panjang gelombang spektrofotometer pada puncak serapan analit λ = 525 nm.',
      '2. Gunakan kuvet kuarsa standar dengan panjang lintasan optik b = 1.0 cm.',
      '3. Uji deret konsentrasi analit dari 0.02 mM hingga 0.20 mM.',
      '4. Buktikan linearitas kurva kalibrasi absorbansi A terhadap konsentrasi c (A = ε·b·c).',
    ],
  },

  // ==========================================
  // BIOLOGI (7 MODUL)
  // ==========================================
  'photosynthesis-ingenhousz': {
    chapterNumber: 6,
    chapterTitle: 'Bab 6: Fisiologi Sel, Enzimologi & Ekologi Kuantitatif',
    competencyLevel: 'Dasar',
    commonMisconceptions: [
      'Tumbuhan hanya berfotosintesis dan tidak melakukan respirasi seluler. Faktanya: Sel tumbuhan bernapas sepanjang waktu (24 jam) menyerap O2 dan melepas CO2; fotosintesis hanya berlangsung saat ada cahaya dan laju O2 yang dihasilkan jauh melampaui konsumsi respirasinya.',
      'Cahaya hijau adalah cahaya paling efektif untuk fotosintesis karena daun berwarna hijau. Faktanya: Daun tampak hijau justru karena klorofil memantulkan warna hijau! Fotosintesis paling aktif pada cahaya biru (~435 nm) dan merah (~660 nm).',
    ],
    realWorldApplications: [
      'Pengaturan lampu LED tumbuh (grow lights) spektrum biru-merah pada pertanian modern perkotaan (urban vertical farming).',
      'Kultivasi mikroalga Spirulina sebagai penyerap emisi karbon pembangkit listrik.',
      'Optimalisasi suplai oksigen biologis pada akuarium aquascape tanaman air tawar.',
    ],
    stepByStepGuide: [
      '1. Rangkai tanaman air Hydrilla di bawah corong terbalik dalam beker berisi air bersih.',
      '2. Nyalakan sumber cahaya dengan intensitas 1200 lux pada spektrum merah (λ = 660 nm).',
      '3. Tambahkan 2.5 g/L serbuk NaHCO3 sebagai donor CO2 terlarut dan amati pelepasan gelembung oksigen.',
      '4. Ganti filter cahaya ke warna hijau (λ = 530 nm) dan saksikan laju pelepasan gelembung anjlok drastis.',
    ],
  },

  'enzyme-catalase': {
    chapterNumber: 6,
    chapterTitle: 'Bab 6: Fisiologi Sel, Enzimologi & Ekologi Kuantitatif',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Semakin tinggi suhu pemanasan, enzim akan bekerja semakin cepat tanpa batas. Faktanya: Aktivitas enzim hanya meningkat hingga suhu optimum (~37°C); suhu di atas 45°C merusak ikatan hidrogen struktur tersier protein (denaturasi permanen).',
      'Enzim habis bereaksi bersama substratnya. Faktanya: Enzim adalah biokatalisator yang tidak berubah di akhir reaksi dan dapat digunakan kembali untuk menguraikan molekul substrat berikutnya.',
    ],
    realWorldApplications: [
      'Penetralan senyawa racun hidrogen peroksida sisa metabolisme oleh sel organ hati mamalia.',
      'Pemanfaatan enzim papain dari getah pepaya untuk melunakkan serat daging masakan tradisional.',
      'Formulasi deterjen enzimatik pencuci pakaian yang efektif merontokkan noda darah pada air dingin.',
    ],
    stepByStepGuide: [
      '1. Masukkan ekstrak hati ayam yang kaya enzim katalase ke dalam tabung reaksi pada suhu 37°C.',
      '2. Tambahkan substrat H2O2 10 mM pada suasana pH netral 7.0.',
      '3. Amati lonjakan kolom busa gelembung oksigen dan lakukan uji bara api menyala.',
      '4. Didihkan ekstrak enzim di atas 65°C sebelum ditetesi H2O2, lalu buktikan tidak ada busa yang terbentuk akibat denaturasi termal.',
    ],
  },

  'osmosis-plasmolysis': {
    chapterNumber: 6,
    chapterTitle: 'Bab 6: Fisiologi Sel, Enzimologi & Ekologi Kuantitatif',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Pada larutan isotonik, molekul air berhenti bergerak melintasi membran sel. Faktanya: Molekul air tetap bergerak bebas melintasi membran ke dua arah, namun laju air masuk sama dengan laju air keluar (kesetimbangan dinamis).',
      'Dinding sel tumbuhan mengempis dan kolaps saat berada di larutan gula pekat. Faktanya: Dinding selulosa kaku dan mempertahankan bentuk luar sel; yang menyusut dan terlepas adalah membran plasma sitoplasma di dalamnya (plasmolisis).',
    ],
    realWorldApplications: [
      'Metode pengawetan ikan asin dan manisan buah tradisional dengan menciptakan lingkungan hipertonik pembunuh bakteri.',
      'Teknologi desalinasi air laut menjadi air minum Reverse Osmosis (RO) di pulau-pulau 3T kepulauan nusantara.',
      'Pemberian infus cairan natrium klorida fisiologis 0.9% (isotonik) bagi pasien dehidrasi di rumah sakit.',
    ],
    stepByStepGuide: [
      '1. Potong silinder umbi kentang dengan massa awal m0 = 2.5 gram.',
      '2. Rendam ke dalam deret larutan sukrosa murni: 0.0 M (aquades), 0.2 M, 0.4 M, 0.6 M, dan 0.8 M.',
      '3. Setelah 30 menit, timbang kembali massa akhir masing-masing jaringan kentang.',
      '4. Tentukan konsentrasi larutan isotonik sel kentang pada titik potong kurva perubahan massa Δm = 0% (~0.28 M).',
    ],
  },

  'predator-prey-dynamics': {
    chapterNumber: 6,
    chapterTitle: 'Bab 6: Fisiologi Sel, Enzimologi & Ekologi Kuantitatif',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Populasi predator dan mangsa selalu berjumlah tetap di alam bebas. Faktanya: Populasi keduanya berosilasi membentuk kurva siklik bergelombang, di mana puncak populasi predator selalu tertinggal seperempat fase di belakang mangsa.',
      'Predator merupakan musuh yang harus dibasmi demi melindungi populasi mangsa. Faktanya: Predator adalah pengendali vital keseimbangan ekosistem; tanpa pemangsa, mangsa mengalami ledakan populasi yang menghabiskan vegetasi dan memicu kepunahan massal.',
    ],
    realWorldApplications: [
      'Pengendalian hama biologis terpadu menggunakan burung hantu Tyto alba untuk menekan hama tikus di perkebunan sawit.',
      'Pengaturan kuota tangkap perikanan laut lestari di Wilayah Pengelolaan Perikanan (WPP) Indonesia.',
      'Program konservasi pelestarian habitat harimau sumatera dan banteng jawa di taman nasional.',
    ],
    stepByStepGuide: [
      '1. Atur populasi awal mangsa x = 40 individu dan predator y = 9 individu.',
      '2. Amati siklus osilasi kurva waktu: saat mangsa bertambah, predator menyusul naik.',
      '3. Amati potret ruang fase (phase-portrait) tertutup yang membuktikan invarian energi ekologis H(x,y).',
      '4. Uji titik ekuilibrium koeksistensi x* = γ/δ dan y* = α/β.',
    ],
  },

  'anatomy-cardiovascular-heart': {
    chapterNumber: 7,
    chapterTitle: 'Bab 7: Anatomi Manusia 3D & Sistem Fisiologi Organ',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Darah manusia berwarna biru saat berada di dalam pembuluh vena. Faktanya: Darah manusia selalu berwarna merah; darah kaya oksigen berwarna merah terang cerah dan miskin oksigen berwarna merah tua pekat. Tampak kebiruan di kulit hanya akibat hambatan refraksi optik kulit.',
      'Jantung terletak sepenuhnya di rongga dada sebelah kiri. Faktanya: Jantung berada di tengah rongga dada (mediastinum) di antara kedua paru-paru, dengan apeks puncak bawahnya miring ke arah kiri.',
    ],
    realWorldApplications: [
      'Pencegahan serangan jantung koroner dan stroke melalui deteksi dini penimbunan plak aterosklerosis pembuluh darah.',
      'Pemeriksaan elektrokardiogram (EKG 12-lead) oleh dokter spesialis jantung untuk mendiagnosis aritmia dan iskemia.',
      'Pengukuran tekanan darah rutin menggunakan tensimeter digital di Posyandu dan fasilitas kesehatan primer.',
    ],
    stepByStepGuide: [
      '1. Buka model anatomi 3D jantung berdetak dan kenali 4 ruang jantung serta katup atrioventrikular.',
      '2. Atur denyut jantung HR = 72 bpm dan amati sinkronisasi gelombang EKG P-QRS-T terhadap kontraksi bilik jantung.',
      '3. Perkecil radius pembuluh (r/r0 = 0.6) untuk mensimulasikan aterosklerosis dan amati lonjakan resistensi vaskular (Hukum Poiseuille R ∝ 1/r⁴).',
      '4. Hitung Curah Jantung CO = (HR × SV) / 1000.',
    ],
  },

  'anatomy-respiratory-lungs': {
    chapterNumber: 7,
    chapterTitle: 'Bab 7: Anatomi Manusia 3D & Sistem Fisiologi Organ',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Paru-paru memiliki jaringan otot sendiri yang aktif memompa udara. Faktanya: Paru-paru tidak memiliki otot rangka; udara mengalir masuk karena kontraksi otot diafragma dan otot antartulang rusuk yang memperbesar rongga dada (Hukum Boyle).',
      'Di puncak gunung tinggi persentase oksigen di udara turun di bawah 21%. Faktanya: Fraksi oksigen di udara tetap konstan ~20.9% di mana pun; yang turun drastis adalah tekanan total atmosfer barometrik sehingga tekanan parsial pendorong difusi oksigen ke darah anjlok.',
    ],
    realWorldApplications: [
      'Pengaturan parameter mesin ventilator mekanik pernapasan di ruang Intensive Care Unit (ICU) rumah sakit.',
      'Protokol aklimatisasi pendaki gunung di Puncak Cartenz Papua (4.884 mdpl) untuk mencegah edema paru akut.',
      'Terapi inhaler bronkodilator untuk meredakan penyempitan jalan napas pada pasien asma bronkial.',
    ],
    stepByStepGuide: [
      '1. Amati gerakan mendatar kubah diafragma saat fase inspirasi pada model toraks 3D.',
      '2. Naikkan ketinggian tempat dari 0 mdpl ke 4500 mdpl dan perhatikan bagaimana tekanan parsial oksigen PAO2 turun.',
      '3. Amati kurva saturasi oksihemoglobin Hill sigmoid di mana SpO2 turun di bawah 85% memicu refleks napas cepat.',
      '4. Naikkan resistensi jalan napas untuk mensimulasikan serangan asma dan amati penyusutan Volume Tidal (TV).',
    ],
  },

  'anatomy-neural-synapse': {
    chapterNumber: 7,
    chapterTitle: 'Bab 7: Anatomi Manusia 3D & Sistem Fisiologi Organ',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Sinyal saraf merambat seperti aliran elektron pada kawat tembaga kabel listrik. Faktanya: Impuls saraf adalah peristiwa elektrokimiawi biologis berupa pertukaran ion natrium dan kalium melintasi membran sel melalui kanal berpintu tegangan.',
      'Rangsangan yang lebih kuat menghasilkan lonjakan voltase potensial aksi yang lebih tinggi. Faktanya: Menurut Hukum All-or-None, amplitudo potensial aksi selalu sama tinggi (+30 mV) begitu ambang batas -55 mV terlewati; stimulus kuat hanya menaikkan frekuensi tembakan impuls per detik.',
    ],
    realWorldApplications: [
      'Mekanisme kerja obat anestesi lokal (seperti lidokain) yang memblokir kanal Na+ berpintu tegangan sehingga impuls nyeri tidak sampai ke otak.',
      'Pemahaman patofisiologi penyakit Multiple Sclerosis yang merusak selubung mielin sehingga konduksi saraf melambat.',
      'Pengembangan teknologi prostetik lengan robotik bionik yang dikendalikan oleh sinyal saraf motorik.',
    ],
    stepByStepGuide: [
      '1. Berikan stimulus sub-ambang (-60 mV) dan amati bahwa potensial aksi gagal terbentuk.',
      '2. Naikkan stimulus melampaui ambang batas (-40 mV) dan amati lonjakan depolarisasi eksplosif menuju +30 mV.',
      '3. Ubah ketebalan selubung mielin dari 0% ke 100% dan amati peningkatan kecepatan konduksi saltatorik dari 2 m/s ke > 100 m/s.',
      '4. Amati eksositosis pelepasan neurotransmiter di celah sinapsis saat impuls mencapai ujung akson.',
    ],
  },

  // ==========================================
  // ASTRONOMI (5 MODUL)
  // ==========================================
  'solar-kepler': {
    chapterNumber: 8,
    chapterTitle: 'Bab 8: Astrofisika Observasional & Kosmologi Modern',
    competencyLevel: 'Dasar',
    commonMisconceptions: [
      'Orbit planet berbentuk lingkaran bulat sempurna dengan Matahari di tengahnya. Faktanya: Sesuai Hukum I Kepler, orbit planet adalah elips dengan Matahari terletak di salah satu dari dua titik fokusnya.',
      'Planet meluncur dengan kecepatan tetap sepanjang tahun. Faktanya: Sesuai Hukum II Kepler, planet bergerak paling cepat saat berada di titik terdekat dengan Matahari (perihelion) dan paling lambat di titik terjauh (aphelion).',
    ],
    realWorldApplications: [
      'Kalkulasi orbit transfer Hohmann untuk mengarahkan wahana antariksa dari Bumi menuju planet Mars dengan efisiensi bahan bakar maksimal.',
      'Penentuan posisi presisi satelit navigasi GPS dan satelit komunikasi geostasioner orbit Bumi.',
      'Prediksi waktu kejadian gerhana matahari dan gerhana bulan dengan akurasi hingga sepersekian detik.',
    ],
    stepByStepGuide: [
      '1. Atur sumbu semi-mayor orbit a = 1.0 AU dan eksentrisitas elips e = 0.017 (orbit Bumi).',
      '2. Naikkan eksentrisitas ke e = 0.60 dan amati bagaimana kecepatan planet melesat kencang di perihelion dan melambat di aphelion.',
      '3. Ubah sumbu semi-mayor ke a = 5.2 AU (orbit Jupiter) dan catat periode orbit T = 11.86 tahun.',
      '4. Buktikan bahwa rasio Kepler T² / a³ selalu bernilai konstan 1.000 untuk semua planet Tata Surya.',
    ],
  },

  'milky-way-rotation': {
    chapterNumber: 8,
    chapterTitle: 'Bab 8: Astrofisika Observasional & Kosmologi Modern',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Materi gelap hanyalah lubang hitam kecil yang banyak bertebaran. Faktanya: Materi gelap adalah partikel subatomik eksotis non-barionik masif yang tidak memancarkan maupun menyerap cahaya, membentuk halo raksasa yang menyelubungi seluruh galaksi.',
      'Kecepatan putaran bintang di pinggiran galaksi melambat seperti planet luar tata surya. Faktanya: Pengamatan Vera Rubin membuktikan kurva rotasi galaksi justru mendatar (flat rotation curve) pada kecepatan tinggi ~220 km/s akibat massa halo materi gelap.',
    ],
    realWorldApplications: [
      'Riset observasional astrofisika di Observatorium Nasional Timau NTT untuk memetakan dinamika galaksi.',
      'Simulasi kosmologi superkomputer dalam memodelkan evolusi jaring kosmik pembentukan galaksi.',
      'Teknologi pelensaan gravitasi (gravitational lensing) untuk mengukur massa gugus galaksi jauh.',
    ],
    stepByStepGuide: [
      '1. Amati kecepatan rotasi teramati v obs pada radius galaktosentris r = 8.2 kpc (~220 km/s).',
      '2. Bandingkan dengan kurva kecepatan Keplerian berbasis materi tampak yang meluruh turun sebanding dengan 1/√r.',
      '3. Naikkan fraksi halo materi gelap dan saksikan kurva rotasi mendatar stabil pada jarak puluhan kiloparsek.',
      '4. Hitung massa materi gelap yang terkungkung di dalam orbit Bima Sakti.',
    ],
  },

  'exoplanet-transit': {
    chapterNumber: 8,
    chapterTitle: 'Bab 8: Astrofisika Observasional & Kosmologi Modern',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Planet di luar Tata Surya dapat langsung dipotret terang benderang dengan teleskop biasa. Faktanya: Bintang induk miliaran kali lebih silau dibanding planetnya; eksoplanet dideteksi secara tidak langsung dari peredupan cahaya saat planet melintas (metode transit).',
      'Gerhana transit eksoplanet dapat terlihat dari sudut pandang mana pun di antariksa. Faktanya: Transit hanya teramati jika bidang orbit planet kebetulan sejajar tepat dengan garis pandang teleskop di Bumi.',
    ],
    realWorldApplications: [
      'Pencarian planet ekstrasurya berzona layak huni (habitable zone) pada sistem bintang TRAPPIST-1 dan Proxima Centauri.',
      'Karakterisasi atmosfer eksoplanet oleh Teleskop Luar Angkasa James Webb (JWST) untuk mendeteksi tanda kehidupan (uap air, metana, ozon).',
      'Teknologi detektor CCD fotometri presisi tinggi pada wahana antariksa misi Kepler dan TESS.',
    ],
    stepByStepGuide: [
      '1. Pilih bintang seukuran Matahari (R* = 1.0 R☉) dan eksoplanet seukuran Jupiter (Rp = 11.2 R⊕).',
      '2. Amati kurva cahaya fotometri saat piringan planet mulai melintas di depan bintang induknya.',
      '3. Catat kedalaman penurunan fluks cahaya (transit depth ~1.05%).',
      '4. Perkecil radius planet ke ukuran Bumi (Rp = 1.0 R⊕) dan amati penurunan fluks yang sangat tipis (~84 ppm).',
    ],
  },

  'stellar-wien-spectrum': {
    chapterNumber: 8,
    chapterTitle: 'Bab 8: Astrofisika Observasional & Kosmologi Modern',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Bintang berwarna merah adalah bintang yang paling panas di alam semesta. Faktanya: Kebalikannya! Bintang merah adalah bintang yang paling dingin (T < 3500 K); bintang paling panas berwarna biru cerah dan ultraviolet (T > 10.000 K s.d. 40.000 K).',
      'Matahari hanya memancarkan cahaya warna kuning tunggal. Faktanya: Matahari memancarkan spektrum kontinu radiasi benda hitam yang mencakup semua warna (putih murni di luar atmosfer) dengan puncak emisi di daerah hijau-kuning (~500 nm).',
    ],
    realWorldApplications: [
      'Termometer inframerah pirometer tanpa sentuh (thermogun) untuk pengecekan suhu tubuh dan pabrik peleburan baja.',
      'Klasifikasi umur dan evolusi bintang pada Diagram Hertzsprung-Russell di observatorium astronomi.',
      'Kamera termografi FLIR untuk deteksi kebocoran energi bangunan dan operasi SAR malam hari.',
    ],
    stepByStepGuide: [
      '1. Atur suhu fotosfer bintang T = 5800 K (kelas spektral G, tipe Matahari).',
      '2. Amati panjang gelombang puncak radiasi benda hitam λmax = 500 nm pada spektrum tampak.',
      '3. Naikkan suhu ke T = 15.000 K (bintang biru kelas B) dan saksikan puncak spektrum bergeser ke wilayah ultraviolet.',
      '4. Turunkan suhu ke T = 3000 K (bintang kerdil merah kelas M) dan saksikan puncak spektrum bergeser ke inframerah.',
    ],
  },

  'hubble-expansion': {
    chapterNumber: 8,
    chapterTitle: 'Bab 8: Astrofisika Observasional & Kosmologi Modern',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Galaksi-galaksi menjauh karena bergerak terbang menembus ruang angkasa yang diam. Faktanya: Ruang waktu alam semesta itu sendirilah yang sedang meregang dan mengembang di antara galaksi-galaksi (ekspansi metrik ruang).',
      'Bumi adalah pusat alam semesta karena semua galaksi tampak menjauh dari kita. Faktanya: Pengamat di galaksi mana pun di alam semesta akan melihat galaksi lain menjauh darinya dengan hukum yang persis sama, seperti kismis pada adonan roti yang sedang mengembang.',
    ],
    realWorldApplications: [
      'Penentuan perkiraan usia alam semesta (~13.8 miliar tahun) dari invers Konstanta Hubble t ≈ 1/H0.',
      'Pemetaan struktur jaring kosmik raksasa (cosmic web) oleh teleskop survei Sloan Digital Sky Survey (SDSS).',
      'Penelitian energi gelap (Dark Energy) yang mendorong percepatan ekspansi alam semesta modern.',
    ],
    stepByStepGuide: [
      '1. Pilih garis spektral diam Kalsium-K (λ0 = 393.4 nm).',
      '2. Amati galaksi pada jarak d = 100 Mpc, 200 Mpc, 300 Mpc, dan 400 Mpc.',
      '3. Catat pergeseran merah panjang gelombang teramati (λobs) dan kecepatan resesi galaksi (v = H0·d).',
      '4. Plot grafik kecepatan resesi v terhadap jarak d; kemiringan garis regresi membuktikan nilai Konstanta Hubble H0 (~70 km/s/Mpc).',
    ],
  },

  'standing-wave-melde': {
    chapterNumber: 3,
    chapterTitle: 'Bab 3: Momentum, Kelistrikan, Optika & Fisika Kuantum',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Menaikkan frekuensi vibrator akan mempercepat laju rambat gelombang pada dawai. Faktanya: Cepat rambat gelombang pada dawai v = √(F/μ) hanya bergantung pada gaya tegangan tali F dan rapat massa linier dawai μ; menaikkan frekuensi f hanya memperpendek panjang gelombang λ.',
      'Partikel dawai ikut mengalir berpindah dari vibrator menuju katrol. Faktanya: Pada gelombang transversal berdiri, elemen dawai hanya berosilasi naik-turun di tempat sementara titik simpul (node) tetap diam.',
    ],
    realWorldApplications: [
      'Penyeteman frekuensi nada instrumen musik berdawai (gitar, biola, harpa, dan piano akustik).',
      'Analisis resonansi kabel baja jembatan gantung terhadap terpaan angin periodik untuk mencegah kegagalan struktur.',
      'Desain sensor tegangan mekanik berbasis frekuensi resonansi kawat bergetar (vibrating wire strain gauge) pada bendungan.',
    ],
    stepByStepGuide: [
      '1. Atur panjang dawai efektif L = 1,2 m, rapat massa linier μ = 0,005 kg/m, dan frekuensi vibrator f = 50 Hz.',
      '2. Variasikan massa beban gantung m dari 1,0 kg hingga 6,0 kg untuk mengubah gaya tegangan dawai F = m·g.',
      '3. Amati perubahan jumlah perut gelombang berdiri (loop harmonik n) serta posisi titik simpul dan perut pada bangku optik 3D.',
      '4. Catat pasangan data tegangan dawai F dan cepat rambat gelombang v untuk memverifikasi hubungan Hukum Melde v = √(F/μ).',
    ],
  },

  'chemical-equilibrium-lechatelier': {
    chapterNumber: 4,
    chapterTitle: 'Bab 4: Termodinamika & Kinetika Reaksi Kimia',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Saat kesetimbangan kimia tercapai, reaksi kimia berhenti sama sekali. Faktanya: Kesetimbangan kimia bersifat dinamis; molekul N2O4 terus terurai menjadi 2 NO2 dan NO2 terus bergabung kembali menjadi N2O4 dengan laju yang persis sama.',
      'Memperbesar tekanan gas selalu mengubah nilai tetapan kesetimbangan Kp. Faktanya: Nilai Kp hanya berubah jika suhu T diubah; perubahan tekanan hanya menggeser posisi derajat disosiasi α agar kuosien reaksi kembali menyamai Kp.',
    ],
    realWorldApplications: [
      'Optimasi suhu dan tekanan tinggi pada reaktor industri sintesis amonia Haber-Bosch untuk pupuk pertanian nasional.',
      'Pengendalian emisi gas nitrogen oksida (NOx) pada sistem katalitik konverter gas buang kendaraan bermotor.',
      'Rekayasa propelan roket cair berbasis oksidator dinitrogen tetraoksida (N2O4) pada wahana peluncur satelit.',
    ],
    stepByStepGuide: [
      '1. Amati warna awal campuran gas N2O4 / NO2 di dalam silinder kaca borosilikat pada suhu kamar 25 °C dan tekanan 1,0 atm.',
      '2. Naikkan suhu penangas dari 10 °C hingga 90 °C dan amati perubahan warna gas menjadi cokelat kemerahan pekat seiring kenaikan Kp.',
      '3. Pada suhu tetap, tekan piston untuk menaikkan tekanan total P dari 0,5 atm ke 4,0 atm dan amati pergeseran kesetimbangan kembali ke arah N2O4.',
      '4. Rekam data suhu T terhadap fraksi gas NO2 dan analisis kurva pergeseran endotermik Van \'t Hoff.',
    ],
  },

  'mendel-genetics-dihybrid': {
    chapterNumber: 6,
    chapterTitle: 'Bab 6: Fisiologi Sel, Genetika, Enzimologi & Ekologi Kuantitatif',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Rasio 9:3:3:1 berarti setiap 16 biji yang dipanen pasti selalu terdiri dari tepat 9 bulat-kuning, 3 bulat-hijau, 3 keriput-kuning, dan 1 keriput-hijau. Faktanya: Rasio 9:3:3:1 adalah peluang probabilistik; pada sampel kecil terdapat variasi acak yang baru mengerucut ke rasio ideal saat ukuran sampel N besar.',
      'Sifat dominan selalu menghapus keberadaan alel resesif dari populasi generasi berikutnya. Faktanya: Alel resesif tetap tersimpan utuh pada individu heterozigot dan muncul kembali secara homozigot resesif pada generasi F2.',
    ],
    realWorldApplications: [
      'Pemuliaan bibit padi unggul tahan hama wereng dan berbulir pulen melalui persilangan terarah dan seleksi silang balik.',
      'Konseling genetika medis untuk memprediksi peluang pewarisan sifat resesif autosom pada silsilah keluarga.',
      'Penggunaan uji statistik Chi-Square dalam riset genomik pertanian untuk mendeteksi pautan gen pada kromosom tanaman.',
    ],
    stepByStepGuide: [
      '1. Eksplorasi matriks papan Punnett 3D 4×4 untuk mengenali 16 kombinasi genotipe hasil persilangan RrYy × RrYy.',
      '2. Mulai dengan ukuran sampel kecil (N = 32 biji) lalu naikkan bertahap hingga N = 640 biji untuk mengamati Hukum Bilangan Besar.',
      '3. Bandingkan tinggi batang 3D jumlah fenotipe pengamatan (Observed) terhadap rasio harapan Mendel 9:3:3:1 (Expected).',
      '4. Evaluasi nilai Chi-Square (χ²) terhadap ambang kritis 7,815 (df = 3) untuk menguji validitas hipotesis asortasi bebas Mendel.',
    ],
  },

  'planetary-atmosphere-greenhouse': {
    chapterNumber: 8,
    chapterTitle: 'Bab 8: Astrofisika Observasional & Kosmologi Modern',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Efek rumah kaca adalah fenomena yang sepenuhnya buruk bagi Bumi. Faktanya: Tanpa efek rumah kaca alami (~33 °C pemanasan), suhu rata-rata permukaan Bumi akan membeku di -18 °C; yang berbahaya adalah lonjakan efek rumah kaca antropogenik akibat pembakaran bahan bakar fosil.',
      'Atmosfer memanaskan permukaan planet dengan cara memantulkan sinar matahari tampak. Faktanya: Gas rumah kaca membiarkan sinar tampak masuk ke permukaan, namun menyerap dan memancarkan balik radiasi termal inframerah gelombang panjang dari permukaan planet.',
    ],
    realWorldApplications: [
      'Pemodelan proyeksi perubahan iklim global IPCC dan pemantauan pencairan tudung es kutub menggunakan satelit observasi Bumi.',
      'Evaluasi kelaikhunian (habitability) atmosfer eksoplanet batuan yang ditemukan oleh teleskop luar angkasa JWST.',
      'Studi perbandingan klimatologi planet kebumian (efek rumah kaca ekstrem di Venus vs atmosfer tipis dingin di Mars).',
    ],
    stepByStepGuide: [
      '1. Atur kondisi standar Bumi: Albedo A = 0,30, konsentrasi CO2 = 420 ppm, dan fluks bintang S = 1,0 S⊕.',
      '2. Bandingkan suhu ekuilibrium tanpa atmosfer (Teq ≈ 255 K / -18 °C) dengan suhu permukaan aktual (Ts ≈ 288 K / +15 °C).',
      '3. Variasikan konsentrasi gas rumah kaca CO2 dari 150 ppm (zaman es) hingga 2000 ppm dan amati penyusutan tudung es kutub 3D.',
      '4. Ubah albedo permukaan A untuk menyelidiki efek umpan-balik pantulan es dan awan terhadap keseimbangan energi radiatif planet.',
    ],
  },

  'faraday-induction': {
    chapterNumber: 3,
    chapterTitle: 'Bab 3: Momentum, Kelistrikan, Optika & Fisika Kuantum',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Medan magnet yang diam di dalam kumparan tetap menghasilkan arus listrik selama magnet berada di dalam lilitan. Faktanya: GGL induksi hanya muncul ketika terjadi PERUBAHAN fluks magnetik (dΦ/dt ≠ 0); jika magnet berhenti bergerak, arus langsung turun ke nol.',
      'Semakin kuat medan magnet B saja sudah cukup menghasilkan tegangan besar meskipun gerakannya lambat. Faktanya: GGL puncak εmax = N·B·A·(2πf) bergantung sama kuatnya pada jumlah lilitan N, luas penampang A, dan kecepatan osilasi f.',
    ],
    realWorldApplications: [
      'Pembangkit listrik tenaga air, uap, dan turbin angin yang memutar kumparan terhadap medan magnet untuk menyuplai jaringan PLN.',
      'Kompor induksi elektromagnetik dan sistem pengisian daya nirkabel (wireless charging) pada ponsel pintar serta kendaraan listrik.',
      'Pengereman arus pusar (eddy current braking) pada kereta cepat Shinkansen tanpa gesekan mekanis.',
    ],
    stepByStepGuide: [
      '1. Atur jumlah lilitan kumparan N = 120, medan magnet B = 0,45 T, dan frekuensi osilasi magnet f = 1,2 Hz.',
      '2. Amati gerakan osilasi magnet batang N–S keluar masuk solenoida dan perhatikan simpangan bolak-balik jarum galvanometer serta kedipan lampu pijar.',
      '3. Naikkan frekuensi osilasi f atau jumlah lilitan N, lalu perhatikan lonjakan amplitudo gelombang sinus pada osiloskop GGL waktu nyata.',
      '4. Rekam data N dan GGL puncak εmax untuk memverifikasi hukum kesebandingan langsung εmax = N·B·A·(2πf).',
    ],
  },

  'electrolysis-faraday': {
    chapterNumber: 5,
    chapterTitle: 'Bab 5: Larutan, Titrasi Volumetri & Elektrokimia Modern',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Pada sel elektrolisis, katoda adalah elektroda tempat oksidasi berlangsung. Faktanya: Di sel apa pun (Volta maupun Elektrolisis), REDUKSI selalu terjadi di Katoda dan OKSIDASI di Anoda; bedanya hanya polaritasnya (di elektrolisis katoda bermuatan negatif).',
      'Massa dua logam berbeda yang diendapkan oleh arus dan waktu yang sama selalu sama beratnya. Faktanya: Karena tiap ion memiliki massa atom relatif (Ar) dan valensi muatan (n) berbeda, massa endapan mengikuti massa ekuivalen m = (Ar·Q)/(n·F).',
    ],
    realWorldApplications: [
      'Industri pelapisan krom, nikel, emas, dan perak (electroplating) untuk perlindungan anti-korosi dan estetika otomotif.',
      'Pemurnian tembaga berkemurnian tinggi (99,99% Cu) untuk kabel kelistrikan serta produksi gas hidrogen hijau melalui elektrolisis air.',
      'Ekstraksi logam aluminium dari bauksit cair dalam proses industri Hall-Héroult.',
    ],
    stepByStepGuide: [
      '1. Pilih jenis larutan elektrolit (CuSO4, AgNO3, NiSO4, atau ZnSO4) agar massa molar Ar dan valensi ion n terpasang sesuai sifat logamnya.',
      '2. Setel kuat arus DC (I) dan durasi elektrolisis (t), lalu jalankan simulasi untuk melihat ion bermigrasi dan melapisi katoda.',
      '3. Amati gelembung gas O2 yang terbentuk di anoda inert sekaligus ketebalan lapisan logam baru pada batang katoda.',
      '4. Rekam data kuat arus I terhadap massa endapan katoda m untuk memverifikasi kesebandingan linier Hukum I Faraday.',
    ],
  },

  'dna-pcr-electrophoresis': {
    chapterNumber: 6,
    chapterTitle: 'Bab 6: Fisiologi Sel, Genetika, Enzimologi & Ekologi Kuantitatif',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Pada suhu annealing yang semakin tinggi, mesin PCR pasti bekerja lebih cepat dan menghasilkan lebih banyak DNA. Faktanya: Suhu annealing di atas suhu leleh primer (sekitar 58 °C) menyebabkan primer gagal menempel pada templat sehingga amplifikasi berhenti total.',
      'Fragmen DNA bermigrasi di gel agarosa berdasarkan berat jenis semata ke arah elektroda mana saja. Faktanya: Rangka gula-fosfat DNA selalu bermuatan negatif sehingga selalu bergerak dari katoda (−) menuju anoda (+), dan pemisahan terjadi karena efek ayakan pori gel agarosa terhadap panjang pasangan basa (bp).',
    ],
    realWorldApplications: [
      'Tes diagnostik klinis berbasis RT-PCR untuk mendeteksi infeksi virus atau mutasi genetik penyakit keturunan secara ultra-sensitif.',
      'Analisis sidik jari DNA forensik untuk identifikasi korban atau pembuktian kasus kriminalitas di laboratorium kepolisian.',
      'Deteksi keaslian varietas benih unggul dan produk pangan bebas rekayasa genetika (GMO screening).',
    ],
    stepByStepGuide: [
      '1. Jalankan mesin Thermal Cycler pada suhu penempelan primer optimal Ta = 58 °C dengan 25 siklus amplifikasi.',
      '2. Amati perubahan fase suhu berulang (95 °C Denaturasi → Ta Annealing → 72 °C Ekstensi) dan peningkatan eksponensial log10 salinan DNA.',
      '3. Variasikan konsentrasi gel agarosa (%) serta tegangan listrik (V) untuk melihat pergeseran pita DNA target di bawah lampu UV relatif terhadap DNA Ladder.',
      '4. Catat data siklus PCR c terhadap log10 salinan DNA untuk membuktikan laju pelipatgandaan eksponensial.',
    ],
  },

  'doppler-redshift-binary': {
    chapterNumber: 8,
    chapterTitle: 'Bab 8: Astrofisika Observasional & Kosmologi Modern',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Dalam sistem bintang ganda, bintang yang lebih ringan mengorbit bintang yang lebih berat sementara bintang besarnya diam sempurna di tengah. Faktanya: Kedua bintang sama-sama mengorbit titik pusat massa bersama (barisenter), hanya saja jari-jari orbit bintang bermassa besar lebih kecil.',
      'Bintang berwarna biru saat bergerak mendekat berarti suhu permukaannya naik secara fisik. Faktanya: Warna asli bintang tetap ditentukan suhunya; pergeseran biru/merah Doppler hanya menggeser posisi garis spektrum (misalnya H-α 656,28 nm) dalam fraksi kecil nanometer.',
    ],
    realWorldApplications: [
      'Satu-satunya metode langsung paling akurat dalam astrofisika untuk menimbang massa bintang sejati di alam semesta.',
      'Teknik kecepatan radial (Doppler spectroscopy) pemenang Hadiah Nobel Fisika 2019 untuk menemukan ribuan eksoplanet yang mengorbit bintang lain.',
      'Deteksi bintang masif pendamping lubang hitam atau bintang neutron biner dari goyangan garis spektrum bintang pasangannya.',
    ],
    stepByStepGuide: [
      '1. Atur massa bintang primer M1 = 2,2 M☉, sekunder M2 = 1,0 M☉, jarak pisah a = 0,45 AU, dan inklinasi orbit i = 75°.',
      '2. Amati kedua bintang mengitari barisenter bersama sambil melihat panah vektor kecepatan radial serta pergeseran garis H-α pada spektrograf.',
      '3. Ubah sudut inklinasi orbit dari 90° (edge-on) ke 0° (face-on) dan amati menyusutnya amplitudo pergeseran Doppler Δλ hingga nol.',
      '4. Rekam nilai semi-amplitudo kecepatan radial K1 dan K2 untuk membuktikan hubungan rasio massa terbalik K2/K1 = M1/M2.',
    ],
  },

  'archimedes-buoyancy': {
    chapterNumber: 2,
    chapterTitle: 'Bab 2: Elastisitas, Getaran Harmonis & Mekanika Fluida',
    competencyLevel: 'Dasar',
    commonMisconceptions: [
      'Benda berat selalu tenggelam sedangkan benda ringan selalu terapung. Faktanya: Terapung atau tenggelam ditentukan oleh massa jenis rata-rata benda dibandingkan massa jenis fluida, bukan berat totalnya—kapal kargo baja puluhan ribu ton mengapung karena rongga udaranya membuat massa jenis rata-rata lebih kecil dari air laut.',
      'Gaya apung pada benda yang tenggelam terus membesar makin dalam benda berada di dasar laut. Faktanya: Untuk fluida tak termampatkan, gaya apung hanya bergantung pada volume fluida yang dipindahkan (ρf·V·g), sehingga nilainya tetap konstan begitu seluruh benda tercelup.',
    ],
    realWorldApplications: [
      'Perancangan lambung kapal laut, garis muat Plimsoll, dan tangki balas kapal selam agar dapat menyelam maupun muncul ke permukaan secara terkendali.',
      'Pengukuran berat jenis baterai aki dan kadar gula nira menggunakan hidrometer kaca berskala.',
      'Kantung renang (swim bladder) pada ikan bertulang sejati untuk mengatur daya apung netral di berbagai kedalaman.',
    ],
    stepByStepGuide: [
      '1. Mulai dengan benda kayu/polimer (ρb = 750 kg/m³) di air tawar (ρf = 1000 kg/m³) dan amati fraksi volume tercelup tepat 75%.',
      '2. Naikkan massa jenis benda melebihi fluida (misalnya aluminium 2700 kg/m³) dan catat penurunan pembacaan neraca pegas (berat semu) yang tepat sama dengan gaya apung Fₐ.',
      '3. Ganti jenis fluida dari minyak (820 kg/m³) ke air laut (1025 kg/m³) dan gliserin (1260 kg/m³) untuk melihat peningkatan gaya apung linier terhadap ρf.',
      '4. Rekam data variasi massa jenis fluida terhadap gaya apung untuk membuktikan gradien V·g.',
    ],
  },

  'buffer-henderson': {
    chapterNumber: 5,
    chapterTitle: 'Bab 5: Larutan, Titrasi Volumetri & Elektrokimia Modern',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Larutan penyangga menjaga pH agar benar-benar tidak berubah nol koma nol nol sama sekali. Faktanya: pH buffer tetap bergeser sangat kecil (misalnya ±0,05 hingga ±0,15 unit) ketika diberi asam atau basa kuat, jauh lebih stabil dibanding air murni yang anjlok 5 unit pH.',
      'Menambahkan air untuk mengencerkan buffer akan langsung merusak pH-nya. Faktanya: Karena rasio [A⁻]/[HA] tetap sama saat diencerkan sedang, pH hampir tidak berubah, namun kapasitas penyangga (β) menurun karena jumlah mol cadangan berkurang.',
    ],
    realWorldApplications: [
      'Sistem penyangga bikarbonat (H₂CO₃/HCO₃⁻) menjaga pH darah manusia ketat di 7,35–7,45 agar enzim tubuh tidak rusak.',
      'Formulasi obat tetes mata, vaksin, dan cairan infus farmasi menggunakan buffer fosfat (pH 7,4) agar tidak mengiritasi jaringan.',
      'Pemeliharaan kestabilan pH media kultur bakteri dan akuarium terumbu karang laut.',
    ],
    stepByStepGuide: [
      '1. Pilih sistem penyangga (Asetat pKₐ 4,76, Fosfat pKₐ 7,20, atau Karbonat Darah pKₐ 6,35) dengan rasio awal [A⁻] = [HA] = 0,20 M.',
      '2. Teteskan asam kuat HCl (misalnya +20 mM) dan bandingkan pergeseran pH beker buffer kiri melawan anjloknya pH beker air murni kanan.',
      '3. Dorong penambahan asam melampaui kapasitas [A⁻] untuk mengamati titik runtuhnya penyangga (buffer breakdown).',
      '4. Rekam grafik pergeseran pH terhadap penambahan asam/basa kuat dan uji pengaruh peningkatan konsentrasi total buffer terhadap kapasitas β.',
    ],
  },

  'microbiology-antibiotic': {
    chapterNumber: 6,
    chapterTitle: 'Bab 6: Fisiologi Sel, Genetika, Enzimologi & Ekologi Kuantitatif',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Antibiotik dapat menyembuhkan flu atau demam biasa akibat virus. Faktanya: Antibiotik hanya menarget struktur sel bakteri (seperti dinding sel peptidoglikan atau ribosom 70S) dan sama sekali tidak efektif terhadap virus.',
      'Menghentikan minum antibiotik begitu badan terasa sehat adalah hal yang aman. Faktanya: Dosis terputus menyisakan bakteri mutan ber-MIC tinggi yang justru berkembang menjadi galur resisten antibiotik.',
    ],
    realWorldApplications: [
      'Uji kepekaan antibiotik klinis Kirby–Bauer di laboratorium mikrobiologi rumah sakit sebelum menentukan terapi pasien infeksi berat.',
      'Pengawasan global resistensi antimikroba (AMR) pada patogen MRSA dan bakteri penghasil ESBL.',
      'Optimasi suhu inkubasi bioreaktor fermentasi pangan (yoghurt, nata de coco, insulin rekombinan).',
    ],
    stepByStepGuide: [
      '1. Atur suhu inkubator pada 37 °C dan durasi inkubasi 16 jam untuk membentuk hamparan koloni bakteri dewasa pada cawan agar.',
      '2. Variasikan dosis cakram antibiotik (0 hingga 50 µg) dan amati pelebaran lingkaran bening zona hambat pada jangka sorong digital.',
      '3. Naikkan faktor resistensi galur dari 1,0× ke 3,0× dan amati zona bening menyusut dari kategori Sensitif (≥ 21 mm) menjadi Resisten (< 15 mm).',
      '4. Rekam data dosis antibiotik terhadap diameter zona hambat untuk memetakan respons logaritmik difusi agar.',
    ],
  },

  'gravitational-lensing': {
    chapterNumber: 8,
    chapterTitle: 'Bab 8: Astrofisika Observasional & Kosmologi Modern',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Gravitasi menarik cahaya karena foton memiliki massa diam seperti batu. Faktanya: Foton tidak memiliki massa diam; cahaya membelok karena merambat mengikuti garis lurus terpendek (geodesik) di dalam ruang-waktu yang dilengkungkan oleh massa lensa.',
      'Cincin Einstein adalah cincin gas fisik yang mengitari galaksi. Faktanya: Cincin Einstein adalah ilusi optik relativistik—bayangan terdistorsi dari satu galaksi atau kuasar yang terletak miliaran tahun cahaya di belakang galaksi pelensa.',
    ],
    realWorldApplications: [
      'Pemetaan distribusi massa materi gelap (dark matter) pada gugus galaksi raksasa seperti Bullet Cluster dan Abell 2218.',
      'Teleskop alami kosmik oleh Hubble dan JWST untuk melihat galaksi paling redup di alam semesta dini.',
      'Pengukuran konstanta Hubble H₀ secara independen melalui selisih waktu tiba kilatan kuasar berlensa ganda.',
    ],
    stepByStepGuide: [
      '1. Setel offset sumber β = 0,00 detik busur untuk melihat pembentukan Cincin Einstein penuh yang simetris mengelilingi galaksi lensa.',
      '2. Geser offset sumber β secara bertahap dan amati cincin terpecah menjadi busur kembar asimetris sambil faktor pembesaran μ menurun.',
      '3. Naikkan massa galaksi lensa dari 0,5 hingga 5,0 × 10¹² M☉ dan amati pelebaran radius sudut θₑ yang mengikuti √M.',
      '4. Rekam data variasi massa lensa terhadap θₑ untuk memverifikasi prediksi Relativitas Umum Einstein.',
    ],
  },

  'earth-plate-volcano': {
    chapterNumber: 9,
    chapterTitle: 'Bab 9: Ilmu Kebumian, Geofisika & Perubahan Iklim Global',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Magma gunung api berasal langsung dari inti cair Bumi di kedalaman ribuan kilometer. Faktanya: Magma subduksi terbentuk di kedalaman dangkal mantel atas (~90–140 km) akibat pelepasan air dari lempeng samudra yang menurunkan titik leleh batuan mantel.',
      'Semua gunung api meletus secara eksplosif melontarkan awan abu tinggi. Faktanya: Gunung api dengan magma basaltik rendah silika (seperti Kilauea Hawaii) cenderung mengalirkan lava cair tenang (efusif), berbeda dari gunung api subduksi kaya silika di Indonesia.',
    ],
    realWorldApplications: [
      'Pemantauan status aktivitas gunung api (Normal–Waspada–Siaga–Awas) oleh PVMBG di seluruh busur Cincin Api Indonesia.',
      'Penentuan zona bahaya awan panas (piroklastik) dan peringatan jalur penerbangan terhadap sebaran kolom abu vulkanik.',
      'Eksplorasi energi panas bumi (geothermal) yang melimpah di sepanjang sabuk subduksi Sumatra, Jawa, dan Sulawesi.',
    ],
    stepByStepGuide: [
      '1. Atur sudut subduksi 45° dan kecepatan konvergensi 7 cm/tahun, lalu amati penunjaman lempeng samudra serta pembentukan kantong magma di bawah gunung api.',
      '2. Naikkan kadar silika SiO₂ dari 50% (basaltik) ke 70% (riolitik) dan perhatikan lonjakan eksponensial viskositas magma serta tinggi kolom abu.',
      '3. Variasikan kadar gas volatil H₂O untuk memicu transisi dari erupsi efusif (VEI 1) menuju letusan Plinian dahsyat (VEI 5–6).',
      '4. Rekam data kadar silika terhadap tinggi kolom abu untuk menyimpulkan hubungan viskositas dengan eksplosivitas vulkanik.',
    ],
  },

  'earth-tsunami-shoaling': {
    chapterNumber: 9,
    chapterTitle: 'Bab 9: Ilmu Kebumian, Geofisika & Perubahan Iklim Global',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Tsunami adalah gelombang ombak tunggal raksasa yang selalu diawali air laut surut. Faktanya: Tsunami terdiri dari rangkaian beberapa gelombang (wave train) dengan jeda 10–40 menit, dan apakah air surut atau langsung naik lebih dulu bergantung pada fase palung atau puncak patahan gempa.',
      'Tsunami melaju makin cepat saat semakin dekat dengan daratan pantai. Faktanya: Kecepatan tsunami (c = √(g·h)) justru MELAMBAT drastis saat memasuki pantai dangkal; perlambatan inilah yang memampatkan panjang gelombang dan membuat tingginya menjulang naik.',
    ],
    realWorldApplications: [
      'Sistem peringatan dini tsunami Indonesia (InaTEWS BMKG) yang menggabungkan pemodelan cepat rambat batimetri dan jaringan pelampung DART.',
      'Perencanaan jalur evakuasi vertikal (shelter tsunami) dan sabuk hijau mangrove di pesisir barat Sumatra, selatan Jawa, dan Palu.',
      'Analisis risiko infrastruktur pelabuhan, pembangkit listrik pesisir, dan jembatan pantai terhadap tinggi run-up tsunami.',
    ],
    stepByStepGuide: [
      '1. Atur kedalaman laut dalam h₀ = 4000 m, amplitudo awal H₀ = 1,2 m, dan kedalaman pantai hₛ = 12 m.',
      '2. Amati perbedaan mencolok antara kecepatan laut dalam (~713 km/jam) dan kecepatan saat mendekati pantai dangkal (~39 km/jam).',
      '3. Perkecil kedalaman pantai hₛ secara bertahap dari 50 m menuju 5 m untuk menyaksikan kompresi panjang gelombang dan menjulangnya puncak air di layar 3D.',
      '4. Rekam data kedalaman pantai hₛ terhadap tinggi gelombang Hₛ untuk menguji prediksi Hukum Green H ∝ h^(−1/4).',
    ],
  },

  'earth-seismic-waves': {
    chapterNumber: 9,
    chapterTitle: 'Bab 9: Ilmu Kebumian, Geofisika & Perubahan Iklim Global',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Gelombang gempa yang datang paling awal (gelombang P) adalah yang paling merusak bangunan. Faktanya: Gelombang P memang tercepat tetapi beramplitudo kecil; guncangan paling merusak justru dibawa oleh gelombang geser S dan gelombang permukaan yang datang belakangan.',
      'Satu stasiun seismograf saja sudah cukup untuk menentukan koordinat pasti episentrum gempa. Faktanya: Satu stasiun hanya menentukan jarak radius episentrum; diperlukan minimal tiga stasiun seismograf (metode triangulasi) untuk mengunci satu titik perpotongan episentrum.',
    ],
    realWorldApplications: [
      'Sistem Peringatan Dini Gempa Bumi (EEW / InaEEWS BMKG) yang mendeteksi gelombang P pertama untuk memberi jeda emas beberapa detik sebelum gelombang S yang merusak tiba.',
      'Pemetaan struktur lapisan inti luar cair Bumi karena gelombang geser S tidak dapat merambat menembus fluida cair.',
      'Perancangan standar bangunan tahan gempa (SNI 1726) berbasis peta percepatan tanah puncak (PGA).',
    ],
    stepByStepGuide: [
      '1. Atur jarak episentrum D = 120 km, kedalaman fokus h = 15 km, serta kecepatan kerak vₚ = 6,5 km/s dan vₛ = 3,7 km/s.',
      '2. Jalankan simulasi dan amati pada seismograf bahwa getaran pertama gelombang P tiba lebih dulu sebelum gelombang S yang beramplitudo lebih besar.',
      '3. Variasikan jarak episentrum dari 50 km hingga 400 km, lalu catat selisih waktu kedatangan S−P serta penurunan percepatan tanah puncak (PGA).',
      '4. Lakukan regresi linier jarak D terhadap selisih waktu S−P untuk memverifikasi gradien elastis kerak Bumi.',
    ],
  },

  'earth-greenhouse-radiation': {
    chapterNumber: 9,
    chapterTitle: 'Bab 9: Ilmu Kebumian, Geofisika & Perubahan Iklim Global',
    competencyLevel: 'Dasar',
    commonMisconceptions: [
      'Efek rumah kaca adalah fenomena buatan manusia yang sepenuhnya berbahaya. Faktanya: Efek rumah kaca alami justru esensial menjaga suhu rata-rata Bumi di sekitar +15 °C; tanpa atmosfer rumah kaca, Bumi akan membeku di sekitar −18 °C.',
      'Lubang lapisan ozon merupakan penyebab utama pemanasan global modern. Faktanya: Penipisan ozon terutama meningkatkan radiasi UV-B, sedangkan pemanasan global modern didorong oleh peningkatan konsentrasi gas rumah kaca seperti CO₂ dan CH₄ yang memerangkap radiasi inframerah.',
    ],
    realWorldApplications: [
      'Pemodelan skenario iklim IPCC (SSP1–SSP5) untuk memproyeksikan kenaikan suhu global akibat emisi karbon industri.',
      'Evaluasi umpan balik albedo es kutub (ice-albedo feedback) akibat mencairnya lapisan es Arktik dan gletser pegunungan.',
      'Perencanaan kota hijau dan atap reflektif (cool roof) untuk meningkatkan albedo lokal guna menekan efek pulau panas perkotaan.',
    ],
    stepByStepGuide: [
      '1. Mulai pada kondisi pra-industri dengan konsentrasi CO₂ = 280 ppm, albedo α = 0,30, dan konstanta surya S₀ = 1361 W/m².',
      '2. Bandingkan suhu efektif tanpa atmosfer (sekitar 255 K atau −18 °C) dengan suhu permukaan aktual yang dihangatkan efek rumah kaca alami.',
      '3. Naikkan konsentrasi CO₂ secara bertahap ke 420 ppm, 600 ppm, dan 800 ppm, lalu catat peningkatan radiative forcing ΔF dan suhu permukaan.',
      '4. Uji variasi albedo permukaan dari 0,15 (lautan gelap) ke 0,60 (es salju) untuk mengamati perubahan drastis neraca radiasi planet.',
    ],
  },

  'earth-hydrology-darcy': {
    chapterNumber: 9,
    chapterTitle: 'Bab 9: Ilmu Kebumian, Geofisika & Perubahan Iklim Global',
    competencyLevel: 'Menengah',
    commonMisconceptions: [
      'Air tanah mengalir di bawah permukaan sebagai sungai bawah tanah berongga raksasa. Faktanya: Sebagian besar air tanah mengisi dan meresap perlahan melalui celah pori-pori mikroskopis antar butiran pasir, kerikil, atau rekahan batuan akuifer.',
      'Kecepatan aliran air tanah hanya bergantung pada kemiringan lereng tanah. Faktanya: Konduktivitas hidrolik batuan (K) bisa berbeda jutaan kali lipat antara lempung kedap air dan kerikil kasar, sehingga jenis media berpori sangat menentukan debit aliran.',
    ],
    realWorldApplications: [
      'Perencanaan sumur resapan biopori dan pengelolaan cekungan air tanah (CAT) perkotaan guna mencegah penurunan muka tanah.',
      'Analisis pergerakan dan mitigasi pencemaran limbah lindi di sekitar tempat pembuangan akhir (TPA) menuju sumur warga.',
      'Desain bendungan urugan tanah dan tanggul sungai untuk mencegah kegagalan erosi buluh (piping) akibat gradien hidrolik ekstrem.',
    ],
    stepByStepGuide: [
      '1. Atur parameter awal akuifer pasir: konduktivitas K = 12 m/hari, luas penampang A = 25 m², dan panjang akuifer L = 100 m.',
      '2. Variasikan beda tinggi hidrolik Δh dari 2 m hingga 24 m dan amati perubahan tinggi piezometer serta laju partikel air pada model 3D.',
      '3. Bandingkan hasil debit Q saat konduktivitas K diubah antara tanah lanau rendah (2 m/hari) dan kerikil kasar tinggi (40 m/hari).',
      '4. Rekam data variasi Δh terhadap debit Q untuk menguji kesebandingan linier Hukum Darcy Q = K · A · (Δh / L).',
    ],
  },

  'earth-radioactive-decay': {
    chapterNumber: 9,
    chapterTitle: 'Bab 9: Ilmu Kebumian, Geofisika & Perubahan Iklim Global',
    competencyLevel: 'Lanjut',
    commonMisconceptions: [
      'Setelah dua kali waktu paruh (2 · T₁/₂), seluruh zat radioaktif sudah habis meluruh 100%. Faktanya: Setiap satu waktu paruh hanya mengurangi separuh dari jumlah yang tersisa, sehingga setelah 2 waktu paruh masih tersisa 25% (1/4), dan setelah 3 waktu paruh tersisa 12,5% (1/8).',
      'Pemanasan atau tekanan tinggi dapat mempercepat laju peluruhan radioaktif suatu isotop. Faktanya: Peluruhan inti atom adalah proses nuklir kuantum yang tidak dipengaruhi suhu, tekanan, maupun ikatan kimia lingkungan.',
    ],
    realWorldApplications: [
      'Penanggalan arkeologi fosil tulang, kayu purba, dan artefak sejarah hingga usia ~50.000 tahun dengan isotop Karbon-14.',
      'Penentuan umur batuan kerak Bumi dan meteorit berusia miliaran tahun menggunakan pasangan isotop Uranium-238/Timbal-206.',
      'Perhitungan dosis aman dan manajemen limbah radioisotop kedokteran nuklir berbasis prinsip waktu paruh.',
    ],
    stepByStepGuide: [
      '1. Setel isotop standar Karbon-14 dengan waktu paruh T₁/₂ = 5,73 ribu tahun (kyr) dan jumlah inti awal N₀ = 10.000 inti.',
      '2. Geser waktu peluruhan t tepat pada kelipatan waktu paruh (5,73 kyr; 11,46 kyr; dan 17,19 kyr) sambil mengamati perubahan inti induk menjadi inti anak stabil.',
      '3. Catat persentase inti tersisa (50%, 25%, 12,5%) dan amati penurunan aktivitas radiasi pada pencacah Geiger-Müller.',
      '4. Rekam sekurangnya 5 titik data waktu t terhadap persentase tersisa untuk memetakan kurva peluruhan eksponensial radiometrik.',
    ],
  },
};



