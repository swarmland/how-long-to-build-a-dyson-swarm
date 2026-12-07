import { seekCompletion } from './goal-seek.js';

export function goalSeekPanel(panel, fields, getSettings, applySetting) {
  const form = panel.querySelector('form');
  const input = panel.querySelector('#goal-seek-input');
  const target = panel.querySelector('#goal-seek-year');
  const status = panel.querySelector('#goal-seek-result');
  const apply = panel.querySelector('#goal-seek-apply');
  const fieldLabels = new Map(fields.map(([key, title, unit]) => [key, { title, unit }]));
  for (const [key, { title }] of fieldLabels) input.add(new Option(title, key));

  let pending;
  function clear(message = '') {
    pending = undefined;
    status.textContent = message;
    apply.disabled = true;
  }

  form.addEventListener('input', () => clear());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const result = seekCompletion(getSettings(), input.value, target.valueAsNumber);
    if (result.status === 'unreachable') {
      clear('No value of this input reaches the collector target with the other inputs held fixed.');
      return;
    }
    const { title, unit } = fieldLabels.get(input.value);
    const label = title + ' · ' + result.value + ' ' + unit;
    const match = result.status === 'exact' ? 'Exact match' : 'Closest attainable year';
    status.textContent = match + ' · ' + label + ' · year ' + result.completionYear + '.';
    pending = { key: input.value, target: target.value, value: result.value, label,
      settings: JSON.stringify(getSettings()) };
    apply.disabled = false;
  });
  apply.addEventListener('click', () => {
    if (!pending) return;
    if (pending.key !== input.value || pending.target !== target.value ||
        pending.settings !== JSON.stringify(getSettings())) {
      clear('Find a new value for the current scenario.');
      return;
    }
    const { key, value, label } = pending;
    applySetting(key, value);
    clear('Applied to Scenario A · ' + label + '.');
  });

  return {
    render() {
      if (pending && pending.settings !== JSON.stringify(getSettings())) {
        clear('Scenario A changed. Find a new value.');
      }
    }
  };
}
