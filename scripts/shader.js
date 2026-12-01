import * as THREE from 'three';

/**
 * SOLARIS ATELIER — Custom GLSL Refractive Liquid-Glass & Caustic Backdrop
 * DPR capped <= 2, visibility-aware, reduced-motion safe, PNG snapshot ready.
 */
export function createShaderEngine(canvas) {
  if (!canvas) return null;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    viscosity: 1.2,
    frequency: 2.1,
    refraction: 0.65,
    eclipse: 0.0,
    targetEclipse: 0.0,
    scrollProgress: 0.0,
    scrollVelocity: 0.0,
    pointer: new THREE.Vector2(0.5, 0.5),
    targetPointer: new THREE.Vector2(0.5, 0.5),
    isPaused: false,
    rafId: null,
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // Enables crisp PNG art-print capture
    });
  } catch (err) {
    console.warn('WebGL unavailable, falling back to CSS atmosphere:', err);
    return null;
  }

  const getDpr = () => Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(getDpr());
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 5.6;

  // ------------------------------------------------------------------------
  // 1. Full-Viewport Organic Liquid Caustics Plane
  // ------------------------------------------------------------------------
  const bgUniforms = {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    uViscosity: { value: state.viscosity },
    uFrequency: { value: state.frequency },
    uRefraction: { value: state.refraction },
    uEclipse: { value: 0.0 },
  };

  const bgVertexShader = /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `;

  const bgFragmentShader = /* glsl */ `
    precision highp float;
    varying vec2 vUv;

    uniform float uTime;
    uniform vec2 uResolution;
    uniform vec2 uPointer;
    uniform float uViscosity;
    uniform float uFrequency;
    uniform float uRefraction;
    uniform float uEclipse;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += amp * noise(p);
        p = rot * p * 2.02;
        amp *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
      vec2 uv = (vUv - 0.5) * aspect;
      vec2 mouse = (uPointer - 0.5) * aspect;

      float t = uTime * (0.18 / max(uViscosity, 0.3));
      vec2 diff = uv - mouse;
      float dist = length(diff);
      // Silky Gaussian lens push—smooth everywhere with zero center pinch
      vec2 pointerWarp = diff * exp(-dist * dist * 6.5) * 0.45 * uRefraction;

      vec2 q = vec2(
        fbm(uv * uFrequency + vec2(t * 0.6, t * 0.35) + pointerWarp),
        fbm(uv * uFrequency + vec2(5.2 - t * 0.4, 1.3 + t * 0.5))
      );

      float flow = fbm(uv * uFrequency + 2.2 * q + pointerWarp * 1.4);
      float caustic = smoothstep(0.32, 0.82, flow);
      float ribbonGlow = smoothstep(0.55, 0.96, sin(flow * 6.2831 + t * 2.0) * 0.5 + 0.5);

      // Act I Palette: Sunlit Mineral Ivory + Warm Terracotta & Ochre Caustics
      vec3 dayBase = vec3(0.957, 0.937, 0.902);      // #F4EFE6
      vec3 dayWarm = vec3(0.918, 0.745, 0.545);      // Soft Sunlit Amber
      vec3 dayTerra = vec3(0.788, 0.290, 0.161);     // #C94A29 Terracotta
      vec3 dayColor = mix(dayBase, dayWarm, caustic * 0.42);
      dayColor = mix(dayColor, dayTerra, ribbonGlow * 0.14 * uRefraction);

      // Act II/III Palette: Canopy Emerald + Chartreuse Mist & Liquid Amber
      vec3 nightBase = vec3(0.051, 0.122, 0.102);    // #0D1F1A
      vec3 nightMoss = vec3(0.115, 0.275, 0.215);
      vec3 nightMist = vec3(0.710, 0.894, 0.549);    // #B5E48C
      vec3 nightAmber = vec3(0.910, 0.616, 0.235);   // #E89D3C
      vec3 nightColor = mix(nightBase, nightMoss, caustic * 0.75);
      nightColor = mix(nightColor, nightMist, ribbonGlow * 0.22);
      nightColor += nightAmber * exp(-dist * 3.8) * 0.16 * uRefraction;

      vec3 finalColor = mix(dayColor, nightColor, clamp(uEclipse, 0.0, 1.0));
      gl_FragColor = vec4(finalColor, 0.92);
    }
  `;

  const bgGeo = new THREE.PlaneGeometry(2, 2);
  const bgMat = new THREE.ShaderMaterial({
    uniforms: bgUniforms,
    vertexShader: bgVertexShader,
    fragmentShader: bgFragmentShader,
    depthWrite: false,
    depthTest: false,
    transparent: true,
  });
  const bgMesh = new THREE.Mesh(bgGeo, bgMat);
  bgMesh.frustumCulled = false;
  scene.add(bgMesh);

  // ------------------------------------------------------------------------
  // 2. Sculpted 3D Iridescent Liquid-Glass Torus Knot
  // ------------------------------------------------------------------------
  const sculptureUniforms = {
    uTime: { value: 0 },
    uViscosity: { value: state.viscosity },
    uFrequency: { value: state.frequency },
    uRefraction: { value: state.refraction },
    uEclipse: { value: 0.0 },
    uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  };

  const sculptureVertexShader = /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vViewPos;
    varying float vPulse;

    uniform float uTime;
    uniform float uViscosity;
    uniform float uFrequency;
    uniform float uRefraction;

    void main() {
      float speed = 0.85 / max(uViscosity, 0.35);
      float wave = sin(position.x * uFrequency * 1.6 + uTime * speed)
                 * cos(position.y * uFrequency * 1.4 - uTime * speed * 0.8)
                 * sin(position.z * uFrequency * 1.5 + uTime * speed * 0.6);

      float displace = wave * 0.14 * (0.4 + uRefraction);
      vec3 displaced = position + normal * displace;

      vPulse = wave;
      vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
      vViewPos = -mvPos.xyz;
      vNormal = normalize(normalMatrix * normal);

      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const sculptureFragmentShader = /* glsl */ `
    precision highp float;
    varying vec3 vNormal;
    varying vec3 vViewPos;
    varying float vPulse;

    uniform float uEclipse;
    uniform float uRefraction;
    uniform vec2 uPointer;

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(vViewPos);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

      vec3 lightDir = normalize(vec3(uPointer.x - 0.5, 0.5 - uPointer.y, 0.85));
      float spec = pow(max(dot(reflect(-lightDir, N), V), 0.0), 28.0);

      // Day: Sculpted Terracotta & Warm Pearl Glass
      vec3 dayBody = vec3(0.95, 0.88, 0.78);
      vec3 dayRim = vec3(0.82, 0.32, 0.18);
      vec3 dayCol = mix(dayBody, dayRim, fresnel * 0.92 + vPulse * 0.15) + vec3(1.0, 0.92, 0.78) * spec * 0.85;

      // Eclipse: Translucent Emerald Glass & Chartreuse / Amber Iridescence
      vec3 nightBody = vec3(0.08, 0.26, 0.21);
      vec3 nightRim = mix(vec3(0.71, 0.90, 0.55), vec3(0.92, 0.62, 0.24), fresnel);
      vec3 nightCol = mix(nightBody, nightRim, fresnel * 0.95) + vec3(0.85, 1.0, 0.75) * spec * 0.95;

      vec3 col = mix(dayCol, nightCol, clamp(uEclipse, 0.0, 1.0));
      float alpha = clamp(0.24 + fresnel * (0.52 + uRefraction * 0.25), 0.18, 0.92);

      gl_FragColor = vec4(col, alpha);
    }
  `;

  const knotGeo = new THREE.TorusKnotGeometry(1.15, 0.34, 160, 28, 2, 3);
  const knotMat = new THREE.ShaderMaterial({
    uniforms: sculptureUniforms,
    vertexShader: sculptureVertexShader,
    fragmentShader: sculptureFragmentShader,
    transparent: true,
    depthWrite: false,
  });
  const knotMesh = new THREE.Mesh(knotGeo, knotMat);
  knotMesh.position.set(1.55, 0.1, 0.0);
  scene.add(knotMesh);

  // ------------------------------------------------------------------------
  // Events & Lifecycle
  // ------------------------------------------------------------------------
  const onPointerMove = (e) => {
    state.targetPointer.x = e.clientX / Math.max(window.innerWidth, 1);
    state.targetPointer.y = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(getDpr());
    renderer.setSize(w, h, false);
    bgUniforms.uResolution.value.set(w, h);
    knotMesh.position.x = w < 960 ? 0.0 : 1.55;
    knotMesh.scale.setScalar(w < 960 ? 0.74 : 1.0);
  };

  const onVisibilityChange = () => {
    state.isPaused = document.hidden;
    if (!state.isPaused && !prefersReducedMotion && !state.rafId) {
      clock.start();
      tick();
    }
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  onResize();

  const clock = new THREE.Clock();
  let elapsed = 0;

  function tick() {
    if (state.isPaused) {
      state.rafId = null;
      return;
    }

    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    // Smooth inertial pointer & eclipse interpolation
    state.pointer.lerp(state.targetPointer, 0.065);
    state.eclipse += (state.targetEclipse - state.eclipse) * 0.055;
    state.scrollVelocity *= 0.92;

    bgUniforms.uTime.value = elapsed;
    bgUniforms.uPointer.value.copy(state.pointer);
    bgUniforms.uViscosity.value = state.viscosity;
    bgUniforms.uFrequency.value = state.frequency;
    bgUniforms.uRefraction.value = state.refraction;
    bgUniforms.uEclipse.value = state.eclipse;

    sculptureUniforms.uTime.value = elapsed;
    sculptureUniforms.uPointer.value.copy(state.pointer);
    sculptureUniforms.uViscosity.value = state.viscosity;
    sculptureUniforms.uFrequency.value = state.frequency;
    sculptureUniforms.uRefraction.value = state.refraction;
    sculptureUniforms.uEclipse.value = state.eclipse;

    // Gentle living sculpture drift + scroll choreography
    const px = (state.pointer.x - 0.5) * 0.45;
    const py = (state.pointer.y - 0.5) * 0.35;
    knotMesh.rotation.y = elapsed * 0.16 + state.scrollProgress * Math.PI * 1.4 + px;
    knotMesh.rotation.x = Math.sin(elapsed * 0.25) * 0.22 + py + state.scrollVelocity * 0.008;
    knotMesh.position.y = Math.sin(elapsed * 0.55) * 0.14 - (state.scrollProgress - 0.5) * 0.45;

    renderer.render(scene, camera);

    if (!prefersReducedMotion) {
      state.rafId = requestAnimationFrame(tick);
    }
  }

  if (prefersReducedMotion) {
    renderer.render(scene, camera);
  } else {
    state.rafId = requestAnimationFrame(tick);
  }

  return {
    updateParams(patch) {
      if (typeof patch.viscosity === 'number') state.viscosity = patch.viscosity;
      if (typeof patch.frequency === 'number') state.frequency = patch.frequency;
      if (typeof patch.refraction === 'number') state.refraction = patch.refraction;
      if (prefersReducedMotion) renderer.render(scene, camera);
    },
    setEclipse(value) {
      state.targetEclipse = Math.max(0, Math.min(1, value));
      if (prefersReducedMotion) {
        state.eclipse = state.targetEclipse;
        bgUniforms.uEclipse.value = state.eclipse;
        sculptureUniforms.uEclipse.value = state.eclipse;
        renderer.render(scene, camera);
      }
    },
    setScroll(progress, velocity) {
      state.scrollProgress = progress;
      state.scrollVelocity = velocity;
    },
    exportSnapshot() {
      renderer.render(scene, camera);
      return canvas.toDataURL('image/png');
    },
    destroy() {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      bgGeo.dispose();
      bgMat.dispose();
      knotGeo.dispose();
      knotMat.dispose();
      renderer.dispose();
    },
  };
}
