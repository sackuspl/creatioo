/* Video links in the portfolio: YouTube (also Shorts), TikTok and direct video files, e.g. from Cloudinary */
(() => {
  const youtubeId = u => {
    try {
      const url = new URL(u);
      const host = url.hostname.replace(/^(www|m|music)\./, '');
      if (host === 'youtu.be') return url.pathname.split('/')[1] || null;
      if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        if (url.searchParams.get('v')) return url.searchParams.get('v');
        const m = url.pathname.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);
        if (m) return m[2];
      }
    } catch (e) {}
    return null;
  };

  // Full TikTok links carry the post id: tiktok.com/@user/video/<id>, also /player/v1/<id> and /embed/v2/<id>
  const tiktokId = u => {
    try {
      const url = new URL(u);
      if (!/(^|\.)tiktok\.com$/.test(url.hostname)) return null;
      const m = url.pathname.match(/\/(?:video|photo|player\/v1|embed(?:\/v2)?)\/(\d{8,25})/);
      return m ? m[1] : null;
    } catch (e) { return null; }
  };
  // Short share links (vm.tiktok.com/..., tiktok.com/t/...) hide the id, so they can't be embedded as they are
  const isTiktokShort = u => /^https?:\/\/(vm|vt)\.tiktok\.com\//i.test(u) || /^https?:\/\/(www\.)?tiktok\.com\/t\//i.test(u);

  const parse = value => {
    const u = String(value ?? '').trim();
    if (!u) return null;
    const id = youtubeId(u);
    if (id && /^[\w-]{6,20}$/.test(id)) {
      return {
        kind: 'youtube', id,
        short: /youtube\.com\/shorts\//i.test(u),
        embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`,
        poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
      };
    }
    const tt = tiktokId(u);
    if (tt) {
      return {
        kind: 'tiktok', id: tt, short: true,
        embed: `https://www.tiktok.com/player/v1/${tt}?autoplay=1&rel=0`,
        poster: ''
      };
    }
    const cloud = /^https:\/\/res\.cloudinary\.com\/.+\/video\/upload\//.test(u);
    if (cloud || /^https:\/\/\S+\.(mp4|webm|mov|m4v)(\?\S*)?$/i.test(u)) {
      const plain = cloud && !/\/video\/upload\/[^/]*(q_auto|so_\d|w_\d)/.test(u);
      const poster = cloud
        ? (plain ? u.replace('/video/upload/', '/video/upload/so_1/') : u).replace(/\?.*$/, '').replace(/(\.[a-z0-9]{2,4})?$/i, '.jpg')
        : '';
      return { kind: 'file', src: plain ? u.replace('/video/upload/', '/video/upload/q_auto/') : u, short: false, poster };
    }
    return null;
  };

  window.creatiooVideo = { parse, isTiktokShort };
})();
