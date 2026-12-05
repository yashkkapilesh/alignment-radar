// Average-linkage agglomerative clustering on a similarity matrix. Deterministic:
// ties are broken by the lowest indices, output is sorted by size then first member.

/**
 * @param {number[][]} sim symmetric similarity matrix, values 0..1
 * @param {number} threshold merge while the best average similarity is at least this
 * @returns {number[][]} clusters of indices, largest first
 */
export function cluster(sim, threshold) {
  /** @type {number[][]} */
  let groups = sim.map((_, i) => [i]);
  const avg = (/** @type {number[]} */ a, /** @type {number[]} */ b) => {
    let s = 0;
    for (const i of a) for (const j of b) s += sim[i][j];
    return s / (a.length * b.length);
  };
  for (;;) {
    let best = -1;
    let bi = -1;
    let bj = -1;
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const s = avg(groups[i], groups[j]);
        if (s > best + 1e-12) {
          best = s;
          bi = i;
          bj = j;
        }
      }
    }
    if (bi < 0 || best < threshold) break;
    const merged = [...groups[bi], ...groups[bj]].sort((a, b) => a - b);
    groups = groups.filter((_, k) => k !== bi && k !== bj);
    groups.push(merged);
  }
  return groups.map((g) => [...g].sort((a, b) => a - b)).sort((a, b) => b.length - a.length || a[0] - b[0]);
}

/**
 * Mean pairwise similarity within a set of indices (1 for a single member).
 * @param {number[][]} sim
 * @param {number[]} idx
 */
export function cohesion(sim, idx) {
  if (idx.length < 2) return 1;
  let s = 0;
  let n = 0;
  for (let a = 0; a < idx.length; a++) {
    for (let b = a + 1; b < idx.length; b++) {
      s += sim[idx[a]][idx[b]];
      n++;
    }
  }
  return s / n;
}
