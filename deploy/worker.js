const R2_BASE = 'https://pub-456f19304a5c430d8c184ecc68198a3c.r2.dev';
const ASSET_EXT = /\.(glb|gltf|bin|png|jpg|jpeg|mp4|hdr|webp)$/i;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/work' || url.pathname === '/work.html') {
      return Response.redirect(url.origin + '/films', 301);
    }

    if (url.pathname === '/api/inquiry') {
      return handleInquiry(request, env);
    }

    if (url.pathname.startsWith('/Selected-Work/')) {
      const r2Res = await fetch(R2_BASE + url.pathname);
      const headers = new Headers(r2Res.headers);
      headers.set('Access-Control-Allow-Origin', '*');
      return new Response(r2Res.body, { status: r2Res.status, headers });
    }

    if (url.pathname.startsWith('/keyframe/') && ASSET_EXT.test(url.pathname)) {
      const r2Res = await fetch(R2_BASE + url.pathname);
      const headers = new Headers(r2Res.headers);
      headers.set('Access-Control-Allow-Origin', '*');
      return new Response(r2Res.body, { status: r2Res.status, headers });
    }

    return env.ASSETS.fetch(request);
  }
};

// Services page briefs and quote requests, sent to Nate on Telegram.
// Needs two secrets: npx wrangler secret put TELEGRAM_BOT_TOKEN, then TELEGRAM_CHAT_ID.
async function handleInquiry(request, env) {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return new Response('Not configured', { status: 503 });

  let data;
  try { data = await request.json(); } catch { return new Response('Bad request', { status: 400 }); }

  const form = data.form || {};
  if (form.website) return new Response('ok'); // honeypot: bots fill it, people never see it
  const clip = (v, n) => String(v || '').slice(0, n);
  if (!form.name || !/@/.test(form.email || '') || !form.brief) return new Response('Missing fields', { status: 400 });

  const labels = { entry: '$500 MENU brief', custom: 'CUSTOM PROJECT quote request', monthly: 'MONTHLY SUPPORT inquiry', ongoing: 'ONGOING inquiry' };
  const text = [
    labels[data.type] || 'Inquiry',
    'Choice: ' + clip((data.picked || []).join(', '), 200),
    'Name: ' + clip(form.name, 120),
    'Email: ' + clip(form.email, 160),
    form.company ? 'Company: ' + clip(form.company, 160) : '',
    'Brief: ' + clip(form.brief, 3000),
    form.link ? 'Links: ' + clip(form.link, 500) : ''
  ].filter(Boolean).join('\n');

  const res = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/sendMessage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text })
  });
  return new Response(res.ok ? 'ok' : 'Send failed', { status: res.ok ? 200 : 502 });
}
