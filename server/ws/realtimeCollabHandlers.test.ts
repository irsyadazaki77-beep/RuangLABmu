import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ClientToServerMessageSchema,
  ServerToClientMessageSchema,
} from '../../src/shared/contracts/wsContracts';
import { createLabServerState } from '../state/labServerState';
import {
  handleStudentHelpRequest,
  handleStudentHelpResolve,
  handleTeacherGradeOverride,
} from './labActivityHandlers';
import type { ExtWebSocket, WsHandlerServices } from './wsTypes';

function createTempDbPath(prefix: string): { dir: string; dbPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  return { dir, dbPath: path.join(dir, 'ruanglab-test.sqlite') };
}

function createMockSocket(overrides: Partial<ExtWebSocket> = {}): {
  ws: ExtWebSocket;
  sentFrames: Array<Record<string, unknown>>;
} {
  const sentFrames: Array<Record<string, unknown>> = [];
  const ws = {
    socketId: `sock-${Math.random().toString(36).slice(2, 8)}`,
    readyState: 1,
    send: (raw: string) => {
      sentFrames.push(JSON.parse(raw) as Record<string, unknown>);
    },
    ...overrides,
  } as unknown as ExtWebSocket;
  return { ws, sentFrames };
}

test('Zod WS contracts validate student help and teacher grade override bounds', () => {
  const validHelp = ClientToServerMessageSchema.safeParse({
    type: 'student:help:request',
    payload: {
      studentName: 'Budi Santoso',
      reason: 'Bingung kalibrasi panjang tali bandul',
      domain: 'Fisika',
    },
  });
  assert.equal(validHelp.success, true);

  const validOverride = ClientToServerMessageSchema.safeParse({
    type: 'teacher:grade:override',
    payload: {
      studentId: 's1',
      adjustment: 6,
      feedbackNote: 'Analisis regresi sangat rapi.',
    },
  });
  assert.equal(validOverride.success, true);

  // Adjustment outside [-15, +15] must be rejected
  const invalidOverride = ClientToServerMessageSchema.safeParse({
    type: 'teacher:grade:override',
    payload: {
      studentId: 's1',
      adjustment: 40,
      feedbackNote: 'Out of range',
    },
  });
  assert.equal(invalidOverride.success, false);

  const validBroadcast = ServerToClientMessageSchema.safeParse({
    type: 'teacher:grade:overridden',
    payload: {
      override: {
        studentId: 's1',
        studentName: 'Budi Santoso',
        adjustment: 6,
        feedbackNote: 'Mantap',
        updatedAt: '10:20',
      },
    },
  });
  assert.equal(validBroadcast.success, true);
});

test('student:help:request and student:help:resolve update server roster and broadcast', () => {
  const { dir, dbPath } = createTempDbPath('ruanglab-help-');
  const state = createLabServerState({ dbPath });
  const broadcasts: Array<Record<string, unknown>> = [];
  const services: WsHandlerServices = {
    state,
    broadcastAll: (payload) => broadcasts.push(payload as Record<string, unknown>),
    broadcastRoom: (_roomId, payload) => broadcasts.push(payload as Record<string, unknown>),
    broadcastSchool: (_schoolId, payload) => broadcasts.push(payload as Record<string, unknown>),
    broadcastGroup: (_g, payload) => broadcasts.push(payload as Record<string, unknown>),
  };

  try {
    const firstStudent = state.studentRoster[0];
    assert.ok(firstStudent, 'Expected seeded student roster');

    const { ws } = createMockSocket({
      userId: firstStudent.id,
      userName: firstStudent.name,
      role: 'Siswa',
      sessionClaims: {
        sub: firstStudent.id,
        displayName: firstStudent.name,
        role: 'student',
        schoolId: 'default-school',
        jti: 'jti-stu-1',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    handleStudentHelpRequest(
      ws,
      {
        studentId: firstStudent.id,
        studentName: firstStudent.name,
        reason: 'Data regresi melenceng jauh dari teori',
        moduleTitle: 'Bandul Matematis',
      },
      services
    );

    assert.equal(firstStudent.status, 'Butuh Bantuan');
    assert.equal(firstStudent.helpReason, 'Data regresi melenceng jauh dari teori');
    assert.ok(firstStudent.helpRequestedAt);
    assert.equal(broadcasts.at(-1)?.type, 'student:help:updated');

    handleStudentHelpResolve(
      ws,
      {
        studentId: firstStudent.id,
        studentName: firstStudent.name,
      },
      services
    );

    assert.equal(firstStudent.status, 'Nominal');
    assert.equal(firstStudent.helpReason, undefined);
    assert.equal(broadcasts.at(-1)?.type, 'student:help:updated');
  } finally {
    state.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('teacher:grade:override blocks unauthorized students and persists authorized teacher overrides to SQLite', async () => {
  const { dir, dbPath } = createTempDbPath('ruanglab-grade-override-');
  const state = createLabServerState({ dbPath });
  const broadcasts: Array<Record<string, unknown>> = [];
  const services: WsHandlerServices = {
    state,
    broadcastAll: (payload) => broadcasts.push(payload as Record<string, unknown>),
    broadcastRoom: (_roomId, payload) => broadcasts.push(payload as Record<string, unknown>),
    broadcastSchool: (_schoolId, payload) => broadcasts.push(payload as Record<string, unknown>),
    broadcastGroup: (_g, payload) => broadcasts.push(payload as Record<string, unknown>),
  };

  try {
    const targetStu = state.studentRoster[0];
    assert.ok(targetStu);
    targetStu.status = 'Butuh Bantuan';
    targetStu.helpReason = 'Perlu cek regresi';

    // 1. Unauthorized student socket must be rejected
    const { ws: studentWs } = createMockSocket({
      userId: targetStu.id,
      userName: targetStu.name,
      role: 'Siswa',
      sessionClaims: {
        sub: targetStu.id,
        displayName: targetStu.name,
        role: 'student',
        schoolId: 'default-school',
        jti: 'jti-stu-2',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    handleTeacherGradeOverride(
      studentWs,
      {
        studentId: targetStu.id,
        adjustment: 10,
        feedbackNote: 'Unauthorized self-boost',
      },
      services
    );
    assert.equal(broadcasts.length, 0);
    assert.equal(state.getScopedActivityState().gradeOverrides[targetStu.id], undefined);

    // 2. Authorized teacher socket succeeds and persists to SQLite
    const { ws: teacherWs } = createMockSocket({
      userId: 'teacher-1',
      userName: 'Ibu Sari',
      role: 'Pengajar',
      sessionClaims: {
        sub: 'teacher-1',
        displayName: 'Ibu Sari',
        role: 'teacher',
        schoolId: 'default-school',
        jti: 'jti-teacher-1',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    handleTeacherGradeOverride(
      teacherWs,
      {
        studentId: targetStu.id,
        adjustment: 5,
        feedbackNote: 'Ketelitian pencatatan data sangat baik.',
        author: 'Ibu Sari',
      },
      services
    );

    assert.equal(broadcasts.length, 1);
    assert.equal(broadcasts[0].type, 'teacher:grade:overridden');
    assert.equal(targetStu.status, 'Nominal');
    assert.equal(targetStu.helpReason, undefined);
    assert.equal(state.getScopedActivityState().gradeOverrides[targetStu.id]?.adjustment, 5);

    state.dispose();

    // 3. Reload from SQLite and verify grade override survived restart
    const reloaded = createLabServerState({ dbPath });
    try {
      await reloaded.hydrateServerState();
      const restored = reloaded.getScopedActivityState().gradeOverrides[targetStu.id];
      assert.ok(restored, 'Expected gradeOverride to persist in SQLite across restart');
      assert.equal(restored.adjustment, 5);
      assert.equal(restored.feedbackNote, 'Ketelitian pencatatan data sangat baik.');
      assert.equal(restored.updatedBy, 'Ibu Sari');
    } finally {
      reloaded.dispose();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
