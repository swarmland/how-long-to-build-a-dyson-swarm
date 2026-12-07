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

export function processFlowPanel(panel, query, settings, outcome, downloadFile, changed, downloadCsv, pvCoefficient) {
  const auditDisclosure = panel.querySelector('#equation-audit');
  const equationAudit = equationAuditPanel(auditDisclosure, downloadFile);
  const geometry = shellGeometryPanel(panel.querySelector('#shell-geometry'));
  const ore = oreRefiningPanel(panel.querySelector('#ore-refining'), settings);
  const range = panel.querySelector('#flow-year');
  const number = panel.querySelector('#flow-year-number');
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

  function showYear() {
    if (!model) return;
    range.value = selected;
    number.value = selected;
    geometry.render(outcome(), selected, settings());
    equationAudit.render(selected, settings(), pvCoefficient());
    ore.render(selected);
    const { mass } = flowAtYear(model.annual, selected);
    renderSankey(massDiagram, mass, massLayers, massLinks);
    showQuantities(massGroup, mass, 'kg');

    try {
      if (!mining.validity.valid || !delivery.validity.valid) {
        throw new RangeError('Enter nonnegative energy intensities.');
      }
      const { energy } = flowAtYear(model.annual, selected, {
        miningJoulesPerKg: mining.value === '' ? null : mining.valueAsNumber,
        deliveryJoulesPerKg: delivery.value === '' ? null : delivery.valueAsNumber
      });
      energyGroup.hidden = energy === null;
      status.textContent = energy ? '' : 'Enter both intensities to calculate energy demand.';
      if (energy) {
        renderSankey(energyDiagram, energy, energyLayers, energyLinks);
        showQuantities(energyGroup, energy, 'J');
      }
    } catch (error) {
      energyGroup.hidden = true;
      status.textContent = error.message;
    }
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
    const year = selected === undefined || selected === model?.depletionYear ? end : Math.min(selected, end);
    return {
      open: panel.open, auditOpen: auditDisclosure.open, year,
      miningJoulesPerKg: readIntensity(mining), deliveryJoulesPerKg: readIntensity(delivery)
    };
  }
  function shareParameters() {
    return {
      flow: panel.open ? 1 : undefined,
      'flow-audit-open': auditDisclosure.open ? 1 : undefined,
      'flow-year': selected,
      'flow-mining': readIntensity(mining) ?? undefined,
      'flow-delivery': readIntensity(delivery) ?? undefined
    };
  }
  return { render, shareParameters, snapshot };
}
