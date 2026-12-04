import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  requireTeacherAuthMiddleware,
  type SessionTokenClaims,
} from '../auth/sessionToken';
import { DEFAULT_SCHOOL_ID } from '../db/LabRepository';
import type { LabServerState } from '../state/labServerState';
import { rateLimitKeyGenerator } from '../utils/rateLimitKey';
import {
  formatValidationErrorResponse,
  validateAuditLogsQuery,
} from '../utils/routePayloadValidators';

export interface AdminRoutesDeps {
  state: LabServerState;
}

function isAuthorizedForServerBackups(
  session: SessionTokenClaims,
  state: LabServerState
): boolean {
  if (session.role === 'admin') return true;
  if (session.role !== 'teacher') return false;

  const configuredPrimary = process.env.PRIMARY_SCHOOL_ID?.trim();
  if (configuredPrimary) {
    return session.schoolId === configuredPrimary;
  }

  // If teacher credentials have been bootstrapped on this server, restrict full-DB
  // backup access strictly to a school that owns a registered teacher credential
  // (and if default-school owns a credential, restrict to default-school).
  const hasAnyCred = state.repository.hasAnyTeacherCredential();
  if (hasAnyCred) {
    const defaultHasCred = state.repository.hasAnyTeacherCredential(DEFAULT_SCHOOL_ID);
    if (defaultHasCred) {
      return session.schoolId === DEFAULT_SCHOOL_ID;
    }
    return state.repository.hasAnyTeacherCredential(session.schoolId);
  }

  // Single-tenant or unbootstrapped test/dev mode: permit teacher backups only when
  // no other tenant school has already persisted submissions in the shared database.
  const allSubmissions = state.repository.listSubmissions();
  const otherTenantExists = allSubmissions.some(
    (s) => s.school_id !== DEFAULT_SCHOOL_ID && s.school_id !== session.schoolId
  );
  if (otherTenantExists && session.schoolId !== DEFAULT_SCHOOL_ID) {
    return false;
  }

  return true;
}

export function createAdminRouter({ state }: AdminRoutesDeps): express.Router {
  const router = express.Router();

  const requireBackupAdminMiddleware: express.RequestHandler = (req, res, next) => {
    const session = req.authSession;
    if (!session || !isAuthorizedForServerBackups(session, state)) {
      res.status(403).json({
        error: 'FORBIDDEN',
        code: 'ADMIN_BACKUP_FORBIDDEN',
        message:
          'Akses backup database penuh dibatasi hanya untuk Admin atau Pengajar sekolah utama server ini.',
      });
      return;
    }
    next();
  };

  router.get('/api/audit-logs', requireTeacherAuthMiddleware, async (req, res, next) => {
    try {
      const check = validateAuditLogsQuery(req.query);
      if (!check.ok) {
        res.status(400).json(formatValidationErrorResponse(check));
        return;
      }

      const session = req.authSession!;
      const result = await state.asyncRepository.queryAuditLogs({
        schoolId: session.schoolId,
        action: check.data.action,
        limit: check.data.limit,
        offset: check.data.offset,
      });

      res.json({
        ok: true,
        schoolId: session.schoolId,
        logs: result.items,
        pagination: result.pagination,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/api/admin/backups',
    requireTeacherAuthMiddleware,
    requireBackupAdminMiddleware,
    (_req, res) => {
      res.json({
        ok: true,
        status: state.backupService.getStatus(),
        backups: state.backupService.listBackups(),
      });
    }
  );

  router.post(
    '/api/admin/backups',
    requireTeacherAuthMiddleware,
    requireBackupAdminMiddleware,
    async (req, res, next) => {
      try {
        const session = req.authSession!;
        const backup = await state.backupService.createBackup('manual');
        state.recordAuditLog({
          schoolId: session.schoolId,
          actorId: session.sub,
          actorName: session.displayName,
          actorRole: session.role,
          action: 'BACKUP_CREATED',
          targetType: 'backup',
          targetId: backup.filename,
          metadata: { sizeBytes: backup.sizeBytes, reason: 'manual' },
          ipAddress: rateLimitKeyGenerator(req),
        });

        res.status(201).json({
          ok: true,
          backup,
          status: state.backupService.getStatus(),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/api/admin/backups/:filename',
    requireTeacherAuthMiddleware,
    requireBackupAdminMiddleware,
    (req, res) => {
      const filename = String(req.params.filename || '').trim();
      const safePath = state.backupService.resolveSafeBackupPath(filename);
      if (!safePath) {
        res.status(400).json({
          error: 'INVALID_FILENAME',
          code: 'INVALID_BACKUP_FILENAME',
          message: 'Nama berkas backup tidak valid.',
        });
        return;
      }

      if (!fs.existsSync(safePath)) {
        res.status(404).json({
          error: 'NOT_FOUND',
          code: 'BACKUP_NOT_FOUND',
          message: 'Berkas backup tidak ditemukan.',
        });
        return;
      }

      const safeDownloadName = path.basename(safePath).replace(/[^a-zA-Z0-9._-]/g, '');
      const session = req.authSession!;
      state.recordAuditLog({
        schoolId: session.schoolId,
        actorId: session.sub,
        actorName: session.displayName,
        actorRole: session.role,
        action: 'BACKUP_DOWNLOADED',
        targetType: 'backup',
        targetId: safeDownloadName,
        ipAddress: rateLimitKeyGenerator(req),
      });

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      const stream = fs.createReadStream(safePath);
      stream.on('error', () => {
        if (!res.headersSent) {
          res.status(500).json({ error: 'BACKUP_READ_FAILED', message: 'Gagal membaca berkas backup.' });
        } else {
          res.end();
        }
      });
      stream.pipe(res);
    }
  );

  return router;
}
