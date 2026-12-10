const R2_BASE = 'https://pub-456f19304a5c430d8c184ecc68198a3c.r2.dev';
const ASSET_EXT = /\.(glb|gltf|bin|png|jpg|jpeg|mp4|hdr|webp)$/i;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/work' || url.pathname === '/work.html') {
      return Response.redirect(url.origin + '/films', 301);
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
