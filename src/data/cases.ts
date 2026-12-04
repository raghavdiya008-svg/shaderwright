export type CaseCategory =
  | 'Studio'
  | '3D & WebGL'
  | 'Product Launch'
  | 'Editorial'
  | 'Fintech & SaaS';

export type CaseStatus = 'production' | 'lab' | 'spec';

export type PlateStyle =
  | 'studio-manifesto'
  | 'studio-engine'
  | 'studio-personnel'
  | 'moss-branch'
  | 'macro-iris'
  | 'ocean-vortex'
  | 'iso-architecture'
  | 'silk-ribbon'
  | 'sound-wave'
  | 'hardware-macro'
  | 'cloud-sunburst'
  | 'banking-slab'
  | 'kinetic-streak'
  | 'dusk-voyage'
  | 'gallery-warm';

export interface VideoMediaSource {
  src: string;
  mime: 'video/mp4' | 'video/webm';
}

export interface CaseVideoMedia {
  type: 'video';
  sources: VideoMediaSource[];
  poster: string;
  alt: string;
}

export interface CaseImageMedia {
  type: 'image';
  src: string;
  srcset?: string;
  sizes?: string;
  width: number;
  height: number;
  alt: string;
}

export interface CaseEmbedMedia {
  type: 'embed';
  url: string;
  title: string;
  alt: string;
  poster?: string;
  /**
   * Optional custom iframe sandbox token list.
   * Defaults to 'allow-scripts allow-same-origin' so WebGL demos can fetch same-origin shaders/modules
   * while still blocking forms, popups, and top-level navigation.
   */
  sandbox?: string;
}

export type CaseMediaSpec = CaseVideoMedia | CaseImageMedia | CaseEmbedMedia;

export interface CaseItem {
  id: number;
  badgeCode?: string;
  title: string;
  cat: CaseCategory;
  status: CaseStatus;
  statusLabel: string;
  industry: string;
  stack: string[];
  year: string;
  scope: string;
  time: string;
  bg: string;
  accent: string;
  accent2: string;
  style: PlateStyle;
  eyebrow: string;
  heroHeading: string;
  heroItalic: string;
  line: string;
  story: [string, string];
  media?: CaseMediaSpec;
  gallery?: CaseImageMedia[];
  sandboxUrl?: string;
  sandboxTitle?: string;
}

export function formatCaseBadge(item: CaseItem, total: number): string {
  return item.badgeCode ?? `[ ${String(item.id + 1).padStart(2, '0')} / ${total} ]`;
}

export function getCaseSlug(item: CaseItem): string {
  return item.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getCaseBySlug(slug: string): CaseItem | undefined {
  const clean = slug.toLowerCase().trim();
  return CASE_CATALOG.find((item) => getCaseSlug(item) === clean);
}

const ARCHITECTURE_NOTES: Record<PlateStyle, string> = {
  'studio-manifesto':
    'Single-pass signed-distance field geometry paired with instanced glyph buffers and deterministic frame pacing.',
  'studio-engine':
    'Dual-FBO ping-pong refraction pipeline, custom post-processing compositors, and GPU-instanced typography shaders.',
  'studio-personnel':
    'High-contrast rim-lighting normal passes with procedural micro-film grain scaled cleanly to device pixel ratio.',
  'moss-branch':
    'Multi-layered depth parallax curves with procedural organic silhouette shading and responsive surface color grading.',
  'macro-iris':
    'Radial caustic ray-bending shaders with velocity-reactive iris micro-displacement and chiaroscuro falloff.',
  'ocean-vortex':
    'Polar coordinate advection fields driving multi-octave fluid vorticity waves without heavy external video buffers.',
  'iso-architecture':
    'Axonometric vector CAD projections synchronized with sub-pixel crisp hairline grids and instant CSS View Transitions.',
  'silk-ribbon':
    'Parametric spline ribbon geometry with chromatic dispersion edges and harmonic sine-wave vertex displacement.',
  'sound-wave':
    'Concentric instanced telemetry rings driven by smoothstep amplitude envelopes and low-latency state buffers.',
  'hardware-macro':
    'Custom anisotropic brushed-metal BRDF approximation with specular bevel rim highlights and rotary inertia physics.',
  'cloud-sunburst':
    'Volumetric radial scattering approximation rendered inside a single fragment pass at sub-millisecond GPU cost.',
  'banking-slab':
    '2-pass frosted glass refraction slabs with subtle edge chromatic dispersion and directional studio key lighting.',
  'kinetic-streak':
    'Anamorphic streak bloom kernels paired with high-velocity motion blur envelopes and radial plasma falloff.',
  'dusk-voyage':
    'Analytical atmospheric horizon gradients composited over specular water reflection shaders and terrain silhouettes.',
  'gallery-warm':
    'Raking architectural daylight shaft projections blended with warm travertine grain and restrained editorial pacing.',
};

export function getCaseWriteup(item: CaseItem): {
  challenge: string;
  architecture: string;
  outcome: string;
} {
  const challenge = item.story[0];
  const architecture = `${ARCHITECTURE_NOTES[item.style]} Engineered with ${item.stack.join(', ')}.`;
  const outcome =
    item.status === 'spec'
      ? `${item.story[1]} Ready for rapid 5-day client brand adaptation with locked 60 FPS frame budgets and client-owned source delivery.`
      : item.status === 'lab'
        ? `${item.story[1]} Serves as an active Shaderwright R&D benchmark locking 60 FPS across desktop and mobile GPUs.`
        : `${item.story[1]} Delivered in ${item.time} as a client-owned codebase maintaining 60 FPS motion and zero layout shift.`;

  return { challenge, architecture, outcome };
}

/**
 * 36 curated showcase plates distributed across 4 concentric curved rings:
 * 3 bespoke Shaderwright Studio manifesto/core/personnel plates + 33 client builds.
 */
export const CASE_CATALOG: CaseItem[] = [
  // =========================================================================
  // RING 0 (8 SCREENS — INNER / LOWER TIER)
  // =========================================================================
  {
    id: 0,
    badgeCode: '[ 00 / MANIFESTO ]',
    title: 'Direct Engineering',
    cat: 'Studio',
    status: 'lab',
    statusLabel: 'LAB // R&D',
    industry: 'Studio Philosophy',
    stack: ['WebGL2', 'Raw GLSL', 'Zero Handoffs'],
    year: '2026',
    scope: 'Studio Manifesto & Engineering Ethos',
    time: 'Always',
    bg: '#14161d',
    accent: '#ededed',
    accent2: '#8a8f98',
    style: 'studio-manifesto',
    eyebrow: '[ 00 / MANIFESTO ]',
    heroHeading: 'Direct',
    heroItalic: 'Engineering',
    line: 'Zero handoffs. Direct shader-to-production browser engineering.',
    story: [
      'Every Shaderwright build is authored directly by senior creative engineers from first signed-distance shader sketch to final bundled Vite/React deliverable.',
      'No agency translation layers, no generic SaaS templates, and no unoptimized heavyweight assets — just crisp code and predictable 60 FPS motion.',
    ],
    // [FILL IN: path to my asset] — place preview.webm, preview.mp4 (<= 3 MB) & poster.webp (<= 200 KB) in public/work/direct-engineering/
    media: {
      type: 'video',
      sources: [
        { src: '/work/direct-engineering/preview.webm', mime: 'video/webm' },
        { src: '/work/direct-engineering/preview.mp4', mime: 'video/mp4' },
      ],
      poster: '/work/direct-engineering/poster.webp',
      alt: 'Direct Engineering real-time GLSL shader studio stage reel showing calibrated 3D concentric rings',
    },
  },
  {
    id: 1,
    title: 'Lumen Optics',
    cat: 'Product Launch',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'MedTech & Photonics',
    stack: ['WebGL2', 'GLSL', 'React'],
    year: '2026',
    scope: 'WebGL Precision Lens & Clinical Reveal',
    time: '4 Weeks',
    bg: '#06080e',
    accent: '#2e6bff',
    accent2: '#a6c8ff',
    style: 'macro-iris',
    eyebrow: 'Refractive Precision',
    heroHeading: 'A New Approach',
    heroItalic: 'to Vision',
    line: 'Next-generation optical surgery showcase with macro iris depth.',
    story: [
      'Built around a high-contrast chiaroscuro iris study, Lumen Optics strips clinical cliché in favor of surgical optical clarity.',
      'Monumental bottom-anchored typography balances interactive optical widgets that respond smoothly to pointer velocity.',
    ],
  },
  {
    id: 2,
    title: 'Canopy Commons',
    cat: 'Editorial',
    status: 'production',
    statusLabel: 'PRODUCTION',
    industry: 'Civic & Landscape',
    stack: ['Astro', 'GLSL', 'Lenis'],
    year: '2026',
    scope: 'Civic Exhibition & Wayfinding Site',
    time: '3 Weeks',
    bg: '#161b14',
    accent: '#96b868',
    accent2: '#ebe7de',
    style: 'gallery-warm',
    eyebrow: 'Urban Landscape',
    heroHeading: 'City Hall',
    heroItalic: 'Park',
    line: 'Public landscape monograph chronicling seasonal canopy transformations.',
    story: [
      'Documenting fifty acres of restored botanical grounds, Canopy Commons pairs muted botanical photography with tactile print pacing.',
      'Readers scrub seamlessly between architectural site maps and archival daylight studies with zero layout shift.',
    ],
  },
  {
    id: 3,
    title: 'Vektor Bio',
    cat: 'Fintech & SaaS',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Computational Biology',
    stack: ['Three.js', 'WebGPU', 'TypeScript'],
    year: '2026',
    scope: 'Computational Biology Storytelling',
    time: '5 Weeks',
    bg: '#050a14',
    accent: '#18b8d9',
    accent2: '#6b7cff',
    style: 'macro-iris',
    eyebrow: 'Molecular Imaging',
    heroHeading: 'Structural Fold',
    heroItalic: 'Telemetry',
    line: 'Protein folding research lab turning density maps into legible stories.',
    story: [
      'Vektor Bio translates dense cryo-EM telemetry into an editorial visual narrative legible to both partners and researchers.',
      'Custom shaders modulate depth-of-field across molecular structures as visitors explore active clinical pipelines.',
    ],
  },
  {
    id: 4,
    title: 'Kuro Ceramic',
    cat: 'Editorial',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Culture & Craft',
    stack: ['React', 'Custom Shaders', 'Canvas2D'],
    year: '2025',
    scope: 'Exhibition Archive & Catalogue',
    time: '3 Weeks',
    bg: '#17120e',
    accent: '#d6a36c',
    accent2: '#f4ebe1',
    style: 'gallery-warm',
    eyebrow: 'Kyoto Kiln',
    heroHeading: 'Ash & Reduction',
    heroItalic: 'Forms',
    line: 'Kyoto ceramic retrospective with warm raking gallery light.',
    story: [
      'Photographed in natural wood-kiln shadows, each vessel appears framed by warm travertine planes and restrained caption rules.',
      'Direct WebGL zoom transitions allow tactile inspection of ash glaze textures without breaking editorial rhythm.',
    ],
  },
  {
    id: 5,
    title: 'Nordic Timber',
    cat: 'Editorial',
    status: 'production',
    statusLabel: 'PRODUCTION',
    industry: 'Structural Engineering',
    stack: ['TypeScript', 'SVG CAD', 'Vite'],
    year: '2026',
    scope: 'Engineering Spec System',
    time: '4 Weeks',
    bg: '#eceae4',
    accent: '#1e2c22',
    accent2: '#b85c38',
    style: 'iso-architecture',
    eyebrow: 'Oslo · Structural',
    heroHeading: 'Cross-Laminated',
    heroItalic: 'Span',
    line: 'Mass-timber engineering studio framed around live load calculations.',
    story: [
      'An architectural paper surface lets intricate multi-story joinery diagrams read cleanly alongside live span calculators.',
      'Delivered as a zero-bloat static build scoring 100 Performance and 100 Accessibility out of the box.',
    ],
  },
  {
    id: 6,
    title: 'Ochre Architects',
    cat: 'Editorial',
    status: 'spec',
    statusLabel: 'SPEC // READY TO SHIP',
    industry: 'Residential Design',
    stack: ['WebGL2', 'GLSL', 'React'],
    year: '2026',
    scope: 'Practice Portfolio & Monograph',
    time: '3 Weeks',
    bg: '#18110c',
    accent: '#df7840',
    accent2: '#f3e5d5',
    style: 'dusk-voyage',
    eyebrow: 'Desert Earth',
    heroHeading: 'Rammed Earth',
    heroItalic: 'Light',
    line: 'Minimalist residential studio built around late-afternoon solar arcs.',
    story: [
      'Ochre Architects pairs warm amber horizon studies with restrained Geist grotesk hierarchy and Instrument Serif accents.',
      'Custom viewport transitions echo natural shadow movement across ochre plaster elevations.',
    ],
  },
  {
    id: 7,
    title: 'Kova Protocol',
    cat: 'Fintech & SaaS',
    status: 'spec',
    statusLabel: 'WIP // STAGING',
    industry: 'DeFi & Liquidity',
    stack: ['Three.js', 'GLSL', 'React'],
    year: '2026',
    scope: 'Brand Flagship & WebGL Telemetry',
    time: '4 Weeks',
    bg: '#050918',
    accent: '#2e4de8',
    accent2: '#7fb2ff',
    style: 'sound-wave',
    eyebrow: 'Liquidity Layer',
    heroHeading: 'Settlement At',
    heroItalic: 'Speed',
    line: 'Institutional liquidity engine framed with spatial settlement rings.',
    story: [
      'Kova Protocol distills cross-chain settlement latency into a calm dark telemetry surface punctuated by electric-blue pulses.',
      'Engineers and liquidity desks inspect live validator topologies directly inside the hero viewport.',
    ],
  },

  // =========================================================================
  // RING 1 (9 SCREENS — SECOND TIER)
  // =========================================================================
  {
    id: 8,
    badgeCode: '[ 01 / CORE ]',
    title: 'Shaderwright Engine',
    cat: 'Studio',
    status: 'lab',
    statusLabel: 'LAB // R&D',
    industry: 'Real-Time Pipeline & Core Tech',
    stack: ['Custom WebGL2', 'Raw GLSL', 'WebGPU Staging', '60 FPS Locked'],
    year: '2026',
    scope: 'Proprietary Rendering Core & Shader Stack',
    time: 'Core Engine',
    bg: '#07080b',
    accent: '#ededed',
    accent2: '#8a8f98',
    style: 'studio-engine',
    eyebrow: '[ 01 / CORE ]',
    heroHeading: 'Shaderwright',
    heroItalic: 'Engine',
    line: 'Custom WebGL2 • Raw GLSL • WebGPU Staging · 60 FPS Locked',
    story: [
      'Built around single-pass and dual-FBO optical refraction pipelines, custom post-processing compositors, and GPU-instanced typography.',
      'Zero heavy external video files — every surface, grain pass, and optical blur runs deterministically on the client GPU within strict frame budgets.',
    ],
  },
  {
    id: 9,
    title: 'Miroir Cinema',
    cat: '3D & WebGL',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Film & Festivals',
    stack: ['Three.js', 'Post-FX', 'React'],
    year: '2026',
    scope: 'Film Festival Flagship',
    time: '3 Weeks',
    bg: '#10060a',
    accent: '#ff486a',
    accent2: '#ffd4be',
    style: 'kinetic-streak',
    eyebrow: 'Official Selection',
    heroHeading: 'Velocity In',
    heroItalic: 'Anamorphic',
    line: 'Annual cinema festival program framed with warm lens flare optics.',
    story: [
      'Anamorphic amber and crimson flares cut across obsidian widescreen plates, giving screening schedules theatrical gravity.',
      'Keyboard shortcuts let programmers step cleanly between premiere stills.',
    ],
  },
  {
    id: 10,
    title: 'Sable Voyages',
    cat: '3D & WebGL',
    status: 'production',
    statusLabel: 'PRODUCTION',
    industry: 'Maritime Expeditions',
    stack: ['WebGL2', 'GLSL Caustics', 'React'],
    year: '2026',
    scope: 'Interactive Expedition Flagship',
    time: '5 Weeks',
    bg: '#050c14',
    accent: '#18a8e0',
    accent2: '#bde8ff',
    style: 'ocean-vortex',
    eyebrow: 'North Atlantic',
    heroHeading: 'Where the ocean',
    heroItalic: 'becomes the journey',
    line: 'Offshore sailing expeditions framed inside a swirling pelagic vortex.',
    story: [
      'Founded by offshore navigators and cinematographers, Sable Voyages charts multi-week crossings with dramatic oceanic scale.',
      'A centered ketch rides a luminous cobalt whirlpool while split italic typography draws the eye toward distant horizons.',
    ],
  },
  {
    id: 11,
    title: 'Strata Marine',
    cat: 'Editorial',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Marine Telemetry',
    stack: ['Three.js', 'Shaders', 'Next.js'],
    year: '2026',
    scope: 'Editorial & Telemetry Portal',
    time: '3 Weeks',
    bg: '#070b14',
    accent: '#2870d8',
    accent2: '#d9e8ff',
    style: 'dusk-voyage',
    eyebrow: '120+ · 34 · 4.9',
    heroHeading: 'Charted Beyond',
    heroItalic: 'Horizon',
    line: 'Maritime route intelligence paired with quiet atmospheric dusk photography.',
    story: [
      'Designed around crisp telemetry counters and deep atmospheric horizon gradients, Strata Marine balances utility with calm poise.',
      'Live sea-state layers stream cleanly over WebGL shaders without taxing mobile battery life.',
    ],
  },
  {
    id: 12,
    title: 'Opaline Audio',
    cat: '3D & WebGL',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Hardware & Music Tech',
    stack: ['Three.js', 'Web Audio', 'GLSL'],
    year: '2026',
    scope: 'Spatial Hardware & WebGL Synth',
    time: '4 Weeks',
    bg: '#0a0714',
    accent: '#ff5238',
    accent2: '#ffc8a8',
    style: 'hardware-macro',
    eyebrow: 'Field Recorder',
    heroHeading: 'Switch light',
    heroItalic: 'in a new way',
    line: 'Tactile pocket field synthesizer launched with real-time shader optics.',
    story: [
      'Opaline Audio invites musicians to rotate anodized hardware dials directly in WebGL while auditioning warm analog stems.',
      'Micro-etched typography mirrors laser engraving across CNC-milled chassis panels.',
    ],
  },
  {
    id: 13,
    title: 'Prism Engine',
    cat: '3D & WebGL',
    status: 'lab',
    statusLabel: 'LAB // R&D',
    industry: 'Graphics Infrastructure',
    stack: ['WebGL2', 'GLSL', 'TypeScript'],
    year: '2026',
    scope: 'SDK Showcase & Live Shaders',
    time: '4 Weeks',
    bg: '#060714',
    accent: '#7c5cff',
    accent2: '#38d9ff',
    style: 'silk-ribbon',
    eyebrow: 'Raytrace Core',
    heroHeading: 'Light Refracted',
    heroItalic: 'Purely',
    line: 'Browser-native spectral rendering SDK built around dispersion ribbons.',
    story: [
      'Developers inspect live caustic dispersion curves directly on the landing canvas while benchmarking shader throughput.',
      'Crafted in TypeScript and raw GLSL with deterministic 60 FPS scheduling.',
    ],
  },
  {
    id: 14,
    title: 'Nori Botanics',
    cat: 'Editorial',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Botanical Commerce',
    stack: ['Astro', 'GLSL', 'TypeScript'],
    year: '2026',
    scope: 'Sensory Commerce Flagship',
    time: '4 Weeks',
    bg: '#0d140f',
    accent: '#9ad48b',
    accent2: '#f2efe6',
    style: 'moss-branch',
    eyebrow: 'Botanical Lab',
    heroHeading: 'Cold-Pressed',
    heroItalic: 'Origin',
    line: 'Wild-harvested formulation house combining macro flora with calm pacing.',
    story: [
      'Nori Botanics replaces hurried e-commerce grids with deliberate editorial spreads and botanical depth studies.',
      'Every formulation note expands inline so readers never lose their place in the story.',
    ],
  },
  {
    id: 15,
    title: 'Kinetix Watch',
    cat: 'Product Launch',
    status: 'production',
    statusLabel: 'PRODUCTION',
    industry: 'Luxury Horology',
    stack: ['Three.js PBR', 'GLSL', 'React'],
    year: '2026',
    scope: 'Horology Showcase & Dial Lab',
    time: '4 Weeks',
    bg: '#0a0908',
    accent: '#e4be84',
    accent2: '#ffffff',
    style: 'hardware-macro',
    eyebrow: 'Caliber 09',
    heroHeading: 'Machined',
    heroItalic: 'Precision',
    line: 'Grade-5 titanium chronograph reveal with dynamic dial lighting.',
    story: [
      'Interactive bevel reflections reveal sunburst brushing and chamfered bridge geometry in real time inside the browser.',
      'Built from scratch with bespoke normal lighting and zero external video bloat.',
    ],
  },
  {
    id: 16,
    title: 'Monolith Press',
    cat: 'Editorial',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Art Publishing',
    stack: ['React', 'ViewTransitions', 'CSS'],
    year: '2026',
    scope: 'Print Catalogue & Archive',
    time: '3 Weeks',
    bg: '#e6e2da',
    accent: '#14151a',
    accent2: '#2e4de8',
    style: 'iso-architecture',
    eyebrow: 'Edition 14',
    heroHeading: 'Architectural',
    heroItalic: 'Volumes',
    line: 'Independent art book publisher structured around Swiss axonometric grids.',
    story: [
      'High-contrast paper plates let print spreads breathe while keeping edition numbering and binding specs immediately scannable.',
      'Page navigation uses GPU-accelerated crossfades tailored for high-DPI displays.',
    ],
  },

  // =========================================================================
  // RING 2 (9 SCREENS — THIRD TIER)
  // =========================================================================
  {
    id: 17,
    badgeCode: '[ 02 / STUDIO ]',
    title: 'Lead Wright & Personnel',
    cat: 'Studio',
    status: 'lab',
    statusLabel: 'LAB // R&D',
    industry: 'Independent Craft Practice',
    stack: ['Creative Technologist', 'GLSL Architecture', 'TypeScript'],
    year: '2026',
    scope: 'Independent Practice · Worldwide Operations',
    time: 'Est. 2022',
    bg: '#0a0b0f',
    accent: '#ededed',
    accent2: '#8a8f98',
    style: 'studio-personnel',
    eyebrow: '[ 02 / STUDIO ]',
    heroHeading: 'Lead Wright',
    heroItalic: '& Personnel',
    line: 'Creative technologist & digital craft studio operating worldwide.',
    story: [
      'Led by principal creative technologists partnering directly with founders, research labs, and cultural institutions across Zurich, Tokyo, and New York.',
      'Each engagement ships a complete, documented client-owned codebase engineered for longevity and tactile interaction.',
    ],
  },
  {
    id: 18,
    title: 'Mads Studio',
    cat: '3D & WebGL',
    status: 'spec',
    statusLabel: 'SPEC // READY TO SHIP',
    industry: 'Motion & Direction',
    stack: ['Three.js', 'Spline Shaders', 'React'],
    year: '2026',
    scope: 'Interactive Motion Archive',
    time: '3 Weeks',
    bg: '#070f0c',
    accent: '#7dff7a',
    accent2: '#28c7b8',
    style: 'silk-ribbon',
    eyebrow: 'Motion Craft',
    heroHeading: 'Mads',
    heroItalic: 'Matters',
    line: 'Direction practice defined by fluid emerald kinetic typography ribbons.',
    story: [
      'Bold monochrome display letterforms interweave seamlessly with luminous 3D emerald splines in real time.',
      'Designed so every project card plays instantaneously on pointer proximity.',
    ],
  },
  {
    id: 19,
    title: 'Forma Gallery',
    cat: 'Editorial',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Fine Art Museum',
    stack: ['React', 'Custom Shaders', 'Vite'],
    year: '2026',
    scope: 'Sculpture Exhibition Site',
    time: '4 Weeks',
    bg: '#161412',
    accent: '#e09a64',
    accent2: '#f2ece1',
    style: 'gallery-warm',
    eyebrow: 'Room 04 · Milan',
    heroHeading: 'Cast Concrete',
    heroItalic: 'Silence',
    line: 'Contemporary sculpture room paced like a quiet architectural walk.',
    story: [
      'Soft daylight shafts track across concrete plinths while concise exhibition notes stay tucked along generous margins.',
      'Zero modal clutter keeps visitors immersed inside the work.',
    ],
  },
  {
    id: 20,
    title: 'Pulse Telemetry',
    cat: 'Fintech & SaaS',
    status: 'production',
    statusLabel: 'PRODUCTION',
    industry: 'Distributed Systems',
    stack: ['WebGL2', 'GLSL', 'TypeScript'],
    year: '2026',
    scope: 'Observability Cloud Site',
    time: '4 Weeks',
    bg: '#050a14',
    accent: '#18d4a4',
    accent2: '#4868ff',
    style: 'sound-wave',
    eyebrow: '0.2ms Ingestion',
    heroHeading: 'Telemetry',
    heroItalic: 'Distilled',
    line: 'Edge observability engine framed through radial packet rings.',
    story: [
      'Pulse Telemetry replaces noisy admin charts with calm concentric signal rings indicating cluster health at a glance.',
      'Interactive filters let engineers inspect regional latency cleanly inside the hero.',
    ],
  },
  {
    id: 21,
    title: 'Evergreen Log',
    cat: 'Fintech & SaaS',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Observability & Data',
    stack: ['React', 'Three.js', 'TypeScript'],
    year: '2026',
    scope: 'Product Story & Brand System',
    time: '4 Weeks',
    bg: '#2368bf',
    accent: '#d2f046',
    accent2: '#ffffff',
    style: 'moss-branch',
    eyebrow: 'Archive Telemetry',
    heroHeading: 'Every layer',
    heroItalic: 'tells a story.',
    line: 'Historical system records turned into living, searchable strata.',
    story: [
      'Evergreen Log turns forgotten records, scattered logs, and silent activity into structured, human-readable history.',
      'Against a clear cerulean sky, a mossy aged branch anchors italic editorial display type and a sharp acid-lime action pill.',
    ],
  },
  {
    id: 22,
    title: 'Valen Optics',
    cat: 'Product Launch',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Cinema Hardware',
    stack: ['Three.js', 'GLSL', 'React'],
    year: '2026',
    scope: 'Cinema Prime Reveal',
    time: '5 Weeks',
    bg: '#080a10',
    accent: '#d99e4e',
    accent2: '#7ca8ff',
    style: 'hardware-macro',
    eyebrow: 'T1.4 Full Frame',
    heroHeading: 'Anamorphic',
    heroItalic: 'Glass',
    line: 'Cinema prime lens set presented with interactive focus gearing.',
    story: [
      'Directors inspect amber multi-coating sheen and focus throw markings before booking rental sets.',
      'Crisp technical specs live alongside full-bleed optical bokeh samples.',
    ],
  },
  {
    id: 23,
    title: 'Solvay Marine',
    cat: 'Editorial',
    status: 'spec',
    statusLabel: 'WIP // STAGING',
    industry: 'Oceanographic Research',
    stack: ['Canvas2D', 'GLSL', 'TypeScript'],
    year: '2026',
    scope: 'Oceanographic Journal',
    time: '4 Weeks',
    bg: '#141628',
    accent: '#f0b89e',
    accent2: '#9fb8ff',
    style: 'dusk-voyage',
    eyebrow: 'Bathymetry',
    heroHeading: 'Tidal Shelf',
    heroItalic: 'Archive',
    line: 'Deep-sea cartography journal bathed in pastel twilight atmospheric hues.',
    story: [
      'Blush dawn gradients soften deep abyssal sounding profiles into an inviting long-form publication.',
      'Responsive canvas depth charts redraw cleanly on any screen width.',
    ],
  },
  {
    id: 24,
    title: 'Dune Fragrance',
    cat: 'Editorial',
    status: 'spec',
    statusLabel: 'SPEC // READY TO SHIP',
    industry: 'Luxury Fragrance',
    stack: ['Three.js', 'Particles GLSL', 'React'],
    year: '2026',
    scope: 'Editorial Commerce Site',
    time: '4 Weeks',
    bg: '#18110b',
    accent: '#dca66a',
    accent2: '#f6ede2',
    style: 'dusk-voyage',
    eyebrow: 'Extract No. 08',
    heroHeading: 'Mineral Heat',
    heroItalic: '& Resin',
    line: 'Botanical perfumery flagship blending arid stone silhouettes with print craft.',
    story: [
      'Sculptural sandstone horizons anchor each note profile while tactile paper swatches transition cleanly on hover.',
      'Lightweight WebGL dust particles add subtle depth without slowing checkout flows.',
    ],
  },
  {
    id: 25,
    title: 'Relay Networks',
    cat: 'Fintech & SaaS',
    status: 'production',
    statusLabel: 'PRODUCTION',
    industry: 'Edge Networking',
    stack: ['Three.js', 'GLSL', 'Next.js'],
    year: '2026',
    scope: 'Zero-Trust Mesh Flagship',
    time: '4 Weeks',
    bg: '#040816',
    accent: '#2e4de8',
    accent2: '#72d8ff',
    style: 'banking-slab',
    eyebrow: 'Global Edge Mesh',
    heroHeading: 'Encrypted',
    heroItalic: 'Backbone',
    line: 'Enterprise packet routing platform built with glassmorphic 3D nodes.',
    story: [
      'Relay Networks visualizes multi-region failover corridors inside a crisp electric-blue spatial glass card.',
      'Enterprise buyers evaluate throughput SLAs right alongside live topology demos.',
    ],
  },

  // =========================================================================
  // RING 3 (10 SCREENS — OUTER TOP TIER)
  // =========================================================================
  {
    id: 26,
    title: 'Arcadia Cloud',
    cat: 'Fintech & SaaS',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Bare-Metal Compute',
    stack: ['WebGL2', 'React', 'TypeScript'],
    year: '2026',
    scope: 'Developer Infrastructure Launch',
    time: '4 Weeks',
    bg: '#090b10',
    accent: '#4868ff',
    accent2: '#ffffff',
    style: 'gallery-warm',
    eyebrow: 'Bare Metal Mesh',
    heroHeading: 'Build beyond',
    heroItalic: 'the cloud',
    line: 'Low-latency developer infrastructure framed with architectural gridlines.',
    story: [
      'Arcadia Cloud uses architectural concrete textures and crisp monospace rules to distinguish bare-metal workloads.',
      'Engineered to deliver 99 Mobile Lighthouse performance with full WebGL hero interactivity.',
    ],
  },
  {
    id: 27,
    title: 'Torus Compute',
    cat: 'Fintech & SaaS',
    status: 'lab',
    statusLabel: 'LAB // R&D',
    industry: 'AI GPU Fabric',
    stack: ['Three.js', 'GLSL Bloom', 'React'],
    year: '2026',
    scope: 'Metrics Flagship & WebGL Core',
    time: '5 Weeks',
    bg: '#070614',
    accent: '#8a5cff',
    accent2: '#5cc8ff',
    style: 'kinetic-streak',
    eyebrow: '200+ · 500+ · 1.2M+',
    heroHeading: 'Distributed',
    heroItalic: 'Inference',
    line: 'High-density GPU fabric launching with luminous violet ring optics.',
    story: [
      'Key network metrics — 200+ clusters, 500+ regions, 1.2M+ active workers — orbit a glowing plasma torus.',
      'Hovering individual metrics isolates cluster utilization curves smoothly.',
    ],
  },
  {
    id: 28,
    title: 'Verge Knowledge',
    cat: 'Fintech & SaaS',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Enterprise Search AI',
    stack: ['React', 'Custom Shaders', 'Vite'],
    year: '2026',
    scope: 'Enterprise Search Flagship',
    time: '4 Weeks',
    bg: '#061210',
    accent: '#18e09e',
    accent2: '#b6ffe6',
    style: 'silk-ribbon',
    eyebrow: 'Instant Search',
    heroHeading: 'Knowledge',
    heroItalic: 'powered by AI',
    line: 'Company knowledge engine rendered with luminous emerald neural strands.',
    story: [
      'Verge connects scattered internal docs into one semantic index framed by flowing emerald light paths.',
      'A sleek embedded search pill demonstrates sub-50ms retrieval directly in the hero.',
    ],
  },
  {
    id: 29,
    title: 'Lumen Treasury',
    cat: 'Fintech & SaaS',
    status: 'production',
    statusLabel: 'PRODUCTION',
    industry: 'Corporate Banking',
    stack: ['Three.js', 'Glass Shaders', 'React'],
    year: '2026',
    scope: 'AI Banking & Design System',
    time: '5 Weeks',
    bg: '#0a0710',
    accent: '#ff7048',
    accent2: '#ffcaa8',
    style: 'banking-slab',
    eyebrow: 'Next Era Banking',
    heroHeading: 'AI-Driven',
    heroItalic: 'Banking',
    line: 'Modern corporate treasury suite with tactile metallic card renders.',
    story: [
      'Floating glass and brushed copper payment hardware catch warm directional reflections against deep midnight slate.',
      'CFO workflows gain editorial calm without sacrificing instant multi-currency clarity.',
    ],
  },
  {
    id: 30,
    title: 'Apex Carbon',
    cat: 'Product Launch',
    status: 'spec',
    statusLabel: 'WIP // STAGING',
    industry: 'Aerodynamic Mobility',
    stack: ['Three.js', 'Motion GLSL', 'React'],
    year: '2026',
    scope: 'Aerodynamic Frame Reveal',
    time: '6 Weeks',
    bg: '#0b0612',
    accent: '#d946ef',
    accent2: '#60a5fa',
    style: 'kinetic-streak',
    eyebrow: '780g Chassis',
    heroHeading: 'Light as a',
    heroItalic: 'Feather',
    line: 'Ultralight cycling frameset launch driven by high-velocity light trails.',
    story: [
      'Strong by design — diagonal magnesium and violet slipstream trails sweep behind high-contrast technical specs.',
      'Riders inspect tube wall thickness and wind-tunnel drag figures interactively.',
    ],
  },
  {
    id: 31,
    title: 'Deepwater Lab',
    cat: '3D & WebGL',
    status: 'lab',
    statusLabel: 'LAB // R&D',
    industry: 'Marine Documentary',
    stack: ['WebGL2', 'Shaders', 'Astro'],
    year: '2026',
    scope: 'Marine Research Experience',
    time: '4 Weeks',
    bg: '#0a0814',
    accent: '#946bff',
    accent2: '#ffb899',
    style: 'dusk-voyage',
    eyebrow: 'About Explorers',
    heroHeading: 'Open Water',
    heroItalic: 'Expeditions',
    line: 'Deep-ocean filmmaking collective framed against twilight horizon glow.',
    story: [
      'Deepwater Lab chronicles remote maritime expeditions through moody twilight horizons and tactile logbook notes.',
      'Designed to make long-form field dispatches feel effortless on both desktop and phone.',
    ],
  },
  {
    id: 32,
    title: 'Aether Cloud',
    cat: 'Fintech & SaaS',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Object Storage',
    stack: ['GLSL Sunburst', 'React', 'TypeScript'],
    year: '2026',
    scope: 'Cloud Storage Launch',
    time: '4 Weeks',
    bg: '#1c44b8',
    accent: '#90c2ff',
    accent2: '#ffffff',
    style: 'cloud-sunburst',
    eyebrow: 'Zero Egress',
    heroHeading: 'Weightless',
    heroItalic: 'cloud storage',
    line: 'Global object storage launching with radiant sky sunburst shaders.',
    story: [
      'Breaking away from murky server imagery, Aether Cloud floods the screen with airy cerulean light and crisp crystalline rays.',
      'Cost calculators update instantaneously beside atmospheric cloud storage tiers.',
    ],
  },
  {
    id: 33,
    title: 'Bram Furniture',
    cat: 'Editorial',
    status: 'production',
    statusLabel: 'SHIPPED',
    industry: 'Spatial Interiors',
    stack: ['Three.js', 'Next.js', 'Shaders'],
    year: '2025',
    scope: 'Spatial Interior Lookbook',
    time: '4 Weeks',
    bg: '#120d0a',
    accent: '#e08a48',
    accent2: '#f4e8d8',
    style: 'gallery-warm',
    eyebrow: '600,000 Pieces',
    heroHeading: 'Architectural',
    heroItalic: 'Warmth',
    line: 'Modular oak and bronze living spaces lit with warm afternoon sunbeams.',
    story: [
      'Warm interior shafts trace across oiled oak joinery while interactive material swatches swap finishes cleanly.',
      'Engineered so trade architects can pull tear sheets in one click.',
    ],
  },
  {
    id: 34,
    title: 'Vespera Acoustics',
    cat: 'Product Launch',
    status: 'lab',
    statusLabel: 'LAB // R&D',
    industry: 'Studio Monitors',
    stack: ['Three.js', 'GLSL', 'React'],
    year: '2026',
    scope: 'Hardware Controller Reveal',
    time: '4 Weeks',
    bg: '#06080e',
    accent: '#3b82f6',
    accent2: '#ff6a38',
    style: 'hardware-macro',
    eyebrow: 'Tactile DSP',
    heroHeading: 'Tiny joystick',
    heroItalic: 'huge power',
    line: 'Machined desktop studio controller engineered with interactive dial physics.',
    story: [
      'Vespera combines precision CNC aluminum macro lighting with tactile DSP response curves right in the browser.',
      'Every rotary encoder highlights cleanly with real-time rim reflections.',
    ],
  },
  {
    id: 35,
    title: 'Flux Exchange',
    cat: 'Fintech & SaaS',
    status: 'production',
    statusLabel: 'PRODUCTION',
    industry: 'Digital Assets & Trading',
    stack: ['Three.js', 'Refraction GLSL', 'React'],
    year: '2026',
    scope: 'WebGL Strategy Flagship',
    time: '4 Weeks',
    bg: '#040a1c',
    accent: '#2e5bff',
    accent2: '#7cc8ff',
    style: 'banking-slab',
    eyebrow: 'Execution Engine',
    heroHeading: 'Multiply ideas',
    heroItalic: 'amplify impact',
    line: 'High-frequency digital asset exchange sculpted with cobalt glass geometry.',
    story: [
      'Flux Exchange frames institutional orderbook speed behind monolithic cobalt glass blocks and crisp sans-serif copy.',
      'Built from scratch with React, TypeScript, and custom Three.js shaders.',
    ],
  },
];
