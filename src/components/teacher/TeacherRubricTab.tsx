import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Download,
  FileCheck2,
  MessageSquarePlus,
  Search,
  Send,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { StudentProgressItem } from '../TeacherDashboardView';
import { calculateStudentRubric } from '../../utils/scienceEngine';
import { TheoreticalSolverRubricEvaluation } from '../../utils/academicReportExporter';
import { ClassLeaderboardCard } from '../ui/ScientificEnhancementSuite';
import { Accordion, AccordionGroup } from '../ui/Accordion';
import { labSound } from '../../utils/soundEngine';

export interface TeacherGradeOverride {
  adjustment: number;
  feedbackNote: string;
  updatedAt: string;
}

export interface TeacherRubricTabProps {
  visibleStudents: StudentProgressItem[];
  rubricRows: Array<ReturnType<typeof calculateStudentRubric>>;
  solverAutoGradeRows: TheoreticalSolverRubricEvaluation[];
  onExportLmsGradebookCSV: (lmsFormat?: 'classroom' | 'moodle' | 'excel') => void;
  onExportClassGradesCSV: () => void;
  onSendTeacherFeedback?: (targetStudentId: string, message: string) => void;
  gradeOverrides?: Record<string, TeacherGradeOverride>;
  onSaveGradeOverride?: (studentId: string, override: TeacherGradeOverride) => void;
}

const PEDAGOGICAL_FEEDBACK_TEMPLATES: ReadonlyArray<{
  id: string;
  label: string;
  text: string;
}> = [
  {
    id: 'add-trials',
    label: 'Tambah variasi data (min. 3 titik)',
    text: 'Tambahkan minimal 3 variasi titik data pengamatan di meja 3D agar kurva regresi dan analisis LKS lebih akurat.',
  },
  {
    id: 'check-units',
    label: 'Periksa satuan & ketidakpastian',
    text: 'Variasi data percobaan sudah baik. Periksa kembali penulisan satuan SI dan batas ketidakpastian alat ukur pada kesimpulan LKS.',
  },
  {
    id: 'high-deviation',
    label: 'Evaluasi sumber galat (deviasi tinggi)',
    text: 'Terdapat selisih cukup besar terhadap referensi teoretis. Coba ulangi pengukuran pada titik ekstrem dan diskusikan sumber galat sistematisnya.',
  },
  {
    id: 'excellent-work',
    label: 'Apresiasi presisi & kesimpulan',
    text: 'Data pengamatan sangat presisi (R² tinggi) dan kesimpulan telah menjawab hipotesis awal dengan tajam. Pertahankan!',
  },
];

function computeAdjustedGradeMeta(baseTotal: number, adjustment: number): {
  finalScore: number;
  letterGrade: 'A' | 'B' | 'C' | 'D';
  predicate: string;
} {
  const finalScore = Math.max(0, Math.min(100, Math.round(baseTotal + adjustment)));
  if (finalScore >= 85) {
    return { finalScore, letterGrade: 'A', predicate: 'Sangat Memuaskan' };
  }
  if (finalScore >= 75) {
    return { finalScore, letterGrade: 'B', predicate: 'Memuaskan' };
  }
  if (finalScore >= 65) {
    return { finalScore, letterGrade: 'C', predicate: 'Cukup' };
  }
  return { finalScore, letterGrade: 'D', predicate: 'Perlu Bimbingan' };
}

export const TeacherRubricTab: React.FC<TeacherRubricTabProps> = ({
  visibleStudents,
  rubricRows,
  solverAutoGradeRows,
  onExportLmsGradebookCSV,
  onExportClassGradesCSV,
  onSendTeacherFeedback,
  gradeOverrides = {},
  onSaveGradeOverride,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Butuh Bantuan' | 'Nominal' | 'Selesai'>('Semua');
  const [selectedLmsFormat, setSelectedLmsFormat] = useState<'classroom' | 'moodle' | 'excel'>('excel');
  const [activeReviewStudentId, setActiveReviewStudentId] = useState<string | null>(null);
  const [draftAdjustment, setDraftAdjustment] = useState<number>(0);
  const [draftFeedbackText, setDraftFeedbackText] = useState<string>('');
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredStudents = useMemo(() => {
    return visibleStudents.filter((stu) => {
      if (statusFilter !== 'Semua' && stu.status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      return (
        stu.name.toLowerCase().includes(normalizedQuery) ||
        stu.groupId.toLowerCase().includes(normalizedQuery) ||
        stu.currentActivity.toLowerCase().includes(normalizedQuery) ||
        (stu.activeModuleTitle || '').toLowerCase().includes(normalizedQuery)
      );
    });
  }, [visibleStudents, statusFilter, normalizedQuery]);

  const filteredStudentIds = useMemo(
    () => new Set(filteredStudents.map((s) => s.id)),
    [filteredStudents]
  );

  const filteredRubricRows = useMemo(
    () => rubricRows.filter((r) => filteredStudentIds.has(r.studentId)),
    [rubricRows, filteredStudentIds]
  );

  const filteredSolverRows = useMemo(
    () => solverAutoGradeRows.filter((r) => filteredStudentIds.has(r.studentId)),
    [solverAutoGradeRows, filteredStudentIds]
  );

  // Prioritize students needing help first so the initial 2-row preview is immediately actionable
  const prioritizedStudents = [...filteredStudents].sort((a, b) => {
    const rank = (status: StudentProgressItem['status']) =>
      status === 'Butuh Bantuan' ? 0 : status === 'Nominal' ? 1 : 2;
    return rank(a.status) - rank(b.status);
  });
  const previewStudents = prioritizedStudents.slice(0, 2);
  const extraStudents = prioritizedStudents.slice(2);

  const previewRubricRows = filteredRubricRows.slice(0, 2);
  const extraRubricRows = filteredRubricRows.slice(2);

  // Surface the 2 highest-deviation solver diagnostics first
  const prioritizedSolverRows = [...filteredSolverRows].sort(
    (a, b) => b.percentDeviation - a.percentDeviation
  );
  const previewSolverRows = prioritizedSolverRows.slice(0, 2);
  const extraSolverRows = prioritizedSolverRows.slice(2);

  const activeReviewStudent = useMemo(
    () => visibleStudents.find((s) => s.id === activeReviewStudentId) || null,
    [visibleStudents, activeReviewStudentId]
  );

  const activeReviewRubric = useMemo(
    () => rubricRows.find((r) => r.studentId === activeReviewStudentId) || null,
    [rubricRows, activeReviewStudentId]
  );

  const handleOpenStudentReview = (studentId: string) => {
    labSound.playClick();
    if (activeReviewStudentId === studentId) {
      setActiveReviewStudentId(null);
      return;
    }
    const existing = gradeOverrides[studentId];
    setActiveReviewStudentId(studentId);
    setDraftAdjustment(existing?.adjustment ?? 0);
    setDraftFeedbackText(existing?.feedbackNote ?? '');
    setFeedbackNotice(null);
  };

  const handleSaveAndSendReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReviewStudent) return;
    labSound.playSuccessChime();
    const cleanNote = draftFeedbackText.trim();
    const overridePayload: TeacherGradeOverride = {
      adjustment: draftAdjustment,
      feedbackNote: cleanNote,
      updatedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    onSaveGradeOverride?.(activeReviewStudent.id, overridePayload);
    if (cleanNote && onSendTeacherFeedback) {
      const scoreSuffix =
        draftAdjustment !== 0
          ? ` (Penyesuaian skor guru: ${draftAdjustment > 0 ? `+${draftAdjustment}` : draftAdjustment} poin)`
          : '';
      onSendTeacherFeedback(activeReviewStudent.id, `${cleanNote}${scoreSuffix}`);
    }
    setFeedbackNotice(
      `Koreksi & umpan balik untuk ${activeReviewStudent.name} telah disimpan${cleanNote ? ' dan dikirim ke siswa' : ''}.`
    );
  };

  const renderStudentActivityRow = (stu: StudentProgressItem) => {
    const isSelected = activeReviewStudentId === stu.id;
    const override = gradeOverrides[stu.id];
    return (
      <tr
        key={stu.id}
        className={`hover:bg-[var(--comfort-surface-subtle)] transition-colors ${
          isSelected ? 'bg-[var(--comfort-accent-soft)]/50' : ''
        }`}
      >
        <td className="py-3 pr-3 align-middle">
          <div className="font-semibold text-[var(--comfort-text)]">{stu.name}</div>
          <div className="text-[var(--comfort-text-muted)] mt-0.5">
            {stu.groupId} · {stu.lastActive}
          </div>
        </td>
        <td className="py-3 px-3 align-middle">
          <div className="text-[var(--comfort-text)] font-medium">{stu.currentActivity}</div>
          <div className="text-[var(--comfort-text-muted)] font-mono mt-0.5">
            Modul: Praktikum {stu.activeDomain}
          </div>
          {stu.status === 'Butuh Bantuan' && stu.helpReason && (
            <div
              data-testid={`teacher-student-help-reason-${stu.id}`}
              className="mt-1 text-2xs text-[var(--comfort-warning)] font-medium leading-snug"
            >
              Kendala{stu.helpRequestedAt ? ` (${stu.helpRequestedAt})` : ''}: {stu.helpReason}
            </div>
          )}
        </td>
        <td className="py-3 px-3 align-middle font-mono tabular-nums text-[var(--comfort-text)]">
          <div>{stu.trialsRecorded} Percobaan</div>
          <div className="text-[var(--comfort-text-muted)]">
            {stu.tasksCompleted}/{stu.totalTasks} Tugas
          </div>
        </td>
        <td className="py-3 px-3 align-middle w-32">
          <div className="flex items-center justify-between font-mono tabular-nums mb-1">
            <span className="font-semibold text-[var(--comfort-text)]">{stu.completionPct}%</span>
          </div>
          <div className="w-full h-2 bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                stu.completionPct >= 80
                  ? 'bg-[var(--comfort-success)]'
                  : stu.completionPct >= 50
                    ? 'bg-[var(--comfort-accent)]'
                    : 'bg-[var(--comfort-warning)]'
              }`}
              style={{ width: `${stu.completionPct}%` }}
            />
          </div>
        </td>
        <td className="py-3 px-3 align-middle font-mono whitespace-nowrap">
          {stu.status === 'Selesai' && (
            <span className="text-[var(--comfort-success)] font-semibold">Selesai</span>
          )}
          {stu.status === 'Nominal' && (
            <span className="text-[var(--comfort-accent)] font-semibold">Aktif</span>
          )}
          {stu.status === 'Butuh Bantuan' && (
            <span className="text-[var(--comfort-warning)] font-semibold">Butuh Arahan</span>
          )}
        </td>
        <td className="py-3 pl-3 align-middle text-right whitespace-nowrap">
          <button
            type="button"
            data-testid={`teacher-review-student-btn-${stu.id}`}
            onClick={() => handleOpenStudentReview(stu.id)}
            className={`px-2.5 py-1.5 rounded-lg text-2xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
              isSelected
                ? 'comfort-tab-active'
                : override
                  ? 'bg-[var(--comfort-success-soft)] text-[var(--comfort-success)] border border-[var(--comfort-success-border)]'
                  : 'comfort-btn-secondary'
            }`}
          >
            <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{override ? 'Terkoreksi ✓' : 'Beri Arahan'}</span>
          </button>
        </td>
      </tr>
    );
  };

  const renderRubricRow = (row: ReturnType<typeof calculateStudentRubric>) => {
    const override = gradeOverrides[row.studentId];
    const adjusted = computeAdjustedGradeMeta(row.finalTotalScore, override?.adjustment ?? 0);
    const isSelected = activeReviewStudentId === row.studentId;
    return (
      <tr
        key={row.studentId}
        className={`hover:bg-[var(--comfort-surface-subtle)] transition-colors ${
          isSelected ? 'bg-[var(--comfort-accent-soft)]/50' : ''
        }`}
      >
        <td className="py-3 pr-3 font-sans">
          <div className="font-semibold text-[var(--comfort-text)]">{row.studentName}</div>
          <div className="text-[var(--comfort-text-muted)]">{row.groupId}</div>
        </td>
        <td className="py-3 px-3 text-right text-[var(--comfort-text)]">{row.experimentScore}</td>
        <td className="py-3 px-3 text-right text-[var(--comfort-text)]">
          {row.regressionAnalysisScore}
        </td>
        <td className="py-3 px-3 text-right text-[var(--comfort-text)]">{row.collaborationScore}</td>
        <td className="py-3 px-3 text-right text-[var(--comfort-text)]">{row.worksheetQuizScore}</td>
        <td className="py-3 px-3 text-right font-bold text-[var(--comfort-text)] text-sm">
          <span>{adjusted.finalScore}</span>
          {override && override.adjustment !== 0 && (
            <span className="ml-1 text-2xs font-mono text-[var(--comfort-accent)]">
              ({override.adjustment > 0 ? `+${override.adjustment}` : override.adjustment})
            </span>
          )}
        </td>
        <td className="py-3 px-3 whitespace-nowrap">
          <span
            className={`font-semibold ${
              adjusted.letterGrade === 'A'
                ? 'text-[var(--comfort-success)]'
                : adjusted.letterGrade === 'B'
                  ? 'text-[var(--comfort-accent)]'
                  : 'text-[var(--comfort-warning)]'
            }`}
          >
            Grade {adjusted.letterGrade} · {adjusted.predicate}
          </span>
        </td>
        <td className="py-3 pl-3 text-right font-sans whitespace-nowrap">
          <button
            type="button"
            data-testid={`teacher-rubric-adjust-btn-${row.studentId}`}
            onClick={() => handleOpenStudentReview(row.studentId)}
            className="px-2.5 py-1 rounded-lg comfort-btn-secondary text-2xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3 text-[var(--comfort-accent)]" aria-hidden="true" />
            <span>Koreksi</span>
          </button>
        </td>
      </tr>
    );
  };

  const renderSolverRow = (ev: TheoreticalSolverRubricEvaluation) => (
    <tr key={ev.studentId} className="hover:bg-[var(--comfort-surface-subtle)]">
      <td className="py-2.5 pr-3">
        <div className="font-semibold text-[var(--comfort-text)]">{ev.studentName}</div>
        <div className="text-2xs text-[var(--comfort-text-muted)]">{ev.moduleTitle}</div>
      </td>
      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--comfort-text)]">
        {ev.theoreticalSolverValue.toFixed(2)}
      </td>
      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--comfort-text)]">
        {ev.observedValue.toFixed(2)}
      </td>
      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--comfort-warning)] font-semibold">
        {ev.percentDeviation.toFixed(2)}%
      </td>
      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[var(--comfort-success)]">
        {ev.totalScore}/100 ({ev.letterGrade})
      </td>
      <td className="py-2.5 pl-3 text-2xs text-[var(--comfort-text-muted)] max-w-md leading-relaxed comfort-report-prose">
        {ev.diagnosticFeedback}
      </td>
    </tr>
  );

  return (
    <div className="lg:col-span-12 space-y-5">
      <ClassLeaderboardCard students={visibleStudents} />

      {/* Teacher Search, Status Filter & Quick Gradebook Toolbar */}
      <div
        data-testid="teacher-rubric-filter-bar"
        className="bg-[var(--comfort-surface)] border border-[var(--comfort-border)] rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search
              className="w-3.5 h-3.5 text-[var(--comfort-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="teacher-rubric-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama siswa, kelompok, atau modul..."
              className="w-full min-h-[36px] pl-8 pr-3 py-1.5 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-xs text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] focus:outline-none focus:border-[var(--comfort-accent)]"
            />
          </div>

          <div
            role="group"
            aria-label="Filter Status Progres Siswa"
            className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] text-2xs"
          >
            {(
              [
                { id: 'Semua', label: 'Semua', testId: 'teacher-status-filter-all' },
                { id: 'Butuh Bantuan', label: 'Butuh Arahan', testId: 'teacher-status-filter-help' },
                { id: 'Nominal', label: 'Aktif', testId: 'teacher-status-filter-nominal' },
                { id: 'Selesai', label: 'Selesai', testId: 'teacher-status-filter-done' },
              ] as const
            ).map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={tab.testId}
                  onClick={() => {
                    labSound.playClick();
                    setStatusFilter(tab.id);
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--comfort-surface)] text-[var(--comfort-accent)] shadow-2xs'
                      : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="teacher-lms-format-select" className="text-2xs font-medium text-[var(--comfort-text-muted)]">
            Format LMS:
          </label>
          <select
            id="teacher-lms-format-select"
            data-testid="teacher-lms-format-select"
            value={selectedLmsFormat}
            onChange={(e) => setSelectedLmsFormat(e.target.value as 'classroom' | 'moodle' | 'excel')}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-xs font-medium text-[var(--comfort-text)] cursor-pointer focus:outline-none focus:border-[var(--comfort-accent)]"
          >
            <option value="excel">Excel / CSV Standar</option>
            <option value="classroom">Google Classroom CSV</option>
            <option value="moodle">Moodle Gradebook CSV</option>
          </select>
          <button
            type="button"
            onClick={() => onExportLmsGradebookCSV(selectedLmsFormat)}
            className="comfort-btn-secondary px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
            <span>Unduh Format Terpilih</span>
          </button>
        </div>
      </div>

      {/* Inline Teacher Grading & 1-Click Pedagogical Feedback Drawer */}
      {activeReviewStudent && activeReviewRubric && (
        <section
          data-testid="teacher-inline-grade-panel"
          aria-label={`Panel Koreksi dan Umpan Balik Guru untuk ${activeReviewStudent.name}`}
          className="rounded-xl border border-[var(--comfort-accent-border)] bg-[var(--comfort-surface)] p-4 shadow-sm space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--comfort-border)] pb-2.5">
            <div>
              <div className="text-xs font-bold text-[var(--comfort-text)]">
                Koreksi &amp; Umpan Balik Siswa: {activeReviewStudent.name} ({activeReviewStudent.groupId})
              </div>
              <div className="text-2xs text-[var(--comfort-text-muted)]">
                Modul: {activeReviewStudent.currentActivity} · Skor Dasar Rubrik:{' '}
                <strong className="font-mono text-[var(--comfort-text)]">
                  {activeReviewRubric.finalTotalScore}/100
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveReviewStudentId(null)}
              aria-label="Tutup panel koreksi siswa"
              className="p-1.5 rounded-lg text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSaveAndSendReview} className="space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left: Score Adjustment Slider & Live Final Grade Preview */}
              <div className="lg:col-span-4 p-3 rounded-lg bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="teacher-score-adjustment-input" className="font-semibold text-[var(--comfort-text)]">
                    Penyesuaian Nilai Guru
                  </label>
                  <span className="font-mono font-bold text-[var(--comfort-accent)] tabular-nums">
                    {draftAdjustment > 0 ? `+${draftAdjustment}` : draftAdjustment} poin
                  </span>
                </div>
                <input
                  id="teacher-score-adjustment-input"
                  data-testid="teacher-score-adjustment-input"
                  type="range"
                  min={-15}
                  max={15}
                  step={1}
                  value={draftAdjustment}
                  onChange={(e) => setDraftAdjustment(Number(e.target.value))}
                  className="w-full accent-[var(--comfort-accent)] cursor-pointer"
                />
                <div className="flex items-center justify-between text-2xs text-[var(--comfort-text-muted)] pt-1 border-t border-[var(--comfort-border)]">
                  <span>Nilai Akhir Setelah Koreksi:</span>
                  {(() => {
                    const previewMeta = computeAdjustedGradeMeta(
                      activeReviewRubric.finalTotalScore,
                      draftAdjustment
                    );
                    return (
                      <strong className="font-mono text-xs text-[var(--comfort-success)] tabular-nums">
                        {previewMeta.finalScore}/100 (Grade {previewMeta.letterGrade})
                      </strong>
                    );
                  })()}
                </div>
              </div>

              {/* Right: 1-Click Pedagogical Feedback Templates + Custom Note */}
              <div className="lg:col-span-8 space-y-2">
                <div className="text-2xs font-semibold text-[var(--comfort-text-muted)]">
                  Templat Umpan Balik Cepat (1-Klik):
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PEDAGOGICAL_FEEDBACK_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      data-testid={`teacher-feedback-template-${tpl.id}`}
                      onClick={() => {
                        labSound.playClick(620);
                        setDraftFeedbackText(tpl.text);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] hover:border-[var(--comfort-accent)] text-2xs font-medium text-[var(--comfort-text)] transition-colors cursor-pointer"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={2}
                  data-testid="teacher-feedback-note-input"
                  value={draftFeedbackText}
                  onChange={(e) => setDraftFeedbackText(e.target.value)}
                  placeholder="Tulis catatan koreksi atau pilih templat umpan balik di atas untuk dikirim langsung ke layar siswa..."
                  className="w-full rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] px-3 py-2 text-xs text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] focus:outline-none focus:border-[var(--comfort-accent)]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {feedbackNotice ? (
                    <span
                      data-testid="teacher-inline-feedback-confirm"
                      className="text-2xs font-semibold text-[var(--comfort-success)] inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{feedbackNotice}</span>
                    </span>
                  ) : (
                    <span className="text-2xs text-[var(--comfort-text-muted)]">
                      Perubahan nilai otomatis diterapkan ke tabel rubrik dan ekspor CSV kelas.
                    </span>
                  )}

                  <button
                    type="submit"
                    data-testid="teacher-send-inline-feedback-btn"
                    className="comfort-btn-primary px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Simpan Nilai &amp; Kirim Umpan Balik</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        </section>
      )}

      <AccordionGroup className="space-y-4">
        {/* 1. Student Live Activity Table (2 priority rows visible initially) */}
        <Accordion
          title="Pemantauan Aktivitas & Progres Siswa"
          subtitle="Memantau parameter aktif, jumlah rekaman data, dan penyelesaian tugas tiap siswa"
          meta={`${filteredStudents.length} siswa`}
          icon={<Activity className="w-4 h-4 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />}
          collapsedLabel={`Lihat semua ${filteredStudents.length} siswa`}
          expandedLabel="Tampilkan 2 prioritas utama"
          collapsedHint="Menampilkan 2 siswa prioritas terlebih dahulu agar tabel mudah dipindai"
          expandedHint="Menampilkan seluruh daftar aktivitas siswa kelas"
          hiddenCount={extraStudents.length > 0 ? extraStudents.length : undefined}
          testId="teacher-activity-accordion"
          toggleTestId="teacher-activity-detail-toggle"
          previewClassName="px-4 sm:px-5 py-3 overflow-x-auto"
          contentClassName="px-4 sm:px-5 pb-4 pt-2 border-t border-[var(--comfort-border)] overflow-x-auto"
          preview={
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--comfort-border)] text-xs font-semibold text-[var(--comfort-text-muted)]">
                  <th className="py-2 pr-3">Nama Siswa &amp; Kelompok</th>
                  <th className="py-2 px-3">Aktivitas Eksperimen Saat Ini</th>
                  <th className="py-2 px-3">Data &amp; Tugas</th>
                  <th className="py-2 px-3">Progres</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 pl-3 text-right">Tindak Lanjut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--comfort-border)] text-xs">
                {previewStudents.map(renderStudentActivityRow)}
              </tbody>
            </table>
          }
        >
          {extraStudents.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <tbody className="divide-y divide-[var(--comfort-border)] text-xs">
                {extraStudents.map(renderStudentActivityRow)}
              </tbody>
            </table>
          ) : null}
        </Accordion>

        {/* 2. Automated Rubric Grading Matrix & Class CSV Export (2 rows visible initially) */}
        <Accordion
          title="Matriks Rubrik Penilaian Otomatis & Rekap Nilai Kelas"
          subtitle="Eksperimen (25%) · Analisis Regresi (25%) · Kolaborasi (25%) · Skor LKS/Kuis (25%)"
          meta={`${filteredRubricRows.length} siswa`}
          icon={<FileCheck2 className="w-4 h-4 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />}
          collapsedLabel="Lihat matriks rubrik lengkap"
          expandedLabel="Tampilkan 2 baris ringkas"
          collapsedHint="2 baris rekap rubrik ditampilkan awal · klik untuk membuka seluruh kelas"
          expandedHint="Seluruh matriks nilai rubrik kelas ditampilkan"
          hiddenCount={extraRubricRows.length > 0 ? extraRubricRows.length : undefined}
          testId="teacher-rubric-matrix-accordion"
          toggleTestId="teacher-rubric-matrix-toggle"
          previewClassName="px-4 sm:px-5 py-3 overflow-x-auto"
          contentClassName="px-4 sm:px-5 pb-4 pt-2 border-t border-[var(--comfort-border)] overflow-x-auto"
          headerRight={
            <>
              <button
                type="button"
                data-testid="export-lms-gradebook-csv-btn"
                onClick={() => onExportLmsGradebookCSV(selectedLmsFormat)}
                className="comfort-btn-primary flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ekspor CSV LMS</span>
              </button>
              <button
                type="button"
                data-testid="export-class-grades-csv-btn"
                onClick={onExportClassGradesCSV}
                className="comfort-btn-secondary flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
                <span>Rekap Nilai (CSV)</span>
              </button>
            </>
          }
          preview={
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--comfort-border)] text-xs font-semibold text-[var(--comfort-text-muted)]">
                  <th className="py-2 pr-3">Nama Siswa &amp; Kelompok</th>
                  <th className="py-2 px-3 text-right">Eksperimen (25%)</th>
                  <th className="py-2 px-3 text-right">Regresi Data (25%)</th>
                  <th className="py-2 px-3 text-right">Kolaborasi (25%)</th>
                  <th className="py-2 px-3 text-right">Skor LKS (25%)</th>
                  <th className="py-2 px-3 text-right">Nilai Akhir</th>
                  <th className="py-2 px-3">Predikat Rubrik</th>
                  <th className="py-2 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--comfort-border)] text-xs font-mono tabular-nums">
                {previewRubricRows.map(renderRubricRow)}
              </tbody>
            </table>
          }
        >
          {extraRubricRows.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <tbody className="divide-y divide-[var(--comfort-border)] text-xs font-mono tabular-nums">
                {extraRubricRows.map(renderRubricRow)}
              </tbody>
            </table>
          ) : null}
        </Accordion>

        {/* 3. RK4 / Velocity Verlet Solver Diagnostic Matrix (top 2 highest deviation visible initially) */}
        <Accordion
          title="Auto-Grading Diagnostik vs Solver Numerik RK4 / Velocity Verlet"
          subtitle="Membandingkan regresi & propagasi ralat ketidakpastian siswa terhadap referensi solver teoretis"
          meta={`${filteredSolverRows.length} evaluasi`}
          icon={<Cpu className="w-4 h-4 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />}
          collapsedLabel="Lihat semua diagnostik solver"
          expandedLabel="Tampilkan 2 deviasi tertinggi"
          collapsedHint="Menampilkan 2 siswa dengan deviasi tertinggi untuk tindak lanjut cepat"
          expandedHint="Menampilkan seluruh matriks umpan balik diagnostik RK4"
          hiddenCount={extraSolverRows.length > 0 ? extraSolverRows.length : undefined}
          testId="teacher-solver-diagnostic-accordion"
          toggleTestId="teacher-solver-diagnostic-toggle"
          previewClassName="px-4 sm:px-5 py-3 overflow-x-auto"
          contentClassName="px-4 sm:px-5 pb-4 pt-2 border-t border-[var(--comfort-border)] overflow-x-auto"
          preview={
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--comfort-border)] font-semibold text-[var(--comfort-text-muted)]">
                  <th className="py-2 pr-3">Siswa &amp; Modul</th>
                  <th className="py-2 px-3 text-right">Target Solver</th>
                  <th className="py-2 px-3 text-right">Terukur</th>
                  <th className="py-2 px-3 text-right">% Deviasi</th>
                  <th className="py-2 px-3 text-right">Skor Solver</th>
                  <th className="py-2 pl-3">Feedback Diagnostik Otomatis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--comfort-border)]">
                {previewSolverRows.map(renderSolverRow)}
              </tbody>
            </table>
          }
        >
          {extraSolverRows.length > 0 ? (
            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-[var(--comfort-border)]">
                {extraSolverRows.map(renderSolverRow)}
              </tbody>
            </table>
          ) : null}
        </Accordion>
      </AccordionGroup>
    </div>
  );
};

