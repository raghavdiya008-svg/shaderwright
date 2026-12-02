import * as THREE from 'three';
import { CASE_CATALOG, type CaseItem } from '../data/cases';
import { renderCasePlate } from './plateRenderer';
import {
  SCREEN_VERT,
  SCREEN_FRAG,
  POST_VERT,
  POST_FRAG,
  createObsidianFloorMaterial,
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

export interface WorldCallbacks {
  onTelemetry: (data: TelemetryData) => void;
  onHoverChange: (info: HoverInfo | null) => void;
  onSelectCardStart: (caseIndex: number) => void;
  onDollyArrived: (caseIndex: number) => void;
  onPlatesReady: (urls: string[]) => void;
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
const DUST_COUNT = 90;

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
  private sceneRT: THREE.WebGLRenderTarget;
  private postRT: THREE.WebGLRenderTarget;
  private dummyBgTex: THREE.DataTexture;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private postScene: THREE.Scene;
  private postCam: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;
  private resolutionVec = new THREE.Vector2(1440, 900);

  private floorMat: THREE.MeshStandardMaterial;
  private terrainUniforms: TerrainShaderUniforms;
  private accretionMesh: THREE.Mesh;
  private accretionMat: THREE.MeshBasicMaterial;
  private apertureGlowMesh: THREE.Mesh;
  private apertureGlowMat: THREE.MeshBasicMaterial;
  private apertureGlowTex: THREE.CanvasTexture;
  private dustPoints: THREE.Points;
  private dustMat: THREE.PointsMaterial;
  private dustPositions: Float32Array;
  private dustSpeeds: Float32Array;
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
  private focusBlend = 0;
  private focusArrivedSent = false;
  private externalPaused = false;

  private introClock = 0;
  private globalSpeedScale = 1;
  private aspect = 16 / 9;
  private reducedMotion = false;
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
  private tmpQuat = new THREE.Quaternion();

  constructor(canvas: HTMLCanvasElement, callbacks: WorldCallbacks) {
    this.canvas = canvas;
    this.cb = callbacks;
    this.reducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    // Render targets for 2-pass glass refraction & calibrated transparent post-FX composite
    this.sceneRT = new THREE.WebGLRenderTarget(1440, 900, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    this.postRT = new THREE.WebGLRenderTarget(1440, 900, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    this.dummyBgTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.dummyBgTex.needsUpdate = true;

    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMat = new THREE.ShaderMaterial({
      uniforms: {
        uSceneTex: { value: this.postRT.texture },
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
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat));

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
    const stripMid = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: 0x262932 }));
    stripMid.rotation.x = Math.PI * 0.5;
    stripMid.position.y = 4.2;
    envScene.add(stripMid);
    this.envTarget = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envTarget.texture;
    stripGeo.dispose();
    stripMat.dispose();
    pmrem.dispose();

    // 1. Neutral obsidian studio lighting rig (zero cobalt blue)
    this.scene.add(new THREE.AmbientLight('#1f2229', 0.48));
    this.scene.add(new THREE.HemisphereLight('#c4c9d4', '#07080b', 0.60));

    const sunRim = new THREE.DirectionalLight('#ffffff', 1.45);
    sunRim.position.set(2.4, 11.0, -5.0);
    sunRim.castShadow = true;
    sunRim.shadow.mapSize.width = 1024;
    sunRim.shadow.mapSize.height = 1024;
    sunRim.shadow.camera.near = 1;
    sunRim.shadow.camera.far = 28;
    sunRim.shadow.camera.left = -6;
    sunRim.shadow.camera.right = 6;
    sunRim.shadow.camera.top = 6;
    sunRim.shadow.camera.bottom = -6;
    sunRim.shadow.bias = -0.0005;
    this.scene.add(sunRim);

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
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    floorMesh.rotation.x = -Math.PI * 0.5;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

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

    // 4. 90 Micron Depth Dust Particles suspended inside architectural cylinder volume
    this.dustPositions = new Float32Array(DUST_COUNT * 3);
    this.dustSpeeds = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
      const r = 3.2 + Math.random() * 14.0;
      const theta = Math.random() * Math.PI * 2;
      this.dustPositions[i * 3 + 0] = Math.cos(theta) * r;
      this.dustPositions[i * 3 + 1] = 1.0 + Math.random() * 11.5;
      this.dustPositions[i * 3 + 2] = Math.sin(theta) * r;
      this.dustSpeeds[i] = 0.08 + Math.random() * 0.16;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: 0xdcdde2,
      size: 0.06,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.dustPoints = new THREE.Points(dustGeo, this.dustMat);
    this.scene.add(this.dustPoints);

    // 5. 4 stepped curved rings x (8, 9, 9, 10) screens = 36 refractive physical cards
    const dataUrls: string[] = [];
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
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
        const item = CASE_CATALOG[caseIndex % CASE_CATALOG.length];
        const plateCanvas = renderCasePlate(item);
        dataUrls[caseIndex] = plateCanvas.toDataURL('image/jpeg', 0.92);

        const tex = new THREE.CanvasTexture(plateCanvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;

        const mat = new THREE.ShaderMaterial({
          vertexShader: SCREEN_VERT,
          fragmentShader: SCREEN_FRAG,
          uniforms: {
            uMap: { value: tex },
            uBgSceneTex: { value: spec.isForeground ? this.sceneRT.texture : this.dummyBgTex },
            uResolution: { value: this.resolutionVec },
            uAlpha: { value: 0 },
            uDim: { value: 0 },
            uHover: { value: 0 },
            uActive: { value: 0 },
            uTime: { value: 0 },
            uDofBlur: { value: 0 },
            uFlipUv: { value: 0 },
            uIsForeground: { value: spec.isForeground ? 1.0 : 0.0 },
            uAspect: { value: cardAspect },
          },
          transparent: true,
          side: THREE.DoubleSide,
        });

        // Wrap card in radial pivot so local mesh origin sits cleanly at card center
        const pivot = new THREE.Group();
        pivot.rotation.y = i * arcSpan;

        const mesh = new THREE.Mesh(panelGeo, mat);
        mesh.position.set(0, 0, spec.radius);

        const borderMaterial = new THREE.LineBasicMaterial({
          color: 0xededed,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        const activeBorder = new THREE.LineSegments(edgesGeometry, borderMaterial);
        activeBorder.name = 'activeBorder';
        activeBorder.position.z = -0.004;
        activeBorder.renderOrder = 2;
        activeBorder.visible = false;
        mesh.add(activeBorder);

        pivot.add(mesh);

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
          ringIndex,
          caseIndex,
        };
        mesh.userData = { record: rec, angle: i * arcSpan };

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

    this.cb.onPlatesReady(dataUrls);

    this.bindEvents();
    this.handleResize();
    this.viewState = 'HERO';
    this.viewBlend = 0;
    this.lastTime = performance.now();
    this.startTime = this.lastTime;
    this.rafId = requestAnimationFrame(this.animate);
  }

  public setViewMode(mode: 'orbit' | 'index') {
    this.viewMode = mode;
    if (mode === 'index') {
      this.hoveredScreen = null;
      this.pointerNdc.set(-99, -99);
      this.cb.onHoverChange(null);
      this.canvas.classList.remove('is-hovering');
    }
  }

  public setExternalPaused(paused: boolean) {
    this.externalPaused = paused;
    if (paused && this.hoveredScreen) {
      this.hoveredScreen = null;
      this.cb.onHoverChange(null);
      this.canvas.classList.remove('is-hovering');
    }
  }

  public focusCard(caseIndex: number) {
    const valid = ((caseIndex % CASE_CATALOG.length) + CASE_CATALOG.length) % CASE_CATALOG.length;
    this.focusedCaseIndex = valid;
    this.focusArrivedSent = false;
    this.hoveredScreen = null;
    this.cb.onHoverChange(null);
    this.canvas.classList.remove('is-hovering');
  }

  public unfocusCard() {
    this.focusedCaseIndex = -1;
    this.focusArrivedSent = false;
  }

  public setCameraPreset(preset: CameraPreset) {
    if (preset === 'FRONTAL') {
      this.frontalTarget = 1;
      this.transitionToView('HERO');
    } else {
      this.frontalTarget = 0;
      this.transitionToView(preset);
    }
  }

  public transitionToView(target: 'HERO' | 'SANCTUARY') {
    if (this.transitionActive && this.transitionTargetBlend === (target === 'SANCTUARY' ? 1 : 0)) {
      return;
    }
    if (!this.transitionActive && this.viewState === target) return;
    this.transitionActive = true;
    this.transitionStartBlend = this.viewBlend;
    this.transitionTargetBlend = target === 'SANCTUARY' ? 1 : 0;
    this.transitionElapsed = 0;
    this.transitionDuration = target === 'HERO' ? 0.9 : 1.0;
  }

  public jumpToScrollFraction(fraction: number) {
    this.frontalTarget = 0;
    this.transitionToView(fraction > 0.25 ? 'SANCTUARY' : 'HERO');
  }

  private handleTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 1) {
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
    }
  };

  private handleTouchEnd = (e: TouchEvent) => {
    if (this.viewMode !== 'orbit' || this.focusedCaseIndex >= 0 || this.externalPaused) return;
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
    if (this.viewMode !== 'orbit' || this.focusedCaseIndex >= 0 || this.externalPaused) return;
    e.preventDefault();

    const dominantDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const clampedDelta = Math.sign(dominantDelta) * Math.min(Math.abs(dominantDelta), 120);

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
  };

  private handleResize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.aspect = w / h;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();

    const rtW = Math.max(1, Math.round(w * dpr));
    const rtH = Math.max(1, Math.round(h * dpr));
    this.sceneRT.setSize(rtW, rtH);
    this.postRT.setSize(rtW, rtH);
    this.resolutionVec.set(rtW, rtH);

    this.pointerNdc.set(-99, -99);
    if (this.hoveredScreen) {
      this.hoveredScreen = null;
      this.canvas.classList.remove('is-hovering');
      this.cb.onHoverChange(null);
    }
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
    if (this.externalPaused || this.isDragging || this.viewMode !== 'orbit' || this.focusedCaseIndex >= 0) {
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

  private handlePointerDown = (e: PointerEvent) => {
    if (this.externalPaused || this.viewMode !== 'orbit' || this.focusedCaseIndex >= 0) return;
    this.updatePointer(e.clientX, e.clientY);
    this.runRaycast();

    this.isDragging = true;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragLastX = e.clientX;
    this.draggingRingIndex = this.hoveredScreen ? this.hoveredScreen.ringIndex : -1;

    this.canvas.classList.add('is-dragging');
    this.cb.onHoverChange(null);

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer restriction
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.externalPaused || this.viewMode !== 'orbit') return;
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
    }
  };

  private handlePointerLeave = () => {
    if (!this.isDragging) {
      this.hoveredScreen = null;
      this.canvas.classList.remove('is-hovering');
      this.cb.onHoverChange(null);
    }
  };

  private bindEvents() {
    window.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('resize', this.handleResize, { passive: true });
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.canvas.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
  }

  private animate = (now: number) => {
    this.rafId = requestAnimationFrame(this.animate);
    if (document.hidden) return;

    const rawDt = Math.max((now - this.lastTime) * 0.001, 0.001);
    const dt = Math.min(rawDt, 0.1);
    const transitionDt = Math.min(rawDt, 0.25);
    const elapsed = (now - this.startTime) * 0.001;
    this.lastTime = now;

    // 1. Intro & Mode Collapse State
    this.introClock = this.reducedMotion ? 2.2 : Math.min(2.2, this.introClock + dt);
    const introT = Math.min(1, this.introClock / 2.2);
    const introEase = 1 - Math.pow(1 - introT, 3);
    const introSpinBoost = (1 - introEase) * 1.9;

    const collapseTarget = this.viewMode === 'index' ? 1.0 : 0.0;
    this.indexCollapse += (collapseTarget - this.indexCollapse) * (1 - Math.exp(-8.5 * dt));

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

    const targetParX = this.pointerNdc.x > -2 ? this.pointerNdc.x * 1.05 : 0;
    const targetParY = this.pointerNdc.y > -2 ? this.pointerNdc.y * 0.68 : 0;
    this.pointerParallax.x += (targetParX - this.pointerParallax.x) * (1 - Math.exp(-5.5 * dt));
    this.pointerParallax.y += (targetParY - this.pointerParallax.y) * (1 - Math.exp(-5.5 * dt));

    // 4. First-Person Architectural Camera Path (Enlarged Circular Overhead -> Sanctuary Interior)
    const tanHalfHero = Math.tan(((HERO_FOV * 0.5) * Math.PI) / 180);
    const minExtent = Math.min(1.0, this.aspect);
    const heroCamY = Math.max(28.0, OUTER_TOP_Y + OUTER_TOP_R / (0.89 * tanHalfHero * minExtent));

    if (!this.isDragging && this.focusedCaseIndex < 0) {
      this.cameraYawVel *= Math.exp(-4.6 * dt);
      this.cameraYawOffset += this.cameraYawVel * dt;
    }

    this.frontalBlend += (this.frontalTarget - this.frontalBlend) * (1 - Math.exp(-5.0 * dt));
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

    const parallaxFade = 1.0 - smoothstep(0.55, 0.95, this.focusBlend);
    const parX = this.pointerParallax.x * parallaxFade;
    const parY = this.pointerParallax.y * parallaxFade;

    const baseCamPos = this.tmpVecA.set(
      Math.sin(camAngle) * camRadius + rightX * parX * 0.55 - fwdX * parY * 0.25,
      camY + parY * 0.25,
      Math.cos(camAngle) * camRadius + rightZ * parX * 0.55 - fwdZ * parY * 0.25
    );

    const baseLookRadius = THREE.MathUtils.lerp(0.0, -4.5, smoothstep(0.22, 0.95, p));
    const baseLookY = THREE.MathUtils.lerp(0.0, 8.40, p);
    const lookRadius = THREE.MathUtils.lerp(baseLookRadius, 0.0, frontalEase);
    const lookY = THREE.MathUtils.lerp(baseLookY, 8.2, frontalEase);
    const baseLookPos = this.tmpVecB.set(
      Math.sin(camAngle) * lookRadius + rightX * parX * 0.22,
      lookY,
      Math.cos(camAngle) * lookRadius + rightZ * parX * 0.22
    );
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

    // Drift 90 micron depth dust particles along Y/Z for spatial parallax
    if (!this.reducedMotion) {
      const dustAttr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < DUST_COUNT; i++) {
        let py = this.dustPositions[i * 3 + 1] + this.dustSpeeds[i] * dt;
        let pz = this.dustPositions[i * 3 + 2] + Math.sin(elapsed * 0.35 + i) * 0.04 * dt;
        if (py > 15.5) py = 1.0;
        if (pz > 24.0) pz = -24.0;
        if (pz < -24.0) pz = 24.0;
        this.dustPositions[i * 3 + 1] = py;
        this.dustPositions[i * 3 + 2] = pz;
      }
      dustAttr.needsUpdate = true;
    }
    this.dustMat.opacity = 0.18 * (1.0 - this.indexCollapse);

    const accretionVisibility = (0.14 + 0.31 * heroGlow + Math.sin(elapsed * 1.4) * 0.04) * (1.0 - this.indexCollapse);
    this.accretionMat.opacity = accretionVisibility;
    this.accretionMesh.visible = accretionVisibility > 0.01;
    this.apertureGlowMat.opacity = 0.54 * heroGlow;
    this.apertureGlowMesh.visible = heroGlow > 0.01;

    let spinEnergySum = 0;
    let bestScore = -Infinity;
    let focalCandidateIdx = this.lastFocalCardIndex;
    let prevCardScore = -Infinity;
    const scoreByCase = new Map<number, number>();

    const inOverheadFlip = p < 0.45 && this.frontalBlend < 0.35;
    const inSanctuaryLens = p >= 0.42;
    const damp = 1 - Math.exp(-9.5 * dt);

    this.rings.forEach((ring, rIdx) => {
      if (this.draggingRingIndex !== rIdx && this.focusedCaseIndex < 0) {
        ring.dragVelocity *= Math.exp(-4.0 * dt);
        const autoSpin = this.reducedMotion
          ? 0
          : ring.dir * (ring.baseSpeed + introSpinBoost * 0.42) * this.globalSpeedScale;
        ring.angle +=
          (autoSpin + ring.dragVelocity) * dt + ring.dir * wheelRotDelta * (0.42 + rIdx * 0.04);
      }
      spinEnergySum += Math.abs(ring.dragVelocity) + Math.abs(ring.baseSpeed * this.globalSpeedScale);

      ring.group.rotation.y = ring.angle;
      const collapseScale = 1.0 - this.indexCollapse * 0.58;
      ring.group.scale.set(collapseScale, 1.0 - this.indexCollapse * 0.72, collapseScale);
      ring.group.position.y =
        THREE.MathUtils.lerp(ring.baseY - (1 - introEase) * 2.2, 0.25, this.indexCollapse);
      ring.group.updateMatrixWorld(true);

      ring.screens.forEach((sc, sIdx) => {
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

        const delay = (3 - rIdx) * 0.12 + sIdx * 0.024;
        const stagger = this.reducedMotion
          ? 1
          : Math.max(0, Math.min(1, (this.introClock - delay) / 0.65));

        const cardAlpha = stagger * (1.0 - this.indexCollapse);
        sc.mat.uniforms.uAlpha.value = cardAlpha;
        sc.mat.uniforms.uFlipUv.value = sc.flip;
        sc.mat.uniforms.uTime.value = elapsed;

        // Magnetic tilt stays responsive per-card
        const targetTiltX = isHov ? -(this.hoverLocalUv.v - 0.5) * 0.14 : 0;
        const targetTiltY = isHov ? (this.hoverLocalUv.u - 0.5) * 0.20 : 0;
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

        const scaleMult = 1.0 + sc.active * 0.06 + sc.hover * 0.04;
        sc.mesh.scale.setScalar(scaleMult);
        sc.mesh.position.set(0, 0, sc.radius - sc.pullIn);
        sc.mesh.rotation.set(sc.tiltX, sc.tiltY, 0);

        const border = sc.mesh.getObjectByName('activeBorder') as THREE.LineSegments | undefined;
        if (border) {
          const cardAlpha = sc.mat.uniforms.uAlpha.value as number;
          border.visible = isDialActive && cardAlpha > 0.05;
          (border.material as THREE.LineBasicMaterial).opacity = 0.85 * cardAlpha;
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
      this.camera.position.copy(baseCamPos);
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
    this.terrainUniforms.uHeroGlow.value = heroGlow;
    this.terrainUniforms.uSpinEnergy.value = spinEnergySum;
    this.terrainUniforms.uBackDir.value.set(backX, backZ);

    this.backLight.position.set(backX * 2.2, 4.0, backZ * 2.2);
    this.backLight.intensity = (2.6 + 6.8 * worldReveal) * (1.0 - this.indexCollapse);
    this.frontKeyLight.position.set(Math.sin(camAngle) * 3.8 - 0.8, 4.2, Math.cos(camAngle) * 3.8);

    // Emit live HUD telemetry
    const primaryAngle = (((this.rings[0]?.angle ?? 0) * 180) / Math.PI) % 360;
    const rotDeg = (primaryAngle + 360) % 360;
    this.cb.onTelemetry({
      scrollP: p,
      activeIndex: displayedActiveIdx,
      rotationDeg: rotDeg,
      spinVelocity: spinEnergySum,
      camAltitude: this.camera.position.y,
      inRings: p > 0.45 || this.viewState === 'SANCTUARY',
      nearEnd: this.viewState === 'SANCTUARY',
    });

    // 7. 2-Pass Render + Post-FX Composite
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
  };

  public dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('touchstart', this.handleTouchStart);
    this.canvas.removeEventListener('touchend', this.handleTouchEnd);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);

    this.sceneRT.dispose();
    this.postRT.dispose();
    this.dummyBgTex.dispose();
    this.envTarget?.dispose();
    this.postMat.dispose();
    this.accretionMesh.geometry.dispose();
    this.accretionMat.dispose();
    this.apertureGlowMesh.geometry.dispose();
    this.apertureGlowTex.dispose();
    this.apertureGlowMat.dispose();
    this.dustPoints.geometry.dispose();
    this.dustMat.dispose();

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
    this.floorMat.dispose();
    this.renderer.dispose();
  }
}
