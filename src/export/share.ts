/**
 * Shares a file using the Web Share API (e.g. to WhatsApp, email) on mobile,
 * or triggers a browser download on desktop/unsupported browsers.
 * Silently handles user cancellation without throwing errors.
 */
export async function shareOrDownload(blob: Blob, fileName: string): Promise<boolean> {
  const file = new File([blob], fileName, { type: blob.type });

  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: fileName,
      });
      return true;
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        // User cancelled the share dialog; no action needed
        return false;
      }
      console.warn('Share API failed, falling back to download:', err);
    }
  }

  // Fallback: download via anchor tag
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
