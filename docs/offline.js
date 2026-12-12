export function setupOffline(report) {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    report('unsupported');
    return;
  }
  const sw = navigator.serviceWorker;
  let timer;
  function check() {
    const worker = sw.controller;
    if (!worker) return;
    clearTimeout(timer);
    const channel = new MessageChannel();
    timer = setTimeout(() => report('failed'), 12000);
    channel.port1.onmessage = event => {
      clearTimeout(timer);
      channel.port1.close();
      report(event.data ? 'ready' : 'failed');
    };
    worker.postMessage('verify', [channel.port2]);
  }
  async function register() {
    if (!sw.controller) {
      report('loading');
      timer = setTimeout(() => report('failed'), 30000);
    } else check();
    try {
      const registration = await sw.register('./sw.js', {updateViaCache:'none'});
      registration.installing?.addEventListener('statechange', event => {
        if (event.target.state === 'redundant' && !sw.controller) report('failed');
      });
      await sw.ready;
      check();
    } catch {
      if (!sw.controller) report('failed');
    }
  }
  sw.addEventListener('controllerchange',check);
  window.addEventListener('online',register);
  window.addEventListener('pageshow',check);
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
    navigator.storage?.persist?.().catch(() => {});
  }
  register();
}
