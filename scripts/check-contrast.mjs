#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const stylesDir = path.join(rootDir, 'src', 'styles');
const baseCssPath = path.join(stylesDir, 'base.css');

function parseColor(raw) {
  const value = raw.trim().toLowerCase();
  if (value.startsWith('#')) {
    const clean = value.slice(1);
    const hex = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    if (hex.length !== 6) {
      throw new Error(`Unsupported hex color: ${raw}`);
    }
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: 1,
    };
  }
  const match = value.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/);
  if (!match) {
    throw new Error(`Unsupported color format: ${raw}`);
  }
  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
    a: match[4] !== undefined ? Number(match[4]) : 1,
  };
}

function compositeOver(fg, bg) {
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function relativeLuminance(rgb) {
  const [r, g, b] = [rgb.r, rgb.g, rgb.b].map((channel) => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function extractRootTokens(cssText) {
  const rootMatch = cssText.match(/:root\s*\{([\s\S]*?)\}/);
  if (!rootMatch) {
    throw new Error('Could not locate :root block in src/styles/base.css');
  }
  const tokens = {};
  const declRe = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  for (const match of rootMatch[1].matchAll(declRe)) {
    const name = match[1].trim();
    const val = match[2].replace(/\/\*[\s\S]*?\*\//g, '').trim();
    tokens[name] = val;
  }
  return tokens;
}

const baseCss = fs.readFileSync(baseCssPath, 'utf8');
const tokens = extractRootTokens(baseCss);

const requireToken = (name) => {
  if (!(name in tokens)) {
    throw new Error(`Missing required CSS token ${name} in base.css`);
  }
  return parseColor(tokens[name]);
};

const bgBase = requireToken('--bg');
const bgSurface = requireToken('--surface');
const bgElevated = requireToken('--surface-elevated');
const white = { r: 255, g: 255, b: 255, a: 1 };
const hudWorst = compositeOver(requireToken('--surface-hud'), white);
const scrimWorst = compositeOver(requireToken('--surface-scrim'), white);
const tabActiveWorst = compositeOver({ r: 255, g: 255, b: 255, a: 0.08 }, hudWorst);
const specBadgeBg = compositeOver({ r: 255, g: 51, b: 75, a: 0.08 }, bgBase);

const textPrimary = requireToken('--text-primary');
const textSecondary = requireToken('--text-secondary');
const textTertiary = requireToken('--text-tertiary');
const textInverse = requireToken('--text-inverse');
const textError = requireToken('--text-error');
const textSuccess = requireToken('--text-success');
const btnPrimaryBg = requireToken('--btn-primary-bg');

const borderSubtle = requireToken('--border-subtle');
const borderStrong = requireToken('--border-strong');
const borderError = requireToken('--border-error');
const focusRing = requireToken('--focus-ring');

const checks = [
  // Normal text (>= 4.5:1)
  ['--text-primary on --bg', textPrimary, bgBase, 4.5],
  ['--text-primary on --surface', textPrimary, bgSurface, 4.5],
  ['--text-primary on --surface-hud (worst-case #fff)', textPrimary, hudWorst, 4.5],
  ['--text-primary on active mode-tab (worst-case #fff)', textPrimary, tabActiveWorst, 4.5],
  ['--text-primary on --surface-scrim (worst-case #fff)', textPrimary, scrimWorst, 4.5],

  ['--text-secondary on --bg', textSecondary, bgBase, 4.5],
  ['--text-secondary on --surface', textSecondary, bgSurface, 4.5],
  ['--text-secondary on --surface-elevated', textSecondary, bgElevated, 4.5],
  ['--text-secondary on --surface-hud (worst-case #fff)', textSecondary, hudWorst, 4.5],
  ['--text-secondary on --surface-scrim (worst-case #fff)', textSecondary, scrimWorst, 4.5],

  ['--text-tertiary on --bg', textTertiary, bgBase, 4.5],
  ['--text-tertiary on --surface', textTertiary, bgSurface, 4.5],
  ['--text-tertiary on --surface-elevated', textTertiary, bgElevated, 4.5],
  ['--text-tertiary on --surface-hud (worst-case #fff)', textTertiary, hudWorst, 4.5],
  ['--text-tertiary on --surface-scrim (worst-case #fff)', textTertiary, scrimWorst, 4.5],

  ['--text-inverse on --text-primary', textInverse, textPrimary, 4.5],
  ['--text-inverse on --btn-primary-bg', textInverse, btnPrimaryBg, 4.5],
  ['--text-error on --bg', textError, bgBase, 4.5],
  ['--text-error on spec badge bg', textError, specBadgeBg, 4.5],
  ['--text-success on --bg', textSuccess, bgBase, 4.5],
  ['--text-success on --surface', textSuccess, bgSurface, 4.5],

  // UI component borders & focus ring (>= 3.0:1)
  ['--border-subtle on --bg', borderSubtle, bgBase, 3.0],
  ['--border-subtle on --surface', borderSubtle, bgSurface, 3.0],
  ['--border-subtle on --surface-hud (worst-case #fff)', borderSubtle, hudWorst, 3.0],
  ['--border-strong on --bg', borderStrong, bgBase, 3.0],
  ['--border-strong on --surface', borderStrong, bgSurface, 3.0],
  ['--border-strong on --surface-hud (worst-case #fff)', borderStrong, hudWorst, 3.0],
  ['--border-error on --bg', borderError, bgBase, 3.0],
  ['--border-error on --surface', borderError, bgSurface, 3.0],
  ['--focus-ring on --bg', focusRing, bgBase, 3.0],
  ['--focus-ring on --surface', focusRing, bgSurface, 3.0],
  ['--focus-ring on --surface-hud (worst-case #fff)', focusRing, hudWorst, 3.0],
];

let failed = 0;

console.log('Shaderwright WCAG 2.2 AA Token Contrast Check\n');
for (const [label, fg, bg, minRatio] of checks) {
  const ratio = contrastRatio(fg, bg);
  const pass = ratio >= minRatio;
  if (!pass) failed += 1;
  console.log(
    `${pass ? 'PASS' : 'FAIL'} | ${label.padEnd(54)} | ${ratio.toFixed(2)}:1 (min ${minRatio.toFixed(1)}:1)`
  );
}

// Check hierarchy ordering: primary > secondary > tertiary
const lPrimary = relativeLuminance(textPrimary);
const lSecondary = relativeLuminance(textSecondary);
const lTertiary = relativeLuminance(textTertiary);
const hierarchyOk = lPrimary > lSecondary && lSecondary > lTertiary;
if (!hierarchyOk) failed += 1;
console.log(
  `\n${hierarchyOk ? 'PASS' : 'FAIL'} | Hierarchy luminance (--text-primary ${lPrimary.toFixed(4)} > --text-secondary ${lSecondary.toFixed(4)} > --text-tertiary ${lTertiary.toFixed(4)})`
);

// Static regression guard: ensure removed low-contrast hexes and translucent text colors stay absent
const bannedHexes = ['#4f5563', '#555c6b', '#6b7280', '#8a8f98'];
for (const file of fs.readdirSync(stylesDir)) {
  if (!file.endsWith('.css')) continue;
  const content = fs.readFileSync(path.join(stylesDir, file), 'utf8');
  const lower = content.toLowerCase();
  for (const hex of bannedHexes) {
    if (lower.includes(hex)) {
      failed += 1;
      console.log(`FAIL | Legacy low-contrast color ${hex} found in src/styles/${file}`);
    }
  }
  if (/(?:^|\s|;)color\s*:\s*(?:#636975|rgba?\()/m.test(lower)) {
    failed += 1;
    console.log(`FAIL | Hard-coded #636975 or translucent rgba() text color found in src/styles/${file}`);
  }
  if (lower.includes('opacity: 0.36')) {
    failed += 1;
    console.log(`FAIL | Legacy row dimming opacity: 0.36 found in src/styles/${file}`);
  }
}

if (failed > 0) {
  console.error(`\nContrast check failed with ${failed} issue(s).`);
  process.exit(1);
}

console.log('\nAll contrast checks and static guards passed.');
