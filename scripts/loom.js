/**
 * SOLARIS ATELIER — The Tension Loom (Custom 2D Verlet Spring-Physics Engine)
 * Tactile catenary strings & suspended architectural counterweights.
 */
export function createTensionLoom(canvas) {
  if (!canvas) return null;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const config = {
    gravity: 0.42,
    tension: 0.86,
    wind: 0.35,
    zeroGravityTimer: 0,
  };

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let points = [];
  let sticks = [];
  let ornaments = [];
  let draggedPoint = null;
  let hoveredPoint = null;
  let pointerPos = { x: -9999, y: -9999, prevX: -9999, prevY: -9999, active: false };
  let isVisible = true;
  let isTabHidden = false;
  let rafId = null;
  let time = 0;

  function addPoint(x, y, pinned = false, radius = 4, mass = 1) {
    const p = { x, y, oldX: x, oldY: y, homeX: x, homeY: y, pinned, radius, mass };
    points.push(p);
    return p;
  }

  function addStick(a, b, stiffness = 0.9, length = null) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    sticks.push({
      a,
      b,
      length: length ?? Math.hypot(dx, dy),
      stiffness,
    });
  }

  function buildSculpture() {
    points = [];
    sticks = [];
    ornaments = [];

    if (width <= 0 || height <= 0) return;

    const padX = Math.max(34, width * 0.08);
    const span = width - padX * 2;
    const rows = [height * 0.28, height * 0.50, height * 0.72];
    const segments = 18;

    // 1. Three Harmonic Tension Strings
    rows.forEach((rowY, rowIndex) => {
      let prev = null;
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const x = padX + span * t;
        const sag = Math.sin(t * Math.PI) * (16 + rowIndex * 8);
        const isEnd = i === 0 || i === segments;
        const isMid = i === Math.floor(segments / 2);
        const pt = addPoint(x, rowY + sag, isEnd, isMid ? 7 : 4, isMid ? 1.4 : 1);

        if (prev) {
          addStick(prev, pt, config.tension);
        }
        prev = pt;
      }
    });

    // 2. Three Suspended Architectural Counterweight Mobiles
    const mobileAnchors = [
      { x: width * 0.27, shape: 'sphere', size: 22, drop: height * 0.56 },
      { x: width * 0.52, shape: 'diamond', size: 25, drop: height * 0.44 },
      { x: width * 0.75, shape: 'ring', size: 24, drop: height * 0.62 },
    ];

    mobileAnchors.forEach((m) => {
      const topY = 22;
      const links = 5;
      let prev = addPoint(m.x, topY, true, 5, 1);

      for (let i = 1; i <= links; i++) {
        const ly = topY + ((m.drop - topY) * i) / links;
        const isWeight = i === links;
        const pt = addPoint(
          m.x + (isWeight ? (Math.random() - 0.5) * 14 : 0),
          ly,
          false,
          isWeight ? m.size : 3,
          isWeight ? 2.6 : 0.8
        );
        addStick(prev, pt, 0.94);
        if (isWeight) {
          ornaments.push({ point: pt, shape: m.shape, size: m.size, angle: 0 });
        }
        prev = pt;
      }
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildSculpture();
  }

  function getPalette() {
    const isEclipse = document.body.classList.contains('is-eclipse');
    return isEclipse
      ? {
          string: 'rgba(181, 228, 140, 0.65)',
          tether: 'rgba(245, 242, 235, 0.32)',
          node: '#b5e48c',
          accent: '#e89d3c',
          ink: '#f5f2eb',
          halo: 'rgba(232, 157, 60, 0.25)',
        }
      : {
          string: 'rgba(21, 20, 18, 0.58)',
          tether: 'rgba(21, 20, 18, 0.25)',
          node: '#c94a29',
          accent: '#d9922b',
          ink: '#151412',
          halo: 'rgba(201, 74, 41, 0.2)',
        };
  }

  function stepPhysics() {
    time += 0.016;
    const isZeroG = config.zeroGravityTimer > 0;
    if (isZeroG) config.zeroGravityTimer -= 0.016;

    const effectiveGravity = isZeroG ? -0.06 : config.gravity * 0.65;
    const damping = isZeroG ? 0.992 : 0.985;

    // Gentle pointer wake strum on strings
    const pvx = pointerPos.x - pointerPos.prevX;
    const pvy = pointerPos.y - pointerPos.prevY;
    pointerPos.prevX = pointerPos.x;
    pointerPos.prevY = pointerPos.y;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (p.pinned || p === draggedPoint) continue;

      let vx = (p.x - p.oldX) * damping;
      let vy = (p.y - p.oldY) * damping;

      p.oldX = p.x;
      p.oldY = p.y;

      const windGust =
        Math.sin(time * 1.8 + p.y * 0.02 + p.x * 0.008) * config.wind * 0.28 +
        Math.cos(time * 0.9 + p.x * 0.01) * config.wind * 0.14;

      if (pointerPos.active && !draggedPoint) {
        const dx = p.x - pointerPos.x;
        const dy = p.y - pointerPos.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 46 && dist > 0.1) {
          const strum = (1 - dist / 46) * 0.18;
          vx += Math.max(-5, Math.min(5, pvx * strum));
          vy += Math.max(-5, Math.min(5, pvy * strum));
        }
      }

      p.x += vx + windGust / p.mass;
      p.y += vy + effectiveGravity * p.mass;
    }

    if (draggedPoint && !draggedPoint.pinned) {
      draggedPoint.oldX = draggedPoint.x;
      draggedPoint.oldY = draggedPoint.y;
      draggedPoint.x += (pointerPos.x - draggedPoint.x) * 0.55;
      draggedPoint.y += (pointerPos.y - draggedPoint.y) * 0.55;
    }

    // Constraint relaxation passes
    const iterations = 6;
    for (let k = 0; k < iterations; k++) {
      for (let i = 0; i < sticks.length; i++) {
        const s = sticks[i];
        const dx = s.b.x - s.a.x;
        const dy = s.b.y - s.a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (s.length - dist) / dist;
        const stiff = s.stiffness === 0.94 ? 0.94 : config.tension;
        const offsetX = dx * diff * 0.5 * stiff;
        const offsetY = dy * diff * 0.5 * stiff;

        if (!s.a.pinned && s.a !== draggedPoint) {
          s.a.x -= offsetX;
          s.a.y -= offsetY;
        }
        if (!s.b.pinned && s.b !== draggedPoint) {
          s.b.x += offsetX;
          s.b.y += offsetY;
        }
      }

      // Keep nodes softly inside canvas bounds
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (p.pinned) continue;
        const margin = p.radius + 6;
        if (p.x < margin) p.x = margin;
        if (p.x > width - margin) p.x = width - margin;
        if (p.y < margin) p.y = margin;
        if (p.y > height - margin) p.y = height - margin;
      }
    }
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    const pal = getPalette();

    // Subtle harmonic background guide lines
    ctx.save();
    ctx.strokeStyle = pal.tether;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    [0.28, 0.5, 0.72].forEach((ratio) => {
      ctx.beginPath();
      ctx.moveTo(24, height * ratio);
      ctx.lineTo(width - 24, height * ratio);
      ctx.stroke();
    });
    ctx.restore();

    // Draw all sticks
    for (let i = 0; i < sticks.length; i++) {
      const s = sticks[i];
      const isString = s.stiffness !== 0.94;
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.strokeStyle = isString ? pal.string : pal.tether;
      ctx.lineWidth = isString ? 2 : 1.4;
      ctx.stroke();
    }

    // Draw anchor eyelets & midpoints
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (p.radius >= 10) continue; // Ornaments drawn separately

      if (p.pinned || p.radius >= 6 || p === hoveredPoint) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p === hoveredPoint ? 8 : p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.pinned ? pal.ink : pal.node;
        ctx.fill();
      }
    }

    // Draw architectural counterweight ornaments
    for (let i = 0; i < ornaments.length; i++) {
      const o = ornaments[i];
      const p = o.point;
      const vx = p.x - p.oldX;
      o.angle += (vx * 0.025 - o.angle) * 0.1;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(o.angle);

      if (p === hoveredPoint || p === draggedPoint) {
        ctx.beginPath();
        ctx.arc(0, 0, o.size + 10, 0, Math.PI * 2);
        ctx.fillStyle = pal.halo;
        ctx.fill();
      }

      if (o.shape === 'sphere') {
        ctx.beginPath();
        ctx.arc(0, 0, o.size, 0, Math.PI * 2);
        ctx.fillStyle = pal.node;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-o.size * 0.28, -o.size * 0.28, o.size * 0.26, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fill();
      } else if (o.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -o.size);
        ctx.lineTo(o.size * 0.85, 0);
        ctx.lineTo(0, o.size);
        ctx.lineTo(-o.size * 0.85, 0);
        ctx.closePath();
        ctx.fillStyle = pal.accent;
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, o.size, 0, Math.PI * 2);
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = pal.node;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fillStyle = pal.ink;
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function loop() {
    if (!isVisible || isTabHidden) {
      rafId = null;
      return;
    }
    stepPhysics();
    render();
    if (!prefersReducedMotion) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function ensureRunning() {
    if (!prefersReducedMotion && isVisible && !isTabHidden && !rafId) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function findNearestPoint(x, y, maxDist = 36) {
    let best = null;
    let bestDist = maxDist;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist + p.radius * 0.5) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  canvas.addEventListener('pointerdown', (e) => {
    const pos = getCanvasCoords(e);
    pointerPos.x = pointerPos.prevX = pos.x;
    pointerPos.y = pointerPos.prevY = pos.y;
    pointerPos.active = true;
    draggedPoint = findNearestPoint(pos.x, pos.y, 42);
    if (draggedPoint && canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const pos = getCanvasCoords(e);
    pointerPos.x = pos.x;
    pointerPos.y = pos.y;
    pointerPos.active = true;
    if (!draggedPoint) {
      hoveredPoint = findNearestPoint(pos.x, pos.y, 34);
    }
  });

  const endDrag = () => {
    draggedPoint = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => {
    pointerPos.active = false;
    hoveredPoint = null;
    draggedPoint = null;
  });

  const ro = new ResizeObserver(() => {
    resize();
    render();
  });
  ro.observe(canvas);

  const io = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
      ensureRunning();
    },
    { threshold: 0.05 }
  );
  io.observe(canvas);

  const onVisibility = () => {
    isTabHidden = document.hidden;
    ensureRunning();
  };
  document.addEventListener('visibilitychange', onVisibility);

  resize();
  render();
  ensureRunning();

  return {
    setParams(patch) {
      if (typeof patch.gravity === 'number') config.gravity = patch.gravity;
      if (typeof patch.tension === 'number') config.tension = patch.tension;
      if (typeof patch.wind === 'number') config.wind = patch.wind;
    },
    triggerZeroGravity() {
      config.zeroGravityTimer = 2.4;
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (p.pinned) continue;
        p.oldX = p.x + (Math.random() - 0.5) * 14;
        p.oldY = p.y + 8 + Math.random() * 10;
      }
    },
    reset() {
      config.zeroGravityTimer = 0;
      buildSculpture();
      render();
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
