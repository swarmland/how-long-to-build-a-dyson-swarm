import assert from 'node:assert/strict';
import test from 'node:test';
import { assumptionDefaults, defaults } from '../site/model.js';
import { decodeSnapshot, encodeSnapshot } from '../site/simulator-snapshot.js';

const baseline = { ...defaults, ...assumptionDefaults };
const state = {
  scenarioA: baseline,
  scenarioB: baseline,
  comparing: false,
  year: 0,
  scale: 'log',
  annualOpen: false,
  sensitivityOpen: false,
  monteCarlo: { open: false, diagnosticsOpen: false, year: 0, spread: 20, seed: 1, bounds: {} },
  grid: {
    open: false, horizontal: { key: 'doubling', min: 1, max: 50 },
    vertical: { key: 'efficiency', min: 0, max: 100 }, points: 9
  },
  flow: { open: false, auditOpen: false, year: 444, miningJoulesPerKg: null, deliveryJoulesPerKg: null }
};

test('versioned snapshot keeps all applied settings, zero, and unset inputs', () => {
  assert.deepEqual(decodeSnapshot(encodeSnapshot(state)), state);
  const custom = {
    ...state,
    scenarioA: { ...baseline, efficiency: 0, radius: 50000 },
    scenarioB: { ...baseline, doubling: 20, efficiency: 30, thickness: 200 },
    comparing: true,
    pvCoefficient: 0,
    planeAngle: 60,
    specificImpulse: 1000,
    year: 550,
    scale: 'linear',
    annualOpen: true,
    sensitivityOpen: true,
    monteCarlo: {
      open: true, diagnosticsOpen: true, year: 418, spread: 0, seed: 4294967295,
      bounds: { thickness: [1740, 1741], efficiency: [0, 0] }
    },
    grid: {
      open: true, points: 21, horizontal: { key: 'thickness', min: 1740, max: 1741 },
      vertical: { key: 'efficiency', min: 59, max: 60 }
    },
    flow: { open: true, auditOpen: true, year: 350, shellCount: 2, oreFraction: 50.1, slagRecovery: 25, beamedPowerPW: 200, swarmShare: 2, swarmEfficiency: 50, assistedLaunchPercent: 40, refiningIntensity: 20.75, propellantProductionIntensity: 60, capitalRatio: 1.23, miningJoulesPerKg: 0, deliveryJoulesPerKg: null }
  };
  const encoded = encodeSnapshot(custom);
  const restored = decodeSnapshot(encoded);
  assert.equal(JSON.parse(encoded).version, 1);
  assert.deepEqual(restored, custom);
  assert.equal(encodeSnapshot(restored), encoded);
  const reordered = Object.fromEntries(Object.entries(custom).reverse());
  assert.equal(encodeSnapshot(reordered), encoded);
  restored.monteCarlo.bounds.efficiency[0] = 1;
  assert.deepEqual(custom.monteCarlo.bounds.efficiency, [0, 0]);
});

test('snapshot validation rejects malformed and incompatible data before returning settings', () => {
  const valid = JSON.parse(encodeSnapshot(state));
  for (const [input, expected] of [
    ['{', /valid JSON/],
    ['[]', /must be an object/],
    [JSON.stringify({ ...valid, schema: 'different' }), /not a Mercury swarm snapshot/],
    [JSON.stringify({ ...valid, version: 2 }), /version is unsupported/],
    [JSON.stringify({ ...valid, path: 'other' }), /unknown field/]
  ]) assert.throws(() => decodeSnapshot(input), expected);

  for (const [change, expected] of [
    [{ scenarioA: { ...baseline, efficiency: 101 } }, /Scenario A efficiency/],
    [{ scenarioA: { ...baseline, radius: '57909' } }, /Scenario A radius/],
    [{ scenarioB: { ...baseline, doubling: 20 } }, /requires comparison/],
    [{ pvCoefficient: -0.405 }, /PV temperature coefficient/],
    [{ pvCoefficient: 0.01 }, /PV temperature coefficient/],
    [{ planeAngle: 181 }, /Plane-change angle/],
    [{ specificImpulse: 99 }, /Specific impulse/],
    [{ year: 445 }, /Chart year/],
    [{ scale: 'nearest' }, /Chart scale/],
    [{ monteCarlo: { ...state.monteCarlo, bounds: { doubling: [3, 2] } } }, /Monte Carlo bounds/],
    [{ monteCarlo: { ...state.monteCarlo, seed: 4294967296 } }, /Monte Carlo seed/],
    [{ grid: { ...state.grid, vertical: state.grid.horizontal } }, /different inputs/],
    [{ grid: { ...state.grid, points: 22 } }, /point count/],
    [{ grid: { ...state.grid, horizontal: { key: 'doubling', min: 2, max: 1 } } }, /ordered interval/],
    [{ flow: { ...state.flow, year: 445 } }, /Flow year/],
    [{ flow: { ...state.flow, shellCount: 65 } }, /Collector shell count/],
    [{ flow: { ...state.flow, oreFraction: 7.11 } }, /Usable ore fraction/],
    [{ flow: { ...state.flow, slagRecovery: 101 } }, /Recoverable slag fraction/],
    [{ flow: { ...state.flow, beamedPowerPW: 1001 } }, /Received beamed power/],
    [{ flow: { ...state.flow, swarmEfficiency: 101 } }, /Swarm transfer efficiency/],
    [{ flow: { ...state.flow, assistedLaunchPercent: 101 } }, /Assisted launch fraction/],
    [{ flow: { ...state.flow, refiningIntensity: 22.851 } }, /Refining intensity/],
    [{ flow: { ...state.flow, propellantProductionIntensity: 201 } }, /Propellant production intensity/],
    [{ flow: { ...state.flow, capitalRatio: 0.841 } }, /Factory capital ratio/],
    [{ flow: { ...state.flow, miningJoulesPerKg: -1 } }, /Mining intensity/]
  ]) {
    const input = JSON.stringify({ ...valid, state: { ...state, ...change } });
    assert.throws(() => decodeSnapshot(input), expected);
  }
  assert.deepEqual(decodeSnapshot(JSON.stringify(valid)), state);
});
