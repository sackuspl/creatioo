/* Video links in the portfolio: YouTube (also Shorts) and direct video files, e.g. from Cloudinary */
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
    if (/^https:\/\/\S+$/i.test(u)) {
      const cloud = /res\.cloudinary\.com\/.+\/video\/upload\//.test(u);
      const plain = cloud && !/\/video\/upload\/[^/]*(q_auto|so_\d|w_\d)/.test(u);
      const poster = cloud
        ? (plain ? u.replace('/video/upload/', '/video/upload/so_1/') : u).replace(/\?.*$/, '').replace(/(\.[a-z0-9]{2,4})?$/i, '.jpg')
        : '';
      return { kind: 'file', src: plain ? u.replace('/video/upload/', '/video/upload/q_auto/') : u, short: false, poster };
    }
    return null;
  };

  window.creatiooVideo = { parse };
})();
