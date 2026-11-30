/**
 * SHADERWRIGHT — MASTER STUDIO DATA & CONFIGURATION (v2.0)
 * Single source of truth for studio identity, availability, honest Concept 2026
 * project plates, live Concept Lab directions, client-offer commission modules,
 * studio process, and FAQ entries.
 *
 * NOTE: Search for "TODO_" across this file when ready to drop in your live
 * contact details, form endpoint, and real client builds.
 */

/* ============================================================================
   1. STUDIO IDENTITY, CONTACT & AUTO-EXPIRING AVAILABILITY
   ============================================================================ */

export const STUDIO_BRAND = {
  name: 'Shaderwright',
  shortMark: 'SW',
  tagline: 'Real-time 3D websites, written in GLSL.',
  subline:
    'For filmmakers, motion studios and independent creatives. See a live concept sketch in 48 hours, before you commit.',
  foundedYear: '2026',

  // TODO_CONTACT: Replace with your real email, domain, and location before launch
  email: 'demo@gmail.com',
  domain: 'shaderwright.studio',
  location: 'Remote Worldwide · IST / GMT / EST',

  // TODO_FORM_ENDPOINT: Paste your Formspree, Netlify Forms, or Resend endpoint URL.
  // Example: 'https://formspree.io/f/yourFormId'
  // Leave empty ('') to run in local brief-summary + mailto fallback mode.
  formEndpoint: '',

  // TODO_FOUNDER: Replace with your real name and concise bio for the About modal
  founderName: 'Founder Name [TODO_FOUNDER]',
  founderBio:
    'Independent front-end and WebGL engineer crafting bespoke real-time 3D and editorial websites for directors, motion studios, and technical founders.',

  // Auto-hides automatically in the UI once current date passes expiresAt (ISO YYYY-MM-DD)
  availability: {
    enabled: true,
    label: 'Open for 2 projects · Q1 2027',
    expiresAt: '2027-03-31',
  },
};

/**
 * Evaluates whether the availability status is enabled and still current.
 *
 * @returns {string | null} Active availability label or null if disabled/expired.
 */
export function getActiveAvailabilityLabel() {
  const cfg = STUDIO_BRAND.availability;
  if (!cfg || !cfg.enabled || !cfg.label) return null;
  if (cfg.expiresAt) {
    const expiry = new Date(`${cfg.expiresAt}T23:59:59Z`);
    if (!Number.isNaN(expiry.getTime()) && Date.now() > expiry.getTime()) {
      return null;
    }
  }
  return cfg.label;
}

/* ============================================================================
   2. OPTICAL VIEWPORT PALETTE TOKENS
   Obsidian (#070708), Gallery Bone (#F2EFE9), Ember (#FF441A), Cobalt (#2555FF).
   ============================================================================ */

export const OPTICAL_PALETTE = {
  obsidian: '#070708',
  surface: '#0D0D0F',
  elevated: '#141417',
  bone: '#F2EFE9',
  boneSoft: '#E6E1D8',
  ember: '#FF441A',
  emberDeep: '#D9320E',
  cobalt: '#2555FF',
};

// Backward-compatible alias for any module referencing KILN_PALETTE
export const KILN_PALETTE = {
  char: OPTICAL_PALETTE.obsidian,
  charElevated: OPTICAL_PALETTE.surface,
  bone: OPTICAL_PALETTE.bone,
  boneSoft: OPTICAL_PALETTE.boneSoft,
  ember: OPTICAL_PALETTE.ember,
  emberDeep: OPTICAL_PALETTE.emberDeep,
  cobalt: OPTICAL_PALETTE.cobalt,
};

/* ============================================================================
   3. LIVE CONCEPT LAB — DEFAULT & SAMPLE STUDIO NAMES
   ============================================================================ */

export const DEFAULT_BRAND = 'Maya Rao Films';

export const QUICK_PRESETS = [
  'Maya Rao Films',
  'Kova Motion',
  'Vesper Cuts',
  'Northbound Studio',
];

/**
 * Three interactive website directions rendered live in Stage 04 Lab and
 * fullscreen inside js/previewer.js. Zero fabricated metrics—only concrete
 * architectural deliverables.
 */
export const CONCEPT_DIRECTIONS = [
  {
    id: 'editorial-film',
    index: 0,
    code: '01',
    name: 'Dark Cinema',
    shortLabel: 'Dark Cinema',
    tagline: 'Direct reel playback. Editorial type.',
    ctaLabel: 'Watch Reel',
    theme: 'dark',
    factLabel: '4K poster reel · Credits index · Direct booking',
    turnaround: '7–10 days',
    domainSuffix: 'films.demo',
    accentColor: '#FF441A',
    navItems: ['Selected Cuts', 'Credits', 'Info', 'Contact'],
    deliverables: [
      'Instant poster-to-reel player with zero stall',
      'High-contrast serif & grotesk typography',
      'Filterable credits and director index',
      'Direct producer booking drawer',
    ],
    inspector: {
      eyebrow: 'CONCEPT PREVIEW · DARK CINEMA DIRECTION',
      heroLead:
        'Built for directors, editors, and colorists who need their strongest cut playing in under a second with zero navigation clutter.',
      reelDuration: 'CONCEPT LAYOUT · 16:10 SPEC',
      featuredWorks: [
        {
          code: '01',
          title: 'Commercial Cut — Study 01',
          role: 'Offline Edit & Sound Pacing',
          year: '2026',
          runtime: '01:45',
        },
        {
          code: '02',
          title: 'Narrative Trailer — Study 02',
          role: 'Assembly & Grade',
          year: '2026',
          runtime: '02:10',
        },
        {
          code: '03',
          title: '16mm Short — Study 03',
          role: 'Director Cut',
          year: '2026',
          runtime: '03:20',
        },
      ],
      capabilities: [
        {
          num: '01',
          title: 'Instant Poster-to-Reel Start',
          detail:
            'Lightweight poster frames render first so mobile producers never stall waiting on a 40 MB video.',
        },
        {
          num: '02',
          title: 'Clean Credits Architecture',
          detail:
            'Scan client, director, agency, and role metadata at a glance without hunting through modals.',
        },
        {
          num: '03',
          title: 'Direct Booking Desk',
          detail:
            'Clear availability window and direct contact without third-party agency bloat.',
        },
      ],
      note: 'Concept preview generated live from your studio name. Real video reels and credits replace these placeholders during your build.',
    },
  },
  {
    id: 'bauhaus-studio',
    index: 1,
    code: '02',
    name: 'Editorial Grid',
    shortLabel: 'Editorial Grid',
    tagline: 'Structured layout. Clear case studies.',
    ctaLabel: 'View Index',
    theme: 'light',
    factLabel: 'Swiss grid · Case study system · Editable CMS',
    turnaround: '10–14 days',
    domainSuffix: 'studio.demo',
    accentColor: '#FF441A',
    navItems: ['Work', 'Practice', 'Process', 'Contact'],
    deliverables: [
      'Responsive Swiss editorial grid system',
      'Structured deep-linked case study drawers',
      'Fast static or headless CMS setup',
      'Full Git source code handover',
    ],
    inspector: {
      eyebrow: 'CONCEPT PREVIEW · EDITORIAL GRID DIRECTION',
      heroLead:
        'Built for independent design practices and creative studios that win work through clear writing, structured case studies, and visual restraint.',
      reelDuration: 'CONCEPT LAYOUT · GALLERY BONE',
      featuredWorks: [
        {
          code: '01',
          title: 'Identity & Web System — Study 01',
          role: 'Design System & Front-End',
          year: '2026',
          runtime: 'Concept',
        },
        {
          code: '02',
          title: 'Architectural Monograph — Study 02',
          role: 'Editorial Layout & Typography',
          year: '2026',
          runtime: 'Concept',
        },
        {
          code: '03',
          title: 'Digital Lookbook — Study 03',
          role: 'Art Direction & Build',
          year: '2026',
          runtime: 'Concept',
        },
      ],
      capabilities: [
        {
          num: '01',
          title: 'Strict Typographic Hierarchy',
          detail:
            'Readable proportional body type paired with disciplined hairline spacing on desktop and phone.',
        },
        {
          num: '02',
          title: 'Modular Case Studies',
          detail:
            'Publish new work yourself without touching code or breaking the editorial grid.',
        },
        {
          num: '03',
          title: 'Clean Production Delivery',
          detail:
            'Semantic HTML, CSS design tokens, and zero heavy template bloat.',
        },
      ],
      note: 'Concept preview generated live from your studio name. Final copy, project screens, and brand colors are tailored in your 48-hour sketch.',
    },
  },
  {
    id: 'motion-3d',
    index: 2,
    code: '03',
    name: 'Real-Time 3D',
    shortLabel: 'Real-Time 3D',
    tagline: 'Custom WebGL & GLSL shaders.',
    ctaLabel: 'Explore 3D',
    theme: 'obsidian',
    factLabel: 'Three.js scene · Custom GLSL · Mobile fallback',
    turnaround: '14–18 days',
    domainSuffix: 'webgl.demo',
    accentColor: '#2555FF',
    navItems: ['Scene', 'Studies', 'Stack', 'Inquire'],
    deliverables: [
      'Custom Three.js scene and hand-written GLSL shaders',
      'Adaptive DPR & frame-rate guardrails',
      'Static fallback for low-power devices',
      'Reduced-motion accessibility support',
    ],
    inspector: {
      eyebrow: 'CONCEPT PREVIEW · REAL-TIME 3D DIRECTION',
      heroLead:
        'Built for 3D artists, motion studios, and technical founders who want custom GPU geometry, FBO refraction, and shader interaction running directly in the browser.',
      reelDuration: 'CONCEPT LAYOUT · THREE.JS + GLSL',
      featuredWorks: [
        {
          code: '01',
          title: 'Optical Refraction Study — Study 01',
          role: 'GLSL Shader & FBO Pipeline',
          year: '2026',
          runtime: 'Interactive',
        },
        {
          code: '02',
          title: 'Scroll-Linked Camera Reel — Study 02',
          role: 'WebGL Direction & Motion',
          year: '2026',
          runtime: 'Interactive',
        },
        {
          code: '03',
          title: 'Hardware Product Stage — Study 03',
          role: 'Lighting, Shaders & Optimization',
          year: '2026',
          runtime: 'Interactive',
        },
      ],
      capabilities: [
        {
          num: '01',
          title: 'Custom GLSL & Optical Materials',
          detail:
            'Hand-written vertex/fragment shaders and studio lighting rigs tuned to your brand.',
        },
        {
          num: '02',
          title: 'Strict Performance Budget',
          detail:
            'Capped DPR, tab-visibility pause, and automatic effect step-down so phones stay cool.',
        },
        {
          num: '03',
          title: 'Semantic HTML Underneath',
          detail:
            'Accessible headings, crawlable SEO content, and keyboard navigation remain intact.',
        },
      ],
      note: 'Concept preview generated live from your studio name. Replace with your real 3D models, WebM loops, or custom shaders.',
    },
  },
];

/* ============================================================================
   4. STAGE 02 WORK TUNNEL — HONEST "CONCEPT · 2026" ARCHITECTURAL PLATES
   TODO_REAL_PROJECT: Replace these 4 entries with your real builds (and any
   self-initiated studies you want to showcase). Add a local 16:10 screenshot
   or poster path to `mediaUrl` when ready; until then, each screen renders its
   own live real-time GLSL architectural plate + 2K Swiss typography.
   ============================================================================ */

export const SATELLITE_PROJECTS = [
  {
    id: 'project-01',
    slug: 'project-01',
    code: 'PRJ-01',
    statusBadge: 'Concept · 2026',
    title: 'Project 01 — Director Reel',
    client: 'Self-Initiated Study [TODO_REAL_PROJECT]',
    category: 'Film & Reel Site',
    summary:
      'Obsidian-ground portfolio architecture built for instant 4K reel playback and scannable credits.',
    year: '2026',
    role: 'Design, Front-End & Motion',
    timeline: 'Concept Study · 2026',
    stack: ['HTML / CSS', 'Three.js', 'GLSL Transitions', 'Vite'],
    accentColor: '#FF441A',
    secondaryColor: '#2555FF',
    palette: ['#070708', '#F2EFE9', '#FF441A', '#2555FF'],
    // TODO_REAL_PROJECT: Optional local 16:10 screenshot or poster image path
    mediaUrl: '',
    liveDomain: 'Concept · 2026 (Slot 01)',
    uiSpec: {
      variant: 'cinema-reel',
      siteName: 'PROJECT 01',
      headline: 'Selected Commercial & Narrative Cuts',
      kicker: 'DIRECTOR REEL · 24FPS · 2026',
      cta: 'Play 01:40 Reel',
      tags: ['Commercial', 'Music Video', '16mm Grade'],
    },
    brief:
      'Placeholder slot for your first shipped build. Demonstrates how a director or editor can surface their strongest reel immediately with zero preloader friction.',
    whatWeBuilt:
      'Custom 16:10 reel stage, keyboard-indexed credits table, poster-first video streaming, and a direct booking drawer.',
    result:
      'Concept study (2026). Replace this field with verified project outcomes once your live build is added.',
  },
  {
    id: 'project-02',
    slug: 'project-02',
    code: 'PRJ-02',
    statusBadge: 'Concept · 2026',
    title: 'Project 02 — Motion Studio',
    client: 'Self-Initiated Study [TODO_REAL_PROJECT]',
    category: 'Real-Time 3D & Shaders',
    summary:
      'Interactive Three.js flagship pairing live FBO refraction, scroll-velocity shaders, and sharp editorial type.',
    year: '2026',
    role: 'WebGL Engineering & UI Design',
    timeline: 'Concept Study · 2026',
    stack: ['Three.js', 'Custom GLSL', 'Damped Scroll', 'Web Audio'],
    accentColor: '#2555FF',
    secondaryColor: '#FF441A',
    palette: ['#070708', '#F2EFE9', '#2555FF', '#FF441A'],
    mediaUrl: '',
    liveDomain: 'Concept · 2026 (Slot 02)',
    uiSpec: {
      variant: 'webgl-lab',
      siteName: 'PROJECT 02',
      headline: 'Spatial Motion & Real-Time Systems',
      kicker: 'THREE.JS · GLSL · INTERACTIVE',
      cta: 'Launch Scene',
      tags: ['Shaders', '3D Stage', 'Sound'],
    },
    brief:
      'Placeholder slot for your second shipped build. Demonstrates a real-time WebGL showcase where GPU craftsmanship frames the work instead of compromising legibility.',
    whatWeBuilt:
      'Scroll-velocity vertex bending shader, responsive 16:10 gallery plates, raycast inspect reticle, and clean static fallback mode.',
    result:
      'Concept study (2026). Replace with real client details and verifiable outcomes when ready.',
  },
  {
    id: 'project-03',
    slug: 'project-03',
    code: 'PRJ-03',
    statusBadge: 'Concept · 2026',
    title: 'Project 03 — Editorial Archive',
    client: 'Self-Initiated Study [TODO_REAL_PROJECT]',
    category: 'Editorial & Archive',
    summary:
      'Stark Gallery Bone Swiss index for cataloging visual monographs, physical objects, and technical notes.',
    year: '2026',
    role: 'Art Direction & Front-End',
    timeline: 'Concept Study · 2026',
    stack: ['Semantic HTML', 'CSS Grid', 'Modular JS', 'CMS Ready'],
    accentColor: '#FF441A',
    secondaryColor: '#524F4A',
    palette: ['#F2EFE9', '#070708', '#FF441A', '#66615B'],
    mediaUrl: '',
    liveDomain: 'Concept · 2026 (Slot 03)',
    uiSpec: {
      variant: 'editorial-index',
      siteName: 'PROJECT 03',
      headline: 'Indexed Monograph & Visual Archive',
      kicker: 'SWISS GRID · GALLERY BONE · 2026',
      cta: 'Browse Index',
      tags: ['Archive', 'Typography', 'CMS'],
    },
    brief:
      'Concept study exploring stark, high-contrast editorial presentation on Gallery Bone surfaces with strict WCAG AA legibility.',
    whatWeBuilt:
      'Structured index filters, deep-linked slide-over project dossiers, and crisp print-inspired typographic hierarchy.',
    result:
      'Concept study (2026). Keep as a labeled concept or replace with a shipped build.',
  },
  {
    id: 'project-04',
    slug: 'project-04',
    code: 'PRJ-04',
    statusBadge: 'Concept · 2026',
    title: 'Project 04 — Product Showcase',
    client: 'Self-Initiated Study [TODO_REAL_PROJECT]',
    category: 'Interactive Product 3D',
    summary:
      'Tactile 3D optical inspection stage pairing live GLSL surface shaders with scannable hardware specs.',
    year: '2026',
    role: '3D Lighting, Shaders & UI',
    timeline: 'Concept Study · 2026',
    stack: ['Three.js', 'FBO Refraction', 'GLSL', 'Responsive UI'],
    accentColor: '#FF441A',
    secondaryColor: '#2555FF',
    palette: ['#070708', '#F2EFE9', '#FF441A', '#2555FF'],
    mediaUrl: '',
    liveDomain: 'Concept · 2026 (Slot 04)',
    uiSpec: {
      variant: 'product-stage',
      siteName: 'PROJECT 04',
      headline: 'Physical Light & Optical Inspection',
      kicker: 'OPTICAL STAGE · OBJECT SPECS · 2026',
      cta: 'Inspect Object',
      tags: ['Optics', 'Lighting', 'Specs'],
    },
    brief:
      'Concept study showing how industrial designers and hardware teams can combine real-time GPU refraction with plain, scannable specification sheets.',
    whatWeBuilt:
      'Custom optical shader pipeline (`Wire | Flat | Lit | Final`), drag-to-orbit inspection, and structured specification drawer.',
    result:
      'Concept study (2026). Keep as a labeled concept or replace with a shipped build.',
  },
];

/* ============================================================================
   5. STAGE 03 (VISION) — PLAIN-VOICE MANIFESTO & 3 VERIFIABLE FACTS
   ============================================================================ */

export const CINEMA_VISION = {
  eyebrow: '03 / WHY SHADERWRIGHT',
  headline: "Most creative portfolios look like everyone else's. Yours shouldn't.",
  subcopy:
    'We build custom real-time 3D and editorial websites from scratch—plain structure, legible type, and shaders that earn their keep.',
  facts: [
    {
      code: '01',
      title: 'You see it before you pay',
      detail:
        'Start with a free 48-hour homepage concept built around your real name and work before committing a dollar.',
    },
    {
      code: '02',
      title: 'Engineered for real devices',
      detail:
        'Capped pixel ratios, automatic reduced-motion support, and clean static fallbacks so phones stay responsive.',
    },
    {
      code: '03',
      title: 'You own 100% of the code',
      detail:
        'Clean Git repository handed over at launch. Host anywhere you want with zero platform lock-in.',
    },
  ],
};

/* ============================================================================
   6. STAGE 05 (PRICING & SCOPE) — CLIENT-OFFER BUILDER & CURRENCY CONFIG
   ============================================================================ */

export const BUDGET_CURRENCIES = [
  { code: 'USD', symbol: '$', min: 500, max: 15000, step: 100, defaultOffer: 2500 },
  { code: 'INR', symbol: '₹', min: 40000, max: 1200000, step: 5000, defaultOffer: 180000 },
  { code: 'EUR', symbol: '€', min: 500, max: 14000, step: 100, defaultOffer: 2300 },
];

export const SERVICES_TIERS = [
  {
    id: 'concept-sprint',
    code: '01',
    name: '48-Hour Concept Sketch',
    days: 2,
    timeline: '2 days',
    tag: 'Free First Step',
    locked: true,
    defaultSelected: true,
    summary:
      'One homepage layout tailored to your name and reel, delivered as a live link within 48 hours. Limited to 1 direction and 1 revision before kickoff.',
  },
  {
    id: 'core-website',
    code: '02',
    name: 'Custom Multi-Page Website',
    days: 10,
    timeline: '10 days',
    tag: 'Core Build',
    locked: false,
    defaultSelected: true,
    summary:
      'Full responsive build, readable editorial typography, fast video/image handling, CMS setup if needed, and production deployment.',
  },
  {
    id: 'webgl-shaders',
    code: '03',
    name: 'Real-Time WebGL & GLSL Shaders',
    days: 5,
    timeline: '+5 days',
    tag: '3D Layer',
    locked: false,
    defaultSelected: true,
    summary:
      'Custom Three.js geometry, FBO refraction or custom transition shaders, DPR capping, and clean mobile fallbacks.',
  },
  {
    id: 'brand-identity',
    code: '04',
    name: 'Brand Mark & Type System',
    days: 3,
    timeline: '+3 days',
    tag: 'Optional',
    locked: false,
    defaultSelected: false,
    summary:
      'Custom wordmark or monogram seal, architectural color tokens, and reusable visual guidelines.',
  },
  {
    id: 'sound-design',
    code: '05',
    name: 'Procedural Web Audio',
    days: 2,
    timeline: '+2 days',
    tag: 'Optional',
    locked: false,
    defaultSelected: false,
    summary:
      'Subtle opt-in Web Audio soundscape and tactile hover/click cues—muted by default with clean fade controls.',
  },
];

/* ============================================================================
   7. TRUST LAYER DATA — PROCESS & FAQ
   ============================================================================ */

export const STUDIO_PROCESS = [
  {
    step: '01',
    title: 'Short Brief',
    detail: 'Share your work, goals, and what you want to invest. No long discovery decks.',
  },
  {
    step: '02',
    title: 'Free 48h Concept',
    detail: 'Receive a live interactive homepage sketch built around your name before you commit.',
  },
  {
    step: '03',
    title: 'Build & Iterate',
    detail: 'Weekly staging links with direct feedback rounds on real desktop and mobile browsers.',
  },
  {
    step: '04',
    title: 'Launch & Handover',
    detail: 'Production deploy, SEO setup, performance check, and full source repository transfer.',
  },
];

export const STUDIO_FAQ = [
  {
    q: 'How does the client-offer pricing work?',
    a: 'Pick the deliverables you need and propose a budget that fits your stage. We review every brief within 24 hours and either accept your offer or suggest a tighter scope that fits your number.',
  },
  {
    q: 'What is included in the free 48-hour concept sketch?',
    a: 'One live homepage preview tailored to your studio name and work—no obligation to continue. It covers the hero and visual direction (not inner pages or backend wiring).',
  },
  {
    q: 'Who owns the code and where is it hosted?',
    a: 'You own 100% of the source code upon final payment. We deploy to Netlify, Vercel, Cloudflare Pages, or your own host with zero recurring studio lock-in.',
  },
  {
    q: 'How are revisions and CMS edits handled?',
    a: 'Every build includes two structured revision rounds before launch. If you want to update projects yourself, we wire a lightweight headless CMS or clean JSON data file.',
  },
];

/**
 * Legacy export alias preserved for full backward compatibility.
 */
export const ABOUT_PROFILE = {
  eyebrow: 'SHADERWRIGHT // EST. 2026',
  headline: STUDIO_BRAND.tagline,
  body: STUDIO_BRAND.founderBio,
  availability: getActiveAvailabilityLabel() || 'Accepting project briefs',
  location: STUDIO_BRAND.location,
  email: STUDIO_BRAND.email,
  stack: ['Three.js / GLSL', 'Semantic HTML & CSS', 'Vite', 'Web Audio'],
};