import { createShaderEngine } from './shader.js';
import { createTensionLoom } from './loom.js';

/**
 * SOLARIS ATELIER — Master Motion Conductor
 * Coordinates Lenis, GSAP ScrollTrigger, Split-Char Reveals, Ribbons,
 * 3D Perspective Tilts, Magnetic Springs, and Live Instruments.
 */
function initAtelier() {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const Lenis = window.Lenis;

  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }

  // ------------------------------------------------------------------------
  // 1. Initialize Continuous Living Engines (WebGL Shader + Verlet Loom)
  // ------------------------------------------------------------------------
  const shader = createShaderEngine(document.getElementById('shader-backdrop'));
  const loom = createTensionLoom(document.getElementById('loom-canvas'));

  const state = {
    scrollVelocity: 0,
    typeElasticity: 1.0,
    manualPresetOverride: false,
  };

  // ------------------------------------------------------------------------
  // 2. Smooth Inertial Scroll (Lenis + GSAP Sync)
  // ------------------------------------------------------------------------
  let lenis = null;
  if (Lenis && !prefersReducedMotion) {
    lenis = new Lenis({
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.6,
    });

    lenis.on('scroll', (e) => {
      state.scrollVelocity = e.velocity || 0;
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      shader?.setScroll(progress, state.scrollVelocity);
      ScrollTrigger?.update();
    });

    if (gsap) {
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => {
        lenis.raf(t);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }
  }

  // ------------------------------------------------------------------------
  // 3. Monumental Split-Character Hero Reveal
  // ------------------------------------------------------------------------
  if (gsap && !prefersReducedMotion) {
    const heroLines = document.querySelectorAll('[data-split-chars] .line-inner');
    const allChars = [];

    heroLines.forEach((line) => {
      const text = line.textContent;
      line.textContent = '';
      for (const ch of text) {
        const span = document.createElement('span');
        span.className = 'char-span';
        span.textContent = ch === ' ' ? '\u00A0' : ch;
        line.appendChild(span);
        allChars.push(span);
      }
    });

    if (allChars.length) {
      gsap.from(allChars, {
        yPercent: 115,
        rotateZ: 5,
        opacity: 0,
        duration: 1.05,
        stagger: 0.032,
        ease: 'expo.out',
        clearProps: 'transform,opacity',
      });
    }

    // Gentle section headline reveals
    if (ScrollTrigger) {
      document.querySelectorAll('[data-reveal-lines]').forEach((el) => {
        gsap.from(el, {
          y: 38,
          opacity: 0,
          duration: 0.95,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        });
      });
    }
  }

  // ------------------------------------------------------------------------
  // 4. Opposing Velocity-Driven Kinetic Ribbons
  // ------------------------------------------------------------------------
  const ribbons = Array.from(document.querySelectorAll('.ribbon-inner[data-ribbon-dir]')).map((el) => {
    // Duplicate content once so both halves are 100% identical for seamless wrapping
    el.innerHTML = el.innerHTML + el.innerHTML;
    return {
      el,
      dir: Number(el.dataset.ribbonDir) || 1,
      x: 0,
      baseSpeed: 0.55,
    };
  });

  if (gsap && !prefersReducedMotion && ribbons.length) {
    gsap.ticker.add(() => {
      const vel = state.scrollVelocity;
      const elastic = state.typeElasticity;
      const skew = Math.max(-14, Math.min(14, vel * 0.45 * elastic));

      ribbons.forEach((r) => {
        const halfWidth = r.el.scrollWidth / 2;
        if (!halfWidth) return;

        const boost = Math.min(8, Math.abs(vel) * 0.16 * elastic);
        r.x -= r.dir * (r.baseSpeed + boost);

        // Seamless modulo loop
        if (r.x <= -halfWidth) r.x += halfWidth;
        if (r.x >= 0) r.x -= halfWidth;

        r.el.style.transform = `translate3d(${r.x.toFixed(2)}px, 0, 0) skewX(${(skew * r.dir).toFixed(2)}deg)`;
      });

      // Decay scroll velocity gracefully when idle
      state.scrollVelocity *= 0.92;
    });
  }

  // ------------------------------------------------------------------------
  // 5. Scroll-Driven Eclipse Metamorphosis & Horizontal Gallery Corridor
  // ------------------------------------------------------------------------
  const eclipseSection = document.getElementById('eclipse-corridor');
  const horizontalTrack = document.getElementById('horizontal-track');

  function applyEclipseTheme(isActive) {
    document.body.classList.toggle('is-eclipse', isActive);
    shader?.setEclipse(isActive ? 1.0 : 0.0);
  }

  if (gsap && ScrollTrigger && eclipseSection) {
    // Theme shift trigger: Ivory Mineral -> Canopy Emerald
    ScrollTrigger.create({
      trigger: eclipseSection,
      start: 'top 52%',
      end: 'bottom 20%',
      onEnter: () => {
        if (!state.manualPresetOverride) applyEclipseTheme(true);
      },
      onLeaveBack: () => {
        if (!state.manualPresetOverride) applyEclipseTheme(false);
      },
    });

    // Horizontal pinned exhibition corridor
    if (horizontalTrack && !prefersReducedMotion) {
      gsap.to(horizontalTrack, {
        x: () => -(horizontalTrack.scrollWidth - window.innerWidth + 48),
        ease: 'none',
        scrollTrigger: {
          trigger: eclipseSection,
          pin: true,
          scrub: 1,
          end: () => `+=${Math.max(400, horizontalTrack.scrollWidth - window.innerWidth + 120)}`,
          invalidateOnRefresh: true,
        },
      });
    }
  }

  // ------------------------------------------------------------------------
  // 6. Tactile 3D Perspective Card Tilts & Magnetic Spring Elements
  //    (Pure element physics — keeps the normal system cursor clean!)
  // ------------------------------------------------------------------------
  if (gsap && !prefersReducedMotion) {
    document.querySelectorAll('[data-tilt-card]').forEach((card) => {
      const rx = gsap.quickTo(card, 'rotationX', { duration: 0.45, ease: 'power3.out' });
      const ry = gsap.quickTo(card, 'rotationY', { duration: 0.45, ease: 'power3.out' });
      card.style.transformPerspective = '900px';

      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        rx(-ny * 10);
        ry(nx * 12);
      });

      card.addEventListener('pointerleave', () => {
        rx(0);
        ry(0);
      });
    });

    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'elastic.out(1, 0.45)' });
      const my = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'elastic.out(1, 0.45)' });

      el.addEventListener('pointermove', (e) => {
        const rect = el.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.24;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.24;
        mx(dx);
        my(dy);
      });

      el.addEventListener('pointerleave', () => {
        mx(0);
        my(0);
      });
    });
  }

  // ------------------------------------------------------------------------
  // 7. Wire Instrument #1: The Tension Loom Controls
  // ------------------------------------------------------------------------
  const ctrlGravity = document.getElementById('ctrl-gravity');
  const ctrlTension = document.getElementById('ctrl-tension');
  const ctrlWind = document.getElementById('ctrl-wind');
  const valGravity = document.getElementById('val-gravity');
  const valTension = document.getElementById('val-tension');
  const valWind = document.getElementById('val-wind');

  ctrlGravity?.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    if (valGravity) valGravity.textContent = v.toFixed(2);
    loom?.setParams({ gravity: v });
  });

  ctrlTension?.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    if (valTension) valTension.textContent = v.toFixed(2);
    loom?.setParams({ tension: v });
  });

  ctrlWind?.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    if (valWind) valWind.textContent = v.toFixed(2);
    loom?.setParams({ wind: v });
  });

  document.getElementById('btn-zero-g')?.addEventListener('click', () => {
    loom?.triggerZeroGravity();
  });

  document.getElementById('btn-reset-loom')?.addEventListener('click', () => {
    if (ctrlGravity) ctrlGravity.value = '0.42';
    if (ctrlTension) ctrlTension.value = '0.86';
    if (ctrlWind) ctrlWind.value = '0.35';
    if (valGravity) valGravity.textContent = '0.42';
    if (valTension) valTension.textContent = '0.86';
    if (valWind) valWind.textContent = '0.35';
    loom?.setParams({ gravity: 0.42, tension: 0.86, wind: 0.35 });
    loom?.reset();
  });

  // ------------------------------------------------------------------------
  // 8. Wire Instrument #2: Chromatic Prism & Choreography Deck
  // ------------------------------------------------------------------------
  const ctrlViscosity = document.getElementById('ctrl-viscosity');
  const ctrlFrequency = document.getElementById('ctrl-frequency');
  const ctrlRefraction = document.getElementById('ctrl-refraction');
  const ctrlElasticity = document.getElementById('ctrl-elasticity');
  const valViscosity = document.getElementById('val-viscosity');
  const valFrequency = document.getElementById('val-frequency');
  const valRefraction = document.getElementById('val-refraction');
  const valElasticity = document.getElementById('val-elasticity');

  function syncShaderSliders(vals) {
    if (ctrlViscosity) ctrlViscosity.value = vals.viscosity.toFixed(2);
    if (ctrlFrequency) ctrlFrequency.value = vals.frequency.toFixed(2);
    if (ctrlRefraction) ctrlRefraction.value = vals.refraction.toFixed(2);
    if (ctrlElasticity) ctrlElasticity.value = vals.elasticity.toFixed(2);
    if (valViscosity) valViscosity.textContent = vals.viscosity.toFixed(2);
    if (valFrequency) valFrequency.textContent = vals.frequency.toFixed(2);
    if (valRefraction) valRefraction.textContent = vals.refraction.toFixed(2);
    if (valElasticity) valElasticity.textContent = vals.elasticity.toFixed(2);

    state.typeElasticity = vals.elasticity;
    shader?.updateParams({
      viscosity: vals.viscosity,
      frequency: vals.frequency,
      refraction: vals.refraction,
    });
  }

  ctrlViscosity?.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    if (valViscosity) valViscosity.textContent = v.toFixed(2);
    shader?.updateParams({ viscosity: v });
  });

  ctrlFrequency?.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    if (valFrequency) valFrequency.textContent = v.toFixed(2);
    shader?.updateParams({ frequency: v });
  });

  ctrlRefraction?.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    if (valRefraction) valRefraction.textContent = v.toFixed(2);
    shader?.updateParams({ refraction: v });
  });

  ctrlElasticity?.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    if (valElasticity) valElasticity.textContent = v.toFixed(2);
    state.typeElasticity = v;
  });

  const PRESETS = {
    solaris: { viscosity: 1.2, frequency: 2.1, refraction: 0.65, elasticity: 1.0, eclipse: false },
    botanical: { viscosity: 1.65, frequency: 2.65, refraction: 0.95, elasticity: 1.35, eclipse: true },
    kinetic: { viscosity: 0.65, frequency: 3.8, refraction: 1.25, elasticity: 2.1, eclipse: true },
  };

  document.querySelectorAll('.preset-btn[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = PRESETS[btn.dataset.preset];
      if (!preset) return;

      document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');

      state.manualPresetOverride = true;
      applyEclipseTheme(preset.eclipse);
      syncShaderSliders(preset);
    });
  });

  // PNG Art-Print Capture
  const captureBtn = document.getElementById('btn-capture-art');
  const captureFeedback = document.getElementById('capture-feedback');
  captureBtn?.addEventListener('click', () => {
    if (!shader) {
      if (captureFeedback) captureFeedback.textContent = 'WebGL canvas unavailable in this browser.';
      return;
    }
    const dataUrl = shader.exportSnapshot();
    const link = document.createElement('a');
    link.download = `solaris-atelier-print-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
    if (captureFeedback) {
      captureFeedback.textContent = 'Art Print PNG saved!';
      setTimeout(() => {
        captureFeedback.textContent = '';
      }, 3200);
    }
  });

  // ------------------------------------------------------------------------
  // 9. Smooth Anchor Navigation & Return to Zenith
  // ------------------------------------------------------------------------
  function scrollToTarget(target) {
    if (lenis) {
      lenis.scrollTo(target, { duration: 1.35 });
    } else if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: 'smooth' });
    } else {
      document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      e.preventDefault();
      state.manualPresetOverride = false;
      scrollToTarget(href);
    });
  });

  document.getElementById('btn-zenith')?.addEventListener('click', () => {
    state.manualPresetOverride = false;
    scrollToTarget(0);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAtelier);
} else {
  initAtelier();
}
