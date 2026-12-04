import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import express from 'express';
import WebSocket from 'ws';
import {
  attachSessionMiddleware,
  clearRevokedTokensForTest,
  signSessionToken,
} from '../auth/sessionToken';
import { createAdminRouter } from '../routes/adminRoutes';
import { createAiRouter } from '../routes/aiRoutes';
import { createAuthRouter } from '../routes/authRoutes';
import { createLabRouter } from '../routes/labRoutes';
import { createSubmissionRouter } from '../routes/submissionRoutes';
import {
  createLabServerState,
  hashRoomPin,
  type LabServerState,
} from '../state/labServerState';
import { createCollabSocketServer } from '../ws/collabSocketServer';

interface SecurityTestHarness {
  tmpDir: string;
  state: LabServerState;
  server: http.Server;
  baseUrl: string;
  wsUrl: string;
  cleanup: () => Promise<void>;
}

async function createSecurityTestHarness(): Promise<SecurityTestHarness> {
  clearRevokedTokensForTest();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ruanglabmu-sec-test-'));
  const dataDir = path.join(tmpDir, 'data');
  const backupDir = path.join(dataDir, 'backups');
  fs.mkdirSync(dataDir, { recursive: true });

  const dbPath = path.join(dataDir, 'ruanglabmu.sqlite');
  const state = createLabServerState({ dbPath, backupDir });
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(attachSessionMiddleware);

  const server = http.createServer(app);
  const wsContext = createCollabSocketServer(server, state);

  app.use(createAuthRouter({ state, authRateLimitMax: 200 }));
  app.use(createAdminRouter({ state }));
  app.use(createLabRouter({ state, getPort: () => 3000 }));
  app.use(
    await createSubmissionRouter({
      rootDir: tmpDir,
      state,
      broadcastAll: wsContext.broadcastAll,
      broadcastSchool: wsContext.broadcastSchool,
      broadcastSchoolTeachers: wsContext.broadcastSchoolTeachers,
    })
  );
  app.use(
    createAiRouter({
      state,
      broadcastAll: wsContext.broadcastAll,
      broadcastRoom: wsContext.broadcastRoom,
    })
  );

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws-lab`;

  const cleanup = async () => {
    wsContext.wss.clients.forEach((c) => c.terminate());
    await new Promise<void>((resolve) => wsContext.wss.close(() => resolve()));
    await new Promise<void>((resolve) => server.close(() => resolve()));
    state.dispose();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    clearRevokedTokensForTest();
  };

  return { tmpDir, state, server, baseUrl, wsUrl, cleanup };
}

describe('Backend Security Hardening Regressions', () => {
  it('blocks room PIN from escalating to teacher JWT and locks bootstrap-teacher server-wide once claimed', async () => {
    const prevTeacherPin = process.env.TEACHER_SECRET_PIN;
    delete process.env.TEACHER_SECRET_PIN;
    const harness = await createSecurityTestHarness();
    try {
      // Seed an active room with known room PIN (known to all students)
      harness.state.activeLabRooms.set('ROOM-PIN-TEST', {
        roomId: 'ROOM-PIN-TEST',
        pin: '739104',
        pinHash: hashRoomPin('739104'),
        schoolId: 'default-school',
        domain: 'physics',
        moduleId: 'newton-incline',
        teacherName: 'Guru A',
        isFrozenByTeacher: false,
        createdAt: Date.now(),
        lastActivityAt: Date.now(),
        clients: {},
      } as never);

      // 1. Bootstrap primary school teacher credential
      const bootPrimary = await fetch(`${harness.baseUrl}/api/auth/bootstrap-teacher`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolId: 'default-school',
          teacherName: 'Guru Utama',
          passcode: 'SuperPinGuru2026!',
        }),
      });
      assert.equal(bootPrimary.status, 201);

      // 2. Unauthenticated attacker tries to bootstrap a rogue tenant school
      const rogueBoot = await fetch(`${harness.baseUrl}/api/auth/bootstrap-teacher`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolId: 'rogue-attacker-school',
          teacherName: 'Attacker',
          passcode: 'AttackerPin999!',
        }),
      });
      assert.equal(rogueBoot.status, 409);
      const rogueBody = (await rogueBoot.json()) as { code?: string };
      assert.equal(rogueBody.code, 'SERVER_ALREADY_BOOTSTRAPPED');

      // 3. Student holding room PIN tries to mint a teacher JWT via /api/auth/session
      const escRes = await fetch(`${harness.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'teacher',
          schoolId: 'default-school',
          roomId: 'ROOM-PIN-TEST',
          passcode: '739104',
          displayName: 'Siswa Coba Escalate',
        }),
      });
      assert.equal(escRes.status, 401);
    } finally {
      if (prevTeacherPin !== undefined) process.env.TEACHER_SECRET_PIN = prevTeacherPin;
      await harness.cleanup();
    }
  });

  it('prevents student sub impersonation on /api/auth/session and revokes tokens on /api/auth/logout', async () => {
    const harness = await createSecurityTestHarness();
    try {
      // Attacker tries to claim userId: 'stu-victim'
      const loginRes = await fetch(`${harness.baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'student',
          schoolId: 'default-school',
          displayName: 'Penyerang',
          userId: 'stu-victim',
        }),
      });
      assert.equal(loginRes.status, 200);
      const loginData = (await loginRes.json()) as {
        token: string;
        session: { sub: string };
      };
      assert.notEqual(loginData.session.sub, 'stu-victim');
      assert.match(loginData.session.sub, /^stu-/);

      // Verify token works before logout
      const meBefore = await fetch(`${harness.baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${loginData.token}` },
      });
      assert.equal(meBefore.status, 200);

      // Logout revokes token immediately
      const logoutRes = await fetch(`${harness.baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${loginData.token}` },
      });
      assert.equal(logoutRes.status, 200);

      // Token must be rejected after logout
      const meAfter = await fetch(`${harness.baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${loginData.token}` },
      });
      assert.equal(meAfter.status, 401);
    } finally {
      await harness.cleanup();
    }
  });

  it('requires auth on POST /api/submissions, prevents ID overwrites, and restricts GET /api/gradebook to teachers', async () => {
    const harness = await createSecurityTestHarness();
    try {
      const sampleSubmission = {
        id: 'sub-fixed-001',
        studentId: 'stu-alice',
        studentName: 'Alice',
        domain: 'Fisika',
        moduleId: 'newton-incline',
        submittedAt: new Date().toISOString(),
        hypothesisText: 'Percepatan berbanding lurus dengan gaya total pada bidang miring.',
        observationData: [{ 'F (N)': 10, 'a (m/s²)': 2.0 }],
        regressionMetrics: { rSquared: 0.99, slope: 0.2, equation: 'y = 0.2x' },
        quizAnswers: [],
        quizScore: 88,
        conclusionText: 'Hasil praktikum mendukung Hukum II Newton.',
      };

      // 1. Unauthenticated POST /api/submissions must be rejected
      const unauthPost = await fetch(`${harness.baseUrl}/api/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sampleSubmission),
      });
      assert.equal(unauthPost.status, 401);

      const aliceToken = signSessionToken({
        sub: 'stu-alice',
        displayName: 'Alice',
        role: 'student',
        schoolId: 'default-school',
      }).token;

      const bobToken = signSessionToken({
        sub: 'stu-bob',
        displayName: 'Bob',
        role: 'student',
        schoolId: 'default-school',
      }).token;

      const teacherToken = signSessionToken({
        sub: 'teacher-1',
        displayName: 'Guru',
        role: 'teacher',
        schoolId: 'default-school',
      }).token;

      // 2. Alice submits legitimately
      const alicePost = await fetch(`${harness.baseUrl}/api/submissions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${aliceToken}`,
        },
        body: JSON.stringify(sampleSubmission),
      });
      assert.equal(alicePost.status, 201);

      // 3. Bob cannot overwrite Alice's submission ID
      const bobOverwrite = await fetch(`${harness.baseUrl}/api/submissions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bobToken}`,
        },
        body: JSON.stringify({
          ...sampleSubmission,
          studentName: 'Bob Spoof',
          score: 100,
        }),
      });
      assert.equal(bobOverwrite.status, 403);

      // 4. Student cannot dump school gradebook via GET /api/gradebook
      const studentGradebook = await fetch(`${harness.baseUrl}/api/gradebook`, {
        headers: { Authorization: `Bearer ${bobToken}` },
      });
      assert.equal(studentGradebook.status, 403);

      // 5. Teacher can read GET /api/gradebook
      const teacherGradebook = await fetch(`${harness.baseUrl}/api/gradebook`, {
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      assert.equal(teacherGradebook.status, 200);
    } finally {
      await harness.cleanup();
    }
  });

  it('enforces tenant and room isolation on /api/rooms, /api/lab-state, /api/rooms/snapshot, /api/rooms/LAB-ALPHA/mission, and /api/admin/backups', async () => {
    const harness = await createSecurityTestHarness();
    try {
      harness.state.activeLabRooms.set('ROOM-B', {
        roomId: 'ROOM-B',
        pin: '998877',
        pinHash: hashRoomPin('998877'),
        schoolId: 'school-b',
        domain: 'chemistry',
        moduleId: 'acid-base-titration',
        teacherName: 'Guru B',
        isFrozenByTeacher: false,
        createdAt: Date.now(),
        lastActivityAt: Date.now(),
        clients: {},
      } as never);

      const teacherSchoolA = signSessionToken({
        sub: 'teacher-a',
        displayName: 'Guru A',
        role: 'teacher',
        schoolId: 'school-a',
      }).token;

      const teacherSchoolB = signSessionToken({
        sub: 'teacher-b',
        displayName: 'Guru B',
        role: 'teacher',
        schoolId: 'school-b',
      }).token;

      const studentRoomA = signSessionToken({
        sub: 'stu-room-a',
        displayName: 'Siswa Room A',
        role: 'student',
        schoolId: 'default-school',
        roomId: 'LAB-ALPHA',
      }).token;

      // 1. GET /api/rooms scoped to school-a must not leak school-b's ROOM-B
      const roomsRes = await fetch(`${harness.baseUrl}/api/rooms`, {
        headers: { Authorization: `Bearer ${teacherSchoolA}` },
      });
      assert.equal(roomsRes.status, 200);
      const roomsBody = (await roomsRes.json()) as { rooms: Array<{ roomId: string }> };
      assert.equal(
        roomsBody.rooms.some((r) => r.roomId === 'ROOM-B'),
        false
      );

      // 2. Teacher from school-a cannot read school-b's room state or snapshot it
      const crossState = await fetch(`${harness.baseUrl}/api/lab-state?roomId=ROOM-B`, {
        headers: { Authorization: `Bearer ${teacherSchoolA}` },
      });
      assert.equal(crossState.status, 403);

      const crossSnapshot = await fetch(`${harness.baseUrl}/api/rooms/snapshot`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${teacherSchoolA}`,
        },
        body: JSON.stringify({ roomPin: '998877', roomId: 'ROOM-B', params: { pH: 1 } }),
      });
      assert.equal(crossSnapshot.status, 403);

      // 3. Room-bound student in LAB-ALPHA cannot snapshot another room
      harness.state.activeLabRooms.set('LAB-BETA', {
        roomId: 'LAB-BETA',
        pin: '445566',
        pinHash: hashRoomPin('445566'),
        schoolId: 'default-school',
        domain: 'physics',
        moduleId: 'newton-incline',
        teacherName: 'Guru Default',
        isFrozenByTeacher: false,
        createdAt: Date.now(),
        lastActivityAt: Date.now(),
        clients: {},
      } as never);
      const otherRoomSnap = await fetch(`${harness.baseUrl}/api/rooms/snapshot`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentRoomA}`,
        },
        body: JSON.stringify({ roomPin: '445566', roomId: 'LAB-BETA', params: { mass: 99 } }),
      });
      assert.equal(otherRoomSnap.status, 403);

      // 4. Teacher from school-b cannot mutate default-school's LAB-ALPHA custom mission
      const missionRes = await fetch(`${harness.baseUrl}/api/rooms/LAB-ALPHA/mission`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${teacherSchoolB}`,
        },
        body: JSON.stringify({
          mission: {
            id: 'mission-hijack',
            title: 'Cross-Tenant Mission',
            domain: 'physics',
            moduleId: 'newton-incline',
            narrative: 'Uji lintas tenant.',
          },
        }),
      });
      assert.equal(missionRes.status, 403);

      // 5. Non-primary tenant teacher cannot list/download full SQLite server backups once primary exists
      const bootRes = await fetch(`${harness.baseUrl}/api/auth/bootstrap-teacher`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolId: 'default-school',
          teacherName: 'Admin Utama',
          passcode: 'PrimaryPin2026!',
        }),
      });
      assert.equal(bootRes.status, 201);
      const backupRes = await fetch(`${harness.baseUrl}/api/admin/backups`, {
        headers: { Authorization: `Bearer ${teacherSchoolB}` },
      });
      assert.equal(backupRes.status, 403);
    } finally {
      await harness.cleanup();
    }
  });

  it('rejects invalid image MIME types on /api/ai/vision-diagnose', async () => {
    const harness = await createSecurityTestHarness();
    try {
      const studentToken = signSessionToken({
        sub: 'stu-vision-1',
        displayName: 'Siswa Vision',
        role: 'student',
        schoolId: 'default-school',
      }).token;

      const badMimeRes = await fetch(`${harness.baseUrl}/api/ai/vision-diagnose`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          imageBase64: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
          telemetry: { domain: 'Fisika', topic: 'Optik' },
        }),
      });
      assert.equal(badMimeRes.status, 400);
    } finally {
      await harness.cleanup();
    }
  });

  it('hardens WebSocket client:identify, note role integrity, parameter lock ownership, and cross-tenant room creation', async () => {
    const harness = await createSecurityTestHarness();
    try {
      const teacherA = signSessionToken({
        sub: 'teacher-ws-a',
        displayName: 'Guru WS A',
        role: 'teacher',
        schoolId: 'school-a',
      }).token;
      const teacherB = signSessionToken({
        sub: 'teacher-ws-b',
        displayName: 'Guru WS B',
        role: 'teacher',
        schoolId: 'school-b',
      }).token;
      const stuA1 = signSessionToken({
        sub: 'stu-ws-a1',
        displayName: 'Siswa A1',
        role: 'student',
        schoolId: 'school-a',
      }).token;
      const stuA2 = signSessionToken({
        sub: 'stu-ws-a2',
        displayName: 'Siswa A2',
        role: 'student',
        schoolId: 'school-a',
      }).token;

      // Teacher A creates a PIN-protected room ROOM-SEC-1 in school-a
      const wsTeacherA = new WebSocket(harness.wsUrl);
      await new Promise<void>((resolve) => wsTeacherA.once('open', () => resolve()));
      const createdPromise = new Promise<void>((resolve) => {
        wsTeacherA.on('message', (raw) => {
          const msg = JSON.parse(raw.toString()) as { type: string };
          if (msg.type === 'ROOM_CREATED') resolve();
        });
      });
      wsTeacherA.send(
        JSON.stringify({
          type: 'ROOM_CREATE',
          payload: {
            roomId: 'ROOM-SEC-1',
            pin: '818283',
            domain: 'physics',
            moduleId: 'newton-incline',
            teacherName: 'Guru WS A',
            sessionToken: teacherA,
          },
        })
      );
      await createdPromise;

      // 1. Teacher B from school-b cannot overwrite ROOM-SEC-1
      const wsTeacherB = new WebSocket(harness.wsUrl);
      await new Promise<void>((resolve) => wsTeacherB.once('open', () => resolve()));
      const overwriteErrPromise = new Promise<{ code?: string }>((resolve) => {
        wsTeacherB.on('message', (raw) => {
          const msg = JSON.parse(raw.toString()) as {
            type: string;
            payload?: { code?: string };
          };
          if (msg.type === 'ROOM_ERROR') resolve(msg.payload || {});
        });
      });
      wsTeacherB.send(
        JSON.stringify({
          type: 'ROOM_CREATE',
          payload: {
            roomId: 'ROOM-SEC-1',
            pin: '999999',
            domain: 'physics',
            moduleId: 'newton-incline',
            teacherName: 'Guru WS B',
            sessionToken: teacherB,
          },
        })
      );
      const overwriteErr = await overwriteErrPromise;
      assert.equal(overwriteErr.code, 'SCHOOL_TENANT_MISMATCH');

      // 2. Unauthenticated socket sending client:identify with roomId='ROOM-SEC-1' gets NO init:state
      //    and does NOT passively receive subsequent room/school broadcasts
      const wsEavesdropper = new WebSocket(harness.wsUrl);
      await new Promise<void>((resolve) => wsEavesdropper.once('open', () => resolve()));
      await new Promise((r) => setTimeout(r, 40)); // drain initial empty init:state frame
      const eavesdropMessages: string[] = [];
      wsEavesdropper.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as { type: string };
        eavesdropMessages.push(msg.type);
      });
      wsEavesdropper.send(
        JSON.stringify({
          type: 'client:identify',
          payload: {
            userId: 'eavesdropper',
            userName: 'Penyusup',
            role: 'Siswa',
            roomId: 'ROOM-SEC-1',
            schoolId: 'school-a',
          },
        })
      );
      await new Promise((r) => setTimeout(r, 80));
      assert.equal(eavesdropMessages.includes('init:state'), false);

      // 3. Authenticated student sending note:create with role='Pengajar' gets forced to role='Siswa'
      const wsStu1 = new WebSocket(harness.wsUrl);
      const wsStu2 = new WebSocket(harness.wsUrl);
      await Promise.all([
        new Promise<void>((resolve) => wsStu1.once('open', () => resolve())),
        new Promise<void>((resolve) => wsStu2.once('open', () => resolve())),
      ]);
      wsStu1.send(
        JSON.stringify({
          type: 'client:identify',
          payload: { userId: 'stu-ws-a1', userName: 'Siswa A1', role: 'Siswa', sessionToken: stuA1 },
        })
      );
      wsStu2.send(
        JSON.stringify({
          type: 'client:identify',
          payload: { userId: 'stu-ws-a2', userName: 'Siswa A2', role: 'Siswa', sessionToken: stuA2 },
        })
      );
      await new Promise((r) => setTimeout(r, 60));

      const noteCreatedPromise = new Promise<{ role: string }>((resolve) => {
        wsStu1.on('message', (raw) => {
          const msg = JSON.parse(raw.toString()) as {
            type: string;
            payload?: { note?: { role: string } };
          };
          if (msg.type === 'note:created' && msg.payload?.note) {
            resolve(msg.payload.note);
          }
        });
      });
      wsStu1.send(
        JSON.stringify({
          type: 'note:create',
          payload: {
            author: 'Siswa A1',
            role: 'Pengajar',
            text: 'Coba menyamar sebagai Pengajar',
          },
        })
      );
      const createdNote = await noteCreatedPromise;
      assert.equal(createdNote.role, 'Siswa');
      await new Promise((r) => setTimeout(r, 40));
      assert.equal(eavesdropMessages.includes('note:created'), false);

      // 4. Student A2 cannot release Student A1's parameter lock by passing A1's userId
      wsStu1.send(
        JSON.stringify({
          type: 'PARAM_LOCK_ACQUIRE',
          payload: {
            groupId: 'Kelompok 1',
            domain: 'fisika',
            paramKey: 'inclineAngle',
            lockedByUserId: 'stu-ws-a1',
            lockedByName: 'Siswa A1',
            lockedByColor: '#38bdf8',
            expiresAt: Date.now() + 5000,
          },
        })
      );
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(harness.state.parameterLocks.has('Kelompok 1:inclineAngle'), true);

      wsStu2.send(
        JSON.stringify({
          type: 'PARAM_LOCK_RELEASE',
          payload: {
            groupId: 'Kelompok 1',
            domain: 'fisika',
            paramKey: 'inclineAngle',
            userId: 'stu-ws-a1', // Forged owner ID from another student's socket
          },
        })
      );
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(harness.state.parameterLocks.has('Kelompok 1:inclineAngle'), true);

      wsTeacherA.close();
      wsTeacherB.close();
      wsEavesdropper.close();
      wsStu1.close();
      wsStu2.close();
    } finally {
      await harness.cleanup();
    }
  });

  it('prevents students from evicting the room teacher by forging teacher userId during ROOM_JOIN', async () => {
    const harness = await createSecurityTestHarness();
    try {
      const teacherToken = signSessionToken({
        sub: 'teacher-host-1',
        displayName: 'Guru Pembimbing',
        role: 'teacher',
        schoolId: 'default-school',
      }).token;

      const wsTeacher = new WebSocket(harness.wsUrl);
      await new Promise<void>((resolve) => wsTeacher.once('open', () => resolve()));
      const createdPromise = new Promise<void>((resolve) => {
        wsTeacher.on('message', (raw) => {
          const msg = JSON.parse(raw.toString()) as { type: string };
          if (msg.type === 'ROOM_CREATED') resolve();
        });
      });
      wsTeacher.send(
        JSON.stringify({
          type: 'ROOM_CREATE',
          payload: {
            roomId: 'ROOM-EVICT-GUARD',
            pin: '616263',
            domain: 'physics',
            moduleId: 'newton-incline',
            teacherName: 'Guru Pembimbing',
            teacherUserId: 'teacher-host-1',
            sessionToken: teacherToken,
          },
        })
      );
      await createdPromise;

      // Student joins ROOM-EVICT-GUARD attempting to claim userId: 'teacher-host-1'
      const wsStudent = new WebSocket(harness.wsUrl);
      await new Promise<void>((resolve) => wsStudent.once('open', () => resolve()));
      const joinedPromise = new Promise<void>((resolve) => {
        wsStudent.on('message', (raw) => {
          const msg = JSON.parse(raw.toString()) as { type: string };
          if (msg.type === 'ROOM_JOINED') resolve();
        });
      });
      wsStudent.send(
        JSON.stringify({
          type: 'ROOM_JOIN',
          payload: {
            roomId: 'ROOM-EVICT-GUARD',
            pin: '616263',
            userId: 'teacher-host-1',
            name: 'Siswa Spoof ID',
            role: 'student',
          },
        })
      );
      await joinedPromise;

      const room = harness.state.activeLabRooms.get('ROOM-EVICT-GUARD');
      assert.ok(room);
      const clients = Object.values(room.clients);
      // Teacher entry must still exist in room.clients and retain role 'teacher'
      assert.equal(
        clients.some((c) => c.userId === 'teacher-host-1' && c.role === 'teacher'),
        true
      );
      // Student entry must have been assigned a non-colliding student ID
      assert.equal(
        clients.some((c) => c.role === 'student' && c.userId !== 'teacher-host-1'),
        true
      );

      wsTeacher.close();
      wsStudent.close();
    } finally {
      await harness.cleanup();
    }
  });

  it('neutralizes stored/reflected XSS, unsafe image URLs, inline event handlers, and CSV formula injection in report exporters', async () => {
    const {
      escapeHtml,
      exportLmsGradebookCsv,
      generateAcademicReportHTML,
      generateBlankStudentWorksheetHTML,
      sanitizeCsvCell,
      sanitizeReportImageUrl,
    } = await import('../../src/utils/academicReportExporter');

    const maliciousHtml = generateAcademicReportHTML({
      experimentTitle: 'Bandul <script>window.__xss=1</script>',
      studentName: 'Alya"><img src=x onerror=alert(1)>',
      groupId: 'Kelompok 1 & <iframe src="javascript:alert(2)">',
      tier: 'SMA',
      dateStr: '2026-12-03',
      timeStr: '10:00',
      domain: 'Fisika',
      records: [
        {
          id: 'rec-1',
          timestamp: '10:01"><svg onload=alert(3)>',
          studentName: 'Alya',
          groupId: 'G1',
          domain: 'Fisika',
          experimentTitle: 'Bandul',
          parametersSummary: 'L=1.0m <script>evil()</script>',
          keyMetrics: { 'T"><script>': '2.01s <img src=x onerror=alert(4)>' },
          notes: 'Catatan <a href="javascript:alert(5)">klik</a>',
        },
      ],
      chartImageDataUrl: 'javascript:alert(document.cookie)',
      snapshots3D: [
        {
          id: 'snap-1',
          timestamp: '10:02',
          moduleTitle: 'Bandul"><script>alert(6)</script>',
          domain: 'Fisika',
          dataUrl: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
          parametersSummary: 'm=1kg',
          primaryMetric: 'T=2.0s',
        },
      ],
      discussionNotes: 'Diskusi </p><script>alert(7)</script>',
      conclusionNotes: 'Kesimpulan <svg/onload=alert(8)>',
    });

    assert.equal(maliciousHtml.includes('<script'), false);
    assert.equal(maliciousHtml.includes('<svg'), false);
    assert.equal(maliciousHtml.includes('<iframe'), false);
    assert.equal(maliciousHtml.includes('<img src=x'), false);
    assert.equal(maliciousHtml.includes('src="javascript:'), false);
    assert.equal(maliciousHtml.includes('data:text/html'), false);
    assert.equal(maliciousHtml.includes('onclick='), false);
    assert.equal(
      escapeHtml('<script>"test" & &#x3c;</script>'),
      '&lt;script&gt;&quot;test&quot; & &amp;#x3c;&lt;/script&gt;'
    );

    // Valid raster base64 data URL is allowed, whereas SVG/HTML/javascript URLs are rejected
    assert.equal(sanitizeReportImageUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeReportImageUrl('data:image/svg+xml;base64,PHN2Zz4='), null);
    assert.equal(
      sanitizeReportImageUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA'),
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA'
    );

    const worksheetHtml = generateBlankStudentWorksheetHTML({
      id: 'mod-xss',
      title: 'Modul <script>alert(9)</script>',
      domain: 'Fisika',
      objectives: {
        SMP: ['Obj <img src=x onerror=alert(10)>'],
        SMA: ['Obj <img src=x onerror=alert(10)>'],
        Mahasiswa: ['Obj'],
      },
      theorySummary: 'Teori',
      keyEquations: ['F = m * a <script>'],
      apparatusList: ['Neraca'],
      safetyNotes: ['K3 <svg onload=alert(11)>'],
      parameters: [{ key: 'm', label: 'Massa <script>', unit: 'kg">', min: 1, max: 10, step: 1, defaultValue: 1 }],
      outputs: [{ key: 'a', label: 'Percepatan <img onerror=1>', unit: 'm/s²' }],
    } as never);
    assert.equal(worksheetHtml.includes('<script>'), false);
    assert.equal(worksheetHtml.includes('onclick='), false);

    // CSV formula injection guard
    assert.equal(sanitizeCsvCell('=CMD|\' /C calc\'!A0'), '\'=CMD|\' /C calc\'!A0');
    assert.equal(sanitizeCsvCell('@SUM(1+1)*cmd'), '\'@SUM(1+1)*cmd');
    assert.equal(sanitizeCsvCell(-57.3), '-57.3');
    assert.equal(sanitizeCsvCell('-57.3'), '-57.3');

    const csvOut = exportLmsGradebookCsv([
      {
        studentId: '=1+1',
        studentName: '+Alya,Evil',
        groupId: '@Kelompok1',
        domain: 'Fisika',
        moduleTitle: 'Bandul',
        observedValue: 9.8,
        theoreticalSolverValue: 9.81,
        percentDeviation: 0.1,
        rSquared: 0.99,
        relativeUncertaintyPct: 0.5,
        trialsRecorded: 3,
        solverAccuracyScore: 40,
        regressionFitScore: 30,
        uncertaintyPrecisionScore: 30,
        totalScore: 100,
        letterGrade: 'A',
        predicate: 'Sangat Memuaskan',
        diagnosticFeedback: '-cmd|calc',
      },
    ]);
    assert.ok(csvOut.includes("'=1+1"));
    assert.ok(csvOut.includes('"\'+Alya,Evil"'));
    assert.ok(csvOut.includes("'@Kelompok1"));
    assert.ok(csvOut.includes("'-cmd|calc"));
  });
});

