import * as THREE from "three";
import { finish } from "./finish.js";

// Builds a whole structure (tower, track, row of shops) as one mesh. Every part carries
// its own color, roughness, metalness and glow, and all structures share one material, so
// adding beams and mullions costs triangles but no extra draw calls or shaders.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const SIDES = [V(0, 0, 1), V(1, 0, 0), V(0, 0, -1), V(-1, 0, 0)];
export const right = (n) => V(n.z, 0, -n.x);   // rightward along a wall, seen from outside

// Solid parts store (0, roughness, metalness, glow). Window walls store (seed, glass
// half-width, glass half-height, 0), and the shader draws one window per cell. Tiled parts
// (stone courses, glass blocks) store (−1, roughness, row offset, glow), one tile per cell.
const surface = finish(new THREE.MeshStandardMaterial({ vertexColors: true }), "structure", {
  vertexHead: "attribute vec4 part; attribute vec2 cell; varying vec4 vPart; varying vec2 vCell;",
  vertex: "vPart = part; vCell = cell;",
  head: "varying vec4 vPart; varying vec2 vCell;",
  map_fragment: `
    float kWindow = step(.5, vPart.x);
    vec2 kAa = min(fwidth(vCell), vec2(.45)), kIn = 1. - smoothstep(vPart.yz - kAa * .6, vPart.yz + kAa * .6, abs(fract(vCell) - .5));
    float kGlass = kIn.x * kIn.y * kWindow;
    float kTile = step(vPart.x, -.5);
    vec2 kT = vec2(vCell.x + floor(vCell.y) * vPart.z * kTile, vCell.y), kGap = smoothstep(vec2(.47) - kAa, vec2(.49), abs(fract(kT) - .5));
    float kJoint = max(kGap.x, kGap.y) * smoothstep(.45, .15, max(kAa.x, kAa.y)) * kTile;
    diffuseColor.rgb *= mix(1., (.88 + .2 * kHash(floor(kT) + 3.)) * (1. - .42 * kJoint), kTile);
    float kRoom = kHash(floor(vCell) + floor(vPart.x + .5) * 17.), kTint = fract(kRoom * 91.7);`,
  color_fragment: `
    vec3 kPane = kTint > .88 ? vec3(.12, .125, .12) : mix(vec3(.012, .014, .018), vec3(.04, .032, .026), kTint);
    diffuseColor.rgb = mix(diffuseColor.rgb, kPane, kGlass);`,
  roughnessmap_fragment: "roughnessFactor = mix(mix(vPart.y, .42, kWindow), .1, kGlass);",
  metalnessmap_fragment: "metalnessFactor = mix(mix(vPart.z * (1. - kTile), .6, kWindow), .35, kGlass);",
  emissivemap_fragment: `
    float kLit = step(mix(.84, .64, uNight), kRoom) * kGlass;
    vec3 kLamp = mix(vec3(1., .44, .13), vec3(1., .66, .33), fract(kRoom * 37.3));
    totalEmissiveRadiance += kLamp * kLit * (.55 + .6 * fract(kRoom * 53.7)) * mix(.34, .72, uNight);
    totalEmissiveRadiance += vColor.rgb * vPart.w * (1. - kWindow) * (1. - .6 * kJoint) * mix(.4, 1., uNight);`,
});

// Lays tiles over a face, measured from its first corner so they end cleanly at the edges.
function tileCells(corners, n, [w, h]) {
  const flat = Math.abs(n.y) > 0.9, across = flat ? V(1, 0, 0) : UP.clone().cross(n).normalize();
  return corners.map((p) => {
    const d = p.clone().sub(corners[0]);
    return [d.dot(across) / w, (flat ? d.z : d.y) / h];
  });
}

export function structure() {
  const position = [], normal = [], color = [], part = [], cell = [], index = [];
  const c = new THREE.Color(), e1 = V(0, 0, 0), e2 = V(0, 0, 0), n = V(0, 0, 0);

  // Four corners in order around the face; `out` says which side faces the viewer.
  function face(corners, out, info, cells) {
    const start = position.length / 3;
    n.crossVectors(e1.subVectors(corners[1], corners[0]), e2.subVectors(corners[3], corners[0])).normalize();
    const flip = n.dot(out) < 0;
    if (flip) n.negate();
    c.set(info.color);
    if (info.tile) cells = tileCells(corners, n, info.tile);
    corners.forEach((p, i) => {
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      color.push(c.r, c.g, c.b);
      part.push(...info.part);
      cell.push(...(cells?.[i] ?? [0, 0]));
    });
    index.push(...(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((i) => start + i));
  }
  // A box from its center and three half-length axes, at any angle.
  function block(center, axes, info) {
    axes.forEach((axis, i) => {
      const a = axes[(i + 1) % 3], b = axes[(i + 2) % 3];
      for (const s of [1, -1]) {
        const o = axis.clone().multiplyScalar(s), m = center.clone().add(o);
        face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([j, k]) => m.clone().addScaledVector(a, j).addScaledVector(b, k)), o, info);
      }
    });
  }
  return {
    face,
    block,
    box: (x, y, z, w, h, d, info) => block(V(x, y, z), [V(w / 2, 0, 0), V(0, h / 2, 0), V(0, 0, d / 2)], info),
    // A box lying on a wall: u along it, y up, `out` how far its middle stands off.
    onWall: (origin, wall, u, y, out, w, h, d, info) =>
      block(origin.clone().addScaledVector(right(wall), u).addScaledVector(wall, out).setY(origin.y + y),
        [right(wall).multiplyScalar(w / 2), V(0, h / 2, 0), wall.clone().multiplyScalar(d / 2)], info),
    // An eight-sided post, turned so that flat sides face the four walls.
    prism(x, y, z, bottom, top, h, info) {
      const ring = (r, up) => Array.from({ length: 8 }, (_, k) => V(x + r * Math.sin((k - 0.5) * Math.PI / 4), up, z + r * Math.cos((k - 0.5) * Math.PI / 4)));
      const a = ring(bottom, y), b = ring(top, y + h);
      for (let k = 0; k < 8; k++) {
        const m = (k + 1) % 8;
        face([a[k], a[m], b[m], b[k]], V(a[k].x + a[m].x - 2 * x, 0, a[k].z + a[m].z - 2 * z), info);
      }
      for (const cap of [[0, 1, 2, 3], [0, 3, 4, 7], [4, 5, 6, 7]]) face(cap.map((k) => b[k]), UP, info);
    },
    // A straight member between two points, lying against a surface that faces `out`.
    beam(p, q, out, width, depth, info) {
      const along = q.clone().sub(p), side = along.clone().cross(out).normalize();
      block(p.clone().add(q).multiplyScalar(0.5), [side.multiplyScalar(width / 2), out.clone().multiplyScalar(depth / 2), along.multiplyScalar(0.5)], info);
    },
    mesh() {
      const g = new THREE.BufferGeometry();
      for (const [name, data, size] of [["position", position, 3], ["normal", normal, 3], ["color", color, 3], ["part", part, 4], ["cell", cell, 2]]) {
        g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
      }
      g.setIndex(index);
      const mesh = new THREE.Mesh(g, surface);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    },
  };
}

export const solid = (color, roughness = 0.6, metalness = 0, glow = 0) => ({ color, part: [0, roughness, metalness, glow] });
export const tiles = (color, roughness, glow, tile, offset = 0) => ({ color, tile, part: [-1, roughness, offset, glow] });
export const windows = (color, seed, halfWidth, halfHeight) => ({ color, part: [seed, halfWidth, halfHeight, 0] });
