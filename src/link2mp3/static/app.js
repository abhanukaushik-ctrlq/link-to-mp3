/**
 * Link -> MP3 frontend
 * Talks to the local backend (server.py).
 * - /api/info  : fetch title/thumbnail for a URL
 * - /api/download : convert & download mp3
 */

(function () {
  const urlInput = document.getElementById('urlInput');
  const nameInput = document.getElementById('nameInput');
  const fetchBtn = document.getElementById('fetchBtn');
  const convertBtn = document.getElementById('convertBtn');
  const statusText = document.getElementById('statusText');
  const metaTitle = document.getElementById('metaTitle');
  const metaSub = document.getElementById('metaSub');
  const metaThumb = document.getElementById('metaThumb');
  const thumbImg = document.getElementById('thumbImg');
  const progressWrap = document.getElementById('progressWrap');
  const progressFill = document.getElementById('progressFill');
  const badgeDot = document.getElementById('badgeDot');
  const badgeText = document.getElementById('badgeText');

  // When opened as a static file, default to localhost server.
  const API_BASE = (function () {
    const origin = window.location.origin;
    if (origin && origin !== 'null' && !origin.startsWith('file:')) return origin;
    return 'http://127.0.0.1:5000';
  })();

  let currentInfo = null;

  function setStatus(msg, type) {
    statusText.textContent = msg;
    statusText.className = 'status' + (type ? ' ' + type : '');
  }

  function setBusy(busy) {
    fetchBtn.disabled = busy;
    convertBtn.disabled = busy;
    urlInput.disabled = busy;
    nameInput.disabled = busy;
    progressWrap.classList.toggle('show', busy);
    progressWrap.classList.toggle('indeterminate', busy);
    progressWrap.setAttribute('aria-hidden', busy ? 'false' : 'true');
    if (!busy) progressFill.style.width = '30%';
  }

  function sanitizeName(name) {
    return (name || '')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/g, '')
      .slice(0, 180);
  }

  function isSupportedLink(url) {
    try {
      const u = new URL(url);
      const h = u.hostname.toLowerCase().replace(/^www\./, '');
      return (
        h === 'youtube.com' ||
        h === 'm.youtube.com' ||
        h === 'music.youtube.com' ||
        h === 'youtu.be' ||
        h === 'open.spotify.com'
      );
    } catch (e) {
      return false;
    }
  }

  function detectSource(url) {
    try {
      const h = new URL(url).hostname.toLowerCase();
      if (h.includes('spotify.com')) return 'Spotify';
      if (h.includes('music.youtube.com')) return 'YouTube Music';
      if (h.includes('youtu')) return 'YouTube';
      return 'Link';
    } catch (e) {
      return 'Link';
    }
  }

  function showThumb(url) {
    if (url) {
      thumbImg.src = url;
      thumbImg.onload = function () { metaThumb.classList.add('has-image'); };
      thumbImg.onerror = function () { metaThumb.classList.remove('has-image'); };
    } else {
      thumbImg.removeAttribute('src');
      metaThumb.classList.remove('has-image');
    }
  }

  function setMeta(info) {
    currentInfo = info;
    if (!info) {
      metaTitle.textContent = 'Nothing fetched yet';
      metaSub.textContent = 'Paste a link and hit “Fetch title”.';
      showThumb(null);
      return;
    }
    metaTitle.textContent = info.title || 'Unknown title';
    const bits = [];
    if (info.artist) bits.push(info.artist);
    if (info.source) bits.push(info.source);
    if (info.duration_text) bits.push(info.duration_text);
    metaSub.textContent = bits.join(' · ') || 'Ready to convert.';
    showThumb(info.thumbnail || null);
  }

  async function checkServer() {
    try {
      const res = await fetch(API_BASE + '/api/health', { method: 'GET' });
      if (!res.ok) throw new Error('bad status');
      const data = await res.json();
      badgeDot.className = 'badge-dot ok';
      badgeText.textContent = 'server connected';
      return data;
    } catch (e) {
      badgeDot.className = 'badge-dot err';
      badgeText.textContent = 'server offline (run server.py)';
      return null;
    }
  }

  async function fetchInfo() {
    const url = urlInput.value.trim();
    if (!url) {
      setStatus('Paste a YouTube or Spotify link first.', 'error');
      urlInput.focus();
      return;
    }
    if (!isSupportedLink(url)) {
      setStatus('That does not look like a supported YouTube/Spotify link.', 'error');
      return;
    }

    setBusy(true);
    setStatus('Fetching track info…');
    try {
      const res = await fetch(API_BASE + '/api/info?url=' + encodeURIComponent(url));
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not fetch info.');
      }
      const info = {
        title: data.title || '',
        artist: data.artist || '',
        thumbnail: data.thumbnail || '',
        duration_text: data.duration_text || '',
        source: data.source || detectSource(url),
        id: data.id || null,
        webpage_url: data.webpage_url || url
      };
      setMeta(info);

      // Prefill name if empty or if it still matches previous auto-name.
      const currentName = nameInput.value.trim();
      const prevAuto = nameInput.dataset.autoname || '';
      if (!currentName || currentName === prevAuto) {
        const suggested = sanitizeName(info.title || 'track');
        nameInput.value = suggested;
        nameInput.dataset.autoname = suggested;
      }

      setStatus('Track info loaded. You can rename it before downloading.', 'ok');
    } catch (e) {
      setMeta(null);
      setStatus(e.message || 'Failed to fetch track info.', 'error');
    } finally {
      setBusy(false);
    }
  }

  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    const href = URL.createObjectURL(blob);
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  function filenameFromDisposition(disposition, fallback) {
    if (!disposition) return fallback;
    // RFC 5987 filename*=UTF-8''...
    const star = disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
    if (star && star[1]) {
      try { return decodeURIComponent(star[1]); } catch (e) { return star[1]; }
    }
    const plain = disposition.match(/filename\s*=\s*"?([^";]+)"?/i);
    if (plain && plain[1]) return plain[1];
    return fallback;
  }

  async function convertAndDownload() {
    const url = urlInput.value.trim();
    if (!url) {
      setStatus('Paste a YouTube or Spotify link first.', 'error');
      urlInput.focus();
      return;
    }
    if (!isSupportedLink(url)) {
      setStatus('That does not look like a supported YouTube/Spotify link.', 'error');
      return;
    }

    const rawName = nameInput.value.trim();
    const safeName = sanitizeName(rawName) || sanitizeName((currentInfo && currentInfo.title) || 'track') || 'track';
    nameInput.value = safeName;

    setBusy(true);
    setStatus('Converting to MP3 (this can take a moment)…');

    try {
      const res = await fetch(API_BASE + '/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url,
          filename: safeName
        })
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || ('Conversion failed (HTTP ' + res.status + ').'));
      }

      const blob = await res.blob();
      if (!blob || blob.size === 0) {
        throw new Error('Server returned an empty file.');
      }

      const disposition = res.headers.get('Content-Disposition');
      const finalName = filenameFromDisposition(disposition, safeName + '.mp3');
      downloadBlob(blob, finalName);
      setStatus('Downloaded: ' + finalName, 'ok');
    } catch (e) {
      setStatus(e.message || 'Download failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  // Wire up events
  fetchBtn.addEventListener('click', fetchInfo);
  convertBtn.addEventListener('click', convertAndDownload);

  urlInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      fetchInfo();
    }
  });

  nameInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      convertAndDownload();
    }
  });

  // Auto-clean filename on blur
  nameInput.addEventListener('blur', function () {
    const cleaned = sanitizeName(nameInput.value);
    if (cleaned) nameInput.value = cleaned;
  });

  // When URL changes, reset meta if it was for a different URL.
  urlInput.addEventListener('input', function () {
    if (currentInfo && urlInput.value.trim() !== (currentInfo.webpage_url || '').trim()) {
      // soft reset: keep name but clear stale meta
      // (don't be aggressive; user might be editing)
    }
  });

  // Initial server check
  checkServer();
})();
