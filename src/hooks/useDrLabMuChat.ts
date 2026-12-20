import { useState, useMemo, useEffect, useRef } from 'react';
import { apiFetch } from '../utils/apiClient';
import { capture3DCanvasSnapshot } from './drLabMuVisionHelper';
import {
  speakNarration,
  stopNarration,
  voiceNarration,
} from '../utils/voiceNarrationEngine';
import {
  ScienceDomain,
  AcademicLevel,
  PhysicsParams,
  ChemistryParams,
  AstronomyParams,
  BiologyTelemetryContext,
  ExperimentRecord,
  DrLabMuStructuredResponse,
  buildDrLabMuTelemetry,
  generateSocraticDrLabMuResponse,
} from '../utils/scienceEngine';
import { generateOfflineSocraticMentorResponse } from '../utils/offlineDrLabMuEngine';
import { labSound } from '../utils/soundEngine';
import { DrLabMuUIAction, sanitizeDrLabMuUIActions } from '../utils/drLabMuActions';
import { LAB_EVENTS, emitLabEvent } from '../utils/labEventBus';
import { useLabStore } from '../stores/useLabStore';

export function executeDrLabMuUIAction(action: DrLabMuUIAction): void {
  const labStore = useLabStore.getState();
  switch (action.type) {
    case 'FOCUS_CAMERA':
    case 'TOGGLE_XRAY': {
      emitLabEvent(LAB_EVENTS.AI_UI_ACTION, action);
      break;
    }
    case 'HIGHLIGHT_SLIDER': {
      labStore.highlightParamSlider(action.paramKey, action.durationMs);
      emitLabEvent(LAB_EVENTS.AI_UI_ACTION, action);
      break;
    }
    case 'SET_SIMULATION_STATE': {
      if (action.action === 'play') {
        if (!labStore.isSimulating) {
          labStore.toggleSimulation();
        }
      } else if (action.action === 'pause') {
        labStore.setIsSimulating(false);
        emitLabEvent(LAB_EVENTS.TOGGLE_SIMULATION, { isSimulating: false });
      } else if (action.action === 'reset') {
        labStore.triggerResetTrial();
      }
      break;
    }
  }
}

export interface ConversationTurn {
  id: string;
  timestamp: string;
  studentQuery: string;
  educationLevelLabel: string;
  topic: string;
  rSquared: number;
  response: DrLabMuStructuredResponse;
  snapshotPreviewUrl?: string;
}

export const READABLE_TOPIC_NAME: Record<string, string> = {
  'newton-incline': 'Hukum II Newton & Bidang Miring',
  'projectile-gravity': 'Gerak Parabola & Gravitasi',
  'projectile-motion': 'Gerak Parabola (Projektil)',
  'collision-momentum': 'Tumbukan & Momentum',
  'spring-hooke': 'Osilasi Pegas Hooke',
  'orbital-gravity': 'Gravitasi Dua Massa',
  'gravity-orbital': 'Gravitasi Universal & Orbit',
  'pendulum-harmonic': 'Bandul Sederhana Harmonis',
  'hukum-pendulum': 'Hukum Bandul Sederhana Harmonis',
  'stokes-viscosity': 'Viskositas Fluida & Hukum Stokes',
  'ohm-wheatstone': 'Hukum Ohm & Jembatan Wheatstone',
  'optics-young-slit': 'Interferensi Celah Ganda Young',
  'photoelectric-planck': 'Efek Fotolistrik & Konstanta Planck',
  'thermo-calorimetry': 'Termokimia & Kalorimetri',
  'acid-base-titration': 'Titrasi Asam-Basa',
  'titrasi-asam-basa': 'Titrasi Asam-Basa',
  'electrochemistry-cell': 'Sel Elektrokimia Galvani',
  'redox-electrochemistry': 'Sel Volta & Elektrokimia',
  'ideal-gas-boyle': 'Hukum Gas Ideal & Kompresi',
  'reaction-kinetics-arrhenius': 'Kinetika Laju Reaksi & Arrhenius',
  'spectrophotometry-beer': 'Spektrofotometri UV-Vis & Beer',
  'photosynthesis-ingenhousz': 'Fotosintesis Ingenhousz',
  'enzyme-catalase': 'Kinetika Enzim Katalase',
  'osmosis-plasmolysis': 'Osmosis & Plasmolisis Sel',
  'mikroskop-sel': 'Mikroskop & Struktur Organel Sel',
  'solar-kepler': 'Hukum Orbit Kepler',
  'hukum-kepler': 'Hukum-Hukum Orbit Kepler',
  'milkyway-galaxy': 'Rotasi Galaksi Bima Sakti',
  'milky-way-rotation': 'Rotasi Galaksi & Materi Gelap',
  'stellar-exoplanet': 'Spektrum Bintang & Transit',
  'exoplanet-transit': 'Kurva Transit Eksoplanet',
  'stellar-wien-spectrum': 'Hukum Wien & Spektroskopi',
  'hubble-expansion': 'Ekspansi Hubble & Redshift',
};

export interface UseDrLabMuChatProps {
  domain: ScienceDomain;
  academicLevel: AcademicLevel;
  physicsParams: PhysicsParams;
  chemistryParams: ChemistryParams;
  astronomyParams: AstronomyParams;
  biologyContext?: BiologyTelemetryContext;
  records: ExperimentRecord[];
  externalPromptRequest?: { id: number; prompt: string } | null;
}

export function parseRateLimitRetryAfter(
  retryAfterHeader: string | null | undefined,
  fallbackSeconds = 15
): number {
  if (!retryAfterHeader) return fallbackSeconds;
  const parsed = Number.parseInt(retryAfterHeader.trim(), 10);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.min(parsed, 120);
  }
  return fallbackSeconds;
}

export function formatFriendlyRateLimitMessage(retrySeconds: number): string {
  const sec = Math.max(1, Math.round(retrySeconds));
  return `Dr. LabMu sedang menganalisis banyak data, silakan tunggu beberapa detik (${sec} dtk) sebelum mengirim pertanyaan berikutnya.`;
}

export function useDrLabMuChat({
  domain,
  academicLevel,
  physicsParams,
  chemistryParams,
  astronomyParams,
  biologyContext,
  records,
  externalPromptRequest,
}: UseDrLabMuChatProps) {
  const [studentQuery, setStudentQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [streamingText, setStreamingText] = useState<string>('');
  const [isSpeakingAnswer, setIsSpeakingAnswer] = useState<boolean>(false);
  const [autoSpeakEnabled, setAutoSpeakEnabled] = useState<boolean>(false);
  const [isListeningVoice, setIsListeningVoice] = useState<boolean>(false);
  const [rateLimitCountdown, setRateLimitCountdown] = useState<number>(0);
  const [rateLimitMessage, setRateLimitMessage] = useState<string | null>(null);
  const [isOfflineMentorActive, setIsOfflineMentorActive] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? !navigator.onLine : false;
  });
  const recognitionRef = useRef<any>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const [historyByDomain, setHistoryByDomain] = useState<Record<string, ConversationTurn[]>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = window.localStorage.getItem('ruanglab:drlabmu-history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, ConversationTurn[]>;
        }
      }
    } catch {
      // Ignore malformed storage
    }
    return {};
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('ruanglab:drlabmu-history', JSON.stringify(historyByDomain));
    } catch {
      // Ignore storage quota errors (e.g., snapshot data URLs)
      try {
        const stripped: Record<string, ConversationTurn[]> = {};
        for (const [key, turns] of Object.entries(historyByDomain)) {
          stripped[key] = turns.map(({ snapshotPreviewUrl: _snap, ...rest }) => rest);
        }
        window.localStorage.setItem('ruanglab:drlabmu-history', JSON.stringify(stripped));
      } catch {
        // Ignore
      }
    }
  }, [historyByDomain]);

  const cancelStreaming = () => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    setIsStreaming(false);
    setIsLoading(false);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOfflineMentorActive(false);
    const handleOffline = () => setIsOfflineMentorActive(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (rateLimitCountdown <= 0) {
      setRateLimitMessage(null);
      return;
    }
    const timer = window.setInterval(() => {
      setRateLimitCountdown((prev) => {
        if (prev <= 1) {
          setRateLimitMessage(null);
          return 0;
        }
        const next = prev - 1;
        setRateLimitMessage(formatFriendlyRateLimitMessage(next));
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rateLimitCountdown]);

  useEffect(() => {
    const unsub = voiceNarration.subscribe((speaking) => {
      setIsSpeakingAnswer(speaking);
    });
    return () => {
      stopNarration();
      unsub();
    };
  }, []);

  const liveTelemetry = useMemo(
    () =>
      buildDrLabMuTelemetry(
        domain,
        academicLevel,
        physicsParams,
        chemistryParams,
        astronomyParams,
        records,
        'Analisis instan status praktikum 3D',
        biologyContext
      ),
    [
      domain,
      academicLevel,
      physicsParams,
      chemistryParams,
      astronomyParams,
      records,
      biologyContext,
    ]
  );

  const readableTopic = READABLE_TOPIC_NAME[liveTelemetry.topic] || liveTelemetry.topic;

  const defaultInitialTurn = useMemo<ConversationTurn>(() => {
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    const initialResponse = isOffline
      ? generateOfflineSocraticMentorResponse(liveTelemetry)
      : generateSocraticDrLabMuResponse(liveTelemetry);
    return {
      id: `init-dr-labmu-${domain}-${liveTelemetry.topic}`,
      timestamp: 'Aktif',
      studentQuery:
        liveTelemetry.analytics.rSquared < 0.85 &&
        liveTelemetry.recordedData.length >= 3
          ? 'Dok, kenapa titik data di grafik regresi saya melenceng?'
          : `Bimbing saya memahami eksperimen ${readableTopic} (${liveTelemetry.educationLevel}).`,
      educationLevelLabel: liveTelemetry.educationLevel,
      topic: readableTopic,
      rSquared: liveTelemetry.analytics.rSquared,
      response: initialResponse,
    };
  }, [liveTelemetry, domain, readableTopic]);

  const domainKey = `${domain}:${liveTelemetry.topic}`;
  const domainHistory = historyByDomain[domainKey] || [];
  const activeTurns = domainHistory.length > 0 ? domainHistory : [defaultInitialTurn];

  const handleAskDrLabMu = async (customQuery?: string) => {
    const queryToUse = (customQuery ?? studentQuery).trim();
    if (!queryToUse) return;
    labSound.playClick();
    setIsLoading(true);

    const payload = buildDrLabMuTelemetry(
      domain,
      academicLevel,
      physicsParams,
      chemistryParams,
      astronomyParams,
      records,
      queryToUse,
      biologyContext
    );

    let structuredResult: DrLabMuStructuredResponse | null = null;
    let authRequiredHit = false;

    // 1. Try dedicated structured Socratic endpoint if online
    const isClientOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (!isClientOffline) {
      const askController = new AbortController();
      const askTimeoutId = window.setTimeout(() => askController.abort(), 8000);
      try {
        const res = await apiFetch('/api/dr-labmu/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ telemetry: payload }),
          signal: askController.signal,
        });
        if (res.status === 401) {
          authRequiredHit = true;
          const localFallback = generateOfflineSocraticMentorResponse(payload);
          structuredResult = {
            ...localFallback,
            observation: `Anda belum masuk ke akun sehingga AI cloud tidak aktif (menampilkan panduan Sokratik lokal). Silakan masuk melalui menu Akun untuk menggunakan Dr. LabMu AI penuh.\n\n${localFallback.observation}`,
          };
        } else if (res.status === 429) {
          const retrySec = parseRateLimitRetryAfter(
            res.headers.get('Retry-After') || res.headers.get('RateLimit-Reset'),
            15
          );
          const friendlyMsg = formatFriendlyRateLimitMessage(retrySec);
          setRateLimitCountdown(retrySec);
          setRateLimitMessage(friendlyMsg);
          structuredResult = {
            observation: friendlyMsg,
            dataHighlight: `Server sedang memproses antrean analisis (HTTP 429). Silakan tunggu ${retrySec} detik sebelum mengirim pertanyaan berikutnya.`,
            socraticQuestion:
              'Sambil menunggu beberapa detik, perhatikan kembali kemiringan grafik regresi dan satuan variabel bebas Anda.',
            detectedTrigger: 'concept-analogy',
            formattedText: friendlyMsg,
          };
        } else if (res.ok) {
          const data = await res.json();
          if (data?.response?.observation && data?.response?.socraticQuestion) {
            const rawResp = data.response as DrLabMuStructuredResponse;
            structuredResult = {
              ...rawResp,
              uiActions: sanitizeDrLabMuUIActions(rawResp.uiActions),
            };
            setIsOfflineMentorActive(false);
          }
        }
      } catch {
        // fallback to secondary endpoint or local offline engine
      } finally {
        window.clearTimeout(askTimeoutId);
      }

      // 2. Try SSE streaming endpoint for progressive Dr. LabMu response if structured endpoint didn't respond
      if (!structuredResult && !authRequiredHit) {
        const streamController = new AbortController();
        streamAbortRef.current = streamController;
        const streamTimeoutId = window.setTimeout(() => streamController.abort(), 20_000);
        setIsStreaming(true);
        setStreamingText('');
        try {
          const chronologicalHistory = domainHistory
            .slice(0, 4)
            .reverse()
            .flatMap((turn) => [
              { role: 'user' as const, text: turn.studentQuery },
              {
                role: 'model' as const,
                text: `${turn.response.observation} ${turn.response.socraticQuestion}`,
              },
            ]);
          const res = await apiFetch('/api/ai/dr-labmu/stream', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'text/event-stream',
            },
            body: JSON.stringify({
              message: queryToUse,
              history: chronologicalHistory,
              telemetry: payload,
            }),
            signal: streamController.signal,
          });

          if (res.status === 429) {
            const retrySec = parseRateLimitRetryAfter(
              res.headers.get('Retry-After') || res.headers.get('RateLimit-Reset'),
              15
            );
            const friendlyMsg = formatFriendlyRateLimitMessage(retrySec);
            setRateLimitCountdown(retrySec);
            setRateLimitMessage(friendlyMsg);
            structuredResult = {
              observation: friendlyMsg,
              dataHighlight: `Server sedang memproses antrean analisis (HTTP 429). Silakan tunggu ${retrySec} detik sebelum mengirim pertanyaan berikutnya.`,
              socraticQuestion:
                'Sambil menunggu beberapa detik, perhatikan kembali kemiringan grafik regresi dan satuan variabel bebas Anda.',
              detectedTrigger: 'concept-analogy',
              formattedText: friendlyMsg,
            };
          } else if (res.ok && res.body) {
            const reader = res.body.getReader();
            const decoder = new TextDecoder('utf-8');
            let buffer = '';
            let assembled = '';
            let streamedActions: DrLabMuUIAction[] = [];

            const processEventBlock = (block: string) => {
              const lines = block.split('\n');
              let eventName = 'message';
              let dataRaw = '';
              for (const line of lines) {
                if (line.startsWith('event:')) {
                  eventName = line.slice(6).trim();
                } else if (line.startsWith('data:')) {
                  dataRaw += line.slice(5).trim();
                }
              }
              if (!dataRaw) return;
              try {
                const parsed = JSON.parse(dataRaw) as {
                  text?: string;
                  uiActions?: unknown;
                };
                if (eventName === 'chunk' && typeof parsed.text === 'string') {
                  assembled += parsed.text;
                  setStreamingText(assembled);
                } else if (eventName === 'actions' && Array.isArray(parsed.uiActions)) {
                  streamedActions = sanitizeDrLabMuUIActions(parsed.uiActions);
                }
              } catch {
                // Ignore malformed SSE JSON fragment
              }
            };

            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              let boundary = buffer.indexOf('\n\n');
              while (boundary !== -1) {
                const block = buffer.slice(0, boundary).trim();
                buffer = buffer.slice(boundary + 2);
                if (block) processEventBlock(block);
                boundary = buffer.indexOf('\n\n');
              }
            }
            if (buffer.trim()) {
              processEventBlock(buffer.trim());
            }

            if (assembled.trim()) {
              structuredResult = {
                observation: `Eksplorasi yang sangat baik di laboratorium virtual ${payload.domain} (${payload.educationLevel}).`,
                dataHighlight: assembled.trim(),
                socraticQuestion:
                  'Bagaimana hipotesis Anda bila parameter simulasi disesuaikan satu langkah lagi?',
                detectedTrigger: 'concept-analogy',
                formattedText: assembled.trim(),
                uiActions: streamedActions,
              };
              setIsOfflineMentorActive(false);
            }
          }
        } catch {
          // fallback to deterministic local engine
        } finally {
          window.clearTimeout(streamTimeoutId);
          streamAbortRef.current = null;
          setIsStreaming(false);
          setStreamingText('');
        }
      }
    }

    // 3. Guaranteed deterministic local pedagogical engine (100% Offline 3T Mode)
    if (!structuredResult) {
      structuredResult = generateOfflineSocraticMentorResponse(payload);
      setIsOfflineMentorActive(true);
    }

    const newTurn: ConversationTurn = {
      id: `turn-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      studentQuery: queryToUse,
      educationLevelLabel: payload.educationLevel,
      topic: READABLE_TOPIC_NAME[payload.topic] || payload.topic,
      rSquared: payload.analytics.rSquared,
      response: structuredResult,
    };

    setHistoryByDomain((prev) => ({
      ...prev,
      [domainKey]: [newTurn, ...(prev[domainKey] || []).slice(0, 6)],
    }));
    if (!customQuery) {
      setStudentQuery('');
    }
    setIsLoading(false);

    if (structuredResult.uiActions && structuredResult.uiActions.length > 0) {
      structuredResult.uiActions.forEach((act) => executeDrLabMuUIAction(act));
    }

    if (autoSpeakEnabled) {
      const script = `${newTurn.response.observation} ${newTurn.response.dataHighlight} Pertanyaan pemantik reflektif: ${newTurn.response.socraticQuestion}`;
      speakNarration(script, {
        rate: 0.96,
        onStart: () => setIsSpeakingAnswer(true),
        onEnd: () => setIsSpeakingAnswer(false),
        onError: () => setIsSpeakingAnswer(false),
      });
    }
  };

  const handleVisionDiagnose = async () => {
    labSound.playClick(720);
    setIsLoading(true);

    // Capture active 3D WebGL canvas (no synthetic blank placeholder)
    const canvasImg = capture3DCanvasSnapshot(readableTopic);

    const queryText =
      studentQuery.trim() ||
      `Minta Dr. LabMu Periksa Alat: Bagaimana penataan aparatus 3D dan parameter saya pada modul ${readableTopic}?`;

    const payload = buildDrLabMuTelemetry(
      domain,
      academicLevel,
      physicsParams,
      chemistryParams,
      astronomyParams,
      records,
      queryText,
      biologyContext
    );

    if (!canvasImg) {
      const noCanvasTurn: ConversationTurn = {
        id: `turn-vision-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        studentQuery: '📷 [Diagnostik Visual 3D] ' + queryText,
        educationLevelLabel: payload.educationLevel,
        topic: readableTopic,
        rSquared: payload.analytics.rSquared,
        response: {
          observation:
            'Tangkapan layar kanvas 3D tidak tersedia. Pastikan Anda berada di Tahap 2 (Simulasi 3D) dan tidak menggunakan mode 2D sebelum meminta pemeriksaan visual.',
          dataHighlight:
            'Tidak ada gambar yang dikirim ke server agar analisis tidak memberi hasil keliru.',
          socraticQuestion:
            'Silakan buka tampilan ruang 3D lalu coba klik tombol pemeriksaan visual kembali.',
          detectedTrigger: 'concept-analogy',
          formattedText:
            'Tangkapan layar kanvas 3D tidak tersedia. Buka Tahap 2 (Simulasi 3D) terlebih dahulu.',
        },
      };
      setHistoryByDomain((prev) => ({
        ...prev,
        [domainKey]: [noCanvasTurn, ...(prev[domainKey] || []).slice(0, 6)],
      }));
      setIsLoading(false);
      return;
    }

    let replyText = '';
    let authRequired = false;
    let visionUnavailable = false;
    const visionController = new AbortController();
    const visionTimeoutId = window.setTimeout(() => visionController.abort(), 8000);
    try {
      const res = await apiFetch('/api/ai/vision-diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: canvasImg,
          telemetry: payload,
          studentQuery: queryText,
        }),
        signal: visionController.signal,
      });
      if (res.status === 401) {
        authRequired = true;
        replyText =
          'Anda belum masuk ke akun sehingga diagnostik visual AI tidak dapat dijalankan. Silakan masuk melalui menu Akun terlebih dahulu.';
      } else if (res.status === 429) {
        const retrySec = parseRateLimitRetryAfter(
          res.headers.get('Retry-After') || res.headers.get('RateLimit-Reset'),
          15
        );
        const friendlyMsg = formatFriendlyRateLimitMessage(retrySec);
        setRateLimitCountdown(retrySec);
        setRateLimitMessage(friendlyMsg);
        replyText = friendlyMsg;
      } else if (res.ok) {
        const data = await res.json();
        if (data?.source === 'local-vision-unavailable') {
          visionUnavailable = true;
        }
        if (data?.reply) {
          replyText = String(data.reply);
        }
      }
    } catch {
      visionUnavailable = true;
    } finally {
      window.clearTimeout(visionTimeoutId);
    }

    const fallbackStructured = generateOfflineSocraticMentorResponse(payload);
    const structuredVision: DrLabMuStructuredResponse = replyText
      ? {
          observation: authRequired
            ? 'Autentikasi Diperlukan untuk Diagnostik Visual AI'
            : visionUnavailable
            ? `Diagnostik Visual Otomatis Tidak Tersedia (${payload.domain} — ${readableTopic})`
            : `Diagnostik Visual 3D Selesai (${payload.domain} — ${readableTopic}).`,
          dataHighlight: replyText,
          socraticQuestion: fallbackStructured.socraticQuestion,
          detectedTrigger: 'concept-analogy',
          formattedText: replyText,
        }
      : {
          ...fallbackStructured,
          observation: `Gagal terhubung ke layanan diagnostik visual AI untuk ${readableTopic}. Menampilkan panduan Sokratik lokal.\n\n${fallbackStructured.observation}`,
        };

    if (!replyText || authRequired || visionUnavailable) {
      setIsOfflineMentorActive(true);
    }

    const newTurn: ConversationTurn = {
      id: `turn-vision-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      studentQuery: '📷 [Diagnostik Visual 3D] ' + queryText,
      educationLevelLabel: payload.educationLevel,
      topic: readableTopic,
      rSquared: payload.analytics.rSquared,
      response: structuredVision,
      snapshotPreviewUrl: canvasImg,
    };

    setHistoryByDomain((prev) => ({
      ...prev,
      [domainKey]: [newTurn, ...(prev[domainKey] || []).slice(0, 6)],
    }));
    setStudentQuery('');
    setIsLoading(false);
  };

  const handleToggleVoiceInput = () => {
    labSound.playClick(620);
    if (isListeningVoice && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListeningVoice(false);
      return;
    }

    const SpeechRecognitionAPI =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setRateLimitMessage(
        'Input suara tidak didukung di browser ini. Silakan ketik pertanyaan Anda secara manual.'
      );
      window.setTimeout(() => {
        setRateLimitMessage((prev) =>
          prev === 'Input suara tidak didukung di browser ini. Silakan ketik pertanyaan Anda secara manual.'
            ? null
            : prev
        );
      }, 4000);
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = 'id-ID';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsListeningVoice(true);
      };

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          setStudentQuery(transcript.trim());
        }
      };

      recognition.onerror = () => {
        setIsListeningVoice(false);
      };

      recognition.onend = () => {
        setIsListeningVoice(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListeningVoice(false);
    }
  };

  const handleToggleSpeakAnswer = (turn: ConversationTurn) => {
    if (isSpeakingAnswer) {
      stopNarration();
      setIsSpeakingAnswer(false);
    } else {
      const script = `${turn.response.observation} ${turn.response.dataHighlight} Pertanyaan pemantik: ${turn.response.socraticQuestion}`;
      speakNarration(script, {
        rate: 0.96,
        onStart: () => setIsSpeakingAnswer(true),
        onEnd: () => setIsSpeakingAnswer(false),
        onError: () => setIsSpeakingAnswer(false),
      });
    }
  };

  const handleClearHistory = () => {
    labSound.playClick();
    setHistoryByDomain((prev) => ({
      ...prev,
      [domainKey]: [],
    }));
  };

  const lastHandledPromptIdRef = useRef<number | null>(null);
  const handleAskRef = useRef(handleAskDrLabMu);
  handleAskRef.current = handleAskDrLabMu;

  // External trigger (e.g. from telemetry anomaly or command palette)
  useEffect(() => {
    if (
      externalPromptRequest &&
      externalPromptRequest.prompt &&
      externalPromptRequest.id !== lastHandledPromptIdRef.current
    ) {
      lastHandledPromptIdRef.current = externalPromptRequest.id;
      void handleAskRef.current(externalPromptRequest.prompt);
    }
  }, [externalPromptRequest]);

  const handleTriggerUIAction = (action: DrLabMuUIAction) => {
    labSound.playClick(680);
    executeDrLabMuUIAction(action);
  };

  return {
    studentQuery,
    setStudentQuery,
    isLoading,
    isStreaming,
    streamingText,
    cancelStreaming,
    isSpeakingAnswer,
    autoSpeakEnabled,
    setAutoSpeakEnabled,
    isListeningVoice,
    rateLimitCountdown,
    rateLimitMessage,
    isOfflineMentorActive,
    activeTurns,
    liveTelemetry,
    readableTopic,
    handleAskDrLabMu,
    handleVisionDiagnose,
    handleToggleVoiceInput,
    handleToggleSpeakAnswer,
    handleClearHistory,
    handleTriggerUIAction,
  };
}
