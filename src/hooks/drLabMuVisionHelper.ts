/**
 * Captures the active 3D WebGL canvas as a JPEG data URL for Dr. LabMu Vision 3D diagnostics.
 * Returns an empty string when no WebGL canvas is available or readback fails.
 */
export function capture3DCanvasSnapshot(_readableTopic: string): string {
  const webglCanvas = document.querySelector('canvas') as HTMLCanvasElement | null;
  if (!webglCanvas || webglCanvas.width === 0 || webglCanvas.height === 0) {
    return '';
  }
  try {
    const dataUrl = webglCanvas.toDataURL('image/jpeg', 0.85);
    if (dataUrl && dataUrl.startsWith('data:image/')) {
      return dataUrl;
    }
  } catch {
    // WebGL readback failed (e.g., tainted canvas or lost context)
  }
  return '';
}
