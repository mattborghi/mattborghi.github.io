(() => {
  const params = new URLSearchParams(window.location.search);
  const isScreenshot = params.get('screenshot') === '1';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const loader = document.getElementById('stage-loader');
  const header = document.getElementById('corner-header');
  const scenes = [...document.querySelectorAll('.scene')];

  if (isScreenshot && loader) {
    loader.style.display = 'none';
  }

  // Smooth normalized progress & pointer state
  let targetP = 0;
  let currentP = 0;
  let pointerX = 0;
  let pointerY = 0;
  let targetPtrX = 0;
  let targetPtrY = 0;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  };

  // Scene segments across p in [0, 1]
  // 5 scenes with crisp, continuous one-way transitions
  const segments = [
    { start: 0.0, end: 0.22, darkHeader: false },
    { start: 0.20, end: 0.42, darkHeader: true },
    { start: 0.40, end: 0.62, darkHeader: false },
    { start: 0.60, end: 0.82, darkHeader: false },
    { start: 0.80, end: 1.0, darkHeader: false },
  ];

  function computeScrollProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  function render(p) {
    // Corner header: strictly hidden at p = 0, revealed smoothly on scroll
    const showHeader = p > 0.045;
    if (showHeader) {
      header.classList.add('is-visible');
      header.removeAttribute('inert');
    } else {
      header.classList.remove('is-visible');
      header.setAttribute('inert', '');
    }

    // Header ink polarity tracks active bright-sky scene (Scene 2)
    const inBrightScene = p >= 0.21 && p < 0.41;
    header.classList.toggle('is-dark-ink', inBrightScene);

    const ptrScale = reducedMotion || isScreenshot ? 0 : 1;
    const px = pointerX * ptrScale;
    const py = pointerY * ptrScale;

    scenes.forEach((scene, i) => {
      const seg = segments[i];
      const fadeSpan = 0.025;

      let opacity = 0;
      if (i === 0) {
        opacity = p <= seg.end ? 1 - smoothstep(seg.end - fadeSpan, seg.end, p) : 0;
      } else if (i === scenes.length - 1) {
        opacity = p >= seg.start ? smoothstep(seg.start, seg.start + fadeSpan, p) : 0;
      } else {
        const fadeIn = smoothstep(seg.start, seg.start + fadeSpan, p);
        const fadeOut = 1 - smoothstep(seg.end - fadeSpan, seg.end, p);
        opacity = Math.min(fadeIn, fadeOut);
      }

      const active = opacity > 0.002;
      if (!active) {
        scene.classList.remove('is-active');
        scene.style.opacity = '0';
        scene.style.visibility = 'hidden';
        return;
      }

      scene.classList.add('is-active');
      scene.style.visibility = 'visible';
      scene.style.opacity = opacity.toFixed(4);

      const local = clamp01((p - seg.start) / Math.max(0.001, seg.end - seg.start));
      const motion = reducedMotion ? 0 : 1;

      const zScene = scene.querySelector('.z-scene');
      const zMid = scene.querySelector('.z-mid');
      const zNear = scene.querySelector('.z-near');
      const coverTitle = scene.querySelector('.cover-title-wrap');
      const copy = scene.querySelector('.copy-pocket');

      // Base overscan prevents any empty border exposure
      if (zScene) {
        const s = 1.08 + local * 0.06 * motion;
        const tx = -px * 10;
        const ty = (-local * 14 * motion) - py * 6;
        zScene.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
      }

      if (coverTitle) {
        const ty = -local * 72 * motion + py * 4;
        const tx = -px * 4;
        const titleOpacity = 1 - smoothstep(0.55, 0.95, local);
        coverTitle.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
        coverTitle.style.opacity = titleOpacity.toFixed(4);
      }

      if (zMid) {
        // Asymmetric edge-clamp: tuck outward freely, keep cut edges offscreen
        let s = 1.07 + local * 0.08 * motion;
        let tx = px * 16;
        let ty = local * 28 * motion + py * 10;
        if (i === 0) {
          // Bottom-anchored coastal ridge pushes down gently as you enter
          ty = local * 34 * motion + py * 8;
        } else if (i === 1) {
          // Lower-right ArenaBot rover drifts subtly outward-right
          tx = Math.max(0, local * 24 * motion + px * 14);
          ty = Math.max(0, local * 18 * motion + py * 8);
        } else if (i === 2) {
          // Yaguarete prowling subtly left-to-right from the Misiones shoulder toward the road
          const stride = Math.sin(local * Math.PI * 3) * 3.5 * motion;
          tx = (-28 + local * 115) * motion + px * 14;
          ty = (36 + local * 8) * motion + stride + py * 6;
          s = 0.88 + local * 0.07 * motion;
        } else if (i === 3) {
          // Lower-right robotic arm
          tx = Math.max(0, local * 22 * motion + px * 14);
          ty = Math.max(0, local * 16 * motion + py * 8);
        } else if (i === 4) {
          // Lower-left walnut desk & violin
          tx = Math.min(0, -local * 16 * motion + px * 10);
          ty = Math.max(0, local * 14 * motion + py * 6);
        }
        zMid.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
      }

      if (zNear) {
        const s = 1.1 + local * 0.14 * motion;
        let tx = px * 28;
        let ty = local * 38 * motion + py * 14;
        if (i === 0 || i === 2) {
          // Left-anchored foliage drifts outward-left
          tx = Math.min(0, -local * 46 * motion + px * 18);
        } else if (i === 1) {
          // Right-anchored coastal dune grass drifts outward-right
          tx = Math.max(0, local * 46 * motion + px * 18);
        }
        zNear.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
      }

      if (copy) {
        const copyOffset = (0.5 - local) * 18 * motion;
        const baseX = copy.classList.contains('copy-pocket--center') && window.innerWidth > 768 ? '-50%' : '0px';
        copy.style.transform = `translate3d(${baseX}, ${copyOffset.toFixed(2)}px, 0)`;
      }
    });
  }

  function tick() {
    currentP = isScreenshot ? targetP : lerp(currentP, targetP, 0.14);
    pointerX = lerp(pointerX, targetPtrX, 0.08);
    pointerY = lerp(pointerY, targetPtrY, 0.08);
    render(currentP);
    if (!isScreenshot) {
      requestAnimationFrame(tick);
    }
  }

  window.addEventListener('scroll', () => {
    targetP = computeScrollProgress();
    if (isScreenshot) {
      currentP = targetP;
      render(currentP);
    }
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    if (reducedMotion || isScreenshot) return;
    targetPtrX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    targetPtrY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  }, { passive: true });

  document.getElementById('wordmark-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  });

  // Native <dialog> wiring
  document.querySelectorAll('[data-open-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-open-dialog');
      const dlg = id ? document.getElementById(id) : null;
      if (dlg && typeof dlg.showModal === 'function') {
        dlg.showModal();
      }
    });
  });

  document.querySelectorAll('dialog.modal').forEach((dlg) => {
    dlg.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => dlg.close());
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  // Expose deterministic QA hook for qa_capture.mjs / Playwright
  window.__setParallaxProgress = (p) => {
    const clamped = clamp01(Number(p) || 0);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, clamped * maxScroll);
    targetP = clamped;
    currentP = clamped;
    render(clamped);
  };

  // Boot readiness: gate strictly on Beat-0 imgs + fonts, then warm-decode offscreen 4K layers
  const bootImgs = [...document.querySelectorAll('img[data-boot="1"]')];
  const waitImg = (img) =>
    new Promise((resolve) => {
      if (img.complete && img.naturalWidth > 0) return resolve();
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      setTimeout(done, 4000);
    });

  Promise.all([...bootImgs.map(waitImg), document.fonts?.ready || Promise.resolve()]).then(() => {
    const initialP = params.has('p') ? clamp01(Number(params.get('p'))) : computeScrollProgress();
    targetP = initialP;
    currentP = initialP;
    render(currentP);

    if (loader) loader.classList.add('is-ready');
    document.body.id = 'screenshot-ready';

    if (!isScreenshot) {
      requestAnimationFrame(tick);
      // Warm-decode offscreen 4K layers asynchronously
      const offscreen = [...document.querySelectorAll('img.layer:not([data-boot="1"])')];
      offscreen.forEach((img) => {
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {});
        }
      });
    }
  });
})();
