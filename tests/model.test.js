import { electricStationkeepingIsp, stationkeepingEnergy, stationkeepingSystemEfficiency, thrusterEfficiencyRange, thrusterMassRange } from '../site/stationkeeping-energy.js';
import { radiatorCapitalRange, radiatorCapitalTimeline } from '../site/radiator-capital.js';
import { rectennaCapitalRange, rectennaCapitalTimeline } from '../site/rectenna-capital.js';
import { collectorEnergyRange, collectorRecyclingEnergy } from '../site/collector-recycling-energy.js';
import { capitalRecyclingDemand, capitalRecyclingEnergyRange } from '../site/capital-recycling-energy.js';
import { capitalRecoveryRange, capitalLifetimeRange, capitalLifetimeTimeline } from '../site/capital-lifetime.js';
import { launcherCapitalRange, launcherCapitalTimeline } from '../site/launcher-capital.js';
import { surfacePowerPlantTimeline } from '../site/surface-power-plant.js';
import { factoryCapitalTimeline } from '../site/factory-capital.js';
import { propellantProductionDemand } from '../site/propellant-production.js';
import { refiningEnergyDemand } from '../site/refining-energy.js';
import { mercuryLaunchAssistance } from '../site/mercury-launch-assistance.js';
import { swarmPowerTransfer } from '../site/swarm-power-transfer.js';
import { mercuryProcessPower } from '../site/mercury-power.js';
import { allocateSlagPropellant, slagPropellantTimeline } from '../site/slag-propellant.js';
import { heliocentricPropellant, idealPropellant, standardGravity } from '../site/ideal-propellant.js';
import { planeChange } from '../site/plane-change.js';
import { mercurySurfaceEscape } from '../site/mercury-escape.js';
import { shellShading } from '../site/shell-shading.js';
import { circularReleaseBeta, criticalArealMass, radiationPressure } from '../site/radiation-pressure.js';
import { collectorFilmMassPerArea } from '../site/model.js';
import { photovoltaicThermal, photovoltaicThermalDefaults } from '../site/photovoltaic-thermal.js';

import { hohmannTransfer, nominalSolarMassParameter, hohmannEquationSource } from '../site/hohmann-transfer.js';
import { nominalSolarLuminosity, orbitalEnvironment, solarLuminositySource } from '../site/model.js';
import { defaultUsableOrePercent, oreRefiningTimeline, usableOreSource } from '../site/ore-refining.js';
import { collectorBusRange, collectorRecoveryRange, orbitalPlantCapitalRange, stationkeepingRange, transmitterMassRange, replacementTimeline, defaultCollectorLossPercent, collectorLossSource } from '../site/collector-replacement.js';
import { energyReturn, modeledYearSeconds } from '../site/energy-return.js';
import { seekCompletion } from '../site/goal-seek.js';
import { shellGeometry } from '../site/shell-geometry.js';
import { flowAtYear } from '../site/process-flows.js';
import { materialBottlenecks } from '../site/material-bottlenecks.js';
import { completionGrid, gridPointRange } from '../site/parameter-grid.js';
import { completionHistogram, spearmanCorrelation } from '../site/completion-diagnostics.js';
import test from 'node:test';
import { sweepCompletion } from '../site/sensitivity.js';
import { runMonteCarlo, sampleScenarios } from '../site/monte-carlo.js';
import assert from 'node:assert/strict';
import { auditAtYear, simulate, defaults, mercuryMass, targetArea, scenarioRanges } from '../site/model.js';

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


test('completion sensitivity varies all seven inputs independently and ranks the default', () => {
  const { baselineYear, rows } = sweepCompletion();
  assert.equal(baselineYear, 403);
  const expected = [
    ['doubling', 8, 325, 12, 480],
    ['radius', 46327, 397, 69491, 408],
    ['efficiency', 48, 406, 72, 400],
    ['thickness', 80, 400, 120, 406],
    ['seedRate', 800, 406, 1200, 400],
    ['density', 2160, 400, 3240, 406],
    ['usableMass', 80, 403, 100, 403]
  ];
  assert.deepEqual(rows.map(({ key, low, high }) =>
    [key, low.value, low.completionYear, high.value, high.completionYear]), expected);
  for (const { key, low, high } of rows) {
    for (const point of [low, high]) {
      const direct = simulate({ ...defaults, [key]: point.value });
      assert.equal(point.completionYear, direct.completionYear);
      assert.equal(point.delta, direct.completionYear - baselineYear);
    }
  }
});

test('completion sensitivity keeps unreachable outcomes and bound-clipped values explicit', () => {
  const nearLimit = sweepCompletion({ thickness: 1740 });
  assert.equal(nearLimit.baselineYear, 444);
  assert.deepEqual(nearLimit.rows.map(row => row.key),
    ['radius', 'thickness', 'density', 'efficiency', 'usableMass', 'doubling', 'seedRate']);
  assert.deepEqual(nearLimit.rows[0].high, { value: 69491, completionYear: null, delta: null });
  const recovery = sweepCompletion({ thickness: 1741 });
  assert.equal(recovery.baselineYear, null);
  assert.deepEqual(recovery.rows.slice(0, 4).map(row => row.key), ['radius', 'thickness', 'density', 'efficiency']);
  assert.deepEqual(recovery.rows[0].low, { value: 46327, completionYear: 438, delta: null });
  const zero = sweepCompletion({ efficiency: 0 });
  assert.equal(zero.baselineYear, null);
  const efficiency = zero.rows.find(row => row.key === 'efficiency');
  assert.deepEqual(efficiency.low, { value: 0, completionYear: null, delta: null });
  assert.deepEqual(efficiency.high, { value: 1, completionYear: null, delta: null });
  assert.deepEqual(sweepCompletion({ efficiency: 0 }), zero);
});


test('seeded Monte Carlo uses the clipped ranges and the capped Mercury model', () => {
  const options = { seed: 1, sampleCount: 10, uncertaintyPercent: 20 };
  const settings = { thickness: 1740 };
  const draws = sampleScenarios(settings, options);
  assert.deepEqual(draws, sampleScenarios(settings, options));
  assert.notDeepEqual(draws, sampleScenarios(settings, { ...options, seed: 2 }));
  assert.deepEqual(draws[0], {
    doubling: 9, efficiency: 57, thickness: 1743, seedRate: 1082, usableMass: 81, density: 2559, radius: 64274
  });
  for (const sample of draws) {
    assert.ok(sample.usableMass >= 80 && sample.usableMass <= 100);
    assert.ok(sample.thickness >= 1392 && sample.thickness <= 2088);
    assert.ok(simulate(sample).years.every(row =>
      row.launched <= row.harvested && row.harvested <= mercuryMass * (sample.usableMass / 100)));
  }
  assert.throws(() => sampleScenarios({ radius: 9999 }, options), RangeError);
  assert.throws(() => sampleScenarios({}, { sampleCount: 513 }), RangeError);
});

test('Monte Carlo nearest ranks preserve the unreachable tail and the depletion plateau', () => {
  const result = runMonteCarlo({ thickness: 1740 }, { seed: 1, sampleCount: 10, uncertaintyPercent: 20 });
  assert.equal(result.completedCount, 3);
  assert.deepEqual(result.completion, { p10: 399, p50: null, p90: null });
  assert.equal(result.years.at(-1).year, 524);
  const terminal = result.years.at(-1);
  // Independently computed with a decimal closed-form harvest and the fixed seeded draws.
  assert.ok(Math.abs(terminal.p10 - 46.05204230082776) < 1e-10);
  assert.ok(Math.abs(terminal.p50 - 74.9640776367175) < 1e-10);
  assert.ok(Math.abs(terminal.p90 - 123.90321039899015) < 1e-10);
  let previous = { p10: 0, p50: 0, p90: 0 };
  for (const row of result.years) {
    assert.ok(row.p10 <= row.p50 && row.p50 <= row.p90);
    assert.ok(row.p10 >= previous.p10 && row.p50 >= previous.p50 && row.p90 >= previous.p90);
    previous = row;
  }
});

test('zero Monte Carlo uncertainty exactly reproduces the deterministic timeline', () => {
  for (const settings of [defaults, { ...defaults, efficiency: 0 }]) {
    const actual = runMonteCarlo(settings, { uncertaintyPercent: 0, seed: 0, sampleCount: 4 });
    const model = simulate(settings);
    assert.equal(actual.completedCount, settings.efficiency ? 4 : 0);
    assert.deepEqual(actual.completion, { p10: model.completionYear, p50: model.completionYear, p90: model.completionYear });
    assert.deepEqual(actual.years, model.years.map(({ year, area }) => {
      const coverage = 100 * area / model.areaTarget;
      return { year, p10: coverage, p50: coverage, p90: coverage };
    }));
  }
});

test('Monte Carlo supports fixed and asymmetric bounds without changing the seed order', () => {
  const options = { seed: 42, uncertaintyPercent: 0 };
  const bounds = { doubling: [10, 10], efficiency: [60, 60], thickness: [1740, 1741] };
  const draws = sampleScenarios({}, { ...options, bounds });
  assert.equal(draws[0].thickness, 1741);
  assert.ok(draws.every(draw => draw.doubling === 10 && draw.efficiency === 60 &&
    (draw.thickness === 1740 || draw.thickness === 1741)));
  const mixed = runMonteCarlo({}, { ...options, bounds });
  assert.equal(mixed.completedCount, 120);
  assert.deepEqual(mixed.completion, { p10: 444, p50: null, p90: null });
  assert.deepEqual(mixed.bounds, {
    ...bounds, seedRate: [1000, 1000], usableMass: [100, 100], density: [2700, 2700], radius: [57909, 57909]
  });
  const asymmetric = { ...bounds, efficiency: [40, 60] };
  assert.equal(sampleScenarios({}, { ...options, bounds: asymmetric })[0].efficiency, 41);
  assert.equal(runMonteCarlo({}, { ...options, bounds: asymmetric }).completedCount, 5);
  const previous = sampleScenarios({}, { seed: 42 });
  assert.deepEqual(sampleScenarios({}, { seed: 42, bounds: {} }), previous);
  assert.deepEqual(sampleScenarios({}, { seed: 42, bounds: { doubling: [8, 12] } }), previous);
  for (const invalid of [{ thickness: [4, 3] }, { efficiency: [0] }, { radius: [1, 2] },
    { usableMass: [20.5, 100] }, { unknown: [1, 2] }]) {
    assert.throws(() => sampleScenarios({}, { bounds: invalid }), RangeError);
  }
});


test('completion histogram uses contiguous inclusive bins and counts unreachable separately', () => {
  assert.deepEqual(completionHistogram([null, 42, 42, null]),
    { bins: [{ startYear: 42, endYear: 42, count: 2 }], unreachableCount: 2 });
  assert.deepEqual(completionHistogram([null, null]), { bins: [], unreachableCount: 2 });

  const outcomes = [20, 21, 22, 43, 44, null, null];
  const { bins, unreachableCount } = completionHistogram(outcomes);
  assert.equal(bins.length, 9);
  assert.equal(bins[0].startYear, 20);
  assert.equal(bins.at(-1).endYear, 44);
  for (const [index, { startYear, endYear, count }] of bins.entries()) {
    if (index > 0) assert.equal(startYear, bins[index - 1].endYear + 1);
    assert.equal(count, outcomes.filter(year => year !== null && year >= startYear && year <= endYear).length);
  }
  assert.equal(bins.reduce((sum, bin) => sum + bin.count, unreachableCount), outcomes.length);
});

test('Spearman averages ties, orders unreachable after finite values, and handles constants', () => {
  assert.equal(spearmanCorrelation([2, 3, 4], [6, 8, 10]), 1);
  assert.equal(spearmanCorrelation([2, 3, 4], [10, 8, 6]), -1);
  assert.equal(spearmanCorrelation([1, 1, 2, 3], [2, 1, null, null]), 8 / 9);
  assert.equal(spearmanCorrelation([3, 3, 3], [2, 1, null]), null);
  assert.equal(spearmanCorrelation([1, 2, 3], [null, null, null]), null);
  assert.equal(spearmanCorrelation([1, 2, 3], [7, 7, 7]), null);
});

test('Monte Carlo diagnostics describe the same seeded samples as the percentile result', () => {
  const options = { seed: 42, uncertaintyPercent: 20 };
  const settings = { thickness: 1740 };
  const result = runMonteCarlo(settings, options);
  const outcomes = sampleScenarios(settings, options).map(scenario => simulate(scenario).completionYear);
  assert.equal(result.completedCount, 95);
  assert.equal(result.histogram.unreachableCount, 161);
  assert.deepEqual(result.completion, { p10: 396, p50: null, p90: null });
  for (const { startYear, endYear, count } of result.histogram.bins) {
    assert.equal(count, outcomes.filter(year => year !== null && year >= startYear && year <= endYear).length);
  }
  // Reference coefficients computed by counting each sample's lower and tied values.
  const expected = [
    ['radius', 0.6311721674318821], ['density', 0.29277614058379503], ['efficiency', -0.26591958133550164],
    ['thickness', 0.2572282945275333], ['doubling', 0.1630705144964699], ['seedRate', -0.05940918945357107],
    ['usableMass', -0.03630509447178842]
  ];
  assert.deepEqual(result.drivers.map(driver => driver.key), expected.map(([key]) => key));
  for (const [index, driver] of result.drivers.entries()) {
    assert.ok(Math.abs(driver.rho - expected[index][1]) < 1e-12);
  }
  const fixed = runMonteCarlo({}, { seed: 42, uncertaintyPercent: 0, bounds: { thickness: [1740, 1741] } });
  assert.deepEqual(fixed.histogram, { bins: [{ startYear: 444, endYear: 444, count: 120 }], unreachableCount: 136 });
  assert.deepEqual(fixed.drivers[0], { key: 'thickness', rho: 1 });
  assert.ok(fixed.drivers.slice(1).every(driver => driver.rho === null));
});


test('two-input grid matches direct model runs for all pairs and preserves the other settings', () => {
  const settings = { ...defaults, doubling: 20, efficiency: 30, thickness: 200, seedRate: 1500, usableMass: 54, density: 3500, radius: 80000 };
  const keys = Object.keys(scenarioRanges);
  let pairs = 0;
  for (const [index, x] of keys.entries()) {
    for (const y of keys.slice(index + 1)) {
      const grid = completionGrid(settings, { horizontal: { key: x }, vertical: { key: y }, points: 3 });
      assert.deepEqual(grid.scenario, settings);
      for (const axis of [grid.x, grid.y]) {
        assert.equal(axis.values[0], scenarioRanges[axis.key].min);
        assert.equal(axis.values.at(-1), scenarioRanges[axis.key].max);
        assert.ok(axis.values.every((value, index, values) => !index || value > values[index - 1]));
      }
      for (const [rowIndex, yValue] of grid.y.values.entries()) {
        for (const [columnIndex, xValue] of grid.x.values.entries()) {
          const sample = { ...settings, [x]: xValue, [y]: yValue };
          const direct = simulate(sample);
          assert.equal(grid.rows[rowIndex][columnIndex], direct.completionYear);
          assert.ok(direct.years.every(row => row.launched <= row.harvested &&
            row.harvested <= mercuryMass * (sample.usableMass / 100)));
        }
      }
      pairs++;
    }
  }
  assert.equal(pairs, 21);
});

test('two-input grid keeps narrow intervals unique and reports unreachable cells', () => {
  const axes = {
    horizontal: { key: 'thickness', min: 1740, max: 1741 },
    vertical: { key: 'efficiency', min: 59, max: 60 },
    points: gridPointRange.max
  };
  const grid = completionGrid({}, axes);
  assert.deepEqual(grid.x.values, [1740, 1741]);
  assert.deepEqual(grid.y.values, [59, 60]);
  assert.deepEqual(grid.rows, [[null, null], [444, null]]);
  assert.deepEqual(completionGrid({}, axes), grid);
  const fixed = completionGrid({}, { ...axes, vertical: { key: 'efficiency', min: 60, max: 60 } });
  assert.deepEqual(fixed.rows, [[444, null]]);
  assert.throws(() => completionGrid({}, { ...axes, vertical: axes.horizontal }), RangeError);
  assert.throws(() => completionGrid({}, { ...axes, points: gridPointRange.max + 1 }), RangeError);
  assert.throws(() => completionGrid({}, { ...axes, horizontal: { key: 'thickness', min: 0 } }), RangeError);
  assert.throws(() => completionGrid({ usableMass: 101 }, axes), RangeError);
});

test('annual bottlenecks reconcile growth opportunity, Mercury harvest and delivery', () => {
  const fixtures = [
    [{}, 444, 2.242679664414828e22, 1.7633583421492942e22],
    [{ usableMass: 1 }, 378, 2.3119012175975455e20, 7.989133965335829e19],
    [{ efficiency: 0 }, 444, 2.242679664414828e22, 1.7633583421492942e22],
    [{ efficiency: 100, doubling: 1 }, 48]
  ];
  const close = (actual, expected) => assert.ok(
    Math.abs(actual - expected) <= Math.abs(expected) * 3e-13, [actual, expected].join(' differs from ')
  );
  for (const [settings, finalYear, finalPotential, finalHarvest] of fixtures) {
    const { annual, depletionYear } = materialBottlenecks(settings);
    const direct = simulate({ ...defaults, ...settings }).years;
    const cap = mercuryMass * ((settings.usableMass ?? 100) / 100);
    let mined = 0;
    let launched = 0;
    assert.equal(depletionYear, finalYear);
    assert.equal(annual.length, finalYear + 1);
    assert.deepEqual(annual[0], { year: 0, potential: 0, harvested: 0, curtailed: 0, undelivered: 0, delivered: 0 });
    for (const [index, row] of annual.entries()) {
      assert.equal(row.year, index);
      close(row.potential, row.delivered + row.undelivered + row.curtailed);
      close(row.harvested, row.delivered + row.undelivered);
      assert.ok(row.delivered >= 0 && row.undelivered >= 0 && row.curtailed >= 0);
      if (index < finalYear) assert.equal(row.curtailed, 0);
      mined += row.harvested;
      launched += row.delivered;
      close(mined, direct[index].harvested);
      close(launched, direct[index].launched);
      assert.ok(direct[index].harvested <= cap);
    }
    close(mined, cap);
    assert.ok(annual.at(-1).curtailed > 0);
    if (finalPotential !== undefined) {
      close(annual.at(-1).potential, finalPotential);
      close(annual.at(-1).harvested, finalHarvest);
    }
  }
});

test('coverage milestones use first whole-year crossings and preserve unreachable outcomes', () => {
  for (const [settings, expected] of [
    [{}, [337, 370, 393, 403]],
    [{ efficiency: 0 }, [null, null, null, null]],
    [{ usableMass: 1 }, [337, 370, null, null]],
    [{ thickness: 1740 }, [378, 411, 434, 444]],
    [{ thickness: 1741 }, [378, 411, 434, null]]
  ]) {
    const { coverage, depletionYear } = materialBottlenecks(settings);
    const { years, areaTarget, completionYear } = simulate({ ...defaults, ...settings });
    assert.deepEqual(coverage.map(milestone => milestone.year), expected);
    assert.equal(coverage.at(-1).year, completionYear);
    assert.equal(depletionYear, years.at(-1).year);
    for (const { percent, year } of coverage) {
      const threshold = areaTarget * (percent / 100);
      if (year === null) assert.ok(years.at(-1).area < threshold);
      else {
        assert.ok(years[year].area >= threshold);
        assert.ok(years[year - 1].area < threshold);
      }
    }
  }
});

test('yearly flow reports both mass-node balances through depletion', () => {
  for (const settings of [{}, { efficiency: 0 }, { usableMass: 1 }, { efficiency: 100 }]) {
    const { annual, depletionYear } = materialBottlenecks(settings);
    for (const row of annual) {
      const { mass, energy } = flowAtYear(annual, row.year);
      assert.deepEqual(mass, row);
      assert.equal(energy, null);
      assert.ok(Math.abs(mass.potential - mass.harvested - mass.curtailed) <= mass.potential * 1e-14);
      assert.ok(Math.abs(mass.harvested - mass.delivered - mass.undelivered) <= mass.harvested * 1e-14);
    }
    const final = flowAtYear(annual, depletionYear).mass;
    assert.ok(final.curtailed > 0);
    if (settings.efficiency === 0) assert.equal(final.delivered, 0);
    if (settings.efficiency === 100) assert.equal(final.undelivered, 0);
  }
});

test('process energy uses independent J/kg inputs and distinguishes missing inputs from zero', () => {
  const { annual, depletionYear } = materialBottlenecks();
  const row = { year: 0, potential: 100, curtailed: 20, harvested: 80, delivered: 48, undelivered: 32 };
  const intensities = { miningJoulesPerKg: 12, deliveryJoulesPerKg: 25 };
  assert.deepEqual(flowAtYear([row], 0, intensities).energy, { mining: 960, delivery: 1200, total: 2160 });
  assert.deepEqual(flowAtYear(annual, 0, intensities).energy, { mining: 0, delivery: 0, total: 0 });
  assert.equal(flowAtYear(annual, depletionYear, { miningJoulesPerKg: 0 }).energy, null);
  assert.equal(flowAtYear(annual, depletionYear, { deliveryJoulesPerKg: 25 }).energy, null);
  const final = flowAtYear(annual, depletionYear, { ...intensities, miningJoulesPerKg: 0 });
  assert.equal(final.energy.mining, 0);
  assert.equal(final.energy.total, final.mass.delivered * 25);
  assert.deepEqual(flowAtYear(annual, depletionYear, { miningJoulesPerKg: 0, deliveryJoulesPerKg: 0 }).energy,
    { mining: 0, delivery: 0, total: 0 });
  const { annual: stranded } = materialBottlenecks({ efficiency: 0 });
  const strandedFinal = flowAtYear(stranded, depletionYear, intensities);
  assert.ok(strandedFinal.energy.mining > 0);
  assert.equal(strandedFinal.energy.total, strandedFinal.energy.mining);
  assert.equal(strandedFinal.energy.delivery, 0);
  assert.throws(() => flowAtYear(annual, depletionYear + 1, intensities), RangeError);
  assert.throws(() => flowAtYear(annual, -1, intensities), RangeError);
  assert.throws(() => flowAtYear(annual, 0.5, intensities), RangeError);
  for (const invalid of [-1, '12', '', Infinity, NaN]) {
    assert.throws(() => flowAtYear(annual, 0, { miningJoulesPerKg: invalid }), RangeError);
  }
  assert.throws(() => flowAtYear(annual, depletionYear, { ...intensities, miningJoulesPerKg: Number.MAX_VALUE }), RangeError);
});

test('Mercury silhouette uses the cube root of the whole-planet mass fraction', () => {
  for (const usableMass of [1, 50, 87, 100]) {
    const scenario = { ...defaults, usableMass };
    const { years, areaTarget } = simulate(scenario);
    const preview = row => shellGeometry(row, areaTarget, usableMass);
    const reserve = mercuryMass * (usableMass / 100);
    assert.deepEqual(preview(years[0]), {
      remainingUsable: reserve, remainingMercury: mercuryMass, radiusFraction: 1, coverageFraction: 0, arcFraction: 0
    });
    let radius = 1;
    for (const row of years) {
      const geometry = preview(row);
      assert.ok(geometry.radiusFraction <= radius);
      assert.ok(Math.abs(geometry.radiusFraction ** 3 - (1 - row.harvested / mercuryMass)) < 1e-14);
      radius = geometry.radiusFraction;
    }
    const final = preview(years.at(-1));
    assert.equal(final.remainingUsable, 0);
    assert.equal(final.remainingMercury, mercuryMass - reserve);
    assert.ok(Math.abs(final.radiusFraction - Math.cbrt(1 - usableMass / 100)) < 1e-14);
  }
});

test('swarm circumference clips visual coverage while retaining the numerical area ratio', () => {
  const baseline = simulate();
  const complete = shellGeometry(baseline.years[baseline.completionYear], baseline.areaTarget, 100);
  assert.ok(complete.coverageFraction >= 1);
  assert.equal(complete.arcFraction, 1);
  const final = shellGeometry(baseline.years.at(-1), baseline.areaTarget, 100);
  assert.ok(final.coverageFraction > 1);
  assert.equal(final.arcFraction, 1);
  const stranded = simulate({ ...defaults, efficiency: 0 });
  const zero = shellGeometry(stranded.years.at(-1), stranded.areaTarget, 100);
  assert.equal(zero.coverageFraction, 0);
  assert.equal(zero.arcFraction, 0);

  const inner = simulate({ ...defaults, radius: 50_000 });
  const outer = simulate({ ...defaults, radius: 100_000 });
  const inside = shellGeometry(inner.years[350], inner.areaTarget, 100);
  const outside = shellGeometry(outer.years[350], outer.areaTarget, 100);
  assert.ok(inside.coverageFraction > 0 && inside.coverageFraction < 1);
  assert.equal(inside.coverageFraction, outside.coverageFraction * 4);
  assert.equal(inside.arcFraction, inside.coverageFraction);
  assert.equal(outside.arcFraction, outside.coverageFraction);
});

test('equation audit terms reproduce the selected annual sample and units', () => {
  for (const settings of [
    defaults,
    { ...defaults, efficiency: 0 },
    { doubling: 17, efficiency: 37, thickness: 876, seedRate: 235, usableMass: 40, density: 1220, radius: 73777 }
  ]) {
    const { years, areaTarget } = simulate(settings);
    const lastYear = years.at(-1).year;
    for (const year of [0, Math.floor(lastYear / 2), lastYear]) {
      const { model, sample, potential, coverageFraction } = auditAtYear(settings, year);
      assert.deepEqual(sample, years[year]);
      assert.equal(model.depletionYear, lastYear);
      assert.equal(model.growth, Math.LN2 / settings.doubling);
      assert.equal(model.initialRate, (settings.seedRate ?? 1000) * 1e6);
      assert.equal(model.massLimit, mercuryMass * ((settings.usableMass ?? 100) / 100));
      assert.equal(model.deliveryFraction, settings.efficiency / 100);
      assert.equal(model.filmMassPerArea, (settings.density ?? 2700) * settings.thickness * 1e-6);
      assert.equal(model.orbitalRadiusMeters, (settings.radius ?? 57909) * 1e6);
      assert.equal(model.areaTarget, 4 * Math.PI * model.orbitalRadiusMeters ** 2);
      assert.equal(model.areaTarget, areaTarget);
      assert.equal(potential, model.initialRate * Math.expm1(model.growth * year) / model.growth);
      assert.equal(sample.harvested, Math.min(potential, model.massLimit));
      assert.equal(sample.launched, sample.harvested * model.deliveryFraction);
      assert.equal(sample.area, sample.launched / model.filmMassPerArea);
      assert.equal(coverageFraction, sample.area / areaTarget);
      assert.equal(potential > model.massLimit, year === lastYear);
    }
    assert.throws(() => auditAtYear(settings, lastYear + 1), RangeError);
  }
  assert.throws(() => auditAtYear(undefined, -1), RangeError);
  assert.throws(() => auditAtYear(undefined, 1.5), RangeError);
});

test('goal seek agrees with exhaustive direct simulation over all seven controls', () => {
  const scenario = { doubling: 12, efficiency: 58, thickness: 420,
    seedRate: 1200, usableMass: 93, density: 3000, radius: 45000 };
  for (const [key, { min, max }] of Object.entries(scenarioRanges)) {
    const reachable = [];
    for (let value = min; value <= max; value++) {
      const { completionYear } = simulate({ ...scenario, [key]: value });
      if (completionYear !== null) reachable.push({ value, completionYear });
    }
    for (const target of [0, 444, 500, 900, 2200, simulate(scenario).completionYear]) {
      const sorted = [...reachable].sort((a, b) =>
        Math.abs(a.completionYear - target) - Math.abs(b.completionYear - target) ||
        Math.abs(a.value - scenario[key]) - Math.abs(b.value - scenario[key]) || a.value - b.value);
      const expected = sorted[0];
      assert.deepEqual(seekCompletion(scenario, key, target), expected
        ? { ...expected, status: expected.completionYear === target ? 'exact' : 'closest' }
        : { status: 'unreachable', value: null, completionYear: null }, key + ' at year ' + target);
    }
  }
});

test('goal seek handles skipped years, plateaus, caps and validation', () => {
  assert.deepEqual(seekCompletion({}, 'doubling', 404), { status: 'closest', value: 10, completionYear: 403 });
  assert.deepEqual(seekCompletion({}, 'radius', 403), { status: 'exact', value: 57909, completionYear: 403 });
  assert.deepEqual(seekCompletion({}, 'thickness', 999), { status: 'closest', value: 1648, completionYear: 444 });
  assert.deepEqual(seekCompletion({ efficiency: 0 }, 'thickness', 444),
    { status: 'unreachable', value: null, completionYear: null });
  assert.throws(() => seekCompletion({ thickness: NaN }, 'thickness', 444), RangeError);
  assert.throws(() => seekCompletion({}, 'unknown', 444), RangeError);
  assert.throws(() => seekCompletion({}, 'thickness', 444.5), RangeError);
});

test('energy return balances annual production and investment at known early years', () => {
  const settings = { doubling: 1, efficiency: 100, thickness: 1, seedRate: 1000, density: 500 };
  const result = energyReturn(settings, {
    miningJoulesPerKg: 8, deliveryJoulesPerKg: 2,
    usefulWattsPerSquareMeter: 24 * 0.0005 / 31536000
  });
  const firstHarvest = 1e9 / Math.log(2);
  const close = (value, expected) => assert.ok(Math.abs(value - expected) <= Math.abs(expected) * 1e-12);
  assert.equal(modeledYearSeconds, 31536000);
  assert.deepEqual(result.years[0], {
    year: 0, areaAtStart: 0, investedJ: 0, producedJ: 0, cumulativeInvestmentJ: 0,
    cumulativeOutputJ: 0, netJ: 0, eroi: null
  });
  close(result.years[1].investedJ, 10 * firstHarvest);
  close(result.years[1].producedJ, 0);
  close(result.years[2].areaAtStart, firstHarvest / 0.0005);
  close(result.years[2].cumulativeInvestmentJ, 30 * firstHarvest);
  close(result.years[2].cumulativeOutputJ, 24 * firstHarvest);
  close(result.years[2].netJ, -6 * firstHarvest);
  close(result.years[2].eroi, 0.8);
  close(result.years[3].cumulativeInvestmentJ, 70 * firstHarvest);
  close(result.years[3].cumulativeOutputJ, 96 * firstHarvest);
  assert.equal(result.paybackYear, 3);
});

test('energy payback can fall after depletion and distinguishes zero investment from zero output', () => {
  const intensities = { miningJoulesPerKg: 5, deliveryJoulesPerKg: 1 };
  const scenario = simulate(defaults);
  const final = scenario.years.at(-1);
  const totalInvestment = 5 * final.harvested + final.launched;
  const areaYears = scenario.years.slice(0, -1).reduce((sum, row) => sum + row.area, 0);
  const usefulWattsPerSquareMeter = totalInvestment / ((areaYears + final.area / 2) * 31536000);
  const post = energyReturn({}, { ...intensities, usefulWattsPerSquareMeter, operatingYears: 2 });
  assert.equal(post.depletionYear, final.year);
  assert.equal(post.paybackYear, final.year + 1);
  assert.ok(post.years.slice(1, final.year + 1).every(row => row.netJ < 0));
  assert.equal(post.years[final.year + 1].areaAtStart, final.area);
  assert.equal(post.years[final.year + 1].investedJ, 0);
  assert.equal(post.years.at(-1).cumulativeInvestmentJ, post.years[final.year].cumulativeInvestmentJ);

  const zeroOutput = energyReturn({}, { ...intensities, usefulWattsPerSquareMeter: 0 });
  assert.equal(zeroOutput.paybackYear, null);
  assert.equal(zeroOutput.years.at(-1).eroi, 0);
  assert.ok(zeroOutput.years.at(-1).netJ < 0);
  const zeroInvestment = energyReturn({}, {
    miningJoulesPerKg: 0, deliveryJoulesPerKg: 0, usefulWattsPerSquareMeter: 1
  });
  assert.equal(zeroInvestment.paybackYear, null);
  assert.equal(zeroInvestment.years.at(-1).eroi, null);
  assert.ok(zeroInvestment.years.at(-1).netJ > 0);
  assert.throws(() => energyReturn({}, { ...intensities, usefulWattsPerSquareMeter: 1, operatingYears: 1001 }), RangeError);
  assert.throws(() => energyReturn({}, { ...intensities, usefulWattsPerSquareMeter: Infinity }), RangeError);
});

test('collector replacement keeps the original zero-loss trajectory and spends delivered film only once', () => {
  const settings = { ...defaults, usableMass: 35, thickness: 400 };
  const original = simulate(settings);
  const zeroLoss = replacementTimeline(settings, { lossPercent: 0, operatingYears: 2 });
  assert.equal(zeroLoss.completionYear, original.completionYear);
  assert.deepEqual(zeroLoss.years.slice(0, -2).map(row => row.activeArea), original.years.map(row => row.area));
  assert.equal(zeroLoss.years.at(-1).activeArea, original.years.at(-1).area);

  assert.equal(defaultCollectorLossPercent, 0.5);
  assert.equal(collectorLossSource, 'https://ntrs.nasa.gov/citations/20030068268');
  const reference = replacementTimeline(settings, { operatingYears: 2 });
  const { years, depletionYear } = reference;
  assert.equal(reference.lossFraction, 0.005);
  assert.equal(years[0].activeArea, 0);
  assert.equal(years[1].lostArea, 0);
  assert.ok(years[2].replacementKg > 0);
  assert.ok(years[2].expansionKg > 0);
  for (const row of years) {
    assert.ok(row.replacementKg <= row.replacementNeedKg);
    assert.ok(row.replacementKg >= 0 && row.expansionKg >= 0);
    assert.ok(Math.abs(row.expansionKg + row.replacementKg - row.deliveredKg) <= row.deliveredKg * 1e-15);
    assert.ok(row.activeArea >= 0 && row.activeArea <= row.grossArea * (1 + 1e-14));
  }
  assert.equal(years[depletionYear + 1].replacementKg, 0);
  assert.equal(years[depletionYear + 1].deliveredKg, 0);
  assert.ok(years[depletionYear + 1].replacementNeedKg > 0);
  assert.equal(years[depletionYear + 1].activeArea,
    years[depletionYear].activeArea - years[depletionYear + 1].lostArea);
});

test('replacement recurrence agrees with an independent early-year calculation and caps at delivery', () => {
  const settings = { ...defaults, doubling: 1, efficiency: 100, thickness: 1, density: 500, usableMass: 1 };
  const { years, depletionYear } = replacementTimeline(settings, { lossPercent: 100, operatingYears: 1 });
  const firstKg = 1e9 / Math.log(2);
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  close(years[1].activeArea, firstKg / 0.0005);
  close(years[2].lostArea, firstKg / 0.0005);
  close(years[2].replacementNeedKg, firstKg);
  close(years[2].replacementKg, firstKg);
  close(years[2].expansionKg, firstKg);
  close(years[2].activeArea, 2 * firstKg / 0.0005);
  const final = years[depletionYear];
  assert.ok(final.deliveredKg < final.replacementNeedKg);
  assert.equal(final.replacementKg, final.deliveredKg);
  assert.equal(final.expansionKg, 0);
  assert.equal(years.at(-1).activeArea, 0);

  const noDelivery = replacementTimeline({ efficiency: 0 });
  assert.equal(noDelivery.completionYear, null);
  assert.ok(noDelivery.years.every(row => row.activeArea === 0 && row.replacementKg === 0));
  assert.throws(() => replacementTimeline({}, { lossPercent: 101 }), RangeError);
  assert.throws(() => replacementTimeline({}, { operatingYears: -1 }), RangeError);
});

test('ore refining conserves both annual and cumulative splits under capped harvest', () => {
  const settings = { ...defaults, doubling: 1, usableMass: 41 };
  const original = simulate(settings);
  const { years, depletionYear } = oreRefiningTimeline(settings, 25);
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  const firstOre = 1e9 / Math.LN2;
  close(years[1].annual.harvested, firstOre);
  close(years[1].annual.refined, firstOre / 4);
  close(years[1].annual.slag, firstOre * 0.75);
  close(years[1].annual.delivered, firstOre * 0.15);
  close(years[1].annual.undelivered, firstOre * 0.1);
  assert.equal(depletionYear, original.years.at(-1).year);
  for (const row of years) {
    for (const stream of [row.annual, row.cumulative]) {
      close(stream.slag + stream.refined, stream.harvested);
      close(stream.undelivered + stream.delivered, stream.refined);
    }
    assert.equal(row.cumulative.harvested, original.years[row.year].harvested);
  }
  close(years.at(-1).cumulative.harvested, mercuryMass * 0.41);
});

test('ore refining handles zero yield, full yield, and zero delivery with a sourced default', () => {
  const original = simulate(defaults);
  const full = oreRefiningTimeline({}, 100);
  assert.equal(full.completionYear, original.completionYear);
  assert.deepEqual(full.years.map(row => row.area), original.years.map(row => row.area));
  assert.ok(full.years.every(row => row.annual.slag === 0));
  const zero = oreRefiningTimeline({}, 0);
  assert.equal(zero.completionYear, null);
  assert.equal(zero.depletionYear, full.depletionYear);
  assert.ok(zero.years.every(row => row.area === 0 && row.annual.slag === row.annual.harvested));
  const noDelivery = oreRefiningTimeline({ efficiency: 0 }, 25);
  assert.ok(noDelivery.years.every(row => row.annual.undelivered === row.annual.refined && row.area === 0));
  const reference = oreRefiningTimeline();
  assert.equal(defaultUsableOrePercent, 7.1);
  assert.equal(reference.usableOrePercent, defaultUsableOrePercent);
  assert.equal(reference.completionYear, 441);
  assert.ok(reference.years[440].area < reference.areaTarget);
  assert.ok(reference.years[441].area >= reference.areaTarget);
  assert.equal(usableOreSource, 'https://doi.org/10.1029/2012JE004178');
  const final = reference.years.at(-1).cumulative;
  assert.equal(final.refined, final.harvested * (7.1 / 100));
  assert.throws(() => oreRefiningTimeline({}, 101), RangeError);
  assert.throws(() => oreRefiningTimeline({}, NaN), RangeError);
});

test('orbital environment shares the shell radius with incident solar irradiance', () => {
  const { orbitalRadiusMeters, areaTarget, incidentIrradiance } = orbitalEnvironment();
  assert.equal(nominalSolarLuminosity, 3.828e26);
  assert.match(solarLuminositySource, /iau\.org/);
  assert.equal(orbitalRadiusMeters, 57_909_000_000);
  assert.equal(areaTarget, 4.214072420061414e22);
  assert.equal(areaTarget, simulate(defaults).areaTarget);
  assert.equal(incidentIrradiance, 9083.849584018806);
  const double = orbitalEnvironment(115818);
  assert.equal(double.areaTarget, areaTarget * 4);
  assert.equal(double.incidentIrradiance, incidentIrradiance / 4);
  assert.equal(auditAtYear({ ...defaults, radius: 115818 }, 0).model.incidentIrradiance, double.incidentIrradiance);
  for (const invalid of [9999, 200001, 57909.5, '57909', NaN]) {
    assert.throws(() => orbitalEnvironment(invalid), RangeError);
  }
});

test('ideal Hohmann transfer agrees with independent inward and outward orbital fixtures', () => {
  assert.equal(nominalSolarMassParameter, 1.3271244e20);
  assert.match(hohmannEquationSource, /jpl\.nasa\.gov/);
  const stationary = hohmannTransfer(57909);
  for (const key of ['departureDeltaV', 'arrivalDeltaV', 'totalDeltaV',
    'departureEnergyChange', 'arrivalEnergyChange', 'specificEnergyChange']) assert.equal(stationary[key], 0);
  assert.equal(stationary.semimajorAxis, stationary.departureRadius);
  assert.deepEqual(hohmannTransfer(), stationary);

  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  for (const [radius, axis, departure, arrival, total, energy] of [
    [30000, 43954500000, -8322.566055509029, -9831.268121882022, 18153.83417739105, -1066003409.9362794],
    [115818, 86863500000, 7405.844848895649, 6211.721084171444, 13617.565933067093, 572935295.0318604]
  ]) {
    const row = hohmannTransfer(radius);
    assert.equal(row.departureRadius, 57909000000);
    assert.equal(row.arrivalRadius, radius * 1e6);
    assert.equal(row.semimajorAxis, axis);
    close(row.departureDeltaV, departure);
    close(row.arrivalDeltaV, arrival);
    close(row.totalDeltaV, total);
    close(row.specificEnergyChange, energy);
    close(row.departureEnergyChange + row.arrivalEnergyChange, energy);
  }
  for (const radius of [10000, 57908, 57910, 200000]) {
    const row = hohmannTransfer(radius);
    assert.ok(row.totalDeltaV > 0);
    assert.equal(Math.sign(row.specificEnergyChange), Math.sign(radius - 57909));
  }
  assert.throws(() => hohmannTransfer(200001), RangeError);
  assert.throws(() => hohmannTransfer(NaN), RangeError);
});

test('collector thermal balance matches independent radius and PV temperature fixtures', () => {
  const mercury = photovoltaicThermal();
  const doubled = photovoltaicThermal(115818);
  assert.ok(Math.abs(mercury.equilibriumTemperatureK - 506.7885906988) < 1e-9);
  assert.ok(Math.abs(mercury.powerMultiplier - 0.1654456372) < 1e-10);
  assert.ok(Math.abs(doubled.equilibriumTemperatureK - 358.3536491111) < 1e-9);
  assert.ok(Math.abs(doubled.powerMultiplier - 0.7591854036) < 1e-10);
  assert.equal(doubled.absorbedHeatFlux, mercury.absorbedHeatFlux / 4);
  const { radiatingFaces, emissivity, stefanBoltzmann } = photovoltaicThermalDefaults;
  assert.ok(Math.abs(radiatingFaces * emissivity * stefanBoltzmann *
    mercury.equilibriumTemperatureK ** 4 - mercury.absorbedHeatFlux) < 1e-8);

  const disabled = photovoltaicThermal(57909, 0);
  assert.equal(disabled.powerMultiplier, 1);
  assert.equal(disabled.equilibriumTemperatureK, mercury.equilibriumTemperatureK);
  assert.equal(photovoltaicThermal(30000).powerMultiplier, 0);
  assert.ok(photovoltaicThermal(200000).powerMultiplier > 1);
  assert.throws(() => photovoltaicThermal(57909, NaN), RangeError);
  assert.throws(() => photovoltaicThermal(200001), RangeError);
});

test('solar pressure beta scales with areal mass and classifies a circular-speed release', () => {
  const radius = 57909;
  const arealMass = collectorFilmMassPerArea(2700, 100);
  assert.ok(Math.abs(arealMass - 0.27) < 1e-15);
  const nominal = radiationPressure(radius, arealMass);
  const farther = radiationPressure(2 * radius, arealMass);
  assert.ok(Math.abs(nominal.beta - 0.002835737092554717) < 1e-15);
  assert.ok(Math.abs(nominal.releaseSpecificEnergy - (-1139371814.592698)) < 1e-5);
  assert.equal(nominal.releaseStatus, 'bound');
  assert.ok(Math.abs(nominal.radiationAcceleration / nominal.solarGravity - nominal.beta) < 1e-15);
  for (const key of ['pressure', 'radiationAcceleration', 'solarGravity']) {
    assert.equal(farther[key], nominal[key] / 4);
  }
  assert.equal(farther.beta, nominal.beta);
  assert.equal(farther.releaseSpecificEnergy, nominal.releaseSpecificEnergy / 2);
  assert.equal(radiationPressure(radius, arealMass / 2).beta, 2 * nominal.beta);

  const justBound = radiationPressure(radius, collectorFilmMassPerArea(500, 4));
  const justUnbound = radiationPressure(radius, collectorFilmMassPerArea(500, 3));
  assert.ok(Math.abs(justBound.beta - 0.3828245074948867) < 1e-15);
  assert.ok(Math.abs(justUnbound.beta - 0.510432676659849) < 1e-15);
  assert.equal(justBound.releaseStatus, 'bound');
  assert.equal(justUnbound.releaseStatus, 'unbound');
  assert.ok(justBound.releaseSpecificEnergy < 0);
  assert.ok(justUnbound.releaseSpecificEnergy > 0);
  const marginal = radiationPressure(radius, criticalArealMass);
  assert.equal(marginal.beta, circularReleaseBeta);
  assert.equal(marginal.releaseSpecificEnergy, 0);
  assert.equal(marginal.releaseStatus, 'marginal');

  assert.throws(() => radiationPressure(0, arealMass), RangeError);
  for (const invalid of [0, -1, undefined, NaN, Infinity]) {
    assert.throws(() => radiationPressure(radius, invalid), RangeError);
  }
});

test('independent opaque shells intercept direct sunlight without exceeding the solar budget', () => {
  const radius = 57909;
  const { areaTarget } = orbitalEnvironment(radius);
  const luminosity = 3.828e26;
  assert.deepEqual(shellShading(radius, 0, 4), {
    coverPerShell: 0, interceptedFraction: 0, interceptedWatts: 0, transmittedWatts: luminosity,
    unshadedWatts: 0, shadingMultiplier: 1
  });
  const partial = shellShading(radius, areaTarget / 2);
  assert.equal(partial.coverPerShell, 0.5);
  assert.equal(partial.interceptedFraction, 0.5);
  assert.equal(partial.shadingMultiplier, 1);

  const double = shellShading(radius, areaTarget, 2);
  assert.equal(double.coverPerShell, 0.5);
  assert.equal(double.interceptedFraction, 0.75);
  assert.equal(double.shadingMultiplier, 0.75);
  assert.equal(double.interceptedWatts, luminosity * 0.75);
  assert.equal(double.transmittedWatts, luminosity * 0.25);
  assert.equal(shellShading(radius, areaTarget, 4).interceptedFraction, 175 / 256);

  const saturated = shellShading(radius, areaTarget * 2, 1);
  assert.equal(saturated.coverPerShell, 1);
  assert.equal(saturated.interceptedWatts, luminosity);
  assert.equal(saturated.transmittedWatts, 0);
  assert.equal(saturated.shadingMultiplier, 0.5);
  assert.ok(Math.abs(saturated.unshadedWatts - 2 * luminosity) <= 2 * luminosity * 1e-15);

  const tiny = shellShading(radius, areaTarget * 1e-20, 64);
  assert.ok(Math.abs(tiny.interceptedFraction / 1e-20 - 1) < 1e-15);
  for (const shellCount of [1, 2, 4, 16, 64]) {
    for (const coverage of [0, 1e-20, 0.01, 1, 5, 100]) {
      const outcome = shellShading(radius, areaTarget * coverage, shellCount);
      assert.ok(outcome.interceptedWatts <= luminosity);
      assert.ok(outcome.interceptedWatts <= outcome.unshadedWatts + luminosity * 1e-15);
      assert.ok(Math.abs((outcome.interceptedWatts + outcome.transmittedWatts) / luminosity - 1) < 1e-15);
      assert.ok(outcome.shadingMultiplier >= 0 && outcome.shadingMultiplier <= 1);
    }
  }
  assert.throws(() => shellShading(radius, -1), RangeError);
  assert.throws(() => shellShading(radius, NaN), RangeError);
  assert.throws(() => shellShading(radius, areaTarget, 0), RangeError);
  assert.throws(() => shellShading(radius, areaTarget, 2.5), RangeError);
  assert.throws(() => shellShading(radius, areaTarget, 65), RangeError);
});

test('Mercury surface escape energy falls with whole-planet remnant mass', () => {
  const initial = mercurySurfaceEscape(0);
  assert.equal(initial.remainingMercury, mercuryMass);
  assert.equal(initial.radius, 2439700);
  assert.ok(Math.abs(initial.specificEnergy - 9030562.897077508) < 1e-7);
  assert.ok(Math.abs(initial.speed - 4249.838325648991) < 1e-10);

  const half = mercurySurfaceEscape(mercuryMass / 2);
  assert.ok(Math.abs(half.radius - 1936391.1732434083) < 1e-7);
  assert.ok(Math.abs(half.specificEnergy - 5688898.14321379) < 1e-7);
  assert.ok(Math.abs(half.speed - 3373.0989144149894) < 1e-10);
  assert.ok(Math.abs(half.radius / initial.radius - Math.cbrt(0.5)) < 1e-15);
  assert.ok(Math.abs(half.specificEnergy / initial.specificEnergy - 0.5 ** (2 / 3)) < 1e-15);

  for (const scenario of [{ efficiency: 0, radius: 30000 }, { efficiency: 100, radius: 115818 }]) {
    const settings = { ...defaults, ...scenario, usableMass: 50 };
    const result = simulate(settings);
    const last = result.years.at(-1);
    const geometry = shellGeometry(last, result.areaTarget, settings.usableMass);
    assert.equal(geometry.remainingUsable, 0);
    assert.equal(geometry.remainingMercury, half.remainingMercury);
    assert.deepEqual(mercurySurfaceEscape(last.harvested), half);
  }

  const exhausted = { remainingMercury: 0, radius: 0, specificEnergy: 0, speed: 0 };
  assert.deepEqual(mercurySurfaceEscape(simulate().years.at(-1).harvested), exhausted);
  assert.deepEqual(mercurySurfaceEscape(mercuryMass * 1.01), exhausted);
  assert.throws(() => mercurySurfaceEscape(-1), RangeError);
  assert.throws(() => mercurySurfaceEscape(NaN), RangeError);
});

test('ideal circular plane change matches independent velocity-vector differences', () => {
  const radius = 57909;
  const defaultChange = planeChange(radius);
  assert.equal(defaultChange.deltaV, 0);
  assert.equal(defaultChange.angleRadians, 0);
  assert.equal(defaultChange.orbitalRadiusMeters, 57909e6);

  for (const [degrees, expected] of [
    [30, 24780.439836215497], [60, 47872.133649206],
    [90, 67701.42066644454], [180, 95744.267298412]
  ]) {
    const change = planeChange(radius, degrees);
    assert.ok(Math.abs(change.deltaV - expected) < 1e-8);
    assert.equal(change.circularSpeed, defaultChange.circularSpeed);
  }
  assert.equal(planeChange(radius, 180).deltaV, 2 * defaultChange.circularSpeed);
  assert.ok(Math.abs(planeChange(radius * 2, 60).deltaV * Math.SQRT2 - planeChange(radius, 60).deltaV) < 1e-8);
  assert.ok(planeChange(radius, 0.1).deltaV > 0);
  for (const invalid of [-0.1, 180.1, Infinity, NaN, '60']) {
    assert.throws(() => planeChange(radius, invalid), RangeError);
  }
  assert.throws(() => planeChange(0, 60), RangeError);
});

test('the ideal rocket equation estimates propellant for the sequential heliocentric maneuver budget', () => {
  const exhaustSpeed = 9.80665 * 350;
  assert.equal(standardGravity, 9.80665);
  const zero = heliocentricPropellant(57909, 0, 350, 125);
  assert.equal(zero.totalDeltaV, 0);
  assert.equal(zero.propellantMass, 0);
  assert.equal(zero.wetDryRatio, 1);
  const ratioTwo = idealPropellant(exhaustSpeed * Math.log(2), 350, 125);
  assert.equal(ratioTwo.exhaustSpeed, exhaustSpeed);
  assert.equal(ratioTwo.wetDryRatio, 2);
  assert.ok(Math.abs(ratioTwo.propellantMass - 125) < 1e-12);
  const tiny = idealPropellant(exhaustSpeed * 1e-20, 350, 1);
  assert.ok(Math.abs(tiny.propellantDryRatio / 1e-20 - 1) < 1e-15);

  const result = heliocentricPropellant(115818, 60, 1000, 5);
  assert.ok(Math.abs(result.transferDeltaV - 13617.565933067093) < 1e-8);
  assert.ok(Math.abs(result.planeDeltaV - 33850.71033322226) < 1e-8);
  assert.ok(Math.abs(result.totalDeltaV - 47468.27626628935) < 1e-8);
  assert.ok(Math.abs(Math.log(result.wetDryRatio) * result.exhaustSpeed - result.totalDeltaV) < 1e-8);
  assert.equal(result.propellantMass, result.propellantDryRatio * 5);
  assert.ok(heliocentricPropellant(115818, 60, 2000, 5).propellantMass < result.propellantMass);
  assert.equal(heliocentricPropellant(115818, 60, 1000, 0).propellantMass, 0);

  for (const radius of [10000, 57909, 200000]) {
    for (const angle of [0, 60, 180]) {
      for (const isp of [100, 350, 10000]) {
        assert.ok(Number.isFinite(heliocentricPropellant(radius, angle, isp, mercuryMass).propellantMass));
      }
    }
  }
  assert.throws(() => idealPropellant(-1, 350, 1), RangeError);
  assert.throws(() => idealPropellant(1, 0, 1), RangeError);
  assert.throws(() => idealPropellant(1, 350, -1), RangeError);
  assert.throws(() => idealPropellant(Number.MAX_VALUE, 350, 1), RangeError);
});

test('slag-limited propellant and collector film partition the existing capped Mercury ore stream', () => {
  const ore = { harvested: 100, refined: 40, slag: 60, delivered: 20, undelivered: 20 };
  const fixture = allocateSlagPropellant(ore, 0.5, 3);
  assert.deepEqual(fixture, {
    harvested: 100, refined: 40, slag: 60, plannedDelivery: 20, availablePropellant: 30,
    delivered: 10, propellant: 30, undelivered: 30, residualSlag: 30
  });
  const unbudgeted = oreRefiningTimeline({}, 50);
  const zeroBurn = slagPropellantTimeline({}, { usableOrePercent: 50 });
  assert.equal(zeroBurn.completionYear, unbudgeted.completionYear);
  assert.deepEqual(zeroBurn.years.map(row => row.area), unbudgeted.years.map(row => row.area));

  const blocked = slagPropellantTimeline({}, { usableOrePercent: 50, planeAngle: 12 });
  assert.equal(blocked.completionYear, null);
  assert.equal(blocked.years.at(-1).cumulative.delivered, 0);
  assert.equal(blocked.years.at(-1).cumulative.propellant, 0);

  const settings = { ...defaults, usableMass: 50, thickness: 10 };
  const options = { usableOrePercent: 50, planeAngle: 12, specificImpulse: 2000 };
  const limited = slagPropellantTimeline(settings, { ...options, recoveryPercent: 5 });
  const supplied = slagPropellantTimeline(settings, { ...options, recoveryPercent: 100 });
  assert.ok(limited.years.at(-1).cumulative.delivered > 0);
  assert.ok(limited.years.at(-1).cumulative.delivered < limited.years.at(-1).cumulative.plannedDelivery);
  assert.equal(supplied.years.at(-1).cumulative.delivered, supplied.years.at(-1).cumulative.plannedDelivery);
  assert.ok(supplied.completionYear > 0);
  assert.equal(supplied.completionYear, supplied.plannedCompletionYear);
  assert.ok(limited.completionYear === null || limited.completionYear > supplied.completionYear);
  for (const outcome of [zeroBurn, blocked, limited, supplied]) {
    for (const { annual, cumulative } of outcome.years) {
      for (const row of [annual, cumulative]) {
        assert.ok(row.harvested <= mercuryMass);
        assert.ok(row.delivered <= row.plannedDelivery && row.propellant <= row.availablePropellant);
        const balanced = row.delivered + row.undelivered + row.propellant + row.residualSlag;
        assert.ok(Math.abs(balanced - row.harvested) <= row.harvested * 1e-14);
      }
    }
  }
  assert.equal(limited.years.at(-1).cumulative.harvested, mercuryMass / 2);
  assert.throws(() => slagPropellantTimeline({}, { recoveryPercent: -1 }), RangeError);
  assert.throws(() => slagPropellantTimeline({}, { recoveryPercent: 101 }), RangeError);
});

test('local Mercury sunlight and received power bound the selected-year process demand', () => {
  const { years } = simulate();
  const { annual } = materialBottlenecks();
  const zero = mercuryProcessPower(years, 0, 100, 0);
  assert.equal(zero.intervalSeconds, 0);
  assert.equal(zero.availableJ, 0);
  assert.equal(zero.supportedFraction, 1);
  const first = mercuryProcessPower(years, 1);
  assert.equal(first.priorRadius, 2439700);
  assert.ok(Math.abs(first.solarCeilingW / 1.6986060217416883e17 - 1) < 1e-15);
  assert.ok(Math.abs(first.availableJ / 5.356723950164589e24 - 1) < 1e-15);
  assert.equal(first.shortfallJ, null);
  assert.equal(first.supportedFraction, null);

  const halfRemnant = [{ harvested: mercuryMass / 2 }, { harvested: mercuryMass }];
  const last = mercuryProcessPower(halfRemnant, 1);
  assert.ok(Math.abs(last.solarCeilingW / 1.0700547411352709e17 - 1) < 1e-15);
  assert.ok(last.solarCeilingW > 0);

  const energy = flowAtYear(annual, 1, { miningJoulesPerKg: 1e16, deliveryJoulesPerKg: 0 }).energy;
  const limited = mercuryProcessPower(years, 1, 0, energy.total);
  assert.ok(limited.shortfallJ > 0);
  assert.ok(limited.supportedFraction > 0 && limited.supportedFraction < 1);
  assert.equal(limited.shortfallJ + limited.availableJ, energy.total);
  const supplied = mercuryProcessPower(years, 1, 200, energy.total);
  assert.equal(supplied.beamedPowerW, 2e17);
  assert.equal(supplied.solarCeilingW, limited.solarCeilingW);
  assert.equal(supplied.shortfallJ, 0);
  assert.equal(supplied.supportedFraction, 1);
  assert.throws(() => mercuryProcessPower(years, -1), RangeError);
  assert.throws(() => mercuryProcessPower(years, 1, 1001), RangeError);
  assert.throws(() => mercuryProcessPower(years, 1, 0, Infinity), RangeError);
});

test('swarm energy allocation feeds Mercury with explicit end-to-end losses', () => {
  const radius = 57909;
  const { areaTarget } = orbitalEnvironment(radius);
  const rows = [{ harvested: 0, area: 0 }, { harvested: 1e9, area: areaTarget }, { harvested: 2e9, area: areaTarget * 2 }];
  const startup = swarmPowerTransfer(rows, 1, radius, 2, { allocationPercent: 100, efficiencyPercent: 100 });
  assert.equal(startup.startArea, 0);
  assert.equal(startup.receivedWatts, 0);

  const defaultTransfer = swarmPowerTransfer(rows, 2, radius, 2);
  const intercepted = 3.828e26 * 0.75;
  assert.equal(defaultTransfer.interceptedWatts, intercepted);
  assert.equal(defaultTransfer.allocatedWatts, 0);
  assert.equal(defaultTransfer.unallocatedWatts, intercepted);
  const partial = swarmPowerTransfer(rows, 2, radius, 2, { allocationPercent: 40, efficiencyPercent: 25 });
  assert.equal(partial.startArea, areaTarget);
  assert.equal(partial.allocatedWatts, intercepted * 0.4);
  assert.equal(partial.receivedWatts, intercepted * 0.1);
  assert.ok(Math.abs((partial.unallocatedWatts + partial.lossWatts + partial.receivedWatts) / intercepted - 1) < 1e-15);
  const noEfficiency = swarmPowerTransfer(rows, 2, radius, 2, { allocationPercent: 100, efficiencyPercent: 0 });
  assert.equal(noEfficiency.receivedWatts, 0);
  assert.equal(noEfficiency.lossWatts, intercepted);
  const full = swarmPowerTransfer(rows, 2, radius, 2, { allocationPercent: 100, efficiencyPercent: 100 });
  assert.equal(full.receivedWatts, intercepted);
  assert.equal(full.lossWatts, 0);

  const short = mercuryProcessPower(rows, 2, 200, 2e25);
  const supplied = mercuryProcessPower(rows, 2, 200, 2e25, partial.receivedWatts);
  assert.ok(short.shortfallJ > 0);
  assert.equal(supplied.shortfallJ, 0);
  assert.equal(supplied.beamedPowerW, short.beamedPowerW);
  assert.equal(supplied.swarmReceivedW, partial.receivedWatts);
  assert.throws(() => swarmPowerTransfer(rows, 2, radius, 2, { allocationPercent: -1 }), RangeError);
  assert.throws(() => swarmPowerTransfer(rows, 2, radius, 2, { efficiencyPercent: 101 }), RangeError);
});

test('assisted Mercury shipments trade surface propellant for ideal electrical work', () => {
  const rows = [{ harvested: 0 }, { harvested: mercuryMass / 2 }, { harvested: mercuryMass }];
  const options = { annualFilmMass: 125, radius: 57909, planeAngle: 0, specificImpulse: 350 };
  const rocket = mercuryLaunchAssistance(rows, 1, options);
  const partial = mercuryLaunchAssistance(rows, 1, { ...options, assistedPercent: 40 });
  const assisted = mercuryLaunchAssistance(rows, 1, { ...options, assistedPercent: 100 });
  assert.equal(rocket.wetStackMass, 125);
  assert.equal(rocket.idealWorkJ, 0);
  assert.equal(rocket.propellantSaved, 0);
  assert.ok(rocket.localRocketPropellant > 0);
  assert.equal(assisted.localRocketPropellant, 0);
  assert.equal(assisted.propellantSaved, rocket.localRocketPropellant);
  assert.ok(Math.abs(assisted.idealWorkJ - 125 * 9030562.897077508) < 1e-6);
  assert.equal(partial.assistedMass, 50);
  assert.equal(partial.propellantSaved, rocket.localRocketPropellant * 0.4);
  assert.ok(partial.localRocketPropellant < rocket.localRocketPropellant);
  assert.equal(partial.idealWorkJ, 50 * 9030562.897077508);
  assert.equal(partial.averagePowerW, partial.idealWorkJ / 31536000);

  const later = mercuryLaunchAssistance(rows, 2, { ...options, assistedPercent: 100 });
  assert.ok(Math.abs(later.idealWorkJ / assisted.idealWorkJ - 0.5 ** (2 / 3)) < 1e-15);
  const startup = mercuryLaunchAssistance(rows, 0, { ...options, assistedPercent: 100 });
  assert.equal(startup.idealWorkJ, 0);
  assert.equal(startup.averagePowerW, 0);
  assert.equal(startup.localRocketPropellant, 0);
  const depleted = mercuryLaunchAssistance([...rows, rows[2]], 3, { ...options, assistedPercent: 50 });
  assert.equal(depleted.idealWorkJ, 0);
  assert.equal(depleted.localRocketPropellant, 0);

  const orbitalOptions = { ...options, radius: 115818, planeAngle: 30, specificImpulse: 2000 };
  const pureRocket = mercuryLaunchAssistance(rows, 1, orbitalOptions);
  const withAssist = mercuryLaunchAssistance(rows, 1, { ...orbitalOptions, assistedPercent: 100 });
  assert.ok(pureRocket.downstreamPropellant > 0);
  assert.equal(withAssist.downstreamPropellant, pureRocket.downstreamPropellant);
  assert.equal(withAssist.wetStackMass, withAssist.dryMass + withAssist.downstreamPropellant);
  assert.throws(() => mercuryLaunchAssistance(rows, 1, { ...options, assistedPercent: 101 }), RangeError);
});

test('refining energy applies an output-based terrestrial proxy to the capped annual ore mass', () => {
  assert.deepEqual(refiningEnergyDemand(100, 25), {
    refinedMass: 25, intensityJPerKg: 82_260_000, refiningJ: 2_056_500_000, totalDemandJ: null
  });
  const combined = refiningEnergyDemand(100, 25, 22.85, 1500);
  assert.equal(combined.totalDemandJ, 2_056_501_500);
  assert.equal(refiningEnergyDemand(100, 0, 22.85, 1500).totalDemandJ, 1500);
  assert.equal(refiningEnergyDemand(100, 25, 0, 1500).totalDemandJ, 1500);

  const { years } = simulate();
  const { annual } = materialBottlenecks();
  const budget = mercuryProcessPower(years, 1);
  const nearBudget = budget.availableJ - 1e14;
  const ordinary = mercuryProcessPower(years, 1, 0, nearBudget);
  assert.equal(ordinary.shortfallJ, 0);
  const { totalDemandJ } = refiningEnergyDemand(annual[1].harvested, 50, 22.85, nearBudget);
  const inclusive = mercuryProcessPower(years, 1, 0, totalDemandJ);
  assert.ok(inclusive.shortfallJ > 0);
  assert.ok(inclusive.supportedFraction < 1);
  const { refined } = oreRefiningTimeline({}, 50).years[1].annual;
  assert.equal(refiningEnergyDemand(annual[1].harvested, 50).refinedMass, refined);
  assert.throws(() => refiningEnergyDemand(100, 25, -1), RangeError);
  assert.throws(() => refiningEnergyDemand(100, 101), RangeError);
});

test('propellant production adds once to the energy budget on allocated propellant mass', () => {
  assert.deepEqual(propellantProductionDemand(25), {
    propellantMass: 25, intensityKWhPerKg: 55, intensityJPerKg: 198_000_000,
    productionJ: 4_950_000_000, totalDemandJ: null
  });
  assert.equal(propellantProductionDemand(25, 55, 500).totalDemandJ, 4_950_000_500);
  assert.equal(propellantProductionDemand(0, 55, 500).totalDemandJ, 500);
  assert.equal(propellantProductionDemand(25, 0, 500).totalDemandJ, 500);

  const scenario = { ...defaults, usableMass: 50 };
  const { years } = simulate(scenario);
  const options = { usableOrePercent: 50, recoveryPercent: 25, planeAngle: 12, specificImpulse: 2000 };
  const budget = slagPropellantTimeline(scenario, options);
  const { annual } = budget.years.at(-1);
  const year = budget.depletionYear;
  assert.ok(annual.propellant > 0);
  const use = propellantProductionDemand(annual.propellant, 55, 0);
  assert.equal(use.productionJ, annual.propellant * 198_000_000);
  assert.ok(mercuryProcessPower(years, year, 0, use.totalDemandJ).shortfallJ > 0);
  assert.equal(mercuryProcessPower(years, year, 0, 0).shortfallJ, 0);
  const beforeAnyBurn = slagPropellantTimeline(scenario, { recoveryPercent: 100 });
  assert.equal(propellantProductionDemand(beforeAnyBurn.years.at(-1).annual.propellant).productionJ, 0);

  assert.throws(() => propellantProductionDemand(1, 201), RangeError);
  assert.throws(() => propellantProductionDemand(-1), RangeError);
  assert.throws(() => propellantProductionDemand(1, 55, -1), RangeError);
});

test('factory capital is a persistent stock paid from capped refined output', () => {
  const refining = oreRefiningTimeline({});
  const zero = factoryCapitalTimeline({}, undefined, 0);
  assert.deepEqual(zero.years.map(row => row.area), refining.years.map(row => row.area));
  assert.equal(zero.completionYear, refining.completionYear);

  const standard = factoryCapitalTimeline({});
  const oversized = factoryCapitalTimeline({ usableMass: 50 }, 7.1, 100);
  assert.ok(Math.abs(standard.seedCapital - 59_640_000) < 1e-7);
  const first = standard.years[1];
  const expectedTarget = refining.years[1].annual.refined * 0.84;
  assert.equal(first.requiredCapital, expectedTarget);
  assert.equal(first.annual.capital, expectedTarget - standard.seedCapital);
  assert.equal(first.unmetCapital, 0);
  assert.ok(first.annual.delivered < refining.years[1].annual.delivered);

  const unfunded = oversized.years[1];
  assert.equal(unfunded.annual.capital, unfunded.annual.refined);
  assert.equal(unfunded.annual.delivered, 0);
  assert.ok(unfunded.unmetCapital > 0);
  assert.equal(oversized.years.at(-1).cumulative.harvested, mercuryMass / 2);

  for (const timeline of [zero, standard, oversized]) {
    for (const [index, row] of timeline.years.entries()) {
      if (index > 0) assert.ok(row.installedCapital >= timeline.years[index - 1].installedCapital);
      assert.ok(row.annual.capital <= row.annual.refined);
      for (const split of [row.annual, row.cumulative]) {
        const sum = split.slag + split.capital + split.delivered + split.undelivered;
        assert.ok(Math.abs(sum - split.harvested) <= split.harvested * 1e-14);
      }
    }
  }
  assert.throws(() => factoryCapitalTimeline({}, 7.1, -1), RangeError);
});

test('surface plant mass reserves the remaining refined output once against installed power capacity', () => {
  const settings = { ...defaults, usableMass: 50 };
  const factory = factoryCapitalTimeline(settings, 50);
  const slag = slagPropellantTimeline(settings, { usableOrePercent: 50 });
  const { annual } = materialBottlenecks(settings);
  const options = { miningJoulesPerKg: 1e5, deliveryJoulesPerKg: 0, refiningIntensity: 0 };

  const missing = surfacePowerPlantTimeline(factory, annual, slag);
  assert.equal(missing.years[1].requiredMass, null);
  assert.equal(missing.years[1].annual.plant, 0);
  const zero = surfacePowerPlantTimeline(factory, annual, slag, { ...options, specificMass: 0 });
  assert.deepEqual(zero.years.map(row => row.area), factory.years.map(row => row.area));
  assert.equal(zero.completionYear, factory.completionYear);

  const funded = surfacePowerPlantTimeline(factory, annual, slag, options);
  const first = funded.years[1];
  assert.equal(funded.years[0].requiredMass, 0);
  assert.ok(first.annual.plant > 0);
  const expectedMass = annual[1].harvested * 1e5 / (31536000 * 1000) * 150;
  assert.ok(Math.abs(first.requiredMass - expectedMass) < expectedMass * 1e-15);
  assert.equal(first.annual.plant, first.requiredMass);
  assert.equal(first.unmetMass, 0);

  const unfunded = surfacePowerPlantTimeline(factory, annual, slag, { ...options, miningJoulesPerKg: 1e12 });
  assert.ok(unfunded.years[1].unmetMass > 0);
  assert.equal(unfunded.years[1].annual.plant, factory.years[1].annual.refined - factory.years[1].annual.capital);
  assert.equal(unfunded.years[1].annual.delivered, 0);
  assert.equal(unfunded.years.at(-1).cumulative.harvested, mercuryMass / 2);

  const overflow = surfacePowerPlantTimeline(factory, annual, slag, { ...options, miningJoulesPerKg: 1e290 });
  assert.ok(Number.isFinite(overflow.years[1].averageKW));
  assert.equal(overflow.years.at(-1).averageKW, null);
  assert.equal(overflow.years.at(-1).annual.plant, 0);

  for (const timeline of [missing, zero, funded, unfunded, overflow]) {
    for (const [index, row] of timeline.years.entries()) {
      if (index > 0) assert.ok(row.installedMass >= timeline.years[index - 1].installedMass);
      for (const split of [row.annual, row.cumulative]) {
        const sum = split.slag + split.capital + split.plant + split.delivered + split.undelivered;
        assert.ok(Math.abs(sum - split.harvested) <= split.harvested * 1e-14);
      }
    }
  }
});

test('launcher capital starts with assisted dispatch and carries partial funding after other reserves', () => {
  const flows = [
    { harvested: 0, refined: 0, slag: 0, capital: 0, plant: 0 },
    { harvested: 150, refined: 100, slag: 50, capital: 20, plant: 30 },
    { harvested: 80, refined: 60, slag: 20, capital: 10, plant: 20 },
    { harvested: 120, refined: 80, slag: 40, capital: 10, plant: 20 },
    { harvested: 0, refined: 0, slag: 0, capital: 0, plant: 0 }
  ];
  const sum = { ...flows[0] };
  const plant = {
    years: flows.map((annual, year) => {
      for (const key of Object.keys(sum)) sum[key] += annual[key];
      return { year, annual, cumulative: { ...sum } };
    }),
    areaTarget: 25, depletionYear: 4, deliveryFraction: 0.5, filmMassPerArea: 2
  };
  const dispatch = [{ delivered: 0 }, { delivered: 20 }, { delivered: 20 }, { delivered: 20 }, { delivered: 0 }];
  const options = { assistedPercent: 40, capitalMass: 70 };
  const funded = launcherCapitalTimeline(plant, dispatch, options);
  assert.equal(launcherCapitalRange.value, 250_000);
  assert.deepEqual(funded.years.map(row => row.target), [0, 70, 70, 70, 70]);
  assert.deepEqual(funded.years.map(row => row.annual.launcher), [0, 50, 20, 0, 0]);
  assert.deepEqual(funded.years.map(row => row.installedMass), [0, 50, 70, 70, 70]);
  assert.deepEqual(funded.years.map(row => row.unmetMass), [0, 20, 0, 0, 0]);
  assert.deepEqual(funded.years.map(row => row.annual.delivered), [0, 0, 5, 25, 0]);
  assert.equal(funded.completionYear, null);
  assert.equal(funded.depletionYear, 4);
  for (const row of funded.years) {
    for (const split of [row.annual, row.cumulative]) {
      assert.equal(split.harvested, split.slag + split.capital + split.plant + split.launcher +
        split.delivered + split.undelivered);
    }
  }

  const disabled = launcherCapitalTimeline(plant, dispatch);
  const zero = launcherCapitalTimeline(plant, dispatch, { ...options, capitalMass: 0 });
  const noDispatch = launcherCapitalTimeline(plant, dispatch.map(() => ({ delivered: 0 })), options);
  assert.deepEqual(disabled.years, zero.years);
  assert.deepEqual(disabled.years, noDispatch.years);
  assert.deepEqual(disabled.years.map(row => row.annual.delivered), [0, 25, 15, 25, 0]);
  assert.equal(disabled.completionYear, 3);
  assert.throws(() => launcherCapitalTimeline(plant, dispatch, { ...options, capitalMass: -1 }), RangeError);
  assert.throws(() => launcherCapitalTimeline(plant, dispatch, { ...options, assistedPercent: 101 }), RangeError);
  assert.throws(() => launcherCapitalTimeline(plant, [], options), RangeError);
});

test('launcher zero capital exactly reproduces the surface power material trajectory', () => {
  const settings = { ...defaults, usableMass: 50 };
  const factory = factoryCapitalTimeline(settings);
  const slag = slagPropellantTimeline(settings);
  const { annual } = materialBottlenecks(settings);
  const plant = surfacePowerPlantTimeline(factory, annual, slag, { miningJoulesPerKg: 1e5, deliveryJoulesPerKg: 0 });
  const zero = launcherCapitalTimeline(plant, annual, { assistedPercent: 97, capitalMass: 0 });
  const launcher = launcherCapitalTimeline(plant, annual, { assistedPercent: 97 });
  assert.deepEqual(zero.years.map(row => row.area), plant.years.map(row => row.area));
  assert.equal(zero.completionYear, plant.completionYear);
  assert.equal(launcher.depletionYear, plant.depletionYear);
  assert.equal(launcher.years.at(-1).cumulative.harvested, mercuryMass / 2);
  assert.equal(launcher.years.at(-1).installedMass, launcherCapitalRange.value);
  assert.equal(launcher.years[1].annual.launcher, launcherCapitalRange.value);
  assert.equal(launcher.years[1].annual.delivered, plant.years[1].annual.delivered - 150_000);
});

test('equipment cohorts retire at their exact lifetime and repeat after replacement', () => {
  const available = [0, 0, 4, 6, 2, 10, 0];
  const totals = { harvested: 0, refined: 0, slag: 0, capital: 0, plant: 0, launcher: 0 };
  const launcher = {
    years: available.map((remaining, year) => {
      const growth = year === 1 ? 1 : 0;
      const refined = remaining + 3 * growth;
      const annual = { harvested: refined * 2, refined, slag: refined, capital: growth, plant: growth, launcher: growth };
      for (const key of Object.keys(totals)) totals[key] += annual[key];
      return { year, annual, cumulative: { ...totals } };
    }),
    areaTarget: 5, depletionYear: 6, deliveryFraction: 0.5, filmMassPerArea: 1
  };

  assert.equal(capitalLifetimeRange.value, 10);
  const budget = capitalLifetimeTimeline(launcher, 10, 2);
  assert.deepEqual(budget.years.map(row => row.retired), [0, 0, 10, 3, 4, 6, 2]);
  assert.deepEqual(budget.years.map(row => row.commissioned), [10, 3, 4, 6, 2, 10, 0]);
  assert.deepEqual(budget.years.map(row => row.annual.replacement), available);
  assert.deepEqual(budget.years.map(row => row.backlog), [0, 0, 6, 3, 5, 1, 3]);
  assert.deepEqual(budget.years.map(row => row.activeMass), [10, 13, 7, 10, 8, 12, 10]);
  assert.equal(budget.depletionYear, 6);
  assert.equal(budget.completionYear, null);
  for (const { annual, cumulative } of budget.years) {
    for (const mass of [annual, cumulative]) {
      assert.equal(mass.harvested, mass.slag + mass.capital + mass.plant + mass.launcher + mass.replacement +
        mass.delivered + mass.undelivered);
    }
  }
  const disabled = capitalLifetimeTimeline(launcher, 10, 0);
  assert.ok(disabled.years.every(row => row.retired === 0 && row.annual.replacement === 0 && row.backlog === 0));
  assert.deepEqual(disabled.years.map(row => row.activeMass), [10, 13, 13, 13, 13, 13, 13]);
  assert.equal(disabled.completionYear, 3);
  const fullyFunded = capitalLifetimeTimeline(launcher, 4, 2);
  assert.deepEqual(fullyFunded.years.slice(2, 4).map(row => row.annual.replacement), [4, 3]);
  assert.deepEqual(fullyFunded.years.slice(2, 4).map(row => row.backlog), [0, 0]);
  assert.throws(() => capitalLifetimeTimeline(launcher, 10, 1.5), RangeError);
  assert.throws(() => capitalLifetimeTimeline(launcher, -1), RangeError);

  const partial = capitalLifetimeTimeline(launcher, 10, 2, 50);
  assert.deepEqual(partial.years.map(row => row.retired), [0, 0, 10, 3, 9, 4, 6.5]);
  assert.deepEqual(partial.years.map(row => row.annual.replacement), [0, 0, 4, 2.5, 2, 4.5, 0]);
  assert.deepEqual(partial.years.map(row => row.backlog), [0, 0, 1, 0, 2.5, 0, 3.25]);
  assert.deepEqual(partial.years[2].recovery, { retired: 10, recovered: 5, residue: 5 });
  assert.equal(partial.years[2].installedReplacement, 9);
  assert.equal(partial.years[2].commissioned, 9);

  const full = capitalLifetimeTimeline(launcher, 10, 2, 100);
  assert.deepEqual(full.years.map(row => row.retired), [0, 0, 10, 3, 10, 3, 10]);
  assert.ok(full.years.every(row => row.backlog === 0 && row.annual.replacement === 0 && row.recovery.residue === 0));
  assert.deepEqual(full.years.map(row => row.area), disabled.years.map(row => row.area));

  for (const timeline of [budget, partial, full]) {
    for (const { recovery, cumulativeRecovery, annual, cumulative } of timeline.years) {
      for (const material of [recovery, cumulativeRecovery]) assert.equal(material.recovered + material.residue, material.retired);
      for (const mass of [annual, cumulative]) {
        assert.equal(mass.harvested, mass.slag + mass.capital + mass.plant + mass.launcher + mass.replacement +
          mass.delivered + mass.undelivered);
      }
    }
  }
});

test('the zero-lifetime toggle reproduces the existing equipment budget for a Mercury scenario', () => {
  const settings = { ...defaults, usableMass: 50 };
  const factory = factoryCapitalTimeline(settings);
  const slag = slagPropellantTimeline(settings);
  const { annual } = materialBottlenecks(settings);
  const plant = surfacePowerPlantTimeline(factory, annual, slag, { miningJoulesPerKg: 1e5, deliveryJoulesPerKg: 0 });
  const launcher = launcherCapitalTimeline(plant, annual, { assistedPercent: 30 });
  const unaged = capitalLifetimeTimeline(launcher, factory.seedCapital, 0);
  const aged = capitalLifetimeTimeline(launcher, factory.seedCapital);
  assert.deepEqual(unaged.years.map(row => row.area), launcher.years.map(row => row.area));
  assert.equal(unaged.completionYear, launcher.completionYear);
  assert.equal(aged.years[10].retired, factory.seedCapital);
  assert.ok(aged.years[10].annual.replacement > 0);
  assert.equal(aged.years.at(-1).cumulative.harvested, mercuryMass / 2);
  assert.equal(aged.depletionYear, launcher.depletionYear);
});

test('capital recycling offsets only virgin replacement in a constrained Mercury scenario', () => {
  const settings = { ...defaults, usableMass: 50 };
  const factory = factoryCapitalTimeline(settings, 50);
  const slag = slagPropellantTimeline(settings, { usableOrePercent: 50 });
  const { annual } = materialBottlenecks(settings);
  const plant = surfacePowerPlantTimeline(factory, annual, slag, { miningJoulesPerKg: 1e12, deliveryJoulesPerKg: 0 });
  const launcher = launcherCapitalTimeline(plant, annual, { assistedPercent: 50 });
  const life = 1;
  const recoveryPercent = capitalRecoveryRange.value;
  const budget = capitalLifetimeTimeline(launcher, factory.seedCapital, life, recoveryPercent);
  const first = budget.years[1];
  assert.equal(recoveryPercent, 90);
  assert.equal(first.retired, 420_000_000);
  assert.equal(first.recovery.recovered, 378_000_000);
  assert.equal(first.recovery.residue, 42_000_000);
  assert.equal(first.annual.replacement, 0);
  assert.equal(first.installedReplacement, 378_000_000);
  assert.equal(first.backlog, 42_000_000);
  assert.equal(first.annual.delivered, 0);
  assert.equal(budget.years.at(-1).cumulative.harvested, mercuryMass / 2);
  assert.equal(budget.depletionYear, launcher.depletionYear);
  const inactive = capitalLifetimeTimeline(launcher, factory.seedCapital, 0, 100);
  assert.deepEqual(inactive.years.map(row => row.area), launcher.years.map(row => row.area));
  assert.ok(inactive.years.every(row => row.recovery.recovered === 0));
  assert.throws(() => capitalLifetimeTimeline(launcher, factory.seedCapital, life, 101), RangeError);
});

test('recycling energy uses recovered output and leaves absent underlying demand unavailable', () => {
  const { value: intensity } = capitalRecyclingEnergyRange;
  const jPerTon = 3.96e9 + 0.102 * 3.6e9;
  assert.equal(intensity, jPerTon / 1000 / 3.6e6);
  const incomplete = capitalRecyclingDemand(25);
  assert.equal(incomplete.intensityJPerKg, jPerTon / 1000);
  assert.equal(incomplete.recyclingJ, 108_180_000);
  assert.equal(incomplete.totalDemandJ, null);
  assert.equal(capitalRecyclingDemand(25, intensity, 100).totalDemandJ, 108_180_100);
  assert.equal(capitalRecyclingDemand(0, intensity, 100).totalDemandJ, 100);
  assert.equal(capitalRecyclingDemand(25, 0, 100).totalDemandJ, 100);
  assert.throws(() => capitalRecyclingDemand(-1), RangeError);
  assert.throws(() => capitalRecyclingDemand(25, -1), RangeError);
  assert.throws(() => capitalRecyclingDemand(25, intensity, Infinity), RangeError);
  assert.throws(() => capitalRecyclingDemand(Number.MAX_VALUE), RangeError);
});

test('recycling can exceed the power ceiling without changing material accounting', () => {
  const settings = { ...defaults, usableMass: 50 };
  const factory = factoryCapitalTimeline(settings, 50);
  const slag = slagPropellantTimeline(settings, { usableOrePercent: 50 });
  const { annual } = materialBottlenecks(settings);
  const plant = surfacePowerPlantTimeline(factory, annual, slag);
  const launcher = launcherCapitalTimeline(plant, annual, { assistedPercent: 40 });
  const capital = capitalLifetimeTimeline(launcher, factory.seedCapital, 1, 90);
  const recoveredMass = capital.years[1].recovery.recovered;
  const model = simulate(settings);
  const { availableJ } = mercuryProcessPower(model.years, 1);
  const baseline = availableJ - 1e15;
  const recycling = capitalRecyclingDemand(recoveredMass, undefined, baseline);
  const before = mercuryProcessPower(model.years, 1, 0, baseline);
  const after = mercuryProcessPower(model.years, 1, 0, recycling.totalDemandJ);
  assert.equal(recoveredMass, 378_000_000);
  assert.equal(recycling.recyclingJ, 1_635_681_600_000_000);
  assert.equal(before.shortfallJ, 0);
  assert.ok(after.shortfallJ > 0 && after.supportedFraction < 1);
  assert.equal(after.availableJ, before.availableJ);
  assert.equal(capital.years[1].recovery.recovered, recoveredMass);
  assert.equal(capital.depletionYear, model.years.at(-1).year);
  assert.equal(capital.years.at(-1).cumulative.harvested, mercuryMass / 2);
});

test('collector recycling partitions retired and virgin film without adding to nominal deliveries', () => {
  const settings = { ...defaults, doubling: 1, efficiency: 100, thickness: 1, density: 500, usableMass: 1 };
  const options = { lossPercent: 100, operatingYears: 2 };
  const none = replacementTimeline(settings, options);
  const partial = replacementTimeline(settings, { ...options, recoveryPercent: 50 });
  const full = replacementTimeline(settings, { ...options, recoveryPercent: 100 });
  const zeroLoss = replacementTimeline(settings, { ...options, lossPercent: 0, recoveryPercent: 90.8 });
  const original = simulate(settings);
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  const firstKg = 1e9 / Math.log(2);
  assert.equal(collectorRecoveryRange.value, 90.8);
  assert.deepEqual(none, replacementTimeline(settings, { ...options, recoveryPercent: 0 }));
  close(partial.years[2].recoveredKg, firstKg / 2);
  close(partial.years[2].replacementKg, firstKg / 2);
  close(partial.years[2].expansionKg, firstKg * 1.5);
  close(partial.years[2].activeArea, firstKg * 2.5 / partial.filmMassPerArea);
  for (const timeline of [none, partial, full, zeroLoss]) {
    for (const row of timeline.years) {
      close(row.recoveredKg + row.unrecoveredKg, row.replacementNeedKg);
      close(row.replacementKg + row.expansionKg, row.deliveredKg);
      close(row.recoveredKg + row.replacementKg + row.unfundedKg, row.replacementNeedKg);
      assert.ok(row.activeArea <= row.grossArea * (1 + 1e-14));
      assert.equal(row.deliveredKg, none.years[row.year].deliveredKg);
    }
  }
  assert.deepEqual(full.years.slice(0, -2).map(row => row.activeArea), original.years.map(row => row.area));
  assert.equal(full.completionYear, original.completionYear);
  assert.ok(zeroLoss.years.every(row => row.recoveredKg === 0));
  const postDepletion = partial.years[partial.depletionYear + 1];
  assert.equal(postDepletion.deliveredKg, 0);
  assert.equal(postDepletion.replacementKg, 0);
  assert.ok(postDepletion.recoveredKg > 0 && postDepletion.unfundedKg > 0);
  close(postDepletion.activeArea, postDepletion.previousArea / 2);
  assert.equal(full.years.at(-1).activeArea, original.years.at(-1).area);
  assert.equal(full.years.at(-1).unfundedKg, 0);
  assert.throws(() => replacementTimeline(settings, { recoveryPercent: 101 }), RangeError);
});

test('orbital recycling energy reserves the Mercury share and draws only remaining swarm energy', () => {
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  const radius = 57909;
  const year = 1;
  const row = { year, previousArea: 3, recoveredKg: 25 };
  const open = collectorRecyclingEnergy(row, radius);
  assert.equal(collectorEnergyRange.value, Math.round(113.55 / 908 * 1000) / 1000);
  assert.equal(open.intervalSeconds, 31_536_000);
  assert.equal(open.intensityJPerKg, 450_000);
  assert.equal(open.demandJ, 11_250_000);
  close(open.interceptedJ, 3 * orbitalEnvironment(radius).incidentIrradiance * modeledYearSeconds);
  assert.equal(open.drawJ, 11_250_000);
  assert.equal(open.shortfallJ, 0);

  const limited = collectorRecyclingEnergy(row, radius, { allocationPercent: 99.999 });
  assert.ok(limited.drawJ > 0 && limited.drawJ < limited.demandJ);
  assert.ok(limited.shortfallJ > 0 && limited.remainingJ === 0);
  const allToMercury = collectorRecyclingEnergy(row, radius, { allocationPercent: 100 });
  assert.equal(allToMercury.drawJ, 0);
  assert.equal(allToMercury.shortfallJ, 11_250_000);
  const startup = collectorRecyclingEnergy({ year: 0, previousArea: 0, recoveredKg: 0 }, radius);
  assert.equal(startup.intervalSeconds, 0);
  assert.equal(startup.interceptedJ, 0);
  assert.equal(startup.demandJ, 0);
  const free = collectorRecyclingEnergy(row, radius, { intensityKWhPerKg: 0 });
  const noRecovery = collectorRecyclingEnergy({ ...row, recoveredKg: 0 }, radius);
  assert.equal(free.drawJ, 0);
  assert.equal(noRecovery.drawJ, 0);
  for (const sample of [open, limited, allToMercury, startup, free, noRecovery]) {
    close(sample.mercuryJ + sample.drawJ + sample.remainingJ, sample.interceptedJ);
    close(sample.drawJ + sample.shortfallJ, sample.demandJ);
  }
  assert.throws(() => collectorRecyclingEnergy(row, radius, { allocationPercent: 101 }), RangeError);
});

test('orbital recycling uses the opening active collectors, including after depletion', () => {
  const settings = { ...defaults, usableMass: 1 };
  const timeline = replacementTimeline(settings, { lossPercent: 25, recoveryPercent: 50, operatingYears: 1 });
  const row = timeline.years.at(-1);
  const first = collectorRecyclingEnergy(row, settings.radius, { allocationPercent: 20 });
  const twoShells = collectorRecyclingEnergy(row, settings.radius, { allocationPercent: 20, shellCount: 2 });
  assert.ok(row.year > timeline.depletionYear && row.deliveredKg === 0 && row.recoveredKg > 0);
  assert.equal(first.interceptedWatts, shellShading(settings.radius, row.previousArea).interceptedWatts);
  assert.ok(twoShells.interceptedWatts < first.interceptedWatts);
  assert.equal(first.demandJ, row.recoveredKg * 450_000);
  assert.equal(first.mercuryJ, first.interceptedJ * 0.20);
});

test('orbital recycling plant capital uses virgin expansion stock and is funded once', () => {
  const settings = { ...defaults, doubling: 1, efficiency: 100, thickness: 1, density: 500, usableMass: 1 };
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  const options = { lossPercent: 100, recoveryPercent: 100, operatingYears: 1 };
  const baseline = replacementTimeline(settings, options);
  const reference = replacementTimeline(settings, { ...options, plantCapitalKg: orbitalPlantCapitalRange.value });
  const deferred = replacementTimeline(settings, { ...options, plantCapitalKg: 10_000_000_000 });
  assert.equal(orbitalPlantCapitalRange.value, 150);
  assert.deepEqual(reference.years.slice(0, 4).map(row => row.capitalTargetKg), [0, 0, 150, 150]);
  assert.deepEqual(reference.years.slice(0, 4).map(row => row.newPlantKg), [0, 0, 150, 0]);
  assert.equal(reference.years[2].installedPlantKg, 150);
  assert.equal(reference.years[2].unfundedPlantKg, 0);
  close(reference.years[2].expansionKg, baseline.years[2].expansionKg - 150);
  assert.equal(deferred.years[2].newPlantKg, deferred.years[2].deliveredKg);
  assert.ok(deferred.years[2].unfundedPlantKg > 0 && deferred.years[3].unfundedPlantKg > 0);
  assert.equal(deferred.years[4].unfundedPlantKg, 0);
  assert.equal(deferred.years[4].installedPlantKg, 10_000_000_000);
  assert.equal(deferred.years[5].newPlantKg, 0);
  for (const timeline of [reference, deferred]) {
    for (const row of timeline.years) {
      close(row.replacementKg + row.newPlantKg + row.expansionKg, row.deliveredKg);
      close(row.recoveredKg + row.unrecoveredKg, row.replacementNeedKg);
      close(row.activeArea, row.grossArea - row.installedPlantKg / timeline.filmMassPerArea);
      assert.equal(row.deliveredKg, baseline.years[row.year].deliveredKg);
    }
    assert.equal(timeline.depletionYear, baseline.depletionYear);
    assert.equal(timeline.years.at(-1).newPlantKg, 0);
  }

  const noRecovery = replacementTimeline(settings, { ...options, recoveryPercent: 0, plantCapitalKg: 150 });
  assert.ok(noRecovery.years.every(row => row.capitalTargetKg === 0 && row.newPlantKg === 0));
  const partialRecovery = replacementTimeline(settings, { ...options, recoveryPercent: 50, plantCapitalKg: 150 });
  const firstKg = 1e9 / Math.log(2);
  close(partialRecovery.years[2].replacementKg, firstKg * 0.5);
  close(partialRecovery.years[2].expansionKg, firstKg * 1.5 - 150);
  assert.equal(partialRecovery.years[2].newPlantKg, 150);
  assert.throws(() => replacementTimeline(settings, { plantCapitalKg: -1 }), RangeError);
});

test('rectenna reserves remaining refined mass only when power is received', () => {
  const rows = [
    { harvested: 0, refined: 0, slag: 0, capital: 0, plant: 0, launcher: 0, replacement: 0 },
    { harvested: 14, refined: 10, slag: 4, capital: 3, plant: 2, launcher: 2, replacement: 1 },
    { harvested: 17, refined: 14, slag: 3, capital: 3, plant: 2, launcher: 1, replacement: 1 },
    { harvested: 4, refined: 3, slag: 1, capital: 0, plant: 0, launcher: 0, replacement: 0 }
  ];
  const totals = { ...rows[0] };
  const equipment = {
    years: rows.map((annual, year) => {
      for (const key of Object.keys(annual)) totals[key] += annual[key];
      return { year, annual, cumulative: { ...totals } };
    }),
    areaTarget: 3, depletionYear: 3, deliveryFraction: 0.5, filmMassPerArea: 1
  };
  const radius = 57909;
  const orbitalYears = rows.map(() => ({ area: 0 }));
  const budget = rectennaCapitalTimeline(equipment, orbitalYears, radius, { beamedPowerPW: 4e-12 });
  assert.equal(rectennaCapitalRange.value, 1);
  assert.deepEqual(budget.years.map(row => row.receivedKW), [0, 4, 4, 4]);
  assert.deepEqual(budget.years.map(row => row.annual.receiver), [0, 2, 2, 0]);
  assert.deepEqual(budget.years.map(row => row.installedMass), [0, 2, 4, 4]);
  assert.deepEqual(budget.years.map(row => row.unmetMass), [0, 2, 0, 0]);
  assert.deepEqual(budget.years.map(row => row.annual.delivered), [0, 0, 2.5, 1.5]);
  for (const row of budget.years) {
    for (const { harvested, slag, capital, plant, launcher, replacement, receiver, delivered, undelivered } of [row.annual, row.cumulative]) {
      assert.equal(harvested, slag + capital + plant + launcher + replacement + receiver + delivered + undelivered);
    }
  }
  const noPower = rectennaCapitalTimeline(equipment, orbitalYears, radius);
  const noMass = rectennaCapitalTimeline(equipment, orbitalYears, radius, { beamedPowerPW: 4e-12, specificMass: 0 });
  assert.deepEqual(noPower.years.map(row => row.annual), noMass.years.map(row => row.annual));
  assert.deepEqual(noPower.years.map(row => row.annual.delivered), [0, 1, 3.5, 1.5]);
  assert.throws(() => rectennaCapitalTimeline(equipment, orbitalYears, radius, { specificMass: 11 }), RangeError);
});

test('rectenna received power combines prescribed beam and delivered swarm inputs', () => {
  const settings = { ...defaults, usableMass: 50 };
  const factory = factoryCapitalTimeline(settings, 50);
  const slag = slagPropellantTimeline(settings, { usableOrePercent: 50 });
  const { annual } = materialBottlenecks(settings);
  const plant = surfacePowerPlantTimeline(factory, annual, slag);
  const launcher = launcherCapitalTimeline(plant, annual);
  const equipment = capitalLifetimeTimeline(launcher, factory.seedCapital);
  const { years } = simulate(settings);
  const options = { beamedPowerPW: 1, allocationPercent: 20, efficiencyPercent: 50 };
  const timeline = rectennaCapitalTimeline(equipment, years, settings.radius, options);
  const row = timeline.years[2];
  const expectedSwarmW = shellShading(settings.radius, years[1].area).interceptedWatts * 0.2 * 0.5;
  assert.equal(row.swarmWatts, expectedSwarmW);
  const wattsPerPetawatt = 1e15;
  assert.equal(row.independentWatts, wattsPerPetawatt);
  assert.equal(row.receivedKW, (wattsPerPetawatt + expectedSwarmW) / 1000);
  assert.equal(row.requiredMass, row.receivedKW);
  assert.ok(row.unmetMass > 0);
  assert.equal(timeline.depletionYear, equipment.depletionYear);
  assert.equal(timeline.years.at(-1).cumulative.harvested, mercuryMass / 2);
  const zero = rectennaCapitalTimeline(equipment, years, settings.radius, { ...options, specificMass: 0 });
  assert.deepEqual(zero.years.map(row => row.area), equipment.years.map(row => row.area));
});

test('transmitter reserve uses allocated input power and only undedicated virgin film', () => {
  const settings = { ...defaults, usableMass: 50 };
  const options = { lossPercent: 10, recoveryPercent: 100, plantCapitalKg: 150, operatingYears: 2 };
  const nominal = replacementTimeline(settings, options);
  const noAllocation = replacementTimeline(settings, { ...options, transmitterSpecificMass: 0.76 });
  const noMass = replacementTimeline(settings, { ...options, allocationPercent: 1 });
  assert.equal(transmitterMassRange.value, Math.round(6.02e6 / 7.9e6 * 100) / 100);
  assert.deepEqual(noAllocation.years, nominal.years);
  const noRecovery = { ...options, recoveryPercent: 0 };
  assert.deepEqual(replacementTimeline(settings, { ...noRecovery, transmitterSpecificMass: 0.76 }).years,
    replacementTimeline(settings, noRecovery).years);
  assert.deepEqual(noMass.years.map(row => row.activeArea), nominal.years.map(row => row.activeArea));

  const funded = replacementTimeline(settings, { ...options, allocationPercent: 1, transmitterSpecificMass: 0.001 });
  const binding = replacementTimeline(settings, { ...options, allocationPercent: 100, transmitterSpecificMass: 0.76 });
  for (const timeline of [funded, binding]) {
    assert.equal(timeline.years[0].allocatedKW, 0);
    assert.equal(timeline.years[1].newTransmitterKg, 0);
    for (const row of timeline.years) {
      const { deliveredKg, replacementKg, newPlantKg, newTransmitterKg, expansionKg, activeArea, grossArea } = row;
      assert.ok(Math.abs(replacementKg + newPlantKg + newTransmitterKg + expansionKg - deliveredKg) <= deliveredKg * 1e-14);
      assert.ok(row.installedTransmitterKg >= row.openingTransmitterKg);
      assert.equal(activeArea, grossArea - (row.installedPlantKg + row.installedTransmitterKg) / timeline.filmMassPerArea);
      assert.equal(deliveredKg, nominal.years[row.year].deliveredKg);
    }
    assert.equal(timeline.years.at(-1).deliveredKg, 0);
    assert.equal(timeline.years.at(-1).newTransmitterKg, 0);
  }
  const row = funded.years[2];
  assert.equal(row.allocatedKW, shellShading(settings.radius, row.previousArea).interceptedWatts * 0.01 / 1000);
  assert.equal(row.transmitterTargetKg, row.allocatedKW * 0.001);
  assert.equal(row.newTransmitterKg, row.transmitterTargetKg);
  assert.equal(row.unfundedTransmitterKg, 0);
  assert.equal(binding.years[2].expansionKg, 0);
  assert.ok(binding.years[2].unfundedTransmitterKg > 0);
  assert.throws(() => replacementTimeline(settings, { transmitterSpecificMass: -1 }), RangeError);
});

test('radiator stock uses heat-equivalent annual energy and only the remaining refined material', () => {
  const amounts = [
    { harvested: 0, refined: 0, slag: 0, capital: 0, plant: 0, launcher: 0, replacement: 0, receiver: 0 },
    { harvested: 14, refined: 10, slag: 4, capital: 2, plant: 2, launcher: 1, replacement: 1, receiver: 2 },
    { harvested: 14, refined: 10, slag: 4, capital: 1, plant: 1, launcher: 1, replacement: 1, receiver: 1 },
    { harvested: 3, refined: 2, slag: 1, capital: 0, plant: 0, launcher: 0, replacement: 0, receiver: 0 }
  ];
  const totals = { ...amounts[0] };
  const receiver = {
    years: amounts.map((annual, year) => {
      for (const key of Object.keys(annual)) totals[key] += annual[key];
      return { year, annual, cumulative: { ...totals } };
    }),
    areaTarget: 3, depletionYear: 3, deliveryFraction: 0.5, filmMassPerArea: 1
  };
  const annualKW = 31_536_000_000;
  const recyclingJ = 25 * 4_327_200;
  const power = { years: [0, annualKW, annualKW - recyclingJ, null].map(demandJ => ({ demandJ })) };
  const equipment = { years: [0, 0, 25, 0].map(recovered => ({ recovery: { recovered } })) };
  const radiator = radiatorCapitalTimeline(receiver, power, equipment);
  assert.equal(radiatorCapitalRange.value, 3.9);
  assert.deepEqual(radiator.years.map(row => row.thermalKW), [0, 1, 1, null]);
  assert.deepEqual(radiator.years.map(row => row.requiredMass), [0, 3.9, 3.9, null]);
  assert.deepEqual(radiator.years.map(row => row.annual.radiator), [0, 2, 1.9, 0]);
  assert.deepEqual(radiator.years.map(row => row.installedMass), [0, 2, 3.9, 3.9]);
  assert.deepEqual(radiator.years.map(row => row.unmetMass), [0, 1.9, 0, null]);
  for (const row of radiator.years) {
    for (const { harvested, slag, capital, plant, launcher, replacement, receiver, radiator, delivered, undelivered } of [row.annual, row.cumulative]) {
      assert.ok(Math.abs(harvested - (slag + capital + plant + launcher + replacement + receiver + radiator + delivered +
        undelivered)) <= harvested * 1e-14);
    }
  }
  const zero = radiatorCapitalTimeline(receiver, power, equipment, { specificMass: 0 });
  assert.deepEqual(zero.years.map(row => row.annual.delivered), [0, 1, 2.5, 1]);
  assert.throws(() => radiatorCapitalTimeline(receiver, power, equipment, { specificMass: -1 }), RangeError);
});

test('radiator demand matches the existing annual process demand without modifying the scenario', () => {
  const scenario = { ...defaults, usableMass: 50 };
  const factory = factoryCapitalTimeline(scenario, 50);
  const slag = slagPropellantTimeline(scenario, { usableOrePercent: 50 });
  const { annual } = materialBottlenecks(scenario);
  const plant = surfacePowerPlantTimeline(factory, annual, slag, { miningJoulesPerKg: 1e5, deliveryJoulesPerKg: 0,
    refiningIntensity: 0, propellantProductionIntensity: 0 });
  const launcher = launcherCapitalTimeline(plant, annual);
  const equipment = capitalLifetimeTimeline(launcher, factory.seedCapital, 1, 90);
  const { years } = simulate(scenario);
  const receiver = rectennaCapitalTimeline(equipment, years, scenario.radius);
  const radiator = radiatorCapitalTimeline(receiver, plant, equipment);
  const zero = radiatorCapitalTimeline(receiver, plant, equipment, { specificMass: 0 });
  const first = radiator.years[1];
  assert.equal(first.heatJ, plant.years[1].demandJ + 378_000_000 * 4_327_200);
  assert.equal(first.thermalKW, first.heatJ / (31_536_000 * 1000));
  assert.equal(first.requiredMass, first.thermalKW * 3.9);
  assert.ok(first.annual.radiator > 0);
  assert.equal(radiator.depletionYear, receiver.depletionYear);
  assert.equal(radiator.years.at(-1).cumulative.harvested, mercuryMass / 2);
  assert.deepEqual(zero.years.map(row => row.area), receiver.years.map(row => row.area));
});

test('collector support consumes only the expansion package and contributes no collecting area', () => {
  const settings = { usableMass: 50 };
  const options = {
    lossPercent: 10, recoveryPercent: 50, operatingYears: 2, plantCapitalKg: 150,
    allocationPercent: 1, transmitterSpecificMass: 0.001
  };
  const zero = replacementTimeline(settings, options);
  assert.deepEqual(replacementTimeline(settings, { ...options, busPercent: 0 }), zero);
  assert.equal(collectorBusRange.value, Math.round((7679 + 2214) / 20842 * 1000) / 10);
  const partial = replacementTimeline(settings, { ...options, busPercent: collectorBusRange.value });
  const full = replacementTimeline(settings, { ...options, busPercent: 100 });
  const first = partial.years[1];
  const expectedDelivery = 1e9 * (2 ** 0.1 - 1) / (Math.log(2) / 10) * 0.6;
  const near = (actual, expected) => {
    assert.ok(Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-12, `${actual} vs ${expected}`);
  };
  near(first.deliveredKg, expectedDelivery);
  near(first.supportKg, expectedDelivery * 0.475);
  near(first.expansionKg, expectedDelivery * 0.525);
  near(first.activeArea, first.expansionKg / partial.filmMassPerArea);
  const next = partial.years[2];
  assert.ok(next.replacementKg > 0);
  assert.equal(next.newPlantKg, 150);
  assert.ok(next.newTransmitterKg > 0);
  near(next.supportKg, (next.deliveredKg - next.replacementKg - 150 - next.newTransmitterKg) * 0.475);
  near(next.activeArea, next.previousArea - next.lostArea +
    (next.replacementKg + next.recoveredKg + next.expansionKg) / partial.filmMassPerArea);
  assert.ok(full.years.every(row => row.expansionKg === 0 && row.activeArea === 0));
  assert.equal(full.completionYear, null);

  const capped = simulate({ ...defaults, ...settings });
  for (const timeline of [zero, partial, full]) {
    const running = { delivered: 0, replacement: 0, plant: 0, transmitter: 0, stationkeeping: 0, thruster: 0, support: 0, expansion: 0 };
    for (const row of timeline.years) {
      const { deliveredKg, replacementKg, newPlantKg, newTransmitterKg, supportKg, expansionKg } = row;
      near(replacementKg + newPlantKg + newTransmitterKg + supportKg + expansionKg, deliveredKg);
      running.delivered += deliveredKg;
      running.replacement += replacementKg;
      running.plant += newPlantKg;
      running.transmitter += newTransmitterKg;
      running.support += supportKg;
      running.expansion += expansionKg;
      assert.deepEqual(row.cumulative, running);
      near(running.replacement + running.plant + running.transmitter + running.support + running.expansion, running.delivered);
      assert.equal(deliveredKg, zero.years[row.year].deliveredKg);
      assert.ok(row.activeArea <= row.grossArea);
    }
    near(timeline.years.at(-1).cumulative.delivered, capped.years.at(-1).launched);
    assert.equal(capped.years.at(-1).harvested, mercuryMass * 0.5);
    assert.equal(timeline.years.at(-1).supportKg, 0);
  }
  for (const busPercent of [-1, 100.1, '47.5', Infinity, NaN]) {
    assert.throws(() => replacementTimeline(settings, { busPercent }), RangeError);
  }
});

test('annual stationkeeping consumes available orbital delivery and tracks unfunded propellant', () => {
  const settings = { usableMass: 50 };
  const options = { lossPercent: 0, busPercent: 25, operatingYears: 2 };
  const zero = replacementTimeline(settings, options);
  const funded = replacementTimeline(settings, { ...options, stationkeepingDeltaV: stationkeepingRange.value });
  const constrained = replacementTimeline(settings, { ...options, stationkeepingDeltaV: 1000, stationkeepingIsp: 100 });
  assert.deepEqual(replacementTimeline(settings, { ...options, stationkeepingDeltaV: 0 }), zero);
  assert.equal(stationkeepingRange.value, 1);
  const near = (actual, expected) => {
    assert.ok(Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-12, `${actual} vs ${expected}`);
  };
  for (const timeline of [zero, funded, constrained]) {
    assert.equal(timeline.years[0].stationkeepingDemandKg, 0);
    assert.equal(timeline.years[1].stationkeepingDemandKg, 0);
    const first = timeline.years[1];
    const second = timeline.years[2];
    near(second.openingDryKg, first.deliveredKg);
    near(second.stationkeepingDemandKg, first.deliveredKg *
      (Math.exp(timeline.stationkeepingDeltaV / (9.80665 * timeline.stationkeepingIsp)) - 1));
    let runningDraw = 0;
    for (const row of timeline.years) {
      const { deliveredKg, replacementKg, newPlantKg, newTransmitterKg, stationkeepingDemandKg, stationkeepingDrawKg,
        stationkeepingShortfallKg, supportKg, expansionKg, cumulative } = row;
      near(stationkeepingDemandKg, stationkeepingDrawKg + stationkeepingShortfallKg);
      near(deliveredKg, replacementKg + newPlantKg + newTransmitterKg + stationkeepingDrawKg + supportKg + expansionKg);
      near(cumulative.delivered, cumulative.replacement + cumulative.plant + cumulative.transmitter +
        cumulative.stationkeeping + cumulative.support + cumulative.expansion);
      runningDraw += stationkeepingDrawKg;
      assert.equal(cumulative.stationkeeping, runningDraw);
      assert.equal(deliveredKg, zero.years[row.year].deliveredKg);
    }
  }
  assert.ok(funded.years[2].stationkeepingDrawKg > 0);
  assert.equal(funded.years[2].stationkeepingShortfallKg, 0);
  assert.ok(funded.years[2].activeArea < zero.years[2].activeArea);
  assert.equal(constrained.years[2].stationkeepingDrawKg, constrained.years[2].deliveredKg);
  assert.ok(constrained.years[2].stationkeepingShortfallKg > 0);
  assert.equal(constrained.years[2].expansionKg, 0);
  const depleted = funded.years[funded.depletionYear + 1];
  assert.equal(depleted.stationkeepingDrawKg, 0);
  assert.ok(depleted.stationkeepingDemandKg > 0);
  assert.equal(depleted.stationkeepingShortfallKg, depleted.stationkeepingDemandKg);
  const equipped = replacementTimeline(settings, { ...options, lossPercent: 10, recoveryPercent: 50,
    plantCapitalKg: 150, allocationPercent: 1, transmitterSpecificMass: 0.001, stationkeepingDeltaV: 1 });
  const row = equipped.years[2];
  assert.ok(row.replacementKg > 0 && row.newPlantKg === 150 && row.newTransmitterKg > 0);
  const available = row.deliveredKg - row.replacementKg - row.newPlantKg - row.newTransmitterKg;
  near(row.stationkeepingDrawKg, Math.min(available, row.stationkeepingDemandKg));
  near(row.supportKg, (available - row.stationkeepingDrawKg) * 0.25);
  for (const stationkeepingDeltaV of [-1, 1001, '1', Infinity, NaN]) {
    assert.throws(() => replacementTimeline(settings, { stationkeepingDeltaV }), RangeError);
  }
  assert.throws(() => replacementTimeline(settings, { stationkeepingIsp: 0 }), RangeError);
});

test('electric stationkeeping draws only the swarm energy left after recycling', () => {
  assert.equal(electricStationkeepingIsp.value, 4190);
  assert.equal(stationkeepingSystemEfficiency, 0.67);
  const startup = stationkeepingEnergy({ stationkeepingDrawKg: 0 }, { remainingJ: 0, intervalSeconds: 0 });
  assert.deepEqual([startup.demandJ, startup.drawJ, startup.shortfallJ, startup.averageDrawWatts], [0, 0, 0, 0]);

  const row = { stationkeepingDrawKg: 2 };
  const fullyFunded = stationkeepingEnergy(row, { remainingJ: 2e6, intervalSeconds: modeledYearSeconds }, 100);
  const demand = 980.665 ** 2 / 0.67;
  assert.equal(fullyFunded.demandJ, demand);
  assert.equal(fullyFunded.drawJ, demand);
  assert.equal(fullyFunded.shortfallJ, 0);
  assert.equal(fullyFunded.remainingJ + fullyFunded.drawJ, 2e6);
  assert.equal(fullyFunded.averageDrawWatts, demand / modeledYearSeconds);
  const limited = stationkeepingEnergy(row, { remainingJ: 100, intervalSeconds: modeledYearSeconds }, 100);
  assert.equal(limited.drawJ, 100);
  assert.equal(limited.shortfallJ, demand - 100);
  assert.equal(limited.remainingJ, 0);

  const cases = [1000, 2000].map(stationkeepingIsp => {
    const t = replacementTimeline(defaults, { stationkeepingDeltaV: 1, stationkeepingIsp, recoveryPercent: 50 });
    const sample = t.years[2];
    const recycling = collectorRecyclingEnergy(sample, defaults.radius, { allocationPercent: 50 });
    const energy = stationkeepingEnergy(sample, recycling, stationkeepingIsp);
    const partition = recycling.mercuryJ + recycling.drawJ + energy.drawJ + energy.remainingJ;
    assert.ok(Math.abs(partition - recycling.interceptedJ) <= recycling.interceptedJ * 1e-15);
    const blocked = collectorRecyclingEnergy(sample, defaults.radius, { allocationPercent: 100 });
    const unpowered = stationkeepingEnergy(sample, blocked, stationkeepingIsp);
    assert.ok(unpowered.demandJ > 0);
    assert.equal(unpowered.drawJ, 0);
    assert.equal(unpowered.shortfallJ, unpowered.demandJ);
    return { mass: sample.stationkeepingDrawKg, energy: energy.demandJ };
  });
  assert.ok(cases[1].mass < cases[0].mass);
  assert.ok(cases[1].energy > cases[0].energy);
  assert.throws(() => stationkeepingEnergy(row, { remainingJ: -1, intervalSeconds: 8 }, 100), RangeError);
  assert.throws(() => stationkeepingEnergy(row, { remainingJ: 1, intervalSeconds: 8 }, 99), RangeError);
});

test('thruster capital uses terminal-power demand, carries stock and conserves orbital material', () => {
  const settings = { usableMass: 50 };
  const options = { lossPercent: 0, busPercent: 25, operatingYears: 2, stationkeepingDeltaV: 1, stationkeepingIsp: 4190 };
  const zero = replacementTimeline(settings, options);
  assert.deepEqual(replacementTimeline(settings, { ...options, thrusterSpecificMass: 0 }), zero);
  assert.equal(thrusterMassRange.value, 1.86);
  const noStationkeeping = { ...options, stationkeepingDeltaV: 0 };
  assert.deepEqual(replacementTimeline(settings, { ...noStationkeeping, thrusterSpecificMass: 1.86 }).years,
    replacementTimeline(settings, noStationkeeping).years);
  const funded = replacementTimeline(settings, { ...options, thrusterSpecificMass: 1.86 });
  const constrained = replacementTimeline(settings, { ...options, stationkeepingDeltaV: 250, thrusterSpecificMass: 10000 });
  const near = (actual, expected) => {
    assert.ok(Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-12, `${actual} vs ${expected}`);
  };
  for (const timeline of [funded, constrained]) {
    assert.equal(timeline.years[0].thruster.targetKg, 0);
    assert.equal(timeline.years[1].thruster.reservedKg, 0);
    for (const row of timeline.years) {
      const { deliveredKg, replacementKg, newPlantKg, newTransmitterKg, stationkeepingDrawKg,
        supportKg, expansionKg, thruster, cumulative } = row;
      near(thruster.terminalKW, 0.5 * stationkeepingDrawKg * (9.80665 * 4190) ** 2 / (0.71 * 31536000 * 1000));
      near(thruster.targetKg, thruster.terminalKW * timeline.thrusterSpecificMass);
      assert.equal(thruster.openingKg, timeline.years[row.year - 1]?.thruster.installedKg ?? 0);
      assert.equal(thruster.installedKg, thruster.openingKg + thruster.reservedKg);
      assert.equal(cumulative.thruster, thruster.installedKg);
      near(deliveredKg, replacementKg + newPlantKg + newTransmitterKg + stationkeepingDrawKg + thruster.reservedKg + supportKg + expansionKg);
      near(cumulative.delivered, cumulative.replacement + cumulative.plant + cumulative.transmitter +
        cumulative.stationkeeping + cumulative.thruster + cumulative.support + cumulative.expansion);
      near(row.openingDryKg, row.previousArea * timeline.filmMassPerArea + thruster.openingKg +
        (timeline.years[row.year - 1]?.cumulative.support ?? 0));
      assert.equal(deliveredKg, zero.years[row.year].deliveredKg);
    }
    near(timeline.years.at(-1).cumulative.delivered, 0.6 * 0.5 * mercuryMass);
    assert.equal(timeline.years.at(-1).thruster.reservedKg, 0);
    assert.ok(timeline.years.at(-1).thruster.installedKg > 0);
  }
  const financed = funded.years[2];
  assert.ok(financed.thruster.reservedKg > 0);
  assert.equal(financed.thruster.reservedKg, financed.thruster.targetKg);
  assert.equal(financed.thruster.unfundedKg, 0);
  const binding = constrained.years[2];
  assert.ok(binding.thruster.unfundedKg > 0);
  near(binding.thruster.reservedKg, binding.deliveredKg - binding.stationkeepingDrawKg);
  assert.equal(binding.expansionKg, 0);
  for (const thrusterSpecificMass of [-1, 10001, '1.86', Infinity, NaN]) {
    assert.throws(() => replacementTimeline(settings, { thrusterSpecificMass }), RangeError);
  }
});

test('thruster efficiency controls electrical demand and partitions funded stationkeeping heat', () => {
  const row = { stationkeepingDrawKg: 2 };
  const near = (actual, expected) => {
    assert.ok(Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-12, `${actual} vs ${expected}`);
  };
  const budget = { remainingJ: 100, intervalSeconds: modeledYearSeconds };
  assert.equal(thrusterEfficiencyRange.value, 71);
  const nominal = stationkeepingEnergy(row, budget, 100);
  assert.deepEqual(nominal, stationkeepingEnergy(row, budget, 100, 71));
  assert.equal(nominal.systemEfficiency, 0.67);
  const alternate = stationkeepingEnergy(row, budget, 100, 70);
  near(alternate.terminalJ, 100 * 0.67 / 0.71);
  near(alternate.usefulJetJ, 66.056338028169);
  near(alternate.thrusterHeatJ, 28.30985915493);
  near(alternate.processingHeatJ, 5.633802816901);
  near(alternate.averageHeatWatts, alternate.heatJ / modeledYearSeconds);
  assert.ok(alternate.shortfallJ > 0);
  assert.ok(alternate.demandJ > nominal.demandJ);
  const idealTerminal = stationkeepingEnergy(row, budget, 100, 100);
  assert.equal(idealTerminal.thrusterHeatJ, 0);
  assert.ok(idealTerminal.processingHeatJ > 0);
  const full = stationkeepingEnergy(row, { ...budget, remainingJ: 2e6 }, 100, 71);
  near(full.usefulJetJ, 980.665 ** 2);
  const blocked = stationkeepingEnergy(row, { ...budget, remainingJ: 0 }, 100, 50);
  assert.equal(blocked.shortfallJ, blocked.demandJ);
  assert.equal(blocked.heatJ, 0);
  for (const result of [nominal, alternate, idealTerminal, full, blocked]) {
    near(result.usefulJetJ + result.thrusterHeatJ + result.processingHeatJ, result.drawJ);
    assert.ok(result.usefulJetJ >= 0 && result.thrusterHeatJ >= 0 && result.processingHeatJ >= 0);
  }

  const settings = { usableMass: 50 };
  const options = { stationkeepingDeltaV: 1, stationkeepingIsp: 4190, thrusterSpecificMass: 1.86 };
  const nominalTimeline = replacementTimeline(settings, options);
  assert.deepEqual(nominalTimeline, replacementTimeline(settings, { ...options, thrusterEfficiencyPercent: 71 }));
  const lessEfficient = replacementTimeline(settings, { ...options, thrusterEfficiencyPercent: 50 });
  const initial = nominalTimeline.years[2];
  const changed = lessEfficient.years[2];
  assert.equal(initial.stationkeepingDrawKg, changed.stationkeepingDrawKg);
  near(changed.thruster.terminalKW / initial.thruster.terminalKW, 0.71 / 0.5);
  near(changed.thruster.reservedKg / initial.thruster.reservedKg, 0.71 / 0.5);
  for (const thrusterEfficiencyPercent of [0, 101, '71', Infinity, NaN]) {
    assert.throws(() => replacementTimeline(settings, { thrusterEfficiencyPercent }), RangeError);
    assert.throws(() => stationkeepingEnergy(row, budget, 100, thrusterEfficiencyPercent), RangeError);
  }
});
