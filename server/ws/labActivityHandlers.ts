import type { WsPayloadOf } from '../../src/shared/contracts/wsContracts';
import { DEFAULT_SCHOOL_ID } from '../db/LabRepository';
import type {
  CollabNote,
  GroupTask,
  ServerNotification,
  StudentProgress,
  TeacherGradeOverrideRecord,
} from '../state/labServerState';
import { authorizeTeacherAction } from './wsAuth';
import type { ExtWebSocket, WsHandlerServices } from './wsTypes';

function emitScopedActivity(
  services: WsHandlerServices,
  ws: ExtWebSocket | undefined,
  payload: unknown,
  explicitRoomId?: string
): void {
  const roomId = explicitRoomId || ws?.roomId;
  if (roomId) {
    services.broadcastRoom(roomId, payload);
    return;
  }
  const schoolId = ws?.schoolId || DEFAULT_SCHOOL_ID;
  if (services.broadcastSchool) {
    services.broadcastSchool(schoolId, payload);
    return;
  }
  services.broadcastAll(payload);
}

function isWsIdentifiedOrInRoom(
  ws: ExtWebSocket | undefined,
  services: WsHandlerServices
): boolean {
  if (!ws) return true;
  const isJoinedRoomMember = Boolean(
    ws.roomId && services.state.activeLabRooms.get(ws.roomId)?.clients[ws.socketId]
  );
  return Boolean(ws.sessionClaims || isJoinedRoomMember);
}

export function handleRecordCreate(
  rec: WsPayloadOf<'record:create'>,
  services: WsHandlerServices,
  ws?: ExtWebSocket
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const scoped = state.getScopedActivityState(ws?.roomId, ws?.schoolId);
  if (!scoped.experimentRecords.some((r) => r.id === rec.id)) {
    scoped.experimentRecords.unshift(rec);
  }
  const stu = scoped.studentRoster.find((s) => s.name === rec.studentName);
  if (stu) {
    stu.trialsRecorded += 1;
    stu.completionPct = Math.min(100, stu.completionPct + 8);
    stu.lastActive = 'Baru saja';
    stu.activeDomain = rec.domain;
    stu.currentActivity = `Merekam data: ${rec.experimentTitle}`;
    if (stu.completionPct >= 90) stu.status = 'Selesai';
  }
  state.persistServerState();
  emitScopedActivity(services, ws, {
    type: 'record:created',
    payload: { record: rec, students: scoped.studentRoster },
  });
}

export function handleRecordUpdate(
  patch: WsPayloadOf<'record:update'>,
  services: WsHandlerServices,
  ws?: ExtWebSocket
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const scoped = state.getScopedActivityState(ws?.roomId, ws?.schoolId);
  const existing = scoped.experimentRecords.find((r) => r.id === patch.id);
  if (!existing) return;

  if (ws && ws.role !== 'Pengajar') {
    const auth = authorizeTeacherAction(ws, {}, state.activeLabRooms);
    const isSameStudent =
      !ws.userName ||
      existing.studentName.toLowerCase() === ws.userName.toLowerCase();
    const isSameGroup = !ws.groupId || existing.groupId === ws.groupId;
    if (!auth.authorized && !isSameStudent && !isSameGroup) {
      return;
    }
  }

  if (typeof patch.experimentTitle === 'string' && patch.experimentTitle.trim()) {
    existing.experimentTitle = patch.experimentTitle.trim();
  }
  if (typeof patch.parametersSummary === 'string') {
    existing.parametersSummary = patch.parametersSummary;
  }
  if (patch.keyMetrics && typeof patch.keyMetrics === 'object') {
    existing.keyMetrics = {
      ...existing.keyMetrics,
      ...patch.keyMetrics,
    };
  }
  if (typeof patch.numericX === 'number' && Number.isFinite(patch.numericX)) {
    existing.numericX = patch.numericX;
  }
  if (typeof patch.numericY1 === 'number' && Number.isFinite(patch.numericY1)) {
    existing.numericY1 = patch.numericY1;
  }
  if (typeof patch.numericY2 === 'number' && Number.isFinite(patch.numericY2)) {
    existing.numericY2 = patch.numericY2;
  }
  if (typeof patch.notes === 'string') {
    existing.notes = patch.notes;
  }

  state.persistServerState();
  emitScopedActivity(services, ws, {
    type: 'record:updated',
    payload: { record: existing, students: scoped.studentRoster },
  });
}

export function handleRecordDelete(
  id: string,
  services: WsHandlerServices,
  ws?: ExtWebSocket
): void {
  const { state } = services;
  const scoped = state.getScopedActivityState(ws?.roomId, ws?.schoolId);
  const idx = scoped.experimentRecords.findIndex((r) => r.id === id);
  if (idx === -1) return;

  if (ws) {
    const targetRec = scoped.experimentRecords[idx];
    const auth = authorizeTeacherAction(ws, {}, state.activeLabRooms);
    const isTeacher = auth.authorized || ws.role === 'Pengajar';
    const isOwnStudentRecord =
      isWsIdentifiedOrInRoom(ws, services) &&
      Boolean(
        (ws.userName &&
          targetRec.studentName.toLowerCase() === ws.userName.toLowerCase()) ||
          (ws.groupId && targetRec.groupId === ws.groupId)
      );
    if (!isTeacher && !isOwnStudentRecord) {
      return;
    }
  }

  scoped.experimentRecords.splice(idx, 1);
  state.persistServerState();
  emitScopedActivity(services, ws, {
    type: 'record:deleted',
    payload: { id },
  });
}

export function handleTaskToggle(
  payload: WsPayloadOf<'task:toggle'>,
  services: WsHandlerServices,
  ws?: ExtWebSocket
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const scoped = state.getScopedActivityState(ws?.roomId, ws?.schoolId);
  const taskId = payload.id;
  const task = scoped.groupTasks.find((t) => t.id === taskId);
  if (task) {
    task.completed = !task.completed;
    task.completedBy = task.completed
      ? (typeof payload.studentName === 'string' && payload.studentName) || 'Siswa'
      : undefined;
    state.persistServerState();
    emitScopedActivity(services, ws, {
      type: 'task:updated',
      payload: { tasks: scoped.groupTasks },
    });
  }
}

export function handleTaskCreate(
  payload: WsPayloadOf<'task:create'>,
  services: WsHandlerServices,
  ws?: ExtWebSocket
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const scoped = state.getScopedActivityState(ws?.roomId, ws?.schoolId);
  const title = payload.title;
  if (!title) return;
  const newTask: GroupTask = {
    id: typeof payload.id === 'string' && payload.id ? payload.id : `task-${Date.now()}`,
    groupId:
      typeof payload.groupId === 'string' && payload.groupId
        ? payload.groupId
        : 'Kelompok 1 — Mekanika',
    title,
    domain:
      payload.domain === 'Kimia' ||
      payload.domain === 'Biologi' ||
      payload.domain === 'Astronomi' ||
      payload.domain === 'Kebumian'
        ? payload.domain
        : 'Fisika',
    completed: false,
  };
  scoped.groupTasks.push(newTask);
  state.persistServerState();
  emitScopedActivity(services, ws, {
    type: 'task:updated',
    payload: { tasks: scoped.groupTasks },
  });
}

export function handleNoteCreate(
  payload: WsPayloadOf<'note:create'>,
  services: WsHandlerServices,
  ws?: ExtWebSocket
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const scoped = state.getScopedActivityState(ws?.roomId, ws?.schoolId);
  const text = payload.text;
  if (!text) return;
  const effectiveRole: 'Pengajar' | 'Siswa' = ws
    ? ws.role === 'Pengajar'
      ? 'Pengajar'
      : 'Siswa'
    : payload.role === 'Pengajar'
      ? 'Pengajar'
      : 'Siswa';
  const note: CollabNote = {
    id: typeof payload.id === 'string' && payload.id ? payload.id : `note-${Date.now()}`,
    groupId:
      typeof payload.groupId === 'string' && payload.groupId
        ? payload.groupId
        : 'Kelompok 1 — Mekanika',
    author:
      typeof payload.author === 'string' && payload.author
        ? payload.author
        : 'Alya Pratama',
    role: effectiveRole,
    text,
    timestamp: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
  if (!scoped.collabNotes.some((n) => n.id === note.id)) {
    scoped.collabNotes.push(note);
    state.persistServerState();
    emitScopedActivity(services, ws, {
      type: 'note:created',
      payload: { note },
    });
  }
}

export function handleQuizSubmit(
  payload: WsPayloadOf<'quiz:submit'>,
  services: WsHandlerServices,
  ws?: ExtWebSocket
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const scoped = state.getScopedActivityState(ws?.roomId, ws?.schoolId);
  const studentName = String(payload.studentName || 'Siswa');
  const score = Number(payload.score || 0);
  const correctCount = Number(payload.correctCount || 0);

  const stu = scoped.studentRoster.find((s) => s.name === studentName);
  if (stu) {
    (stu as StudentProgress & { quizScore?: number }).quizScore = score;
    stu.completionPct = Math.min(100, Math.max(stu.completionPct, 85));
    stu.currentActivity = `Menyelesaikan LKS & Kuis (Skor: ${score}/100)`;
    stu.lastActive = 'Baru saja';
    if (score >= 75) stu.status = 'Selesai';
  }
  const notif: ServerNotification = {
    id: `notif-quiz-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    severity: 'nominal',
    domain: 'Pengajar',
    title: `Skor LKS ${studentName} Masuk (${score}/100)`,
    message: `${studentName} menjawab ${correctCount} soal LKS dengan benar. Nilai rubrik telah diperbarui otomatis.`,
  };
  scoped.notifications.unshift(notif);
  state.persistServerState();
  emitScopedActivity(services, ws, {
    type: 'quiz:submitted',
    payload: { students: scoped.studentRoster, notification: notif },
  });
}

export function handleNotificationPush(
  notif: WsPayloadOf<'notification:push'>,
  services: WsHandlerServices,
  ws?: ExtWebSocket
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const scoped = state.getScopedActivityState(ws?.roomId, ws?.schoolId);
  const sanitizedNotif: ServerNotification =
    ws && ws.role !== 'Pengajar' && notif.domain === 'Pengajar'
      ? {
          ...notif,
          domain: 'Kolaborasi',
          severity: 'nominal',
        }
      : notif;
  if (!scoped.notifications.some((n) => n.id === sanitizedNotif.id)) {
    scoped.notifications.unshift(sanitizedNotif);
    state.persistServerState();
    emitScopedActivity(services, ws, {
      type: 'notification:pushed',
      payload: { notification: sanitizedNotif },
    });
  }
}

export function handleTeacherFeedback(
  ws: ExtWebSocket,
  payload: WsPayloadOf<'teacher:feedback'>,
  services: WsHandlerServices
): void {
  const { state } = services;
  const auth = authorizeTeacherAction(ws, payload, state.activeLabRooms);
  if (!auth.authorized) return;

  const effectiveRoomId = auth.targetRoomId || ws.roomId;
  const scoped = state.getScopedActivityState(effectiveRoomId, ws.schoolId);

  const targetStudentId =
    typeof payload.targetStudentId === 'string' ? payload.targetStudentId : undefined;
  const message = payload.message;
  const author =
    typeof payload.author === 'string' && payload.author
      ? payload.author
      : 'Dr. Hendra Kusuma';

  const isDefaultSchool = !ws.schoolId || ws.schoolId === DEFAULT_SCHOOL_ID;
  const targetStu =
    scoped.studentRoster.find((s) => s.id === targetStudentId) ||
    (isDefaultSchool
      ? state.studentRoster.find((s) => s.id === targetStudentId)
      : undefined);
  const notif: ServerNotification = {
    id: `notif-tf-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    severity: 'elevated',
    domain: 'Pengajar',
    title: targetStu
      ? `Pesan Guru untuk ${targetStu.name}`
      : 'Pengumuman Kelas dari Pengajar',
    message: `${author}: "${message}"`,
  };
  scoped.notifications.unshift(notif);
  const note: CollabNote = {
    id: `note-tf-${Date.now()}`,
    groupId: targetStu ? targetStu.groupId : 'Semua Kelompok',
    author,
    role: 'Pengajar',
    text: targetStu ? `@${targetStu.name}: ${message}` : `[PENGUMUMAN KELAS] ${message}`,
    timestamp: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
  scoped.collabNotes.push(note);
  if (targetStu && targetStu.status === 'Butuh Bantuan') {
    targetStu.status = 'Nominal';
    targetStu.helpReason = undefined;
    targetStu.helpRequestedAt = undefined;
  }
  state.persistServerState();
  emitScopedActivity(
    services,
    ws,
    {
      type: 'teacher:broadcasted',
      payload: {
        notification: notif,
        note,
        students:
          scoped.studentRoster.length > 0
            ? scoped.studentRoster
            : isDefaultSchool
              ? state.studentRoster
              : [],
      },
    },
    effectiveRoomId || undefined
  );
}

export function handleMysteryBroadcast(
  ws: ExtWebSocket,
  payload: WsPayloadOf<'mystery:broadcast'>,
  services: WsHandlerServices
): void {
  const { state } = services;
  const auth = authorizeTeacherAction(ws, payload, state.activeLabRooms);
  if (!auth.authorized) return;

  const effectiveRoomId = auth.targetRoomId || ws.roomId;
  const scoped = state.getScopedActivityState(effectiveRoomId, ws.schoolId);

  const challenge = payload.challenge;
  const author =
    typeof payload.author === 'string' && payload.author
      ? payload.author
      : 'Dr. Hendra Kusuma';
  const codename = String(
    challenge.codename || challenge.codeName || challenge.id || 'MISTERI'
  );
  const title = String(challenge.title || 'Sampel Misteri');

  const notif: ServerNotification = {
    id: `notif-mys-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    severity: 'critical',
    domain: 'Pengajar',
    title: `UJIAN PRAKTIKUM MISTERI: ${title}`,
    message: `${author} mengirim sampel misteri [${codename}] ke meja kerja Anda.`,
  };
  scoped.notifications.unshift(notif);
  state.persistServerState();
  emitScopedActivity(
    services,
    ws,
    {
      type: 'mystery:broadcasted',
      payload: { challenge, notification: notif },
    },
    effectiveRoomId || undefined
  );
}

export function handleMysterySubmit(
  payload: WsPayloadOf<'mystery:submit'>,
  services: WsHandlerServices,
  ws?: ExtWebSocket
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const scoped = state.getScopedActivityState(ws?.roomId, ws?.schoolId);
  const studentName = String(payload.studentName || 'Siswa');
  const challengeTitle = String(payload.challengeTitle || 'Ujian Misteri');
  const result = payload.result;
  const score = Number(result.score || 0);
  const passed = Boolean(result.passed);

  const isDefaultSchool = !ws?.schoolId || ws.schoolId === DEFAULT_SCHOOL_ID;
  const stu =
    scoped.studentRoster.find((s) => s.name === studentName) ||
    (isDefaultSchool
      ? state.studentRoster.find((s) => s.name === studentName)
      : undefined);
  if (stu) {
    stu.completionPct = Math.min(100, Math.max(stu.completionPct, score));
    stu.currentActivity = `Ujian Sampel Misteri: ${score}/100 (${passed ? 'LULUS' : 'REMEDIAL'})`;
    stu.lastActive = 'Baru saja';
    if (passed) stu.status = 'Selesai';
  }
  const guessVal = String(result.studentGuess ?? result.submittedValue ?? '-');
  const guessUnit = result.unit ? ` ${String(result.unit)}` : '';
  const errPct = String(result.errorPercentage ?? result.errorPercent ?? 0);
  const notif: ServerNotification = {
    id: `notif-mys-sub-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    severity: passed ? 'nominal' : 'elevated',
    domain: 'Pengajar',
    title: `Hasil Ujian Misteri ${studentName}: ${score}/100`,
    message: `${studentName} menebak ${guessVal}${guessUnit} pada "${challengeTitle}" (Galat: ${errPct}%).`,
  };
  scoped.notifications.unshift(notif);
  state.persistServerState();
  emitScopedActivity(services, ws, {
    type: 'mystery:submitted',
    payload: {
      studentName,
      result,
      students:
        scoped.studentRoster.length > 0
          ? scoped.studentRoster
          : isDefaultSchool
            ? state.studentRoster
            : [],
      notification: notif,
    },
  });
}

export function handleStudentHelpRequest(
  ws: ExtWebSocket,
  payload: WsPayloadOf<'student:help:request'>,
  services: WsHandlerServices
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const effectiveRoomId = payload.roomId || ws.roomId;
  const scoped = state.getScopedActivityState(effectiveRoomId, ws.schoolId);
  const studentName = String(payload.studentName || ws.userName || 'Siswa').trim() || 'Siswa';
  const studentId =
    payload.studentId ||
    ws.userId ||
    `stu-${studentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const groupId = String(payload.groupId || ws.groupId || 'Kelompok 1').trim();
  const reason =
    String(payload.reason || '').trim().slice(0, 200) ||
    'Membutuhkan arahan pengajar pada eksperimen.';
  const nowLabel = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  let stu = scoped.studentRoster.find(
    (s) => s.id === studentId || s.name.toLowerCase() === studentName.toLowerCase()
  );
  if (!stu) {
    stu = {
      id: studentId,
      name: studentName,
      groupId,
      activeDomain: payload.domain || 'Fisika',
      currentActivity: payload.moduleTitle
        ? `Praktikum: ${payload.moduleTitle}`
        : 'Praktikum 3D Aktif',
      trialsRecorded: 0,
      tasksCompleted: 0,
      totalTasks: 4,
      completionPct: 20,
      lastActive: 'Baru saja',
      status: 'Butuh Bantuan',
      helpReason: reason,
      helpRequestedAt: nowLabel,
    };
    scoped.studentRoster.unshift(stu);
  } else {
    stu.status = 'Butuh Bantuan';
    stu.helpReason = reason;
    stu.helpRequestedAt = nowLabel;
    stu.lastActive = 'Baru saja';
    if (payload.moduleTitle) {
      stu.currentActivity = `Praktikum: ${payload.moduleTitle}`;
    }
  }

  const notif: ServerNotification = {
    id: `notif-help-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    severity: 'elevated',
    domain: 'Kolaborasi',
    title: `Permintaan Bantuan: ${stu.name}`,
    message: `${stu.name} (${stu.groupId}) mengangkat tangan: "${reason}"`,
  };
  scoped.notifications.unshift(notif);
  state.persistServerState();

  emitScopedActivity(
    services,
    ws,
    {
      type: 'student:help:updated',
      payload: {
        studentId: stu.id,
        studentName: stu.name,
        status: stu.status,
        helpReason: stu.helpReason,
        helpRequestedAt: stu.helpRequestedAt,
        students: scoped.studentRoster,
        notification: notif,
      },
    },
    effectiveRoomId || undefined
  );
}

export function handleStudentHelpResolve(
  ws: ExtWebSocket,
  payload: WsPayloadOf<'student:help:resolve'>,
  services: WsHandlerServices
): void {
  if (!isWsIdentifiedOrInRoom(ws, services)) return;
  const { state } = services;
  const effectiveRoomId = payload.roomId || ws.roomId;
  const scoped = state.getScopedActivityState(effectiveRoomId, ws.schoolId);
  const studentName = String(payload.studentName || ws.userName || 'Siswa').trim() || 'Siswa';
  const studentId = payload.studentId || ws.userId;

  const stu = scoped.studentRoster.find(
    (s) =>
      (studentId && s.id === studentId) ||
      s.name.toLowerCase() === studentName.toLowerCase()
  );
  if (stu) {
    if (stu.status === 'Butuh Bantuan') {
      stu.status = 'Nominal';
    }
    stu.helpReason = undefined;
    stu.helpRequestedAt = undefined;
    stu.lastActive = 'Baru saja';
    state.persistServerState();
  }

  emitScopedActivity(
    services,
    ws,
    {
      type: 'student:help:updated',
      payload: {
        studentId: stu?.id || studentId,
        studentName: stu?.name || studentName,
        status: stu?.status || 'Nominal',
        students: scoped.studentRoster,
      },
    },
    effectiveRoomId || undefined
  );
}

export function handleTeacherGradeOverride(
  ws: ExtWebSocket,
  payload: WsPayloadOf<'teacher:grade:override'>,
  services: WsHandlerServices
): void {
  const { state } = services;
  const auth = authorizeTeacherAction(ws, payload, state.activeLabRooms, payload.roomId, true);
  if (!auth.authorized) return;

  const effectiveRoomId = auth.targetRoomId || ws.roomId;
  const scoped = state.getScopedActivityState(effectiveRoomId, ws.schoolId);
  const isDefaultSchool = !ws.schoolId || ws.schoolId === DEFAULT_SCHOOL_ID;
  const targetStu =
    scoped.studentRoster.find((s) => s.id === payload.studentId) ||
    (isDefaultSchool
      ? state.studentRoster.find((s) => s.id === payload.studentId)
      : undefined);

  const clampedAdjustment = Math.max(-15, Math.min(15, Math.round(payload.adjustment)));
  const cleanNote = String(payload.feedbackNote || '').trim().slice(0, 1000);
  const author =
    typeof payload.author === 'string' && payload.author.trim()
      ? payload.author.trim()
      : ws.userName || 'Pengajar';
  const updatedAt = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const overrideRecord: TeacherGradeOverrideRecord = {
    studentId: payload.studentId,
    studentName: targetStu?.name,
    adjustment: clampedAdjustment,
    feedbackNote: cleanNote,
    updatedBy: author,
    updatedAt,
  };

  scoped.gradeOverrides[payload.studentId] = overrideRecord;
  if (targetStu) {
    targetStu.gradeOverride = overrideRecord;
    if (targetStu.status === 'Butuh Bantuan' && cleanNote) {
      targetStu.status = 'Nominal';
      targetStu.helpReason = undefined;
      targetStu.helpRequestedAt = undefined;
    }
  }

  const adjSign = clampedAdjustment > 0 ? `+${clampedAdjustment}` : `${clampedAdjustment}`;
  const notif: ServerNotification = {
    id: `notif-grade-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    severity: 'nominal',
    domain: 'Pengajar',
    title: targetStu
      ? `Koreksi Rubrik untuk ${targetStu.name} (${adjSign} poin)`
      : `Koreksi Rubrik Siswa (${adjSign} poin)`,
    message: cleanNote
      ? `${author}: "${cleanNote}"`
      : `${author} memperbarui penyesuaian nilai rubrik sebesar ${adjSign} poin.`,
  };
  scoped.notifications.unshift(notif);
  state.persistServerState();

  emitScopedActivity(
    services,
    ws,
    {
      type: 'teacher:grade:overridden',
      payload: {
        override: overrideRecord,
        students:
          scoped.studentRoster.length > 0
            ? scoped.studentRoster
            : isDefaultSchool
              ? state.studentRoster
              : [],
        notification: notif,
      },
    },
    effectiveRoomId || undefined
  );
}
