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
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    const grad = ctx.createRadialGradient(256, 256, 128, 256, 256, 256);
    grad.addColorStop(0.0, 'rgba(28, 30, 36, 0.0)');
    grad.addColorStop(0.45, 'rgba(42, 45, 54, 0.24)');
    grad.addColorStop(0.72, 'rgba(176, 182, 194, 0.62)');
    grad.addColorStop(0.84, 'rgba(42, 45, 54, 0.40)');
    grad.addColorStop(1.0, 'rgba(28, 30, 36, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
