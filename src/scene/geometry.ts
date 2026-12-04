import * as THREE from 'three';

/**
 * Creates a concave cylindrical amphitheater arc segment at radius `radius`, height `height`,
 * reclined slightly outward at top by `reclineRad` so BOTH straight-overhead (hero) AND
 * eye-level inside-the-rings viewpoints read every website card right-side-up and clear.
 */
export function createCylindricalScreenGeometry(
  radius: number,
  arcAngle: number,
  height: number,
  reclineRad = 0.28,
  segX = 24,
  segY = 6
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfArc = arcAngle * 0.5;
  const sinR = Math.sin(reclineRad);
  const cosR = Math.cos(reclineRad);

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const hOff = (v - 0.5) * height;
    const y = hOff * cosR;
    const r = radius + hOff * sinR;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const theta = halfArc - u * arcAngle;
      const x = Math.sin(theta) * r;
      const z = Math.cos(theta) * r - radius;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a soft radial glow texture tinted neutral mineral platinum positioned behind the
 * inner accretion ring so the central aperture acts as an illuminated architectural lens.
 */
export function createApertureGlowTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, size * 0.22, half, half, half);
    grad.addColorStop(0.0, 'rgba(18, 20, 26, 0.0)');
    grad.addColorStop(0.42, 'rgba(34, 37, 45, 0.16)');
    grad.addColorStop(0.68, 'rgba(168, 174, 186, 0.34)');
    grad.addColorStop(0.84, 'rgba(38, 41, 49, 0.22)');
    grad.addColorStop(1.0, 'rgba(14, 16, 22, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Triangular dithering eliminates 8-bit concentric banding on dark obsidian displays
    const img = ctx.getImageData(0, 0, size, size);
    const d = img.data;
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 0) {
        const tri = nextRand() + nextRand() - 1.0;
        const delta = tri * 2.2;
        d[i] = Math.max(0, Math.min(255, d[i] + delta));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + delta));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + delta));
        d[i + 3] = Math.max(0, Math.min(255, d[i + 3] + tri * 1.6));
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}
