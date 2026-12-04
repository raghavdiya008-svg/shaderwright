import * as THREE from 'three';

/**
 * Custom GLSL shader suite for Shaderwright:
 * 1. Specular Obsidian Sanctuary Floor: metalness 0.85 / roughness 0.15 with
 *    transparent exhibition vignette edge dissolution (zero fog bands or smoke).
 * 2. 3D Center Typography Plane: crisp camera-facing world-space type.
 * 3. Physical Glass Cards: bottom-hemisphere upright snap rotation, neighbor bokeh DOF,
 *    and 2-pass screen-space RGB refraction / chromatic dispersion.
 * 4. Post-Processing Composite: calibrated high-threshold highlight bloom (0.94 / 0.32),
 *    optical lens curvature, and alpha-preserving transparent canvas pass.
 */

export const SCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SCREEN_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D uMap;
  uniform sampler2D uBgSceneTex;
  uniform vec2 uResolution;
  uniform float uAlpha;
  uniform float uReveal;
  uniform float uDim;
  uniform float uHover;
  uniform float uActive;
  uniform float uTime;
  uniform float uDofBlur;
  uniform float uFlipUv;
  uniform float uIsForeground;
  uniform float uAspect;

  varying vec2 vUv;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  vec2 rotateUv(vec2 uv, float angle) {
    vec2 centered = uv - 0.5;
    float c = cos(angle);
    float s = sin(angle);
    return vec2(centered.x * c - centered.y * s, centered.x * s + centered.y * c) + 0.5;
  }

  vec3 sampleCardWithDof(vec2 uv, float blurAmount) {
    vec3 acc = texture2D(uMap, clamp(uv, 0.002, 0.998)).rgb;
    if (blurAmount >= 0.02) {
      float r = blurAmount * 0.0095;
      acc *= 0.28;
      acc += texture2D(uMap, clamp(uv + vec2( r,  0.0), 0.002, 0.998)).rgb * 0.18;
      acc += texture2D(uMap, clamp(uv + vec2(-r,  0.0), 0.002, 0.998)).rgb * 0.18;
      acc += texture2D(uMap, clamp(uv + vec2( 0.0,  r * uAspect), 0.002, 0.998)).rgb * 0.18;
      acc += texture2D(uMap, clamp(uv + vec2( 0.0, -r * uAspect), 0.002, 0.998)).rgb * 0.18;
    }
    return acc;
  }

  void main() {
    vec2 p = vUv - 0.5;
    p.x *= uAspect;
    vec2 halfSize = vec2(uAspect * 0.5 - 0.004, 0.496);
    float d = sdRoundedBox(p, halfSize, 0.008);
    float mask = 1.0 - smoothstep(-0.008, 0.006, d);
    if (mask < 0.01) discard;

    // Smart bottom-hemisphere snap rotation so bottom cards NEVER hang upside-down or stretch diagonally
    float isFlipped = step(0.5, uFlipUv);
    float seamDamp = 1.0 - smoothstep(0.45, 0.0, abs(uFlipUv - 0.5)) * 0.22;
    vec2 texUv = rotateUv(vUv, isFlipped * 3.14159265);

    float focusMask = clamp(max(uHover, uActive), 0.0, 1.0);

    // Optical neighbor bokeh DOF when another card is focused/hovered
    vec3 cardRgb = sampleCardWithDof(texUv, uDofBlur) * seamDamp;
    cardRgb *= mix(1.0, 0.34, uDim);
    cardRgb *= mix(1.0, 1.04, focusMask);

    // Real 2-pass screen-space glass refraction + RGB chromatic aberration on card bevels & edges
    float bevelBand = smoothstep(-0.075, -0.004, d);
    float edgeDisp = bevelBand * mix(0.60, 1.10, focusMask);
    vec3 finalRgb = cardRgb;

    if (uIsForeground > 0.5 && uResolution.x > 1.0 && uResolution.y > 1.0) {
      vec2 screenUv = gl_FragCoord.xy / uResolution;
      vec2 refrDir = length(p) > 0.0001 ? normalize(p) : vec2(0.0, 1.0);
      float baseShift = (0.005 + edgeDisp * 0.014);

      float bgR = texture2D(uBgSceneTex, clamp(screenUv - refrDir * baseShift * 1.45, 0.002, 0.998)).r;
      float bgG = texture2D(uBgSceneTex, clamp(screenUv - refrDir * baseShift * 1.00, 0.002, 0.998)).g;
      float bgB = texture2D(uBgSceneTex, clamp(screenUv - refrDir * baseShift * 0.55, 0.002, 0.998)).b;
      vec3 refractCol = vec3(bgR, bgG, bgB);

      // Subtle chromatic spectral edge fringe right on the beveled glass lip
      float prismEdge = smoothstep(0.024, 0.0, abs(d)) * 0.55;
      vec3 prismCol = vec3(bgR * 1.12, bgG, bgB * 1.20);
      finalRgb = mix(cardRgb, mix(refractCol, cardRgb, 0.74), bevelBand * 0.85);
      finalRgb += prismCol * prismEdge * 0.30 * (1.0 - uDim * 0.6);
    }

    // Subtle glass specular diagonal sweep & razor-thin 1px precision architectural hairline border
    float sheen = smoothstep(0.08, 0.92, vUv.x * 0.65 + vUv.y * 0.35) * 0.055;
    float glassGrain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.015;
    finalRgb += vec3(0.93, 0.93, 0.95) * sheen * (1.0 - uDim * 0.7) + glassGrain;

    // Crisp aspect-true 1px rounded hairline border: #EDEDED @ 0.85 active, 0.24 resting; card body 0.86 -> 1.0
    float hairline = smoothstep(-0.0085, -0.0035, d) * (1.0 - smoothstep(-0.001, 0.0035, d));
    vec3 hairlineColor = vec3(0.9294, 0.9294, 0.9294);
    float borderOpacity = mix(0.24, 0.85, focusMask) * (1.0 - uDim * 0.65);
    finalRgb = mix(finalRgb, hairlineColor, hairline * borderOpacity);

    float revealAlpha = 1.0;
    vec3 outRgb = finalRgb;
    if (uReveal < 0.999) {
      float scanCoord = mix(1.0 - vUv.y, vUv.y, isFlipped);
      float sweepFront = uReveal * 1.16 - 0.05;
      float rasterMask = smoothstep(scanCoord - 0.045, scanCoord + 0.015, sweepFront);
      float scanBeam = exp(-abs(scanCoord - sweepFront) * 55.0)
                     * smoothstep(0.0, 0.06, uReveal)
                     * (1.0 - smoothstep(0.92, 1.0, uReveal));

      float gridX = smoothstep(0.92, 1.0, abs(sin(vUv.x * 38.0)));
      float gridY = smoothstep(0.92, 1.0, abs(sin(vUv.y * 24.0)));
      float microGrid = max(gridX, gridY) * 0.045;
      vec3 glassBody = vec3(0.045, 0.05, 0.06) + hairlineColor * (hairline * 0.45 + microGrid);
      float glassAlpha = mix(0.22, mix(0.86, 1.0, focusMask), rasterMask);

      outRgb = mix(glassBody, finalRgb, rasterMask) + hairlineColor * scanBeam * 0.55;
      revealAlpha = glassAlpha;
    }

    float cardAlpha = (uReveal < 0.999 ? revealAlpha : mix(0.86, 1.0, focusMask)) * uAlpha * mask;
    if (cardAlpha < 0.002) discard;
    gl_FragColor = vec4(outRgb, cardAlpha);
  }
`;

export const POST_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const POST_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uSceneTex;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uFocusT;
  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3  = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 sampleBloomTap(vec2 uv, vec2 offset) {
    vec4 s = texture2D(uSceneTex, clamp(uv + offset, 0.002, 0.998));
    float luma = dot(s.rgb, vec3(0.2126, 0.7152, 0.0722));
    // Photographic optical halation threshold (0.84) catching bright highlights & core aperture glow
    return s.rgb * smoothstep(0.84, 1.0, luma) * s.a;
  }

  void main() {
    // 1. Subtle extreme-corner optical barrel lens distortion (eases out cleanly on full dolly read)
    vec2 centered = vUv - 0.5;
    float r2 = dot(centered, centered);
    float k = mix(0.042, 0.008, uFocusT);
    vec2 distUv = 0.5 + centered * (1.0 + k * r2);

    vec4 baseSample = texture2D(uSceneTex, clamp(distUv, 0.001, 0.999));

    // 2. Photographic halation bloom (threshold 0.84, strength 0.65, radius 0.55)
    vec2 px = vec2(3.6) / max(vec2(1.0), uResolution);
    vec3 bloom = vec3(0.0);
    bloom += sampleBloomTap(distUv, vec2( px.x,  0.0));
    bloom += sampleBloomTap(distUv, vec2(-px.x,  0.0));
    bloom += sampleBloomTap(distUv, vec2( 0.0,   px.y));
    bloom += sampleBloomTap(distUv, vec2( 0.0,  -px.y));
    bloom += sampleBloomTap(distUv, vec2( px.x,  px.y) * 1.6);
    bloom += sampleBloomTap(distUv, vec2(-px.x,  px.y) * 1.6);
    bloom += sampleBloomTap(distUv, vec2( px.x, -px.y) * 1.6);
    bloom += sampleBloomTap(distUv, vec2(-px.x, -px.y) * 1.6);
    bloom *= 0.08125; // 8 taps * 0.08125 = 0.65 bloom strength

    vec3 col = baseSample.rgb + bloom;
    float outAlpha = clamp(
      max(baseSample.a, max(col.r, max(col.g, col.b))) + dot(bloom, vec3(0.3333)) * 0.95,
      0.0,
      1.0
    );

    // 3. Triangular-PDF optical darkroom grain & anti-banding dither scaled cleanly
    float vig = 1.0 - smoothstep(0.35, 0.95, r2) * 0.14;
    col *= mix(1.0, vig, baseSample.a);

    float n1 = hash12(gl_FragCoord.xy + fract(uTime * 19.37) * 512.0);
    float n2 = hash12(gl_FragCoord.xy + vec2(17.3, 41.9) + fract(uTime * 13.71) * 512.0);
    float grain = (n1 + n2 - 1.0) * 0.015;
    col += grain * max(baseSample.a, 0.25);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), outAlpha);
  }
`;

export interface OpticalFieldUniforms {
  u_resolution: { value: THREE.Vector2 };
  u_mouse: { value: THREE.Vector2 };
  u_time: { value: number };
  u_is_dragging: { value: number };
  u_drag_weight: { value: number };
  u_carousel_velocity: { value: number };
  u_carousel_phase: { value: number };
  u_hero_factor: { value: number };
  u_cursor_active: { value: number };
  u_dpr: { value: number };
}

export const OPTICAL_FIELD_VERT = /* glsl */ `
  varying vec2 vFieldPos;
  void main() {
    vFieldPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const OPTICAL_FIELD_FRAG = /* glsl */ `
  precision highp float;

  uniform vec2 u_resolution;
  uniform vec2 u_mouse;
  uniform float u_time;
  uniform float u_is_dragging;
  uniform float u_drag_weight;
  uniform float u_carousel_velocity;
  uniform float u_carousel_phase;
  uniform float u_hero_factor;
  uniform float u_cursor_active;
  uniform float u_dpr;

  varying vec2 vFieldPos;

  const float PI = 3.14159265359;
  const float TWO_PI = 6.28318530718;

  void main() {
    vec2 res = max(u_resolution, vec2(1.0));
    vec2 screenUv = gl_FragCoord.xy / res;
    float dpr = max(u_dpr, 1.0);
    float aspect = res.x / res.y;

    // Smoothly mute all cursor optical interactions during carousel drag/scroll
    float activeTracer = clamp(u_cursor_active * (1.0 - u_drag_weight) * (1.0 - u_is_dragging * 0.5), 0.0, 1.0);

    // 1. Sub-surface Refraction Lens (~80px tight radius, 1-2px analytical glass displacement)
    float lensRadiusPx = 80.0 * dpr;
    vec2 mousePx = (u_mouse * 0.5 + 0.5) * res;
    vec2 fragFromMousePx = gl_FragCoord.xy - mousePx;
    float distPx = length(fragFromMousePx);
    float normLens = clamp(distPx / max(lensRadiusPx, 1.0), 0.0, 1.0);
    float lensEnvelope = smoothstep(1.0, 0.0, normLens) * activeTracer;

    vec2 lensNormal = distPx > 0.001 ? fragFromMousePx / distPx : vec2(0.0);
    float lensSlope = 4.0 * normLens * (1.0 - normLens);
    vec2 displacePx = -lensNormal * lensSlope * 1.85 * dpr * lensEnvelope;

    vec2 fwBase = max(fwidth(vFieldPos), vec2(0.004));
    float pxToWorld = length(fwBase) * 0.70710678;
    vec2 p = vFieldPos + displacePx * pxToWorld;

    // 2. Metrology Polar Coordinate Grid (analytical, derivative anti-aliased)
    float r = length(p);
    float theta = atan(p.y, p.x);
    float fwR = max(fwidth(r), 0.004);

    // Concentric optical calibration rings
    float c0 = 1.0 - smoothstep(0.0, fwR * 1.35, abs(r - 10.6));
    float c1 = 1.0 - smoothstep(0.0, fwR * 1.35, abs(r - 15.2));
    float c2 = 1.0 - smoothstep(0.0, fwR * 1.35, abs(r - 20.6));
    float c3 = 1.0 - smoothstep(0.0, fwR * 1.35, abs(r - 26.8));
    float c4 = 1.0 - smoothstep(0.0, fwR * 1.35, abs(r - 33.8));
    float c5 = 1.0 - smoothstep(0.0, fwR * 1.35, abs(r - 41.5));
    float circles = max(max(c0, c1), max(max(c2, c3), max(c4, c5)));

    // 24 radial degree azimuth spokes (15-degree intervals, world-space thickness normalized)
    float spokeSector = TWO_PI / 24.0;
    float spokeThetaDist = abs(mod(theta + spokeSector * 0.5, spokeSector) - spokeSector * 0.5) * r;
    float spokeFw = max(fwidth(spokeThetaDist), fwR);
    float spokeSpan = smoothstep(8.2, 10.6, r) * (1.0 - smoothstep(38.0, 44.0, r));
    float radialSpokes = (1.0 - smoothstep(0.0, spokeFw * 1.3, spokeThetaDist)) * spokeSpan;

    // Vernier micro-ticks: 72 x 5-degree ticks on outer ring (r = 26.8) + 180 x 2-degree ticks (r = 20.6)
    float tick5Sector = TWO_PI / 72.0;
    float tick5Dist = abs(mod(theta + tick5Sector * 0.5, tick5Sector) - tick5Sector * 0.5) * r;
    float tick5Band = smoothstep(0.46, 0.34, abs(r - 26.8));
    float ticks5 = (1.0 - smoothstep(0.0, max(fwidth(tick5Dist), fwR) * 1.25, tick5Dist)) * tick5Band;

    float tick2Sector = TWO_PI / 180.0;
    float tick2Dist = abs(mod(theta + tick2Sector * 0.5, tick2Sector) - tick2Sector * 0.5) * r;
    float tick2Band = smoothstep(0.28, 0.18, abs(r - 20.6));
    float ticks2 = (1.0 - smoothstep(0.0, max(fwidth(tick2Dist), fwR) * 1.2, tick2Dist)) * tick2Band;

    // Principal orthogonal registration axes
    float axisDist = min(abs(p.x), abs(p.y));
    float axisFw = max(fwidth(axisDist), fwR);
    float axisHairline = (1.0 - smoothstep(0.0, axisFw * 1.25, axisDist))
                       * smoothstep(8.6, 10.8, r) * (1.0 - smoothstep(36.0, 42.0, r));

    float gridIntensity = max(max(circles, radialSpokes * 0.78), max(max(ticks5, ticks2 * 0.8), axisHairline * 0.85));

    // 3. Interference / Optical Phase Waves (barely perceptible at rest, coupled to ring momentum)
    float k1 = 1.05;
    float k2 = 6.0;
    float w = 0.62;
    float velCoupling = clamp(abs(u_carousel_velocity) * 0.08, 0.0, 0.45);
    float phaseWave = cos(k1 * r - w * u_time + u_carousel_phase * 0.85)
                    * cos(k2 * theta + u_carousel_phase * 0.5);
    float interference = smoothstep(0.25, 0.98, 0.5 + 0.5 * phaseWave)
                       * smoothstep(9.0, 14.5, r)
                       * (1.0 - smoothstep(34.0, 46.0, r));

    // 4. Polar Vernier Tracing (Angle Resolver: theta = atan(u_mouse.y, u_mouse.x * aspect))
    float mouseAngle = atan(u_mouse.y, u_mouse.x * aspect);
    float dTheta = abs(mod(theta - mouseAngle + PI, TWO_PI) - PI);
    float dArc = dTheta * r;

    float traceSpoke = (1.0 - smoothstep(0.0, max(fwidth(dArc), fwR) * 1.5, dArc)) * spokeSpan;
    float traceTickBand = smoothstep(0.75, 0.25, abs(r - 26.8))
                        + smoothstep(0.48, 0.16, abs(r - 20.6)) * 0.8
                        + smoothstep(0.42, 0.16, abs(r - 15.2)) * 0.65;
    float traceTick = (1.0 - smoothstep(0.0, max(fwidth(dArc), fwR) * 2.2, dArc)) * traceTickBand;
    float vernierLift = (traceSpoke * 0.038 + traceTick * 0.052) * activeTracer;

    // Subtle analytical glass lens rim hairline (~80px perimeter bevel, zero glow)
    float lensEdge = (1.0 - smoothstep(0.0, 1.35 * dpr, abs(distPx - lensRadiusPx))) * activeTracer * 0.016;

    // 5. UI Occlusion / Text Masking (fade lines & refractions cleanly to 0 behind HUD text)
    float rawR = length(vFieldPos);
    float maskTop = 1.0 - smoothstep(0.84, 0.93, screenUv.y);
    float maskBottom = smoothstep(0.07, 0.18, screenUv.y);
    float hasSideRails = step(1180.0, res.x / dpr);
    float sideYBand = 1.0 - smoothstep(0.11, 0.22, abs(screenUv.y - 0.5));
    float leftRailMask = (1.0 - smoothstep(0.16, 0.24, screenUv.x)) * sideYBand * hasSideRails;
    float rightRailMask = smoothstep(0.76, 0.84, screenUv.x) * sideYBand * hasSideRails;
    float centerGuard = mix(1.0, smoothstep(5.4, 9.2, rawR), u_hero_factor);
    float outerFade = 1.0 - smoothstep(42.0, 72.0, rawR);
    float uiMask = maskTop * maskBottom * (1.0 - clamp(leftRailMask + rightRailMask, 0.0, 1.0)) * centerGuard * outerFade;

    float modeWeight = mix(0.28, 1.0, u_hero_factor);
    float baseAlpha = gridIntensity * 0.038 + interference * (0.018 + velCoupling * 0.012);
    float totalAlpha = clamp((baseAlpha + vernierLift + lensEdge) * uiMask * modeWeight, 0.0, 0.12);

    if (totalAlpha < 0.001) discard;
    gl_FragColor = vec4(vec3(1.0), totalAlpha);
  }
`;

export interface TerrainShaderUniforms {
  uTime: { value: number };
  uReveal: { value: number };
  uHeroGlow: { value: number };
  uSpinEnergy: { value: number };
  uPointerWorld: { value: THREE.Vector3 };
  uBackDir: { value: THREE.Vector2 };
}

export function createObsidianFloorMaterial(
  uniforms: TerrainShaderUniforms
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x07080b),
    metalness: 0.35,
    roughness: 0.58,
    envMapIntensity: 0.35,
    transparent: true,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uReveal = uniforms.uReveal;
    shader.uniforms.uHeroGlow = uniforms.uHeroGlow;
    shader.uniforms.uSpinEnergy = uniforms.uSpinEnergy;
    shader.uniforms.uPointerWorld = uniforms.uPointerWorld;
    shader.uniforms.uBackDir = uniforms.uBackDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vFloorWorld;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vFloorWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uReveal;
         uniform float uHeroGlow;
         uniform float uSpinEnergy;
         uniform vec3 uPointerWorld;
         uniform vec2 uBackDir;
         varying vec3 vFloorWorld;

         float floorHash(vec2 p) {
           p = fract(p * vec2(123.34, 456.21));
           p += dot(p, p + 45.32);
           return fract(p.x * p.y);
         }

         float floorNoise(vec2 p) {
           vec2 i = floor(p);
           vec2 f = fract(p);
           vec2 u = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(floorHash(i + vec2(0.0, 0.0)), floorHash(i + vec2(1.0, 0.0)), u.x),
             mix(floorHash(i + vec2(0.0, 1.0)), floorHash(i + vec2(1.0, 1.0)), u.x),
             u.y
           );
         }

         float floorFbm(vec2 p) {
           float v = 0.0;
           float a = 0.5;
           mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
           for (int i = 0; i < 4; i++) {
             v += a * floorNoise(p);
             p = rot * p * 2.04 + vec2(1.7, 9.2);
             a *= 0.5;
           }
           return v;
         }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float dist = length(vFloorWorld.xz);
         vec2 toPtr = vFloorWorld.xz - uPointerWorld.xz;
         float ptrDist = length(toPtr);
         float ptrLens = exp(-ptrDist * ptrDist * 0.16);

         // Specular reflection bands aligned to enlarged concentric ring tiers (8.25 .. 10.50)
         float r0Line = exp(-pow((dist - 8.25) * 4.2, 2.0));
         float r1Line = exp(-pow((dist - 9.00) * 3.5, 2.0));
         float r2Line = exp(-pow((dist - 9.75) * 3.0, 2.0));
         float r3Line = exp(-pow((dist - 10.50) * 2.6, 2.0));
         float ringGlowBand = (r0Line * 0.36 + r1Line * 0.28 + r2Line * 0.22 + r3Line * 0.16);

         // Atmospheric spatial depth haze + flowing mineral tendrils & outward concentric ripples
         vec2 flowQ = vec2(
           floorFbm(vFloorWorld.xz * 0.16 + vec2(0.0, -uTime * 0.045)),
           floorFbm(vFloorWorld.xz * 0.16 + vec2(5.2, 1.3 + uTime * 0.035))
         );
         float wisp = floorFbm(vFloorWorld.xz * 0.22 + flowQ * 1.55 - vec2(uTime * 0.02, 0.0));
         wisp = smoothstep(0.32, 0.78, wisp);

         float innerHalo = exp(-pow((dist - 8.20) / 2.45, 2.0));
         float outerHazeZone = smoothstep(6.2, 9.8, dist) * (1.0 - smoothstep(12.6, 19.5, dist));
         float rippleWave = sin(dist * 1.55 - uTime * (1.15 + uSpinEnergy * 0.15));
         float ripple = smoothstep(0.45, 1.0, rippleWave) * outerHazeZone;
         float brushedGrain = (floorNoise(vFloorWorld.xz * 3.2) - 0.5) * 0.055
                            + sin(atan(vFloorWorld.z, vFloorWorld.x) * 160.0 + dist * 4.5) * 0.012;

         float outerFade = 1.0 - smoothstep(16.0, 44.0, dist);
         float sanctVisibility = smoothstep(0.08, 0.55, uReveal);

         vec3 mineralHaloCol = vec3(0.24, 0.25, 0.28);
         vec3 slateWispCol = vec3(0.18, 0.19, 0.22);
         vec3 neutralSilver = vec3(0.42, 0.44, 0.48);
         vec3 sheenCol = vec3(0.56, 0.58, 0.62);

         vec3 heroDepthGlow = mineralHaloCol * innerHalo * 0.52 * uHeroGlow
                            + slateWispCol * (wisp * outerHazeZone * 0.72 + ripple * 0.38) * uHeroGlow
                            + neutralSilver * max(0.0, brushedGrain) * outerHazeZone * 0.55 * uHeroGlow;

         vec3 sanctEm = neutralSilver * (ringGlowBand * 0.34 + max(0.0, brushedGrain) * 0.22) * sanctVisibility
                      + sheenCol * ptrLens * 0.11 * sanctVisibility;

         totalEmissiveRadiance += (heroDepthGlow + sanctEm) * outerFade;
        `
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
         float distEdge = length(vFloorWorld.xz);
         float edgeFade = smoothstep(16.5, 44.0, distEdge);
         vec2 aQ = vec2(
           floorFbm(vFloorWorld.xz * 0.16 + vec2(0.0, -uTime * 0.045)),
           floorFbm(vFloorWorld.xz * 0.16 + vec2(5.2, 1.3 + uTime * 0.035))
         );
         float aWisp = smoothstep(0.32, 0.78, floorFbm(vFloorWorld.xz * 0.22 + aQ * 1.55 - vec2(uTime * 0.02, 0.0)));
         float aHalo = exp(-pow((distEdge - 6.85) / 2.25, 2.0));
         float aOuter = smoothstep(5.2, 8.8, distEdge) * (1.0 - smoothstep(11.6, 18.5, distEdge));
         float aRipple = smoothstep(0.45, 1.0, sin(distEdge * 1.55 - uTime * (1.15 + uSpinEnergy * 0.15))) * aOuter;

         float heroHazeAlpha = clamp((aHalo * 0.36 + aWisp * aOuter * 0.44 + aRipple * 0.18) * uHeroGlow, 0.0, 0.68);
         float sanctAlpha = smoothstep(0.06, 0.52, uReveal);
         gl_FragColor.a = clamp(max(heroHazeAlpha, sanctAlpha) * (1.0 - edgeFade), 0.0, 1.0);
        `
      );
  };

  return mat;
}
