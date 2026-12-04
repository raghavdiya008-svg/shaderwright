import * as THREE from 'three';
import { CASE_CATALOG, type CaseItem } from '../data/cases';
import type { PerformanceTier } from '../perf/deviceTier';
import type { WorldPerfSample } from '../perf/PerfOverlay';
import { renderCasePlate, renderCasePlateDataUrl } from './plateRenderer';
import {
  SCREEN_VERT,
  SCREEN_FRAG,
  POST_VERT,
  POST_FRAG,
  OPTICAL_FIELD_VERT,
  OPTICAL_FIELD_FRAG,
  createObsidianFloorMaterial,
  type OpticalFieldUniforms,
  type TerrainShaderUniforms,
} from './shaders';
import {
  createCylindricalScreenGeometry,
  createApertureGlowTexture,
} from './geometry';

export interface HoverInfo {
  caseItem: CaseItem;
  x: number;
  y: number;
}

export type CameraPreset = 'FRONTAL' | 'HERO' | 'SANCTUARY';

export interface TelemetryData {
  scrollP: number;
  activeIndex: number;
  rotationDeg: number;
  spinVelocity: number;
  camAltitude: number;
  inRings: boolean;
  nearEnd: boolean;
}

export type SceneActiveTier = Exclude<PerformanceTier, 'fallback'>;

export interface WorldCallbacks {
  onTelemetry: (data: TelemetryData) => void;
  onHoverChange: (info: HoverInfo | null) => void;
  onSelectCardStart: (caseIndex: number) => void;
  onDollyArrived: (caseIndex: number) => void;
  onPlatesReady: (urls: string[]) => void;
  onSceneReady?: () => void;
  onPerfTierChange?: (nextTier: 'lite' | 'fallback', reason: string) => void;
  onContextStatus?: (status: 'lost' | 'restored') => void;
  onPerfSample?: (sample: WorldPerfSample) => void;
  tier?: SceneActiveTier;
  reducedMotion?: boolean;
  initialRotationDeg?: number;
  initialFocalCaseIndex?: number;
  playIntroInitially?: boolean;
  introState?: {
    seed: number;
    iris: number;
    raster: number;
    spinFactor: number;
    camPull: number;
  };
}

interface ScreenRecord {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  radius: number;
  width: number;
  dim: number;
  hover: number;
  active: number;
  dofBlur: number;
  pullIn: number;
  tiltX: number;
  tiltY: number;
  flip: number;
  stagger: number;
  hydrated: boolean;
  hydrationFade: number;
  ringIndex: number;
  caseIndex: number;
}

interface RingRecord {
  group: THREE.Group;
  screens: ScreenRecord[];
  panelGeo: THREE.BufferGeometry;
  edgesGeo: THREE.EdgesGeometry;
  baseY: number;
  radius: number;
  dir: 1 | -1;
  baseSpeed: number;
  angle: number;
  dragVelocity: number;
  isForeground: boolean;
}

interface RingSpec {
  count: number;
  radius: number;
  height: number;
  baseY: number;
  recline: number;
  dir: 1 | -1;
  baseSpeed: number;
  phaseOffset: number;
  isForeground: boolean;
}

// Tight concentric cylindrical amphitheater rings enlarged for full Hero aperture clearance & crisp Sanctuary 16:10 plates
const RING_SPECS: RingSpec[] = [
  { count: 8,  radius: 8.25,  height: 3.69, baseY: 3.05,  recline: 0.23, dir:  1, baseSpeed: 0.030, phaseOffset: 0.18, isForeground: false },
  { count: 9,  radius: 9.00,  height: 3.57, baseY: 6.85,  recline: 0.19, dir: -1, baseSpeed: 0.025, phaseOffset: 0.56, isForeground: false },
  { count: 9,  radius: 9.75,  height: 3.87, baseY: 10.75, recline: 0.15, dir:  1, baseSpeed: 0.022, phaseOffset: 0.92, isForeground: true },
  { count: 10, radius: 10.50, height: 3.75, baseY: 14.70, recline: 0.11, dir: -1, baseSpeed: 0.018, phaseOffset: 0.34, isForeground: true },
];

const HERO_FOV = 52;
const GALLERY_FOV = 64;
const DOLLY_FOV = 36;
const TOP_RING = RING_SPECS[RING_SPECS.length - 1];
const OUTER_TOP_R = TOP_RING.radius + 0.5 * TOP_RING.height * Math.sin(TOP_RING.recline);
const OUTER_TOP_Y = TOP_RING.baseY + 0.5 * TOP_RING.height * Math.cos(TOP_RING.recline);

const WHEEL_SENSITIVITY = 0.00026;
const FRICTION = 0.925;
const LERP_FACTOR = 0.085;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class WorldScene {
  private canvas: HTMLCanvasElement;
  private cb: WorldCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  // 2-Pass Screen-Space Refraction + Post-Processing Targets
  private sceneRT: THREE.WebGLRenderTarget | null = null;
  private postRT: THREE.WebGLRenderTarget | null = null;
  private dummyBgTex: THREE.DataTexture;
  private placeholderPlateTex: THREE.DataTexture;
  private plateCanvases = new Map<number, HTMLCanvasElement>();
  private plateTextures = new Set<THREE.Texture>();
  private plateUrls: string[] = [];
  private hydrateQueue: number[] = [];
  private hydrateRafId = 0;
  private maxAniso = 1;
  private firstFrameEmitted = false;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private postScene: THREE.Scene;
  private postCam: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;
  private resolutionVec = new THREE.Vector2(1440, 900);

  private floorMat: THREE.MeshStandardMaterial;
  private terrainUniforms: TerrainShaderUniforms;
  private opticalFieldMesh: THREE.Mesh;
  private opticalFieldMat: THREE.ShaderMaterial;
  private opticalFieldUniforms: OpticalFieldUniforms;
  private accretionMesh: THREE.Mesh;
  private accretionMat: THREE.MeshBasicMaterial;
  private apertureGlowMesh: THREE.Mesh;
  private apertureGlowMat: THREE.MeshBasicMaterial;
  private apertureGlowTex: THREE.CanvasTexture;
  private sunRimLight: THREE.DirectionalLight;
  private frontKeyLight: THREE.DirectionalLight;
  private backLight: THREE.PointLight;

  private rings: RingRecord[] = [];
  private screenRecordsByCase: ScreenRecord[] = [];
  private screenMeshes: THREE.Mesh[] = [];

  // Pointer & Raycasting
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(-99, -99);
  private pointerPx = { x: 0, y: 0 };
  private pointerPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private pointerWorld = new THREE.Vector3(0, 0, 0);
  private pointerParallax = { x: 0, y: 0 };
  private smoothCursorNdc = new THREE.Vector2(0, 0);
  private cursorActive = 0;
  private dragWeight = 0;
  private carouselAngularVel = 0;
  private carouselPhase = 0;
  private currentDpr = 1;
  private hoverLocalUv = { u: 0.5, v: 0.5 };

  private hoveredScreen: ScreenRecord | null = null;
  private draggingRingIndex = -1;
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragLastX = 0;
  private touchStartX = 0;
  private touchStartY = 0;

  // Asymmetric "One-Flick Return" Scroll & Momentum Inertia State Machine
  private viewState: 'HERO' | 'SANCTUARY' = 'HERO';
  private viewBlend = 0;
  private frontalTarget = 0;
  private frontalBlend = 0;
  private transitionActive = false;
  private transitionStartBlend = 0;
  private transitionTargetBlend = 0;
  private transitionElapsed = 0;
  private transitionDuration = 0.95;
  private cameraYawOffset = 0;
  private cameraYawVel = 0;
  private wheelScrollVel = 0;
  private wheelRotTarget = 0;
  private wheelRotCurrent = 0;
  private lastFocalCardIndex = 0;

  // Interactive Modes: View Switcher + Click-to-Dolly Focus
  private viewMode: 'orbit' | 'index' = 'orbit';
  private indexCollapse = 0;
  private focusedCaseIndex = -1;
  private keyboardSelectedCaseIndex = -1;
  private focusBlend = 0;
  private focusArrivedSent = false;
  private externalPaused = false;

  // Cinematic Intro & Return-to-Zero Controls
  private loadingManager: THREE.LoadingManager;
  private managerLoaded = false;
  private readyResolvers: Array<() => void> = [];
  private allPlatesHydrated = false;
  private platesReadyResolvers: Array<() => void> = [];
  private readyTimerIds = new Set<number>();
  private disposed = false;
  private isIntroPlaying = false;
  public introState = {
    seed: 1,
    iris: 1,
    raster: 1,
    spinFactor: 1,
    camPull: 1,
  };
  private returnState: {
    elapsed: number;
    duration: number;
    startBlend: number;
    startFrontal: number;
    startYaw: number;
    targetYaw: number;
    startRings: number[];
    targetRings: number[];
  } | null = null;
  private returnToZeroActive = false;

  private tier: SceneActiveTier = 'full';
  private usePostProcessing = true;
  private postMesh: THREE.Mesh | null = null;
  private floorGeo: THREE.BufferGeometry | null = null;
  private globalSpeedScale = 1;
  private aspect = 16 / 9;
  private reducedMotion = false;
  private isCanvasVisible = true;
  private isDocumentHidden = typeof document !== 'undefined' ? document.hidden : false;
  private contextLost = false;
  private isIdleSleeping = false;
  private needsRender = true;
  private lastActiveMotionNow = performance.now();
  private lastRenderNow = 0;
  private startupGraceUntil = performance.now() + 2200;
  private slowFrameAccumMs = 0;
  private warmupFramesRemaining = 5;
  private perfReportAt = 0;
  private activeFramesCount = 0;
  private activeFrameMsAccum = 0;
  private hydrateTimerId = 0;
  private intersectionObserver: IntersectionObserver | null = null;
  private motionMediaQuery: MediaQueryList | null = null;
  private compressedSupport: string[] = [];
  private lastTelemetryKey = '';
  private lastTelemetryScrollP = -1;
  private lastDataRot = '';
  private rafId = 0;
  private lastTime = performance.now();
  private startTime = performance.now();

  private tmpVecA = new THREE.Vector3();
  private tmpVecB = new THREE.Vector3();
  private tmpVecC = new THREE.Vector3();
  private tmpVecD = new THREE.Vector3();
  private tmpVecE = new THREE.Vector3();
  private tmpVecF = new THREE.Vector3();
  private tmpVecG = new THREE.Vector3();
  private tmpVecH = new THREE.Vector3();
  private tmpFieldCam = new THREE.Vector3();
  private tmpFieldLook = new THREE.Vector3();
  private tmpFieldToCam = new THREE.Vector3();
  private tmpFieldRight = new THREE.Vector3();
  private tmpFieldUp = new THREE.Vector3();
  private tmpFieldMat = new THREE.Matrix4();
  private tmpQuat = new THREE.Quaternion();

  constructor(canvas: HTMLCanvasElement, callbacks: WorldCallbacks) {
    this.canvas = canvas;
    this.cb = callbacks;
    this.tier = callbacks.tier ?? 'full';
    this.usePostProcessing = this.tier === 'full';
    this.reducedMotion = Boolean(
      callbacks.reducedMotion ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );

    const playIntro = Boolean(callbacks.playIntroInitially) && !this.reducedMotion;
    this.isIntroPlaying = playIntro;
    this.introState =
      callbacks.introState ??
      (playIntro
        ? { seed: 0, iris: 0, raster: 0, spinFactor: 0, camPull: 0 }
        : { seed: 1, iris: 1, raster: 1, spinFactor: 1, camPull: 1 });
    this.lastFocalCardIndex =
      typeof callbacks.initialFocalCaseIndex === 'number' ? callbacks.initialFocalCaseIndex : 4;

    this.loadingManager = new THREE.LoadingManager();
    this.loadingManager.onLoad = () => {
      this.managerLoaded = true;
      const pending = this.readyResolvers.splice(0, this.readyResolvers.length);
      pending.forEach((resolve) => resolve());
    };
    this.loadingManager.itemStart('shaderwright-scene-init');

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.tier === 'full',
      alpha: true,
      powerPreference: this.tier === 'lite' ? 'default' : 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = this.tier === 'full';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    const rawGl = this.renderer.getContext();
    const debugRendererInfo = rawGl.getExtension('WEBGL_debug_renderer_info');
    const unmaskedRenderer = debugRendererInfo
      ? String(rawGl.getParameter(debugRendererInfo.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    if (
      this.tier === 'full' &&
      /swiftshader|llvmpipe|software|microsoft basic render|warp|mesa offscreen/i.test(unmaskedRenderer)
    ) {
      this.tier = 'lite';
      this.usePostProcessing = false;
      this.renderer.shadowMap.enabled = false;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    }
    this.compressedSupport = [
      'WEBGL_compressed_texture_astc',
      'EXT_texture_compression_bptc',
      'WEBGL_compressed_texture_etc',
      'WEBGL_compressed_texture_s3tc',
    ].filter((ext) => Boolean(rawGl.getExtension(ext)));

    this.dummyBgTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.dummyBgTex.needsUpdate = true;
    this.placeholderPlateTex = new THREE.DataTexture(new Uint8Array([14, 16, 22, 255]), 1, 1);
    this.placeholderPlateTex.needsUpdate = true;

    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMat = new THREE.ShaderMaterial({
      uniforms: {
        uSceneTex: { value: this.dummyBgTex },
        uResolution: { value: this.resolutionVec },
        uTime: { value: 0 },
        uFocusT: { value: 0 },
      },
      vertexShader: POST_VERT,
      fragmentShader: POST_FRAG,
      transparent: false,
      blending: THREE.NoBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.postMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    this.postScene.add(this.postMesh);
    if (this.usePostProcessing) {
      this.initPostPipeline();
    }

    this.scene = new THREE.Scene();
    this.scene.background = null;
    this.scene.fog = new THREE.FogExp2(0x07080b, 0.018);

    this.camera = new THREE.PerspectiveCamera(HERO_FOV, 1, 0.1, 220);

    // Bake neutral studio specular reflection cubemap so obsidian ground reflects cards & softbox strips
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x07080b);
    const stripGeo = new THREE.TorusGeometry(13, 0.28, 12, 48);
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x3a3e48 });
    const stripTop = new THREE.Mesh(stripGeo, stripMat);
    stripTop.rotation.x = Math.PI * 0.5;
    stripTop.position.y = 7.5;
    envScene.add(stripTop);
    const stripMidMat = new THREE.MeshBasicMaterial({ color: 0x262932 });
    const stripMid = new THREE.Mesh(stripGeo, stripMidMat);
    stripMid.rotation.x = Math.PI * 0.5;
    stripMid.position.y = 4.2;
    envScene.add(stripMid);
    this.envTarget = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envTarget.texture;
    stripGeo.dispose();
    stripMat.dispose();
    stripMidMat.dispose();
    pmrem.dispose();

    // 1. Neutral obsidian studio lighting rig (zero cobalt blue)
    this.scene.add(new THREE.AmbientLight('#1f2229', 0.48));
    this.scene.add(new THREE.HemisphereLight('#c4c9d4', '#07080b', 0.60));

    this.sunRimLight = new THREE.DirectionalLight('#ffffff', 1.45);
    this.sunRimLight.position.set(2.4, 11.0, -5.0);
    this.sunRimLight.castShadow = true;
    this.sunRimLight.shadow.mapSize.width = 1024;
    this.sunRimLight.shadow.mapSize.height = 1024;
    this.sunRimLight.shadow.camera.near = 1;
    this.sunRimLight.shadow.camera.far = 28;
    this.sunRimLight.shadow.camera.left = -6;
    this.sunRimLight.shadow.camera.right = 6;
    this.sunRimLight.shadow.camera.top = 6;
    this.sunRimLight.shadow.camera.bottom = -6;
    this.sunRimLight.shadow.bias = -0.0005;
    this.scene.add(this.sunRimLight);

    this.frontKeyLight = new THREE.DirectionalLight('#f0f2f7', 1.75);
    this.frontKeyLight.position.set(-1.1, 4.2, 4.2);
    this.scene.add(this.frontKeyLight);

    this.backLight = new THREE.PointLight('#d4d8e2', 7, 22, 1.4);
    this.backLight.position.set(0, 4.0, -3.0);
    this.scene.add(this.backLight);

    // 2. High-metalness specular obsidian Sanctuary floor (dissolves cleanly into CSS vignette)
    this.terrainUniforms = {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uHeroGlow: { value: 1 },
      uSpinEnergy: { value: 0 },
      uPointerWorld: { value: this.pointerWorld },
      uBackDir: { value: new THREE.Vector2(0, -1) },
    };

    this.floorMat = createObsidianFloorMaterial(this.terrainUniforms);
    const floorGeo = new THREE.CircleGeometry(80, 96);
    this.floorGeo = floorGeo;
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    floorMesh.rotation.x = -Math.PI * 0.5;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    // 2b. Precision Optical Metrology Calibration Background (polar grid, phase interference & glass lens)
    this.opticalFieldUniforms = {
      u_resolution: { value: this.resolutionVec },
      u_mouse: { value: this.smoothCursorNdc },
      u_time: { value: 0 },
      u_is_dragging: { value: 0 },
      u_drag_weight: { value: 0 },
      u_carousel_velocity: { value: 0 },
      u_carousel_phase: { value: 0 },
      u_hero_factor: { value: 1.0 },
      u_cursor_active: { value: 0.0 },
      u_dpr: { value: 1.0 },
    };
    this.opticalFieldMat = new THREE.ShaderMaterial({
      uniforms: this.opticalFieldUniforms as unknown as Record<string, THREE.IUniform>,
      vertexShader: OPTICAL_FIELD_VERT,
      fragmentShader: OPTICAL_FIELD_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
    });
    this.opticalFieldMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      this.opticalFieldMat
    );
    this.opticalFieldMesh.renderOrder = -10;
    this.scene.add(this.opticalFieldMesh);

    // 3. Luminous Core Accretion Ring + Radial Aperture Glow Plane (pure CSS center DOM copy renders beneath)
    const innerRadius = RING_SPECS[0].radius;
    const accretionGeo = new THREE.TorusGeometry(innerRadius - 0.62, 0.025, 16, 128);
    this.accretionMat = new THREE.MeshBasicMaterial({
      color: 0x8a909c,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.accretionMesh = new THREE.Mesh(accretionGeo, this.accretionMat);
    this.accretionMesh.rotation.x = Math.PI * 0.5;
    this.accretionMesh.position.set(0, 2.02, 0);
    this.scene.add(this.accretionMesh);

    this.apertureGlowTex = createApertureGlowTexture();
    this.apertureGlowMat = new THREE.MeshBasicMaterial({
      map: this.apertureGlowTex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.apertureGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(16.8, 16.8), this.apertureGlowMat);
    this.apertureGlowMesh.rotation.x = -Math.PI * 0.5;
    this.apertureGlowMesh.position.set(0, 1.94, 0);
    this.scene.add(this.apertureGlowMesh);

    // 4. 4 stepped curved rings x (8, 9, 9, 10) screens = 36 refractive physical cards
    // Instantiate geometry immediately using lightweight placeholder textures so DOM hero never stalls;
    // bespoke 1024x640 plates hydrate incrementally across animation frames.
    this.plateUrls = new Array(CASE_CATALOG.length).fill('');
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    let cursor = 0;

    RING_SPECS.forEach((spec, ringIndex) => {
      const arcSpan = (Math.PI * 2) / spec.count;
      const panelArc = arcSpan * 0.91;
      const cardWidth = spec.radius * panelArc;
      const cardAspect = cardWidth / spec.height;
      const panelGeo = createCylindricalScreenGeometry(
        spec.radius,
        panelArc,
        spec.height,
        spec.recline,
        24,
        6
      );
      const edgesGeometry = new THREE.EdgesGeometry(panelGeo, 30);

      const group = new THREE.Group();
      group.position.y = spec.baseY;
      this.scene.add(group);

      const screens: ScreenRecord[] = [];
      for (let i = 0; i < spec.count; i++) {
        const caseIndex = cursor++;

        const mat = new THREE.ShaderMaterial({
          vertexShader: SCREEN_VERT,
          fragmentShader: SCREEN_FRAG,
          uniforms: {
            uMap: { value: this.placeholderPlateTex },
            uBgSceneTex: {
              value:
                this.usePostProcessing && spec.isForeground && this.sceneRT
                  ? this.sceneRT.texture
                  : this.dummyBgTex,
            },
            uResolution: { value: this.resolutionVec },
            uAlpha: { value: playIntro ? 0 : 1 },
            uReveal: { value: playIntro ? 0 : 1 },
            uDim: { value: 0 },
            uHover: { value: 0 },
            uActive: { value: 0 },
            uTime: { value: 0 },
            uDofBlur: { value: 0 },
            uFlipUv: { value: 0 },
            uIsForeground: { value: this.usePostProcessing && spec.isForeground ? 1.0 : 0.0 },
            uAspect: { value: cardAspect },
          },
          transparent: true,
          side: THREE.DoubleSide,
        });

        // Wrap card in radial pivot so local mesh origin sits cleanly at card center
        const pivot = new THREE.Group();
        pivot.rotation.y = i * arcSpan;

        const mesh = new THREE.Mesh(panelGeo, mat);
        mesh.position.set(0, 0, playIntro ? 0 : spec.radius);
        if (playIntro) {
          mesh.scale.setScalar(0.001);
          mesh.visible = false;
        }

        const borderMaterial = new THREE.LineBasicMaterial({
          color: 0xededed,
          transparent: true,
          opacity: playIntro ? 0 : 0.85,
          depthWrite: false,
        });
        const activeBorder = new THREE.LineSegments(edgesGeometry, borderMaterial);
        activeBorder.name = 'activeBorder';
        activeBorder.position.z = -0.004;
        activeBorder.renderOrder = 2;
        activeBorder.visible = false;
        mesh.add(activeBorder);

        pivot.add(mesh);

        const stagger = Math.min(0.24, ringIndex * 0.068 + (i / spec.count) * 0.016);
        const rec: ScreenRecord = {
          pivot,
          mesh,
          mat,
          radius: spec.radius,
          width: cardWidth,
          dim: 0,
          hover: 0,
          active: 0,
          dofBlur: 0,
          pullIn: 0,
          tiltX: 0,
          tiltY: 0,
          flip: 0,
          stagger,
          hydrated: false,
          hydrationFade: 0,
          ringIndex,
          caseIndex,
        };
        mesh.userData = {
          record: rec,
          angle: i * arcSpan,
          baseRadius: spec.radius,
          stagger,
        };

        group.add(pivot);
        screens.push(rec);
        this.screenRecordsByCase[caseIndex] = rec;
        this.screenMeshes.push(mesh);
      }

      this.rings.push({
        group,
        screens,
        panelGeo,
        edgesGeo: edgesGeometry,
        baseY: spec.baseY,
        radius: spec.radius,
        dir: spec.dir,
        baseSpeed: spec.baseSpeed,
        angle: spec.phaseOffset,
        dragVelocity: 0,
        isForeground: spec.isForeground,
      });
    });

    // Prioritize default center-front hero plate (id 4), then stagger remaining cards across frames
    const queue = [4, 0, 1, 2, 3, 5, 6, 7];
    for (let idx = 8; idx < this.screenRecordsByCase.length; idx++) {
      queue.push(idx);
    }
    this.hydrateQueue = queue.filter((idx) => idx < this.screenRecordsByCase.length);

    this.bindEvents();
    this.handleResize();
    if (typeof callbacks.initialRotationDeg === 'number' && this.rings[0]) {
      const deltaRad = (callbacks.initialRotationDeg * Math.PI) / 180;
      this.rings[0].angle = deltaRad;
    }
    this.viewState = 'HERO';
    this.viewBlend = 0;
    this.lastTime = performance.now();
    this.startTime = this.lastTime;

    // Pre-compile WebGL shaders, then release LoadingManager and hydrate plates cleanly
    this.camera.position.set(0, playIntro ? 30 : 40, playIntro ? 4.2 : 0.5);
    this.camera.lookAt(0, 0, 0);
    this.renderer.compile(this.scene, this.camera);
    this.loadingManager.itemEnd('shaderwright-scene-init');

    if (playIntro) {
      // Hydrate focal card & queue all 36 plates rapidly behind the opaque obsidian veil
      this.hydratePlate(this.lastFocalCardIndex, true);
      this.ensurePlateUrl(this.lastFocalCardIndex);
      this.scheduleNextPlateBatch();
    } else {
      // Non-intro loads (e.g. browser refresh) must render every ring immediately with zero bloom-in lag
      for (let idx = 0; idx < this.screenRecordsByCase.length; idx++) {
        this.hydratePlate(idx, true);
      }
      this.hydrateQueue.length = 0;
      this.allPlatesHydrated = true;
      this.ensurePlateUrl(this.lastFocalCardIndex);
    }
    this.invalidate();
  }

  private initPostPipeline() {
    const rtW = Math.max(1, Math.round(this.resolutionVec.x));
    const rtH = Math.max(1, Math.round(this.resolutionVec.y));
    if (!this.sceneRT) {
      this.sceneRT = new THREE.WebGLRenderTarget(rtW, rtH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
      });
    }
    if (!this.postRT) {
      this.postRT = new THREE.WebGLRenderTarget(rtW, rtH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
      });
    }
    this.postMat.uniforms.uSceneTex.value = this.postRT.texture;
    this.rings.forEach((ring) => {
      ring.screens.forEach((s) => {
        s.mat.uniforms.uIsForeground.value = ring.isForeground ? 1.0 : 0.0;
        s.mat.uniforms.uBgSceneTex.value = ring.isForeground && this.sceneRT ? this.sceneRT.texture : this.dummyBgTex;
      });
    });
  }

  private disposePostPipeline() {
    this.sceneRT?.dispose();
    this.sceneRT = null;
    this.postRT?.dispose();
    this.postRT = null;
    this.postMat.uniforms.uSceneTex.value = this.dummyBgTex;
    this.rings.forEach((ring) => {
      ring.screens.forEach((s) => {
        s.mat.uniforms.uIsForeground.value = 0.0;
        s.mat.uniforms.uBgSceneTex.value = this.dummyBgTex;
      });
    });
  }

  public getSupportedCompressionExtensions(): string[] {
    return [...this.compressedSupport];
  }

  public getTier(): SceneActiveTier {
    return this.tier;
  }

  public invalidate() {
    if (this.disposed || this.contextLost) return;
    this.needsRender = true;
    this.lastActiveMotionNow = performance.now();
    this.scheduleFrame();
  }

  private scheduleFrame() {
    if (
      this.disposed ||
      this.contextLost ||
      this.isDocumentHidden ||
      !this.isCanvasVisible ||
      this.rafId !== 0
    ) {
      return;
    }
    if (this.firstFrameEmitted && (this.externalPaused || (this.viewMode === 'index' && this.indexCollapse >= 0.998))) {
      return;
    }
    this.rafId = requestAnimationFrame(this.animate);
  }

  public downgradeToLite(reason = 'manual') {
    if (this.tier === 'lite' || this.disposed) return;
    this.tier = 'lite';
    this.usePostProcessing = false;
    this.renderer.shadowMap.enabled = false;
    this.disposePostPipeline();
    this.slowFrameAccumMs = 0;
    this.warmupFramesRemaining = 4;
    this.handleResize();
    this.cb.onPerfTierChange?.('lite', reason);
    this.invalidate();
  }

  private getRingIndexForCase(caseIndex: number): number {
    if (caseIndex < 8) return 0;
    if (caseIndex < 17) return 1;
    if (caseIndex < 26) return 2;
    return 3;
  }

  private isRingEligibleForHydration(ringIndex: number): boolean {
    if (this.isIntroPlaying || ringIndex === 0) return true;
    const outerFocus =
      this.viewBlend > 0.04 ||
      this.frontalTarget > 0 ||
      this.viewState === 'SANCTUARY' ||
      this.focusedCaseIndex >= 8 ||
      this.keyboardSelectedCaseIndex >= 8;
    if (ringIndex === 1) {
      return this.tier === 'full' ? this.firstFrameEmitted : outerFocus;
    }
    return (
      this.viewBlend > 0.08 ||
      this.frontalTarget > 0 ||
      this.viewState === 'SANCTUARY' ||
      this.focusedCaseIndex >= 17 ||
      this.keyboardSelectedCaseIndex >= 17 ||
      (this.tier === 'full' && this.firstFrameEmitted)
    );
  }

  public ensurePlateUrl(caseIndex: number): string {
    const rec = this.screenRecordsByCase[caseIndex];
    if (!rec) return '';
    if (!rec.hydrated) {
      this.hydratePlate(caseIndex, true);
      this.invalidate();
    }
    if (!this.plateUrls[caseIndex]) {
      const item = CASE_CATALOG[caseIndex % CASE_CATALOG.length];
      this.plateUrls[caseIndex] = renderCasePlateDataUrl(item, { width: 512, height: 320 });
      this.cb.onPlatesReady([...this.plateUrls]);
    }
    return this.plateUrls[caseIndex] ?? '';
  }

  private resolvePlatesReadyIfDone() {
    if (this.allPlatesHydrated) return;
    if (this.hydrateQueue.length === 0 || this.screenRecordsByCase.every((r) => r.hydrated)) {
      this.allPlatesHydrated = true;
      const pending = this.platesReadyResolvers.splice(0, this.platesReadyResolvers.length);
      pending.forEach((resolve) => resolve());
    }
  }

  private hydratePlate(caseIndex: number, immediateFade = false) {
    const rec = this.screenRecordsByCase[caseIndex];
    if (!rec) return;
    const qPos = this.hydrateQueue.indexOf(caseIndex);
    if (qPos >= 0) this.hydrateQueue.splice(qPos, 1);

    if (!rec.hydrated) {
      let plateCanvas = this.plateCanvases.get(caseIndex);
      if (!plateCanvas) {
        const item = CASE_CATALOG[caseIndex % CASE_CATALOG.length];
        const plateSize =
          this.tier === 'lite' ? { width: 512, height: 320 } : { width: 1024, height: 640 };
        plateCanvas = renderCasePlate(item, plateSize);
        this.plateCanvases.set(caseIndex, plateCanvas);
      }

      const tex = new THREE.CanvasTexture(plateCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = this.tier === 'full';
      tex.minFilter =
        this.tier === 'full' ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = this.tier === 'full' ? Math.min(4, this.maxAniso) : 1;
      tex.needsUpdate = true;

      this.plateTextures.add(tex);
      rec.mat.uniforms.uMap.value = tex;
      rec.hydrated = true;
    }

    if (immediateFade || !this.isIntroPlaying || this.introState.iris <= 0.01) {
      rec.hydrationFade = 1;
    }
    this.resolvePlatesReadyIfDone();
    this.invalidate();
  }

  public ensureAllPlates() {
    if (this.disposed || this.contextLost) return;
    if (this.hydrateQueue.length === 0) {
      this.resolvePlatesReadyIfDone();
      return;
    }
    if (!this.hydrateRafId && !this.hydrateTimerId) {
      this.scheduleNextPlateBatch();
    }
  }

  private scheduleNextPlateBatch() {
    if (this.disposed || this.contextLost) return;
    if (this.hydrateQueue.length === 0) {
      this.resolvePlatesReadyIfDone();
      return;
    }
    if (this.hydrateRafId || this.hydrateTimerId) return;

    const runBatch = () => {
      this.hydrateRafId = 0;
      this.hydrateTimerId = 0;
      if (this.disposed || this.contextLost || this.isDocumentHidden) return;
      if (this.isDragging || (this.viewMode === 'index' && this.indexCollapse >= 0.998)) {
        this.hydrateTimerId = window.setTimeout(() => {
          this.hydrateTimerId = 0;
          this.scheduleNextPlateBatch();
        }, 120);
        return;
      }

      const behindIntroVeil = this.isIntroPlaying && this.introState.iris <= 0.01;
      const batchLimit = behindIntroVeil ? 6 : this.tier === 'lite' ? 1 : 2;
      let loaded = 0;
      for (let i = 0; i < this.hydrateQueue.length && loaded < batchLimit; ) {
        const nextIdx = this.hydrateQueue[i];
        const rIdx = this.getRingIndexForCase(nextIdx);
        if (this.isRingEligibleForHydration(rIdx)) {
          this.hydrateQueue.splice(i, 1);
          this.hydratePlate(nextIdx, behindIntroVeil || !this.isIntroPlaying);
          loaded += 1;
        } else {
          i += 1;
        }
      }

      if (this.hydrateQueue.length === 0) {
        this.resolvePlatesReadyIfDone();
      } else if (
        this.hydrateQueue.some((idx) =>
          this.isRingEligibleForHydration(this.getRingIndexForCase(idx))
        )
      ) {
        this.hydrateRafId = requestAnimationFrame(runBatch);
      }
    };

    if (this.isIntroPlaying) {
      this.hydrateRafId = requestAnimationFrame(runBatch);
    } else if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      this.hydrateTimerId = window.setTimeout(() => {
        this.hydrateTimerId = 0;
        if (!this.disposed) {
          this.hydrateRafId = requestAnimationFrame(runBatch);
        }
      }, 24);
    } else {
      this.hydrateRafId = requestAnimationFrame(runBatch);
    }
  }

  public waitUntilReady(timeoutMs = 2500): Promise<void> {
    if (this.disposed) return Promise.resolve();
    const managerPromise = this.managerLoaded
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          this.readyResolvers.push(resolve);
        });
    const platesPromise = this.allPlatesHydrated
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          this.platesReadyResolvers.push(resolve);
        });
    const fontsPromise =
      typeof document !== 'undefined' && document.fonts?.ready
        ? document.fonts.ready.then(() => undefined).catch(() => undefined)
        : Promise.resolve();
    const allReady = Promise.all([managerPromise, platesPromise, fontsPromise]).then(
      () =>
        new Promise<void>((resolve) => {
          if (this.disposed) {
            resolve();
            return;
          }
          requestAnimationFrame(() => resolve());
        })
    );

    let timerId = 0;
    const timeoutPromise = new Promise<void>((resolve) => {
      timerId = window.setTimeout(() => {
        this.readyTimerIds.delete(timerId);
        resolve();
      }, timeoutMs);
      this.readyTimerIds.add(timerId);
    });

    return Promise.race([allReady, timeoutPromise]).finally(() => {
      if (timerId) {
        window.clearTimeout(timerId);
        this.readyTimerIds.delete(timerId);
      }
    });
  }

  public setIntroPlaying(playing: boolean) {
    this.isIntroPlaying = playing;
    if (playing) {
      this.isDragging = false;
      this.draggingRingIndex = -1;
      this.hoveredScreen = null;
      this.pointerNdc.set(-99, -99);
      this.canvas.classList.remove('is-hovering', 'is-dragging');
      this.cb.onHoverChange(null);
    }
    this.invalidate();
  }

  public prepareIntroReplay() {
    this.returnState = null;
    this.returnToZeroActive = false;
    this.unfocusCard();
    this.transitionActive = false;
    this.viewState = 'HERO';
    this.viewBlend = 0;
    this.frontalTarget = 0;
    this.frontalBlend = 0;
    this.cameraYawOffset = 0;
    this.cameraYawVel = 0;
    this.wheelScrollVel = 0;
    this.wheelRotTarget = 0;
    this.wheelRotCurrent = 0;
    this.keyboardSelectedCaseIndex = -1;
    this.rings.forEach((ring, idx) => {
      ring.angle = RING_SPECS[idx].phaseOffset;
      ring.dragVelocity = 0;
    });
    this.introState.seed = 0;
    this.introState.iris = 0;
    this.introState.raster = 0;
    this.introState.spinFactor = 0;
    this.introState.camPull = 0;
    this.ensureAllPlates();
    this.setIntroPlaying(true);
  }

  public returnToZero() {
    if (this.isIntroPlaying) return;
    this.returnState = null;
    this.unfocusCard();
    this.transitionActive = false;
    this.frontalTarget = 0;
    this.keyboardSelectedCaseIndex = -1;
    this.wheelScrollVel = 0;
    this.cameraYawVel = 0;
    this.rings.forEach((ring) => {
      ring.dragVelocity = 0;
    });

    const twoPi = Math.PI * 2;
    const shortestModTarget = (current: number, restAngle: number) => {
      const diff = ((((restAngle - current) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
      return current + diff;
    };

    const targetYaw = shortestModTarget(this.cameraYawOffset, 0);
    const ringTargets = this.rings.map((ring, idx) =>
      shortestModTarget(ring.angle, idx === 0 ? 0 : RING_SPECS[idx].phaseOffset)
    );

    if (this.reducedMotion) {
      this.viewBlend = 0;
      this.viewState = 'HERO';
      this.frontalBlend = 0;
      this.cameraYawOffset = 0;
      this.wheelRotTarget = 0;
      this.wheelRotCurrent = 0;
      if (this.rings[0]) this.rings[0].angle = 0;
      this.rings.forEach((ring, idx) => {
        if (idx > 0) ring.angle = RING_SPECS[idx].phaseOffset;
      });
      this.returnToZeroActive = false;
      this.returnState = null;
      this.invalidate();
      return;
    }

    this.returnToZeroActive = true;
    this.returnState = {
      elapsed: 0,
      duration: 0.65,
      startBlend: this.viewBlend,
      startFrontal: this.frontalBlend,
      startYaw: this.cameraYawOffset,
      targetYaw,
      startRings: this.rings.map((r) => r.angle),
      targetRings: ringTargets,
    };
    this.invalidate();
  }

  public setViewMode(mode: 'orbit' | 'index') {
    this.viewMode = mode;
    if (mode === 'index') {
      this.indexCollapse = 1;
      this.hoveredScreen = null;
      this.pointerNdc.set(-99, -99);
      this.cb.onHoverChange(null);
      this.canvas.classList.remove('is-hovering');
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    } else {
      this.indexCollapse = 0;
      this.invalidate();
      this.scheduleNextPlateBatch();
    }
  }

  public setExternalPaused(paused: boolean) {
    this.externalPaused = paused;
    if (paused) {
      if (this.hoveredScreen) {
        this.hoveredScreen = null;
        this.cb.onHoverChange(null);
        this.canvas.classList.remove('is-hovering');
      }
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    } else {
      this.warmupFramesRemaining = Math.max(this.warmupFramesRemaining, 3);
      this.invalidate();
    }
  }

  public focusCard(caseIndex: number) {
    const valid = ((caseIndex % CASE_CATALOG.length) + CASE_CATALOG.length) % CASE_CATALOG.length;
    this.focusedCaseIndex = valid;
    this.focusArrivedSent = false;
    this.hoveredScreen = null;
    this.cb.onHoverChange(null);
    this.canvas.classList.remove('is-hovering');
    this.ensurePlateUrl(valid);
    this.invalidate();
  }

  public stepOrbitByKeyboard(targetCaseIndex: number, deltaAngle: number) {
    const valid = ((targetCaseIndex % CASE_CATALOG.length) + CASE_CATALOG.length) % CASE_CATALOG.length;
    this.keyboardSelectedCaseIndex = valid;
    this.lastFocalCardIndex = valid;
    this.ensurePlateUrl(valid);
    this.wheelRotTarget += deltaAngle;
    this.rings.forEach((ring, rIdx) => {
      ring.dragVelocity += ring.dir * deltaAngle * (0.45 + rIdx * 0.08);
    });
    this.scheduleNextPlateBatch();
    this.invalidate();
  }

  public unfocusCard() {
    this.focusedCaseIndex = -1;
    this.focusArrivedSent = false;
    this.invalidate();
  }

  public setCameraPreset(preset: CameraPreset) {
    if (preset === 'FRONTAL') {
      this.frontalTarget = 1;
      this.transitionToView('HERO');
    } else {
      this.frontalTarget = 0;
      this.transitionToView(preset);
    }
    this.scheduleNextPlateBatch();
    this.invalidate();
  }

  public transitionToView(target: 'HERO' | 'SANCTUARY') {
    if (this.transitionActive && this.transitionTargetBlend === (target === 'SANCTUARY' ? 1 : 0)) {
      return;
    }
    if (!this.transitionActive && this.viewState === target) return;
    if (this.reducedMotion) {
      this.transitionActive = false;
      this.viewBlend = target === 'SANCTUARY' ? 1 : 0;
      this.viewState = target;
      this.scheduleNextPlateBatch();
      this.invalidate();
      return;
    }
    this.transitionActive = true;
    this.transitionStartBlend = this.viewBlend;
    this.transitionTargetBlend = target === 'SANCTUARY' ? 1 : 0;
    this.transitionElapsed = 0;
    this.transitionDuration = target === 'HERO' ? 0.9 : 1.0;
    this.scheduleNextPlateBatch();
    this.invalidate();
  }

  public jumpToScrollFraction(fraction: number) {
    this.frontalTarget = 0;
    this.transitionToView(fraction > 0.25 ? 'SANCTUARY' : 'HERO');
  }

  private handleTouchStart = (e: TouchEvent) => {
    if (this.isIntroPlaying) return;
    if (this.returnToZeroActive) {
      this.returnState = null;
      this.returnToZeroActive = false;
    }
    if (e.touches.length === 1) {
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
    }
    this.invalidate();
  };

  private handleTouchEnd = (e: TouchEvent) => {
    if (this.isIntroPlaying || this.viewMode !== 'orbit' || this.focusedCaseIndex >= 0 || this.externalPaused) return;
    if (e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - this.touchStartX;
    const dy = e.changedTouches[0].clientY - this.touchStartY;
    if (Math.abs(dy) > Math.abs(dx) * 1.25) {
      if (this.viewState === 'HERO' && dy < -40) {
        this.transitionToView('SANCTUARY');
      } else if (this.viewState === 'SANCTUARY' && dy > 40) {
        this.transitionToView('HERO');
      }
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.isIntroPlaying || this.viewMode !== 'orbit' || this.focusedCaseIndex >= 0 || this.externalPaused) return;
    if (this.returnToZeroActive) {
      this.returnState = null;
      this.returnToZeroActive = false;
    }
    e.preventDefault();

    const dominantDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const clampedDelta = Math.sign(dominantDelta) * Math.min(Math.abs(dominantDelta), 120);
    if (Math.abs(clampedDelta) > 4) {
      this.keyboardSelectedCaseIndex = -1;
    }

    if (this.viewState === 'SANCTUARY') {
      if (e.deltaY < -30 && Math.abs(e.deltaY) >= Math.abs(e.deltaX) && !this.transitionActive) {
        // Immediate One-Flick Return back to overhead Hero without unwinding dial spins
        this.frontalTarget = 0;
        this.wheelScrollVel *= 0.35;
        this.transitionToView('HERO');
      } else if (!this.transitionActive) {
        // Organic momentum wheel coasting inside Sanctuary (2.5x responsive dial glide)
        this.wheelScrollVel += clampedDelta * WHEEL_SENSITIVITY;
      }
    } else if (this.viewState === 'HERO') {
      if (e.deltaY > 30 && Math.abs(e.deltaY) >= Math.abs(e.deltaX) && !this.transitionActive) {
        // Dive smoothly into the In-Ring Sanctuary
        this.frontalTarget = 0;
        this.transitionToView('SANCTUARY');
      } else if (!this.transitionActive && Math.abs(e.deltaX) > 2) {
        this.wheelScrollVel += clampedDelta * WHEEL_SENSITIVITY;
      }
    }
    this.invalidate();
  };

  private handleResize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.aspect = w / h;
    const maxDpr = this.tier === 'lite' ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.currentDpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();

    const rtW = Math.max(1, Math.round(w * dpr));
    const rtH = Math.max(1, Math.round(h * dpr));
    if (this.sceneRT && this.postRT) {
      this.sceneRT.setSize(rtW, rtH);
      this.postRT.setSize(rtW, rtH);
    }
    this.resolutionVec.set(rtW, rtH);

    this.pointerNdc.set(-99, -99);
    if (this.hoveredScreen) {
      this.hoveredScreen = null;
      this.canvas.classList.remove('is-hovering');
      this.cb.onHoverChange(null);
    }
    this.invalidate();
  };

  private updatePointer(clientX: number, clientY: number) {
    this.pointerPx.x = clientX;
    this.pointerPx.y = clientY;
    this.pointerNdc.x = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointerNdc.y = -(clientY / Math.max(1, window.innerHeight)) * 2 + 1;

    // Project cursor ray onto ground plane for reactive particle/caustic distortion
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    this.raycaster.ray.intersectPlane(this.pointerPlane, this.pointerWorld);
  }

  private runRaycast() {
    if (
      this.isIntroPlaying ||
      this.externalPaused ||
      this.isDragging ||
      this.viewMode !== 'orbit' ||
      this.focusedCaseIndex >= 0
    ) {
      return;
    }
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.screenMeshes, false);
    const firstHit = hits.length > 0 ? hits[0] : null;
    const hitRec: ScreenRecord | null = firstHit
      ? (firstHit.object.userData.record as ScreenRecord)
      : null;

    if (hitRec && firstHit?.uv) {
      this.hoverLocalUv.u = firstHit.uv.x;
      this.hoverLocalUv.v = firstHit.uv.y;
    }

    this.hoveredScreen = hitRec;
    this.canvas.classList.toggle('is-hovering', Boolean(hitRec));

    if (hitRec) {
      this.cb.onHoverChange({
        caseItem: CASE_CATALOG[hitRec.caseIndex],
        x: this.pointerPx.x,
        y: this.pointerPx.y,
      });
    } else {
      this.cb.onHoverChange(null);
    }
  }

  private handleVisibilityChange = () => {
    this.isDocumentHidden = document.hidden;
    if (this.isDocumentHidden) {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    } else {
      this.warmupFramesRemaining = Math.max(this.warmupFramesRemaining, 4);
      this.lastTime = performance.now();
      this.invalidate();
      this.scheduleNextPlateBatch();
    }
  };

  private handleReducedMotionChange = (e: MediaQueryListEvent) => {
    this.reducedMotion = e.matches;
    this.invalidate();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.hydrateRafId) {
      cancelAnimationFrame(this.hydrateRafId);
      this.hydrateRafId = 0;
    }
    if (this.hydrateTimerId) {
      window.clearTimeout(this.hydrateTimerId);
      this.hydrateTimerId = 0;
    }
    this.disposePostPipeline();
    this.cb.onContextStatus?.('lost');
  };

  private handleContextRestored = () => {
    if (this.disposed) return;
    this.contextLost = false;
    this.warmupFramesRemaining = 5;
    this.slowFrameAccumMs = 0;
    if (this.usePostProcessing) {
      this.initPostPipeline();
    }
    this.handleResize();

    this.plateTextures.forEach((t) => t.dispose());
    this.plateTextures.clear();
    this.allPlatesHydrated = false;
    this.screenRecordsByCase.forEach((rec) => {
      rec.hydrated = false;
      rec.hydrationFade = this.isIntroPlaying ? 0 : 1;
      rec.mat.uniforms.uMap.value = this.placeholderPlateTex;
      if (!this.hydrateQueue.includes(rec.caseIndex)) {
        this.hydrateQueue.push(rec.caseIndex);
      }
    });
    this.hydratePlate(this.lastFocalCardIndex, true);
    this.scheduleNextPlateBatch();
    this.cb.onContextStatus?.('restored');
    this.invalidate();
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.isIntroPlaying || this.externalPaused || this.viewMode !== 'orbit' || this.focusedCaseIndex >= 0) return;
    if (this.returnToZeroActive) {
      this.returnState = null;
      this.returnToZeroActive = false;
    }
    this.updatePointer(e.clientX, e.clientY);
    this.runRaycast();

    this.isDragging = true;
    this.keyboardSelectedCaseIndex = -1;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragLastX = e.clientX;
    this.draggingRingIndex = this.hoveredScreen ? this.hoveredScreen.ringIndex : -1;

    this.canvas.classList.add('is-dragging');
    this.cb.onHoverChange(null);
    this.invalidate();

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer restriction
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.isIntroPlaying || this.externalPaused || this.viewMode !== 'orbit') return;
    this.updatePointer(e.clientX, e.clientY);

    if (this.isDragging && this.focusedCaseIndex < 0) {
      const dx = e.clientX - this.dragLastX;
      this.dragLastX = e.clientX;

      if (this.draggingRingIndex >= 0 && this.rings[this.draggingRingIndex]) {
        const ring = this.rings[this.draggingRingIndex];
        const step = -dx * 0.0052;
        ring.angle += step;
        ring.dragVelocity = step * 34;
      } else {
        const yawStep = dx * 0.003;
        this.cameraYawOffset += yawStep;
        this.cameraYawVel = yawStep * 20;
      }
    } else if (e.pointerType !== 'touch') {
      this.runRaycast();
    }
    this.invalidate();
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dist = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
    const clickedRec = dist < 7 ? this.hoveredScreen : null;

    this.isDragging = false;
    this.draggingRingIndex = -1;
    this.canvas.classList.remove('is-dragging');

    if (clickedRec) {
      this.cb.onSelectCardStart(clickedRec.caseIndex);
      this.focusCard(clickedRec.caseIndex);
    } else {
      this.scheduleNextPlateBatch();
    }
    this.invalidate();
  };

  private handlePointerLeave = () => {
    if (!this.isDragging) {
      this.hoveredScreen = null;
      this.canvas.classList.remove('is-hovering');
      this.cb.onHoverChange(null);
      this.invalidate();
    }
  };

  private bindEvents() {
    window.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('resize', this.handleResize, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.canvas.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.motionMediaQuery.addEventListener?.('change', this.handleReducedMotionChange);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          this.isCanvasVisible = entry.isIntersecting;
          if (!this.isCanvasVisible) {
            if (this.rafId) {
              cancelAnimationFrame(this.rafId);
              this.rafId = 0;
            }
          } else {
            this.warmupFramesRemaining = Math.max(this.warmupFramesRemaining, 3);
            this.invalidate();
          }
        },
        { threshold: 0.01 }
      );
      this.intersectionObserver.observe(this.canvas);
    }
  }

  private animate = (now: number) => {
    this.rafId = 0;
    if (this.disposed || this.contextLost || this.isDocumentHidden || !this.isCanvasVisible) return;
    if (this.firstFrameEmitted && (this.externalPaused || (this.viewMode === 'index' && this.indexCollapse >= 0.998))) {
      this.lastTime = now;
      return;
    }

    // 60 FPS frame cap pacing on 120Hz+ displays
    const elapsedSinceRender = this.lastRenderNow > 0 ? now - this.lastRenderNow : 16.67;
    if (this.lastRenderNow > 0 && elapsedSinceRender < 15.2) {
      this.scheduleFrame();
      return;
    }
    this.lastRenderNow = now;
    const frameCpuStart = performance.now();

    const wasSleeping = this.isIdleSleeping;
    this.isIdleSleeping = false;
    this.needsRender = false;

    const rawDt = wasSleeping ? 1 / 60 : Math.max((now - this.lastTime) * 0.001, 0.001);
    const dt = Math.min(rawDt, 0.05);
    const transitionDt = Math.min(rawDt, 0.25);
    const elapsed = (now - this.startTime) * 0.001;
    this.lastTime = now;

    if (this.returnToZeroActive && this.returnState) {
      this.returnState.elapsed += dt;
      const u = Math.min(1, this.returnState.elapsed / this.returnState.duration);
      const ease = 1 - Math.pow(1 - u, 3);
      this.viewBlend = THREE.MathUtils.lerp(this.returnState.startBlend, 0, ease);
      this.frontalBlend = THREE.MathUtils.lerp(this.returnState.startFrontal, 0, ease);
      this.cameraYawOffset = THREE.MathUtils.lerp(
        this.returnState.startYaw,
        this.returnState.targetYaw,
        ease
      );
      this.rings.forEach((ring, idx) => {
        ring.angle = THREE.MathUtils.lerp(
          this.returnState!.startRings[idx] ?? ring.angle,
          this.returnState!.targetRings[idx] ?? ring.angle,
          ease
        );
      });
      if (u >= 1) {
        this.viewBlend = 0;
        this.viewState = 'HERO';
        this.frontalBlend = 0;
        this.cameraYawOffset = 0;
        this.wheelRotTarget = 0;
        this.wheelRotCurrent = 0;
        if (this.rings[0]) this.rings[0].angle = 0;
        this.rings.forEach((ring, idx) => {
          if (idx > 0) ring.angle = RING_SPECS[idx].phaseOffset;
        });
        this.returnToZeroActive = false;
        this.returnState = null;
      }
    }

    // 1. Intro & Mode Collapse State
    const introSeed = this.introState.seed;
    const introIris = this.introState.iris;
    const introRaster = this.introState.raster;
    const introSpin = this.introState.spinFactor;
    const introRim = 0.12 + 0.88 * introRaster;
    const introAperture = Math.max(introSeed * 0.52, introIris);

    const collapseTarget = this.viewMode === 'index' ? 1.0 : 0.0;
    this.indexCollapse +=
      (collapseTarget - this.indexCollapse) * (this.reducedMotion ? 1 : 1 - Math.exp(-8.5 * dt));

    // 2. Asymmetric "One-Flick Return" Transition (HERO <-> SANCTUARY)
    if (this.transitionActive) {
      this.transitionElapsed += transitionDt;
      const u = Math.min(1, this.transitionElapsed / this.transitionDuration);
      const ease =
        this.transitionTargetBlend < 0.5
          ? 1 - Math.pow(1 - u, 3) // power3.out crisp return to HERO
          : u < 0.5
            ? 4 * u * u * u
            : 1 - Math.pow(-2 * u + 2, 3) / 2; // power3.inOut dive into SANCTUARY
      this.viewBlend = THREE.MathUtils.lerp(
        this.transitionStartBlend,
        this.transitionTargetBlend,
        ease
      );
      if (u >= 1) {
        this.transitionActive = false;
        this.viewBlend = this.transitionTargetBlend;
        this.viewState = this.transitionTargetBlend > 0.5 ? 'SANCTUARY' : 'HERO';
      }
    }
    const p = this.viewBlend;

    // 3. Smooth Cursor Camera Parallax + Organic Momentum Wheel Decay
    const frameScale = Math.min(dt * 60, 2.5);
    this.wheelRotTarget += this.wheelScrollVel * frameScale;
    this.wheelScrollVel *= Math.pow(FRICTION, frameScale);
    if (Math.abs(this.wheelScrollVel) < 0.00001) this.wheelScrollVel = 0;

    const prevWheelRot = this.wheelRotCurrent;
    this.wheelRotCurrent +=
      (this.wheelRotTarget - this.wheelRotCurrent) * (1 - Math.pow(1 - LERP_FACTOR, frameScale));
    const wheelRotDelta = this.wheelRotCurrent - prevWheelRot;

    const hasPointerParallax =
      this.pointerNdc.x > -2 &&
      this.pointerNdc.y > -2 &&
      this.focusedCaseIndex < 0 &&
      !this.externalPaused &&
      !this.isIntroPlaying &&
      this.viewMode === 'orbit';
    const isActivelyInteracting =
      this.isDragging ||
      Math.abs(this.wheelScrollVel) > 0.0015 ||
      Math.abs(this.cameraYawVel) > 0.015;
    this.dragWeight +=
      ((isActivelyInteracting ? 1.0 : 0.0) - this.dragWeight) * (1 - Math.exp(-8.5 * dt));

    const parLerp = this.reducedMotion ? 1 : 1 - Math.pow(1 - 0.05, frameScale);
    const targetParX =
      hasPointerParallax && !this.reducedMotion ? this.pointerNdc.x * (1.0 - this.dragWeight) : 0;
    const targetParY =
      hasPointerParallax && !this.reducedMotion ? this.pointerNdc.y * (1.0 - this.dragWeight) : 0;
    this.pointerParallax.x += (targetParX - this.pointerParallax.x) * parLerp;
    this.pointerParallax.y += (targetParY - this.pointerParallax.y) * parLerp;

    // 4. First-Person Architectural Camera Path (Enlarged Circular Overhead -> Sanctuary Interior)
    const tanHalfHero = Math.tan(((HERO_FOV * 0.5) * Math.PI) / 180);
    const minExtent = Math.min(1.0, this.aspect);
    const heroCamY = Math.max(28.0, OUTER_TOP_Y + OUTER_TOP_R / (0.89 * tanHalfHero * minExtent));

    if (!this.isDragging && this.focusedCaseIndex < 0) {
      this.cameraYawVel *= Math.exp(-4.6 * dt);
      if (Math.abs(this.cameraYawVel) < 0.0005) this.cameraYawVel = 0;
      this.cameraYawOffset += this.cameraYawVel * dt;
    }

    this.frontalBlend +=
      (this.frontalTarget - this.frontalBlend) * (this.reducedMotion ? 1 : 1 - Math.exp(-5.0 * dt));
    const frontalEase = this.frontalBlend * this.frontalBlend * (3 - 2 * this.frontalBlend);

    // Rotation is strictly decoupled from altitude so One-Flick Return never unwinds spins
    const camAngle = this.cameraYawOffset;
    const baseCamRadius = THREE.MathUtils.lerp(0.50, 6.75, smoothstep(0.15, 0.92, p));
    const baseCamY = THREE.MathUtils.lerp(heroCamY, 7.50, p);
    const camRadius = THREE.MathUtils.lerp(baseCamRadius, 23.0, frontalEase);
    const camY = THREE.MathUtils.lerp(baseCamY, 10.6, frontalEase);

    const rightX = Math.cos(camAngle);
    const rightZ = -Math.sin(camAngle);
    const fwdX = -Math.sin(camAngle);
    const fwdZ = -Math.cos(camAngle);

    const baseCamPos = this.tmpVecA.set(
      Math.sin(camAngle) * camRadius,
      camY,
      Math.cos(camAngle) * camRadius
    );

    const baseLookRadius = THREE.MathUtils.lerp(0.0, -4.5, smoothstep(0.22, 0.95, p));
    const baseLookY = THREE.MathUtils.lerp(0.0, 8.40, p);
    const lookRadius = THREE.MathUtils.lerp(baseLookRadius, 0.0, frontalEase);
    const lookY = THREE.MathUtils.lerp(baseLookY, 8.2, frontalEase);
    const baseLookPos = this.tmpVecB.set(
      Math.sin(camAngle) * lookRadius,
      lookY,
      Math.cos(camAngle) * lookRadius
    );

    // Camera Matrix Micro-Parallax (0.5 deg - 1.0 deg pitch & yaw offset creating depth separation)
    const parallaxFade = 1.0 - smoothstep(0.55, 0.95, this.focusBlend);
    this.tmpVecD.subVectors(baseCamPos, baseLookPos);
    this.tmpVecE.set(0, 1, 0);
    this.tmpVecF.crossVectors(this.tmpVecE, this.tmpVecD).normalize(); // camScreenRight
    this.tmpVecE.crossVectors(this.tmpVecD, this.tmpVecF).normalize(); // camScreenUp

    const yawMicroRad = -this.pointerParallax.x * parallaxFade * THREE.MathUtils.degToRad(1.0);
    const pitchMicroRad = this.pointerParallax.y * parallaxFade * THREE.MathUtils.degToRad(0.85);
    this.tmpQuat.setFromAxisAngle(this.tmpVecE, yawMicroRad);
    this.tmpVecD.applyQuaternion(this.tmpQuat);
    this.tmpQuat.setFromAxisAngle(this.tmpVecF, pitchMicroRad);
    this.tmpVecD.applyQuaternion(this.tmpQuat);
    baseCamPos.copy(baseLookPos).add(this.tmpVecD);

    const pathFov = THREE.MathUtils.lerp(HERO_FOV, GALLERY_FOV, smoothstep(0.18, 0.92, p));
    const baseFov = THREE.MathUtils.lerp(pathFov, 46, frontalEase);

    // Exact screen-right & forward unit vectors of active camera for upright text orientation & focus lens
    this.tmpVecD.subVectors(baseCamPos, baseLookPos).normalize();
    this.tmpVecE.set(0, 1, 0);
    this.tmpVecF.crossVectors(this.tmpVecE, this.tmpVecD).normalize(); // camScreenRight
    this.tmpVecE.crossVectors(this.tmpVecD, this.tmpVecF).normalize(); // camScreenUp
    this.tmpVecG.subVectors(baseLookPos, baseCamPos).normalize(); // camForward

    // 5. Update Ring Motion & Screen Transforms BEFORE Computing Dolly Target
    const targetSpeed =
      this.focusedCaseIndex >= 0
        ? 0.0
        : this.hoveredScreen && !this.isDragging
          ? 0.04
          : 1.0;
    this.globalSpeedScale += (targetSpeed - this.globalSpeedScale) * (1 - Math.exp(-8.5 * dt));

    const worldReveal = smoothstep(0.05, 0.45, p);
    const heroGlow = (1.0 - smoothstep(0.10, 0.45, p)) * (1.0 - this.indexCollapse);

    const accretionVisibility = (0.42 * heroGlow + Math.sin(elapsed * 1.4) * 0.03 * heroGlow) * (1.0 - this.indexCollapse) * introAperture;
    this.accretionMat.opacity = accretionVisibility;
    this.accretionMesh.scale.setScalar(0.38 + 0.62 * Math.max(introSeed, introIris));
    this.accretionMesh.visible = accretionVisibility > 0.01;
    this.apertureGlowMat.opacity = 0.54 * Math.pow(heroGlow, 1.6) * introAperture;
    this.apertureGlowMesh.visible = heroGlow * introAperture > 0.01;

    let spinEnergySum = 0;
    let signedRingMomentum = 0;
    let bestScore = -Infinity;
    let focalCandidateIdx = this.lastFocalCardIndex;
    let prevCardScore = -Infinity;
    const scoreByCase = new Map<number, number>();

    if (this.isIntroPlaying) {
      this.lastActiveMotionNow = now;
    }

    const inOverheadFlip = p < 0.45 && this.frontalBlend < 0.35;
    const inSanctuaryLens = p >= 0.42;
    const damp = this.reducedMotion ? 1 : 1 - Math.exp(-9.5 * dt);
    const coastWeight = this.reducedMotion
      ? 0
      : this.isIntroPlaying
        ? 1
        : Math.max(0, 1 - Math.max(0, now - this.lastActiveMotionNow - 500) / 700);
    let maxMotionDelta = 0;

    this.rings.forEach((ring, rIdx) => {
      if (!this.returnToZeroActive && this.draggingRingIndex !== rIdx && this.focusedCaseIndex < 0) {
        ring.dragVelocity *= Math.exp(-4.0 * dt);
        if (Math.abs(ring.dragVelocity) < 0.0005) ring.dragVelocity = 0;
        const autoSpin =
          this.reducedMotion || coastWeight <= 0
            ? 0
            : ring.dir * ring.baseSpeed * this.globalSpeedScale * introSpin * coastWeight;
        ring.angle +=
          (autoSpin + ring.dragVelocity) * dt + ring.dir * wheelRotDelta * (0.42 + rIdx * 0.04);
      }
      maxMotionDelta = Math.max(maxMotionDelta, Math.abs(ring.dragVelocity));
      spinEnergySum += Math.abs(ring.dragVelocity) + (coastWeight > 0 ? Math.abs(ring.baseSpeed * this.globalSpeedScale * introSpin * coastWeight) : 0);
      signedRingMomentum += ring.dragVelocity + (ring.dir * wheelRotDelta) / Math.max(dt, 0.008);

      ring.group.rotation.y = ring.angle - (1.0 - introIris) * ring.dir * 0.26;
      const collapseScale = 1.0 - this.indexCollapse * 0.58;
      ring.group.scale.set(collapseScale, 1.0 - this.indexCollapse * 0.72, collapseScale);
      const irisLift = (1.0 - introIris) * 1.4;
      ring.group.position.y =
        THREE.MathUtils.lerp(ring.baseY - irisLift, 0.25, this.indexCollapse);
      ring.group.updateMatrixWorld(true);

      ring.screens.forEach((sc) => {
        const isFocused = this.focusedCaseIndex === sc.caseIndex;
        const isHov = this.hoveredScreen === sc && this.focusedCaseIndex < 0;

        sc.mesh.getWorldPosition(this.tmpVecC);
        sc.pivot.getWorldQuaternion(this.tmpQuat);

        // Local (-1, 0, 0) corresponds to left-to-right text axis (+u in createCylindricalScreenGeometry)
        this.tmpVecH.set(-1, 0, 0).applyQuaternion(this.tmpQuat).normalize();
        const uprightDot = this.tmpVecH.dot(this.tmpVecF);

        // In Overhead Hero: auto-flip whenever horizontal text direction faces screen-left so bottom/lower cards read upright;
        // inside Sanctuary cylinder wall: reset flip to 0 so all panels sit upright along the amphitheater wall.
        sc.flip = inOverheadFlip && !isFocused && uprightDot < 0 ? 1.0 : 0.0;

        // Center-Lens Focus Selection (front-hemisphere dot product + depth preference)
        const toCard = this.tmpVecH.subVectors(this.tmpVecC, baseCamPos);
        const dist = Math.max(0.1, toCard.length());
        toCard.multiplyScalar(1 / dist);
        const alignment = this.tmpVecG.dot(toCard);

        let cardScore = -Infinity;
        if (inSanctuaryLens) {
          if (alignment >= 0.72) {
            cardScore = alignment * 10.0 - dist * 0.08;
          }
        } else {
          // Overhead Hero: softly tracks lower front inner showcase plate without jumping wildly
          const heroAlign = (this.tmpVecC.x * fwdX + this.tmpVecC.z * fwdZ) / Math.max(1, ring.radius);
          cardScore = heroAlign * 2.0 - rIdx * 0.35;
        }

        scoreByCase.set(sc.caseIndex, cardScore);
        if (sc.caseIndex === this.lastFocalCardIndex) {
          prevCardScore = cardScore;
        }
        if (cardScore > bestScore) {
          bestScore = cardScore;
          focalCandidateIdx = sc.caseIndex;
        }

        const localIris = THREE.MathUtils.clamp(
          (introIris - sc.stagger) / Math.max(0.001, 1 - sc.stagger),
          0,
          1
        );
        const localRaster =
          introRaster >= 0.999
            ? 1
            : THREE.MathUtils.clamp(
                (introRaster - sc.stagger * 0.52) / Math.max(0.001, 1 - sc.stagger * 0.52),
                0,
                1
              );
        sc.hydrationFade += ((sc.hydrated ? 1 : 0) - sc.hydrationFade) * (1 - Math.exp(-9.0 * dt));
        const cardAlpha = (localIris > 0.002 ? 1.0 : 0.0) * sc.hydrationFade * (1.0 - this.indexCollapse);
        sc.mat.uniforms.uAlpha.value = cardAlpha;
        sc.mat.uniforms.uReveal.value = localRaster * sc.hydrationFade;
        sc.mat.uniforms.uFlipUv.value = sc.flip;
        sc.mat.uniforms.uTime.value = elapsed;

        // Magnetic tilt stays responsive per-card
        const targetTiltX = isHov && !this.reducedMotion ? -(this.hoverLocalUv.v - 0.5) * 0.14 : 0;
        const targetTiltY = isHov && !this.reducedMotion ? (this.hoverLocalUv.u - 0.5) * 0.20 : 0;
        maxMotionDelta = Math.max(
          maxMotionDelta,
          Math.abs(targetTiltX - sc.tiltX),
          Math.abs(targetTiltY - sc.tiltY)
        );
        sc.tiltX += (targetTiltX - sc.tiltX) * damp;
        sc.tiltY += (targetTiltY - sc.tiltY) * damp;
      });
    });

    // Hysteresis (+0.08) prevents rapid focus flicker between nearly equal adjacent cards
    if (prevCardScore > -Infinity && bestScore < prevCardScore + 0.08) {
      focalCandidateIdx = this.lastFocalCardIndex;
    } else if (bestScore > -Infinity) {
      this.lastFocalCardIndex = focalCandidateIdx;
    }

    const displayedActiveIdx = this.focusedCaseIndex >= 0
      ? this.focusedCaseIndex
      : this.hoveredScreen
        ? this.hoveredScreen.caseIndex
        : this.keyboardSelectedCaseIndex >= 0
          ? this.keyboardSelectedCaseIndex
          : focalCandidateIdx;

    // Zero-lag sync between Bottom-Left Spec Inspector (`displayedActiveIdx`) & Active Ring Card Hairline
    this.rings.forEach((ring) => {
      ring.screens.forEach((sc) => {
        const isFocused = this.focusedCaseIndex === sc.caseIndex;
        const isHov = this.hoveredScreen === sc && this.focusedCaseIndex < 0;
        const isDialActive = this.viewMode === 'orbit' && sc.caseIndex === displayedActiveIdx;
        const anyExplicitFocus = this.focusedCaseIndex >= 0 || Boolean(this.hoveredScreen);
        const shouldDim = anyExplicitFocus && !isFocused && !isHov;

        sc.hover += ((isHov || isFocused ? 1 : 0) - sc.hover) * damp;
        sc.active += ((isDialActive ? 1 : 0) - sc.active) * damp;
        sc.dim += ((shouldDim ? 1 : 0) - sc.dim) * damp;
        sc.dofBlur += ((shouldDim ? 1 : 0) - sc.dofBlur) * damp;
        sc.pullIn += ((isHov ? 0.55 : isDialActive ? 0.28 : 0) - sc.pullIn) * damp;
        maxMotionDelta = Math.max(
          maxMotionDelta,
          Math.abs((isHov || isFocused ? 1 : 0) - sc.hover),
          Math.abs((isDialActive ? 1 : 0) - sc.active),
          Math.abs((shouldDim ? 1 : 0) - sc.dim)
        );

        const localIris = THREE.MathUtils.clamp(
          (introIris - sc.stagger) / Math.max(0.001, 1 - sc.stagger),
          0,
          1
        );
        const localRaster =
          introRaster >= 0.999
            ? 1
            : THREE.MathUtils.clamp(
                (introRaster - sc.stagger * 0.52) / Math.max(0.001, 1 - sc.stagger * 0.52),
                0,
                1
              );
        const scaleMult = 1.0 + sc.active * 0.06 + sc.hover * 0.04;
        sc.mesh.visible = localIris > 0.002;
        sc.mesh.scale.setScalar(Math.max(0.001, localIris) * scaleMult);
        sc.mesh.position.set(0, 0, (sc.radius - sc.pullIn) * localIris);
        sc.mesh.rotation.set(sc.tiltX, sc.tiltY, 0);

        const border = sc.mesh.getObjectByName('activeBorder') as THREE.LineSegments | undefined;
        if (border) {
          if (introRaster < 0.999) {
            const wireOpacity = localIris * (1.0 - localRaster) * 0.85;
            border.visible = localIris > 0.01 && wireOpacity > 0.005;
            (border.material as THREE.LineBasicMaterial).opacity = wireOpacity;
          } else {
            const cardAlpha = sc.mat.uniforms.uAlpha.value as number;
            const borderVis = isDialActive && cardAlpha > 0.05 && introSpin > 0.02;
            border.visible = borderVis;
            (border.material as THREE.LineBasicMaterial).opacity =
              0.85 * cardAlpha * Math.min(1, introSpin);
          }
        }

        sc.mat.uniforms.uDim.value = sc.dim;
        sc.mat.uniforms.uHover.value = sc.hover;
        sc.mat.uniforms.uActive.value = sc.active;
        sc.mat.uniforms.uDofBlur.value = sc.dofBlur;
      });
    });

    // 6. Click-to-Dolly Focus Transition
    const focusTarget = this.focusedCaseIndex >= 0 ? 1.0 : 0.0;
    this.focusBlend += (focusTarget - this.focusBlend) * (1 - Math.exp(-7.6 * dt));
    const focusEase = this.focusBlend * this.focusBlend * (3 - 2 * this.focusBlend);

    if (this.focusedCaseIndex >= 0 && this.screenRecordsByCase[this.focusedCaseIndex]) {
      const targetRec = this.screenRecordsByCase[this.focusedCaseIndex];
      targetRec.mesh.updateWorldMatrix(true, false);
      const cardCenter = targetRec.mesh.getWorldPosition(new THREE.Vector3());
      const q = targetRec.mesh.getWorldQuaternion(this.tmpQuat);
      // Inward normal of concave card faces -Z in local card coordinates
      const inwardNormal = new THREE.Vector3(0, 0, -1).applyQuaternion(q).normalize();
      const cardUp = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize();

      const dollyPos = cardCenter.clone().addScaledVector(inwardNormal, targetRec.width * 1.16);
      const dollyLook = cardCenter.clone().addScaledVector(cardUp, -0.34);

      this.camera.position.lerpVectors(baseCamPos, dollyPos, focusEase);
      const blendedLook = new THREE.Vector3().lerpVectors(baseLookPos, dollyLook, focusEase);
      this.camera.lookAt(blendedLook);

      const nextFov = THREE.MathUtils.lerp(baseFov, DOLLY_FOV, focusEase);
      if (Math.abs(this.camera.fov - nextFov) > 0.02) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }

      if (this.focusBlend > 0.82 && !this.focusArrivedSent) {
        this.focusArrivedSent = true;
        this.cb.onDollyArrived(this.focusedCaseIndex);
      }
    } else {
      if (this.introState.camPull < 0.999) {
        this.tmpVecC.set(baseCamPos.x, heroCamY * 0.74, baseCamPos.z + 4.2);
        this.camera.position.lerpVectors(this.tmpVecC, baseCamPos, this.introState.camPull);
      } else {
        this.camera.position.copy(baseCamPos);
      }
      this.camera.lookAt(baseLookPos);
      if (Math.abs(this.camera.fov - baseFov) > 0.02) {
        this.camera.fov = baseFov;
        this.camera.updateProjectionMatrix();
      }
    }

    // Obsidian specular floor & neutral studio lighting uniforms
    const backX = -Math.sin(camAngle);
    const backZ = -Math.cos(camAngle);
    this.terrainUniforms.uTime.value = elapsed;
    this.terrainUniforms.uReveal.value = worldReveal;
    this.terrainUniforms.uHeroGlow.value = heroGlow * introAperture;
    this.terrainUniforms.uSpinEnergy.value = spinEnergySum;
    this.terrainUniforms.uBackDir.value.set(backX, backZ);

    // Recessed Architectural Optical Field anchored without cursor parallax so camera shifts create 3D Z-parallax
    this.tmpFieldCam.set(Math.sin(camAngle) * camRadius, camY, Math.cos(camAngle) * camRadius);
    this.tmpFieldLook.set(Math.sin(camAngle) * lookRadius, lookY, Math.cos(camAngle) * lookRadius);
    this.tmpFieldToCam.subVectors(this.tmpFieldCam, this.tmpFieldLook).normalize();
    this.tmpFieldRight.set(rightX, 0, rightZ);
    this.tmpFieldUp.crossVectors(this.tmpFieldToCam, this.tmpFieldRight).normalize();
    this.tmpFieldMat.makeBasis(this.tmpFieldRight, this.tmpFieldUp, this.tmpFieldToCam);
    this.opticalFieldMesh.quaternion.setFromRotationMatrix(this.tmpFieldMat);
    const fieldDepthOffset = THREE.MathUtils.lerp(16.0, 20.0, smoothstep(0.15, 0.90, p));
    this.opticalFieldMesh.position
      .copy(this.tmpFieldLook)
      .addScaledVector(this.tmpFieldToCam, -fieldDepthOffset);
    this.opticalFieldMesh.updateMatrixWorld(true);

    const hasPointer =
      this.pointerNdc.x > -2 &&
      this.pointerNdc.y > -2 &&
      this.focusedCaseIndex < 0 &&
      !this.externalPaused &&
      !this.isIntroPlaying &&
      this.viewMode === 'orbit';
    if (hasPointer) {
      if (this.cursorActive < 0.01) {
        this.smoothCursorNdc.copy(this.pointerNdc);
      } else {
        const cursorLerp = 1 - Math.pow(1 - 0.05, frameScale);
        this.smoothCursorNdc.x += (this.pointerNdc.x - this.smoothCursorNdc.x) * cursorLerp;
        this.smoothCursorNdc.y += (this.pointerNdc.y - this.smoothCursorNdc.y) * cursorLerp;
      }
      this.cursorActive += (1.0 - this.cursorActive) * (1 - Math.exp(-6.0 * dt));
    } else {
      this.cursorActive += (0.0 - this.cursorActive) * (1 - Math.exp(-5.0 * dt));
    }

    this.carouselAngularVel +=
      (signedRingMomentum * 0.25 - this.carouselAngularVel) * (1 - Math.exp(-10.0 * dt));
    this.carouselPhase += this.carouselAngularVel * dt;

    const heroFactor =
      (1.0 - smoothstep(0.06, 0.58, p)) *
      (1.0 - frontalEase) *
      (1.0 - focusEase) *
      (1.0 - this.indexCollapse);

    this.opticalFieldUniforms.u_resolution.value.copy(this.resolutionVec);
    this.opticalFieldUniforms.u_mouse.value.copy(this.smoothCursorNdc);
    this.opticalFieldUniforms.u_time.value = elapsed;
    this.opticalFieldUniforms.u_is_dragging.value = this.isDragging ? 1.0 : 0.0;
    this.opticalFieldUniforms.u_drag_weight.value = this.dragWeight;
    this.opticalFieldUniforms.u_carousel_velocity.value = this.carouselAngularVel;
    this.opticalFieldUniforms.u_carousel_phase.value = this.carouselPhase;
    this.opticalFieldUniforms.u_hero_factor.value =
      heroFactor * Math.max(introSeed * 0.45, smoothstep(0.15, 1.0, this.introState.camPull));
    this.opticalFieldUniforms.u_cursor_active.value = this.cursorActive * (1.0 - this.indexCollapse);
    this.opticalFieldUniforms.u_dpr.value = this.currentDpr;
    this.opticalFieldMesh.visible = this.indexCollapse < 0.98 && introAperture > 0.01;

    this.sunRimLight.intensity = 1.45 * introRim;
    this.frontKeyLight.intensity = 1.75 * introRaster;
    this.frontKeyLight.position.set(Math.sin(camAngle) * 3.8 - 0.8, 4.2, Math.cos(camAngle) * 3.8);
    this.backLight.position.set(backX * 2.2, 4.0, backZ * 2.2);
    this.backLight.intensity = (2.6 + 6.8 * worldReveal) * (1.0 - this.indexCollapse) * introRim;

    // Emit discrete HUD telemetry only on meaningful state/angle changes (avoids 60fps React churn)
    const primaryAngle = (((this.rings[0]?.angle ?? 0) * 180) / Math.PI) % 360;
    const rotDeg = (primaryAngle + 360) % 360;
    const inRings = p > 0.45 || this.viewState === 'SANCTUARY';
    const nearEnd = this.viewState === 'SANCTUARY';
    const telemetryKey = `${displayedActiveIdx}:${inRings ? 1 : 0}:${nearEnd ? 1 : 0}:${rotDeg.toFixed(1)}`;
    const scrollChanged = Math.abs(p - this.lastTelemetryScrollP) > 0.015;
    if (telemetryKey !== this.lastTelemetryKey || scrollChanged) {
      this.lastTelemetryKey = telemetryKey;
      this.lastTelemetryScrollP = p;
      const rotStr = rotDeg.toFixed(1);
      if (rotStr !== this.lastDataRot) {
        this.lastDataRot = rotStr;
        this.canvas.dataset.rot = rotStr;
      }
      if (!this.plateUrls[displayedActiveIdx]) {
        const activeRec = this.screenRecordsByCase[displayedActiveIdx];
        if (activeRec?.hydrated) {
          const item = CASE_CATALOG[displayedActiveIdx % CASE_CATALOG.length];
          this.plateUrls[displayedActiveIdx] = renderCasePlateDataUrl(item, {
            width: 512,
            height: 320,
          });
          this.cb.onPlatesReady([...this.plateUrls]);
        }
      }
      this.cb.onTelemetry({
        scrollP: p,
        activeIndex: displayedActiveIdx,
        rotationDeg: rotDeg,
        spinVelocity: spinEnergySum,
        camAltitude: this.camera.position.y,
        inRings,
        nearEnd,
      });
    }

    // 7. Render Pass (Full: 2-pass refraction + Post-FX | Lite: direct single-pass to screen)
    const introBlankPass =
      this.isIntroPlaying && this.introState.seed <= 0.001 && this.introState.iris <= 0.001;
    if (introBlankPass) {
      this.renderer.setRenderTarget(null);
      this.renderer.clear();
    } else if (this.usePostProcessing && this.sceneRT && this.postRT) {
      // PASS 1: Background Rings (0, 1) + Environment + Accretion Glow -> sceneRT
      this.rings[2].group.visible = false;
      this.rings[3].group.visible = false;
      this.renderer.setRenderTarget(this.sceneRT);
      this.renderer.render(this.scene, this.camera);

      // PASS 2: Full scene with foreground refractive Rings (2, 3) sampling sceneRT -> postRT
      this.rings[2].group.visible = true;
      this.rings[3].group.visible = true;
      this.renderer.setRenderTarget(this.postRT);
      this.renderer.render(this.scene, this.camera);

      // PASS 3: Full-screen Post-Processing (barrel distortion, calibrated halation bloom, grain) -> screen
      this.postMat.uniforms.uTime.value = elapsed;
      this.postMat.uniforms.uFocusT.value = this.focusBlend;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCam);
    } else {
      this.rings[2].group.visible = true;
      this.rings[3].group.visible = true;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }

    if (!this.firstFrameEmitted) {
      this.firstFrameEmitted = true;
      this.cb.onSceneReady?.();
    }

    const frameCpuMs = performance.now() - frameCpuStart;
    const effectiveFrameMs = wasSleeping ? frameCpuMs : Math.max(frameCpuMs, elapsedSinceRender);

    // Determine whether continuous animation is still in flight or we can sleep cleanly at 0% CPU/GPU
    const hasOngoingMotion =
      this.needsRender ||
      this.isIntroPlaying ||
      this.transitionActive ||
      this.returnToZeroActive ||
      this.isDragging ||
      coastWeight > 0.01 ||
      Math.abs(this.wheelScrollVel) > 0.0004 ||
      Math.abs(this.wheelRotTarget - this.wheelRotCurrent) > 0.0008 ||
      Math.abs(this.cameraYawVel) > 0.001 ||
      Math.abs(collapseTarget - this.indexCollapse) > 0.002 ||
      Math.abs(this.frontalTarget - this.frontalBlend) > 0.002 ||
      Math.abs(focusTarget - this.focusBlend) > 0.002 ||
      maxMotionDelta > 0.0015 ||
      (!this.reducedMotion && Math.abs(this.pointerParallax.x - targetParX) > 0.002);

    if (this.cb.onPerfSample) {
      this.activeFramesCount += 1;
      this.activeFrameMsAccum += effectiveFrameMs;
      if (now - this.perfReportAt >= 250 || !hasOngoingMotion) {
        const avgMs =
          this.activeFramesCount > 0 ? this.activeFrameMsAccum / this.activeFramesCount : effectiveFrameMs;
        this.cb.onPerfSample({
          fps: !hasOngoingMotion ? 0 : Math.min(60, Math.round(1000 / Math.max(avgMs, 1))),
          frameMs: avgMs,
          tier: this.tier,
          idleSleeping: !hasOngoingMotion,
          drawCalls: this.renderer.info.render.calls,
          textures: this.renderer.info.memory.textures,
          geometries: this.renderer.info.memory.geometries,
          dpr: this.currentDpr,
        });
        this.perfReportAt = now;
        this.activeFramesCount = 0;
        this.activeFrameMsAccum = 0;
      }
    }

    // Automatic tier step-down when sustained active frames exceed 24ms over ~2s
    if (this.warmupFramesRemaining > 0) {
      this.warmupFramesRemaining -= 1;
    } else if (!wasSleeping && hasOngoingMotion && now > this.startupGraceUntil && this.firstFrameEmitted) {
      if (effectiveFrameMs > 24) {
        this.slowFrameAccumMs += Math.min(effectiveFrameMs, 250);
        if (this.slowFrameAccumMs >= 2000) {
          this.slowFrameAccumMs = 0;
          if (this.tier === 'full') {
            this.downgradeToLite('sustained-frame-time');
          } else {
            this.cb.onPerfTierChange?.('fallback', 'sustained-frame-time');
          }
        }
      } else {
        this.slowFrameAccumMs = Math.max(0, this.slowFrameAccumMs - effectiveFrameMs * 1.5);
      }
    } else if (!hasOngoingMotion) {
      this.slowFrameAccumMs = 0;
    }

    if (hasOngoingMotion) {
      this.scheduleFrame();
    } else {
      this.isIdleSleeping = true;
    }
  };

  public dispose() {
    this.disposed = true;
    if (this.hydrateRafId) {
      cancelAnimationFrame(this.hydrateRafId);
      this.hydrateRafId = 0;
    }
    if (this.hydrateTimerId) {
      window.clearTimeout(this.hydrateTimerId);
      this.hydrateTimerId = 0;
    }
    this.readyTimerIds.forEach((id) => window.clearTimeout(id));
    this.readyTimerIds.clear();
    this.readyResolvers.splice(0, this.readyResolvers.length).forEach((resolve) => resolve());
    this.platesReadyResolvers.splice(0, this.platesReadyResolvers.length).forEach((resolve) => resolve());
    this.returnState = null;
    this.returnToZeroActive = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('touchstart', this.handleTouchStart);
    this.canvas.removeEventListener('touchend', this.handleTouchEnd);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.motionMediaQuery?.removeEventListener?.('change', this.handleReducedMotionChange);
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;

    this.disposePostPipeline();
    this.dummyBgTex.dispose();
    this.placeholderPlateTex.dispose();
    this.plateTextures.forEach((t) => t.dispose());
    this.plateTextures.clear();
    this.plateCanvases.clear();
    this.envTarget?.dispose();
    this.envTarget = null;
    this.postMesh?.geometry.dispose();
    this.postMat.dispose();
    this.accretionMesh.geometry.dispose();
    this.accretionMat.dispose();
    this.apertureGlowMesh.geometry.dispose();
    this.apertureGlowTex.dispose();
    this.apertureGlowMat.dispose();
    this.opticalFieldMesh.geometry.dispose();
    this.opticalFieldMat.dispose();
    this.floorGeo?.dispose();
    this.floorGeo = null;

    this.rings.forEach((r) => {
      r.panelGeo.dispose();
      r.edgesGeo.dispose();
      r.screens.forEach((s) => {
        const border = s.mesh.getObjectByName('activeBorder') as THREE.LineSegments | undefined;
        if (border) {
          (border.material as THREE.Material).dispose();
        }
        (s.mat.uniforms.uMap.value as THREE.Texture)?.dispose();
        s.mat.dispose();
      });
    });
    this.rings.length = 0;
    this.screenRecordsByCase.length = 0;
    this.screenMeshes.length = 0;
    this.plateUrls.length = 0;
    this.sunRimLight.shadow?.dispose();
    this.frontKeyLight.shadow?.dispose();
    this.backLight.shadow?.dispose();
    this.floorMat.dispose();
    this.scene.environment = null;
    this.scene.clear();
    this.postScene.clear();
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
  }
}
