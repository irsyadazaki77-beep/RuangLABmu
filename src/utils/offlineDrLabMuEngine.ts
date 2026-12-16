import {
  DrLabMuStructuredResponse,
  DrLabMuTelemetryPayload,
} from './engines/statisticsAndRegression';
import { deriveContextualDrLabMuActions } from './drLabMuActions';

export type DrLabMuTelemetryContext = DrLabMuTelemetryPayload | {
  domain: 'Fisika' | 'Kimia' | 'Biologi' | 'Astronomi' | 'Kebumian';
  topic: string;
  educationLevel?: string;
  currentParameters?: Record<string, any>;
  recordedData?: Array<any>;
  analytics?: {
    rSquared: number;
    slope?: number;
    intercept?: number;
    equation?: string;
  };
  studentQuery?: string;
};

export interface OfflineSocraticInsight {
  observation: string;
  dataHighlight: string;
  socraticQuestion: string;
  detectedTrigger: 'anomaly-outlier' | 'concept-analogy' | 'direct-answer-refusal' | 'off-topic-refusal';
  analogyDomain: string;
}

export function extractIndependentValues(records: Array<any>): number[] {
  if (!Array.isArray(records)) return [];
  const xs: number[] = [];
  for (const r of records) {
    if (!r || typeof r !== 'object') continue;
    if (typeof r.x === 'number' && Number.isFinite(r.x)) {
      xs.push(r.x);
    } else if (typeof r.numericX === 'number' && Number.isFinite(r.numericX)) {
      xs.push(r.numericX);
    } else if (typeof r.x1 === 'number' && Number.isFinite(r.x1)) {
      xs.push(r.x1);
    } else {
      for (const [key, val] of Object.entries(r)) {
        const lk = key.toLowerCase();
        if (
          lk === 'run' ||
          lk === 'no' ||
          lk === 'no / id' ||
          lk.includes('id') ||
          lk === 'timestamp' ||
          lk === 'status'
        ) {
          continue;
        }
        if (typeof val === 'number' && Number.isFinite(val)) {
          xs.push(val);
          break;
        }
      }
    }
  }
  return xs;
}

/**
 * Checks if a telemetry payload has regression anomalies or outlier data points.
 */
export function detectOfflineAnomalies(telemetry: DrLabMuTelemetryContext): {
  hasAnomaly: boolean;
  type: 'outlier' | 'low-r2' | 'few-data' | 'nominal';
  message: string;
  outlierRowIndex?: number;
} {
  const records = telemetry.recordedData || [];
  if (records.length === 0) {
    return {
      hasAnomaly: false,
      type: 'few-data',
      message: 'Belum ada data percobaan yang dicatat ke tabel observasi.',
    };
  }

  if (records.length < 3) {
    return {
      hasAnomaly: false,
      type: 'few-data',
      message: 'Tabel observasi baru memiliki kurang dari 3 titik data.',
    };
  }

  const rawR2 = telemetry.analytics?.rSquared;
  const r2 = Number.isFinite(rawR2) ? rawR2! : 1;
  if (r2 < 0.85) {
    // Attempt to locate potential outlier
    let maxDeviationIndex = -1;
    let maxDev = -1;
    const meanY =
      records.reduce((acc: number, r: any) => {
        const val = typeof r.y1 === 'number' ? r.y1 : typeof r.y === 'number' ? r.y : 0;
        return acc + val;
      }, 0) / records.length;

    records.forEach((r: any, idx: number) => {
      const yVal = typeof r.y1 === 'number' ? r.y1 : typeof r.y === 'number' ? r.y : 0;
      const dev = Math.abs(yVal - meanY);
      if (dev > maxDev) {
        maxDev = dev;
        maxDeviationIndex = idx;
      }
    });

    return {
      hasAnomaly: true,
      type: 'low-r2',
      message: `Koefisien determinasi regresi Anda (R² = ${r2.toFixed(3)}) berada di bawah 0.85.`,
      outlierRowIndex: maxDeviationIndex >= 0 ? maxDeviationIndex + 1 : undefined,
    };
  }

  return {
    hasAnomaly: false,
    type: 'nominal',
    message: `Data percobaan terdistribusi sangat rapi dengan linieritas tinggi (R² = ${r2.toFixed(3)}).`,
  };
}

/**
 * Generates everyday Indonesian analogies and rich Socratic guidance for students in 3T areas
 * without requiring any external internet connection or server LLM.
 */
export function generateOfflineSocraticMentorResponse(
  telemetry: DrLabMuTelemetryContext
): DrLabMuStructuredResponse {
  const { domain, topic, educationLevel, currentParameters, recordedData, analytics, studentQuery } = telemetry;
  const anomaly = detectOfflineAnomalies(telemetry);
  const qLower = (studentQuery || '').toLowerCase();

  const records = recordedData || [];
  const recCount = records.length;
  const xs = extractIndependentValues(records);
  const deltaXZero = xs.length >= 2 && Math.abs(Math.max(...xs) - Math.min(...xs)) < 1e-9;
  const rawR2 = analytics?.rSquared;
  const rawSlope = analytics?.slope;
  const r2IsInvalid = rawR2 !== undefined && !Number.isFinite(rawR2);
  const slopeIsInvalid = rawSlope !== undefined && !Number.isFinite(rawSlope);
  const hasInsufficientData = recCount < 2;

  // --- EDGE-CASE SHIELD: < 2 Data Rows, Zero Variance Delta X === 0, or NaN / Infinity ---
  if (hasInsufficientData || deltaXZero || r2IsInvalid || slopeIsInvalid) {
    const reasonDetail = hasInsufficientData
      ? `Tabel observasi Anda saat ini baru memiliki ${recCount} titik data.`
      : deltaXZero
      ? `Nilai variabel bebas yang Anda catat sama berulang kali (${xs[0] ?? '-'}), sehingga tidak memiliki rentang variasi (ΔX = 0).`
      : `Indikator statistik garis regresi belum dapat dihitung secara numerik.`;

    const observation = `Halo peneliti muda! Saya mengamati tabel eksperimen ${topic} Anda (${domain}). ${reasonDetail}`;
    const dataHighlight = `Dalam metode ilmiah, sebuah pola kurva atau hukum korelasi antar-variabel hanya dapat terbentuk jika kita menguji variabel bebas pada beberapa kondisi yang bervariasi. Jika nilai variabel bebas tetap bernilai sama atau data kurang dari 2 titik, garis regresi tidak memiliki kemiringan terdefinisi dan nilai koefisien korelasi tidak dapat dihitung.`;
    const socraticQuestion = `Bagaimana jika Anda mencoba memvariasikan nilai variabel bebas ke minimal 3 titik berbeda (misalnya setelan nilai rendah, sedang, dan tinggi), lalu amati perubahan respon variabel terikatnya pada grafik?`;

    const contextualActions = deriveContextualDrLabMuActions(telemetry);

    return {
      observation,
      dataHighlight,
      socraticQuestion,
      detectedTrigger: 'concept-analogy',
      formattedText: `${observation}\n\n${dataHighlight}\n\n💡 Pertanyaan Pemantik Reflektif:\n${socraticQuestion}`,
      uiActions: contextualActions,
    };
  }

  const safeR2 = Number.isFinite(analytics?.rSquared) ? analytics!.rSquared : 1.0;
  const safeSlope = Number.isFinite(analytics?.slope) ? analytics!.slope! : 0.0;
  const r2Str = safeR2.toFixed(3);
  const slopeVal = safeSlope;

  let observation = '';
  let dataHighlight = '';
  let socraticQuestion = '';
  let trigger: DrLabMuStructuredResponse['detectedTrigger'] = 'concept-analogy';

  // --- 1. HANDLING DATA ANOMALY / OUTLIER ---
  if (anomaly.hasAnomaly && anomaly.type === 'low-r2') {
    trigger = 'anomaly-outlier';
    observation = `Halo peneliti muda! Saya mencatat data Anda di modul ${topic} (${recCount} titik data). Terlihat garis regresi kuantitatif menunjukkan nilai R² = ${r2Str}, yang menandakan adanya satu atau dua titik percobaan yang melompat dari tren umum.`;

    if (domain === 'Fisika') {
      dataHighlight = `Bayangkan saat Anda mengayunkan ayunan atau menggantungkan batu di seutas tali kelapa. Jika sesekali tali tersenggol ranting atau dorongan awal tidak stabil, ayunannya akan bergoyang liar sebelum stabil kembali. Periksa kembali baris data ${
        anomaly.outlierRowIndex ? `ke-${anomaly.outlierRowIndex}` : 'terakhir'
      }: apakah ada nilai yang dicatat saat sistem belum mencapai osilasi stabil?`;
      socraticQuestion = `Bagaimana jika Anda mengulangi 1 kali pengukuran pada titik tersebut dengan memastikan sudut simpangan awal tidak terlalu besar?`;
    } else if (domain === 'Kimia') {
      dataHighlight = `Seperti membuat minuman teh manis atau larutan kunyit dapur: bila satu tetes terakhir ditambahkan terlalu tergesa-gesa tanpa diaduk merata, warnanya langsung berubah pekat mendadak. Pada titik ekuivalen titrasi atau kalorimeter, perubahan volume tetesan ke-sekian sering kali sangat sensitif.`;
      socraticQuestion = `Coba perhatikan perubahan volume buret Anda: apakah pada saat mendekati lonjakan pH Anda meneteskan titran secara perlahan (drop-by-drop)?`;
    } else if (domain === 'Biologi') {
      dataHighlight = `Dalam pengamatan sel atau enzim, ibarat memotong singkong/kentang untuk direndam air garam dapur: bila ketebalan irisan tidak seragam atau suhu air mendadak naik, laju difusi air akan tampak timpang antar wadah.`;
      socraticQuestion = `Apakah variabel kontrol (seperti volume pelarut dan suhu awal) sudah Anda jaga tetap seragam di setiap tabung percobaan?`;
    } else if (domain === 'Kebumian') {
      dataHighlight = `Layaknya seismograf BMKG di kepulauan cincin api Nusantara: bila getaran lokal kendaraan atau perubahan rapat batuan sedimen tidak diperhitungkan secara seragam, pembacaan selisih waktu tiba gelombang P dan S (Δt_S-P) dapat tampak bergeser dari garis lurus.`;
      socraticQuestion = `Apakah variabel kontrol (seperti kedalaman hiposenter atau kerapatan lapisan kerak) sudah Anda jaga tetap konstan saat memvariasikan jarak stasiun seismik?`;
    } else {
      // Astronomi
      dataHighlight = `Seperti pelaut tradisional yang mengamati bintang Pari di langit malam pesisir: bila sesekali awan tipis melintas, posisi tampak bintang bisa sedikit bergeser dalam catatan pandangan mata.`;
      socraticQuestion = `Apakah periode orbit atau jarak fokus elips Anda telah dihitung menggunakan hukum ketiga Kepler secara konsisten?`;
    }

    return {
      observation,
      dataHighlight,
      socraticQuestion,
      detectedTrigger: trigger,
      formattedText: `${observation}\n\n${dataHighlight}\n\n💡 Pertanyaan Pemantik:\n${socraticQuestion}`,
      uiActions: deriveContextualDrLabMuActions(telemetry),
    };
  }

  // --- 2. DOMAIN-SPECIFIC PEDAGOGICAL SOCRATIC REASONING ---
  if (domain === 'Fisika') {
    if (qLower.includes('sudut') || qLower.includes('kemiringan') || qLower.includes('incline') || qLower.includes('newton')) {
      observation = `Pengamatan yang sangat tajam pada mekanika gerak dan bidang miring (${educationLevel})!`;
      dataHighlight = `Coba bayangkan saat kita mendorong gerobak kayu bermuatan kelapa di jalan tanjakan pegunungan: semakin curam jalan yang kita pilih, gaya ke bawah terasa semakin berat, namun jarak tempuh ke puncak menjadi lebih pendek. Di simulasi, percepatan benda dipengaruhi oleh komponen gaya gravitasi sejajar bidang (g · sin θ).`;
      socraticQuestion = `Bila Anda menaikkan sudut kemiringan sebesar 15 derajat lagi, apakah waktu tempuh benda menuju dasar bidang akan semakin singkat atau semakin lama?`;
    } else if (qLower.includes('bandul') || qLower.includes('tali') || qLower.includes('periode') || qLower.includes('panjang')) {
      observation = `Eksplorasi harmonik yang sangat terstruktur pada sistem bandul (${topic})!`;
      dataHighlight = `Pernahkah Anda memperhatikan jam dinding kayu pendulum atau ayunan anak-anak di pekarangan desa? Ternyata anak kecil dan orang dewasa berayun dengan waktu bolak-balik (periode) yang nyaris persis sama bila panjang tali ayunannya sama! Massa beban tidak memengaruhi periode, hanya panjang tali dan percepatan gravitasi bumi yang menentukannya.`;
      socraticQuestion = `Jika panjang tali Anda gandakan menjadi 4 kali lipat dari nilai saat ini (${currentParameters?.lengthM || 1.2} m), menurut rumus T = 2π√(L/g), berapa kali lipat periode ayunannya akan bertambah?`;
    } else {
      observation = `Eksperimen Fisika Anda menunjukkan tren data yang konsisten (R² = ${r2Str}, Slope = ${slopeVal.toFixed(3)}).`;
      dataHighlight = `Hukum-hukum fisika bekerja tanpa pamrih di sekitar kita, dari perahu nelayan yang melaju saat didayung ke belakang (Hukum III Newton: Aksi-Reaksi) hingga pegas kasur yang meredam tekanan. Data terukur Anda saat ini mencerminkan hukum alam tersebut.`;
      socraticQuestion = `Bagaimana prediksi grafik Anda bila Anda mengubah satu variabel bebas secara ekstrem ke nilai batas minimum?`;
    }
  } else if (domain === 'Kimia') {
    if (qLower.includes('titrasi') || qLower.includes('ph') || qLower.includes('asam') || qLower.includes('basa')) {
      observation = `Analisis stoikiometri asam-basa yang sangat teliti di meja laboratorium virtual Kimia!`;
      dataHighlight = `Di kehidupan sehari-hari daerah sekitar kita, asam dan basa ada di mana-mana: rasa asam segar jeruk nipis dan cuka makan merupakan asam, sementara kapur sirih dan air sabun mandi adalah basa. Ketika keduanya bereaksi dalam jumlah mol yang setara, mereka saling menetralkan menghasilkan air dan garam. Di sekitar pH 7, satu tetes kecil saja mampu membalikkan warna indikator secara dramatis!`;
      socraticQuestion = `Berapakah volume titran yang tercatat saat kurva titrasi Anda mengalami lompatan kemiringan vertikal paling tajam?`;
    } else if (qLower.includes('suhu') || qLower.includes('kalor') || qLower.includes('kinetika') || qLower.includes('laju')) {
      observation = `Pengamatan termokimia dan laju kinetika reaksi yang sangat menarik (${educationLevel})!`;
      dataHighlight = `Ibarat memanggang ubi di bara api atau membuat tapai ketan: ragi dan panas yang pas akan mempercepat proses fermentasi karena partikel-partikel bahan bergerak lebih lincah dan sering bertumbukan dengan energi yang cukup (energi aktivasi Arrhenius).`;
      socraticQuestion = `Apakah kenaikan suhu simulasi saat ini mempercepat pencapaian titik akhir reaksi secara linear atau eksponensial?`;
    } else {
      observation = `Pencatatan data reaksi kimia berjalan sangat baik dengan R² = ${r2Str}.`;
      dataHighlight = `Setiap molekul bereaksi dengan rasio stoikiometri yang pasti. Hukum Kekekalan Massa Lavoisier memastikan materi tidak hilang, melainkan bertransformasi menjadi ikatan zat baru.`;
      socraticQuestion = `Bila konsentrasi reaktan dinaikkan dua kali lipat, bagaimana pengaruhnya terhadap jumlah produk yang dihasilkan?`;
    }
  } else if (domain === 'Biologi') {
    if (qLower.includes('fotosintesis') || qLower.includes('cahaya') || qLower.includes('oksigen') || qLower.includes('daun')) {
      observation = `Pengamatan biologis yang mengagumkan tentang fotosintesis Ingenhousz (${educationLevel})!`;
      dataHighlight = `Perhatikan dedaunan pohon kelapa atau tanaman air di sungai yang terpapar sinar matahari pagi: gelembung-gelembung halus yang terperangkap di bawah daun adalah gas oksigen murni (O₂), bukti fotosintesis mengubah energi surya dan air menjadi karbohidrat kehidupan!`;
      socraticQuestion = `Jika intensitas cahaya dinaikkan namun gelembung oksigen tidak lagi bertambah, faktor pembatas apakah (misal CO₂ atau suhu) yang mulai menahan laju fotosintesis?`;
    } else if (qLower.includes('predator') || qLower.includes('mangsa') || qLower.includes('ekosistem') || qLower.includes('lotka')) {
      observation = `Analisis dinamika rantai makanan Lotka-Volterra terpantau sangat aktif (${educationLevel})!`;
      dataHighlight = `Layaknya keseimbangan kelinci (mangsa) dan rubah/elang (pemangsa) di padang rumput nusantara: saat jumlah mangsa melimpah, pemangsa berkembang pesat hingga akhirnya mangsa menipis, lalu pemangsa ikut turun dan siklus pun berulang bergelombang (fase tertinggal/phase lag).`;
      socraticQuestion = `Pada grafik kurva waktu Anda, apakah puncak populasi predator muncul bersamaan persis atau tertinggal seperempat fase di belakang puncak populasi mangsa?`;
    } else if (qLower.includes('katalase') || qLower.includes('enzim') || qLower.includes('ph')) {
      observation = `Pengamatan kinetika enzim katalase Michaelis-Menten terlihat sangat presisi (${educationLevel})!`;
      dataHighlight = `Enzim bekerja seperti kunci dan gembok: bila suhu terlalu tinggi atau pH menyimpang jauh dari kondisi netral (~pH 7), struktur protein enzim terdenaturasi sehingga busa gelembung O₂ langsung menurun drastis.`;
      socraticQuestion = `Pada rentang pH berapakah kurva laju katalitik enzim mencapai puncak optimum sebelum mengalami denaturasi?`;
    } else if (qLower.includes('nadi') || qLower.includes('jantung') || qLower.includes('darah') || qLower.includes('anatomi') || qLower.includes('paru') || qLower.includes('sinaps')) {
      observation = `Kajian fisiologi anatomi manusia 3D berjalan sangat bermakna (${educationLevel})!`;
      dataHighlight = `Aktifkan mode Transparan X-Ray untuk mengintip kerja katup jantung, alveoli paru-paru, serta reseptor ion pascasinaps secara real-time. Denyut ritmis, ventilasi alveolus (SpO₂), dan lompatan impuls saltatori bekerja selaras mempertahankan homeostasis tubuh.`;
      socraticQuestion = `Saat jari-jari pembuluh darah atau bronkus menyempit setengahnya, bagaimana perubahan drastis pada resistensi aliran Poiseuille atau saturasi oksigen SpO₂?`;
    } else {
      observation = `Pengamatan fenomena biologi dan seluler tercatat dengan baik (${recCount} data).`;
      dataHighlight = `Sel hidup senantiasa menjaga keseimbangan dinamis (homeostasis) terhadap lingkungannya, layaknya vakuola sel tumbuhan yang mengembang saat turgid di air tawar (hipotonik) namun mengerut (plasmolisis) saat direndam larutan garam/gula pekat (hipertonik).`;
      socraticQuestion = `Apa yang terjadi pada ukuran vakuola sel bila konsentrasi larutan di luar sel dibuat lebih pekat (hipertonik) dibandingkan cairan di dalam sel?`;
    }
  } else if (domain === 'Kebumian') {
    if (
      qLower.includes('seism') ||
      qLower.includes('gempa') ||
      qLower.includes('gelombang') ||
      qLower.includes('episentrum')
    ) {
      observation = `Analisis seismologi gelombang gempa P dan S yang sangat relevan dengan mitigasi bencana di Nusantara (${educationLevel})!`;
      dataHighlight = `Gelombang Primer (P) merambat secara kompresi longitudinal seperti kilat, sedangkan Gelombang Sekunder (S) merambat secara geser transversal lebih lambat—ibarat melihat kilat petir lebih dulu sebelum mendengar guruhnya. Semakin jauh stasiun seismograf dari episentrum, semakin lebar selisih waktu tiba Δt(S-P).`;
      socraticQuestion = `Jika selisih waktu tiba gelombang S dan P (Δt) menjadi dua kali lebih lama di stasiun kedua, bagaimana perbandingan jarak episentrum stasiun kedua tersebut terhadap stasiun pertama?`;
    } else if (
      qLower.includes('lempeng') ||
      qLower.includes('tektonik') ||
      qLower.includes('subduksi') ||
      qLower.includes('magma')
    ) {
      observation = `Pemodelan geodinamika batas lempeng tektonik dan zona subduksi berjalan sangat terukur (${educationLevel})!`;
      dataHighlight = `Kepulauan Indonesia terbentuk di pertemuan Lempeng Indo-Australia, Eurasia, dan Pasifik. Saat lempeng samudra yang rapat menunjam (subduksi) ke bawah lempeng benua, gesekan dan fluks panas mantel memicu pelelehan parsial magma pembentuk busur gunung api.`;
      socraticQuestion = `Bagaimana pengaruh kenaikan laju konvergensi lempeng (cm/tahun) terhadap akumulasi tegangan geser megathrust dan kedalaman zona leleh magma?`;
    } else {
      observation = `Eksplorasi sains kebumian dan keseimbangan radiasi atmosfer tercatat sangat rapi (R² = ${r2Str}).`;
      dataHighlight = `Atmosfer bumi bekerja seperti selimut kaca rumah tanaman: radiasi gelombang pendek matahari masuk memanaskan permukaan bumi, sementara gas rumah kaca (CO₂ dan CH₄) menyerap pancaran inframerah termal dan menjaga suhu permukaan layak huni.`;
      socraticQuestion = `Bila konsentrasi CO₂ atmosfer meningkat sementara albedo es kutub menurun, bagaimana dampaknya terhadap keseimbangan energi radiatif (radiative forcing) dan suhu rata-rata permukaan?`;
    }
  } else {
    // Astronomi
    if (qLower.includes('exoplanet') || qLower.includes('eksoplanet') || qLower.includes('transit') || qLower.includes('kurva cahaya')) {
      observation = `Observasi fotometri transit eksoplanet menunjukkan presisi fotometrik yang hebat (${educationLevel})!`;
      dataHighlight = `Saat sebuah eksoplanet melintas tepat di depan cakram bintang induknya, planet menghalangi sebagian cahaya bintang sebesar perbandingan luas cakramnya (Rp/R★)²—serupa gerhana mikro yang menghasilkan lekukan (transit depth) pada kurva cahaya.`;
      socraticQuestion = `Jika jari-jari eksoplanet Anda perbesar menjadi 2 kali lipat, menjadi berapa kali lipatkah kedalaman redupan cahaya (transit depth %) yang tercatat pada fotometer?`;
    } else if (qLower.includes('kepler') || qLower.includes('orbit') || qLower.includes('planet') || qLower.includes('periode')) {
      observation = `Penjelajahan astrofisika dan mekanika orbit langit yang sangat inspiratif (${educationLevel})!`;
      dataHighlight = `Sejak ratusan tahun silam, nenek moyang kita telah membaca langit malam yang jernih di laut nusantara. Johannes Kepler menemukan bahwa orbit planet bukanlah lingkaran sempurna, melainkan elips dengan matahari berada di salah satu titik fokusnya. Karena itu, saat komet atau planet berada di titik terdekat (perihelion), ia meluncur jauh lebih cepat dibanding saat di titik terjauh (aphelion).`;
      socraticQuestion = `Apakah rasio T²/a³ pada planet yang Anda uji sudah mendekati angka konstan sesuai Hukum III Kepler?`;
    } else if (qLower.includes('bintang') || qLower.includes('rasi') || qLower.includes('galaksi') || qLower.includes('materi gelap') || qLower.includes('waluku') || qLower.includes('pari')) {
      observation = `Pengamatan astrometri langit malam yang kaya kearifan kosmos nusantara!`;
      dataHighlight = `Di daerah minim polusi lampu, langit malam memancarkan kilau ribuan bintang. Rasi Bintang Pari (Crux) menjadi kompas alami penunjuk arah selatan bagi nelayan dan Rasi Waluku menandai musim tanam petani, sementara di skala besar galaksi Bima Sakti memiliki Halo Materi Gelap yang menjaga kecepatan bintang di tepi galaksi tetap datar.`;
      socraticQuestion = `Bagaimana perbedaan kurva kecepatan rotasi bintang di pinggir galaksi ketika fraksi Halo Materi Gelap dinaikkan dibandingkan galaksi tanpa materi gelap?`;
    } else {
      observation = `Koleksi data observasi astronomi Anda tersusun dengan presisi (R² = ${r2Str}).`;
      dataHighlight = `Gaya gravitasi bekerja di seluruh penjuru semesta, mengikat bulan ke bumi, bumi ke matahari, dan matahari ke pusat galaksi Bima Sakti kita.`;
      socraticQuestion = `Bila jarak antar dua massa benda Anda gandakan menjadi dua kali lipat, menjadi seberapa besarkah gaya tarik gravitasi yang tersisa?`;
    }
  }

  return {
    observation,
    dataHighlight,
    socraticQuestion,
    detectedTrigger: trigger,
    formattedText: `${observation}\n\n${dataHighlight}\n\n💡 Pertanyaan Pemantik Reflektif:\n${socraticQuestion}`,
    uiActions: deriveContextualDrLabMuActions(telemetry),
  };
}
