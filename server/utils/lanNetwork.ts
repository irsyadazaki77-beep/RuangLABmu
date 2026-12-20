import os from 'os';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import type http from 'http';
import { logger } from './logger';

export interface NetworkInterfaceLike {
  family: string | number;
  internal: boolean;
  address: string;
}

export interface LanNetworkInfo {
  primaryIp: string;
  primaryLanIp: string;
  localIps: string[];
  allLanIps: string[];
  port: number;
  lanUrl: string;
  isLocalHotspotReady: boolean;
  tip3T: string;
}

const VIRTUAL_INTERFACE_PATTERN = /wsl|docker|vbox|vethernet|vmware|virtual/i;

function getIpPriority(ip: string): number {
  if (ip.startsWith('192.168.')) return 100;
  if (ip.startsWith('10.')) return 90;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 50;
  return 10;
}

/**
 * Detects local LAN IPv4 addresses while filtering out virtual adapters
 * (WSL, Docker, VirtualBox, vEthernet, VMware) and prioritizes hotspot subnets.
 */
export function detectLanIps(
  interfaces: Record<string, NetworkInterfaceLike[] | undefined> = os.networkInterfaces(),
  port: number = Number(process.env.PORT) || 3000
): LanNetworkInfo {
  const candidates: string[] = [];

  for (const [ifaceName, ifaceList] of Object.entries(interfaces)) {
    if (!ifaceList || VIRTUAL_INTERFACE_PATTERN.test(ifaceName)) {
      continue;
    }
    for (const iface of ifaceList) {
      const isIPv4 = iface.family === 'IPv4' || iface.family === 4;
      if (isIPv4 && !iface.internal) {
        // Exclude virtual host-only 192.168.56.x, docker default 172.17.x.x,
        // and link-local APIPA 169.254.x.x / unspecified 0.x.x.x metadata addresses
        if (
          iface.address.startsWith('192.168.56.') ||
          iface.address.startsWith('172.17.') ||
          iface.address.startsWith('169.254.') ||
          iface.address.startsWith('0.')
        ) {
          continue;
        }
        candidates.push(iface.address);
      }
    }
  }

  const uniqueIps = Array.from(new Set(candidates));
  uniqueIps.sort((a, b) => getIpPriority(b) - getIpPriority(a));

  const hasRealLanIp = uniqueIps.length > 0;
  const primaryLanIp = hasRealLanIp ? uniqueIps[0] : '127.0.0.1';
  const allLanIps = hasRealLanIp ? uniqueIps : ['127.0.0.1'];

  return {
    primaryIp: primaryLanIp,
    primaryLanIp,
    localIps: allLanIps,
    allLanIps,
    port,
    lanUrl: hasRealLanIp ? `http://${primaryLanIp}:${port}` : '',
    isLocalHotspotReady: hasRealLanIp,
    tip3T: hasRealLanIp
      ? 'Tips Daerah 3T: Nyalakan Hotspot Wi-Fi di laptop Guru (tanpa perlu paket data internet), lalu minta siswa membuka alamat IP lokal ini untuk praktikum bersama tanpa kuota!'
      : 'Tidak ada antarmuka LAN/Hotspot lokal yang terdeteksi. Hubungkan laptop guru ke Wi-Fi/Hotspot sekolah untuk berbagi tautan lokal.',
  };
}

export interface PortFallbackOptions {
  retryPreferredAttempts?: number;
  retryDelayMs?: number;
}

/**
 * Starts an HTTP server on preferredPort and automatically falls back to
 * consecutive ports (3001, 3002, ...) if EADDRINUSE occurs.
 * Supports retrying preferredPort briefly during restarts before falling back.
 */
export async function listenWithPortFallback(
  server: http.Server,
  preferredPort: number,
  host = '0.0.0.0',
  maxAttempts = 10,
  options?: PortFallbackOptions
): Promise<number> {
  const retryPreferredAttempts = Math.max(0, options?.retryPreferredAttempts ?? 0);
  const retryDelayMs = Math.max(10, options?.retryDelayMs ?? 200);

  const tryBind = (port: number) =>
    new Promise<void>((resolve, reject) => {
      const onError = (err: NodeJS.ErrnoException) => {
        server.off('listening', onListening);
        reject(err);
      };
      const onListening = () => {
        server.off('error', onError);
        resolve();
      };

      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, host);
    });

  for (let offset = 0; offset <= maxAttempts; offset += 1) {
    const candidatePort = preferredPort + offset;
    const retriesForThisPort = offset === 0 ? retryPreferredAttempts : 0;

    for (let attempt = 0; attempt <= retriesForThisPort; attempt += 1) {
      try {
        await tryBind(candidatePort);

        if (offset > 0) {
          logger.warn('Preferred port busy, fell back to alternate port', {
            preferredPort,
            activePort: candidatePort,
          });
        }
        return candidatePort;
      } catch (err) {
        const errnoErr = err as NodeJS.ErrnoException;
        if (errnoErr.code === 'EADDRINUSE' && attempt < retriesForThisPort) {
          await new Promise<void>((resolve) => setTimeout(resolve, retryDelayMs));
          continue;
        }
        if (errnoErr.code === 'EADDRINUSE' && offset < maxAttempts) {
          logger.warn('Port already in use (EADDRINUSE), trying next port', {
            candidatePort,
            nextPort: candidatePort + 1,
          });
          break;
        }

        if (errnoErr.code === 'EADDRINUSE') {
          const portLabel =
            maxAttempts === 0 ? `${preferredPort}` : `${preferredPort}–${candidatePort}`;
          throw new Error(
            `Port ${portLabel} sedang digunakan aplikasi lain. Tutup aplikasi yang memakai port tersebut atau atur variabel PORT.`
          );
        }
        throw err;
      }
    }
  }

  throw new Error(
    `Gagal menyalakan server RuangLABmu pada rentang port ${preferredPort}–${preferredPort + maxAttempts}.`
  );
}

/**
 * Resolves the static frontend `dist/` directory for both standard production builds
 * and standalone 3T portable executables compiled via `bun build --compile`.
 */
export function resolvePortableDistDir(
  rootDir: string = process.cwd(),
  execPath: string = process.execPath,
  existsFn: (p: string) => boolean = (p) => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  }
): string {
  const execDir = path.dirname(execPath);
  const candidates = [
    path.join(execDir, 'dist'),
    path.join(rootDir, 'dist'),
    path.resolve(rootDir, '..', 'dist'),
  ];

  for (const candidate of candidates) {
    if (existsFn(path.join(candidate, 'index.html')) || existsFn(candidate)) {
      return candidate;
    }
  }

  return path.join(rootDir, 'dist');
}

/**
 * Opens the default system browser to the local lab URL when running in 3T portable mode.
 */
export function openBrowserUrl(
  url: string,
  platform: NodeJS.Platform = process.platform
): void {
  try {
    if (platform === 'win32') {
      const child = spawn('cmd', ['/c', 'start', '', url], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    } else if (platform === 'darwin') {
      const child = spawn('open', [url], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    } else {
      const child = spawn('xdg-open', [url], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    }
  } catch {
    // Ignore errors on headless environments without a desktop browser
  }
}

