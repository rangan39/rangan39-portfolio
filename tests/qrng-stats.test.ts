import assert from "node:assert/strict";
import test from "node:test";
import {
  chiSquaredLimit,
  chiSquaredPValue,
  criticalZ,
  formatPValue,
  monobitTest,
  significanceLevel,
  stoufferZ,
  twoSidedPValue,
} from "../lib/qrng-stats.ts";

const close = (actual: number, expected: number, tolerance: number, label: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: got ${actual}, expected ${expected}`);

test("two-sided p-values match the normal distribution", () => {
  close(twoSidedPValue(0), 1, 1e-6, "z = 0");
  close(twoSidedPValue(1.96), 0.05, 1e-4, "z = 1.96");
  close(twoSidedPValue(-1.96), 0.05, 1e-4, "sign does not matter");
  close(twoSidedPValue(criticalZ), significanceLevel, 1e-5, "critical z is the 1% cutoff");
  close(twoSidedPValue(3), 0.0027, 1e-4, "z = 3");
});

test("monobit test flags only results past the 1% cutoff", () => {
  const exactlyHalf = monobitTest(0.5, 4096);
  assert.equal(exactlyHalf.z, 0);
  assert.equal(exactlyHalf.biased, false);

  // 46.66% ones in 4,096 bits: the strongest result in the recorded runs.
  const strong = monobitTest(0.4666, 4096);
  close(strong.z, -4.27, 0.01, "z");
  assert.ok(strong.p < 1e-4);
  assert.equal(strong.biased, true);

  // 51.71% ones: past 2 standard deviations, but not past the 1% cutoff.
  const nearMiss = monobitTest(0.5171, 4096);
  assert.ok(nearMiss.p > significanceLevel && nearMiss.p < 0.05);
  assert.equal(nearMiss.biased, false);
});

test("Stouffer's method pools z-scores from independent machines", () => {
  close(stoufferZ([2, 2, 2]), 6 / Math.sqrt(3), 1e-9, "equal scores");
  assert.equal(stoufferZ([2, -2]), 0, "opposite directions cancel");
});

test("chi-squared limit and p-values use the 1% cutoff", () => {
  close(chiSquaredLimit(255), 310.5, 0.5, "limit at 255 degrees of freedom");
  close(chiSquaredPValue(chiSquaredLimit(255), 255), significanceLevel, 1e-4, "p at the limit");
  close(chiSquaredPValue(255, 255), 0.48, 0.02, "a typical score");
  assert.ok(chiSquaredPValue(314.3, 255) < significanceLevel);
  assert.ok(chiSquaredPValue(290.6, 255) > significanceLevel);
});

test("p-values are formatted without false precision", () => {
  assert.equal(formatPValue(0.31), "p = 0.31");
  assert.equal(formatPValue(0.0029), "p = 0.003");
  assert.equal(formatPValue(0.00002), "p < 0.001");
});
