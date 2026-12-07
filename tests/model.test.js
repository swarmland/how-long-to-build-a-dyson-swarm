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
