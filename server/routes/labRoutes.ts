import express from 'express';
import rateLimit from 'express-rate-limit';
import os from 'os';
import { getSessionStorageKey } from '../../src/utils/sessionRecovery';
import {
  hashRoomPin,
  verifyRoomPinTimingSafe,
  type LabServerState,
} from '../state/labServerState';
import { sanitizeRoomForBroadcast } from '../utils/collabReconnectSync';
import { detectLanIps } from '../utils/lanNetwork';
import { rateLimitKeyGenerator } from '../utils/rateLimitKey';
import { requireAuthMiddleware } from '../auth/sessionToken';
import { DEFAULT_SCHOOL_ID } from '../db/LabRepository';
import {
  formatValidationErrorResponse,
  validateAutosavePayload,
  validateRoomRejoinPayload,
  validateRoomSnapshotPayload,
} from '../utils/routePayloadValidators';

export interface LabRoutesDeps {
  state: LabServerState;
  getPort: () => number;
  rejoinRateLimitMax?: number;
  rejoinRateLimitWindowMs?: number;
}

export function createLabRouter({
  state,
  getPort,
  rejoinRateLimitMax = 20,
  rejoinRateLimitWindowMs = 60 * 1000,
}: LabRoutesDeps): express.Router {
  const router = express.Router();

  const rejoinRateLimiter = rateLimit({
    windowMs: rejoinRateLimitWindowMs,
    max: rejoinRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: rateLimitKeyGenerator,
    message: {
      error:
        'Terlalu banyak permintaan pemulihan sesi ruangan (/api/rooms/rejoin). Silakan coba lagi dalam 1 menit.',
      code: 'RATE_LIMITED',
    },
  });

  router.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      uptime: process.uptime(),
      activeRooms: state.activeLabRooms.size,
      recordsCount: state.experimentRecords.length,
      port: getPort(),
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/api/lan-info', (req, res) => {
    const isCloudProduction =
      process.env.NODE_ENV === 'production' && process.env.RUANGLAB_PORTABLE !== '1';
    const isTeacherOrAdmin = Boolean(
      req.authSession &&
        (req.authSession.role === 'teacher' || req.authSession.role === 'admin')
    );
    if (isCloudProduction && !isTeacherOrAdmin) {
      res.json({
        primaryIp: 'cloud',
        primaryLanIp: 'cloud',
        localIps: [],
        allLanIps: [],
        port: getPort(),
        lanUrl: '',
        isLocalHotspotReady: false,
        tip3T:
          'Mode server cloud aktif. Untuk mode hotspot offline 3T tanpa internet, jalankan server lokal RuangLABmu di laptop sekolah.',
      });
      return;
    }
    res.json(detectLanIps(os.networkInterfaces(), getPort()));
  });

  router.get('/api/rooms', (req, res) => {
    // Strictly isolate room listings by authenticated tenant; unauthenticated callers only see DEFAULT_SCHOOL_ID.
    const scopedSchoolId = req.authSession?.schoolId || DEFAULT_SCHOOL_ID;
    const rooms = Array.from(state.activeLabRooms.values())
      .filter((room) => (room.schoolId || DEFAULT_SCHOOL_ID) === scopedSchoolId)
      .map((room) => ({
        roomId: room.roomId,
        schoolId: room.schoolId || DEFAULT_SCHOOL_ID,
        domain: room.domain,
        moduleId: room.moduleId,
        teacherName: room.teacherName,
        isFrozenByTeacher: room.isFrozenByTeacher,
        createdAt: room.createdAt,
        clientCount: Object.keys(room.clients || {}).length,
        customMission: room.customMission || null,
      }));
    res.json({ rooms });
  });

  router.get('/api/lab-state', requireAuthMiddleware, (req, res) => {
    state.pruneExpiredLocks();
    const session = req.authSession!;
    const requestedSchoolId = session.schoolId;
    const queryRoomId =
      typeof req.query?.roomId === 'string' && req.query.roomId.trim()
        ? req.query.roomId.trim().toUpperCase()
        : undefined;
    const boundRoomId = session.roomId ? session.roomId.trim().toUpperCase() : undefined;

    if (
      session.role === 'student' &&
      boundRoomId &&
      queryRoomId &&
      queryRoomId !== boundRoomId
    ) {
      res.status(403).json({
        error: 'FORBIDDEN',
        code: 'ROOM_ACCESS_DENIED',
        message: 'Siswa tidak dapat membaca status ruangan praktikum lain.',
      });
      return;
    }

    const requestedRoomId = queryRoomId || boundRoomId;
    if (requestedRoomId) {
      const activeRoom = state.activeLabRooms.get(requestedRoomId);
      if (activeRoom && (activeRoom.schoolId || DEFAULT_SCHOOL_ID) !== requestedSchoolId) {
        res.status(403).json({
          error: 'FORBIDDEN',
          code: 'SCHOOL_TENANT_MISMATCH',
          message: 'Akses ditolak: Ruangan ini milik sekolah lain.',
        });
        return;
      }
    }

    const scoped = state.getScopedActivityState(requestedRoomId, requestedSchoolId);
    const paramLocks = Array.from(state.parameterLocks.values()).filter((lock) => {
      const lockMeta = lock as { roomId?: string; schoolId?: string };
      if (lockMeta.schoolId && lockMeta.schoolId !== requestedSchoolId) {
        return false;
      }
      if (!requestedRoomId) return true;
      return !lockMeta.roomId || lockMeta.roomId.toUpperCase() === requestedRoomId;
    });
    res.json({
      records: scoped.experimentRecords,
      tasks: scoped.groupTasks,
      notes: scoped.collabNotes,
      students: scoped.studentRoster,
      notifications: scoped.notifications,
      paramLocks,
      gradeOverrides: scoped.gradeOverrides,
    });
  });

  router.get('/api/session/autosave', requireAuthMiddleware, (req, res) => {
    const rawKey =
      typeof req.query?.storageKey === 'string' ? req.query.storageKey.trim() : '';
    if (!rawKey) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        code: 'INVALID_STORAGE_KEY',
        message: 'Parameter query storageKey wajib diisi.',
      });
      return;
    }

    const existing = state.sessionSnapshots.get(rawKey);
    if (!existing) {
      res.status(404).json({
        error: 'NOT_FOUND',
        code: 'SESSION_SNAPSHOT_NOT_FOUND',
        message: 'Sesi autosave tidak ditemukan.',
      });
      return;
    }

    const requestedSchoolId =
      req.authSession?.schoolId ||
      (typeof req.query?.schoolId === 'string' && req.query.schoolId.trim()
        ? req.query.schoolId.trim()
        : DEFAULT_SCHOOL_ID);
    const existingSchoolId = existing.schoolId || DEFAULT_SCHOOL_ID;
    if (existingSchoolId !== requestedSchoolId) {
      res.status(403).json({
        error: 'Akses ditolak: Kunci sesi dimiliki oleh sekolah lain.',
        code: 'SCHOOL_TENANT_MISMATCH',
      });
      return;
    }

    const isTeacherOrAdmin =
      req.authSession?.role === 'teacher' || req.authSession?.role === 'admin';
    if (!isTeacherOrAdmin && existing.ownerTokenHash) {
      const headerToken = req.headers['x-session-token'];
      const rawToken =
        typeof headerToken === 'string' && headerToken.trim() ? headerToken.trim() : '';
      const claimedStudentId =
        req.authSession?.sub ||
        (typeof req.query?.studentId === 'string' && req.query.studentId.trim()
          ? req.query.studentId.trim()
          : '');
      const effectiveOwnerSecret = rawToken
        ? `token:${rawToken}`
        : claimedStudentId
        ? `student:${claimedStudentId}:ip:${rateLimitKeyGenerator(req)}`
        : `ip:${rateLimitKeyGenerator(req)}`;

      if (!verifyRoomPinTimingSafe(effectiveOwnerSecret, existing.ownerTokenHash)) {
        res.status(403).json({
          error: 'Akses ditolak: Token kepemilikan sesi (sessionToken) tidak valid.',
          code: 'SESSION_OWNERSHIP_MISMATCH',
        });
        return;
      }
    }

    res.json({
      status: 'ok',
      storageKey: rawKey,
      version: existing.version,
      session: existing.session,
      updatedAt: existing.updatedAt,
      schoolId: existingSchoolId,
    });
  });

  router.post('/api/session/autosave', async (req, res) => {
    const headerIdemKey = req.headers['x-idempotency-key'];
    const rawBodyObj =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : null;
    const bodyWithHeaderIdem =
      rawBodyObj && !rawBodyObj.clientMutationId && typeof headerIdemKey === 'string' && headerIdemKey.trim()
        ? { ...rawBodyObj, clientMutationId: headerIdemKey.trim() }
        : req.body;

    const check = validateAutosavePayload(bodyWithHeaderIdem);
    if (!check.ok) {
      res.status(400).json(formatValidationErrorResponse(check));
      return;
    }

    const {
      storageKey: cleanStorageKey,
      version,
      session,
      sessionToken: bodyToken,
      studentId: bodyStudentId,
      schoolId: bodySchoolId,
      clientMutationId,
    } = check.data;

    // Bind autosave schoolId strictly to the authenticated session when present
    const schoolId = req.authSession?.schoolId || bodySchoolId || DEFAULT_SCHOOL_ID;

    if (clientMutationId) {
      const existingIdem = await state.asyncRepository.getIdempotencyKey(
        clientMutationId,
        schoolId,
        'POST /api/session/autosave'
      );
      if (existingIdem) {
        try {
          const cached = JSON.parse(existingIdem.response_json) as Record<string, unknown>;
          res.status(200).json({ ...cached, idempotentReplay: true });
          return;
        } catch {
          // Fall through if cached payload unreadable
        }
      }
    }

    const headerToken = req.headers['x-session-token'];
    const rawToken =
      bodyToken ||
      (typeof headerToken === 'string' && headerToken.trim() ? headerToken.trim() : '');

    const sessionObj =
      session && typeof session === 'object' && !Array.isArray(session)
        ? (session as Record<string, unknown>)
        : null;
    const claimedStudentId =
      req.authSession?.role === 'student'
        ? req.authSession.sub
        : bodyStudentId ||
          req.authSession?.sub ||
          (sessionObj && typeof sessionObj.studentId === 'string' && sessionObj.studentId.trim()
            ? sessionObj.studentId.trim()
            : '');
    const claimedModuleId =
      sessionObj && typeof sessionObj.moduleId === 'string' && sessionObj.moduleId.trim()
        ? sessionObj.moduleId.trim()
        : '';

    // Verify storageKey matches the canonical key for (studentId, moduleId) when prefixed
    if (
      cleanStorageKey.startsWith('ruanglab_session_') &&
      claimedStudentId &&
      claimedModuleId
    ) {
      const expectedKey = getSessionStorageKey(claimedStudentId, claimedModuleId);
      if (cleanStorageKey !== expectedKey) {
        res.status(403).json({
          error: 'Kunci penyimpanan sesi tidak sesuai dengan identitas pemilik sesi.',
          code: 'SESSION_OWNERSHIP_MISMATCH',
        });
        return;
      }
    }

    const effectiveOwnerSecret = rawToken
      ? `token:${rawToken}`
      : claimedStudentId
        ? `student:${claimedStudentId}:ip:${rateLimitKeyGenerator(req)}`
        : `ip:${rateLimitKeyGenerator(req)}`;

    const existing = state.sessionSnapshots.get(cleanStorageKey);
    if (existing) {
      const existingSchoolId = existing.schoolId || DEFAULT_SCHOOL_ID;
      if (existingSchoolId !== schoolId) {
        res.status(403).json({
          error: 'Akses ditolak: Kunci sesi dimiliki oleh sekolah lain.',
          code: 'SCHOOL_TENANT_MISMATCH',
        });
        return;
      }

      if (
        existing.ownerStudentId &&
        claimedStudentId &&
        existing.ownerStudentId !== claimedStudentId
      ) {
        res.status(403).json({
          error: 'Akses ditolak: Anda tidak berhak menimpa sesi praktikum milik siswa lain.',
          code: 'SESSION_OWNERSHIP_MISMATCH',
        });
        return;
      }

      if (
        existing.ownerTokenHash &&
        !verifyRoomPinTimingSafe(effectiveOwnerSecret, existing.ownerTokenHash)
      ) {
        res.status(403).json({
          error: 'Akses ditolak: Token kepemilikan sesi (sessionToken) tidak valid.',
          code: 'SESSION_OWNERSHIP_MISMATCH',
        });
        return;
      }

      if (existing.version > version) {
        res.status(409).json({
          status: 'stale_rejected',
          latestVersion: existing.version,
        });
        return;
      }
    }

    const now = Date.now();
    const ownerTokenHash =
      existing?.ownerTokenHash || hashRoomPin(effectiveOwnerSecret, 'autosave-owner-salt');
    const ownerStudentId = claimedStudentId || existing?.ownerStudentId;

    state.sessionSnapshots.set(cleanStorageKey, {
      version,
      session,
      updatedAt: now,
      schoolId,
      ownerStudentId,
      ownerTokenHash,
    });
    state.pruneSessionSnapshots(now);

    const responseBody = {
      status: 'ok' as const,
      version,
      schoolId,
      savedAt: now,
    };
    if (clientMutationId) {
      const idemRecord = {
        key: clientMutationId,
        schoolId,
        endpoint: 'POST /api/session/autosave',
        responseJson: JSON.stringify(responseBody),
      };
      state.repository.saveIdempotencyKey(idemRecord);
      if (state.asyncRepository.driver === 'postgres') {
        await state.asyncRepository.saveIdempotencyKey(idemRecord);
      }
    }

    res.json(responseBody);
  });

  /**
   * Unstable 3T Network Reconnect Endpoint:
   * Accepts (roomPin, participantId, optional roomId) and restores `connected = 1` in SQLite
   * while immediately returning the latest `simulation_snapshots` payload.
   */
  router.post('/api/rooms/rejoin', rejoinRateLimiter, (req, res) => {
    const check = validateRoomRejoinPayload(req.body);
    if (!check.ok) {
      res.status(400).json(formatValidationErrorResponse(check));
      return;
    }

    const { roomPin: cleanPin, participantId: cleanParticipantId, roomId: cleanRoomId } =
      check.data;

    const restored = state.rejoinParticipantSession(
      cleanPin,
      cleanParticipantId,
      cleanRoomId
    );
    if (!restored) {
      res.status(404).json({
        error: 'Sesi ruangan tidak ditemukan atau telah kedaluwarsa.',
        code: 'ROOM_SESSION_EXPIRED',
      });
      return;
    }

    const roomSchoolId =
      restored.room?.schoolId || restored.dbRoom.school_id || DEFAULT_SCHOOL_ID;
    if (req.authSession && req.authSession.schoolId !== roomSchoolId) {
      state.database.setParticipantConnected(restored.dbRoom.pin, cleanParticipantId, false);
      res.status(403).json({
        error: 'FORBIDDEN',
        code: 'SCHOOL_TENANT_MISMATCH',
        message: 'Akses ditolak: Ruangan ini milik sekolah lain.',
      });
      return;
    }

    if (restored.participant.role === 'teacher') {
      const isVerifiedRoomTeacher = Boolean(
        req.authSession &&
          (req.authSession.role === 'teacher' || req.authSession.role === 'admin') &&
          req.authSession.schoolId === roomSchoolId
      );
      if (!isVerifiedRoomTeacher) {
        state.database.setParticipantConnected(restored.dbRoom.pin, cleanParticipantId, false);
        res.status(403).json({
          error: 'FORBIDDEN',
          code: 'UNAUTHORIZED_TEACHER_ROLE',
          message: 'Pemulihan sesi Pengajar membutuhkan token sesi Pengajar yang terverifikasi.',
        });
        return;
      }
    }

    res.json({
      status: 'rejoined',
      roomPin: restored.dbRoom.pin,
      room: restored.room ? sanitizeRoomForBroadcast(restored.room) : null,
      participant: restored.participant,
      latestSimulationSnapshot: restored.latestSnapshot?.params ?? null,
      snapshotUpdatedAt: restored.latestSnapshot?.updatedAt ?? null,
    });
  });

  /**
   * Save or query room simulation parameters snapshot in `simulation_snapshots` table
   */
  router.post('/api/rooms/snapshot', requireAuthMiddleware, (req, res) => {
    const check = validateRoomSnapshotPayload(req.body);
    if (!check.ok) {
      res.status(400).json(formatValidationErrorResponse(check));
      return;
    }
    const session = req.authSession!;
    const { roomPin: cleanPin, params } = check.data;

    // Resolve target room and enforce strict tenant & room ownership boundaries
    let matchedActiveRoom = state.activeLabRooms.get(cleanPin.toUpperCase());
    if (!matchedActiveRoom) {
      for (const room of state.activeLabRooms.values()) {
        if (room.pin === cleanPin) {
          matchedActiveRoom = room;
          break;
        }
      }
    }
    const dbRoom = state.database.getRoomByPin(matchedActiveRoom?.pin || cleanPin);
    if (!matchedActiveRoom && !dbRoom) {
      res.status(404).json({
        error: 'NOT_FOUND',
        code: 'ROOM_NOT_FOUND',
        message: 'Ruangan praktikum tidak ditemukan.',
      });
      return;
    }

    const roomSchoolId =
      matchedActiveRoom?.schoolId || dbRoom?.school_id || DEFAULT_SCHOOL_ID;
    if (roomSchoolId !== session.schoolId) {
      res.status(403).json({
        error: 'FORBIDDEN',
        code: 'SCHOOL_TENANT_MISMATCH',
        message: 'Akses ditolak: Anda tidak dapat memperbarui snapshot ruangan sekolah lain.',
      });
      return;
    }

    if (
      session.role === 'student' &&
      session.roomId &&
      matchedActiveRoom &&
      matchedActiveRoom.roomId !== session.roomId.toUpperCase()
    ) {
      res.status(403).json({
        error: 'FORBIDDEN',
        code: 'ROOM_ACCESS_DENIED',
        message: 'Akses ditolak: Anda hanya dapat memperbarui snapshot ruangan tempat Anda bergabung.',
      });
      return;
    }

    const saved = state.saveRoomSimulationSnapshot(cleanPin, params);
    res.json({
      status: 'ok',
      snapshotId: saved.id,
      roomPin: saved.room_pin,
      updatedAt: saved.updated_at,
    });
  });

  return router;
}
