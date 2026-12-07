import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, defaults, mercuryMass, targetArea } from '../site/model.js';

for (const [changes, expected] of [[{},403],[{doubling:20},786],[{efficiency:30},413],[{thickness:200},413],[{efficiency:0},null],[{thickness:1},337],[{thickness:5000},null]]) {
  test(JSON.stringify(changes), () => {
    const { years, completionYear } = simulate({...defaults,...changes});
    assert.equal(completionYear, expected);
    let previous = 0;
    for (const {area, launched, harvested} of years) {
      assert.ok(previous <= harvested && harvested <= mercuryMass);
      assert.ok(0 <= launched && launched <= harvested);
      assert.ok(Number.isFinite(area) && area >= 0);
      previous = harvested;
    }
    assert.equal(previous, mercuryMass);
    assert.equal(years.find(row => row.area >= targetArea)?.year ?? null, expected);
    console.log({ changes, completionYear, depletion: years.at(-1) });
  });
}
test('first doubling interval integrates to qD/ln(2)', () => {
  const row = simulate().years[10];
  assert.ok(Math.abs(row.harvested / (1e10 / Math.LN2) - 1) < 1e-14);
  assert.ok(Math.abs(row.area / (row.harvested * 0.6 / 0.27) - 1) < 1e-14);
});

test('target crossing on adjacent sides of the Mercury mass limit', () => {
  const densityKgPerM3 = 2700;
  const initialRateKgPerYear = 1e9;
  let cases = 0;
  for (let doubling = 1; doubling <= 50; doubling++) {
    const growth = Math.LN2 / doubling;
    for (let efficiency = 1; efficiency <= 100; efficiency++) {
      const delivery = efficiency / 100;
      const lastFeasibleMicrons = Math.floor(mercuryMass * delivery / (densityKgPerM3 * targetArea) * 1e6);
      for (const thickness of [lastFeasibleMicrons, lastFeasibleMicrons + 1]) {
        assert.ok(thickness >= 1 && thickness <= 5000);
        const settings = { doubling, efficiency, thickness };
        const requiredMass = targetArea * densityKgPerM3 * thickness * 1e-6 / delivery;
        const expected = requiredMass > mercuryMass ? null :
          Math.ceil(Math.log1p(requiredMass * growth / initialRateKgPerYear) / growth);
        const result = simulate(settings);
        assert.equal(result.completionYear, expected, JSON.stringify(settings));
        assert.equal(result.maxThicknessMicrons, lastFeasibleMicrons);
        if (expected !== null) {
          assert.ok(result.years[expected - 1].area < targetArea);
          assert.ok(result.years[expected].area >= targetArea);
        } else {
          assert.ok(result.years.at(-1).area < targetArea);
        }
        cases++;
      }
    }
    const noDelivery = simulate({ ...defaults, doubling, efficiency: 0 });
    assert.equal(noDelivery.completionYear, null);
    assert.ok(noDelivery.years.every(row => row.area === 0 && row.launched === 0));
    cases++;
  }
  assert.equal(cases, 10050);
  console.log('Verified', cases, 'mass-limit and zero-delivery scenarios.');
});


test('physical assumptions change only their intended model quantities', () => {
  const baseline = simulate();
  const fasterStart = simulate({ ...defaults, seedRate: 2000 });
  assert.equal(fasterStart.years[1].harvested, 2 * baseline.years[1].harvested);
  assert.equal(fasterStart.years.at(-1).harvested, mercuryMass);

  const lessMaterial = simulate({ ...defaults, usableMass: 50 });
  assert.equal(lessMaterial.years[1].harvested, baseline.years[1].harvested);
  assert.equal(lessMaterial.years.at(-1).harvested, mercuryMass / 2);
  assert.ok(lessMaterial.years.length < baseline.years.length);

  const dense = simulate({ ...defaults, density: 5400 });
  assert.equal(dense.years[10].launched, baseline.years[10].launched);
  assert.equal(dense.years[10].area, baseline.years[10].area / 2);

  const farther = simulate({ ...defaults, radius: 115818 });
  assert.equal(farther.areaTarget, 4 * targetArea);
  assert.deepEqual(farther.years, baseline.years);
  assert.ok(farther.completionYear > baseline.completionYear);
  assert.throws(() => simulate({ ...defaults, usableMass: 101 }), RangeError);
  assert.throws(() => simulate({ ...defaults, seedRate: 0 }), RangeError);
  const slow = simulate({ ...defaults, doubling: 50, seedRate: 100 });
  assert.equal(slow.years.at(-1).harvested, mercuryMass);
  assert.ok(slow.years.length > 2104);
});
