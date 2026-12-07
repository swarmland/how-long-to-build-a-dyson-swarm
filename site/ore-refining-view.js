import { defaultUsableOrePercent, oreRefiningTimeline, usableOreSource } from './ore-refining.js';
import { renderSankey, showQuantities } from './sankey.js';

const layers = [['harvested'], ['refined', 'slag'], ['delivered', 'undelivered']];
const links = [
  ['harvested', 'refined'], ['harvested', 'slag'],
  ['refined', 'delivered'], ['refined', 'undelivered']
];

export function oreRefiningPanel(panel, settings) {
  const rate = panel.querySelector('#usable-ore-percent');
  const rateValue = panel.querySelector('#usable-ore-value');
  const coverage = panel.querySelector('#ore-coverage');
  const status = panel.querySelector('#ore-status');
  const diagram = panel.querySelector('svg');
  panel.querySelector('#usable-ore-source').href = usableOreSource;
  rate.value = defaultUsableOrePercent;

  let fingerprint;
  let timeline;
  let selected;

  function render(year) {
    selected = year;
    if (!panel.open || selected === undefined) return;
    rateValue.textContent = rate.value + '% by mass';
    const scenario = settings();
    const next = JSON.stringify([scenario, rate.valueAsNumber]);
    if (next !== fingerprint) {
      timeline = oreRefiningTimeline(scenario, rate.valueAsNumber);
      fingerprint = next;
      status.textContent = timeline.completionYear === null ? 'Refined collector coverage stays below the target.' :
        'Refined collector coverage first reaches the target in year ' + timeline.completionYear + '.';
    }
    const row = timeline.years[selected];
    renderSankey(diagram, row.annual, layers, links);
    showQuantities(panel, row.annual, 'kg');
    coverage.textContent = 'Year ' + selected + ' · ' + (row.area / timeline.areaTarget * 100) +
      '% cumulative collector coverage';
  }

  rate.addEventListener('input', () => render(selected));
  panel.addEventListener('toggle', () => render(selected));
  rateValue.textContent = rate.value + '% by mass';
  return { render };
}
