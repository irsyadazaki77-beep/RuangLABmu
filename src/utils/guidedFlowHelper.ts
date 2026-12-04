import type { WorkflowStep } from '../stores/useLabStore';

export interface LobbyRoadmapStep {
  stepNumber: 1 | 2 | 3 | 4;
  title: string;
  description: string;
}

export const LOBBY_BEGINNER_ROADMAP: readonly LobbyRoadmapStep[] = [
  {
    stepNumber: 1,
    title: 'Pilih Topik',
    description: 'Pilih mata pelajaran dan topik percobaan yang ingin dicoba.',
  },
  {
    stepNumber: 2,
    title: 'Baca Persiapan',
    description: 'Lihat tujuan singkat dan aturan aman sebelum memulai alat.',
  },
  {
    stepNumber: 3,
    title: 'Coba & Catat Data',
    description: 'Geser pengatur alat di lab lalu tekan Catat Data minimal 3 kali.',
  },
  {
    stepNumber: 4,
    title: 'Lihat Hasil & Laporan',
    description: 'Periksa grafik otomatis, isi lembar kerja, lalu cetak laporan.',
  },
];

export interface StageGuidanceInput {
  stage: WorkflowStep;
  recordsCount: number;
  k3Complied?: boolean;
  lksGraded?: boolean;
}

export interface StageGuidanceSummary {
  stageNumber: WorkflowStep;
  totalStages: 4;
  shortLabel: string;
  title: string;
  instruction: string;
  nextActionLabel: string;
  progressLabel: string;
  isReadyToAdvance: boolean;
}

export const MIN_RECOMMENDED_RECORDS = 3;

/**
 * Produces plain-language Indonesian guidance for any stage (1..4)
 * so first-time users always know where they are and what to do next.
 */
export function getStageGuidance(input: StageGuidanceInput): StageGuidanceSummary {
  const safeRecords = Math.max(0, Math.floor(input.recordsCount || 0));

  switch (input.stage) {
    case 1:
      return {
        stageNumber: 1,
        totalStages: 4,
        shortLabel: 'Persiapan',
        title: 'Tahap 1 dari 4 · Persiapan Sebelum Percobaan',
        instruction:
          'Baca ringkasan tujuan dan aturan keselamatan di bawah. Jika sudah siap, tekan tombol Mulai Percobaan.',
        nextActionLabel: 'Mulai Percobaan',
        progressLabel: input.k3Complied ? 'Aturan aman sudah dibaca' : 'Baca aturan aman terlebih dahulu',
        isReadyToAdvance: true,
      };

    case 2: {
      const remaining = Math.max(0, MIN_RECOMMENDED_RECORDS - safeRecords);
      if (safeRecords === 0) {
        return {
          stageNumber: 2,
          totalStages: 4,
          shortLabel: 'Percobaan',
          title: 'Tahap 2 dari 4 · Ruang Percobaan',
          instruction:
            'Geser pengatur di panel Atur Alat, amati perubahan alat, lalu tekan tombol Catat Data.',
          nextActionLabel: 'Catat Data Pertama',
          progressLabel: `0 dari ${MIN_RECOMMENDED_RECORDS} data tercatat`,
          isReadyToAdvance: false,
        };
      }
      if (remaining > 0) {
        return {
          stageNumber: 2,
          totalStages: 4,
          shortLabel: 'Percobaan',
          title: 'Tahap 2 dari 4 · Ruang Percobaan',
          instruction: `Bagus! Ubah lagi pengatur alat lalu tekan Catat Data ${remaining} kali lagi agar grafik bisa dibuat.`,
          nextActionLabel: `Catat ${remaining} Data Lagi`,
          progressLabel: `${safeRecords} dari ${MIN_RECOMMENDED_RECORDS} data tercatat`,
          isReadyToAdvance: false,
        };
      }
      return {
        stageNumber: 2,
        totalStages: 4,
        shortLabel: 'Percobaan',
        title: 'Tahap 2 dari 4 · Ruang Percobaan',
        instruction: `Data sudah cukup (${safeRecords} catatan). Anda bisa menambah data atau lanjut ke Hasil & LKS.`,
        nextActionLabel: 'Lanjut ke Hasil & LKS',
        progressLabel: `${safeRecords} data tercatat (Siap analisis)`,
        isReadyToAdvance: true,
      };
    }

    case 3:
      return {
        stageNumber: 3,
        totalStages: 4,
        shortLabel: 'Hasil & LKS',
        title: 'Tahap 3 dari 4 · Hasil Pengamatan & Lembar Kerja',
        instruction:
          safeRecords >= MIN_RECOMMENDED_RECORDS
            ? 'Periksa grafik dan tabel hasil percobaan Anda, lalu isi Lembar Kerja (LKS) dan lanjut ke Laporan.'
            : 'Anda sudah bisa melihat contoh grafik di sini, atau kembali ke Percobaan untuk menambah data sendiri.',
        nextActionLabel: 'Lanjut ke Laporan',
        progressLabel: input.lksGraded
          ? 'Lembar kerja sudah diperiksa'
          : `${safeRecords} data siap dianalisis`,
        isReadyToAdvance: true,
      };

    case 4:
    default:
      return {
        stageNumber: 4,
        totalStages: 4,
        shortLabel: 'Laporan',
        title: 'Tahap 4 dari 4 · Laporan Akhir & Diskusi',
        instruction:
          'Periksa ringkasan hasil praktikum, tambahkan catatan kelompok bila perlu, lalu cetak atau unduh laporan.',
        nextActionLabel: 'Cetak Laporan',
        progressLabel: `${safeRecords} data masuk laporan`,
        isReadyToAdvance: true,
      };
  }
}

export type GuidedStepNextAction = 'open-controls' | 'record-data' | 'go-to-analysis';

export interface GuidedStepCueInput {
  steps: readonly string[];
  recordsCount: number;
  manualStepChecks?: Record<number, boolean>;
}

export interface GuidedStepCueResult {
  completedMap: Record<number, boolean>;
  completedCount: number;
  activeStepIdx: number;
  activeStepText: string;
  progressPct: number;
  suggestedAction: GuidedStepNextAction;
  suggestedActionLabel: string;
}

/**
 * Computes the active step-by-step guidance cue inside Stage 2 (3D Lab)
 * combining automatic progress from recorded trials with manual checklist ticks.
 */
export function computeGuidedStepCue(input: GuidedStepCueInput): GuidedStepCueResult {
  const { steps, manualStepChecks = {} } = input;
  const safeRecords = Math.max(0, Math.floor(input.recordsCount || 0));

  if (!steps || steps.length === 0) {
    return {
      completedMap: {},
      completedCount: 0,
      activeStepIdx: 0,
      activeStepText: '',
      progressPct: 0,
      suggestedAction: safeRecords >= MIN_RECOMMENDED_RECORDS ? 'go-to-analysis' : 'record-data',
      suggestedActionLabel:
        safeRecords >= MIN_RECOMMENDED_RECORDS ? 'Lanjut ke Hasil & LKS' : 'Catat Data',
    };
  }

  const completedMap: Record<number, boolean> = {};
  let completedCount = 0;

  for (let i = 0; i < steps.length; i++) {
    const done = i in manualStepChecks ? Boolean(manualStepChecks[i]) : i < safeRecords;
    completedMap[i] = done;
    if (done) completedCount++;
  }

  const firstIncompleteIdx = steps.findIndex((_, idx) => !completedMap[idx]);
  const activeStepIdx = firstIncompleteIdx !== -1 ? firstIncompleteIdx : steps.length - 1;
  const activeStepText = (steps[activeStepIdx] || '').replace(/^\d+\.\s*/, '').trim();
  const progressPct = Math.round((completedCount / steps.length) * 100);

  let suggestedAction: GuidedStepNextAction;
  let suggestedActionLabel: string;

  if (safeRecords >= MIN_RECOMMENDED_RECORDS) {
    suggestedAction = 'go-to-analysis';
    suggestedActionLabel = 'Lanjut ke Hasil & LKS';
  } else if (safeRecords === 0 && activeStepIdx === 0) {
    suggestedAction = 'open-controls';
    suggestedActionLabel = 'Atur di kiri lalu Catat Data';
  } else {
    suggestedAction = 'record-data';
    suggestedActionLabel = `Catat Data (${safeRecords}/${MIN_RECOMMENDED_RECORDS})`;
  }

  return {
    completedMap,
    completedCount,
    activeStepIdx,
    activeStepText,
    progressPct,
    suggestedAction,
    suggestedActionLabel,
  };
}
