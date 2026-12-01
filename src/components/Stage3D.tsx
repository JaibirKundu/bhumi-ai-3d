import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Box, Compass, Eye, RotateCcw } from 'lucide-react';
import type { CameraPreset, Stage3DConfig } from '../types/bhumi';
import { computeBatwaraPlan, formatCleanNum, getCompassEdgeDirs } from '../utils/batwaraMath';

interface Stage3DProps {
  config: Stage3DConfig;
}

// Module-scope reusable vectors (zero GC in render loop)
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeCanvasTexture(
  drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createTextures(maxAniso: number) {
  const crop = makeCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#1b5e37';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? '#237345' : '#164d2d';
        ctx.fillRect(0, y, w, 9);
        ctx.fillStyle = 'rgba(134, 239, 172, 0.08)';
        ctx.fillRect(0, y, w, 2);
      }
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(6, 78, 59, 0.25)';
        ctx.fillRect((i * 47) % w, (i * 83) % h, 4, 4);
      }
    },
    maxAniso,
    5,
    5,
  );

  const road = makeCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#2d3542';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect((i * 37) % w, (i * 61) % h, 3, 3);
      }
      // Subtle road shoulder lines
      ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
      ctx.fillRect(0, 10, w, 4);
      ctx.fillRect(0, h - 14, w, 4);
      // Dashed center yellow line
      ctx.fillStyle = '#f59e0b';
      for (let x = 12; x < w; x += 48) {
        ctx.fillRect(x, h / 2 - 3, 24, 6);
      }
    },
    maxAniso,
    4,
    1,
  );

  const water = makeCanvasTexture(
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.5, '#0ea5e9');
      grad.addColorStop(1, '#0369a1');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
      ctx.lineWidth = 2;
      for (let y = 16; y < h; y += 28) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const wy = y + Math.sin((x / w) * Math.PI * 4) * 4;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    },
    maxAniso,
    2,
    4,
  );

  const brick = makeCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#9ca3af'; // mortar
      ctx.fillRect(0, 0, w, h);
      const bh = 16;
      const bw = 36;
      for (let row = 0; row < h / bh; row++) {
        const offset = (row % 2) * (bw / 2);
        for (let col = -1; col < w / bw + 1; col++) {
          const shade = ((row * 7 + col * 13) % 3) * 10;
          ctx.fillStyle = `rgb(${168 - shade}, ${76 - Math.floor(shade / 2)}, ${56 - Math.floor(shade / 2)})`;
          ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 3, bh - 3);
        }
      }
    },
    maxAniso,
    6,
    1.5,
  );

  const plaster = makeCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#e7e5df';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(120,113,108,0.06)';
        ctx.fillRect((i * 53) % w, (i * 97) % h, 5, 5);
      }
    },
    maxAniso,
    2,
    2,
  );

  const concrete = makeCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    },
    maxAniso,
    4,
    4,
  );

  return { crop, road, water, brick, plaster, concrete };
}

type TextureSet = ReturnType<typeof createTextures>;

function disposeMaterialSafe(m: THREE.Material) {
  const map = (m as THREE.SpriteMaterial | THREE.MeshBasicMaterial).map;
  if (map && map.userData?.disposable) {
    map.dispose();
  }
  m.dispose();
}

function disposeGroup(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        mat.forEach(disposeMaterialSafe);
      } else if (mat) {
        disposeMaterialSafe(mat);
      }
    });
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Creates a crisp high-DPI floating 3D label Sprite for an individual brother's plot.
 */
function createPlotLabelSprite(
  info: { name: string; karamDims: string; feetDims: string; kms: string },
  colorHex: string,
  compact: boolean,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = compact ? 384 : 512;
  canvas.height = compact ? 176 : 284;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    const pad = 8;

    // Dark architectural card with plot-matched border
    drawRoundedRect(ctx, pad, pad, w - pad * 2, h - pad * 2, 18);
    ctx.fillStyle = 'rgba(6, 11, 22, 0.94)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = colorHex;
    ctx.stroke();

    // Top color bar inside card
    ctx.save();
    drawRoundedRect(ctx, pad + 3, pad + 3, w - (pad + 3) * 2, h - (pad + 3) * 2, 14);
    ctx.clip();
    ctx.fillStyle = colorHex;
    ctx.fillRect(pad, pad, w - pad * 2, compact ? 14 : 18);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const shortName = info.name.length > 14 ? `${info.name.slice(0, 13)}…` : info.name;

    if (compact) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 40px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(shortName, w / 2, 62);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '700 30px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(info.karamDims, w / 2, 108);

      ctx.fillStyle = '#fde047';
      ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(info.kms, w / 2, 148);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(shortName, w / 2, 66);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '800 38px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(info.karamDims, w / 2, 126);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 30px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(info.feetDims, w / 2, 174);

      ctx.fillStyle = '#fde047';
      ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(info.kms, w / 2, 232);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.userData = { disposable: true };
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 20;
  return sprite;
}

/**
 * Creates a crisp 3D floating pill Sprite for Road width or Water Khal width labels.
 */
function createStripBadgeSprite(text: string, variant: 'road' | 'khal'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 460;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 22);
    ctx.fillStyle = variant === 'road' ? 'rgba(15, 23, 42, 0.94)' : 'rgba(8, 47, 73, 0.95)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = variant === 'road' ? '#f59e0b' : '#38bdf8';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = variant === 'road' ? '#fde68a' : '#e0f2fe';
    ctx.font = '800 36px ui-monospace, SFMono-Regular, "Segoe UI", sans-serif';
    ctx.fillText(text, w / 2, h / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.userData = { disposable: true };
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 22;
  return sprite;
}

/**
 * Creates a crisp 3D cardinal direction marker Sprite (उत्तर N, दक्षिण S, पूर्व E, पश्चिम W)
 * placed along the 4 outer edges of the Killa in 3D space.
 */
function createCompassEdgeSprite(text: string, accentHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 84;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    drawRoundedRect(ctx, 6, 6, 348, 72, 18);
    ctx.fillStyle = 'rgba(7, 12, 20, 0.92)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentHex;
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(text, 180, 44);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.userData = { disposable: true };
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 18;
  return sprite;
}

/**
 * Adds composite 3-part survey boundary pillars (Burji) at each corner coordinate.
 */
function addSurveyPillars(parent: THREE.Group, corners: Array<[number, number]>, heightScale = 1) {
  const baseGeo = new THREE.BoxGeometry(0.42 * heightScale, 0.2 * heightScale, 0.42 * heightScale);
  const shaftGeo = new THREE.BoxGeometry(0.24 * heightScale, 0.9 * heightScale, 0.24 * heightScale);
  const capGeo = new THREE.ConeGeometry(0.2 * heightScale, 0.26 * heightScale, 4);

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.05 });
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72, metalness: 0.05 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, metalness: 0.15 });

  corners.forEach(([x, z]) => {
    const pillar = new THREE.Group();
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.1 * heightScale;
    base.castShadow = true;
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.y = 0.6 * heightScale;
    shaft.castShadow = true;
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 1.18 * heightScale;
    cap.rotation.y = Math.PI / 4;
    cap.castShadow = true;

    pillar.add(base, shaft, cap);
    pillar.position.set(x, 0.35, z);
    parent.add(pillar);
  });
}

/**
 * Adds instanced perimeter trees outside agricultural land for rich outdoor grounding.
 */
function addPerimeterTrees(parent: THREE.Group, halfX: number, halfZ: number) {
  const positions: Array<[number, number, number]> = [];
  const margin = 3.2;
  const step = 4.6;

  for (let x = -halfX - margin; x <= halfX + margin; x += step) {
    positions.push([x, -halfZ - margin, 0.85 + ((Math.abs(x * 13) % 10) / 30)]);
    positions.push([x, halfZ + margin, 0.85 + ((Math.abs(x * 19) % 10) / 30)]);
  }
  for (let z = -halfZ; z <= halfZ; z += step) {
    positions.push([-halfX - margin, z, 0.85 + ((Math.abs(z * 17) % 10) / 30)]);
    positions.push([halfX + margin, z, 0.85 + ((Math.abs(z * 23) % 10) / 30)]);
  }

  const count = positions.length;
  if (count === 0) return;

  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.4, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92, metalness: 0.02 });
  const canopyGeo = new THREE.DodecahedronGeometry(0.95, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2f7a44, roughness: 0.82, metalness: 0.02 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
  trunks.castShadow = true;
  canopies.castShadow = true;

  positions.forEach(([x, z, s], i) => {
    _dummy.position.set(x, 0.7 * s, z);
    _dummy.rotation.set(0, i * 1.1, 0);
    _dummy.scale.set(s, s, s);
    _dummy.updateMatrix();
    trunks.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(x, 1.75 * s, z);
    _dummy.scale.set(s * 1.05, s * 0.92, s * 1.05);
    _dummy.updateMatrix();
    canopies.setMatrixAt(i, _dummy.matrix);

    _color.setHSL(0.36 + (i % 5) * 0.012, 0.45, 0.24 + (i % 4) * 0.03);
    canopies.setColorAt(i, _color);
  });

  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();

  parent.add(trunks, canopies);
}

function buildSceneContent(root: THREE.Group, config: Stage3DConfig, textures: TextureSet) {
  disposeGroup(root);

  const { folder, khet, plot, makan, multiCornerPoints, plotComputedFt, khetPlotGrid } = config;

  // Normalize any real-world dimensions to a comfortable 3D viewport footprint (~26 units max)
  const MAX_SPAN = 26;

  if (folder === 'folderKhet' || folder === 'folderSatDocs') {
    if (
      (khet.action === 'multi_corner' || khet.action === 'chaturbhuj') &&
      multiCornerPoints.length >= 3
    ) {
      let maxAbs = 1;
      for (const p of multiCornerPoints) {
        maxAbs = Math.max(maxAbs, Math.abs(p.x), Math.abs(p.y));
      }
      const scale = (MAX_SPAN * 0.46) / maxAbs;

      const shape = new THREE.Shape();
      multiCornerPoints.forEach((p, idx) => {
        const sx = p.x * scale;
        const sy = p.y * scale;
        if (idx === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.45,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.08,
        bevelSegments: 2,
      });
      extrudeGeo.rotateX(-Math.PI / 2);

      const fieldMat = new THREE.MeshStandardMaterial({
        map: textures.crop,
        roughness: 0.85,
        metalness: 0.04,
      });
      const fieldMesh = new THREE.Mesh(extrudeGeo, fieldMat);
      fieldMesh.position.y = 0.04;
      fieldMesh.receiveShadow = true;
      fieldMesh.castShadow = true;
      root.add(fieldMesh);

      // Perimeter border wire & internal triangulation rays from vertex 0
      const perimeterPts: THREE.Vector3[] = multiCornerPoints.map(
        (p) => new THREE.Vector3(p.x * scale, 0.56, -p.y * scale),
      );
      perimeterPts.push(perimeterPts[0].clone());
      const borderGeo = new THREE.BufferGeometry().setFromPoints(perimeterPts);
      const borderLine = new THREE.Line(
        borderGeo,
        new THREE.LineBasicMaterial({ color: 0xf59e0b }),
      );
      root.add(borderLine);

      // Internal diagonals (triangulation proof)
      if (multiCornerPoints.length > 3) {
        const diagVerts: THREE.Vector3[] = [];
        const p0 = perimeterPts[0];
        for (let i = 2; i <= multiCornerPoints.length - 2; i++) {
          diagVerts.push(p0.clone(), perimeterPts[i].clone());
        }
        const diagGeo = new THREE.BufferGeometry().setFromPoints(diagVerts);
        const diagLines = new THREE.LineSegments(
          diagGeo,
          new THREE.LineBasicMaterial({ color: 0x38bdf8 }),
        );
        root.add(diagLines);
      }

      // Corner survey pillars
      const cornerPairs: Array<[number, number]> = multiCornerPoints.map((p) => [
        p.x * scale,
        -p.y * scale,
      ]);
      addSurveyPillars(root, cornerPairs, 1.0);
      addPerimeterTrees(root, 13, 13);
      return;
    }

    // Standard rectangular Khet (Measure / Bantwara / Plot Cutting)
    const L = Math.max(20, khet.lengthFt);
    const W = Math.max(20, khet.widthFt);
    const scale = MAX_SPAN / Math.max(L, W);
    const sL = L * scale;
    const sW = W * scale;

    // Outer earthen bund platform (Mend)
    const bundGeo = new THREE.BoxGeometry(sL + 0.7, 0.36, sW + 0.7);
    const bundMat = new THREE.MeshStandardMaterial({
      color: 0x6b533b,
      roughness: 0.94,
      metalness: 0.02,
    });
    const bund = new THREE.Mesh(bundGeo, bundMat);
    bund.position.y = 0.18;
    bund.receiveShadow = true;
    bund.castShadow = true;
    root.add(bund);

    // Base soil/crop surface
    const soilGeo = new THREE.BoxGeometry(sL, 0.24, sW);
    const soilMat = new THREE.MeshStandardMaterial({
      map: textures.crop,
      roughness: 0.86,
      metalness: 0.04,
    });
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.position.y = 0.32;
    soil.receiveShadow = true;
    root.add(soil);

    const roadS =
      khet.action === 'measure' ? 0 : Math.min(sW * 0.42, Math.max(0, khet.roadFt * scale));
    const khalS =
      khet.action === 'measure' ? 0 : Math.min(sL * 0.22, Math.max(0, khet.khalFt * scale));

    const usableL = Math.max(1, sL - khalS);
    const usableW = Math.max(1, sW - roadS);

    // Water Khal channel on right edge (+X) for non-bantwara modes (bantwara renders its own exact geometry below)
    if (khet.action !== 'bantwara' && khalS > 0.15) {
      const khalX = sL / 2 - khalS / 2;
      const bankGeo = new THREE.BoxGeometry(khalS + 0.22, 0.38, sW);
      const bankMat = new THREE.MeshStandardMaterial({ color: 0x52483c, roughness: 0.9 });
      const bank = new THREE.Mesh(bankGeo, bankMat);
      bank.position.set(khalX, 0.36, 0);
      root.add(bank);

      const waterGeo = new THREE.BoxGeometry(Math.max(0.12, khalS - 0.14), 0.34, sW - 0.12);
      const waterMat = new THREE.MeshStandardMaterial({
        map: textures.water,
        roughness: 0.16,
        metalness: 0.25,
      });
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.position.set(khalX, 0.42, 0);
      root.add(waterMesh);
    }

    // Action-specific 3D overlay
    if (khet.action === 'bantwara') {
      const plan = computeBatwaraPlan(khet, config.marlaStd);
      const to3dX = (ftX: number) => -sL / 2 + ftX * scale;
      const to3dZ = (ftY: number) => -sW / 2 + ftY * scale;

      const bankMat = new THREE.MeshStandardMaterial({ color: 0x52483c, roughness: 0.9 });
      const waterMat = new THREE.MeshStandardMaterial({
        map: textures.water,
        roughness: 0.16,
        metalness: 0.25,
      });
      const roadMat = new THREE.MeshStandardMaterial({
        map: textures.road,
        roughness: 0.78,
        metalness: 0.06,
      });

      const hasParallelKhal = plan.khalFt > 0 && plan.khalPosition === 'parallel_with_road';

      // Render ALL Water Khal channels + floating width badges
      for (const kRect of plan.khalRects) {
        const kw = Math.max(0.18, kRect.widthFt * scale);
        const kh = Math.max(0.18, kRect.heightFt * scale);
        const kx = to3dX(kRect.x + kRect.widthFt / 2);
        const kz = to3dZ(kRect.y + kRect.heightFt / 2);

        const bank = new THREE.Mesh(
          new THREE.BoxGeometry(kw + 0.14, 0.38, kh + 0.14),
          bankMat,
        );
        bank.position.set(kx, 0.36, kz);
        root.add(bank);

        const waterMesh = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.12, kw), 0.36, Math.max(0.12, kh)),
          waterMat,
        );
        waterMesh.position.set(kx, 0.43, kz);
        root.add(waterMesh);

        // Label Water Khal directly on channel (skip duplicate second spine channel)
        if (kRect.id !== 'khal-spine-bottom') {
          const khalBadgeText =
            kRect.id === 'khal-spine-top'
              ? `खाल ${formatCleanNum(plan.khalFt, 1)} ft (${formatCleanNum(plan.khalFt / plan.karamFt, 1)} करम)`
              : kRect.label;
          const khalSprite = createStripBadgeSprite(khalBadgeText, 'khal');
          khalSprite.scale.set(4.5, 0.92, 1);
          const offX =
            kRect.orientation === 'horizontal' && hasParallelKhal ? kw * 0.24 : 0;
          const offZ =
            kRect.orientation === 'vertical' && hasParallelKhal ? kh * 0.24 : 0;
          khalSprite.position.set(kx + offX, 1.08, kz + offZ);
          root.add(khalSprite);
        }
      }

      // Render ALL Road / Gali segments + floating width badges
      for (const rRect of plan.roadRects) {
        const rw = Math.max(0.2, rRect.widthFt * scale);
        const rh = Math.max(0.2, rRect.heightFt * scale);
        const rx = to3dX(rRect.x + rRect.widthFt / 2);
        const rz = to3dZ(rRect.y + rRect.heightFt / 2);

        const roadMesh = new THREE.Mesh(
          new THREE.BoxGeometry(rw, 0.28, rh),
          roadMat,
        );
        roadMesh.position.set(rx, 0.42, rz);
        roadMesh.receiveShadow = true;
        root.add(roadMesh);

        const roadSprite = createStripBadgeSprite(rRect.label, 'road');
        roadSprite.scale.set(4.4, 0.92, 1);
        const offX =
          rRect.orientation === 'horizontal' && hasParallelKhal ? -rw * 0.22 : 0;
        const offZ =
          rRect.orientation === 'vertical' && hasParallelKhal ? -rh * 0.22 : 0;
        roadSprite.position.set(rx + offX, 1.08, rz + offZ);
        root.add(roadSprite);
      }

      const dividerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
      const pinGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6);
      const dotGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.06, 10);
      const compactLabels = plan.brothers.length > 10;

      // Render all 2..50 brother plots at exact proportional coordinates + floating 3D labels
      for (let i = 0; i < plan.brothers.length; i++) {
        const b = plan.brothers[i];
        const pw = Math.max(0.12, b.spanXFt * scale);
        const ph = Math.max(0.12, b.spanYFt * scale);
        const gap = plan.brothers.length > 14 ? 0.06 : 0.14;
        const px = to3dX(b.x + b.spanXFt / 2);
        const pz = to3dZ(b.y + b.spanYFt / 2);

        const parcel = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.08, pw - gap), 0.32, Math.max(0.08, ph - gap)),
          new THREE.MeshStandardMaterial({
            color: b.colorInt,
            roughness: 0.65,
            metalness: 0.08,
          }),
        );
        parcel.position.set(px, 0.44, pz);
        parcel.castShadow = true;
        parcel.receiveShadow = true;
        root.add(parcel);

        // Crisp floating 3D label on top of each brother's plot (up to 24 plots for readability)
        if (plan.brothers.length <= 24) {
          const lenK = formatCleanNum(b.spanXFt / plan.karamFt, 1);
          const widK = formatCleanNum(b.spanYFt / plan.karamFt, 1);
          const lenF = formatCleanNum(b.spanXFt, 1);
          const widF = formatCleanNum(b.spanYFt, 1);

          const labelSprite = createPlotLabelSprite(
            {
              name: b.label,
              karamDims: `${lenK} × ${widK} करम`,
              feetDims: `${lenF} × ${widF} ft`,
              kms: b.compactKms,
            },
            b.colorHex,
            compactLabels,
          );

          const spriteW = compactLabels
            ? Math.min(3.4, Math.max(1.9, pw * 0.92))
            : Math.min(5.9, Math.max(3.3, Math.min(pw * 0.9, Math.max(pw, ph) * 0.62)));
          const aspect = compactLabels ? 384 / 176 : 512 / 284;
          const spriteH = spriteW / aspect;
          const stemH = compactLabels ? 0.6 : 0.85;

          const pinMat = new THREE.MeshBasicMaterial({ color: b.colorInt });
          const pin = new THREE.Mesh(pinGeo, pinMat);
          pin.scale.set(1, stemH, 1);
          pin.position.set(px, 0.6 + stemH / 2, pz);
          root.add(pin);

          const dot = new THREE.Mesh(dotGeo, pinMat);
          dot.position.set(px, 0.62, pz);
          root.add(dot);

          labelSprite.scale.set(spriteW, spriteH, 1);
          labelSprite.position.set(px, 0.6 + stemH + spriteH * 0.5, pz);
          root.add(labelSprite);
        }

        // Raised white Patwari boundary divider ridges between adjacent plots
        if (b.row === 'left_stack' || (plan.layoutMode === 'front_parallel' && plan.cutDir === 'deduct_length')) {
          if (b.y > plan.usableOriginYFt + 0.05) {
            const divider = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.44, 0.1), dividerMat);
            divider.position.set(px, 0.46, to3dZ(b.y));
            root.add(divider);
          }
        } else {
          if (b.x > plan.usableOriginXFt + 0.05) {
            const divider = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, ph), dividerMat);
            divider.position.set(to3dX(b.x), 0.46, pz);
            root.add(divider);
          }
          if (b.row === 'front_row' && b.y > plan.usableOriginYFt + 0.05) {
            const hDiv = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.44, 0.1), dividerMat);
            hDiv.position.set(px, 0.46, to3dZ(b.y));
            root.add(hDiv);
          }
        }
      }
    } else if (khet.action === 'cut_plots') {
      const { cols, rows, totalPlots } = khetPlotGrid;
      const centralRoad = rows === 2 && roadS > 0.15;

      // Render Road/Gali (central when 2 rows, front edge when 1 row)
      if (roadS > 0.15) {
        const roadZ = centralRoad ? 0 : sW / 2 - roadS / 2;
        const roadMesh = new THREE.Mesh(
          new THREE.BoxGeometry(usableL, 0.28, roadS),
          new THREE.MeshStandardMaterial({ map: textures.road, roughness: 0.78, metalness: 0.08 }),
        );
        roadMesh.position.set(-khalS / 2, 0.43, roadZ);
        roadMesh.receiveShadow = true;
        root.add(roadMesh);

        // Street lamp posts along road edge
        const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.5, 6);
        const postMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 });
        const bulbGeo = new THREE.SphereGeometry(0.12, 8, 8);
        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.9,
          roughness: 0.2,
        });
        const lampStep = Math.max(3.5, usableL / 5);
        for (let lx = -sL / 2 + 1.5; lx <= sL / 2 - khalS - 1.2; lx += lampStep) {
          const lamp = new THREE.Group();
          const post = new THREE.Mesh(postGeo, postMat);
          post.position.y = 0.75;
          const bulb = new THREE.Mesh(bulbGeo, bulbMat);
          bulb.position.y = 1.55;
          lamp.add(post, bulb);
          lamp.position.set(lx, 0.52, roadZ + roadS / 2 + 0.12);
          root.add(lamp);
        }
      }

      const cellL = usableL / Math.max(1, cols);
      const cellD = usableW / Math.max(1, rows);
      const padMat = new THREE.MeshStandardMaterial({
        map: textures.concrete,
        roughness: 0.72,
        metalness: 0.06,
      });
      const inlayMat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.5,
        metalness: 0.12,
      });
      const altInlayMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        roughness: 0.55,
        metalness: 0.1,
      });

      let plotted = 0;
      const cap = Math.min(totalPlots, 140);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (plotted >= cap) break;
          const px = -sL / 2 + cellL * (c + 0.5);
          let pz = 0;
          if (centralRoad) {
            pz = r === 0 ? -(roadS / 2 + cellD / 2) : roadS / 2 + cellD / 2;
          } else {
            pz = -sW / 2 + cellD * (r + 0.5);
          }

          const pW = Math.max(0.22, cellL - 0.2);
          const pD = Math.max(0.22, cellD - 0.2);

          const pad = new THREE.Mesh(new THREE.BoxGeometry(pW, 0.22, pD), padMat);
          pad.position.set(px, 0.48, pz);
          pad.castShadow = true;
          pad.receiveShadow = true;
          root.add(pad);

          const inlay = new THREE.Mesh(
            new THREE.BoxGeometry(pW * 0.78, 0.08, pD * 0.78),
            (r + c) % 2 === 0 ? altInlayMat : inlayMat,
          );
          inlay.position.set(px, 0.61, pz);
          root.add(inlay);

          plotted++;
        }
      }
    }

    // Corner Survey Pillars & Perimeter Rural Trees
    addSurveyPillars(
      root,
      [
        [-sL / 2, -sW / 2],
        [sL / 2, -sW / 2],
        [sL / 2, sW / 2],
        [-sL / 2, sW / 2],
      ],
      1.05,
    );

    // 4-Side 3D Digital Compass Edge Markers (dynamically rotate with 90° Killa rotation)
    const edgeDirs = getCompassEdgeDirs(config.compassRotationDeg ?? 0);
    const edgeMarkers: Array<{ text: string; color: string; x: number; z: number }> = [
      { text: edgeDirs.top, color: '#34d399', x: 0, z: -sW / 2 - 1.8 },
      { text: edgeDirs.bottom, color: '#cbd5e1', x: 0, z: sW / 2 + 1.8 },
      { text: edgeDirs.right, color: '#fbbf24', x: sL / 2 + 2.2, z: 0 },
      { text: edgeDirs.left, color: '#38bdf8', x: -sL / 2 - 2.2, z: 0 },
    ];
    edgeMarkers.forEach((em) => {
      const sp = createCompassEdgeSprite(em.text, em.color);
      sp.scale.set(3.5, 0.82, 1);
      sp.position.set(em.x, 1.05, em.z);
      root.add(sp);
    });

    addPerimeterTrees(root, sL / 2, sW / 2);
    return;
  }

  if (folder === 'folderPlot') {
    const isRudi = plot.shape === 'rudi';
    const L = Math.max(10, isRudi ? (plotComputedFt.northFt + plotComputedFt.southFt) / 2 : plotComputedFt.lengthFt);
    const W = Math.max(10, isRudi ? (plotComputedFt.eastFt + plotComputedFt.westFt) / 2 : plotComputedFt.widthFt);
    const scale = (MAX_SPAN * 0.78) / Math.max(L, W);

    const northS = (isRudi ? plotComputedFt.northFt : plotComputedFt.lengthFt) * scale;
    const southS = (isRudi ? plotComputedFt.southFt : plotComputedFt.lengthFt) * scale;
    const depthS = W * scale;

    // 4 vertices of plot (trapezoid for Rudi, rectangle for rect)
    const vTL: [number, number] = [-northS / 2, -depthS / 2];
    const vTR: [number, number] = [northS / 2, -depthS / 2];
    const vBR: [number, number] = [southS / 2, depthS / 2];
    const vBL: [number, number] = [-southS / 2, depthS / 2];

    const shape = new THREE.Shape();
    shape.moveTo(vTL[0], -vTL[1]);
    shape.lineTo(vTR[0], -vTR[1]);
    shape.lineTo(vBR[0], -vBR[1]);
    shape.lineTo(vBL[0], -vBL[1]);
    shape.closePath();

    const plotGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.45,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    plotGeo.rotateX(-Math.PI / 2);

    const plotMesh = new THREE.Mesh(
      plotGeo,
      new THREE.MeshStandardMaterial({
        map: textures.concrete,
        roughness: 0.78,
        metalness: 0.06,
      }),
    );
    plotMesh.position.y = 0.04;
    plotMesh.receiveShadow = true;
    plotMesh.castShadow = true;
    root.add(plotMesh);

    // Front approach street (+Z)
    const frontRoad = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(northS, southS) + 8, 0.22, 4.2),
      new THREE.MeshStandardMaterial({ map: textures.road, roughness: 0.8, metalness: 0.06 }),
    );
    frontRoad.position.set(0, 0.11, depthS / 2 + 2.5);
    frontRoad.receiveShadow = true;
    root.add(frontRoad);

    // Optional 3D Boundary Wall (Chardiwari) + Iron Double-Leaf Gate
    if (plot.showWall3D) {
      const wallH = Math.min(3.4, Math.max(0.9, plot.wallHeightFt * scale * 1.4));
      const wallThick = plot.wallThicknessIn === 9 ? 0.32 : 0.2;
      const wallMat = new THREE.MeshStandardMaterial({
        map: textures.brick,
        roughness: 0.86,
        metalness: 0.04,
      });
      const copingMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.65,
        metalness: 0.08,
      });

      const addWallSegment = (p1: [number, number], p2: [number, number], hasGate = false) => {
        const dx = p2[0] - p1[0];
        const dz = p2[1] - p1[1];
        const len = Math.hypot(dx, dz);
        const angle = Math.atan2(dz, dx);

        if (!hasGate || len < 4.5) {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(len, wallH, wallThick), wallMat);
          wall.position.set((p1[0] + p2[0]) / 2, 0.5 + wallH / 2, (p1[1] + p2[1]) / 2);
          wall.rotation.y = -angle;
          wall.castShadow = true;
          wall.receiveShadow = true;
          root.add(wall);

          const coping = new THREE.Mesh(
            new THREE.BoxGeometry(len + 0.1, 0.12, wallThick + 0.1),
            copingMat,
          );
          coping.position.set((p1[0] + p2[0]) / 2, 0.5 + wallH + 0.06, (p1[1] + p2[1]) / 2);
          coping.rotation.y = -angle;
          root.add(coping);
          return;
        }

        // Front wall split with central Iron Entrance Gate
        const gateW = Math.min(3.6, len * 0.28);
        const sideLen = (len - gateW) / 2;
        const ux = dx / len;
        const uz = dz / len;

        // Left wall
        const leftMidX = p1[0] + ux * (sideLen / 2);
        const leftMidZ = p1[1] + uz * (sideLen / 2);
        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(sideLen, wallH, wallThick), wallMat);
        leftWall.position.set(leftMidX, 0.5 + wallH / 2, leftMidZ);
        leftWall.rotation.y = -angle;
        leftWall.castShadow = true;
        root.add(leftWall);

        // Right wall
        const rightMidX = p2[0] - ux * (sideLen / 2);
        const rightMidZ = p2[1] - uz * (sideLen / 2);
        const rightWall = new THREE.Mesh(new THREE.BoxGeometry(sideLen, wallH, wallThick), wallMat);
        rightWall.position.set(rightMidX, 0.5 + wallH / 2, rightMidZ);
        rightWall.rotation.y = -angle;
        rightWall.castShadow = true;
        root.add(rightWall);

        // Gate Pillars + Double-Leaf Metallic Iron Gate
        const gateGroup = new THREE.Group();
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
        const ironMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          metalness: 0.85,
          roughness: 0.24,
        });
        const brassMat = new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          metalness: 0.88,
          roughness: 0.2,
        });

        [-gateW / 2 - 0.2, gateW / 2 + 0.2].forEach((gx) => {
          const gp = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, wallH + 0.45, 0.45),
            pillarMat,
          );
          gp.position.set(gx, (wallH + 0.45) / 2, 0);
          gp.castShadow = true;
          gateGroup.add(gp);

          const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), brassMat);
          lamp.position.set(gx, wallH + 0.56, 0);
          gateGroup.add(lamp);
        });

        const leafW = gateW / 2 - 0.08;
        [-leafW / 2 - 0.04, leafW / 2 + 0.04].forEach((lx) => {
          const leaf = new THREE.Mesh(
            new THREE.BoxGeometry(leafW, wallH * 0.9, 0.1),
            ironMat,
          );
          leaf.position.set(lx, wallH * 0.46, 0);
          leaf.castShadow = true;
          gateGroup.add(leaf);
        });

        // Gold accent horizontal rail on gate
        const rail = new THREE.Mesh(new THREE.BoxGeometry(gateW - 0.16, 0.1, 0.14), brassMat);
        rail.position.set(0, wallH * 0.62, 0);
        gateGroup.add(rail);

        gateGroup.position.set((p1[0] + p2[0]) / 2, 0.5, (p1[1] + p2[1]) / 2);
        gateGroup.rotation.y = -angle;
        root.add(gateGroup);
      };

      addWallSegment(vTL, vTR, false);
      addWallSegment(vTR, vBR, false);
      addWallSegment(vBL, vBR, true);
      addWallSegment(vTL, vBL, false);
    }

    addSurveyPillars(root, [vTL, vTR, vBR, vBL], 0.9);
    return;
  }

  // FOLDER 3: 3D COMPOSITE ARCHITECTURAL HOUSE (MAKAN)
  if (folder === 'folderMakan') {
    const pL = Math.max(20, makan.plotLengthFt);
    const pW = Math.max(15, makan.plotWidthFt);
    const scale = (MAX_SPAN * 0.72) / Math.max(pL, pW);

    const sPlotW = pW * scale; // X frontage
    const sPlotD = pL * scale; // Z depth

    // 1. Plot compound lawn + driveway apron
    const plotBase = new THREE.Mesh(
      new THREE.BoxGeometry(sPlotW, 0.28, sPlotD),
      new THREE.MeshStandardMaterial({ color: 0x1e4d34, roughness: 0.88, metalness: 0.04 }),
    );
    plotBase.position.y = 0.14;
    plotBase.receiveShadow = true;
    root.add(plotBase);

    // Front approach street
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(sPlotW + 8, 0.18, 3.6),
      new THREE.MeshStandardMaterial({ map: textures.road, roughness: 0.8, metalness: 0.06 }),
    );
    road.position.set(0, 0.09, sPlotD / 2 + 2.1);
    road.receiveShadow = true;
    root.add(road);

    // Coverage ratio scales house footprint inside plot with front setback
    const covRatio = Math.sqrt(Math.min(1, Math.max(0.45, makan.coveragePct / 100)));
    const hW = sPlotW * Math.min(0.92, covRatio + 0.05);
    const setbackS = Math.min(sPlotD * 0.32, makan.frontSetbackFt * scale);
    const hD = Math.max(sPlotD * 0.45, sPlotD * covRatio - setbackS * 0.35);
    const houseZ = -(sPlotD - hD) / 2 + 0.6;

    // Concrete Driveway from gate to porch
    const drive = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(hW * 0.42, 4.2), 0.12, sPlotD / 2 - (houseZ + hD / 2) + 0.5),
      new THREE.MeshStandardMaterial({ map: textures.concrete, roughness: 0.76 }),
    );
    drive.position.set(-hW * 0.2, 0.3, (houseZ + hD / 2 + sPlotD / 2) / 2);
    drive.receiveShadow = true;
    root.add(drive);

    // 2. Raised RCC Plinth + Steps
    const plinthH = 0.65;
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(hW + 0.35, plinthH, hD + 0.35),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, metalness: 0.06 }),
    );
    plinth.position.set(0, 0.28 + plinthH / 2, houseZ);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);

    // Materials based on quality tier
    const wallPalette =
      makan.quality === 'luxury'
        ? 0xf5f0e6
        : makan.quality === 'medium'
          ? 0xe8e4dc
          : 0xd6d3cb;
    const trimColor =
      makan.quality === 'luxury'
        ? 0xd97706
        : makan.quality === 'medium'
          ? 0x0f766e
          : 0x475569;

    const wallMat = new THREE.MeshStandardMaterial({
      map: textures.plaster,
      color: wallPalette,
      roughness: 0.78,
      metalness: 0.04,
    });
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.68,
      metalness: 0.1,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.45,
      metalness: 0.22,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.12,
      metalness: 0.85,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.72,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      roughness: 0.65,
      metalness: 0.08,
    });

    const floorH = 2.65;
    const floors = Math.max(1, Math.min(4, makan.floors));
    let currentY = 0.28 + plinthH;

    for (let f = 0; f < floors; f++) {
      const floorGroup = new THREE.Group();

      // Main story volume
      const body = new THREE.Mesh(new THREE.BoxGeometry(hW, floorH, hD), wallMat);
      body.position.y = floorH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      floorGroup.add(body);

      // Horizontal architectural trim band
      const band = new THREE.Mesh(new THREE.BoxGeometry(hW + 0.14, 0.22, hD + 0.14), accentMat);
      band.position.y = floorH - 0.18;
      floorGroup.add(band);

      // Concrete roof/ceiling slab overhang
      const slab = new THREE.Mesh(new THREE.BoxGeometry(hW + 0.55, 0.24, hD + 0.55), slabMat);
      slab.position.y = floorH + 0.12;
      slab.castShadow = true;
      slab.receiveShadow = true;
      floorGroup.add(slab);

      // Front facade windows (with frame + reflective glass pane)
      const winCount = hW > 9 ? 3 : 2;
      const winW = Math.min(1.65, hW / (winCount * 1.8));
      const winH = 1.25;

      for (let wIdx = 0; wIdx < winCount; wIdx++) {
        // Leave center slot on ground floor for Main Wooden Entrance Door + Porch
        if (f === 0 && wIdx === 0) continue;
        const wx = -hW / 2 + (hW / (winCount + 1)) * (wIdx + 1);
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(winW + 0.16, winH + 0.16, 0.14),
          frameMat,
        );
        frame.position.set(wx, floorH * 0.54, hD / 2 + 0.03);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.18), glassMat);
        pane.position.set(wx, floorH * 0.54, hD / 2 + 0.04);
        floorGroup.add(frame, pane);
      }

      // Side windows on +X and -X walls
      const sideWinCount = Math.max(1, Math.min(3, Math.floor(hD / 4.2)));
      for (let sIdx = 0; sIdx < sideWinCount; sIdx++) {
        const wz = -hD / 2 + (hD / (sideWinCount + 1)) * (sIdx + 1);
        [-1, 1].forEach((sideSign) => {
          const sFrame = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, winH * 0.9, 1.3),
            frameMat,
          );
          sFrame.position.set((hW / 2 + 0.03) * sideSign, floorH * 0.55, wz);
          const sPane = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, winH * 0.8, 1.15),
            glassMat,
          );
          sPane.position.set((hW / 2 + 0.04) * sideSign, floorH * 0.55, wz);
          floorGroup.add(sFrame, sPane);
        });
      }

      // Ground floor entrance porch + wooden door + pillars
      if (f === 0) {
        const doorX = -hW / 2 + hW / (winCount + 1);
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.95, 0.14), woodMat);
        door.position.set(doorX, 0.98, hD / 2 + 0.04);
        floorGroup.add(door);

        const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 1.6), slabMat);
        canopy.position.set(doorX, 2.25, hD / 2 + 0.8);
        canopy.castShadow = true;
        floorGroup.add(canopy);

        [-1.15, 1.15].forEach((px) => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.25, 10), wallMat);
          col.position.set(doorX + px, 1.12, hD / 2 + 1.4);
          col.castShadow = true;
          floorGroup.add(col);
        });
      } else {
        // Upper floor cantilevered balcony + metallic railing
        const balcW = hW * 0.62;
        const balcSlab = new THREE.Mesh(new THREE.BoxGeometry(balcW, 0.18, 1.25), slabMat);
        balcSlab.position.set(0, 0.09, hD / 2 + 0.62);
        balcSlab.castShadow = true;
        floorGroup.add(balcSlab);

        const railTop = new THREE.Mesh(new THREE.BoxGeometry(balcW, 0.08, 0.08), frameMat);
        railTop.position.set(0, 0.92, hD / 2 + 1.2);
        floorGroup.add(railTop);

        const balcGlass = new THREE.Mesh(
          new THREE.BoxGeometry(balcW - 0.16, 0.72, 0.06),
          glassMat,
        );
        balcGlass.position.set(0, 0.52, hD / 2 + 1.2);
        floorGroup.add(balcGlass);
      }

      floorGroup.position.set(0, currentY, houseZ);
      root.add(floorGroup);
      currentY += floorH + 0.24;
    }

    // 3. Terrace Parapet Wall (4 edges)
    const paraH = 0.85;
    const paraT = 0.18;
    const pFront = new THREE.Mesh(new THREE.BoxGeometry(hW + 0.4, paraH, paraT), wallMat);
    pFront.position.set(0, currentY + paraH / 2, houseZ + hD / 2 + 0.12);
    const pBack = pFront.clone();
    pBack.position.z = houseZ - hD / 2 - 0.12;
    const pLeft = new THREE.Mesh(new THREE.BoxGeometry(paraT, paraH, hD + 0.4), wallMat);
    pLeft.position.set(-hW / 2 - 0.12, currentY + paraH / 2, houseZ);
    const pRight = pLeft.clone();
    pRight.position.x = hW / 2 + 0.12;
    root.add(pFront, pBack, pLeft, pRight);

    // 4. Rooftop Mumty (Staircase Room) + Overhead Water Tank (Tanki)
    if (makan.hasMumty) {
      const mW = Math.min(3.0, hW * 0.34);
      const mD = Math.min(3.4, hD * 0.34);
      const mH = 2.2;
      const mumty = new THREE.Mesh(new THREE.BoxGeometry(mW, mH, mD), wallMat);
      mumty.position.set(-hW * 0.24, currentY + mH / 2, houseZ - hD * 0.2);
      mumty.castShadow = true;
      root.add(mumty);

      const mSlab = new THREE.Mesh(new THREE.BoxGeometry(mW + 0.35, 0.2, mD + 0.35), slabMat);
      mSlab.position.set(-hW * 0.24, currentY + mH + 0.1, houseZ - hD * 0.2);
      root.add(mSlab);

      // Overhead black/sky water tank (Tanki) on mumty roof
      const tankStand = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.35, 1.0), frameMat);
      tankStand.position.set(-hW * 0.24, currentY + mH + 0.36, houseZ - hD * 0.2);
      const tankBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 1.1, 16),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.2 }),
      );
      tankBody.position.set(-hW * 0.24, currentY + mH + 1.08, houseZ - hD * 0.2);
      tankBody.castShadow = true;
      const tankLid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.3, 0.14, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 }),
      );
      tankLid.position.set(-hW * 0.24, currentY + mH + 1.68, houseZ - hD * 0.2);
      root.add(tankStand, tankBody, tankLid);
    }

    // Perimeter low compound border pillars
    addSurveyPillars(
      root,
      [
        [-sPlotW / 2, -sPlotD / 2],
        [sPlotW / 2, -sPlotD / 2],
        [sPlotW / 2, sPlotD / 2],
        [-sPlotW / 2, sPlotD / 2],
      ],
      0.7,
    );
  }
}

export function Stage3D({ config }: Stage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [activeCam, setActiveCam] = useState<CameraPreset>('3d');

  // Mutable scene handles preserved across React re-renders
  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    contentRoot: THREE.Group;
    textures: TextureSet;
    requestRender: () => void;
    transitionCamera: (preset: CameraPreset) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    const isSoftwareGl = detectSoftwareGl();

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09131d);
    scene.fog = new THREE.FogExp2(0x09131d, 0.0085);

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 260);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 420);
    camera.position.set(22, 19, 25);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Mandatory studio environment map for metallic & glass PBR surfaces
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    // Balanced warm/cool outdoor studio 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0xbbe0ff, 0x16241b, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.85);
    keyLight.position.set(24, 34, 20);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -28;
    keyLight.shadow.camera.right = 28;
    keyLight.shadow.camera.top = 28;
    keyLight.shadow.camera.bottom = -28;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 110;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.55);
    rimLight.position.set(-22, 16, -24);
    scene.add(rimLight);

    // Extended natural horizon ground plane + subtle survey reference grid
    const groundGeo = new THREE.PlaneGeometry(360, 360);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0c1721,
      roughness: 0.96,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(110, 44, 0x1e3a5f, 0x132234);
    grid.position.y = 0.0;
    scene.add(grid);

    const contentRoot = new THREE.Group();
    scene.add(contentRoot);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createTextures(maxAniso);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 8;
    controls.maxDistance = 85;
    controls.target.set(0, 1.2, 0);

    // Smooth camera preset animation state
    let animatingCamera = false;
    let lastTime = performance.now();
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (animatingCamera) {
          const lambda = isSoftwareGl ? 20 : 7;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetLook.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetLook.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetLook.z, lambda, dt);

          const dist =
            camera.position.distanceTo(_camTargetPos) + controls.target.distanceTo(_camTargetLook);
          if (dist < 0.08) {
            camera.position.copy(_camTargetPos);
            controls.target.copy(_camTargetLook);
            animatingCamera = false;
          } else {
            renderDirty = true;
          }
        }

        const didDamp = controls.update();
        if (didDamp && !isSoftwareGl) {
          // Stop damping churn once negligible
          if (camera.position.length() > 0 && animatingCamera) {
            renderDirty = true;
          }
        }

        try {
          renderer.render(scene, camera);
        } catch {
          setContextLost(true);
        }

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function transitionCamera(preset: CameraPreset) {
      if (preset === 'top') {
        _camTargetPos.set(0, 36, 0.05);
        _camTargetLook.set(0, 0, 0);
      } else if (preset === 'front') {
        _camTargetPos.set(0, 9.5, 31);
        _camTargetLook.set(0, 2.2, 0);
      } else {
        _camTargetPos.set(22, 19, 25);
        _camTargetLook.set(0, 1.2, 0);
      }
      animatingCamera = true;
      lastTime = performance.now();
      requestRender();
    }

    const onControlStart = () => {
      animatingCamera = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 220);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    engineRef.current = {
      scene,
      camera,
      renderer,
      controls,
      contentRoot,
      textures,
      requestRender,
      transitionCamera,
    };

    // Initial scene population (wrapped in Auto-Guard)
    try {
      buildSceneContent(contentRoot, config, textures);
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      requestRender();
    } catch {
      disposeGroup(contentRoot);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposeGroup(contentRoot);
      Object.values(textures).forEach((t) => t.dispose());
      groundGeo.dispose();
      groundMat.dispose();
      envRT.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild 3D geometry cleanly whenever state changes (with Auto-Guard)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    try {
      buildSceneContent(eng.contentRoot, config, eng.textures);
      eng.requestRender();
    } catch {
      disposeGroup(eng.contentRoot);
      eng.requestRender();
    }
  }, [config]);

  const handleCamPreset = (preset: CameraPreset) => {
    setActiveCam(preset);
    engineRef.current?.transitionCamera(preset);
  };

  return (
    <div className="relative w-full h-[320px] sm:h-[380px] lg:h-[490px] rounded-xl overflow-hidden border border-slate-800 bg-[#09131d]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {(contextLost || webglFallback) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#09131d] text-slate-300 p-6 text-center z-20">
          <Box className="w-8 h-8 text-emerald-400 mb-2" />
          <p className="text-sm font-semibold">
            {webglFallback
              ? '3D ग्राफिक्स इस डिवाइस पर सीमित है — सभी गणनाएं 100% सटीक चल रही हैं।'
              : '3D व्यूपोर्ट सुरक्षित रूप से रीस्टोर हो रहा है…'}
          </p>
        </div>
      )}

      {/* Clean static top-left telemetry readout (no pills, no pulsing dots, no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 bg-[#070c14]/90 border border-slate-700/80 rounded-lg px-3 py-1.5">
        <div className="text-xs font-bold text-emerald-400 leading-tight">{config.hudTitle}</div>
        <div className="text-[11px] font-mono tabular-nums text-slate-300 mt-0.5">
          {config.hudDims}
        </div>
      </div>

      {/* Bottom-left drag hint */}
      <div className="pointer-events-none hidden sm:block absolute bottom-3 left-3 z-10 bg-[#070c14]/85 border border-slate-800 rounded-md px-2.5 py-1 text-[11px] text-slate-400">
        घुमाने के लिए ड्रैग करें · ज़ूम के लिए स्क्रॉल करें
      </div>

      {/* Bottom-right camera preset controls (solid dark surface, zero backdrop-blur) */}
      <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1 bg-[#070c14]/92 border border-slate-700/80 rounded-lg p-1">
        <button
          type="button"
          onClick={() => handleCamPreset('3d')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeCam === '3d'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Box className="w-3.5 h-3.5" />
          <span>3D एंगल</span>
        </button>
        <button
          type="button"
          onClick={() => handleCamPreset('top')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeCam === 'top'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>ऊपर से (2D)</span>
        </button>
        <button
          type="button"
          onClick={() => handleCamPreset('front')}
          className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeCam === 'front'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>सामने</span>
        </button>
        <button
          type="button"
          onClick={() => handleCamPreset('reset')}
          title="कैमरा रीसेट करें"
          className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
