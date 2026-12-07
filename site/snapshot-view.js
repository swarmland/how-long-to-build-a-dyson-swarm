import { scenarioRanges } from './model.js';
import { decodeSnapshot, encodeSnapshot } from './simulator-snapshot.js';

function restoreParameters(state) {
  const { monteCarlo, grid, flow } = state;
  const parameters = {
    ...state.scenarioA,
    ...Object.fromEntries(Object.entries(state.scenarioB).map(([key, value]) => ['b-' + key, value])),
    'pv-coefficient': state.pvCoefficient,
    'plane-angle': state.planeAngle,
    isp: state.specificImpulse,
    compare: Number(state.comparing),
    year: state.year,
    scale: state.scale,
    'annual-open': Number(state.annualOpen),
    'sensitivity-open': Number(state.sensitivityOpen),
    mc: Number(monteCarlo.open),
    'mc-diagnostics-open': Number(monteCarlo.diagnosticsOpen),
    'mc-year': monteCarlo.year,
    'mc-spread': monteCarlo.spread,
    'mc-seed': monteCarlo.seed,
    grid: Number(grid.open),
    'grid-x': grid.horizontal.key,
    'grid-x-min': grid.horizontal.min,
    'grid-x-max': grid.horizontal.max,
    'grid-y': grid.vertical.key,
    'grid-y-min': grid.vertical.min,
    'grid-y-max': grid.vertical.max,
    'grid-points': grid.points,
    flow: Number(flow.open),
    'flow-audit-open': Number(flow.auditOpen),
    'flow-year': flow.year,
    'shell-count': flow.shellCount,
    'ore-fraction': flow.oreFraction,
    'slag-recovery': flow.slagRecovery,
    'capital-ratio': flow.capitalRatio,
    'surface-plant-mass': flow.surfacePlantMass,
    'launcher-capital-mass': flow.launcherCapitalMass,
    'capital-lifetime': flow.capitalLifetime,
    'capital-recovery': flow.capitalRecovery,
    'capital-recycling-intensity': flow.capitalRecyclingIntensity,
    'rectenna-specific-mass': flow.rectennaMass,
    'radiator-specific-mass': flow.radiatorMass,
    'beamed-power': flow.beamedPowerPW,
    'swarm-share': flow.swarmShare,
    'swarm-efficiency': flow.swarmEfficiency,
    'assisted-launch': flow.assistedLaunchPercent,
    'refining-intensity': flow.refiningIntensity,
    'propellant-production-intensity': flow.propellantProductionIntensity,
    'flow-mining': flow.miningJoulesPerKg,
    'flow-delivery': flow.deliveryJoulesPerKg
  };
  for (const key of Object.keys(scenarioRanges)) {
    parameters['mc-' + key + '-low'] = monteCarlo.bounds[key]?.[0];
    parameters['mc-' + key + '-high'] = monteCarlo.bounds[key]?.[1];
  }
  return parameters;
}

export function snapshotTools(panel, currentState, downloadFile) {
  const input = panel.querySelector('input[type=file]');
  const error = panel.querySelector('#snapshot-error');
  let latest = 0;

  panel.querySelector('#download-snapshot').addEventListener('click', () => {
    downloadFile('mercury-swarm-snapshot.json', 'application/json', encodeSnapshot(currentState()));
  });
  input.addEventListener('change', async () => {
    const attempt = ++latest;
    const file = input.files[0];
    if (!file) return;
    try {
      const state = decodeSnapshot(await file.text());
      if (attempt !== latest) return;
      const url = new URL(location.href);
      const offline = url.protocol === 'file:';
      const parameters = offline ? new URLSearchParams(url.hash.slice(1)) : url.searchParams;
      for (const [key, value] of Object.entries(restoreParameters(state))) {
        if (value === null || value === undefined) parameters.delete(key);
        else parameters.set(key, value);
      }
      if (offline) url.hash = parameters.toString();
      history.replaceState(history.state, '', url);
      location.reload();
    } catch (issue) {
      if (attempt !== latest) return;
      error.textContent = issue.message;
      input.value = '';
    }
  });
}
