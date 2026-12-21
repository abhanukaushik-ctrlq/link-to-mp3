  (() => {
    'use strict';
    const A = window.anime;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const noAnim = !A || reduce;
    if (noAnim) document.documentElement.classList.add('no-anim');
    const $ = (s, ctx=document) => ctx.querySelector(s);
    const $$ = (s, ctx=document) => Array.from(ctx.querySelectorAll(s));
    const safe = (name, fn) => { try { fn(); } catch (e) { console.warn('[Link2MP3] ' + name + ':', e); } };
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    /* ---------- basic UI (always) ---------- */
    const nav = $('#nav'), progressEl = $('#scrollProgress'), backTop = $('#backTop');
    if (backTop) backTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));
    const yearEl = $('#year'); if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    /* ---------- back to top + nav state + scroll bar ---------- */
    function updateChrome() {
      const y = window.scrollY || window.pageYOffset || 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (progressEl) progressEl.style.width = clamp((y / max) * 100, 0, 100) + '%';
      if (nav) nav.classList.toggle('scrolled', y > 24);
      if (backTop) backTop.classList.toggle('show', y > window.innerHeight * 0.85);
    }

    /* ---------- custom cursor ---------- */
    function initCursor() {
      if (noAnim) return;
      if (!window.matchMedia('(pointer:fine)').matches) return;
      const dot = $('#cursorDot'), ring = $('#cursorRing');
      if (!dot || !ring) return;
      document.documentElement.classList.add('cursor-ready');
      let x = window.innerWidth / 2, y = window.innerHeight / 2, rx = x, ry = y, shown = false;
      window.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        x = e.clientX; y = e.clientY;
        if (!shown) { shown = true; dot.style.opacity = '1'; ring.style.opacity = '1'; rx = x; ry = y; }
        dot.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      }, { passive: true });
      const hoverSel = 'a, button, [data-cursor], .bcard, .gcard, .play-btn';
      document.addEventListener('mouseover', (e) => { if (e.target.closest && e.target.closest(hoverSel)) ring.classList.add('is-hover'); });
      document.addEventListener('mouseout', (e) => { if (e.target.closest && e.target.closest(hoverSel)) ring.classList.remove('is-hover'); });
      window.addEventListener('mousedown', () => ring.classList.add('is-down'));
      window.addEventListener('mouseup', () => ring.classList.remove('is-down'));
      document.addEventListener('mouseleave', () => { dot.style.opacity = '0'; ring.style.opacity = '0'; shown = false; });
      (function raf() {
        rx += (x - rx) * 0.16; ry += (y - ry) * 0.16;
        ring.style.transform = 'translate(' + rx + 'px,' + ry + 'px)';
        requestAnimationFrame(raf);
      })();
    }

    /* ---------- word splitter ---------- */
    function splitWords(root) {
      const words = [];
      function walk(node, parent) {
        if (node.nodeType === 3) {
          const parts = node.textContent.split(/(\s+)/);
          parts.forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { parent.appendChild(document.createTextNode(part)); return; }
            const s = document.createElement('span');
            s.className = 'w'; s.textContent = part;
            parent.appendChild(s); words.push(s);
          });
        } else if (node.nodeType === 1) {
          const clone = node.cloneNode(false);
          parent.appendChild(clone);
          Array.from(node.childNodes).forEach((ch) => walk(ch, clone));
        }
      }
      const frag = document.createDocumentFragment();
      Array.from(root.childNodes).forEach((ch) => walk(ch, frag));
      root.innerHTML = '';
      root.appendChild(frag);
      return words;
    }

    /* ---------- manifesto highlight ---------- */
    let mqEl = null, mqWords = [];
    function initManifesto() {
      mqEl = $('#manifestoText'); if (!mqEl) return;
      mqWords = splitWords(mqEl);
      updateManifesto();
    }
    function updateManifesto() {
      if (!mqEl || !mqWords.length || noAnim) return;
      const rect = mqEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const startLine = vh * 0.86;
      const endLine = vh * 0.3;
      const p = clamp((startLine - rect.top) / (rect.height + startLine - endLine), 0, 1);
      const total = mqWords.length;
      const pos = p * (total + 3);
      for (let i = 0; i < total; i++) {
        const local = clamp((pos - i) / 2.6, 0, 1);
        mqWords[i].style.opacity = (0.13 + 0.87 * local).toFixed(2);
      }
    }

    /* ---------- gallery horizontal scroll ---------- */
    const gallery = $('#gallery'), galleryTrack = $('#galleryTrack'), galleryNum = $('#galleryNum');
    const galleryMq = window.matchMedia('(min-width: 721px)');
    let galleryTravel = 0, galleryActive = -1, cardsCount = 0;
    function setupGallery() {
      if (!gallery || !galleryTrack) return;
      cardsCount = galleryTrack.children.length;
      if (galleryMq.matches) {
        galleryTravel = Math.max(0, galleryTrack.scrollWidth - window.innerWidth + 20);
        gallery.style.height = (window.innerHeight + galleryTravel) + 'px';
        galleryTrack.style.transform = 'translate3d(0,0,0)';
      } else {
        gallery.style.height = '';
        galleryTravel = 0;
        galleryTrack.style.transform = '';
      }
      updateGallery();
    }
    function updateGallery() {
      if (!gallery || !galleryTrack || !galleryMq.matches) return;
      const total = gallery.offsetHeight - window.innerHeight;
      const rect = gallery.getBoundingClientRect();
      const p = total > 0 ? clamp(-rect.top / total, 0, 1) : 0;
      galleryTrack.style.transform = 'translate3d(' + (-p * galleryTravel).toFixed(1) + 'px,0,0)';
      if (galleryNum && cardsCount) {
        const idx = Math.min(cardsCount - 1, Math.floor(p * cardsCount));
        if (idx !== galleryActive) { galleryActive = idx; galleryNum.textContent = String(idx + 1).padStart(2, '0'); }
      }
    }

    /* ---------- steps scroll spy ---------- */
    function initSteps() {
      const steps = $$('.step'); if (!steps.length) return;
      const stepNum = $('#stepNum'), stepFill = $('#stepFill');
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          steps.forEach((s) => s.classList.toggle('active', s === en.target));
          const idx = Number(en.target.dataset.step || 0);
          if (stepNum) stepNum.textContent = '0' + (idx + 1) + ' / 03';
          if (stepFill) stepFill.style.width = ((idx + 1) / steps.length * 100) + '%';
        });
      }, { rootMargin: '-42% 0px -42% 0px', threshold: 0 });
      steps.forEach((s) => io.observe(s));
    }

    /* ---------- dedication parallax ---------- */
    const dedFrame = $('#dedFrame'), dedPhoto = $('#dedPhoto');
    function updateDedication() {
      if (noAnim || !dedFrame || !dedPhoto) return;
      const rect = dedFrame.getBoundingClientRect();
      const vh = window.innerHeight;
      if (rect.bottom < 0 || rect.top > vh) return;
      const p = ((rect.top + rect.height / 2) - vh / 2) / vh;
      dedPhoto.style.transform = 'translateY(' + (-5 - p * 9).toFixed(2) + '%) scale(1.04)';
    }

    /* ---------- master scroll handler ---------- */
    let scrollQueued = false;
    function onScroll() {
      if (scrollQueued) return;
      scrollQueued = true;
      requestAnimationFrame(() => {
        scrollQueued = false;
        updateChrome();
        safe('manifesto', updateManifesto);
        safe('gallery', updateGallery);
        safe('dedication', updateDedication);
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', () => { safe('galleryResize', setupGallery); safe('scrollUpdate', () => { updateChrome(); updateManifesto(); updateGallery(); updateDedication(); }); });
    if (galleryMq && galleryMq.addEventListener) galleryMq.addEventListener('change', () => safe('galleryMq', setupGallery));

    /* ---------- deferred backgrounds (below-the-fold CSS images) ---------- */
    function initDeferredBg() {
      const els = $$('[data-bg]');
      if (!els.length) return;
      const apply = (el) => {
        const u = el.getAttribute('data-bg');
        if (u) { el.style.backgroundImage = "url('" + u + "')"; el.removeAttribute('data-bg'); }
      };
      if (!('IntersectionObserver' in window)) { els.forEach(apply); return; }
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { apply(en.target); io.unobserve(en.target); } });
      }, { rootMargin: '700px 0px' });
      els.forEach((el) => io.observe(el));
    }

    /* ---------- preloader + hero intro ---------- */
    let heroPlayed = false;
    function prepareHeroHidden() {
      if (noAnim) return;
      ['#heroEyebrow', '#heroSub', '#heroActions', '#heroMeta', '#scrollCue'].forEach((sel) => {
        const el = $(sel); if (el) el.style.opacity = '0';
      });
      $$('.float-pill').forEach((el) => { el.style.opacity = '0'; });
      $$('.h-line-inner').forEach((el) => { el.style.transform = 'translateY(108%)'; });
    }
    function playHero() {
      if (heroPlayed || noAnim) return;
      heroPlayed = true;
      const tl = A.createTimeline({ defaults: { ease: 'outExpo' } });
      tl.add('#heroVisual', { scale: [0.94, 1], duration: 1200, ease: 'outElastic(1, .8)' }, 0)
        .add('#heroEyebrow', { opacity: [0, 1], translateY: [18, 0], duration: 520 }, 100)
        .add('.h-line-inner', { translateY: ['108%', '0%'], duration: 900, delay: A.stagger(90) }, 220)
        .add('.float-pill', { opacity: [0, 1], scale: [0.8, 1], delay: A.stagger(80), duration: 600, ease: 'outBack(2)' }, 500)
        .add('#heroSub', { opacity: [0, 1], translateY: [24, 0], duration: 760 }, 760)
        .add('#heroActions', { opacity: [0, 1], translateY: [20, 0], duration: 700 }, 860)
        .add('#heroMeta', { opacity: [0, 1], translateY: [18, 0], duration: 700 }, 960)
        .add('#scrollCue', { opacity: [0, 1], duration: 500 }, 1200);
    }
    function finishPreloader() {
      const pre = $('#preloader');
      if (pre) pre.style.display = 'none';
      playHero();
    }
    function initPreloader() {
      if (noAnim) { finishPreloader(); return; }
      prepareHeroHidden();
      const pre = $('#preloader');
      if (!pre) { finishPreloader(); return; }
      const numEl = $('#preNum'), barEl = $('#preBar'), labelEl = $('#preLabel');
      const labels = ['Tuning the room…', 'Warming the vinyl…', 'Almost there…'];
      const state = { v: 0 };
      let finished = false;
      const fallback = setTimeout(() => { if (!finished) { finished = true; finishPreloader(); } }, 5000);
      A.animate(state, {
        v: 100, duration: 560, ease: 'inOutQuad',
        onUpdate: () => {
          const v = state.v;
          if (numEl) numEl.textContent = String(Math.round(v)).padStart(2, '0');
          if (barEl) barEl.style.width = v.toFixed(1) + '%';
          if (labelEl) labelEl.textContent = labels[Math.min(2, Math.floor(v / 34))];
        },
        onComplete: () => {
          if (finished) return;
          const out = A.createTimeline({ defaults: { ease: 'inOutExpo' } });
          out.add('.pre-inner', { opacity: [1, 0], translateY: [0, -26], duration: 200 })
            .add('.pl-curtain', { translateY: ['0%', '-101%'], duration: 640, delay: A.stagger(50) });
          setTimeout(() => { finished = true; clearTimeout(fallback); finishPreloader(); }, 840);
        }
      });
    }

    /* ---------- scroll reveal ---------- */
    function initReveal() {
      if (noAnim) { $$('.reveal').forEach((el) => { el.style.opacity = '1'; }); return; }
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          A.animate(en.target, { opacity: [0, 1], translateY: [36, 0], duration: 950, ease: 'outExpo' });
          io.unobserve(en.target);
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
      $$('.reveal').forEach((el) => io.observe(el));
    }

    /* ---------- hero loops ---------- */
    function initHeroLoops() {
      if (noAnim) return;
      // orbiting dots
      const stage = $('.orbit-stage');
      if (stage) {
        const orbitDot = (id, ratio, dur, off) => {
          const el = $('#' + id); if (!el) return;
          const o = { a: off };
          A.animate(o, {
            a: off + Math.PI * 2, duration: dur, ease: 'linear', loop: true,
            onUpdate: () => {
              const s = stage.clientWidth || 600;
              const r = s * ratio;
              el.style.transform = 'translate(' + (Math.cos(o.a) * r).toFixed(1) + 'px,' + (Math.sin(o.a) * r).toFixed(1) + 'px)';
            }
          });
        };
        orbitDot('rd1', 0.49, 7200, 0);
        orbitDot('rd2', 0.39, 5400, Math.PI * 0.8);
        orbitDot('rd3', 0.28, 3900, Math.PI * 1.5);
      }
      // ring rotations
      A.animate('#ring2', { rotate: 360, duration: 26000, ease: 'linear', loop: true });
      A.animate('#ring3', { rotate: -360, duration: 19000, ease: 'linear', loop: true });
      A.animate('#ring4', { rotate: 360, duration: 33000, ease: 'linear', loop: true });
      // vinyl spin
      A.animate('#vinylWrap', { rotate: 360, duration: 9000, ease: 'linear', loop: true });
      // floating pills
      $$('.float-pill').forEach((el, i) => {
        A.animate(el, {
          translateY: [() => A.utils.random(-12, -4), () => A.utils.random(4, 14)],
          rotate: [() => A.utils.random(-2.5, 0), () => A.utils.random(0, 2.5)],
          duration: () => A.utils.random(2800, 4600), delay: i * 180, loop: true, alternate: true, ease: 'inOutSine'
        });
      });
      // hero wave
      const wave = $('#heroWave');
      if (wave) {
        for (let i = 0; i < 96; i++) {
          const s = document.createElement('span');
          s.style.height = A.utils.random(6, 46).toFixed(0) + 'px';
          s.style.opacity = A.utils.random(0.4, 1).toFixed(2);
          wave.appendChild(s);
        }
        $$('span', wave).forEach((s, i) => {
          A.animate(s, {
            scaleY: [() => A.utils.random(0.3, 0.7), () => A.utils.random(0.8, 1.9)],
            opacity: [() => A.utils.random(0.25, 0.5), () => A.utils.random(0.6, 1)],
            duration: () => A.utils.random(550, 1350), delay: i * 14, ease: 'inOutSine', loop: true, alternate: true
          });
        });
      }
      // ticker marquee
      const ticker = $('#tickerTrack');
      if (ticker) A.animate(ticker, { translateX: ['0%', '-50%'], duration: 28000, ease: 'linear', loop: true });
    }

    /* ---------- sound section player ---------- */
    function initPlayer() {
      const eq = $('#playerEq');
      if (eq) {
        for (let i = 0; i < 26; i++) {
          const s = document.createElement('span');
          s.style.height = (8 + (i % 5) * 6) + 'px';
          eq.appendChild(s);
        }
      }
      const btn = $('#playBtn'), icon = $('#playIcon'), stateEl = $('#playerState');
      const fill = $('#playerFill'), curEl = $('#playerCur');
      if (!btn || !icon) return;
      const playPath = '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>';
      const pausePath = '<rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/>';
      let anims = null, playing = false, built = false;
      const fmt = (t) => { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
      function ensure() {
        if (built || !A) return; built = true; anims = [];
        anims.push(A.animate('#playerVinyl', { rotate: [0, 360], duration: 3600, ease: 'linear', loop: true }));
        $$('#playerEq span').forEach((s, i) => {
          const baseH = 8 + (i % 5) * 7;
          s.style.height = baseH + 'px';
          anims.push(A.animate(s, {
            scaleY: [0.3, () => A.utils.random(1.1, 2.8)],
            duration: () => A.utils.random(240, 620), delay: (i % 7) * 40, ease: 'inOutSine', loop: true, alternate: true
          }));
        });
        const st = { t: 0 };
        anims.push(A.animate(st, {
          t: 222, duration: 222000, ease: 'linear', loop: true,
          onUpdate: () => {
            if (fill) fill.style.width = ((st.t / 222) * 100).toFixed(2) + '%';
            if (curEl) curEl.textContent = fmt(st.t);
          }
        }));
      }
      btn.addEventListener('click', () => {
        if (!A || noAnim) { if (stateEl) stateEl.textContent = 'preview'; return; }
        ensure();
        playing = !playing;
        if (playing) {
          anims.forEach((a) => { try { a.play(); } catch (e) {} });
          icon.innerHTML = pausePath;
          btn.setAttribute('aria-label', 'Pause preview');
          if (stateEl) stateEl.textContent = 'playing';
        } else {
          anims.forEach((a) => { try { a.pause(); } catch (e) {} });
          icon.innerHTML = playPath;
          btn.setAttribute('aria-label', 'Play preview');
          if (stateEl) stateEl.textContent = 'paused';
        }
        if (A) A.animate(btn, { scale: [1, 0.92, 1], duration: 320, ease: 'outBack(2)' });
      });
    }

    /* ---------- bento: bars, gauge, tilt ---------- */
    function initBento() {
      const barsWrap = $('#bentoBars');
      if (barsWrap) {
        for (let i = 0; i < 16; i++) {
          const s = document.createElement('span');
          s.style.height = (20 + ((i * 37) % 70)) + '%';
          barsWrap.appendChild(s);
        }
        if (A && !noAnim) {
          $$('span', barsWrap).forEach((s, i) => {
            A.animate(s, {
              scaleY: [() => A.utils.random(0.2, 0.45), () => A.utils.random(0.7, 1.05)],
              opacity: [0.55, 1],
              duration: () => A.utils.random(700, 1700), delay: i * 45, loop: true, alternate: true, ease: 'inOutSine'
            });
          });
        }
      }
      // gauge
      const gaugeFg = $('#gaugeFg'), gaugeVal = $('#gaugeVal');
      let gaugeDone = false;
      function runGauge() {
        if (gaugeDone || !gaugeFg || !gaugeVal) return; gaugeDone = true;
        const C = 251.3, target = 92;
        if (!A || noAnim) { gaugeFg.style.strokeDashoffset = String(C * (1 - target / 100)); gaugeVal.textContent = target + '%'; return; }
        const st = { p: 0 };
        A.animate(st, {
          p: target, duration: 1700, ease: 'outExpo',
          onUpdate: () => {
            gaugeFg.style.strokeDashoffset = String(C * (1 - st.p / 100));
            gaugeVal.textContent = Math.round(st.p) + '%';
          }
        });
      }
      const gaugeEl = $('.gauge');
      if (gaugeEl) {
        const gio = new IntersectionObserver((entries) => { if (entries[0].isIntersecting) { runGauge(); gio.disconnect(); } }, { threshold: 0.4 });
        gio.observe(gaugeEl);
      }
      // 3d tilt cards
      $$('[data-tilt]').forEach((card) => {
        if (noAnim) return;
        card.addEventListener('pointermove', (e) => {
          if (e.pointerType === 'touch') return;
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
          card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
          card.style.transition = 'transform .12s ease-out, border-color .4s ease, background .4s ease';
          card.style.transform = 'perspective(900px) rotateX(' + ((0.5 - py) * 7).toFixed(2) + 'deg) rotateY(' + ((px - 0.5) * 7).toFixed(2) + 'deg) translateY(-4px)';
        });
        card.addEventListener('pointerleave', () => {
          card.style.transition = 'transform .65s cubic-bezier(.2,.8,.2,1), border-color .4s ease, background .4s ease';
          card.style.transform = '';
        });
      });
    }

    /* ---------- app demo ---------- */
    function initAppDemo() {
      const appEl = $('#appMock'); if (!appEl) return;
      const fill = $('#appFill'), pct = $('#appPct'), status = $('#appStatus'), speed = $('#appSpeed'), eta = $('#appEta');
      const startBtn = $('#appStart'), resetBtn = $('#appReset'), disc = $('#appDisc');
      const logs = $$('#appLog .lg');
      let running = false, done = false, appAnim = null, discAnim = null, autoResetTo = null, autoRunTo = null, logTimers = [];

      function resetDemo() {
        if (autoResetTo) { clearTimeout(autoResetTo); autoResetTo = null; }
        if (autoRunTo) { clearTimeout(autoRunTo); autoRunTo = null; }
        logTimers.forEach((t) => clearTimeout(t)); logTimers = [];
        if (appAnim) { try { appAnim.pause(); } catch (e) {} appAnim = null; }
        if (discAnim) { try { discAnim.pause(); } catch (e) {} }
        running = false; done = false;
        if (fill) fill.style.width = '0%';
        if (pct) pct.textContent = '0%';
        if (status) status.textContent = 'Ready to convert';
        if (speed) speed.textContent = '—';
        if (eta) eta.textContent = '—';
        if (startBtn) { startBtn.textContent = 'Convert & Download'; startBtn.disabled = false; }
        logs.forEach((l) => { l.style.opacity = '0'; l.style.transform = 'translateY(6px)'; });
      }

      function runDemo() {
        if (running || !A || noAnim) return;
        running = true; done = false;
        if (autoResetTo) { clearTimeout(autoResetTo); autoResetTo = null; }
        if (startBtn) { startBtn.disabled = true; startBtn.textContent = 'Converting…'; }
        if (status) status.textContent = 'Fetching audio…';
        logs.forEach((l) => { l.style.opacity = '0'; l.style.transform = 'translateY(6px)'; });
        logs.forEach((l, i) => {
          const to = setTimeout(() => {
            l.style.transition = 'opacity .35s ease, transform .35s ease';
            l.style.opacity = '1'; l.style.transform = 'translateY(0)';
          }, 260 + i * 780);
          logTimers.push(to);
        });
        const st = { p: 0 };
        appAnim = A.animate(st, {
          p: 100, duration: 4300, ease: 'inOutQuad',
          onUpdate: () => {
            const v = st.p;
            if (fill) fill.style.width = v.toFixed(1) + '%';
            if (pct) pct.textContent = Math.round(v) + '%';
            if (speed) speed.textContent = (2.4 + (v / 100) * 1.9).toFixed(1) + ' MB/s';
            if (eta) eta.textContent = v >= 99.5 ? '0s' : Math.max(1, Math.ceil((100 - v) / 20)) + 's';
            if (status) status.textContent = v < 20 ? 'Fetching audio…' : v < 45 ? 'Downloading stream…' : v < 80 ? 'Converting to MP3…' : v < 99.5 ? 'Writing ID3 tags…' : 'Finishing up…';
          },
          onComplete: () => {
            running = false; done = true;
            if (fill) fill.style.width = '100%';
            if (pct) pct.textContent = '100%';
            if (status) status.textContent = 'Saved to /Music/arijit-singh-favorite.mp3';
            if (speed) speed.textContent = 'done';
            if (eta) eta.textContent = '0s';
            if (startBtn) { startBtn.disabled = false; startBtn.textContent = 'Downloaded ✓'; }
            if (discAnim) { try { discAnim.pause(); } catch (e) {} }
            if (startBtn && A) A.animate(startBtn, { scale: [1, 1.035, 1], duration: 520, ease: 'outBack(2)' });
            autoResetTo = setTimeout(() => resetDemo(), 3200);
          }
        });
        if (disc) {
          if (!discAnim) discAnim = A.animate(disc, { rotate: [0, 360], duration: 2400, ease: 'linear', loop: true });
          else { try { discAnim.play(); } catch (e) {} }
        }
      }

      if (startBtn) startBtn.addEventListener('click', () => { if (running) return; if (done) resetDemo(); runDemo(); });
      if (resetBtn) resetBtn.addEventListener('click', resetDemo);

      resetDemo();
      if (!A || noAnim) {
        logs.forEach((l) => { l.style.opacity = '1'; l.style.transform = 'none'; });
        if (fill) fill.style.width = '72%';
        if (pct) pct.textContent = '72%';
        if (status) status.textContent = 'Converting to MP3…';
        return;
      }
      const aio = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          aio.disconnect();
          autoRunTo = setTimeout(() => { if (!running && !done) runDemo(); }, 550);
        }
      }, { threshold: 0.35 });
      aio.observe(appEl);
    }

    /* ---------- dedication loops ---------- */
    function initDedication() {
      if (noAnim) return;
      const badge = $('#dedBadgeSvg');
      if (badge) A.animate(badge, { rotate: 360, duration: 22000, ease: 'linear', loop: true });
      ['note1', 'note2', 'note3'].forEach((id, i) => {
        const el = $('#' + id); if (!el) return;
        A.animate(el, {
          translateY: [-16, 16], translateX: [i === 1 ? -10 : 10, i === 1 ? 10 : -10],
          rotate: [() => A.utils.random(-16, -6), () => A.utils.random(6, 18)],
          duration: () => A.utils.random(4200, 6800), delay: i * 300, loop: true, alternate: true, ease: 'inOutSine'
        });
      });
    }

    /* ---------- install tabs + typing + copy ---------- */
    function initInstall() {
      const COMMANDS = {
        unix: {
          label: 'Terminal — macOS / Linux',
          text: 'curl -fsSL "https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.sh?$(date +%s)" | bash',
          note: 'Then run <code>link2mp3</code> and open <code>http://127.0.0.1:5000</code>.'
        },
        win: {
          label: 'PowerShell — Windows',
          text: 'irm https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.ps1 | iex',
          note: 'Then run <code>link2mp3</code>. The app opens at <code>http://127.0.0.1:5000</code>.'
        },
        manual: {
          label: 'Manual — developer setup',
          text: 'git clone https://github.com/abhanukaushik-ctrlq/link-to-mp3.git && cd link-to-mp3 && python3 -m venv .venv && source .venv/bin/activate && pip install -U pip && pip install -e . && link2mp3',
          note: 'On Windows PowerShell, activate with <code>.\\.venv\\Scripts\\Activate.ps1</code>.'
        }
      };
      const tabs = $$('.os-tab, .tab');
      const labelEl = $('#termLabel'), noteEl = $('#termNote'), cmdEl = $('#cmdText'), copyBtn = $('#copyBtn');
      if (!cmdEl) return;
      let current = COMMANDS.unix, typing = null, typed = 0;
      function typeCommand(key) {
        const c = COMMANDS[key] || COMMANDS.unix;
        current = c;
        if (labelEl) labelEl.textContent = c.label;
        if (noteEl) noteEl.innerHTML = c.note;
        if (typing) { try { typing.pause(); } catch (e) {} typing = null; }
        cmdEl.textContent = '';
        typed = 0;
        if (!A || noAnim) { cmdEl.textContent = c.text; return; }
        const st = { n: 0 };
        typing = A.animate(st, {
          n: c.text.length, duration: Math.max(500, Math.min(2000, c.text.length * 11)), ease: 'linear',
          onUpdate: () => { cmdEl.textContent = c.text.slice(0, Math.floor(st.n)); }
        });
      }
      const tablist = $('.tabs');
      const panel = $('#termPanel');
      const osTabs = tabs.filter((t) => t.dataset.os);
      function activateTab(tab) {
        tabs.forEach((t) => {
          t.classList.remove('active');
          if (t.getAttribute('role') === 'tab') { t.setAttribute('aria-selected', 'false'); t.tabIndex = -1; }
        });
        tab.classList.add('active');
        if (tab.getAttribute('role') === 'tab') {
          tab.setAttribute('aria-selected', 'true'); tab.tabIndex = 0;
          if (panel) panel.setAttribute('aria-labelledby', tab.id);
        }
        if (A && !noAnim) A.animate(cmdEl.parentElement, { opacity: [0.35, 1], duration: 300, ease: 'outQuad' });
        typeCommand(tab.dataset.os);
      }
      tabs.forEach((tab) => {
        if (!tab.dataset.os) return;
        tab.addEventListener('click', () => activateTab(tab));
      });
      if (tablist && osTabs.length) {
        tablist.addEventListener('keydown', (e) => {
          const i = osTabs.indexOf(document.activeElement);
          if (i < 0) return;
          let next = -1;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % osTabs.length;
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + osTabs.length) % osTabs.length;
          else if (e.key === 'Home') next = 0;
          else if (e.key === 'End') next = osTabs.length - 1;
          if (next < 0) return;
          e.preventDefault();
          osTabs[next].focus();
          activateTab(osTabs[next]);
        });
      }
      if (copyBtn) {
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(current.text);
            copyBtn.textContent = 'Copied ✓';
            copyBtn.classList.add('copied');
          } catch (e) {
            copyBtn.textContent = 'Copy failed';
          }
          setTimeout(() => { copyBtn.textContent = 'Copy'; copyBtn.classList.remove('copied'); }, 1600);
        });
      }
      // start typing when install section enters view
      const installSec = $('#install');
      let started = false;
      if (installSec) {
        const tio = new IntersectionObserver((entries) => {
          if (entries[0].isIntersecting && !started) { started = true; typeCommand('unix'); tio.disconnect(); }
        }, { threshold: 0.25 });
        tio.observe(installSec);
      } else typeCommand('unix');
    }

    /* ---------- magnetic buttons ---------- */
    function initMagnetic() {
      if (noAnim) return;
      $$('[data-magnetic]').forEach((el) => {
        el.addEventListener('pointermove', (e) => {
          if (e.pointerType === 'touch') return;
          const r = el.getBoundingClientRect();
          const x = (e.clientX - r.left - r.width / 2) * 0.22;
          const y = (e.clientY - r.top - r.height / 2) * 0.3;
          el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        });
        el.addEventListener('pointerleave', () => { el.style.transform = ''; });
      });
    }

    /* ---------- hero pointer parallax ---------- */
    function initHeroParallax() {
      if (noAnim) return;
      const visual = $('#heroVisual'), photo = $('#heroPhoto'), lines = $('#heroLines');
      let tx = 0, ty = 0, queued = false;
      function apply() {
        queued = false;
        if (visual) visual.style.transform = 'translate3d(' + (-tx * 14).toFixed(1) + 'px,' + (-ty * 10).toFixed(1) + 'px,0)';
        if (photo) photo.style.transform = 'scale(1.06) translate3d(' + (tx * 10).toFixed(1) + 'px,' + (ty * 10).toFixed(1) + 'px,0)';
        if (lines) lines.style.transform = 'translate3d(' + (tx * 7).toFixed(1) + 'px,' + (ty * 7).toFixed(1) + 'px,0)';
      }
      window.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        tx = (e.clientX / window.innerWidth - 0.5) * 2;
        ty = (e.clientY / window.innerHeight - 0.5) * 2;
        if (!queued) { queued = true; requestAnimationFrame(apply); }
      }, { passive: true });
    }

    /* ---------- boot ---------- */
    safe('deferredBg', initDeferredBg);
    safe('cursor', initCursor);
    safe('manifesto', initManifesto);
    safe('reveal', initReveal);
    safe('gallery', setupGallery);
    safe('steps', initSteps);
    safe('heroLoops', initHeroLoops);
    safe('player', initPlayer);
    safe('bento', initBento);
    safe('appDemo', initAppDemo);
    safe('dedication', initDedication);
    safe('install', initInstall);
    safe('magnetic', initMagnetic);
    safe('heroParallax', initHeroParallax);
    safe('preloader', initPreloader);
    safe('initialScroll', () => {
      updateChrome();
      updateManifesto();
      updateGallery();
      updateDedication();
    });
    // safety: make sure the hero becomes visible even if something above stalled
    setTimeout(() => {
      if (document.documentElement.classList.contains('no-anim')) return;
      const pre = $('#preloader');
      if (pre && getComputedStyle(pre).display !== 'none') finishPreloader();
    }, 5500);
  })();
