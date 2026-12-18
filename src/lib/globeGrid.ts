// Subdivide a regular icosahedron on the unit sphere once. The same vertices
// serve both hemispheres, so only a rotation and a scale are needed per frame.
type Point = [number, number, number];

export function geodesicGrid(level: number) {
  const phi = (1 + Math.sqrt(5)) / 2;
  const vertices: Point[] = [];
  function add(x: number, y: number, z: number) {
    const length = Math.hypot(x, y, z);
    return vertices.push([x / length, y / length, z / length]) - 1;
  }
  for (const a of [-1, 1]) for (const b of [-phi, phi]) {
    add(0, a, b);
    add(a, b, 0);
    add(b, 0, a);
  }

  const adjacent = (i: number, j: number) => {
    const [x, y, z] = vertices[i];
    const [u, v, w] = vertices[j];
    return x * u + y * v + z * w > 0;
  };
  const edges = new Map<number, [number, number]>();
  const midpoints = new Map<number, number>();
  const key = (i: number, j: number) => Math.min(i, j) * 65536 + Math.max(i, j);
  function midpoint(i: number, j: number) {
    const id = key(i, j);
    const cached = midpoints.get(id);
    if (cached !== undefined) return cached;
    const [x, y, z] = vertices[i];
    const [u, v, w] = vertices[j];
    const index = add(x + u, y + v, z + w);
    midpoints.set(id, index);
    return index;
  }
  function triangle(i: number, j: number, k: number, depth: number) {
    if (depth === 0) {
      edges.set(key(i, j), [i, j]);
      edges.set(key(j, k), [j, k]);
      edges.set(key(k, i), [k, i]);
      return;
    }
    const a = midpoint(i, j), b = midpoint(j, k), c = midpoint(k, i);
    triangle(i, a, c, depth - 1);
    triangle(j, b, a, depth - 1);
    triangle(k, c, b, depth - 1);
    triangle(a, b, c, depth - 1);
  }
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
    if (!adjacent(i, j)) continue;
    for (let k = j + 1; k < 12; k++) {
      if (adjacent(i, k) && adjacent(j, k)) triangle(i, j, k, level);
    }
  }
  return { vertices, edges: [...edges.values()] };
}

const grid = geodesicGrid(3);
const radians = Math.PI / 180;

export function drawGrid(ctx: CanvasRenderingContext2D, projection: import('d3').GeoProjection) {
  const [lon, lat, roll] = projection.rotate();
  const [cx, cy] = projection.translate();
  const radius = projection.scale();
  const cl = Math.cos(lon * radians), sl = Math.sin(lon * radians);
  const cp = Math.cos(lat * radians), sp = Math.sin(lat * radians);
  const cr = Math.cos(roll * radians), sr = Math.sin(roll * radians);
  const points = grid.vertices.map(([x, y, z]) => {
    const east = x * sl + y * cl;
    const depth = x * cl - y * sl;
    const north = z * cp + depth * sp;
    return [cx + radius * (east * cr - north * sr), cy - radius * (north * cr + east * sr), depth * cp - z * sp];
  });
  const layers = [new Path2D(), new Path2D()];
  for (const [i, j] of grid.edges) {
    const [x, y, z] = points[i];
    const [u, v, w] = points[j];
    const layer = layers[z + w < 0 ? 0 : 1];
    layer.moveTo(x, y);
    layer.lineTo(u, v);
  }
  ctx.lineWidth = 0.65;
  const light = ctx.createLinearGradient(0, cy - radius, 0, cy + radius);
  light.addColorStop(0, 'rgba(207,222,247,.66)');
  light.addColorStop(.55, 'rgba(168,190,224,.38)');
  light.addColorStop(1, 'rgba(149,173,210,.17)');
  ctx.strokeStyle = 'rgba(135,164,207,.105)';
  ctx.stroke(layers[0]);
  ctx.strokeStyle = light;
  ctx.stroke(layers[1]);
}

// A nearly edge-on orbit. Draw the far arc only beyond the globe's limb.
// The satellite and tail use the existing render loop, including its pause state.
export function drawOrbit(ctx: CanvasRenderingContext2D, projection: import('d3').GeoProjection, phase: number) {
  const [x, y] = projection.translate();
  const r = projection.scale();
  const a = r * 1.16, b = r * .26;
  const horizon = Math.acos(Math.sqrt((r * r - b * b) / (a * a - b * b)));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 5.4);
  ctx.beginPath();
  ctx.ellipse(0, 0, a, b, 0, -horizon, Math.PI + horizon);
  ctx.lineWidth = .75;
  ctx.strokeStyle = 'rgba(170,212,255,.35)';
  ctx.stroke();

  // Fade a cool white trail over a short arc, clipped at the same horizon.
  for (let i = 32; i >= 0; i--) {
    const angle = phase - i * .019;
    const px = a * Math.cos(angle), py = b * Math.sin(angle);
    if (py < 0 && px * px + py * py < r * r) continue;
    const strength = 1 - i / 33;
    ctx.beginPath();
    ctx.ellipse(0, 0, a, b, 0, angle - .02, angle);
    ctx.lineWidth = 2.2 * strength;
    ctx.strokeStyle = 'rgba(140,207,255,' + strength + ')';
    ctx.stroke();
    if (i !== 0) continue;
    const halo = ctx.createRadialGradient(px, py, 1, px, py, 17);
    halo.addColorStop(0, '#eafcff');
    halo.addColorStop(.24, '#8cd7ff99');
    halo.addColorStop(1, '#298cff00');
    ctx.fillStyle = halo;
    ctx.fillRect(px - 17, py - 17, 34, 34);
    ctx.beginPath();
    ctx.arc(px, py, 2.7, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  ctx.restore();
}
