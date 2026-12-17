// Significance tests used on the Quantum RNG page. The cutoff follows NIST
// SP 800-22 (randomness tests for random number generators), which uses a
// significance level of 1% for each test.

export const significanceLevel = 0.01;

// Two-sided z beyond which a fair coin lands less than 1% of the time.
export const criticalZ = 2.5758;

// One-sided z for the upper 1% tail, used for the chi-squared test.
const upperTailCriticalZ = 2.3263;

// Complementary error function, Abramowitz–Stegun 7.1.26. Absolute error is
// below 1.5e-7, which is plenty for the p-values shown on the page.
function erfc(x: number) {
  const t = 1 / (1 + 0.3275911 * x);
  const polynomial =
    t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return polynomial * Math.exp(-x * x);
}

/** Chance that a fair coin lands at least |z| standard deviations from 50%, either way. */
export function twoSidedPValue(z: number) {
  return erfc(Math.abs(z) / Math.SQRT2);
}

/**
 * NIST SP 800-22 frequency (monobit) test on one bit stream, given the share
 * of 1s and the number of bits. Returns the z-score and the p-value.
 */
export function monobitTest(onesFraction: number, bitCount: number) {
  const z = (2 * onesFraction - 1) * Math.sqrt(bitCount);
  const p = twoSidedPValue(z);
  return { z, p, biased: p < significanceLevel };
}

/**
 * Stouffer's method: combines independent z-scores (one per machine) into
 * one, so a bias that points the same way on every machine can be tested as a whole.
 */
export function stoufferZ(zScores: number[]) {
  return zScores.reduce((sum, z) => sum + z, 0) / Math.sqrt(zScores.length);
}

// Wilson–Hilferty approximation: turns a chi-squared score into a z-score,
// accurate to well under 1% at 255 degrees of freedom.
function chiSquaredToZ(chiSquared: number, degreesOfFreedom: number) {
  const k = degreesOfFreedom;
  return (Math.cbrt(chiSquared / k) - (1 - 2 / (9 * k))) / Math.sqrt(2 / (9 * k));
}

/** Upper-tail p-value of a chi-squared goodness-of-fit score. */
export function chiSquaredPValue(chiSquared: number, degreesOfFreedom: number) {
  return erfc(chiSquaredToZ(chiSquared, degreesOfFreedom) / Math.SQRT2) / 2;
}

/** The chi-squared score a uniform generator stays under 99% of the time. */
export function chiSquaredLimit(degreesOfFreedom: number) {
  const k = degreesOfFreedom;
  return k * (1 - 2 / (9 * k) + upperTailCriticalZ * Math.sqrt(2 / (9 * k))) ** 3;
}

/** "p = 0.03", "p = 0.002", or "p < 0.001" for anything smaller. */
export function formatPValue(p: number) {
  if (p < 0.001) return "p < 0.001";
  if (p < 0.01) return `p = ${p.toFixed(3)}`;
  return `p = ${p.toFixed(2)}`;
}
