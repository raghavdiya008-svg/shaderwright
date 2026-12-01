/**
 * SHADERWRIGHT — OPTICAL 3D WEBGL ENGINE (v2.0)
 * "Real-time 3D websites, written in GLSL."
 *
 * Core Engineering:
 *   - Stage 00 (Boot)   : Optical aperture calibration + Wire -> Flat -> Final pipeline reveal.
 *   - Stage 01 (Hero)   : High-precision sculpted optical crystal (24,576 real tris on desktop)
 *                         with non-indexed barycentric attributes, live FBO screen-space
 *                         refraction (`WebGLRenderTarget`), 6-band dispersion (`uIOR`, `uDispersion`),
 *                         4 real render passes (`Wire | Flat | Lit | Final`), drag-to-orbit inertia,
 *                         grounded perspective floor caustic reflection, and 3D-projected callouts.
 *   - Stage 02 (Work)   : Curved 16:10 architectural gallery plates with 2K mipmapped & 16x
 *                         anisotropic Swiss typography over live optical shaders.
 *   - Stage 03 (Vision) : Clean optical flash transition into Stark Gallery Bone (#F2EFE9),
 *                         where the crystal refracts museum lighting inside a minimal hairline arc.
 *   - Stage 04 (Lab)    : Whisper-quiet architectural drafting lattice chamber.
 *   - Stage 05 (Scope)  : Crystal glides gracefully to the right beside the Commission Sheet.
 *
 * Hardening:
 *   - DPR capped (1.5 mobile / 1.75 desktop), rolling FPS auto-degradation,
 *     overlay quarter-rate pause, real GPU detection (`WEBGL_debug_renderer_info`),
 *     reduced-motion compliance, and full GPU resource disposal.
 */

import * as THREE from 'three';
import {
  KILN_APERTURE_SHADER,
  KILN_BACKDROP_SHADER,
  OPTICAL_CRYSTAL_SHADER,
  FLOOR_REFLECTION_SHADER,
  WORK_SCREEN_SHADER,
  KILN_SHELF_SHADER,
  CURSOR_HEAT_SHADER,
} from './shaders.js';

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / Math.max(0.00001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const SESSION_FIRED_KEY = 'shaderwright_kiln_fired_v2';

export const RENDER_MODES = {
  wire: 0,
  flat: 1,
  lit: 2,
  final: 3,
};

export const DEFAULT_SHADER_UNIFORMS = {
  mode: 'final',
  ior: 1.45,
  dispersion: 0.20,
};

/* ============================================================================
   1. PRECISION OPTICAL CRYSTAL GEOMETRY + BARYCENTRIC ATTRIBUTES
   Builds a sculpted, helically fluted architectural crystal lens converted to
   non-indexed geometry so every triangle carries exact barycentric coordinates
   for razor-sharp anti-aliased Wire & Flat pipeline passes.
   ============================================================================ */

/**
 * Generates the hero optical crystal geometry with exact barycentric attributes.
 * 64 x 48 segments yields ~6,144 triangles for crisp facets and high frame rates.
 *
 * @param {number} [widthSegs=64]
 * @param {number} [heightSegs=48]
 * @returns {{ geometry: THREE.BufferGeometry, triangleCount: number }}
 */
function buildOpticalCrystalGeometry(widthSegs = 64, heightSegs = 48) {
  const indexed = new THREE.SphereGeometry(1.0, widthSegs, heightSegs);
  const pos = indexed.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const yNorm = clamp(v.y, -1, 1);
    const theta = Math.atan2(v.z, v.x);
    const radialDist = Math.hypot(v.x, v.z);

    // Tapered double-ended optical lens profile with crisp pointed apexes
    const tipProfile = Math.pow(Math.max(0.0, 1.0 - Math.abs(yNorm)), 0.72);
    const waistCurve = 0.84 + 0.16 * Math.cos(yNorm * Math.PI * 0.94);

    // Architectural helical optical flutes tuned for sharp caustic blades
    const twist = theta + yNorm * 0.48;
    const primaryFacet = Math.cos(twist * 5.0) * 0.082 * tipProfile;
    const secondaryRidge = Math.cos(twist * 3.0 - yNorm * 0.58) * 0.052 * tipProfile;
    const microBevel = Math.sin(twist * 10.0) * 0.015 * tipProfile;

    const rScale = (0.76 * waistCurve + primaryFacet + secondaryRidge + microBevel) *
      Math.pow(tipProfile, 0.16);

    const unitX = radialDist > 0.0001 ? v.x / radialDist : 0;
    const unitZ = radialDist > 0.0001 ? v.z / radialDist : 0;

    // Slight optical lens flattening in Z gives an unmistakably sculptural silhouette
    const x = unitX * radialDist * rScale * 0.92;
    const z = unitZ * radialDist * rScale * 0.68;
    const y = Math.sign(yNorm) * Math.pow(Math.abs(yNorm), 0.90) * 1.72;

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  indexed.computeVertexNormals();

  // Convert to non-indexed so each triangle has independent (1,0,0), (0,1,0), (0,0,1) barycentrics
  const geometry = indexed.toNonIndexed();
  indexed.dispose();

  const vertCount = geometry.attributes.position.count;
  const bary = new Float32Array(vertCount * 3);

  for (let i = 0; i < vertCount; i += 3) {
    // Vertex 0
    bary[i * 3 + 0] = 1;
    bary[i * 3 + 1] = 0;
    bary[i * 3 + 2] = 0;
    // Vertex 1
    bary[(i + 1) * 3 + 0] = 0;
    bary[(i + 1) * 3 + 1] = 1;
    bary[(i + 1) * 3 + 2] = 0;
    // Vertex 2
    bary[(i + 2) * 3 + 0] = 0;
    bary[(i + 2) * 3 + 1] = 0;
    bary[(i + 2) * 3 + 2] = 1;
  }

  geometry.setAttribute('aBarycentric', new THREE.BufferAttribute(bary, 3));
  geometry.computeBoundingSphere();

  const triangleCount = geometry.index
    ? Math.round(geometry.index.count / 3)
    : Math.round(geometry.attributes.position.count / 3);

  return {
    geometry,
    triangleCount,
  };
}

/**
 * Detects software WebGL renderers and sanitizes masked/noisy GPU labels
 * into concise studio telemetry readouts.
 *
 * @param {WebGLRenderingContext | WebGL2RenderingContext} gl
 * @returns {{ isSoftware: boolean, label: string }}
 */
const detectRendererTier = (gl) => {
  let raw = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) raw = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
  } catch (_) {}

  const isSoftware = /microsoft basic render|swiftshader|llvmpipe|software|warp|mesa offscreen/i.test(raw);
  const isMasked = !raw || /^(brave|google inc\.?|webgl|angle|mozilla|webkit)$/i.test(raw.trim());

  let label = 'WebGL2 · Hardware';
  if (isSoftware) {
    label = 'Software · Lite';
  } else if (!isMasked) {
    const cleaned = raw
      .replace(/^ANGLE\s*\([^,]+,\s*/i, '')
      .replace(/\s*\(0x[0-9a-f]+\).*/i, '')
      .replace(/Direct3D11.*$/i, '')
      .replace(/OpenGL.*$/i, '')
      .trim();
    label = cleaned.length > 22 ? `${cleaned.slice(0, 21)}…` : (cleaned || 'WebGL2 · Hardware');
  }
  return { isSoftware, label };
};

/* ============================================================================
   2. RAZOR-SHARP 2K SWISS TYPOGRAPHY OVERLAY FOR STAGE 02 ARCHITECTURAL PLATES
   ============================================================================ */

function createWorkScreenOverlayTexture(
  project,
  index,
  loadingManager,
  onMediaReady,
  maxAnisotropy = 8
) {
  const width = 2048;
  const height = 1280; // True 2K 16:10 canvas
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const spec = project.uiSpec || {};
  const variantIdx = index % 4;
  const isLightPlate = variantIdx === 2;

  const code = String(project.code || `PRJ-0${index + 1}`).toUpperCase();
  const statusBadge = String(project.statusBadge || 'Concept · 2026').toUpperCase();
  const headline = String(spec.headline || project.title || 'Interactive Study');
  const category = String(project.category || 'CONCEPT · 2026').toUpperCase();
  const accent = project.accentColor || '#FF441A';

  const paintOverlay = (img = null) => {
    ctx.save();
    ctx.clearRect(0, 0, width, height);

    if (img) {
      const imgAspect = img.width / Math.max(1, img.height);
      const targetAspect = width / height;
      let drawW = width;
      let drawH = height;
      let ox = 0;
      let oy = 0;
      if (imgAspect > targetAspect) {
        drawW = height * imgAspect;
        ox = (width - drawW) * 0.5;
      } else {
        drawH = width / imgAspect;
        oy = (height - drawH) * 0.5;
      }
      ctx.drawImage(img, ox, oy, drawW, drawH);
      ctx.restore();
      return;
    }

    const inkHex = isLightPlate ? '#0E0E10' : '#F4F1EA';
    const subHex = isLightPlate ? 'rgba(14, 14, 16, 0.74)' : 'rgba(244, 241, 234, 0.78)';
    const ruleHex = isLightPlate ? 'rgba(14, 14, 16, 0.22)' : 'rgba(244, 241, 234, 0.20)';

    // Subtle top & bottom optical scrims preserving unobstructed center art
    const topScrim = ctx.createLinearGradient(0, 0, 0, height * 0.20);
    if (isLightPlate) {
      topScrim.addColorStop(0, 'rgba(242, 239, 233, 0.72)');
      topScrim.addColorStop(1, 'rgba(242, 239, 233, 0)');
    } else {
      topScrim.addColorStop(0, 'rgba(7, 7, 8, 0.74)');
      topScrim.addColorStop(1, 'rgba(7, 7, 8, 0)');
    }
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, width, height * 0.20);

    const botScrim = ctx.createLinearGradient(0, height * 0.48, 0, height);
    if (isLightPlate) {
      botScrim.addColorStop(0, 'rgba(242, 239, 233, 0)');
      botScrim.addColorStop(1, 'rgba(242, 239, 233, 0.88)');
    } else {
      botScrim.addColorStop(0, 'rgba(7, 7, 8, 0)');
      botScrim.addColorStop(1, 'rgba(7, 7, 8, 0.90)');
    }
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, height * 0.48, width, height * 0.52);

    // Top-left index & category
    ctx.fillStyle = accent;
    ctx.fillRect(84, 74, 10, 10);

    ctx.fillStyle = inkHex;
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText(`${code}  /  ${category}`, 112, 88);

    // Top-right sharp architectural status tag (zero pill radius)
    ctx.font = '500 24px "IBM Plex Mono", monospace';
    const badgeW = ctx.measureText(statusBadge).width + 44;
    const badgeX = width - 84 - badgeW;
    ctx.fillStyle = isLightPlate ? 'rgba(14, 14, 16, 0.06)' : 'rgba(7, 7, 8, 0.65)';
    ctx.fillRect(badgeX, 54, badgeW, 50);
    ctx.strokeStyle = ruleHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(badgeX, 54, badgeW, 50);
    ctx.fillStyle = inkHex;
    ctx.fillText(statusBadge, badgeX + 22, 87);

    // Bottom-left crisp Swiss editorial headline
    ctx.fillStyle = inkHex;
    ctx.font = '700 94px "Space Grotesk", sans-serif';
    const words = headline.split(' ');
    const lines = [];
    let currentLine = '';
    for (let i = 0; i < words.length; i++) {
      const test = currentLine ? `${currentLine} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > 1340 && currentLine) {
        lines.push(currentLine);
        currentLine = words[i];
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    const visibleLines = lines.slice(0, 2);
    let ly = height - 154 - (visibleLines.length - 1) * 104;
    visibleLines.forEach((ln) => {
      ctx.fillText(ln, 84, ly);
      ly += 104;
    });

    // Bottom architectural hairline & technical specs
    ctx.strokeStyle = ruleHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(84, height - 102);
    ctx.lineTo(width - 84, height - 102);
    ctx.stroke();

    const tags = Array.isArray(spec.tags)
      ? spec.tags.join('  ·  ').toUpperCase()
      : 'GLSL  ·  WEBGL  ·  2026';
    ctx.fillStyle = subHex;
    ctx.font = '500 25px "IBM Plex Mono", monospace';
    ctx.fillText(tags, 84, height - 54);

    ctx.textAlign = 'right';
    ctx.fillText('OPEN DOSSIER ↗', width - 84, height - 54);
    ctx.restore();
  };

  paintOverlay(null);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(16, maxAnisotropy || 8);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!project.mediaUrl) {
        paintOverlay(null);
        texture.needsUpdate = true;
      }
    });
  }

  if (project.mediaUrl) {
    const loader = new THREE.ImageLoader(loadingManager);
    loader.setCrossOrigin('anonymous');
    loader.load(
      project.mediaUrl,
      (img) => {
        paintOverlay(img);
        texture.needsUpdate = true;
        if (typeof onMediaReady === 'function') onMediaReady();
      },
      undefined,
      () => {}
    );
  }

  return texture;
}

/* ============================================================================
   3. SHADERWRIGHT OPTICAL 3D ENGINE
   ============================================================================ */

export class CinemaWorld3D {
  /**
   * @param {object} options
   * @param {HTMLCanvasElement} options.canvasEl
   * @param {Array<object>} [options.projects=[]]
   * @param {boolean} [options.skipIntro=false]
   * @param {Function} [options.onIntroProgress]
   * @param {Function} [options.onIntroComplete]
   * @param {Function} [options.onHoverProject]
   * @param {Function} [options.onSelectProject]
   * @param {Function} [options.onFocusProjectChange]
   * @param {Function} [options.onThemeChange]
   * @param {Function} [options.onTemperatureChange]
   * @param {Function} [options.onTelemetry]
   * @param {Function} [options.onCalloutsUpdate]
   */
  constructor({
    canvasEl,
    projects = [],
    skipIntro = false,
    onIntroProgress = null,
    onIntroComplete = null,
    onHoverProject = null,
    onSelectProject = null,
    onFocusProjectChange = null,
    onThemeChange = null,
    onTemperatureChange = null,
    onTelemetry = null,
    onCalloutsUpdate = null,
  } = {}) {
    this.canvasEl = canvasEl;
    this.projects = Array.isArray(projects) ? projects : [];

    this.onIntroProgress = typeof onIntroProgress === 'function' ? onIntroProgress : () => {};
    this.onIntroComplete = typeof onIntroComplete === 'function' ? onIntroComplete : () => {};
    this.onHoverProject = typeof onHoverProject === 'function' ? onHoverProject : () => {};
    this.onSelectProject = typeof onSelectProject === 'function' ? onSelectProject : () => {};
    this.onFocusProjectChange =
      typeof onFocusProjectChange === 'function' ? onFocusProjectChange : () => {};
    this.onThemeChange = typeof onThemeChange === 'function' ? onThemeChange : () => {};
    this.onTemperatureChange =
      typeof onTemperatureChange === 'function' ? onTemperatureChange : () => {};
    this.onTelemetry = typeof onTelemetry === 'function' ? onTelemetry : () => {};
    this.onCalloutsUpdate = typeof onCalloutsUpdate === 'function' ? onCalloutsUpdate : () => {};

    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.isMobile =
      this.vw <= 860 ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    this.prefersReducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    let alreadyFired = false;
    try {
      alreadyFired = sessionStorage.getItem(SESSION_FIRED_KEY) === '1';
    } catch (_) {}

    const shouldSkipIntro = Boolean(skipIntro || this.prefersReducedMotion || alreadyFired);

    // Core runtime state
    this.isAvailable = false;
    this.isOverlayPaused = false;
    this.overlayFrameCounter = 0;
    this.elapsed = 0;
    this.brandPulse = 0;
    this.lightMix = 0;
    this.portalFlash = 0;
    this.temperatureC = 180;
    this.isLightTheme = false;
    this.heroPresence = 1;

    // Live Shader Pipeline Controls (Wire | Flat | Lit | Final + IOR + Dispersion)
    this.renderModeKey = DEFAULT_SHADER_UNIFORMS.mode;
    this.renderModeValue = RENDER_MODES[this.renderModeKey];
    this.iorTarget = DEFAULT_SHADER_UNIFORMS.ior;
    this.iorCurrent = DEFAULT_SHADER_UNIFORMS.ior;
    this.dispersionTarget = DEFAULT_SHADER_UNIFORMS.dispersion;
    this.dispersionCurrent = DEFAULT_SHADER_UNIFORMS.dispersion;

    // Drag-to-orbit physics on the hero optical crystal
    this.isDraggingHero = false;
    this.orbitLastPointer = { x: 0, y: 0 };
    this.orbitRotY = 0.25;
    this.orbitRotX = 0.08;
    this.orbitVelY = 0;
    this.orbitVelX = 0;

    // Telemetry & rolling FPS monitor
    this.triangleCount = 6016;
    this.gpuLabel = 'WebGL2 · Hardware';
    this.isLiteMode = false;
    this.lastDrawCalls = 4;
    this.fpsSamples = [];
    this.currentFps = 60.0;
    this.lowFpsDuration = 0;
    this.qualityDegraded = false;
    this.telemetryTimer = 0;

    // Stage 00 Boot state
    this.loadingManager = new THREE.LoadingManager();
    this.assetLoadProgress = 0;
    this.introState = shouldSkipIntro ? 'done' : 'charging';
    this.introCharge = shouldSkipIntro ? 1 : 0;
    this.introBurst = shouldSkipIntro ? 1 : 0;
    this.introCompleteFired = shouldSkipIntro;

    // Pointer, heat trail & raycast state
    this.raycaster = new THREE.Raycaster();
    this.pointerUV = new THREE.Vector2(0.5, 0.5);
    this.pointerUVSmooth = new THREE.Vector2(0.5, 0.5);
    this.pointerCentered = new THREE.Vector2(0, 0);
    this.pointerNDC = new THREE.Vector2(-99, -99);
    this.pointerDownPos = { x: 0, y: 0 };
    this.isPointerBlocked = false;
    this.heatTrail = Array.from({ length: 8 }, () => new THREE.Vector2(0.5, 0.5));
    this.heatStrength = 0;
    this.pointerMovedRecently = 0;
    this.lastPointerMoveTime = -1000;

    // Stage 02 Work Tunnel registries
    this.workCards = [];
    this.workMeshes = [];
    this.hoveredCard = null;
    this.focusedProjectIndex = -1;

    // View-aligned outer silhouette offsets (scaled by live crystal scale) so
    // callout dots always pin cleanly to the glass rim and never spin across the center
    this._calloutSilhouetteOffsets = [
      new THREE.Vector3(-0.46, 1.06, 0.18),  // Top-left silhouette rim -> Tris
      new THREE.Vector3(0.76, 0.18, 0.18),   // Right optical equator   -> Draws
      new THREE.Vector3(-0.58, -0.94, 0.18), // Lower-left facet rim    -> FPS
    ];
    this._projVec = new THREE.Vector3();
    this._worldCrystalPos = new THREE.Vector3();
    this._drawingBufSize = new THREE.Vector2(this.vw, this.vh);

    // Preallocated vectors & mood colors
    this._camLookTarget = new THREE.Vector3(0, 0, -2);
    this._defaultColorA = new THREE.Color('#FF441A');
    this._defaultColorB = new THREE.Color('#2555FF');
    this._colorCurrentA = new THREE.Color('#FF441A');
    this._colorCurrentB = new THREE.Color('#2555FF');
    this._colorTargetA = new THREE.Color('#FF441A');
    this._colorTargetB = new THREE.Color('#2555FF');

    this._handleResize = this._onResize.bind(this);
    this._handlePointerMove = this._onPointerMove.bind(this);
    this._handlePointerDown = this._onPointerDown.bind(this);
    this._handlePointerUp = this._onPointerUp.bind(this);

    this._init();
  }

  /* ==========================================================================
     INITIALIZATION & FBO REFRACTION PIPELINE
     ========================================================================== */

  _init() {
    if (!this.canvasEl) return;

    try {
      this.loadingManager.onProgress = (_url, loaded, total) => {
        if (total > 0) {
          this.assetLoadProgress = Math.max(this.assetLoadProgress, loaded / total);
        }
      };
      this.loadingManager.onLoad = () => {
        this.assetLoadProgress = 1;
      };

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvasEl,
        antialias: !this.isMobile,
        alpha: false,
        powerPreference: 'high-performance',
      });

      const { isSoftware: isLiteMode, label: gpuLabel } = detectRendererTier(
        this.renderer.getContext()
      );
      this.isLiteMode = isLiteMode;
      this.gpuLabel = gpuLabel;

      const maxDpr = isLiteMode ? 1.0 : (window.innerWidth < 900 ? 1.25 : 1.5);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      this.renderer.setSize(this.vw, this.vh, false);
      this.renderer.setClearColor(0x070708, 1);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.04;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.getDrawingBufferSize(this._drawingBufSize);

      this.scene = new THREE.Scene();

      const initialFov = this.introState === 'done' ? 42 : 68;
      this.camera = new THREE.PerspectiveCamera(
        initialFov,
        this.vw / Math.max(1, this.vh),
        0.1,
        120
      );
      this.camera.position.set(0, 0.12, 7.2);

      // Live FBO backbuffer for real-time screen-space crystal refraction
      this._buildRefractionTarget();
      this._buildBackdrop();
      this._buildOpticalCrystalStage();
      this.assetLoadProgress = Math.max(this.assetLoadProgress, 0.55);

      this._buildWorkTunnel();
      this._buildKilnShelfChamber();
      this._buildAmbientDust();
      this._buildCursorHeatPass();
      this._buildIntroAperture();
      this.assetLoadProgress = 1.0;

      this._bindEvents();
      this.isAvailable = true;

      // Publish initial real telemetry immediately
      this.onTelemetry(this.getTelemetry());

      if (this.introState === 'done') {
        this.onIntroProgress(100, 1240, 'Pipeline Ready');
        this.onIntroComplete();
      }
    } catch (err) {
      console.warn('Shaderwright WebGL unavailable; activating static fallback:', err);
      this.isAvailable = false;
    }
  }

  /**
   * Allocates the offscreen WebGLRenderTarget used to capture the background
   * scene (obsidian void + perspective floor grid) right before rendering the
   * refracting optical crystal.
   */
  _buildRefractionTarget() {
    const rtW = Math.max(256, Math.floor(this._drawingBufSize.x * 0.5));
    const rtH = Math.max(144, Math.floor(this._drawingBufSize.y * 0.5));

    this.refractionRT = new THREE.WebGLRenderTarget(rtW, rtH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.refractionRT.texture.colorSpace = THREE.SRGBColorSpace;
  }

  _buildBackdrop() {
    this.backdropUniforms = {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uLightMix: { value: 0 },
      uPortalFlash: { value: 0 },
      uTemperature: { value: 0.15 },
      uAccentA: { value: this._colorCurrentA.clone() },
      uAccentB: { value: this._colorCurrentB.clone() },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: KILN_BACKDROP_SHADER.vertexShader,
      fragmentShader: KILN_BACKDROP_SHADER.fragmentShader,
      uniforms: this.backdropUniforms,
      depthTest: false,
      depthWrite: false,
    });

    this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.backdropMesh.frustumCulled = false;
    this.backdropMesh.renderOrder = -100;
    this.scene.add(this.backdropMesh);
  }

  /**
   * Builds the primary Sculpted Optical Crystal, grounded perspective floor
   * caustic reflection plane, and minimalist Stage 03 Vision meridian hairline.
   */
  _buildOpticalCrystalStage() {
    this.crystalStageGroup = new THREE.Group();
    this.scene.add(this.crystalStageGroup);

    this.crystalPivot = new THREE.Group();
    this.crystalStageGroup.add(this.crystalPivot);

    // 64 radial x 48 height segments (~6,144 tris) for crisp facets & 60fps performance
    const { geometry, triangleCount } = buildOpticalCrystalGeometry(64, 48);
    this.crystalGeo = geometry;
    this.triangleCount = triangleCount;

    this.crystalUniforms = {
      uTime: { value: 0 },
      uResolution: { value: this._drawingBufSize.clone() },
      uBackbuffer: { value: this.refractionRT ? this.refractionRT.texture : null },
      uHasBackbuffer: { value: this.refractionRT ? 1.0 : 0.0 },
      uLiteMode: { value: this.isLiteMode ? 1.0 : 0.0 },
      uRenderMode: { value: this.renderModeValue },
      uIOR: { value: this.iorCurrent },
      uDispersion: { value: this.dispersionCurrent },
      uPulse: { value: 0 },
      uOpacity: { value: 1.0 },
      uVelocity: { value: 0 },
      uLightMix: { value: 0 },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    };

    this.crystalMat = new THREE.ShaderMaterial({
      vertexShader: OPTICAL_CRYSTAL_SHADER.vertexShader,
      fragmentShader: OPTICAL_CRYSTAL_SHADER.fragmentShader,
      uniforms: this.crystalUniforms,
      transparent: true,
      depthWrite: true,
      extensions: {
        derivatives: true,
      },
    });

    this.crystalMesh = new THREE.Mesh(this.crystalGeo, this.crystalMat);
    this.crystalMesh.renderOrder = 10;
    this.crystalPivot.add(this.crystalMesh);

    // Subtle minimal datum arc shown ONLY in Stage 03 Vision Bone Gallery
    // Tightened to 1.28 radius so it sits strictly inside the center aperture column
    const arcGeo = new THREE.TorusGeometry(1.28, 0.0035, 12, 160);
    this.visionArcMat = new THREE.MeshBasicMaterial({
      color: 0x0e0e10,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.visionArcMesh = new THREE.Mesh(arcGeo, this.visionArcMat);
    this.visionArcMesh.rotation.set(0.36, 0.24, 0);
    this.visionArcMesh.visible = false;
    this.crystalStageGroup.add(this.visionArcMesh);

    // Grounded perspective floor grid + live ember/cobalt caustic reflection beneath crystal
    const floorGeo = new THREE.PlaneGeometry(36, 36);
    this.floorUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uCrystalPos: { value: new THREE.Vector3(0.4, 0, 0) },
      uIOR: { value: this.iorCurrent },
      uDispersion: { value: this.dispersionCurrent },
      uRenderMode: { value: this.renderModeValue },
      uLightMix: { value: 0 },
      uPulse: { value: 0 },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    };

    this.floorMat = new THREE.ShaderMaterial({
      vertexShader: FLOOR_REFLECTION_SHADER.vertexShader,
      fragmentShader: FLOOR_REFLECTION_SHADER.fragmentShader,
      uniforms: this.floorUniforms,
      transparent: true,
      depthWrite: false,
      extensions: {
        derivatives: true,
      },
    });

    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.set(0, -1.68, -0.45);
    this.floorMesh.renderOrder = 2;
    this.scene.add(this.floorMesh);
  }

  /**
   * Stage 02 (Work): Sharp architectural 16:10 plates with 2K anisotropic Swiss typography.
   */
  _buildWorkTunnel() {
    this.workGroup = new THREE.Group();
    this.workGroup.visible = false;
    this.scene.add(this.workGroup);

    const cardGeo = new THREE.PlaneGeometry(4.24, 2.65, 36, 22);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.projects.forEach((project, idx) => {
      const accentHex = project.accentColor || '#FF441A';
      const secondaryHex = project.secondaryColor || '#2555FF';

      const uniforms = {
        uTexture: { value: null },
        uTime: { value: 0 },
        uVelocity: { value: 0 },
        uHover: { value: 0 },
        uFocus: { value: 0 },
        uActive: { value: 0 },
        uOpacity: { value: 0 },
        uVariant: { value: idx % 4 },
        uHasMedia: { value: 0.0 },
        uAccentColor: { value: new THREE.Color(accentHex) },
        uSecondaryColor: { value: new THREE.Color(secondaryHex) },
      };

      const texture = createWorkScreenOverlayTexture(
        project,
        idx,
        this.loadingManager,
        () => {
          uniforms.uHasMedia.value = 1.0;
        },
        maxAniso
      );
      uniforms.uTexture.value = texture;

      const mat = new THREE.ShaderMaterial({
        vertexShader: WORK_SCREEN_SHADER.vertexShader,
        fragmentShader: WORK_SCREEN_SHADER.fragmentShader,
        uniforms,
        transparent: true,
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(cardGeo, mat);
      const record = {
        index: idx,
        project,
        mesh,
        uniforms,
        texture,
        hoverCurrent: 0,
        activeCurrent: 0,
        accentA: new THREE.Color(accentHex),
        accentB: new THREE.Color(secondaryHex),
      };

      mesh.userData.workCard = record;
      this.workCards.push(record);
      this.workMeshes.push(mesh);
      this.workGroup.add(mesh);
    });
  }

  /**
   * Stage 04 & 05: Restrained architectural drafting coordinate lattice.
   */
  _buildKilnShelfChamber() {
    this.chamberGroup = new THREE.Group();
    this.chamberGroup.visible = false;
    this.scene.add(this.chamberGroup);

    const vertices = [];
    const pushLine = (x1, y1, z1, x2, y2, z2) => {
      vertices.push(x1, y1, z1, x2, y2, z2);
    };

    const halfW = 8.4;
    const shelfYs = [-3.6, -1.8, 0.0, 1.8, 3.6];
    const zNear = 2.0;
    const zFar = -22.0;

    for (let z = zNear; z >= zFar; z -= 2.8) {
      shelfYs.forEach((y) => {
        pushLine(-halfW, y, z, halfW, y, z);
      });
      for (let r = 0; r < shelfYs.length - 1; r++) {
        const y0 = shelfYs[r];
        const y1 = shelfYs[r + 1];
        const xOffset = r % 2 === 0 ? 0 : 2.1;
        for (let x = -halfW + xOffset; x <= halfW; x += 4.2) {
          pushLine(x, y0, z, x, y1, z);
        }
      }
    }

    shelfYs.forEach((y) => {
      pushLine(-halfW, y, zNear, -halfW, y, zFar);
      pushLine(halfW, y, zNear, halfW, y, zFar);
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));

    this.chamberUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uBaseColor: { value: new THREE.Color('#F4F1EA') },
      uEmberColor: { value: new THREE.Color('#FF441A') },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: KILN_SHELF_SHADER.vertexShader,
      fragmentShader: KILN_SHELF_SHADER.fragmentShader,
      uniforms: this.chamberUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.chamberLines = new THREE.LineSegments(geo, mat);
    this.chamberGroup.add(this.chamberLines);
  }

  _buildAmbientDust() {
    const count = this.isMobile ? 36 : 72;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const bone = new THREE.Color('#F4F1EA');
    const ember = new THREE.Color('#FF441A');

    let seed = 51923;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      positions[i3] = (rand() - 0.5) * 22;
      positions[i3 + 1] = (rand() - 0.5) * 12;
      positions[i3 + 2] = (rand() - 0.5) * 16 - 4;

      const c = i % 5 === 0 ? ember : bone;
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.particlesMat = new THREE.PointsMaterial({
      size: 0.032,
      vertexColors: true,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.particles = new THREE.Points(geo, this.particlesMat);
    this.particles.visible = !this.isLiteMode;
    this.scene.add(this.particles);
  }

  _buildCursorHeatPass() {
    this.heatUniforms = {
      uTime: { value: 0 },
      uResolution: { value: this._drawingBufSize.clone() },
      uTrail: { value: this.heatTrail },
      uStrength: { value: 0 },
      uLightMix: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: CURSOR_HEAT_SHADER.vertexShader,
      fragmentShader: CURSOR_HEAT_SHADER.fragmentShader,
      uniforms: this.heatUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.heatQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.heatQuad.frustumCulled = false;
    this.heatQuad.renderOrder = 80;
    this.heatQuad.visible = !this.isMobile && !this.prefersReducedMotion && !this.isLiteMode;
    this.scene.add(this.heatQuad);
  }

  _buildIntroAperture() {
    this.introUniforms = {
      uTime: { value: 0 },
      uProgress: { value: this.introCharge },
      uBurst: { value: this.introBurst },
      uOpacity: { value: 1.0 },
      uResolution: { value: this._drawingBufSize.clone() },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: KILN_APERTURE_SHADER.vertexShader,
      fragmentShader: KILN_APERTURE_SHADER.fragmentShader,
      uniforms: this.introUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    this.introMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.introMesh.frustumCulled = false;
    this.introMesh.renderOrder = 100;
    this.introMesh.visible = this.introState !== 'done';
    this.scene.add(this.introMesh);
  }

  /* ==========================================================================
     PUBLIC PIPELINE & INSPECTOR CONTROL API
     ========================================================================== */

  /**
   * Switches the active GPU shader pass live: 'wire' | 'flat' | 'lit' | 'final'.
   *
   * @param {'wire' | 'flat' | 'lit' | 'final'} modeKey
   */
  setRenderMode(modeKey) {
    if (!(modeKey in RENDER_MODES)) return;
    this.renderModeKey = modeKey;
    this.renderModeValue = RENDER_MODES[modeKey];
    this.brandPulse = 0.65;
    if (this.crystalUniforms) {
      this.crystalUniforms.uRenderMode.value = this.renderModeValue;
    }
    if (this.floorUniforms) {
      this.floorUniforms.uRenderMode.value = this.renderModeValue;
    }
    this.onTelemetry(this.getTelemetry());
  }

  /**
   * Updates live optical GLSL uniforms smoothly from the Hero Inspector sliders.
   *
   * @param {{ ior?: number, dispersion?: number }} next
   */
  setUniforms({ ior, dispersion } = {}) {
    if (typeof ior === 'number' && !Number.isNaN(ior)) {
      this.iorTarget = clamp(ior, 1.05, 2.2);
    }
    if (typeof dispersion === 'number' && !Number.isNaN(dispersion)) {
      this.dispersionTarget = clamp(dispersion, 0.0, 0.6);
    }
  }

  /**
   * Resets optical shader uniforms, pipeline pass, and hero orbit inertia.
   */
  resetShaderControls() {
    this.setRenderMode(DEFAULT_SHADER_UNIFORMS.mode);
    this.iorTarget = DEFAULT_SHADER_UNIFORMS.ior;
    this.dispersionTarget = DEFAULT_SHADER_UNIFORMS.dispersion;
    this.orbitVelX = 0;
    this.orbitVelY = 0;
    this.orbitRotX = 0.08;
    this.orbitRotY = 0.25;
    this.brandPulse = 0.8;
  }

  /**
   * Returns the live running GLSL fragment shader source for the `</>` modal.
   *
   * @returns {string}
   */
  getFragmentShaderSource() {
    return OPTICAL_CRYSTAL_SHADER.fragmentShader.trim();
  }

  /**
   * Returns honest, live WebGL renderer metrics.
   */
  getTelemetry() {
    return {
      tris: this.triangleCount,
      drawCalls: this.lastDrawCalls,
      fps: this.currentFps,
      gpu: this.gpuLabel,
      renderMode: this.renderModeKey,
      ior: this.iorTarget,
      dispersion: this.dispersionTarget,
    };
  }

  triggerPulse() {
    this.brandPulse = 1.0;
  }

  setOverlayPaused(paused) {
    this.isOverlayPaused = Boolean(paused);
    this.overlayFrameCounter = 0;
  }

  skipIntro() {
    if (this.introState === 'done') return;
    this.introState = 'done';
    this.introCharge = 1;
    this.introBurst = 1;
    if (this.introMesh) this.introMesh.visible = false;
    if (this.camera) {
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
    }
    try {
      sessionStorage.setItem(SESSION_FIRED_KEY, '1');
    } catch (_) {}

    this.onIntroProgress(100, 1240, 'Pipeline Ready');
    if (!this.introCompleteFired) {
      this.introCompleteFired = true;
      this.onIntroComplete();
    }
  }

  /* ==========================================================================
     STAGE 00 BOOT, PERFORMANCE MONITOR & 3D VERTEX CALLOUT PROJECTION
     ========================================================================== */

  _updateIntro(dt) {
    if (this.introState === 'done') return;

    if (this.introState === 'charging') {
      const targetLoad = Math.max(0.3, this.assetLoadProgress);
      const step = dt * 0.92;
      this.introCharge = clamp(Math.min(targetLoad, this.introCharge + step), 0, 1);

      const eased = Math.pow(this.introCharge, 0.88);
      const pct = Math.min(100, Math.round(eased * 100));
      const tempC = Math.round(lerp(24, 1240, eased));

      let stageText = 'Compiling vertex mesh';
      if (tempC >= 1050) stageText = 'Locking FBO refraction';
      else if (tempC >= 680) stageText = 'Calibrating dispersion';
      else if (tempC >= 320) stageText = 'Linking GLSL passes';

      this.onIntroProgress(pct, tempC, stageText);

      if (this.introCharge >= 0.999 && this.assetLoadProgress >= 0.99) {
        this.introState = 'bursting';
      }
    } else if (this.introState === 'bursting') {
      this.introBurst = clamp(this.introBurst + dt * 1.65, 0, 1);

      const easeOut = 1 - Math.pow(1 - this.introBurst, 3);
      const nextFov = lerp(68, 42, easeOut);
      if (Math.abs(this.camera.fov - nextFov) > 0.04) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }

      if (!this.introCompleteFired && this.introBurst >= 0.45) {
        this.introCompleteFired = true;
        try {
          sessionStorage.setItem(SESSION_FIRED_KEY, '1');
        } catch (_) {}
        this.onIntroComplete();
      }

      if (this.introBurst >= 1) {
        this.introState = 'done';
        this.introMesh.visible = false;
        this.camera.fov = 42;
        this.camera.updateProjectionMatrix();
      }
    }

    if (this.introUniforms) {
      this.introUniforms.uTime.value = this.elapsed;
      this.introUniforms.uProgress.value = this.introCharge;
      this.introUniforms.uBurst.value = this.introBurst;
      this.introUniforms.uPointer.value.copy(this.pointerUVSmooth);
    }
  }

  _computeFiringTemperature(p) {
    if (p < 0.18) return Math.round(lerp(180, 420, p / 0.18));
    if (p < 0.54) return Math.round(lerp(420, 940, (p - 0.18) / 0.36));
    if (p < 0.72) return Math.round(lerp(940, 1140, (p - 0.54) / 0.18));
    if (p < 0.88) return Math.round(lerp(1140, 1240, (p - 0.72) / 0.16));
    return Math.round(lerp(1240, 320, (p - 0.88) / 0.12));
  }

  _monitorPerformance(dt) {
    if (dt <= 0.0001) return;
    const instantFps = clamp(1 / dt, 10, 144);
    this.fpsSamples.push(instantFps);
    if (this.fpsSamples.length > 30) this.fpsSamples.shift();
    const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    this.currentFps = Number(avg.toFixed(1));

    if (!this.qualityDegraded && avg < 34) {
      this.lowFpsDuration += dt;
      if (this.lowFpsDuration > 1.8) {
        this.qualityDegraded = true;
        if (this.heatQuad) this.heatQuad.visible = false;
        if (this.particles) this.particles.visible = false;
        const maxDpr = this.isLiteMode ? 1.0 : 1.2;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        this.renderer.getDrawingBufferSize(this._drawingBufSize);
        this._syncResolutionUniforms();
      }
    } else {
      this.lowFpsDuration = Math.max(0, this.lowFpsDuration - dt * 0.5);
    }
  }

  /**
   * Projects 3 view-aligned silhouette anchor points around the hero crystal
   * through the live Three.js camera matrix into CSS pixel space so leader
   * lines stay pinned to the glass edge and always extend into clean negative space.
   */
  _emitCalloutProjections(visibility) {
    if (!this.crystalPivot || !this.camera) return;

    const isVisible = visibility > 0.45 && !this.isMobile && this.introState === 'done';
    if (!isVisible) {
      this.onCalloutsUpdate({ visible: false, points: [], vw: this.vw, vh: this.vh });
      return;
    }

    this.crystalPivot.updateWorldMatrix(true, false);
    const basePos = this.crystalPivot.position;
    const s = this.crystalPivot.scale.x;
    const breatheX = Math.sin(this.orbitRotY * 0.8) * 0.03 * s;
    const breatheY = Math.sin(this.orbitRotX * 1.2) * 0.04 * s;

    const points = this._calloutSilhouetteOffsets.map((offset, idx) => {
      const sign = idx === 1 ? 1 : -1;
      this._projVec.set(
        basePos.x + offset.x * s + breatheX * sign,
        basePos.y + offset.y * s + breatheY,
        basePos.z + offset.z * s
      );
      this._projVec.project(this.camera);
      return {
        x: (this._projVec.x * 0.5 + 0.5) * this.vw,
        y: (-this._projVec.y * 0.5 + 0.5) * this.vh,
      };
    });

    // Project crystal center as reference for elbow clearance
    this._projVec.copy(basePos).project(this.camera);
    const center = {
      x: (this._projVec.x * 0.5 + 0.5) * this.vw,
      y: (-this._projVec.y * 0.5 + 0.5) * this.vh,
    };

    this.onCalloutsUpdate({
      visible: true,
      opacity: clamp((visibility - 0.45) / 0.55, 0, 1),
      points,
      center,
      vw: this.vw,
      vh: this.vh,
    });
  }

  /* ==========================================================================
     MAIN 60FPS FRAME UPDATE & DUAL-PASS FBO REFRACTION RENDER
     ========================================================================== */

  update(dtSeconds, scrollState = { progress: 0, velocity: 0 }) {
    if (!this.isAvailable) {
      return {
        lightMix: 0,
        portalFlash: 0,
        temperature: 180,
        focusedProject: null,
        fps: 60,
      };
    }

    if (this.isOverlayPaused) {
      this.overlayFrameCounter++;
      if (this.overlayFrameCounter % 4 !== 0) {
        return {
          lightMix: this.lightMix,
          portalFlash: this.portalFlash,
          temperature: this.temperatureC,
          focusedProject:
            this.focusedProjectIndex >= 0
              ? this.workCards[this.focusedProjectIndex]?.project || null
              : null,
          fps: this.currentFps,
        };
      }
    }

    const dt = clamp(Number(dtSeconds) || 0.016, 0.001, 0.05);
    const p = clamp(scrollState.progress || 0, 0, 1);
    const vel = clamp(scrollState.velocity || 0, -2.0, 2.0);
    this.elapsed += dt;
    this.brandPulse *= Math.pow(0.06, dt);

    // Smoothly damp optical uniforms so slider scrubs feel weighted and tactile
    const uniAlpha = 1 - Math.exp(-14 * dt);
    this.iorCurrent = lerp(this.iorCurrent, this.iorTarget, uniAlpha);
    this.dispersionCurrent = lerp(this.dispersionCurrent, this.dispersionTarget, uniAlpha);

    this._monitorPerformance(dt);

    const ptrAlpha = 1 - Math.exp(-9.0 * dt);
    this.pointerUVSmooth.lerp(this.pointerUV, ptrAlpha);
    this.pointerCentered.set(
      (this.pointerUVSmooth.x - 0.5) * 2,
      (this.pointerUVSmooth.y - 0.5) * 2
    );

    // Subtle pointer shimmer (skipped when idle > 500ms or in Lite mode)
    if (this.heatQuad) {
      const isIdle =
        this.isLiteMode ||
        this.isMobile ||
        this.prefersReducedMotion ||
        this.qualityDegraded ||
        performance.now() - this.lastPointerMoveTime > 500;
      if (isIdle) {
        this.heatQuad.visible = false;
        this.heatStrength = 0;
        if (this.heatUniforms) this.heatUniforms.uStrength.value = 0;
      } else {
        this.heatQuad.visible = true;
        this.heatTrail[0].lerp(this.pointerUV, 0.42);
        for (let i = 1; i < this.heatTrail.length; i++) {
          this.heatTrail[i].lerp(this.heatTrail[i - 1], 0.34);
        }
        this.pointerMovedRecently = Math.max(0, this.pointerMovedRecently - dt * 1.6);
        const targetHeat = this.isPointerBlocked ? 0.06 : clamp(this.pointerMovedRecently, 0, 1);
        this.heatStrength = lerp(this.heatStrength, targetHeat, 1 - Math.exp(-7 * dt));
        this.heatUniforms.uTime.value = this.elapsed;
        this.heatUniforms.uStrength.value = this.heatStrength;
        this.heatUniforms.uLightMix.value = this.lightMix;
      }
    }

    // 1. Stage 00 Optical Calibration Boot
    this._updateIntro(dt);

    // 2. Firing Curve Temperature & Stage Envelopes
    const nextTemp = this._computeFiringTemperature(p);
    if (nextTemp !== this.temperatureC) {
      this.temperatureC = nextTemp;
      this.onTemperatureChange(nextTemp);
    }
    const normalizedHeat = clamp((this.temperatureC - 180) / (1240 - 180), 0, 1);

    const heroPresence = 1 - smoothstep(0.10, 0.175, p);
    this.heroPresence = heroPresence;
    document.body.classList.toggle(
      'is-hero-draggable',
      heroPresence > 0.5 && !this.isPointerBlocked && !this.isMobile
    );

    const workPresence = smoothstep(0.175, 0.22, p) * (1 - smoothstep(0.50, 0.55, p));

    // Crisp white-bone optical wipes entering & exiting Stage 03 Vision
    const entryFlash = Math.exp(-Math.pow((p - 0.558) / 0.017, 2));
    const exitFlash = Math.exp(-Math.pow((p - 0.718) / 0.016, 2));
    this.portalFlash = Math.max(entryFlash, exitFlash);

    const enterLight = smoothstep(0.550, 0.568, p);
    const exitLight = 1 - smoothstep(0.708, 0.728, p);
    const lightMix = clamp(enterLight * exitLight, 0, 1);
    this.lightMix = lightMix;

    const nextIsLight = lightMix > 0.5;
    if (nextIsLight !== this.isLightTheme) {
      this.isLightTheme = nextIsLight;
      this.onThemeChange(nextIsLight);
    }

    const visionPresence = smoothstep(0.555, 0.585, p) * (1 - smoothstep(0.70, 0.728, p));
    const chamberPresence = smoothstep(0.712, 0.75, p);
    const unloadPresence = smoothstep(0.88, 0.94, p);

    // 3. Camera Rig
    const motionMul = this.prefersReducedMotion ? 0.0 : 1.0;
    const camX = this.pointerCentered.x * (0.34 - lightMix * 0.14) * motionMul;
    const camY = 0.12 + (-this.pointerCentered.y * 0.18 + Math.sin(this.elapsed * 0.5) * 0.025) * motionMul;
    const camZ = lerp(7.2, 6.9, workPresence) - chamberPresence * 0.45;

    this.camera.position.x = lerp(this.camera.position.x, camX, 1 - Math.exp(-6 * dt));
    this.camera.position.y = lerp(this.camera.position.y, camY, 1 - Math.exp(-6 * dt));
    this.camera.position.z = lerp(this.camera.position.z, camZ, 1 - Math.exp(-5 * dt));

    this._camLookTarget.set(
      this.pointerCentered.x * 0.10 * motionMul,
      -this.pointerCentered.y * 0.05 * motionMul,
      -1.8
    );
    this.camera.lookAt(this._camLookTarget);
    this.camera.rotation.z = -vel * 0.010 * workPresence * motionMul;

    // 4. Sculpted Optical Crystal Choreography (Stages 01, 03 & 05)
    const crystalWeight = Math.max(heroPresence, visionPresence, unloadPresence * 0.92);
    this.crystalStageGroup.visible = crystalWeight > 0.006;

    // Grounded perspective floor visible cleanly in Stage 01 Hero
    this.floorMesh.visible = heroPresence > 0.01;
    if (this.floorMesh.visible) {
      this.floorMesh.position.y = this.isMobile ? -1.26 : -1.68;
      this.floorUniforms.uTime.value = this.elapsed;
      this.floorUniforms.uOpacity.value = heroPresence;
      this.floorUniforms.uIOR.value = this.iorCurrent;
      this.floorUniforms.uDispersion.value = this.dispersionCurrent;
      this.floorUniforms.uLightMix.value = lightMix;
      this.floorUniforms.uPulse.value = this.brandPulse;
      this.floorUniforms.uPointer.value.copy(this.pointerUVSmooth);
    }

    if (this.crystalStageGroup.visible) {
      // Position crystal cleanly inside open viewport aperture for each stage
      let targetX = this.isMobile ? 0 : 0.36;
      let targetY = 0.06 + Math.sin(this.elapsed * 0.75) * 0.038 * motionMul;
      let targetZ = 0.25;
      let targetScale = this.isMobile ? 0.72 : 0.96;

      if (visionPresence > 0.05) {
        // Stage 03 Vision: Dead-center between left manifesto and right facts with clean margin
        targetX = 0;
        targetY = 0.04 + Math.sin(this.elapsed * 0.65) * 0.035 * motionMul;
        targetZ = lerp(-2.2, 0.15, visionPresence);
        targetScale = lerp(0.60, 0.78, visionPresence);
      } else if (unloadPresence > 0.05) {
        // Stage 05 Commission Sheet: Poised calmly on the right margin
        targetX = this.isMobile ? 0 : lerp(1.6, 2.95, unloadPresence);
        targetY = 0.08 + Math.sin(this.elapsed * 0.6) * 0.035 * motionMul;
        targetZ = lerp(-4.5, -1.6, unloadPresence);
        targetScale = lerp(0.62, 0.82, unloadPresence);
      } else {
        // Stage 01 Hero -> pulls gently back into depth as user scrolls to Work
        targetZ = lerp(-3.6, 0.28, heroPresence);
        targetScale = lerp(0.74, this.isMobile ? 0.72 : 0.96, heroPresence) + this.brandPulse * 0.03;
      }

      this.crystalPivot.position.x = lerp(this.crystalPivot.position.x, targetX, 1 - Math.exp(-8 * dt));
      this.crystalPivot.position.y = targetY;
      this.crystalPivot.position.z = lerp(this.crystalPivot.position.z, targetZ, 1 - Math.exp(-8 * dt));
      this.crystalPivot.scale.setScalar(targetScale);

      // Update floor caustic anchor to stay locked straight beneath the crystal base
      if (this.floorMesh.visible) {
        this._worldCrystalPos.copy(this.crystalPivot.position);
        this.floorUniforms.uCrystalPos.value.copy(this._worldCrystalPos);
      }

      // Drag-to-orbit inertia + gentle ambient studio turntable
      if (!this.isDraggingHero) {
        this.orbitVelY *= Math.pow(0.035, dt);
        this.orbitVelX *= Math.pow(0.035, dt);
        const idleSpin = this.prefersReducedMotion ? 0.03 : 0.22 + this.brandPulse * 0.9;
        this.orbitRotY += (idleSpin + this.orbitVelY) * dt;
        this.orbitRotX = lerp(
          this.orbitRotX + this.orbitVelX * dt,
          0.08 + this.pointerCentered.y * 0.16 * motionMul,
          1 - Math.exp(-2.8 * dt)
        );
      }

      this.crystalPivot.rotation.y = this.orbitRotY;
      this.crystalPivot.rotation.x = clamp(this.orbitRotX, -0.75, 0.75);
      this.crystalPivot.rotation.z = lerp(
        this.crystalPivot.rotation.z,
        -0.05 - this.pointerCentered.x * 0.12 * motionMul,
        1 - Math.exp(-5 * dt)
      );

      // During Stage 00 Boot, briefly showcase Wire -> Flat -> Final pipeline reveal
      let effectiveMode = this.renderModeValue;
      if (this.introState === 'charging') {
        effectiveMode = this.introCharge < 0.45 ? 0 : this.introCharge < 0.8 ? 1 : 3;
      }

      this.crystalUniforms.uTime.value = this.elapsed;
      this.crystalUniforms.uRenderMode.value = effectiveMode;
      this.crystalUniforms.uIOR.value = this.iorCurrent;
      this.crystalUniforms.uDispersion.value = this.dispersionCurrent;
      this.crystalUniforms.uPulse.value = this.brandPulse;
      this.crystalUniforms.uOpacity.value = clamp(crystalWeight, 0, 1);
      this.crystalUniforms.uVelocity.value = vel * motionMul;
      this.crystalUniforms.uLightMix.value = lightMix;
      this.crystalUniforms.uPointer.value.copy(this.pointerUVSmooth);

      if (this.floorMesh.visible) {
        this.floorUniforms.uRenderMode.value = effectiveMode;
      }

      // Ultra-minimal architectural datum hairline visible only in Stage 03 Vision
      this.visionArcMesh.visible = visionPresence > 0.05;
      if (this.visionArcMesh.visible) {
        this.visionArcMesh.position.copy(this.crystalPivot.position);
        this.visionArcMesh.scale.setScalar(targetScale);
        this.visionArcMesh.rotation.z -= dt * (this.prefersReducedMotion ? 0.02 : 0.12);
        this.visionArcMat.opacity = visionPresence * 0.18;
      }
    }

    // 5. STAGE 02 (WORK) — Sharp Architectural 16:10 Gallery Tunnel
    // Lifted vertically so the full 16:10 plate & bottom caption clear the Work Dock cleanly
    this.workGroup.visible = workPresence > 0.005;
    let focusedProject = null;
    if (this.workGroup.visible && this.workCards.length > 0) {
      const tunnelT = clamp((p - 0.205) / (0.505 - 0.205), 0, 1);
      const totalCards = this.workCards.length;
      const trackCursor = tunnelT * Math.max(1, totalCards - 1);
      const tunnelFit = clamp(this.camera.aspect / 1.68, 0.78, 1.0);

      let bestFocus = -1;
      let bestIdx = 0;

      for (let i = 0; i < totalCards; i++) {
        const card = this.workCards[i];
        const delta = i - trackCursor;
        const absDelta = Math.abs(delta);

        const x = delta * (4.65 * tunnelFit);
        const y = 0.62 + Math.sin(delta * 0.85) * 0.08;
        const z = 0.15 - absDelta * absDelta * 1.25 - (1 - workPresence) * 4.0;

        card.mesh.position.set(x, y, z);
        card.mesh.rotation.y = clamp(-delta * 0.26, -0.72, 0.72);
        card.mesh.rotation.z = clamp(-vel * 0.020 * motionMul, -0.06, 0.06);

        const focus = clamp(1 - absDelta * 0.88, 0, 1);
        if (focus > bestFocus) {
          bestFocus = focus;
          bestIdx = i;
        }

        const targetHover = this.hoveredCard === card ? 1 : 0;
        card.hoverCurrent += (targetHover - card.hoverCurrent) * (1 - Math.exp(-10 * dt));

        card.uniforms.uTime.value = this.elapsed;
        card.uniforms.uVelocity.value = vel * motionMul;
        card.uniforms.uHover.value = card.hoverCurrent;
        card.uniforms.uFocus.value = focus;
        card.uniforms.uOpacity.value = clamp(workPresence * (1.18 - absDelta * 0.44), 0, 1);
        card.mesh.visible = absDelta < 2.4;
      }

      for (let i = 0; i < totalCards; i++) {
        const card = this.workCards[i];
        const isBest = i === bestIdx ? 1 : 0;
        card.activeCurrent += (isBest - card.activeCurrent) * (1 - Math.exp(-11 * dt));
        card.uniforms.uActive.value = card.activeCurrent;

        const scale =
          (0.84 + card.activeCurrent * 0.08 + card.hoverCurrent * 0.025) *
          (0.88 + workPresence * 0.12) *
          tunnelFit;
        card.mesh.scale.setScalar(scale);
      }

      const activeCard = this.workCards[bestIdx];
      if (activeCard) {
        focusedProject = activeCard.project;
        this._colorTargetA.copy(activeCard.accentA);
        this._colorTargetB.copy(activeCard.accentB);

        if (bestIdx !== this.focusedProjectIndex) {
          this.focusedProjectIndex = bestIdx;
          this.onFocusProjectChange(activeCard.project, bestIdx);
        }
      }

      this._updateWorkRaycast();
    } else {
      this._colorTargetA.copy(this._defaultColorA);
      this._colorTargetB.copy(this._defaultColorB);

      if (this.hoveredCard) {
        this.hoveredCard = null;
        this.canvasEl.style.cursor = '';
        this.onHoverProject(null);
      }
      if (this.focusedProjectIndex !== -1) {
        this.focusedProjectIndex = -1;
        this.onFocusProjectChange(null, -1);
      }
    }

    // 6. STAGE 04 & 05 — Restrained Architectural Drafting Lattice
    this.chamberGroup.visible = chamberPresence > 0.005;
    if (this.chamberGroup.visible) {
      const shelfGlide = ((p - 0.71) * 9.0 + this.elapsed * 0.14 * motionMul) % 2.8;
      this.chamberLines.position.z = shelfGlide;
      this.chamberUniforms.uTime.value = this.elapsed;
      this.chamberUniforms.uOpacity.value = chamberPresence * (1.0 - unloadPresence * 0.35);
    }

    // 7. OKLCH Backdrop & Ambient Dust
    const colorAlpha = 1 - Math.exp(-3.6 * dt);
    this._colorCurrentA.lerp(this._colorTargetA, colorAlpha);
    this._colorCurrentB.lerp(this._colorTargetB, colorAlpha);

    this.backdropUniforms.uTime.value = this.elapsed;
    this.backdropUniforms.uScroll.value = p;
    this.backdropUniforms.uLightMix.value = lightMix;
    this.backdropUniforms.uPortalFlash.value = this.portalFlash;
    this.backdropUniforms.uTemperature.value = normalizedHeat;
    this.backdropUniforms.uAccentA.value.copy(this._colorCurrentA);
    this.backdropUniforms.uAccentB.value.copy(this._colorCurrentB);
    this.backdropUniforms.uPointer.value.copy(this.pointerUVSmooth);

    if (this.particles) {
      if (this.isLiteMode || this.qualityDegraded) {
        this.particles.visible = false;
      } else {
        this.particles.visible = true;
        this.particles.rotation.y = this.elapsed * 0.014 * motionMul + p * 0.35;
        this.particles.position.y = ((this.elapsed * 0.08 * motionMul) % 2.5) - 1.25;
        this.particlesMat.opacity = lerp(0.24, 0.0, lightMix);
      }
    }

    // 8. Dual-Pass FBO Refraction Render (Skipped in Lite mode and non-Final modes)
    const crystalVisible = this.crystalStageGroup.visible;
    const renderMode = Math.round(this.crystalUniforms.uRenderMode.value);

    if (!this.isLiteMode && crystalVisible && renderMode === 3 && this.refractionRT) {
      const prevIntroVis = this.introMesh.visible;
      const prevHeatVis = this.heatQuad.visible;

      this.crystalMesh.visible = false;
      this.introMesh.visible = false;
      this.heatQuad.visible = false;

      this.renderer.setRenderTarget(this.refractionRT);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);

      this.crystalMesh.visible = true;
      this.introMesh.visible = prevIntroVis;
      this.heatQuad.visible = prevHeatVis;
      this.crystalUniforms.uHasBackbuffer.value = 1.0;
    }

    this.renderer.render(this.scene, this.camera);
    this.lastDrawCalls = Math.max(1, this.renderer.info.render.calls);

    // 9. Update 3D-Projected Vertex Callouts & Periodic Telemetry Broadcast
    this._emitCalloutProjections(heroPresence);

    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.25) {
      this.telemetryTimer = 0;
      this.onTelemetry(this.getTelemetry());
    }

    return {
      lightMix,
      portalFlash: this.portalFlash,
      temperature: this.temperatureC,
      focusedProject,
      fps: this.currentFps,
    };
  }

  /* ==========================================================================
     POINTER EVENTS: STAGE 01 DRAG-TO-ORBIT & STAGE 02 RAYCAST INSPECT
     ========================================================================== */

  _updateWorkRaycast() {
    if (this.isPointerBlocked) {
      if (this.hoveredCard) {
        this.hoveredCard = null;
        this.canvasEl.style.cursor = '';
        this.onHoverProject(null);
      }
      return;
    }

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.workMeshes, false);
    const hitCard =
      hits.length > 0 &&
      hits[0].object.visible &&
      hits[0].object.material.uniforms.uOpacity.value > 0.25
        ? hits[0].object.userData.workCard
        : null;

    if (hitCard !== this.hoveredCard) {
      this.hoveredCard = hitCard;
      this.canvasEl.style.cursor = hitCard ? 'pointer' : '';
      this.onHoverProject(hitCard ? hitCard.project : null);
    }
  }

  _bindEvents() {
    window.addEventListener('resize', this._handleResize);
    window.addEventListener('pointermove', this._handlePointerMove);
    window.addEventListener('pointerdown', this._handlePointerDown);
    window.addEventListener('pointerup', this._handlePointerUp);
    window.addEventListener('pointercancel', this._handlePointerUp);
  }

  _isTargetInteractiveDOM(target) {
    return Boolean(
      target &&
        typeof target.closest === 'function' &&
        target.closest(
          'button, input, textarea, a, label, [data-interactive], .cinema-hud, .shader-inspector, .pipeline-switcher, .inspector-modal.is-open, .dossier-panel.is-open, .kickoff-drawer.is-open, .trust-modal.is-open, .glsl-modal.is-open'
        )
    );
  }

  _onPointerMove(e) {
    this.pointerUV.x = clamp(e.clientX / Math.max(1, this.vw), 0, 1);
    this.pointerUV.y = clamp(1 - e.clientY / Math.max(1, this.vh), 0, 1);

    this.pointerNDC.x = (e.clientX / Math.max(1, this.vw)) * 2 - 1;
    this.pointerNDC.y = -(e.clientY / Math.max(1, this.vh)) * 2 + 1;
    this.pointerMovedRecently = 1.0;
    this.lastPointerMoveTime = performance.now();

    this.isPointerBlocked = this._isTargetInteractiveDOM(e.target);

    if (this.isDraggingHero) {
      const dx = e.clientX - this.orbitLastPointer.x;
      const dy = e.clientY - this.orbitLastPointer.y;
      this.orbitLastPointer.x = e.clientX;
      this.orbitLastPointer.y = e.clientY;

      this.orbitRotY += dx * 0.0085;
      this.orbitRotX = clamp(this.orbitRotX + dy * 0.0065, -0.75, 0.75);
      this.orbitVelY = clamp(dx * 0.16, -6.0, 6.0);
      this.orbitVelX = clamp(dy * 0.12, -4.0, 4.0);
    }
  }

  _onPointerDown(e) {
    if (e.button !== 0) return;
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;

    if (this._isTargetInteractiveDOM(e.target)) return;

    // Allow tactile drag-to-orbit on the optical crystal during Stage 01 Hero
    if (this.heroPresence > 0.5 && this.introState === 'done') {
      this.isDraggingHero = true;
      this.orbitLastPointer.x = e.clientX;
      this.orbitLastPointer.y = e.clientY;
      document.body.classList.add('is-hero-dragging');
    }
  }

  _onPointerUp(e) {
    if (this.isDraggingHero) {
      this.isDraggingHero = false;
      document.body.classList.remove('is-hero-dragging');
    }

    if (e.button !== 0 || !this.hoveredCard || this.isPointerBlocked) return;
    const moved = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (moved > 8) return;

    this.onSelectProject(this.hoveredCard.project);
  }

  _syncResolutionUniforms() {
    if (this.crystalUniforms) {
      this.crystalUniforms.uResolution.value.copy(this._drawingBufSize);
    }
    if (this.introUniforms) {
      this.introUniforms.uResolution.value.copy(this._drawingBufSize);
    }
    if (this.heatUniforms) {
      this.heatUniforms.uResolution.value.copy(this._drawingBufSize);
    }
  }

  _onResize() {
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.isMobile = this.vw <= 860;
    if (!this.isAvailable) return;

    const maxDpr = this.isLiteMode ? 1.0 : (window.innerWidth < 900 ? 1.25 : 1.5);
    const dprCap = this.qualityDegraded && !this.isLiteMode ? Math.min(maxDpr, 1.2) : maxDpr;
    this.camera.aspect = this.vw / Math.max(1, this.vh);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.setSize(this.vw, this.vh, false);
    this.renderer.getDrawingBufferSize(this._drawingBufSize);

    if (this.refractionRT) {
      this.refractionRT.setSize(
        Math.max(256, Math.floor(this._drawingBufSize.x * 0.5)),
        Math.max(144, Math.floor(this._drawingBufSize.y * 0.5))
      );
    }

    this._syncResolutionUniforms();
  }

  destroy() {
    window.removeEventListener('resize', this._handleResize);
    window.removeEventListener('pointermove', this._handlePointerMove);
    window.removeEventListener('pointerdown', this._handlePointerDown);
    window.removeEventListener('pointerup', this._handlePointerUp);
    window.removeEventListener('pointercancel', this._handlePointerUp);

    document.body.classList.remove('is-hero-draggable', 'is-hero-dragging');

    this.workCards.forEach((c) => {
      c.texture?.dispose();
      c.mesh?.material?.dispose();
    });
    this.crystalGeo?.dispose();
    this.crystalMat?.dispose();
    this.visionArcMesh?.geometry?.dispose();
    this.visionArcMat?.dispose();
    this.floorMesh?.geometry?.dispose();
    this.floorMat?.dispose();
    this.backdropMesh?.geometry?.dispose();
    this.backdropMesh?.material?.dispose();
    this.chamberLines?.geometry?.dispose();
    this.chamberLines?.material?.dispose();
    this.particles?.geometry?.dispose();
    this.particlesMat?.dispose();
    this.heatQuad?.geometry?.dispose();
    this.heatQuad?.material?.dispose();
    this.introMesh?.geometry?.dispose();
    this.introMesh?.material?.dispose();
    this.refractionRT?.dispose();
    this.renderer?.dispose();
    this.isAvailable = false;
  }
}