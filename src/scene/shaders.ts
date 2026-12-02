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
    float sheen = smoothstep(0.08, 0.92, vUv.x * 0.65 + vUv.y * 0.35) * 0.04;
    finalRgb += vec3(0.92, 0.94, 0.98) * sheen * (1.0 - uDim * 0.7);

    // Crisp aspect-true 1px rounded hairline border: #EDEDED @ 0.75 active, 0.15 resting; card body 0.82 -> 1.0
    float hairline = smoothstep(-0.0085, -0.0035, d) * (1.0 - smoothstep(-0.001, 0.0035, d));
    vec3 hairlineColor = vec3(0.9294, 0.9294, 0.9294);
    float borderOpacity = mix(0.15, 0.75, focusMask) * (1.0 - uDim * 0.65);
    finalRgb = mix(finalRgb, hairlineColor, hairline * borderOpacity);

    float cardAlpha = mix(0.72, 1.0, focusMask) * uAlpha * mask;
    gl_FragColor = vec4(finalRgb, cardAlpha);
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

    // 3. Subtle optical darkroom grain scaled to foreground alpha so transparent CSS vignette stays pristine
    float vig = 1.0 - smoothstep(0.35, 0.95, r2) * 0.14;
    col *= mix(1.0, vig, baseSample.a);

    float grain = (hash12(gl_FragCoord.xy + fract(uTime * 19.37) * 512.0) - 0.5) * 0.016;
    col += grain * baseSample.a;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), outAlpha);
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
    metalness: 0.85,
    roughness: 0.15,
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

         float outerFade = 1.0 - smoothstep(16.0, 44.0, dist);
         float sanctVisibility = smoothstep(0.08, 0.55, uReveal);

         vec3 mineralHaloCol = vec3(0.24, 0.25, 0.28);
         vec3 slateWispCol = vec3(0.18, 0.19, 0.22);
         vec3 neutralSilver = vec3(0.42, 0.44, 0.48);
         vec3 sheenCol = vec3(0.56, 0.58, 0.62);

         vec3 heroDepthGlow = mineralHaloCol * innerHalo * 0.62 * uHeroGlow
                            + slateWispCol * (wisp * outerHazeZone * 0.72 + ripple * 0.38) * uHeroGlow;

         vec3 sanctEm = neutralSilver * ringGlowBand * 0.32 * sanctVisibility
                      + sheenCol * ptrLens * 0.09 * sanctVisibility;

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
