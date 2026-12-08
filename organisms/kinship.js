// Pedigree-aware kinship coefficients (Wright's numerator relationship convention).
// The index is immutable with respect to source records and memoises pair queries.
const idOf = value => value && typeof value === "object" ? value.id : value;
const pairKey = (a, b) => {
  const x = JSON.stringify([typeof a, a]), y = JSON.stringify([typeof b, b]);
  return x < y ? x + "|" + y : y + "|" + x;
};

export function createKinshipIndex(records = [], { maxDepth = 64 } = {}) {
  const pedigree = new Map();
  for (const record of records) {
    if (!record || record.id == null) continue;
    const parents = [...new Set((record.parents || []).filter(id => id != null && id !== record.id))];
    pedigree.set(record.id, parents);
  }

  const memo = new Map();
  function coefficient(first, second, depth = 0, active = new Set()) {
    const a = idOf(first), b = idOf(second);
    if (a == null || b == null || depth > maxDepth) return 0;
    const key = pairKey(a, b);
    if (memo.has(key)) return memo.get(key);
    if (active.has(key)) return 0;
    const path = new Set(active);
    path.add(key);

    let value = 0;
    if (a === b) {
      const parents = pedigree.get(a) || [];
      const inbreeding = parents.length >= 2
        ? coefficient(parents[0], parents[1], depth + 1, path)
        : 0;
      value = (1 + inbreeding) * 0.5;
    } else {
      const parentsA = pedigree.get(a) || [];
      const parentsB = pedigree.get(b) || [];
      if (parentsA.length) {
        value = (coefficient(parentsA[0], b, depth + 1, path)
          + (parentsA[1] == null ? 0 : coefficient(parentsA[1], b, depth + 1, path))) * 0.5;
      } else if (parentsB.length) {
        value = (coefficient(a, parentsB[0], depth + 1, path)
          + (parentsB[1] == null ? 0 : coefficient(a, parentsB[1], depth + 1, path))) * 0.5;
      }
    }
    value = Math.max(0, Math.min(1, value));
    memo.set(key, value);
    return value;
  }

  return Object.freeze({
    coefficient: (a, b) => coefficient(a, b),
    inbreeding: (a, b) => coefficient(a, b),
    relatedness: (a, b) => Math.min(1, 2 * coefficient(a, b)),
    size: pedigree.size
  });
}

export function kinshipCoefficient(first, second, index) {
  if (!index || typeof index.coefficient !== "function") {
    throw new TypeError("A kinship index created from pedigree records is required");
  }
  return index.coefficient(first, second);
}

export function inbreedingCoefficient(firstParent, secondParent, index) {
  return kinshipCoefficient(firstParent, secondParent, index);
}

export function summarizeKinship(population, index) {
  const living = (population || []).filter(record => record && !record.dead);
  let pairs = 0, relatedPairs = 0, coefficientTotal = 0, maxCoefficient = 0;
  for (let i = 0; i < living.length; i++) {
    for (let j = i + 1; j < living.length; j++) {
      const value = kinshipCoefficient(living[i], living[j], index);
      pairs++;
      coefficientTotal += value;
      if (value > 0) relatedPairs++;
      maxCoefficient = Math.max(maxCoefficient, value);
    }
  }
  return {
    individuals: living.length,
    pairs,
    relatedPairs,
    meanKinship: pairs ? coefficientTotal / pairs : 0,
    maxKinship: maxCoefficient
  };
}
