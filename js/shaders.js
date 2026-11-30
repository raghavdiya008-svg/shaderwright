/**
 * SHADERWRIGHT — OPTICAL VIEWPORT & FBO REFRACTION GLSL LIBRARY
 * Six production shaders engineered for WebGL2 / ANGLE (Intel Iris safe):
 *   1. OPTICAL_CRYSTAL_SHADER   — 4-mode pipeline (Wire / Flat / Lit / Final)
 *                                 with 6-band Snell dispersion, Beer-Lambert
 *                                 obsidian absorption, internal TIR caustics,
 *                                 and negative-fill studio softbox optics.
 *   2. FLOOR_REFLECTION_SHADER  — Anti-aliased fwidth() architectural mirror
 *                                 grid with live crystal caustic pool.
 *   3. KILN_BACKDROP_SHADER     — Deep obsidian (#070708) <-> Gallery Bone
 *                                 (#F2EFE9) OKLCH cyclorama + optical flash.
 *   4. WORK_SCREEN_SHADER       — Stage 02 16:10 screens: 4 sharp generative
 *                                 studies + full-bleed real media path.
 *   5. KILN_APERTURE_SHADER     — Stage 00 precision optical aperture loader.
 *   6. KILN_SHELF_SHADER        — Stage 04/05 architectural depth lattice.
 *   7. CURSOR_HEAT_SHADER       — Subtle optical pointer shimmer.
 */

/* ============================================================================
   1. HERO & VISION — OPTICAL CRYSTAL GLASS SHADER (WIRE / FLAT / LIT / FINAL)
   Mode 0: Anti-aliased barycentric wireframe (Houdini/C4D viewport style)
   Mode 1: True flat-faceted normals via screen-space derivatives (dFdx/dFdy)
   Mode 2: Negative-fill brushed dark-mineral PBR studio lighting (GGX)
   Mode 3: Deep obsidian refractive glass with 6-band chromatic dispersion,
           internal amber/ice caustic blades, and smoked-crystal Bone mode
   ============================================================================ */

export const OPTICAL_CRYSTAL_SHADER = {
  vertexShader: /* glsl */ `
    attribute vec3 aBarycentric;

    varying vec3 vNormalWorld;
    varying vec3 vViewDir;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vBary;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      vLocalPos = position;
      vBary = aBarycentric;

      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPos = worldPos.xyz;
      vNormalWorld = normalize(mat3(modelMatrix) * normal);
      vViewDir = normalize(cameraPosition - worldPos.xyz);

      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,

  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform float uIOR;          // Physical Index of Refraction (1.05 -> 2.20)
    uniform float uDispersion;   // Chromatic dispersion spread (0.00 -> 0.65)
    uniform float uRenderMode;   // 0: Wire | 1: Flat | 2: Lit | 3: Final Glass
    uniform float uLightMix;     // 0.0: Obsidian (#070708) | 1.0: Gallery Bone (#F2EFE9)
    uniform float uPulse;        // Interactive impulse (0.0 -> 1.0)
    uniform float uOpacity;      // Stage envelope opacity
    uniform float uVelocity;     // Scroll velocity coupling
    uniform vec2 uPointer;       // Normalized pointer (0..1)
    uniform vec2 uResolution;    // Drawing buffer pixels
    uniform sampler2D uBackbuffer;

    varying vec3 vNormalWorld;
    varying vec3 vViewDir;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vBary;
    varying vec2 vUv;

    // Safe power helper (prevents NaN artifacts on D3D11 / Intel Iris drivers)
    float spow(float x, float p) {
      return pow(max(x, 0.0001), p);
    }

    // 6-band physical spectral weighting (Red -> Amber -> Yellow -> Cyan -> Cobalt -> Violet)
    vec3 spectralWeight(float t) {
      vec3 r = vec3(1.00, 0.14, 0.04) * exp(-pow((t - 0.08) * 3.8, 2.0));
      vec3 o = vec3(1.00, 0.56, 0.10) * exp(-pow((t - 0.28) * 4.0, 2.0));
      vec3 g = vec3(0.45, 0.96, 0.42) * exp(-pow((t - 0.48) * 4.0, 2.0));
      vec3 c = vec3(0.12, 0.80, 1.00) * exp(-pow((t - 0.68) * 4.0, 2.0));
      vec3 b = vec3(0.24, 0.40, 1.00) * exp(-pow((t - 0.88) * 3.8, 2.0));
      return r + o + g + c + b;
    }

    // Studio softbox reflection evaluator (sharp darkroom softboxes + negative-fill black strips)
    vec3 sampleStudioSoftboxes(vec3 R, vec2 ptr, float lightMix) {
      vec3 d = normalize(R + vec3(0.0001));
      float az = atan(d.x, d.z);
      float el = d.y;

      // Primary tall left architectural softbox (sharp vertical specular ribbon)
      float sb1X = smoothstep(0.36, 0.14, abs(az + 0.95 - ptr.x * 0.45));
      float sb1Y = smoothstep(0.68, 0.28, abs(el - 0.26 + ptr.y * 0.25));
      float sb1 = sb1X * sb1Y;

      // Secondary narrow right cool-ice rim strip
      float sb2X = smoothstep(0.22, 0.06, abs(az - 1.18 - ptr.x * 0.35));
      float sb2Y = smoothstep(0.74, 0.20, abs(el - 0.05));
      float sb2 = sb2X * sb2Y;

      // Lower ember floor-bounce strip (warm reflection under lower crystal bevels)
      float sb3 = smoothstep(-0.08, -0.58, el) * smoothstep(1.3, 0.1, abs(az + 0.15));

      // Overhead skylight bar (dominant in Gallery Bone mode)
      float sky = smoothstep(0.42, 0.88, el);

      vec3 darkEnv = vec3(0.015, 0.016, 0.020);
      darkEnv += vec3(1.00, 0.95, 0.88) * sb1 * 1.45;
      darkEnv += vec3(0.66, 0.82, 1.00) * sb2 * 1.10;
      darkEnv += vec3(1.00, 0.30, 0.11) * sb3 * 0.62;
      darkEnv += vec3(0.85, 0.88, 0.96) * sky * 0.28;

      // High-contrast gallery cyclorama with deliberate dark negative-fill flags
      float negFlagLeft  = smoothstep(0.55, 0.15, abs(az + 0.55));
      float negFlagRight = smoothstep(0.45, 0.12, abs(az - 0.72));
      vec3 boneEnv = vec3(0.92, 0.90, 0.86) * (0.52 + 0.48 * sky);
      boneEnv *= (1.0 - negFlagLeft * 0.78);
      boneEnv *= (1.0 - negFlagRight * 0.64);
      boneEnv += vec3(1.00, 0.99, 0.97) * sb1 * 0.95;
      boneEnv += vec3(0.18, 0.38, 0.96) * sb2 * 0.45;
      boneEnv += vec3(1.00, 0.30, 0.11) * sb3 * 0.32;

      return mix(darkEnv, boneEnv, lightMix);
    }

    // Subtle refracted darkroom architecture behind the crystal (enhances FBO depth)
    vec3 sampleRefractedEnvironment(vec3 refrDir, float lightMix) {
      vec3 d = normalize(refrDir + vec3(0.0001));
      // Project onto an imaginary floor plane below the crystal for real internal floor warp
      float tFloor = (-2.15 - vWorldPos.y) / min(d.y, -0.08);
      vec2 hitXZ = vWorldPos.xz + d.xz * clamp(tFloor, 0.0, 14.0);
      vec2 grid = abs(fract(hitXZ * 0.95 - 0.5) - 0.5);
      float line = 1.0 - smoothstep(0.015, 0.055, min(grid.x, grid.y));
      float floorMask = smoothstep(-0.04, -0.24, d.y) * exp(-length(hitXZ) * 0.22);

      // Warm ember floor hotspot refracted cleanly up into the crystal belly
      float baseHotspot = exp(-dot(hitXZ, hitXZ) * 0.85) * floorMask;

      vec3 darkRefr = vec3(0.02, 0.022, 0.028);
      darkRefr += vec3(0.32, 0.36, 0.46) * line * floorMask * 0.42;
      darkRefr += vec3(1.00, 0.32, 0.10) * baseHotspot * 0.95;

      vec3 boneRefr = vec3(0.84, 0.82, 0.78);
      boneRefr -= vec3(0.20, 0.19, 0.18) * line * floorMask * 0.35;
      boneRefr += vec3(0.95, 0.30, 0.12) * baseHotspot * 0.28;

      return mix(darkRefr, boneRefr, lightMix);
    }

    // GGX specular microfacet lobe
    float ggxSpec(vec3 N, vec3 V, vec3 L, float roughness) {
      vec3 H = normalize(L + V + vec3(0.0001));
      float ndh = max(dot(N, H), 0.0);
      float a = roughness * roughness;
      float a2 = a * a;
      float denom = ndh * ndh * (a2 - 1.0) + 1.0;
      return a2 / max(3.14159265 * denom * denom, 0.0005);
    }

    // ACES Filmic Tonemapper (keeps deep obsidian black and caustic cores luminous)
    vec3 acesFilm(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / max(x * (c * x + d) + e, vec3(0.0001)), 0.0, 1.0);
    }

    void main() {
      vec3 N = normalize(vNormalWorld + vec3(0.0001));
      vec3 V = normalize(vViewDir + vec3(0.0001));
      if (!gl_FrontFacing) N = -N;

      float ndotv = clamp(dot(N, V), 0.0, 1.0);
      vec2 ptr = (uPointer - 0.5) * 2.0;

      // ======================================================================
      // MODE 0: WIRE — Anti-Aliased Barycentric CAD Viewport
      // ======================================================================
      if (uRenderMode < 0.5) {
        float wireEdge = 0.0;
        if (length(vBary) > 0.05) {
          vec3 dB = fwidth(vBary);
          vec3 a3 = smoothstep(vec3(0.0), dB * 1.25, vBary);
          wireEdge = 1.0 - min(min(a3.x, a3.y), a3.z);
        } else {
          // Graceful fallback if mesh lacks barycentric attribute
          vec2 g = abs(fract(vUv * vec2(28.0, 18.0) - 0.5) - 0.5) / max(fwidth(vUv * vec2(28.0, 18.0)), vec2(0.001));
          wireEdge = 1.0 - clamp(min(g.x, g.y), 0.0, 1.0);
        }

        float rim = spow(1.0 - ndotv, 2.8);
        vec3 baseFill = mix(vec3(0.035, 0.036, 0.042), vec3(0.88, 0.86, 0.82), uLightMix);
        vec3 lineBase = mix(vec3(0.62, 0.66, 0.74), vec3(0.14, 0.13, 0.12), uLightMix);
        vec3 emberAccent = vec3(1.00, 0.27, 0.10);

        vec3 lineCol = mix(lineBase, emberAccent, rim * 0.85 + uPulse * 0.35);
        vec3 col = mix(baseFill, lineCol, wireEdge * (0.48 + 0.52 * rim));
        col += emberAccent * rim * 0.18;

        gl_FragColor = vec4(col, clamp(uOpacity * (0.86 + wireEdge * 0.14), 0.0, 1.0));
        return;
      }

      // ======================================================================
      // MODE 1: FLAT — Screen-Space Faceted Cut-Quartz Normals
      // ======================================================================
      if (uRenderMode < 1.5) {
        vec3 fN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)) + vec3(0.0001));
        if (dot(fN, V) < 0.0) fN = -fN;

        vec3 L1 = normalize(vec3(-1.4 + ptr.x, 1.6 - ptr.y, 1.8));
        vec3 L2 = normalize(vec3(1.8, -0.7, 1.0));
        float diff1 = max(dot(fN, L1), 0.0);
        float diff2 = max(dot(fN, L2), 0.0);
        float fRim = spow(1.0 - clamp(dot(fN, V), 0.0, 1.0), 3.2);

        vec3 albedo = mix(vec3(0.10, 0.105, 0.115), vec3(0.20, 0.19, 0.18), uLightMix);
        vec3 col = albedo * (0.28 + diff1 * 1.15);
        col += vec3(1.00, 0.34, 0.14) * diff2 * 0.26;
        col += vec3(0.88, 0.92, 1.00) * fRim * 0.38;

        gl_FragColor = vec4(acesFilm(col), clamp(uOpacity, 0.0, 1.0));
        return;
      }

      // ======================================================================
      // MODE 2: LIT — Studio Brushed Dark-Chrome / Smoked-Obsidian PBR
      // ======================================================================
      if (uRenderMode < 2.5) {
        vec3 R = reflect(-V, N);
        vec3 env = sampleStudioSoftboxes(R, ptr, uLightMix);

        vec3 Lkey = normalize(vec3(-1.5 + ptr.x * 1.2, 1.6 - ptr.y * 0.8, 1.9));
        vec3 Lrim = normalize(vec3(1.7, -0.5, 1.1));

        float fLit = 0.08 + 0.92 * spow(1.0 - ndotv, 4.0);
        float sKey = ggxSpec(N, V, Lkey, 0.18) * 0.42;
        float sRim = ggxSpec(N, V, Lrim, 0.26) * 0.22;

        vec3 base = mix(vec3(0.03, 0.032, 0.038), vec3(0.11, 0.105, 0.10), uLightMix);
        vec3 col = base * (0.55 + 0.45 * max(dot(N, Lkey), 0.0));
        col += env * fLit * 0.92;
        col += vec3(1.00, 0.96, 0.90) * sKey;
        col += vec3(0.32, 0.56, 1.00) * sRim;

        gl_FragColor = vec4(acesFilm(col), clamp(uOpacity, 0.0, 1.0));
        return;
      }

      // ======================================================================
      // MODE 3: FINAL — DEEP OBSIDIAN OPTICAL CRYSTAL & 6-BAND FBO REFRACTION
      // ======================================================================
      float safeIOR = clamp(uIOR, 1.05, 2.35);
      float safeDisp = clamp(uDispersion, 0.0, 0.65);

      // True dielectric Fresnel (F0 derived directly from uIOR)
      float f0 = pow((safeIOR - 1.0) / (safeIOR + 1.0), 2.0);
      float fresnel = f0 + (1.0 - f0) * spow(1.0 - ndotv, 4.4);
      float razorRim = spow(1.0 - ndotv, 6.2);

      // 1. 6-Band Spectral Snell Refraction through Live FBO Backbuffer
      vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
      vec3 viewNormal = normalize((viewMatrix * vec4(N, 0.0)).xyz + vec3(0.0001));

      vec3 refractedAccum = vec3(0.0);
      vec3 weightAccum = vec3(0.0001);
      float refrScale = (safeIOR - 1.0) * 0.135;

      for (int i = 0; i < 6; i++) {
        float t = float(i) / 5.0;
        float bandIOR = safeIOR + (t - 0.5) * safeDisp * 0.55;
        vec3 refrVec = refract(-V, N, 1.0 / max(bandIOR, 1.02));
        if (length(refrVec) < 0.01) refrVec = reflect(-V, N); // Total Internal Reflection

        float bandShift = refrScale * (1.0 + (t - 0.5) * safeDisp * 1.45);
        vec2 sampleUv = clamp(screenUv - viewNormal.xy * bandShift, vec2(0.004), vec2(0.996));

        vec3 fboSample = texture2D(uBackbuffer, sampleUv).rgb;
        vec3 envRefr = sampleRefractedEnvironment(refrVec, uLightMix);

        // Blend real FBO backbuffer with crisp darkroom refracted architecture
        vec3 bandSample = fboSample * 0.72 + envRefr * 0.42;
        vec3 w = spectralWeight(t);
        refractedAccum += bandSample * w;
        weightAccum += w;
      }
      vec3 transmitted = refractedAccum / weightAccum;

      // 2. Beer-Lambert Volumetric Optical Absorption
      // Keeps center deep, glassy smoked obsidian (never opaque tan/peach!)
      float opticalThickness = mix(0.22, 2.15, spow(ndotv, 0.82));
      vec3 darkAbsorb = exp(-opticalThickness * vec3(1.55, 1.95, 2.40));
      vec3 boneAbsorb = exp(-opticalThickness * vec3(1.38, 1.32, 1.24));
      transmitted *= mix(darkAbsorb, boneAbsorb, uLightMix);

      // Subtle deep-glass clarity floor so refracted background grid remains visible
      transmitted = mix(transmitted, transmitted * 1.35 + vec3(0.008, 0.010, 0.015), 1.0 - uLightMix);

      // 3. Razor-Sharp Internal Total-Internal-Reflection Caustic Filaments
      // Matches the crisp sweeping amber & ice-blue internal light blades in the reference
      vec3 primaryRefr = refract(-V, N, 1.0 / safeIOR);
      if (length(primaryRefr) < 0.01) primaryRefr = reflect(-V, N);
      vec3 internalBounce = reflect(primaryRefr, -N);

      float flutePhase = atan(vLocalPos.z, vLocalPos.x) * 3.0 + vLocalPos.y * 1.45;
      float dispBoost = 0.55 + safeDisp * 1.85;

      // Crisp incandescent ember/amber internal caustic blade (sweeps lower-left & spine)
      vec3 emberAxis = normalize(vec3(-0.72 + ptr.x * 0.35, -0.34 + sin(uTime * 0.35) * 0.08, 0.60));
      float caustEmberRaw = max(dot(internalBounce, emberAxis), 0.0);
      float caustBladeA = spow(caustEmberRaw, 18.0) * 1.15;
      float caustCoreA  = spow(caustEmberRaw, 46.0) * 1.55;
      float fluteModA   = 0.55 + 0.45 * spow(0.5 + 0.5 * sin(flutePhase - uTime * 0.45), 3.0);

      // Sharp optical ice-blue / silver internal caustic ribbon (right bevel)
      vec3 iceAxis = normalize(vec3(0.76 - ptr.x * 0.30, 0.28, 0.58));
      float caustIceRaw = max(dot(internalBounce, iceAxis), 0.0);
      float caustBladeB = spow(caustIceRaw, 16.0) * 0.95;
      float caustCoreB  = spow(caustIceRaw, 42.0) * 1.25;

      // Thin secondary internal prism line along sculpted ridges (strictly narrow!)
      float ridgeLine = spow(1.0 - abs(sin(flutePhase * 0.5 + dot(N, V) * 2.4)), 24.0);
      float ridgeMask = smoothstep(0.15, 0.78, 1.0 - ndotv);

      vec3 emberColor = vec3(1.00, 0.28, 0.09);
      vec3 amberCore  = vec3(1.00, 0.80, 0.52);
      vec3 iceBlue    = vec3(0.32, 0.62, 1.00);
      vec3 iceWhite   = vec3(0.92, 0.96, 1.00);

      vec3 internalCaustics =
        (emberColor * caustBladeA + amberCore * caustCoreA) * fluteModA * dispBoost +
        (iceBlue * caustBladeB + iceWhite * caustCoreB) * (0.65 + safeDisp * 1.2) +
        mix(emberColor, iceBlue, smoothstep(-0.35, 0.45, N.x)) * ridgeLine * ridgeMask * 0.52;

      // Attenuate internal glow gently on Gallery Bone so smoked crystal reads sculptural & chic
      internalCaustics *= mix(1.0 + uPulse * 0.45, 0.46 + uPulse * 0.25, uLightMix);

      // 4. Negative-Fill Studio Softbox Reflections & Microfacet Specular
      vec3 R = reflect(-V, N);
      vec3 envReflect = sampleStudioSoftboxes(R, ptr, uLightMix);

      vec3 Lkey = normalize(vec3(-1.35 + ptr.x * 1.3, 1.65 - ptr.y * 0.9, 1.95));
      vec3 Lrim = normalize(vec3(1.55 - ptr.x * 0.6, -0.45, 1.10));
      float specKey = ggxSpec(N, V, Lkey, 0.075) * 0.34;
      float specRim = ggxSpec(N, V, Lrim, 0.110) * 0.18;

      // Chromatic grazing rim dispersion (thin ember on left edge, ice-cyan on right edge)
      float sideSplit = smoothstep(-0.55, 0.55, N.x + ptr.x * 0.25);
      vec3 rimSpectrum = mix(
        mix(emberColor, amberCore, 0.35),
        mix(iceBlue, iceWhite, 0.55),
        sideSplit
      );

      // 5. Final Physical Glass Composite
      vec3 col = mix(transmitted, envReflect, clamp(fresnel * 0.94, 0.0, 0.94));
      col += internalCaustics * (1.0 - fresnel * 0.45);
      col += rimSpectrum * razorRim * mix(1.35, 0.55, uLightMix) * (0.75 + safeDisp * 0.85);
      col += iceWhite * specKey * mix(1.0, 0.78, uLightMix);
      col += mix(emberColor, iceWhite, sideSplit) * specRim * 0.75;

      // Gallery Bone dark edge definition (gives real smoked-flint silhouette contrast on #F2EFE9)
      float boneSilhouette = smoothstep(0.55, 0.94, 1.0 - ndotv) * (1.0 - razorRim);
      col = mix(col, col * 0.42, boneSilhouette * uLightMix * 0.65);

      col = acesFilm(col);
      float finalAlpha = clamp(uOpacity * (0.94 + razorRim * 0.06), 0.0, 1.0);
      gl_FragColor = vec4(col, finalAlpha);
    }
  `,
};

/* ============================================================================
   2. GROUNDED MIRRORED PERSPECTIVE FLOOR GRID + LIVE CRYSTAL CAUSTIC POOL
   Anti-aliased fwidth() architectural grid on a dark obsidian floor mirror
   with real-time ember/ice caustic reflection directly beneath the crystal.
   ============================================================================ */

export const FLOOR_REFLECTION_SHADER = {
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPos = worldPos.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,

  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform float uIOR;
    uniform float uDispersion;
    uniform float uPulse;
    uniform float uOpacity;
    uniform float uLightMix;
    uniform vec3 uCrystalPos;
    uniform vec2 uPointer;

    varying vec3 vWorldPos;
    varying vec2 vUv;

    // Screen-space derivative anti-aliased grid (zero horizon moire)
    float aaGrid(vec2 coord, float scale, float lineWidth) {
      vec2 p = coord * scale;
      vec2 g = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.0005));
      float line = min(g.x, g.y);
      return 1.0 - min(line / max(lineWidth, 0.5), 1.0);
    }

    void main() {
      if (uOpacity < 0.005) discard;

      vec2 xz = vWorldPos.xz;
      vec2 rel = xz - uCrystalPos.xz;
      float distFromOrigin = length(rel);

      // Smooth radial horizon fade so floor edges never show
      float radialFade = exp(-distFromOrigin * distFromOrigin * 0.022);
      float backFade = smoothstep(-16.0, -1.5, vWorldPos.z);
      float mask = radialFade * backFade;
      if (mask < 0.004) discard;

      // Dual-scale architectural CAD floor grid
      float minorGrid = aaGrid(xz, 1.10, 1.05);
      float majorGrid = aaGrid(xz, 0.275, 1.25);

      // Subtle crosshair ticks at major intersections
      vec2 cell = abs(fract(xz * 0.275 - 0.5) - 0.5);
      float crossTick = (1.0 - smoothstep(0.0, 0.028, cell.x)) * (1.0 - smoothstep(0.0, 0.028, cell.y));

      // Grounded Crystal Caustic Reflection directly under apex
      vec2 ptrShift = (uPointer - 0.5) * vec2(0.35, -0.22);
      vec2 cRel = rel - ptrShift;

      // Tight white-hot optical contact point right under bottom crystal vertex
      float apexDist2 = dot(cRel * vec2(1.15, 0.92), cRel * vec2(1.15, 0.92));
      float contactCore = exp(-apexDist2 * 4.8);

      // Soft stretched reflection reflection lobe toward viewer (simulates glossy obsidian mirror)
      vec2 stretchRel = cRel * vec2(0.85, 0.42);
      float causticSpread = mix(0.95, 0.58, clamp(uDispersion * 1.4, 0.0, 1.0));
      float causticField = exp(-dot(stretchRel, stretchRel) * causticSpread);

      // Subtle animated refraction ripple inside floor caustic
      float ripple = 0.82 + 0.18 * sin(length(cRel) * 5.2 - uTime * 1.4 + (uIOR - 1.45) * 4.0);

      // Chromatic split in the floor caustic (ember center-left, cool cobalt rim-right)
      float dispOffset = 0.14 + uDispersion * 0.45;
      float emberPool = exp(-dot((cRel + vec2(dispOffset, 0.0)) * vec2(0.9, 0.55), (cRel + vec2(dispOffset, 0.0)) * vec2(0.9, 0.55)) * 1.05);
      float cobaltPool = exp(-dot((cRel - vec2(dispOffset * 1.2, -0.15)) * vec2(0.85, 0.55), (cRel - vec2(dispOffset * 1.2, -0.15)) * vec2(0.85, 0.55)) * 1.25);

      vec3 gridCol = vec3(0.46, 0.49, 0.56);
      vec3 emberCol = vec3(1.00, 0.29, 0.10);
      vec3 amberCol = vec3(1.00, 0.78, 0.52);
      vec3 cobaltCol = vec3(0.20, 0.44, 1.00);

      // Composite dark mirror reflection + illuminated grid lines near caustic
      float gridLight = 0.08 + causticField * 0.45 + contactCore * 0.55;
      vec3 col = gridCol * (minorGrid * 0.09 + majorGrid * 0.18 + crossTick * 0.26) * gridLight;

      col += emberCol * emberPool * (0.44 + uPulse * 0.25) * ripple;
      col += cobaltCol * cobaltPool * (0.22 + uDispersion * 0.35);
      col += amberCol * contactCore * (0.68 + uPulse * 0.30);

      // Clean alpha fade into Obsidian (#070708) and hide cleanly in Gallery Bone mode
      float darkPresence = 1.0 - smoothstep(0.0, 0.45, uLightMix);
      float alpha = clamp((minorGrid * 0.16 + majorGrid * 0.28 + causticField * 0.72 + contactCore * 0.85) * mask * uOpacity * darkPresence, 0.0, 0.96);

      gl_FragColor = vec4(col, alpha);
    }
  `,
};

/* ============================================================================
   3. OKLCH STUDIO CYCLORAMA BACKDROP + WHITE-HOT OPTICAL TRANSITION WIPE
   Zero purple/magenta AI gradients. Deep #070708 Obsidian <-> #F2EFE9 Gallery
   Bone with subtle calibrated studio contrast for real FBO crystal refraction.
   ============================================================================ */

export const KILN_BACKDROP_SHADER = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.9999, 1.0);
    }
  `,

  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform float uScroll;
    uniform float uLightMix;    // 0.0 = Obsidian (#070708) | 1.0 = Gallery Bone (#F2EFE9)
    uniform float uPortalFlash; // 0.0 -> 1.0 optical aperture flash wipe
    uniform float uTemperature; // Normalized stage progression 0.0 -> 1.0
    uniform vec3 uAccentA;
    uniform vec3 uAccentB;
    uniform vec2 uPointer;

    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec3 oklchToSrgb(vec3 lch) {
      float L = lch.x;
      float C = lch.y;
      float h = lch.z;
      float a = C * cos(h);
      float b = C * sin(h);

      float l_ = L + 0.3963377774 * a + 0.2158037573 * b;
      float m_ = L - 0.1055613458 * a - 0.0638541728 * b;
      float s_ = L - 0.0894841775 * a - 1.2914855480 * b;

      float l = l_ * l_ * l_;
      float m = m_ * m_ * m_;
      float s = s_ * s_ * s_;

      vec3 lin = vec3(
        +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
      );

      lin = clamp(lin, 0.0, 1.0);
      return pow(lin, vec3(1.0 / 2.2));
    }

    void main() {
      vec2 uv = vUv;
      vec2 ptr = uPointer - 0.5;

      // Exact Obsidian (#070708) and Gallery Bone (#F2EFE9) in perceptual OKLCH
      vec3 obsidianLch = vec3(0.085, 0.004, 4.40);
      vec3 boneLch     = vec3(0.952, 0.011, 1.48);

      float lMix = smoothstep(0.0, 1.0, uLightMix);
      vec3 baseCol = oklchToSrgb(mix(obsidianLch, boneLch, lMix));

      // Subtle architectural cyclorama light falloff
      float vig = smoothstep(1.30, 0.12, length((uv - 0.5) * vec2(1.35, 1.0)));
      float darkMask = 1.0 - lMix;

      // Restrained darkroom key glow (positioned behind crystal to feed FBO refraction cleanly)
      vec2 keyPos = vec2(0.58 + ptr.x * 0.04, 0.48 - ptr.y * 0.04);
      vec2 rimPos = vec2(0.76 - ptr.x * 0.03, 0.56 + ptr.y * 0.03);
      float keyGlow = exp(-dot(uv - keyPos, uv - keyPos) * 7.5);
      float rimGlow = exp(-dot(uv - rimPos, uv - rimPos) * 9.0);

      vec3 darkAtmo = baseCol * (0.76 + 0.24 * vig)
        + uAccentA * keyGlow * 0.055 * darkMask
        + uAccentB * rimGlow * 0.048 * darkMask;

      // Clean warm museum daylight gradient for Stage 03 Bone Gallery
      vec3 boneAtmo = baseCol * (0.95 + 0.05 * vig);
      vec3 col = mix(darkAtmo, boneAtmo, lMix);

      // Crisp optical aperture flash across Stage 02->03 and 03->04 transitions
      float flash = smoothstep(0.0, 1.0, clamp(uPortalFlash, 0.0, 1.0));
      vec3 flashCol = mix(vec3(1.0, 0.34, 0.14), vec3(0.985, 0.975, 0.955), smoothstep(0.08, 0.68, flash));
      col = mix(col, flashCol, flash * 0.90);

      // Fine 8-bit anti-banding dither
      float grain = (hash12(uv * 920.0 + fract(uTime) * 28.0) - 0.5) * 0.011;
      col += grain;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/* ============================================================================
   4. STAGE 02 (SELECTED WORK) — 16:10 CURVED ARCHITECTURAL PLATES
   Four distinct, razor-sharp 60fps generative GLSL studies (zero blurry neon
   gradients) layered behind 2K anisotropic Swiss typography, plus seamless
   full-bleed playback once real project screenshots/WebM loops are linked.
   ============================================================================ */

export const WORK_SCREEN_SHADER = {
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uVelocity;
    uniform float uHover;
    uniform float uFocus;

    varying vec2 vUv;
    varying float vBend;

    void main() {
      vUv = uv;
      vec3 pos = position;

      float clampedVel = clamp(uVelocity, -1.5, 1.5);
      float waveX = sin(uv.x * 3.14159265);
      float waveY = sin(uv.y * 3.14159265);

      pos.z -= waveX * abs(clampedVel) * 0.32;
      pos.y += waveX * clampedVel * 0.13;
      pos.z += waveX * waveY * uHover * 0.12;
      pos.y += sin(uTime * 0.9 + pos.x * 0.5) * 0.008 * (0.3 + 0.7 * uFocus);

      vBend = clampedVel;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,

  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D uTexture;
    uniform float uTime;
    uniform float uVelocity;
    uniform float uHover;
    uniform float uFocus;
    uniform float uActive;
    uniform float uOpacity;
    uniform float uVariant;     // 0: Anamorphic Cinema | 1: Topographic Field | 2: Bone Architecture | 3: Fresnel Optics
    uniform float uHasMedia;    // 0.0 = live GLSL art + alpha typography | 1.0 = full-bleed real media
    uniform vec3 uAccentColor;
    uniform vec3 uSecondaryColor;

    varying vec2 vUv;
    varying float vBend;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    float noise2D(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float sum = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        sum += amp * noise2D(p);
        p = rot * p * 2.03;
        amp *= 0.5;
      }
      return sum;
    }

    float roundedBoxSDF(vec2 p, vec2 halfSize, float radius) {
      vec2 q = abs(p) - halfSize + vec2(radius);
      return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - radius;
    }

    vec3 renderProceduralPlate(vec2 uv, float t) {
      vec2 p = (uv - 0.5) * vec2(1.6, 1.0);
      vec3 obsidian = vec3(0.032, 0.033, 0.038);
      vec3 bone     = vec3(0.935, 0.922, 0.896);
      vec3 ember    = vec3(1.00, 0.27, 0.10);
      vec3 amber    = vec3(1.00, 0.78, 0.48);
      vec3 cobalt   = vec3(0.16, 0.36, 1.00);

      // Subtle architectural calibration hairlines shared across dark plates
      vec2 gCell = abs(fract((uv - 0.5) * vec2(8.0, 5.0)) - 0.5);
      float hairGrid = 1.0 - smoothstep(0.004, 0.014, min(gCell.x, gCell.y));

      if (uVariant < 0.5) {
        // 01: DIRECTOR REEL — Precision 2.39:1 Anamorphic Slit & Darkroom Halation
        vec3 col = obsidian + vec3(0.025, 0.024, 0.026) * hairGrid;

        // Sharp horizontal anamorphic tungsten slit flare
        float ySlit = p.y - 0.04 + sin(t * 0.45) * 0.02;
        float coreStreak = exp(-abs(ySlit) * 68.0) * exp(-abs(p.x - 0.08) * 1.15);
        float haloStreak = exp(-abs(ySlit) * 12.0) * exp(-abs(p.x - 0.08) * 1.65);

        // Crisp optical bokeh ring off-center right
        float dRing = length(p - vec2(0.28, 0.06));
        float apertureRing = smoothstep(0.012, 0.0, abs(dRing - 0.22));
        float innerDisc = smoothstep(0.21, 0.14, dRing) * 0.12;

        // Subtle 35mm darkroom shadow structure
        float smoke = fbm(p * 2.8 + vec2(t * 0.06, -t * 0.04));
        col += vec3(0.14, 0.06, 0.04) * smoothstep(0.35, 0.85, smoke);
        col += ember * haloStreak * 0.78;
        col += amber * coreStreak * 1.45;
        col += mix(amber, vec3(1.0), 0.5) * apertureRing * 0.42;
        col += ember * innerDisc;

        // Subtle cinema gate letterbox darkening top & bottom
        float gate = smoothstep(0.42, 0.46, abs(p.y));
        col = mix(col, vec3(0.018, 0.018, 0.021), gate * 0.72);
        return col;
      } else if (uVariant < 1.5) {
        // 02: MOTION STUDIO — Crisp Topographic Wave-Field & Isoline Contours (Zero Blurry Blobs)
        vec2 wp = p * 2.1;
        vec2 warp = vec2(
          fbm(wp + vec2(t * 0.10, -t * 0.06)),
          fbm(wp + vec2(4.2, t * 0.08))
        );
        float field = fbm(wp * 1.15 + warp * 1.35);

        // Sharp elevation contour isolines (18 crisp bands)
        float band = field * 18.0;
        float iso = abs(fract(band - 0.5) - 0.5) / max(fwidth(band), 0.02);
        float contourLine = 1.0 - smoothstep(0.0, 1.35, iso);

        // Major every-4th contour highlighted in incandescent ember / ice blue
        float majorBand = field * 4.5;
        float majorIso = abs(fract(majorBand - 0.5) - 0.5) / max(fwidth(majorBand), 0.02);
        float majorLine = 1.0 - smoothstep(0.0, 1.5, majorIso);

        // Subtle directional normal shading on the terrain surface
        float slopeX = field - fbm((wp + vec2(0.03, 0.0)) * 1.15 + warp * 1.35);
        float slopeY = field - fbm((wp + vec2(0.0, 0.03)) * 1.15 + warp * 1.35);
        vec3 sN = normalize(vec3(slopeX * 14.0, slopeY * 14.0, 1.0));
        float spec = pow(max(dot(sN, normalize(vec3(0.45, 0.55, 0.7))), 0.0), 22.0);

        vec3 col = obsidian;
        col += vec3(0.05, 0.08, 0.16) * smoothstep(0.28, 0.82, field);
        col += vec3(0.48, 0.56, 0.72) * contourLine * 0.34;
        col += mix(cobalt, ember, smoothstep(0.35, 0.72, warp.x)) * majorLine * 0.92;
        col += mix(vec3(0.82, 0.90, 1.0), amber, smoothstep(0.45, 0.78, field)) * spec * 0.65;
        col *= 0.62 + 0.42 * smoothstep(1.15, 0.14, length(p));
        return col;
      } else if (uVariant < 2.5) {
        // 03: EDITORIAL ARCHIVE — Crisp Sunlit Gallery Bone & Architectural Louver Shadows
        float diag = p.x * 0.78 + p.y * 0.62;
        float louvers = smoothstep(-0.06, 0.14, sin(diag * 9.0 - t * 0.18));
        float microPaper = (hash21(uv * 540.0) - 0.5) * 0.022;

        // Sharp architectural monolith shadow cutting diagonally across warm plaster
        float monoShadow = smoothstep(0.02, 0.10, p.x * 0.68 - p.y * 0.48 + 0.08);
        vec3 plaster = bone + microPaper;
        vec3 litBone = mix(plaster * 0.84, vec3(0.985, 0.978, 0.962), louvers * 0.65);
        vec3 col = mix(litBone, plaster * 0.72, monoShadow * 0.42);

        // Crisp Swiss architectural hairlines
        col = mix(col, vec3(0.10, 0.095, 0.09), hairGrid * 0.07);

        // Clean architectural vermilion stripe on right third
        float barMask = 1.0 - smoothstep(0.0, 0.008, abs(p.x - 0.46 + p.y * 0.18) - 0.085);
        col = mix(col, ember, barMask * 0.94);
        return col;
      } else {
        // 04: PRODUCT SHOWCASE — Precision Optical Fresnel Lens & Brushed Titanium
        vec2 c = p - vec2(0.18, 0.02);
        float d = length(c);
        float angle = atan(c.y, c.x);

        // Micro-machined anisotropic brushed metal sheen
        float brush = 0.5 + 0.5 * sin(angle * 2.0 + t * 0.35);
        float aniso = pow(brush, 3.0) * exp(-d * 1.4);

        // Razor-sharp concentric optical Fresnel rings
        float ringPhase = d * 26.0 - t * 0.9;
        float ringDist = abs(fract(ringPhase) - 0.5) / max(fwidth(ringPhase), 0.02);
        float sharpRing = (1.0 - smoothstep(0.0, 1.4, ringDist)) * exp(-d * 1.85);

        // Crisp outer lens perimeter circle
        float lensRim = smoothstep(0.008, 0.0, abs(d - 0.36));

        vec3 col = obsidian + vec3(0.02, 0.022, 0.026) * hairGrid;
        col += vec3(0.28, 0.30, 0.35) * aniso * 0.38;
        col += mix(amber, ember, smoothstep(0.05, 0.42, d)) * sharpRing * 0.85;
        col += vec3(0.86, 0.90, 0.96) * lensRim * 0.55;
        col += cobalt * exp(-length(p + vec2(0.42, 0.18)) * 3.4) * 0.28;
        col += amber * exp(-d * 9.0) * 0.72;
        return col;
      }
    }

    void main() {
      vec2 aspect = vec2(1.6, 1.0);
      vec2 p = (vUv - 0.5) * aspect;
      // Razor-sharp 2px architectural corner radius
      float sdf = roundedBoxSDF(p, aspect * 0.5 - vec2(0.002), 0.008);

      float cornerMask = 1.0 - smoothstep(-0.002, 0.003, sdf);
      if (cornerMask < 0.01) discard;

      vec2 centered = vUv - 0.5;
      float zoom = 1.0 - uHover * 0.028;
      vec2 uv = centered * zoom + 0.5;

      // Subtle chromatic edge split only during fast scroll velocity
      float edge = length(centered) * 1.3;
      float rgbShift = abs(vBend) * 0.010 * edge;
      vec2 shift = vec2(rgbShift, rgbShift * 0.2);

      vec3 plateCol;
      if (uHasMedia > 0.5) {
        float r = texture2D(uTexture, clamp(uv + shift, 0.002, 0.998)).r;
        float g = texture2D(uTexture, clamp(uv, 0.002, 0.998)).g;
        float b = texture2D(uTexture, clamp(uv - shift, 0.002, 0.998)).b;
        plateCol = vec3(r, g, b);
      } else {
        vec3 genR = renderProceduralPlate(clamp(uv + shift, 0.002, 0.998), uTime);
        vec3 genG = renderProceduralPlate(clamp(uv, 0.002, 0.998), uTime);
        vec3 genB = renderProceduralPlate(clamp(uv - shift, 0.002, 0.998), uTime);
        vec3 genCol = vec3(genR.r, genG.g, genB.b);

        vec4 typo = texture2D(uTexture, clamp(uv, 0.002, 0.998));
        plateCol = mix(genCol, typo.rgb, typo.a);
      }

      // Subtle darkroom film grain
      float grain = (hash21(vUv * 680.0 + fract(uTime) * 36.0) - 0.5) * 0.014;
      plateCol += grain;

      // Dim neighboring cards cleanly so the active centered plate commands focus
      float luminance = mix(0.32, 1.02, clamp(uActive * 0.88 + uFocus * 0.16 + uHover * 0.14, 0.0, 1.0));
      plateCol *= luminance;

      // Subtle diagonal glass highlight across active card
      float sheen = smoothstep(0.18, 0.52, vUv.x * 0.60 + vUv.y * 0.50) *
        (1.0 - smoothstep(0.52, 0.84, vUv.x * 0.60 + vUv.y * 0.50));
      plateCol += vec3(0.95, 0.95, 0.98) * sheen * (0.020 + uHover * 0.045) * uActive;

      // Crisp 1px machined architectural bezel
      float rimBand = smoothstep(0.0042, 0.0, abs(sdf + 0.0015));
      vec3 idleRim = vec3(0.88, 0.88, 0.90);
      vec3 activeRim = mix(vec3(0.95, 0.95, 0.96), uAccentColor, 0.52);
      vec3 rimCol = mix(idleRim, activeRim, uActive);
      float rimStrength = mix(0.14, 0.55 + uHover * 0.28, uActive);
      plateCol = mix(plateCol, rimCol, rimBand * rimStrength);

      gl_FragColor = vec4(plateCol, clamp(uOpacity * cornerMask, 0.0, 1.0));
    }
  `,
};

/* ============================================================================
   5. STAGE 00 — PRECISION OPTICAL APERTURE LOADER
   Clean razor-thin calibration ring charging cleanly before bursting open.
   ============================================================================ */

export const KILN_APERTURE_SHADER = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,

  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform float uProgress;
    uniform float uBurst;
    uniform float uOpacity;
    uniform vec2 uResolution;
    uniform vec2 uPointer;

    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
      vec2 p = (vUv - 0.5) * aspect;
      p -= (uPointer - 0.5) * 0.02;

      float dist = length(p);
      float angle = atan(p.y, p.x);

      float baseR = mix(0.20, 0.25, smoothstep(0.0, 1.0, uProgress));
      float radius = baseR + pow(max(uBurst, 0.0001), 2.1) * 1.35;

      // Crisp optical aperture ring + fine chromatic edge dispersion
      float dR = abs(dist - (radius - 0.003 * (0.4 + uBurst * 3.0)));
      float dG = abs(dist - radius);
      float dB = abs(dist - (radius + 0.003 * (0.4 + uBurst * 3.0)));

      float ringR = 0.0022 / (dR + 0.0024);
      float ringG = 0.0020 / (dG + 0.0024);
      float ringB = 0.0022 / (dB + 0.0024);

      // Subtle progress arc sweep around the circumference
      float normAngle = fract((angle + 3.14159265) / 6.2831853 + 0.25);
      float arcMask = smoothstep(uProgress + 0.02, uProgress - 0.04, normAngle);
      float sweep = 0.35 + 0.65 * max(arcMask, uBurst);

      vec3 bg = vec3(0.028, 0.028, 0.032); // Obsidian #070708
      vec3 ember = vec3(1.00, 0.27, 0.10);
      vec3 ice = vec3(0.24, 0.52, 1.00);

      vec3 ringCol = vec3(ringR, ringG, ringB) * mix(ember, vec3(0.98, 0.96, 0.94), uProgress * 0.65) * sweep * 0.72;
      ringCol += ice * ringB * (0.14 + uBurst * 0.45);

      // Fine inner reticle circle + 4 cardinal ticks
      float innerGuide = smoothstep(0.0018, 0.0, abs(dist - radius * 0.72)) * (1.0 - uBurst);
      float ticks = smoothstep(0.002, 0.0, min(abs(p.x), abs(p.y))) *
        smoothstep(radius * 0.66, radius * 0.68, dist) *
        smoothstep(radius * 0.78, radius * 0.76, dist) * (1.0 - uBurst);

      vec3 col = bg + ringCol + vec3(0.92, 0.92, 0.95) * (innerGuide * 0.14 + ticks * 0.28);

      // Clean white-hot aperture flash on unlock
      float flash = smoothstep(0.32, 0.95, uBurst) * exp(-dist * 1.8) * 1.25;
      col += vec3(0.98, 0.97, 0.95) * flash;

      col += (hash21(vUv * uResolution + fract(uTime) * 45.0) - 0.5) * 0.015;
      col = col / (col + vec3(0.86));

      float alpha = uOpacity * (1.0 - smoothstep(0.64, 1.0, uBurst));
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
    }
  `,
};

/* ============================================================================
   6. STAGE 04 & 05 — RESTRAINED ARCHITECTURAL DEPTH LATTICE
   ============================================================================ */

export const KILN_SHELF_SHADER = {
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;

    void main() {
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPos = worldPos.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,

  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform float uOpacity;
    uniform vec3 uBaseColor;
    uniform vec3 uEmberColor;

    varying vec3 vWorldPos;

    void main() {
      float pulseWave = 0.5 + 0.5 * sin(vWorldPos.y * 0.75 - uTime * 0.9 + vWorldPos.z * 0.22);
      float scan = smoothstep(0.80, 0.99, pulseWave);
      float depthFade = exp(-abs(vWorldPos.z + 5.0) * 0.085);

      vec3 col = mix(uBaseColor, uEmberColor, scan * 0.65);
      float alpha = (0.06 + scan * 0.20) * clamp(depthFade * 1.3, 0.06, 1.0) * uOpacity;

      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.36));
    }
  `,
};

/* ============================================================================
   7. SUBTLE OPTICAL POINTER SHIMMER (AUTO-DISABLED ON TOUCH / REDUCED MOTION)
   ============================================================================ */

export const CURSOR_HEAT_SHADER = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,

  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform vec2 uResolution;
    uniform vec2 uTrail[8];
    uniform float uStrength;
    uniform float uLightMix;

    varying vec2 vUv;

    void main() {
      if (uStrength < 0.005) discard;

      vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
      vec2 p = vUv * aspect;

      float glow = 0.0;
      float core = 0.0;

      for (int i = 0; i < 8; i++) {
        float t = float(i) / 7.0;
        float weight = (1.0 - t) * (1.0 - t);
        vec2 tp = uTrail[i] * aspect;
        float d = length(p - tp);
        float radius = mix(0.026, 0.010, t);
        glow += exp(-(d * d) / max(0.00004, radius * radius)) * weight;
        if (i == 0) {
          core = exp(-(d * d) / 0.00012);
        }
      }

      vec3 ember = vec3(1.00, 0.27, 0.10);
      vec3 ice   = vec3(0.92, 0.96, 1.00);
      vec3 col   = mix(ember, ice, clamp(core * 0.75, 0.0, 1.0));
      float alpha = clamp((glow * 0.10 + core * 0.14) * uStrength * mix(1.0, 0.32, uLightMix), 0.0, 0.24);

      gl_FragColor = vec4(col, alpha);
    }
  `,
};

/* ============================================================================
   BACKWARD-COMPATIBLE EXPORT ALIASES (ZERO BREAKAGE ACROSS TRANSITIONAL STEPS)
   ============================================================================ */
export const MONOLITH_GLASS_SHADER = OPTICAL_CRYSTAL_SHADER;
export const OPTICAL_BACKDROP_SHADER = KILN_BACKDROP_SHADER;
export const OPTICAL_FLOOR_SHADER = FLOOR_REFLECTION_SHADER;
export const VESSEL_EMBER_CORE_SHADER = OPTICAL_CRYSTAL_SHADER;