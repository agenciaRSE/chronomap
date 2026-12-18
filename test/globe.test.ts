import test from 'node:test';
import assert from 'node:assert/strict';
import { geodesicGrid } from '../src/lib/globeGrid';

test('globe grid is a closed triangulation with shared edges on the unit sphere', () => {
  for (const n of [0, 1, 2, 3]) {
    const { vertices, edges } = geodesicGrid(n);
    assert.equal(vertices.length, 10 * 4 ** n + 2);
    assert.equal(edges.length, 30 * 4 ** n);
    for (const p of vertices) assert.ok(Math.abs(Math.hypot(...p) - 1) < 1e-10);
    const degrees = vertices.map(() => 0);
    for (const [i, j] of edges) {
      assert.notEqual(i, j);
      degrees[i]++;
      degrees[j]++;
    }
    assert.equal(degrees.filter(d => d === 5).length, 12);
    assert.ok(degrees.every(d => d === 5 || d === 6));
  }
});
