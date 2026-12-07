import { capitalRecyclingEnergyPanel } from './capital-recycling-energy-view.js';
import { surfacePowerPlantPanel } from './surface-power-plant-view.js';
import { propellantProductionDemand, propellantProductionRange, propellantProductionSource } from './propellant-production.js';
import { defaultUsableOrePercent } from './ore-refining.js';
import { refiningEnergyDemand, refiningEnergySource, refiningIntensityRange } from './refining-energy.js';
import { defaultAssistedLaunchPercent, mercuryLaunchAssistance } from './mercury-launch-assistance.js';
import { swarmPowerTransfer, swarmTransferDefaults, swarmTransferSource } from './swarm-power-transfer.js';
import { beamedPowerRange, mercuryProcessPower, petawatt } from './mercury-power.js';
import { solarLuminositySource } from './model.js';
import { opaqueShellSource, shellCountRange, shellShading } from './shell-shading.js';
import { oreRefiningPanel } from './ore-refining-view.js';
import { renderSankey, showQuantities } from './sankey.js';
import { energyReturnPanel } from './energy-return-view.js';
import { equationAuditPanel } from './equation-audit-view.js';
import { shellGeometryPanel } from './shell-geometry-view.js';
import { materialBottlenecks } from './material-bottlenecks.js';
import { flowAtYear } from './process-flows.js';

const massLayers = [
  ['potential'], ['harvested', 'curtailed'], ['delivered', 'undelivered']
];
const massLinks = [
  ['potential', 'harvested'], ['potential', 'curtailed'],
  ['harvested', 'delivered'], ['harvested', 'undelivered']
];
const energyLayers = [['total'], ['mining', 'delivery']];
const energyLinks = [['total', 'mining'], ['total', 'delivery']];

export function processFlowPanel(panel, query, settings, outcome, downloadFile, changed, downloadCsv, optionalAuditInputs) {
  const auditDisclosure = panel.querySelector('#equation-audit');
  const equationAudit = equationAuditPanel(auditDisclosure, downloadFile);
  const geometry = shellGeometryPanel(panel.querySelector('#shell-geometry'));
  const ore = oreRefiningPanel(panel.querySelector('#ore-refining'), query, settings, optionalAuditInputs, () => {
    showYear();
    changed();
  });
  const surfacePlant = surfacePowerPlantPanel(panel.querySelector('#surface-plant'), query, () => {
    showYear();
    changed();
  });
  const recyclingEnergy = capitalRecyclingEnergyPanel(panel.querySelector('#capital-recycling-energy'), query, () => {
    showYear();
    changed();
  });
  const recyclingReadout = panel.querySelector('#mercury-recycling-energy');
  const range = panel.querySelector('#flow-year');
  const number = panel.querySelector('#flow-year-number');
  const shellCountInput = panel.querySelector('#shell-count');
  const shellValues = Object.fromEntries(['cover', 'intercepted', 'transmitted', 'unshaded', 'multiplier']
    .map(key => [key, panel.querySelector('#shell-shading-' + key)]));
  const shellPercent = new Intl.NumberFormat('en-US', { style: 'percent', maximumSignificantDigits: 5 });
  const { min: minShells, max: maxShells, value: defaultShells } = shellCountRange;
  const savedShells = Number(query.get('shell-count'));
  let shellCount = Number.isInteger(savedShells) && savedShells >= minShells && savedShells <= maxShells
    ? savedShells
    : defaultShells;
  Object.assign(shellCountInput, { min: minShells, max: maxShells, value: shellCount });
  panel.querySelector('#shell-shading-source').href = opaqueShellSource;
  panel.querySelector('#shell-luminosity-source').href = solarLuminositySource;
  const launchShare = panel.querySelector('#mass-driver-share');
  const launchShareValue = panel.querySelector('#mass-driver-share-value');
  const launchValues = Object.fromEntries(['local', 'saved', 'downstream', 'work', 'power']
    .map(key => [key, panel.querySelector('#launch-assistance-' + key)]));
  const swarmShare = panel.querySelector('#swarm-power-share');
  const swarmEfficiency = panel.querySelector('#swarm-power-efficiency');
  const swarmShareValue = panel.querySelector('#swarm-power-share-value');
  const swarmEfficiencyValue = panel.querySelector('#swarm-power-efficiency-value');
  const swarmValues = Object.fromEntries(['intercepted', 'allocated', 'loss', 'received']
    .map(key => [key, panel.querySelector('#swarm-power-' + key)]));
  function savedPercent(key, fallback) {
    const raw = query.get(key);
    const value = Number(raw);
    return raw !== null && Number.isInteger(value) && value >= 0 && value <= 100 ? value : fallback;
  }
  launchShare.value = savedPercent('assisted-launch', defaultAssistedLaunchPercent);
  swarmShare.value = savedPercent('swarm-share', swarmTransferDefaults.allocationPercent);
  swarmEfficiency.value = savedPercent('swarm-efficiency', swarmTransferDefaults.efficiencyPercent);
  panel.querySelector('#swarm-power-source').href = swarmTransferSource;
  const beam = panel.querySelector('#beamed-power');
  const beamValue = panel.querySelector('#beamed-power-value');
  const beamStatus = panel.querySelector('#mercury-power-status');
  const powerValues = Object.fromEntries(['solar', 'energy', 'shortfall', 'supported']
    .map(key => [key, panel.querySelector('#mercury-power-' + key)]));
  const { min: minBeam, max: maxBeam, value: defaultBeam } = beamedPowerRange;
  const savedBeam = Number(query.get('beamed-power'));
  let receivedPowerPW = Number.isInteger(savedBeam) && savedBeam >= minBeam && savedBeam <= maxBeam ? savedBeam : defaultBeam;
  Object.assign(beam, { min: minBeam, max: maxBeam, value: receivedPowerPW });
  const refiningSlider = panel.querySelector('#refining-intensity');
  const refiningLabel = panel.querySelector('#refining-intensity-value');
  const refiningReadout = panel.querySelector('#mercury-refining-energy');
  const totalDemandReadout = panel.querySelector('#mercury-total-energy-demand');
  const { min: minRefining, max: maxRefining, value: defaultRefining } = refiningIntensityRange;
  const rawRefining = query.get('refining-intensity');
  const savedRefining = Number(rawRefining);
  const initialRefining = rawRefining?.trim() && Number.isFinite(savedRefining) &&
    savedRefining >= minRefining && savedRefining <= maxRefining ? savedRefining : defaultRefining;
  Object.assign(refiningSlider, { min: minRefining, max: maxRefining, value: initialRefining });
  panel.querySelector('#refining-intensity-source').href = refiningEnergySource;
  const propellantSlider = panel.querySelector('#propellant-production-intensity');
  const propellantLabel = panel.querySelector('#propellant-production-value');
  const propellantReadout = panel.querySelector('#mercury-propellant-production-energy');
  const { min: minProduction, max: maxProduction, value: defaultProduction } = propellantProductionRange;
  const savedProduction = Number(query.get('propellant-production-intensity'));
  const initialProduction = query.has('propellant-production-intensity') && Number.isInteger(savedProduction) &&
    savedProduction >= minProduction && savedProduction <= maxProduction ? savedProduction : defaultProduction;
  Object.assign(propellantSlider, { min: minProduction, max: maxProduction, value: initialProduction });
  panel.querySelector('#propellant-production-source').href = propellantProductionSource;
  const mining = panel.querySelector('#flow-mining');
  const delivery = panel.querySelector('#flow-delivery');
  const massGroup = panel.querySelector('#flow-mass');
  const energyGroup = panel.querySelector('#flow-energy');
  const massDiagram = massGroup.querySelector('svg');
  const energyDiagram = energyGroup.querySelector('svg');
  const status = panel.querySelector('#flow-status');
  let model;
  const savedYear = query.get('flow-year');
  let selected = /^\d+$/.test(savedYear ?? '') && Number.isSafeInteger(Number(savedYear)) ? Number(savedYear) : undefined;
  let fingerprint;
  const readIntensity = input => input.validity.valid && input.value !== '' ? input.valueAsNumber : null;
  const energyReturns = energyReturnPanel(panel.querySelector('#energy-return'), settings, () => ({
    miningJoulesPerKg: readIntensity(mining), deliveryJoulesPerKg: readIntensity(delivery)
  }), downloadCsv);

  function showPower(power, swarm, refining, production, recycling) {
    propellantLabel.textContent = production.intensityKWhPerKg + ' kWh/kg propellant';
    propellantSlider.setAttribute('aria-valuetext', production.intensityKWhPerKg + ' kilowatt-hours per kilogram');
    propellantReadout.textContent = production.productionJ.toExponential(4) + ' J';
    recyclingReadout.textContent = recycling.recyclingJ.toExponential(4) + ' J';
    refiningLabel.textContent = refining.intensityKWhPerKg.toFixed(2) + ' kWh/kg refined';
    refiningSlider.setAttribute('aria-valuetext', refining.intensityKWhPerKg + ' kilowatt-hours per refined kilogram');
    refiningReadout.textContent = refining.refiningJ.toExponential(4) + ' J';
    totalDemandReadout.textContent = power.demandJ === null ? 'Unavailable' : power.demandJ.toExponential(4) + ' J';
    swarmShareValue.textContent = swarm.allocationPercent + '%';
    swarmEfficiencyValue.textContent = swarm.efficiencyPercent + '%';
    for (const [key, field] of Object.entries(swarmValues)) field.textContent = swarm[key + 'Watts'].toExponential(4) + ' W';
    beamValue.textContent = receivedPowerPW + ' PW';
    beam.setAttribute('aria-valuetext', receivedPowerPW + ' petawatts');
    powerValues.solar.textContent = (power.solarCeilingW / petawatt).toPrecision(5) + ' PW';
    powerValues.energy.textContent = power.availableJ.toExponential(4) + ' J';
    powerValues.shortfall.textContent = power.shortfallJ === null ? 'Unavailable' : power.shortfallJ.toExponential(4) + ' J';
    powerValues.supported.textContent = power.supportedFraction === null ? 'Unavailable' : shellPercent.format(power.supportedFraction);
    if (power.demandJ === null) {
      beamStatus.textContent = 'Enter both process intensities to compare demand with the ceiling.';
    } else if (power.shortfallJ > 0) {
      beamStatus.textContent = 'Power-limited for the selected year.';
    } else {
      beamStatus.textContent = 'Demand is within the ideal power ceiling.';
    }
  }

  function showLaunchAssistance(launch, share) {
    launchShareValue.textContent = share + '%';
    launchShare.setAttribute('aria-valuetext', share + ' percent');
    launchValues.local.textContent = launch.localRocketPropellant.toExponential(4) + ' kg';
    launchValues.saved.textContent = launch.propellantSaved.toExponential(4) + ' kg';
    launchValues.downstream.textContent = launch.downstreamPropellant.toExponential(4) + ' kg';
    launchValues.work.textContent = launch.idealWorkJ.toExponential(4) + ' J';
    launchValues.power.textContent = launch.averagePowerW.toExponential(4) + ' W';
  }

  function showYear() {
    if (!model) return;
    range.value = selected;
    number.value = selected;
    const simulation = outcome();
    const scenario = settings();
    geometry.render(simulation, selected, scenario);
    const sunlight = shellShading(scenario.radius, simulation.years[selected].area, shellCount);
    shellValues.cover.textContent = shellPercent.format(sunlight.coverPerShell);
    shellValues.intercepted.textContent = sunlight.interceptedWatts.toExponential(4) + ' W';
    shellValues.transmitted.textContent = sunlight.transmittedWatts.toExponential(4) + ' W';
    shellValues.unshaded.textContent = sunlight.unshadedWatts.toExponential(4) + ' W';
    shellValues.multiplier.textContent = shellPercent.format(sunlight.shadingMultiplier);
    ore.render(selected);
    const { mass } = flowAtYear(model.annual, selected);
    const diagnostics = optionalAuditInputs();
    const assistedPercent = launchShare.valueAsNumber;
    const launch = mercuryLaunchAssistance(simulation.years, selected, {
      annualFilmMass: mass.delivered, radius: scenario.radius, planeAngle: diagnostics.planeAngle,
      specificImpulse: diagnostics.specificImpulse, assistedPercent
    });
    showLaunchAssistance(launch, assistedPercent);
    renderSankey(massDiagram, mass, massLayers, massLinks);
    showQuantities(massGroup, mass, 'kg');

    const miningIntensity = readIntensity(mining);
    const deliveryIntensity = readIntensity(delivery);
    let baseDemandJ = null;
    try {
      if (!mining.validity.valid || !delivery.validity.valid) {
        throw new RangeError('Enter nonnegative energy intensities.');
      }
      const { energy } = flowAtYear(model.annual, selected, {
        miningJoulesPerKg: miningIntensity,
        deliveryJoulesPerKg: deliveryIntensity
      });
      energyGroup.hidden = energy === null;
      status.textContent = energy ? '' : 'Enter both intensities to calculate energy demand.';
      if (energy) {
        baseDemandJ = energy.total;
        renderSankey(energyDiagram, energy, energyLayers, energyLinks);
        showQuantities(energyGroup, energy, 'J');
      }
    } catch (error) {
      energyGroup.hidden = true;
      status.textContent = error.message;
    }
    const transferOptions = { allocationPercent: swarmShare.valueAsNumber, efficiencyPercent: swarmEfficiency.valueAsNumber };
    const swarm = { ...swarmPowerTransfer(simulation.years, selected, scenario.radius, shellCount, transferOptions), ...transferOptions };
    const usableOrePercent = ore.snapshot().oreFraction ?? defaultUsableOrePercent;
    const intensityKWhPerKg = refiningSlider.valueAsNumber;
    let refining;
    try {
      refining = refiningEnergyDemand(mass.harvested, usableOrePercent, intensityKWhPerKg, baseDemandJ);
    } catch (error) {
      status.textContent = error.message;
      refining = refiningEnergyDemand(mass.harvested, usableOrePercent, intensityKWhPerKg);
    }
    const slagBudget = ore.budget();
    const propellantMass = slagBudget.years[selected].annual.propellant;
    const productionIntensity = propellantSlider.valueAsNumber;
    let production;
    try {
      production = propellantProductionDemand(propellantMass, productionIntensity, refining.totalDemandJ);
    } catch (error) {
      status.textContent = error.message;
      production = propellantProductionDemand(propellantMass, productionIntensity);
    }
    const refiningAudit = { ...refining, usableOrePercent, intensityKWhPerKg, annualHarvest: mass.harvested };
    const plantBudget = surfacePlant.render(selected, ore.capitalBudget(), model.annual, slagBudget, {
      miningJoulesPerKg: miningIntensity, deliveryJoulesPerKg: deliveryIntensity,
      refiningIntensity: intensityKWhPerKg, propellantProductionIntensity: productionIntensity
    }, assistedPercent, { years: simulation.years, radius: scenario.radius, shellCount, ...transferOptions, beamedPowerPW: receivedPowerPW },
    recyclingEnergy.snapshot());
    const recoveredMass = plantBudget.replacementBudget.row.recovery.recovered;
    const recycling = recyclingEnergy.render(recoveredMass, production.totalDemandJ);
    const power = mercuryProcessPower(simulation.years, selected, receivedPowerPW, recycling.totalDemandJ, swarm.receivedWatts);
    showPower(power, swarm, refiningAudit, production, recycling);
    equationAudit.render(selected, scenario, {
      plantBudget,
      ...diagnostics, shellCount, slagBudget: () => slagBudget, capitalBudget: ore.capitalBudget, launchAssistance: { ...launch, assistedPercent },
      powerBudget: { ...power, swarm, refining: refiningAudit, production, recycling, miningIntensity, deliveryIntensity, annualHarvest: mass.harvested, annualDelivery: mass.delivered }
    });
    energyReturns.render();
  }

  function render() {
    if (!panel.open) return;
    const scenario = settings();
    const nextFingerprint = JSON.stringify(scenario);
    if (nextFingerprint !== fingerprint) {
      const atEnd = selected === undefined || selected === model?.depletionYear;
      model = materialBottlenecks(scenario);
      fingerprint = nextFingerprint;
      selected = atEnd ? model.depletionYear : Math.min(selected, model.depletionYear);
      range.max = model.depletionYear;
      number.max = model.depletionYear;
    }
    showYear();
    changed();
  }

  for (const input of [range, number]) {
    input.addEventListener('input', () => {
      if (!input.validity.valid) return;
      selected = input.valueAsNumber;
      showYear();
      changed();
    });
  }
  number.addEventListener('blur', () => { number.value = selected; });
  shellCountInput.addEventListener('input', () => {
    if (!shellCountInput.validity.valid) return;
    shellCount = shellCountInput.valueAsNumber;
    showYear();
    changed();
  });
  shellCountInput.addEventListener('blur', () => { shellCountInput.value = shellCount; });
  for (const input of [beam, swarmShare, swarmEfficiency, launchShare, refiningSlider, propellantSlider]) {
    input.addEventListener('input', () => {
      receivedPowerPW = beam.valueAsNumber;
      showYear();
      changed();
    });
  }
  for (const [input, key] of [[mining, 'flow-mining'], [delivery, 'flow-delivery']]) {
    const saved = query.get(key);
    if (saved !== null && saved.trim() !== '' && Number.isFinite(Number(saved)) && Number(saved) >= 0) {
      input.value = Number(saved);
    }
    input.addEventListener('input', () => {
      showYear();
      changed();
    });
  }
  panel.open = query.get('flow') === '1';
  auditDisclosure.open = query.get('flow-audit-open') === '1';
  auditDisclosure.addEventListener('toggle', changed);
  panel.addEventListener('toggle', () => {
    render();
    changed();
  });

  function snapshot() {
    const end = outcome().years.at(-1).year;
    const surfacePlantMass = surfacePlant.specificMass();
    const launcherCapitalMass = surfacePlant.launcherMass();
    const capitalLifetime = surfacePlant.capitalLifetime();
    const capitalRecovery = surfacePlant.capitalRecovery();
    const capitalRecyclingIntensity = recyclingEnergy.snapshot();
    const rectennaMass = surfacePlant.rectennaMass();
    const radiatorMass = surfacePlant.radiatorMass();
    const year = selected === undefined || selected === model?.depletionYear ? end : Math.min(selected, end);
    return {
      open: panel.open, auditOpen: auditDisclosure.open, year,
      ...ore.snapshot(),
      ...(surfacePlantMass === undefined ? {} : { surfacePlantMass }),
      ...(launcherCapitalMass === undefined ? {} : { launcherCapitalMass }),
      ...(capitalLifetime === undefined ? {} : { capitalLifetime }),
      ...(capitalRecovery === undefined ? {} : { capitalRecovery }),
      ...(capitalRecyclingIntensity === undefined ? {} : { capitalRecyclingIntensity }),
      ...(rectennaMass === undefined ? {} : { rectennaMass }),
      ...(radiatorMass === undefined ? {} : { radiatorMass }),
      ...(shellCount === defaultShells ? {} : { shellCount }),
      ...(receivedPowerPW === defaultBeam ? {} : { beamedPowerPW: receivedPowerPW }),
      ...(swarmShare.valueAsNumber === swarmTransferDefaults.allocationPercent ? {} : { swarmShare: swarmShare.valueAsNumber }),
      ...(swarmEfficiency.valueAsNumber === swarmTransferDefaults.efficiencyPercent ? {} : { swarmEfficiency: swarmEfficiency.valueAsNumber }),
      ...(launchShare.valueAsNumber === defaultAssistedLaunchPercent ? {} : { assistedLaunchPercent: launchShare.valueAsNumber }),
      ...(refiningSlider.valueAsNumber === defaultRefining ? {} : { refiningIntensity: refiningSlider.valueAsNumber }),
      ...(propellantSlider.valueAsNumber === defaultProduction ? {} : { propellantProductionIntensity: propellantSlider.valueAsNumber }),
      miningJoulesPerKg: readIntensity(mining), deliveryJoulesPerKg: readIntensity(delivery)
    };
  }
  function shareParameters() {
    const { oreFraction, slagRecovery, capitalRatio } = ore.snapshot();
    return {
      'ore-fraction': oreFraction,
      'slag-recovery': slagRecovery,
      'capital-ratio': capitalRatio,
      'surface-plant-mass': surfacePlant.specificMass(),
      'launcher-capital-mass': surfacePlant.launcherMass(),
      'capital-lifetime': surfacePlant.capitalLifetime(),
      'capital-recovery': surfacePlant.capitalRecovery(),
      'capital-recycling-intensity': recyclingEnergy.snapshot(),
      'rectenna-specific-mass': surfacePlant.rectennaMass(),
      'radiator-specific-mass': surfacePlant.radiatorMass(),
      flow: panel.open ? 1 : undefined,
      'flow-audit-open': auditDisclosure.open ? 1 : undefined,
      'flow-year': selected,
      'shell-count': shellCount === defaultShells ? undefined : shellCount,
      'beamed-power': receivedPowerPW === defaultBeam ? undefined : receivedPowerPW,
      'swarm-share': swarmShare.valueAsNumber === swarmTransferDefaults.allocationPercent ? undefined : swarmShare.valueAsNumber,
      'swarm-efficiency': swarmEfficiency.valueAsNumber === swarmTransferDefaults.efficiencyPercent ? undefined : swarmEfficiency.valueAsNumber,
      'assisted-launch': launchShare.valueAsNumber === defaultAssistedLaunchPercent ? undefined : launchShare.valueAsNumber,
      'refining-intensity': refiningSlider.valueAsNumber === defaultRefining ? undefined : refiningSlider.valueAsNumber,
      'propellant-production-intensity': propellantSlider.valueAsNumber === defaultProduction ? undefined : propellantSlider.valueAsNumber,
      'flow-mining': readIntensity(mining) ?? undefined,
      'flow-delivery': readIntensity(delivery) ?? undefined
    };
  }
  function swarmAllocation() {
    return { shellCount, allocationPercent: swarmShare.valueAsNumber };
  }

  return { render, shareParameters, snapshot, swarmAllocation };
}
