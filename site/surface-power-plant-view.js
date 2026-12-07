import { radiatorCapitalPanel } from './radiator-capital-view.js';
import { rectennaCapitalPanel } from './rectenna-capital-view.js';
import { capitalLifetimeRange, capitalLifetimeSource, capitalLifetimeTimeline, capitalRecoveryRange, capitalRecoverySource } from './capital-lifetime.js';
import { launcherCapitalRange, launcherCapitalSource, launcherCapitalTimeline } from './launcher-capital.js';
import { renderSankey, showQuantities } from './sankey.js';
import { surfacePlantMassRange, surfacePlantSource, surfacePowerPlantTimeline } from './surface-power-plant.js';

const layers = [['harvested'], ['refined', 'slag'], ['capital', 'plant', 'launcher', 'replacement', 'receiver', 'radiator', 'delivered', 'undelivered']];
const links = [
  ['harvested', 'refined'], ['harvested', 'slag'],
  ['refined', 'capital'], ['refined', 'plant'], ['refined', 'launcher'], ['refined', 'replacement'], ['refined', 'receiver'], ['refined', 'radiator'], ['refined', 'delivered'], ['refined', 'undelivered']
];

export function surfacePowerPlantPanel(panel, query, changed) {
  const radiator = radiatorCapitalPanel(panel.querySelector('#radiator-capital'), query, changed);
  const receiver = rectennaCapitalPanel(panel.querySelector('#rectenna-capital'), query, changed);
  const slider = panel.querySelector('#surface-plant-specific-mass');
  const label = panel.querySelector('#surface-plant-value');
  const status = panel.querySelector('#surface-plant-status');
  const diagram = panel.querySelector(':scope > svg');
  const recoveryPanel = panel.querySelector('#capital-recycling');
  const recoveryDiagram = recoveryPanel.querySelector('svg');
  const recoverySlider = recoveryPanel.querySelector('#capital-recovery-percent');
  const recoveryLabel = recoveryPanel.querySelector('#capital-recovery-value');
  const recoveryRange = capitalRecoveryRange;
  const rawRecovery = query.get('capital-recovery');
  const savedRecovery = Number(rawRecovery);
  const recoveryValue = rawRecovery?.trim() && Number.isInteger(savedRecovery) &&
    savedRecovery >= recoveryRange.min && savedRecovery <= recoveryRange.max ? savedRecovery : recoveryRange.value;
  Object.assign(recoverySlider, { min: recoveryRange.min, max: recoveryRange.max, value: recoveryValue });
  recoveryPanel.querySelector('#capital-recovery-source').href = capitalRecoverySource;
  recoverySlider.addEventListener('input', changed);
  const massFields = [...panel.querySelectorAll('[data-plant-mass]')];
  const fieldSelectors = {
    averageKW: '#surface-plant-demand', requiredMass: '#surface-plant-required',
    installedMass: '#surface-plant-installed', unmetMass: '#surface-plant-gap'
  };
  const fields = Object.entries(fieldSelectors).map(([field, selector]) => [field, panel.querySelector(selector)]);
  const { min, max, value: defaultMass } = surfacePlantMassRange;
  const raw = query.get('surface-plant-mass');
  const saved = Number(raw);
  const value = raw?.trim() && Number.isInteger(saved) && saved >= min && saved <= max ? saved : defaultMass;
  Object.assign(slider, { min, max, value });
  panel.querySelector('#surface-plant-source').href = surfacePlantSource;
  slider.addEventListener('input', changed);

  const launcherSlider = panel.querySelector('#launcher-capital-mass');
  const launcherLabel = panel.querySelector('#launcher-capital-value');
  const launcherStatus = panel.querySelector('#launcher-capital-status');
  const launcherFields = [
    ['target', panel.querySelector('#launcher-capital-required')],
    ['installedMass', panel.querySelector('#launcher-capital-installed')],
    ['unmetMass', panel.querySelector('#launcher-capital-gap')]
  ];
  const savedLauncherMass = query.get('launcher-capital-mass');
  const parsedLauncherMass = Number(savedLauncherMass);
  const launcherRange = launcherCapitalRange;
  const launcherValue = savedLauncherMass?.trim() && Number.isInteger(parsedLauncherMass) &&
    parsedLauncherMass >= launcherRange.min && parsedLauncherMass <= launcherRange.max && parsedLauncherMass % 1000 === 0
    ? parsedLauncherMass : launcherRange.value;
  Object.assign(launcherSlider, { min: launcherRange.min, max: launcherRange.max, value: launcherValue });
  panel.querySelector('#launcher-capital-source').href = launcherCapitalSource;
  launcherSlider.addEventListener('input', changed);
  const lifetimeSlider = panel.querySelector('#capital-lifetime-years');
  const lifetimeLabel = panel.querySelector('#capital-lifetime-value');
  const lifetimeFields = {
    retired: panel.querySelector('#capital-lifetime-retired'),
    funded: panel.querySelector('#capital-lifetime-funded'),
    virgin: panel.querySelector('#capital-lifetime-virgin'),
    backlog: panel.querySelector('#capital-lifetime-backlog'),
    active: panel.querySelector('#capital-lifetime-active')
  };
  const lifetimeRange = capitalLifetimeRange;
  const rawLifetime = query.get('capital-lifetime');
  const parsedLifetime = Number(rawLifetime);
  const initialLifetime = rawLifetime?.trim() && Number.isInteger(parsedLifetime) &&
    parsedLifetime >= lifetimeRange.min && parsedLifetime <= lifetimeRange.max ? parsedLifetime : lifetimeRange.value;
  Object.assign(lifetimeSlider, { min: lifetimeRange.min, max: lifetimeRange.max, value: initialLifetime });
  panel.querySelector('#capital-lifetime-source').href = capitalLifetimeSource;
  lifetimeSlider.addEventListener('input', changed);
  const kilograms = new Intl.NumberFormat('en-US');

  let previousFactory;
  let previousAnnual;
  let previousSlag;
  let previousOptions;
  let timeline;
  let previousPowerTimeline;
  let previousLauncherKey;
  let launcherTimeline;
  let previousLauncherTimeline;
  let previousLifetime;
  let previousRecovery;
  let equipmentTimeline;

  function render(year, factory, annual, slag, demandOptions, assistedPercent, receivedPower, recyclingIntensity) {
    const specificMass = slider.valueAsNumber;
    const options = { ...demandOptions, specificMass };
    const key = JSON.stringify(options);
    if (previousFactory !== factory || previousAnnual !== annual || previousSlag !== slag || previousOptions !== key) {
      timeline = surfacePowerPlantTimeline(factory, annual, slag, options);
      previousFactory = factory;
      previousAnnual = annual;
      previousSlag = slag;
      previousOptions = key;
    }
    const row = timeline.years[year];
    label.textContent = specificMass + ' kg/kW';
    slider.setAttribute('aria-valuetext', specificMass + ' kilograms per kilowatt');
    for (const [field, element] of fields) {
      const unit = field === 'averageKW' ? ' kW' : ' kg';
      element.textContent = row[field] === null ? 'Unavailable' : row[field].toExponential() + unit;
    }
    status.textContent = row.averageKW === null ? 'Annual demand is unavailable. Enter valid mining and delivery intensities.' :
      row.unmetMass > 0 ? 'Refined material falls short of the required plant mass.' : 'Installed plant mass meets the selected year’s demand.';
    const capitalMass = launcherSlider.valueAsNumber;
    const launcherKey = capitalMass + '/' + assistedPercent;
    if (previousPowerTimeline !== timeline || previousLauncherKey !== launcherKey) {
      launcherTimeline = launcherCapitalTimeline(timeline, annual, { assistedPercent, capitalMass });
      previousPowerTimeline = timeline;
      previousLauncherKey = launcherKey;
    }
    const launcher = launcherTimeline.years[year];
    launcherLabel.textContent = kilograms.format(capitalMass) + ' kg';
    launcherSlider.setAttribute('aria-valuetext', kilograms.format(capitalMass) + ' kilograms');
    for (const [field, element] of launcherFields) element.textContent = kilograms.format(launcher[field]) + ' kg';
    if (assistedPercent === 0) {
      launcherStatus.textContent = 'Launch assistance is off.';
    } else if (capitalMass === 0) {
      launcherStatus.textContent = 'Launcher capital mass is set to zero.';
    } else if (launcher.target === 0) {
      launcherStatus.textContent = 'The capital target starts with the first planned dispatch.';
    } else if (launcher.unmetMass > 0) {
      launcherStatus.textContent = 'Refined material falls short of the launcher capital target.';
    } else {
      launcherStatus.textContent = 'The launcher capital target is funded.';
    }

    const lifetime = lifetimeSlider.valueAsNumber;
    const recoveryPercent = recoverySlider.valueAsNumber;
    if (previousLauncherTimeline !== launcherTimeline || previousLifetime !== lifetime || previousRecovery !== recoveryPercent) {
      equipmentTimeline = capitalLifetimeTimeline(launcherTimeline, factory.seedCapital, lifetime, recoveryPercent);
      previousLauncherTimeline = launcherTimeline;
      previousLifetime = lifetime;
      previousRecovery = recoveryPercent;
    }
    const equipment = equipmentTimeline.years[year];
    const lifetimeText = lifetime === 0 ? 'No scheduled retirement' : lifetime + (lifetime === 1 ? ' year' : ' years');
    lifetimeLabel.textContent = lifetimeText;
    lifetimeSlider.setAttribute('aria-valuetext', lifetimeText);
    lifetimeFields.retired.textContent = equipment.retired.toExponential() + ' kg';
    lifetimeFields.funded.textContent = equipment.installedReplacement.toExponential() + ' kg';
    lifetimeFields.virgin.textContent = equipment.annual.replacement.toExponential() + ' kg';
    lifetimeFields.backlog.textContent = equipment.backlog.toExponential() + ' kg';
    lifetimeFields.active.textContent = equipment.activeMass.toExponential() + ' kg';
    recoveryLabel.textContent = recoveryPercent + '%';
    recoverySlider.setAttribute('aria-valuetext', recoveryPercent + ' percent');
    renderSankey(recoveryDiagram, equipment.recovery, [['retired'], ['recovered', 'residue']],
      [['retired', 'recovered'], ['retired', 'residue']]);
    showQuantities(recoveryPanel, equipment.recovery, 'kg');
    const { years, radius, ...powerSettings } = receivedPower;
    const { timeline: receiverTimeline, ...receiverBudget } = receiver.render(year, equipmentTimeline, years, radius, powerSettings);
    const radiatorBudget = radiator.render(year, receiverTimeline, timeline, equipmentTimeline, recyclingIntensity);
    renderSankey(diagram, radiatorBudget.row.annual, layers, links);
    for (const element of massFields) element.textContent = radiatorBudget.row.annual[element.dataset.plantMass].toExponential() + ' kg';
    return { row, specificMass, launcherBudget: { row: launcher, capitalMass }, receiverBudget, radiatorBudget,
      replacementBudget: { row: equipment, lifetime, seedMass: factory.seedCapital, recoveryPercent } };
  }

  function specificMass() {
    return slider.valueAsNumber === defaultMass ? undefined : slider.valueAsNumber;
  }

  function launcherMass() {
    return launcherSlider.valueAsNumber === launcherRange.value ? undefined : launcherSlider.valueAsNumber;
  }

  function capitalLifetime() {
    return lifetimeSlider.valueAsNumber === lifetimeRange.value ? undefined : lifetimeSlider.valueAsNumber;
  }

  function capitalRecovery() {
    return recoverySlider.valueAsNumber === recoveryRange.value ? undefined : recoverySlider.valueAsNumber;
  }

  return { render, specificMass, launcherMass, capitalLifetime, capitalRecovery,
    rectennaMass: receiver.snapshot, radiatorMass: radiator.snapshot };
}
