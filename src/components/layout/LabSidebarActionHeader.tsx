import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check } from 'lucide-react';
import { labSound } from '../../utils/soundEngine';
import { LAB_EVENTS, subscribeLabEvent } from '../../utils/labEventBus';

export interface LabSidebarActionHeaderProps {
  recordsCount: number;
  minRequired?: number;
  accentColor?: 'sky' | 'teal' | 'emerald';
  onRecordTrial: () => void;
  onProceedToAnalysis?: () => void;
}

export const LabSidebarActionHeader: React.FC<LabSidebarActionHeaderProps> = ({
  recordsCount,
  minRequired = 3,
  onRecordTrial,
  onProceedToAnalysis,
}) => {
  const isReady = recordsCount >= minRequired;
  const [justRecorded, setJustRecorded] = useState(false);
  const onRecordRef = useRef(onRecordTrial);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onRecordRef.current = onRecordTrial;
  }, [onRecordTrial]);

  const triggerRecordFeedback = () => {
    setJustRecorded(true);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      feedbackTimerRef.current = null;
      setJustRecorded(false);
    }, 900);
  };

  useEffect(() => {
    const unsub = subscribeLabEvent(LAB_EVENTS.RECORD_TRIAL, () => {
      onRecordRef.current();
      triggerRecordFeedback();
    });
    return () => {
      unsub();
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
    };
  }, []);

  return (
    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--comfort-border)]/70">
      <div className="flex items-center gap-2 min-w-0">
        {justRecorded ? (
          <Check className="w-3.5 h-3.5 text-[var(--comfort-success)] shrink-0" aria-hidden="true" />
        ) : (
          <Camera className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
        )}
        <span className="text-2xs font-semibold text-[var(--comfort-text)] tabular-nums truncate">
          {justRecorded
            ? `Data #${recordsCount} dicatat`
            : isReady
            ? `${recordsCount} data siap`
            : `Data ${recordsCount}/${minRequired}`}
        </span>
        <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
          {Array.from({ length: minRequired }).map((_, idx) => (
            <span
              key={idx}
              className={`w-1.5 h-1.5 rounded-full transition-colors ${
                recordsCount > idx ? 'bg-[var(--comfort-success)]' : 'bg-[var(--comfort-border)]'
              }`}
            />
          ))}
        </div>
      </div>

      {onProceedToAnalysis && (
        <button
          type="button"
          onClick={() => {
            labSound.playClick();
            onProceedToAnalysis();
          }}
          title={
            isReady
              ? 'Data sudah cukup — lanjutkan ke Grafik Regresi & LKS'
              : `Disarankan kumpulkan ${minRequired} variasi data dulu sebelum ke Grafik & LKS`
          }
          className={`min-h-[32px] px-2.5 py-1.5 inline-flex items-center rounded-md text-2xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            isReady
              ? 'bg-[var(--comfort-success)] text-white'
              : 'text-[var(--comfort-accent)] hover:bg-[var(--comfort-accent-soft)]'
          }`}
        >
          Grafik &amp; LKS →
        </button>
      )}
    </div>
  );
};
