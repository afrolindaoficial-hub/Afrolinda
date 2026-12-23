(() => {
  const cfg = window.SUPABASE_URL && window.SUPABASE_ANON_KEY;
  if (!cfg) return;
  const page = /links\.html$/i.test(location.pathname) ? 'links' : 'home';
  const endpoint = window.SUPABASE_URL.replace(/\/$/,'') + '/rest/v1/analytics_events';
  const key = window.SUPABASE_ANON_KEY;
  let sessionId;
  try {
    sessionId = sessionStorage.getItem('af_analytics_session');
    if (!sessionId) {
      sessionId = (crypto.randomUUID ? crypto.randomUUID() : 's-' + Date.now() + '-' + Math.random().toString(36).slice(2));
      sessionStorage.setItem('af_analytics_session', sessionId);
    }
  } catch (_) {
    sessionId = 's-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  }
  const source = (() => {
    try { return document.referrer ? new URL(document.referrer).hostname : 'acesso-direto'; }
    catch (_) { return 'origem-desconhecida'; }
  })();
  const send = (event_type, target) => {
    const body = { event_type, page, target: target ? String(target).slice(0,120) : null, source: source.slice(0,120), session_id: sessionId };
    try {
      fetch(endpoint, {
        method: 'POST',
        headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(body),
        keepalive: true
      }).catch(() => {});
    } catch (_) {}
  };

  send('page_view', page);

  if (page === 'home') {
    const catalog = document.querySelector('#catalogo');
    if (catalog && 'IntersectionObserver' in window) {
      let counted = false;
      const observer = new IntersectionObserver(entries => {
        if (!counted && entries.some(entry => entry.isIntersecting)) {
          counted = true;
          send('catalog_view', 'catálogo');
          observer.disconnect();
        }
      }, { threshold: 0.08 });
      observer.observe(catalog);
    }
  }

  document.addEventListener('click', event => {
    const productButton = event.target.closest('button[data-i]');
    if (productButton && page === 'home') {
      const card = productButton.closest('.card');
      const productName = card?.querySelector('h3')?.textContent?.trim();
      if (productName) send('product_view', productName);
    }

    const anchor = event.target.closest('a[href]');
    if (!anchor) return;
    const label = (anchor.innerText || anchor.getAttribute('aria-label') || anchor.href).trim().replace(/\s+/g,' ').slice(0,100);
    if (/wa\.me|api\.whatsapp\.com/i.test(anchor.href)) send('whatsapp_click', label || 'WhatsApp');
    if (page === 'links') send('link_click', label || anchor.href);
  }, true);
})();