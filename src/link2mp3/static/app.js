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
    const bar = document.getElementById('statusbarText');
    const dot = document.getElementById('statusDot');
    if (bar) bar.textContent = msg;
    if (dot) {
      dot.style.background = type === 'error' ? '#d06a55' : (type === 'ok' ? '#3a9a6d' : '#3a9a6d');
      dot.style.boxShadow = type === 'error' ? '0 0 0 4px rgba(208,106,85,.12)' : '0 0 0 4px rgba(58,154,109,.12)';
    }
  }

  const saveDirInput = document.getElementById('saveDirInput');
  const progressLabel = document.getElementById('progressLabel');
  const progressPct = document.getElementById('progressPct');
  const progressSpeed = document.getElementById('progressSpeed');
  const progressEta = document.getElementById('progressEta');
  const progressSize = document.getElementById('progressSize');

  function setBusy(busy) {
    fetchBtn.disabled = busy;
    convertBtn.disabled = busy;
    urlInput.disabled = busy;
    nameInput.disabled = busy;
    saveDirInput.disabled = busy;
    progressWrap.classList.toggle('show', busy);
    progressWrap.setAttribute('aria-hidden', busy ? 'false' : 'true');
    if (!busy) {
      progressFill.style.width = '0%';
      progressWrap.classList.remove('indeterminate');
    }
  }

  function setProgress(data) {
    const pct = Math.max(0, Math.min(100, Number(data.percent || 0)));
    progressFill.style.width = pct.toFixed(1) + '%';
    progressPct.textContent = pct.toFixed(0) + '%';
    progressLabel.textContent = data.status_text || data.phase || 'Working...';
    progressSpeed.textContent = 'Speed: ' + (data.speed || '—');
    progressEta.textContent = 'ETA: ' + (data.eta || '—');
    const sizeBits = [];
    if (data.total_text) sizeBits.push(data.total_text);
    if (data.size_text) sizeBits.push(data.size_text);
    progressSize.textContent = 'Size: ' + (sizeBits[0] || '—');
    if (data.status === 'done') {
      progressFill.style.width = '100%';
      progressPct.textContent = '100%';
    }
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
    const saveDir = (saveDirInput.value || '').trim();

    setBusy(true);
    setProgress({ percent: 0, status_text: 'Starting...', speed: '—', eta: '—' });
    setStatus('Starting conversion...');

    try {
      const startRes = await fetch(API_BASE + '/api/jobs/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url, filename: safeName, save_dir: saveDir })
      });
      const startData = await startRes.json().catch(() => ({}));
      if (!startRes.ok) throw new Error(startData.error || 'Could not start download.');
      const jobId = startData.job_id;
      if (!jobId) throw new Error('No job id returned.');

      const final = await waitForJob(jobId);

      if (final.status === 'error') {
        throw new Error(final.error || 'Download failed.');
      }

      // If saved to folder, report it. Also still offer browser download.
      if (final.saved_path) {
        setStatus('Saved to: ' + final.saved_path, 'ok');
        // Also trigger browser download if user wants? No, it's already saved.
      } else {
        // trigger browser download
        setStatus('Downloading file to your browser...', 'ok');
        const fileRes = await fetch(API_BASE + '/api/jobs/' + encodeURIComponent(jobId) + '/file');
        if (!fileRes.ok) {
          const d = await fileRes.json().catch(() => ({}));
          throw new Error(d.error || 'Could not download the file.');
        }
        const blob = await fileRes.blob();
        if (!blob || blob.size === 0) throw new Error('Server returned an empty file.');
        const disposition = fileRes.headers.get('Content-Disposition');
        const finalName = filenameFromDisposition(disposition, (final.filename || (safeName + '.mp3')));
        downloadBlob(blob, finalName);
        setStatus('Downloaded: ' + finalName, 'ok');
      }
    } catch (e) {
      setStatus(e.message || 'Download failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  function waitForJob(jobId) {
    return new Promise((resolve, reject) => {
      let done = false;
      const finish = (fn, val) => { if (done) return; done = true; try { es && es.close(); } catch(e){} fn(val); };

      let es;
      try {
        es = new EventSource(API_BASE + '/api/jobs/' + encodeURIComponent(jobId) + '/events');
      } catch (e) {
        // fallback to polling
        poll();
        return;
      }

      es.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          setProgress(data);
          if (data.status_text) setStatus(data.status_text);
          if (data.status === 'done') finish(resolve, data);
          if (data.status === 'error') finish(resolve, data);
        } catch (e) {}
      };

      es.onerror = () => {
        // EventSource will retry; but if job is done we might miss it. fallback poll once.
        setTimeout(async () => {
          try {
            const r = await fetch(API_BASE + '/api/jobs/' + encodeURIComponent(jobId));
            const d = await r.json();
            if (d.status === 'done' || d.status === 'error') finish(resolve, d);
          } catch (e) {}
        }, 1000);
      };

      async function poll() {
        while (!done) {
          try {
            const r = await fetch(API_BASE + '/api/jobs/' + encodeURIComponent(jobId));
            const d = await r.json();
            setProgress(d);
            if (d.status === 'done' || d.status === 'error') { finish(resolve, d); return; }
          } catch (e) {}
          await new Promise(r => setTimeout(r, 1000));
        }
      }
    });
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

  // Playlist migration / Mission Control
  const playlistInput = document.getElementById('playlistInput');
  const loadPlaylistBtn = document.getElementById('loadPlaylistBtn');
  const scanBtn = document.getElementById('scanBtn');
  const downloadSelectedBtn = document.getElementById('downloadSelectedBtn');
  const retryFailedBtn = document.getElementById('retryFailedBtn');
  const plStatus = document.getElementById('plStatus');
  const plMeta = document.getElementById('plMeta');
  const plList = document.getElementById('plList');
  const plSearch = document.getElementById('plSearch');
  const selectAllBtn = document.getElementById('selectAllBtn');
  const deselectAllBtn = document.getElementById('deselectAllBtn');
  const songGrid = document.getElementById('songGrid');
  const gridTooltip = document.getElementById('gridTooltip');
  const filterBtns = Array.from(document.querySelectorAll('.filter-btn[data-filter]'));
  const cntDone = document.getElementById('cntDone');
  const cntRun = document.getElementById('cntRun');
  const cntFail = document.getElementById('cntFail');
  const cntLeft = document.getElementById('cntLeft');
  const stAvg = document.getElementById('stAvg');
  const stFree = document.getElementById('stFree');
  const stFit = document.getElementById('stFit');
  const stNeed = document.getElementById('stNeed');
  const storageSub = document.getElementById('storageSub');
  const storagePill = document.getElementById('storagePill');
  const storageBarFill = document.getElementById('storageBarFill');
  const storageNote = document.getElementById('storageNote');

  let playlistItems = []; // {id,title,url,duration_text,thumbnail,uploader,selected,status,error}
  let existingIds = {};
  let scanStats = null;
  let activeFilter = 'all';

  function setPlStatus(msg, type){ plStatus.textContent = msg; plStatus.className = 'status' + (type?' '+type:''); }
  function escapeHtml(s){ return String(s||'').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

  function itemState(it){
    if (it.status === 'running') return 'running';
    if (it.status === 'failed') return 'failed';
    if (it.status === 'done' || it.status === 'skipped' || (it.id && existingIds[it.id])) return 'done';
    return 'pending';
  }

  function updateCounts(){
    let done=0, running=0, failed=0, pending=0;
    playlistItems.forEach(it => { const st=itemState(it); if(st==='done') done++; else if(st==='running') running++; else if(st==='failed') failed++; else pending++; });
    if (cntDone) cntDone.textContent = String(done);
    if (cntRun) cntRun.textContent = String(running);
    if (cntFail) cntFail.textContent = String(failed);
    if (cntLeft) cntLeft.textContent = String(pending);
    return {done,running,failed,pending};
  }

  function updateStorageUI(){
    const selectedCount = playlistItems.filter(it => it.selected).length;
    const avgBytes = scanStats && scanStats.avg_mp3_bytes ? Number(scanStats.avg_mp3_bytes) : 0;
    const freeBytes = scanStats && typeof scanStats.free_bytes === 'number' ? Number(scanStats.free_bytes) : null;
    const fallbackAvg = 7 * 1024 * 1024;
    const basisAvg = avgBytes > 0 ? avgBytes : fallbackAvg;
    const needBytes = selectedCount * basisAvg;
    const estFit = freeBytes !== null ? Math.floor((freeBytes * 0.95) / basisAvg) : null;

    stAvg.textContent = avgBytes > 0 ? (scanStats.avg_mp3_text || (Math.round(avgBytes/1024/1024*10)/10 + ' MB')) : '~7 MB';
    stFree.textContent = freeBytes !== null ? (scanStats.free_text || '—') : '—';
    stFit.textContent = estFit !== null ? estFit.toLocaleString() + ' songs' : '—';
    stNeed.textContent = selectedCount > 0 ? (formatBytes(needBytes) + ' ('+selectedCount+' songs)') : '—';

    if (storageSub) {
      if (!scanStats) storageSub.textContent = 'Scan a destination folder to estimate how many more MP3s can fit.';
      else storageSub.textContent = (scanStats.estimate_basis || 'Estimate based on destination scan') + '. Includes 5% safety buffer.';
    }

    let pct = 0;
    if (freeBytes !== null && freeBytes > 0) pct = Math.min(100, (needBytes / freeBytes) * 100);
    storageBarFill.style.width = pct.toFixed(1) + '%';

    storagePill.className = 'storage-pill';
    if (!scanStats) { storagePill.textContent = 'Not scanned'; storageNote.textContent = 'Tip: set “Save to folder” to your USB path, then click “Scan destination / estimate space”.'; storageBarFill.style.background = 'linear-gradient(90deg,#2f8a63,#6bc39a)'; return; }
    if (freeBytes === null) { storagePill.textContent = 'Scanned'; storagePill.classList.add('ok'); storageNote.textContent = `Found ${scanStats.count || 0} known downloaded IDs in destination. Free-space estimate unavailable on this system.`; return; }

    if (needBytes <= freeBytes * 0.95) {
      storagePill.textContent = 'Plenty of space'; storagePill.classList.add('ok');
      storageBarFill.style.background = 'linear-gradient(90deg,#2f8a63,#6bc39a)';
      storageNote.textContent = `✅ Plenty of space: selected songs need about ${formatBytes(needBytes)}, and you have ${scanStats.free_text || formatBytes(freeBytes)} free (≈ ${estFit?.toLocaleString() || '?'} more songs can fit).`;
    } else if (needBytes <= freeBytes) {
      storagePill.textContent = 'Tight'; storagePill.classList.add('warn');
      storageBarFill.style.background = 'linear-gradient(90deg,#e0b24a,#f0d07a)';
      storageNote.textContent = `⚠️ Tight fit: selected songs need about ${formatBytes(needBytes)} and free space is ${scanStats.free_text || formatBytes(freeBytes)}. Consider freeing space.`;
    } else {
      storagePill.textContent = 'Not enough space'; storagePill.classList.add('bad');
      storageBarFill.style.background = 'linear-gradient(90deg,#d96a5c,#f09a90)';
      storageNote.textContent = `❌ Not enough space: selected songs need about ${formatBytes(needBytes)} but only ${scanStats.free_text || formatBytes(freeBytes)} is free.`;
    }
  }

  function formatBytes(n){
    n = Number(n||0);
    const u=['B','KB','MB','GB','TB']; let i=0; while(n>=1024 && i<u.length-1){n/=1024;i++;}
    return (i===0?String(Math.round(n)):n.toFixed(n>=100?0:n>=10?1:2))+' '+u[i];
  }

  function renderGrid(){
    songGrid.innerHTML = '';
    playlistItems.forEach((it, idx) => {
      const st = itemState(it);
      const cell = document.createElement('div');
      cell.className = 'sg-cell ' + st;
      cell.dataset.idx = String(idx);
      cell.title = it.title || '';
      cell.addEventListener('mouseenter', () => {
        gridTooltip.innerHTML = `<strong>${escapeHtml(it.title || 'Song')}</strong> — ${escapeHtml(st.toUpperCase())}${it.id ? ` · ID: ${escapeHtml(it.id)}` : ''}${it.error ? ` · ${escapeHtml(it.error)}` : ''}`;
      });
      cell.addEventListener('mouseleave', () => {
        gridTooltip.innerHTML = '<strong>Tip:</strong> hover a square for details. Click a red square to retry.';
      });
      cell.addEventListener('click', async () => {
        if (itemState(it) === 'failed') {
          await downloadOne(it, idx, true);
          renderPlaylist();
        }
      });
      songGrid.appendChild(cell);
    });
    updateCounts();
  }

  function matchesFilter(it){
    if (activeFilter === 'all') return true;
    return itemState(it) === activeFilter;
  }

  function renderPlaylist(){
    plList.innerHTML = '';
    const q = (plSearch?.value || '').trim().toLowerCase();
    playlistItems.forEach((it, idx) => {
      const st = itemState(it);
      const exists = !!(it.id && existingIds[it.id]);
      const row = document.createElement('label');
      row.className = 'pl-item' + ((q && !(it.title||'').toLowerCase().includes(q)) ? ' hidden' : '') + (!matchesFilter(it) ? ' hidden' : '');
      row.dataset.idx = String(idx);
      const badge = st === 'done'
        ? '<span class="pl-badge exists">Already/downloaded (ID match)</span>'
        : st === 'failed' ? '<span class="pl-badge" style="background:#fdeceb;color:#b24a43;border-color:#f0d2cf">Failed — retry</span>'
        : st === 'running' ? '<span class="pl-badge" style="background:#fbf4df;color:#8a6511;border-color:#efe2b8">Running</span>'
        : '<span class="pl-badge" style="background:#faeef3;color:#9a4f72;border-color:#efd6e2">Pending</span>';
      row.innerHTML = `
        <input type="checkbox" data-idx="${idx}" ${it.selected ? 'checked' : ''} />
        <img class="pl-thumb" src="${escapeHtml(it.thumbnail || '')}" alt="" loading="lazy" />
        <div style="min-width:0;flex:1">
          <div class="pl-title">${escapeHtml(it.title || '')} ${badge}</div>
          <div class="pl-sub">${escapeHtml(it.uploader || '')}${it.duration_text ? ' · ' + escapeHtml(it.duration_text) : ''}${it.id ? ' · ' + escapeHtml(it.id) : ''}${it.error ? ' · ' + escapeHtml(it.error) : ''}</div>
        </div>
        ${st==='failed' ? `<div class="pl-actions"><button type="button" class="pl-retry" data-retry-idx="${idx}">Retry</button></div>` : ''}`;
      const cb = row.querySelector('input[type="checkbox"]');
      cb.addEventListener('change', () => { it.selected = cb.checked; updateMetaAndStorage(); });
      const retryBtn = row.querySelector('[data-retry-idx]');
      if (retryBtn) retryBtn.addEventListener('click', async (e) => { e.preventDefault(); e.stopPropagation(); await downloadOne(it, idx, true); renderPlaylist(); });
      plList.appendChild(row);
    });
    renderGrid();
    updateMetaAndStorage();
  }

  function updateMetaAndStorage(){
    const total = playlistItems.length;
    const selected = playlistItems.filter(it=>it.selected).length;
    let dupCount = 0; playlistItems.forEach(it=>{ if(it.id && existingIds[it.id]) dupCount++; });
    const c = updateCounts();
    if (plMeta) plMeta.textContent = `${total} songs · ${selected} selected · ${dupCount} already in destination · ${c.failed} failed`;
    updateStorageUI();
  }

  function applyFilters(){
    const q = (plSearch?.value || '').trim().toLowerCase();
    Array.from(plList.querySelectorAll('.pl-item')).forEach(row => {
      const idx = Number(row.dataset.idx);
      const it = playlistItems[idx];
      if (!it) return;
      const show = (!q || (it.title||'').toLowerCase().includes(q)) && matchesFilter(it);
      row.classList.toggle('hidden', !show);
    });
    const visible = Array.from(plList.querySelectorAll('.pl-item:not(.hidden)')).length;
    const note = document.getElementById('mcFilterNote');
    if (note) note.textContent = activeFilter === 'all' ? '' : `Showing ${visible} ${activeFilter} item(s)`;
  }

  filterBtns.forEach(btn => btn.addEventListener('click', () => {
    activeFilter = btn.dataset.filter || 'all';
    filterBtns.forEach(b => b.classList.toggle('active', b === btn));
    applyFilters();
  }));
  if (plSearch) plSearch.addEventListener('input', applyFilters);
  if (selectAllBtn) selectAllBtn.addEventListener('click', () => { playlistItems.forEach(it=>it.selected=true); renderPlaylist(); applyFilters(); });
  if (deselectAllBtn) deselectAllBtn.addEventListener('click', () => { playlistItems.forEach(it=>it.selected=false); renderPlaylist(); applyFilters(); });

  async function loadPlaylist(){
    const url = (playlistInput.value || '').trim();
    if (!url) { setPlStatus('Paste a playlist link first.', 'error'); return; }
    loadPlaylistBtn.disabled = true; scanBtn.disabled = true; downloadSelectedBtn.disabled = true; retryFailedBtn.disabled = true;
    setPlStatus('Loading playlist...');
    try {
      const res = await fetch(API_BASE + '/api/playlist?url=' + encodeURIComponent(url));
      const data = await res.json().catch(()=> ({}));
      if (!res.ok) throw new Error(data.error || 'Could not load playlist.');
      playlistItems = (data.entries || []).map(e => ({...e, selected: true, status: 'pending', error: ''}));
      existingIds = {};
      scanStats = null;
      const saveDir = (saveDirInput.value || '').trim();
      if (saveDir) {
        try {
          const sr = await fetch(API_BASE + '/api/scan', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({save_dir: saveDir})});
          const sd = await sr.json().catch(()=>({}));
          if (sr.ok) { existingIds = sd.ids || {}; scanStats = sd; }
        } catch(e) {}
      }
      renderPlaylist();
      applyFilters();
      setPlStatus(`Loaded "${data.title || 'Playlist'}" (${playlistItems.length} songs). All selected by default.`, 'ok');
    } catch(e) {
      setPlStatus(e.message || 'Failed to load playlist.', 'error');
    } finally {
      loadPlaylistBtn.disabled = false; scanBtn.disabled = false; downloadSelectedBtn.disabled = false; retryFailedBtn.disabled = false;
    }
  }

  async function scanDestination(){
    const saveDir = (saveDirInput.value || '').trim();
    if (!saveDir) { setPlStatus('Set a Save to folder path first.', 'error'); return; }
    scanBtn.disabled = true;
    setPlStatus('Scanning destination for existing songs and storage...');
    try {
      const sr = await fetch(API_BASE + '/api/scan', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({save_dir: saveDir})});
      const sd = await sr.json().catch(()=>({}));
      if (!sr.ok) throw new Error(sd.error || 'Scan failed.');
      existingIds = sd.ids || {};
      scanStats = sd;
      renderPlaylist(); applyFilters();
      setPlStatus(`Scan complete. ${Object.keys(existingIds).length} known IDs found. ${sd.free_text ? ('Free space: '+sd.free_text+'.') : ''}`, 'ok');
    } catch(e) {
      setPlStatus(e.message || 'Scan failed.', 'error');
    } finally { scanBtn.disabled = false; }
  }

  async function downloadOne(it, idx, force){
    const saveDir = (saveDirInput.value || '').trim();
    if (!saveDir) { setPlStatus('Set a Save to folder path first (USB/folder).', 'error'); return {ok:false}; }
    if (!force && it.id && existingIds[it.id]) { it.status = 'skipped'; return {ok:true, skipped:true}; }
    it.status = 'running'; it.error = ''; renderGrid(); updateMetaAndStorage();
    setPlStatus(`Downloading: ${it.title}`);
    setProgress({percent: 0, status_text:`${it.title}`, speed:'—', eta:'—'});
    try {
      const startRes = await fetch(API_BASE + '/api/jobs/start', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ url: it.url || ('https://www.youtube.com/watch?v='+it.id), filename: sanitizeName(it.title)||'track', save_dir: saveDir, video_id: it.id || '' })
      });
      const startData = await startRes.json().catch(()=>({}));
      if (!startRes.ok) throw new Error(startData.error || 'Start failed');
      const final = await waitForJob(startData.job_id);
      if (final.status === 'done') {
        it.status = 'done'; it.error=''; if (it.id) existingIds[it.id] = {filename: final.filename};
        setPlStatus(`Saved: ${final.filename}`, 'ok');
        renderGrid(); updateMetaAndStorage();
        return {ok:true};
      } else {
        it.status = 'failed'; it.error = final.error || 'error';
        setPlStatus(`Failed: ${it.title} (${it.error})`, 'error');
        renderGrid(); updateMetaAndStorage();
        return {ok:false};
      }
    } catch(e) {
      it.status = 'failed'; it.error = e.message || 'error';
      setPlStatus(`Failed: ${it.title}`, 'error');
      renderGrid(); updateMetaAndStorage();
      return {ok:false};
    }
  }

  async function downloadSelected(){
    const saveDir = (saveDirInput.value || '').trim();
    if (!saveDir) { setPlStatus('Set a Save to folder path first (USB/folder).', 'error'); return; }
    const selected = playlistItems.map((it, idx)=>({it, idx})).filter(x=>x.it.selected);
    if (!selected.length) { setPlStatus('No songs selected.', 'error'); return; }
    downloadSelectedBtn.disabled = true; loadPlaylistBtn.disabled = true; scanBtn.disabled = true; retryFailedBtn.disabled = true;
    setBusy(true);
    let okCount=0, failCount=0, skipCount=0;
    try {
      for (let n=0;n<selected.length;n++){
        const {it, idx} = selected[n];
        const state = itemState(it);
        if (state === 'done') { skipCount++; continue; }
        setPlStatus(`Downloading ${n+1}/${selected.length}: ${it.title}`);
        const r = await downloadOne(it, idx, false);
        if (r.skipped) skipCount++; else if (r.ok) okCount++; else failCount++;
        renderPlaylist(); applyFilters();
      }
      setProgress({percent:100, status_text:'Playlist done', speed:'—', eta:'—'});
      setPlStatus(`Playlist done. Downloaded: ${okCount}, Failed: ${failCount}, Skipped/already done: ${skipCount}.`, failCount? 'error':'ok');
      renderPlaylist(); applyFilters();
    } finally {
      setBusy(false);
      downloadSelectedBtn.disabled = false; loadPlaylistBtn.disabled = false; scanBtn.disabled = false; retryFailedBtn.disabled = false;
    }
  }

  async function retryFailed(){
    const failed = playlistItems.filter(it => itemState(it) === 'failed');
    if (!failed.length) { setPlStatus('No failed songs to retry.', 'ok'); return; }
    // mark as pending and run selected-style loop over them
    failed.forEach(it => { it.status = 'pending'; it.error=''; it.selected = true; });
    renderPlaylist(); applyFilters();
    await downloadSelected();
  }

  if (loadPlaylistBtn) loadPlaylistBtn.addEventListener('click', loadPlaylist);
  if (scanBtn) scanBtn.addEventListener('click', scanDestination);
  if (downloadSelectedBtn) downloadSelectedBtn.addEventListener('click', downloadSelected);
  if (retryFailedBtn) retryFailedBtn.addEventListener('click', retryFailed);

  // Donation QR modal  // Donation QR modal
  const qrButton = document.getElementById('qrButton');
  const qrModal = document.getElementById('qrModal');
  const qrModalBackdrop = document.getElementById('qrModalBackdrop');
  const qrClose = document.getElementById('qrClose');
  function openQr(){ if(qrModal){ qrModal.classList.add('show'); qrModal.setAttribute('aria-hidden','false'); } }
  function closeQr(){ if(qrModal){ qrModal.classList.remove('show'); qrModal.setAttribute('aria-hidden','true'); } }
  if (qrButton) qrButton.addEventListener('click', openQr);
  if (qrModalBackdrop) qrModalBackdrop.addEventListener('click', closeQr);
  if (qrClose) qrClose.addEventListener('click', closeQr);
  document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape') closeQr(); });

  // Initial server check
  checkServer();
})();
