/**
 * Silent print utility for thermal receipt printers.
 *
 * Browsers block window.print() from running silently without user
 * permission for security reasons. The reliable way to achieve
 * silent printing on a POS terminal is to run Chrome in kiosk mode:
 *
 *   chrome.exe --kiosk --kiosk-printing --app=http://localhost:5173
 *
 * With --kiosk-printing, window.print() prints directly to the
 * default printer without showing any print dialog.
 *
 * Set your thermal printer as the Windows default printer before
 * launching Chrome.
 */
export function silentPrint(options = {}) {
  const { silent = true, fallbackToDialog = true } = options;

  try {
    if (silent) {
      // In Chrome kiosk mode with --kiosk-printing, this prints
      // silently to the default printer without any dialog.
      window.print();
      return { success: true, method: 'silent-browser-print' };
    }
  } catch (err) {
    // window.print() rarely throws, but handle gracefully
    console.warn('Silent print failed:', err);
  }

  if (fallbackToDialog) {
    window.print();
    return { success: true, method: 'browser-print-dialog' };
  }

  return { success: false, method: 'none' };
}

/**
 * Check if running in Chrome (needed for kiosk printing support).
 */
export function isChrome() {
  return (
    !!window.chrome ||
    (navigator.userAgent.indexOf('Chrome') !== -1 &&
      navigator.userAgent.indexOf('Edge') === -1)
  );
}

/**
 * Check if running in a kiosk-like Chrome instance.
 * This is a heuristic; true detection isn't possible from JS.
 */
export function isLikelyKiosk() {
  return isChrome() && window.matchMedia('(display-mode: standalone)').matches;
}
