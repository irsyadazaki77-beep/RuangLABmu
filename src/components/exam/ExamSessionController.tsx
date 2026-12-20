import React, { useEffect, useState, useRef } from 'react';
import {
  Clock,
  ShieldAlert,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Send,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { labSound } from '../../utils/soundEngine';

export interface ExamSessionControllerProps {
  studentName: string;
  studentGroup: string;
  moduleId: string;
  domain: string;
  ws?: WebSocket | null;
  isSubmissionLocked: boolean;
  onLockSubmission: () => void;
  onAutoSubmitExam: () => Promise<void> | void;
  children?: React.ReactNode;
}

function parseExamConfigFromUrl(): { enabled: boolean; durationMinutes: number } {
  if (typeof window === 'undefined') {
    return { enabled: false, durationMinutes: 30 };
  }
  const params = new URLSearchParams(window.location.search);
  const mode = (params.get('mode') || '').toLowerCase();
  const durationRaw = Number(params.get('duration'));
  const durationMinutes =
    Number.isFinite(durationRaw) && durationRaw > 0 ? Math.min(180, durationRaw) : 30;
  return {
    enabled: mode === 'exam',
    durationMinutes,
  };
}

export const ExamSessionController: React.FC<ExamSessionControllerProps> = ({
  studentName,
  studentGroup,
  moduleId,
  ws,
  isSubmissionLocked,
  onLockSubmission,
  onAutoSubmitExam,
  children,
}) => {
  const { t } = useTranslation();
  const initialConfig = parseExamConfigFromUrl();

  const storageKey = `ruanglab:exam:${moduleId}`;
  const loadSavedExamState = (): { remainingSeconds?: number; tabViolationCount?: number } => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as { remainingSeconds?: number; tabViolationCount?: number }) : {};
    } catch {
      return {};
    }
  };
  const savedExam = loadSavedExamState();

  const [isExamMode, setIsExamMode] = useState<boolean>(initialConfig.enabled);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    const defaultSec = Math.round(initialConfig.durationMinutes * 60);
    return typeof savedExam.remainingSeconds === 'number' && savedExam.remainingSeconds >= 0
      ? Math.min(defaultSec, savedExam.remainingSeconds)
      : defaultSec;
  });
  const [tabViolationCount, setTabViolationCount] = useState<number>(() =>
    typeof savedExam.tabViolationCount === 'number' && savedExam.tabViolationCount >= 0
      ? savedExam.tabViolationCount
      : 0
  );
  const [lastViolationSent, setLastViolationSent] = useState<boolean>(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState<boolean>(false);
  const [antiCheatWarningMessage, setAntiCheatWarningMessage] = useState<string | null>(null);
  const [autoSubmittedNotice, setAutoSubmittedNotice] = useState<boolean>(false);

  const hasAutoSubmittedRef = useRef<boolean>(false);

  // Sync URL queries if changed externally
  useEffect(() => {
    const cfg = parseExamConfigFromUrl();
    if (cfg.enabled) {
      setIsExamMode(true);
      const saved = loadSavedExamState();
      const defaultSec = Math.round(cfg.durationMinutes * 60);
      setRemainingSeconds(
        typeof saved.remainingSeconds === 'number' && saved.remainingSeconds >= 0
          ? Math.min(defaultSec, saved.remainingSeconds)
          : defaultSec
      );
      if (typeof saved.tabViolationCount === 'number' && saved.tabViolationCount >= 0) {
        setTabViolationCount(saved.tabViolationCount);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId]);

  // Persist remaining exam timer & violation count across accidental reload
  useEffect(() => {
    if (!isExamMode || typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(
        storageKey,
        JSON.stringify({ remainingSeconds, tabViolationCount })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [isExamMode, storageKey, remainingSeconds, tabViolationCount]);

  // Countdown Timer Effect
  useEffect(() => {
    if (!isExamMode || isSubmissionLocked) return;

    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          if (!hasAutoSubmittedRef.current) {
            hasAutoSubmittedRef.current = true;
            onLockSubmission();
            setAutoSubmittedNotice(true);
            void onAutoSubmitExam();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isExamMode, isSubmissionLocked, onAutoSubmitExam, onLockSubmission]);

  // Anti-Cheat Tab Monitor (use document.visibilitychange to avoid OS popup/print false positives)
  useEffect(() => {
    if (!isExamMode || isSubmissionLocked) return;

    let lastTriggerTs = 0;

    const triggerAntiCheatAlert = () => {
      const now = Date.now();
      if (now - lastTriggerTs < 1200) return;
      lastTriggerTs = now;

      const warningText = 'Peringatan: Tetap berada di halaman praktikum selama ujian!';
      setAntiCheatWarningMessage(warningText);
      const isWsOpen = Boolean(ws && ws.readyState === WebSocket.OPEN);
      setLastViolationSent(isWsOpen);

      setTabViolationCount((c) => {
        const nextCount = c + 1;

        // Send warning log to server via WebSocket when connected
        if (isWsOpen && ws) {
          try {
            ws.send(
              JSON.stringify({
                type: 'notification:push',
                payload: {
                  id: `notif-anticheat-${now}`,
                  timestamp: new Date().toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }),
                  severity: 'critical',
                  domain: 'Pengajar',
                  title: `Peringatan Anti-Cheat Ujian: ${studentName}`,
                  message: `${studentName} (${studentGroup}) terdeteksi beralih tab pada modul ${moduleId} (Pelanggaran ke-${nextCount}).`,
                },
              })
            );
          } catch {
            setLastViolationSent(false);
          }
        }
        return nextCount;
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' || document.hidden) {
        triggerAntiCheatAlert();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isExamMode, isSubmissionLocked, studentName, studentGroup, moduleId, ws]);

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const isUrgent = remainingSeconds <= 300 && remainingSeconds > 0;

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* Top Controlled Exam Bar when Exam Mode is Active */}
      {isExamMode && (
        <div
          role="region"
          aria-label="Pengawas Mode Ujian Praktikum Terkontrol"
          className="shrink-0 bg-[var(--comfort-surface)] text-[var(--comfort-text)] border-b border-rose-500/40 px-4 py-2 flex flex-wrap items-center justify-between gap-3 z-40"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-rose-600 dark:text-rose-400">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{t('exam.bannerTitle')}</span>
            </span>

            <span className="text-[var(--comfort-text-muted)]" aria-hidden="true">
              ·
            </span>

            {/* Countdown Timer */}
            <div
              data-testid="exam-countdown-timer"
              className={`flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold px-2.5 py-0.5 rounded-lg border tabular-nums ${
                remainingSeconds === 0
                  ? 'bg-rose-500/15 border-rose-500/50 text-rose-700 dark:text-rose-300'
                  : isUrgent
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-800 dark:text-amber-300'
                  : 'bg-[var(--comfort-surface-subtle)] border-[var(--comfort-border)] text-sky-700 dark:text-sky-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {t('exam.timeLeft')}: {formattedTime}
              </span>
            </div>

            {/* Tab Monitor Violation Counter */}
            <div className="text-xs text-[var(--comfort-text-muted)] font-mono tabular-nums">
              {t('exam.tabSwitchCount')}:{' '}
              <strong
                className={
                  tabViolationCount > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }
              >
                {tabViolationCount}
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSubmissionLocked ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>{t('exam.lockedStatus')}</span>
              </span>
            ) : confirmSubmitOpen ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs">
                <span className="font-semibold text-[var(--comfort-text)]">Kunci jawaban sekarang?</span>
                <button
                  type="button"
                  onClick={() => {
                    labSound.playSuccessChime();
                    setConfirmSubmitOpen(false);
                    hasAutoSubmittedRef.current = true;
                    onLockSubmission();
                    void onAutoSubmitExam();
                  }}
                  className="px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  Ya, Kunci
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="px-2 py-0.5 rounded border border-[var(--comfort-border)] hover:bg-[var(--comfort-surface-subtle)] cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kumpulkan &amp; Kunci Ujian Sekarang</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Anti-Cheat Tab Switch Warning Alert */}
      {isExamMode && antiCheatWarningMessage && (
        <div
          role="alert"
          data-testid="exam-anticheat-alert"
          className="shrink-0 bg-amber-500 text-slate-950 px-4 py-2 flex items-center justify-between gap-3 text-xs font-bold z-40"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{antiCheatWarningMessage}</span>
            <span className="font-mono text-2xs opacity-80">
              {lastViolationSent
                ? `(Tercatat & terkirim ke pengawas · Pelanggaran #${tabViolationCount})`
                : `(Tercatat lokal pada perangkat ini; pengawas sedang offline · Pelanggaran #${tabViolationCount})`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAntiCheatWarningMessage(null)}
            className="px-2.5 py-0.5 rounded bg-slate-950/15 hover:bg-slate-950/25 text-slate-950 font-semibold cursor-pointer"
          >
            Saya Mengerti
          </button>
        </div>
      )}

      {/* Auto-Submit Notification Banner when Timer Reaches 00:00 */}
      {isExamMode && autoSubmittedNotice && (
        <div
          role="status"
          className="shrink-0 bg-emerald-600 text-white px-4 py-2 flex items-center justify-between gap-3 text-xs font-bold z-40"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t('exam.autoSubmitted')}</span>
          </div>
          <button
            type="button"
            onClick={() => setAutoSubmittedNotice(false)}
            className="px-2.5 py-0.5 rounded bg-white/20 hover:bg-white/30 text-white font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Wrapped Workspace Content */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>
    </div>
  );
};
