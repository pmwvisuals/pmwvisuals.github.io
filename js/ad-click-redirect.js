(() => {
  'use strict';
  if (window.PMW_AD_CLICK_READY) return;
  window.PMW_AD_CLICK_READY = true;
  const adURL = 'https://uplcm.com/4/12414787';
  const cooldown = 8000;
  const key = 'pmw_ad_click_until';
  let until = 0;
  const readUntil = () => {
    try { return Math.max(until, Number(localStorage.getItem(key)) || 0); }
    catch { return until; }
  };
  const eligible = target => {
    if (!(target instanceof Element)) return false;
    if (target.closest('[data-wa-action],.wa-card-actions,[data-save-wallpaper],.save-wallpaper-btn,.wallpaper-save-chip')) return false;
    const control = target.closest('a,button,[role="button"]');
    if (!control || control.matches(':disabled,[aria-disabled="true"]')) return false;
    if (control.matches('#downloadButton,#panelDownload')) return true;
    const tools = location.pathname.startsWith('/tools/');
    if (tools && control.matches('a[download][href],#toolDownload[href],.converter-file-download[href]')) return true;
    if (control instanceof HTMLAnchorElement) {
      // Leave artwork navigation to the in-page viewer when it is mounted.
      if (document.documentElement.dataset.wallpaperPageView === 'inline') return false;
      return control.origin === location.origin && /^\/wallpapers\/.+\.html$/.test(control.pathname);
    }
    return Boolean(control.closest('.wallpaper-card[data-id]'));
  };
  window.addEventListener('click', event => {
    if (!event.isTrusted || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !eligible(event.target)) return;
    const now = Date.now();
    if (now < readUntil()) return;
    // Keep the original tab available for the requested action during cooldown.
    until = now + cooldown;
    try { localStorage.setItem(key, String(until)); } catch {}
    let popup;
    try {
      popup = window.open('about:blank', '_blank');
      if (!popup) return; // Popup blockers must never block the real action.
      popup.opener = null;
      popup.location.replace(adURL);
    } catch {
      try { popup?.close(); } catch {}
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
})();
