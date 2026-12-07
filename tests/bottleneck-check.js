import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { materialBottlenecks } from '../site/material-bottlenecks.js';

export async function checkBottlenecks(page, address) {
  await page.goto(address);
  await page.reload();
  const panel = page.locator('#bottlenecks');
  await panel.getByText('Yearly material bottlenecks', { exact: true }).click();
  const chart = panel.getByRole('img');
  const milestones = panel.getByRole('table', { name: 'Scenario A coverage and depletion milestones' });
  await milestones.getByRole('cell').first().waitFor({ state: 'visible' });
  const years = () => milestones.getByRole('cell').allTextContents();
  const year = panel.getByRole('spinbutton', { name: 'Inspect bottleneck year' });
  const readout = panel.locator('#bottleneck-readout');
  assert.deepEqual(await years(), ['337', '370', '393', '403', '444']);
  assert.equal(await year.inputValue(), '444');
  const inspection = await readout.textContent();
  for (const [label, expected] of [['Delivered film', 1.0580150052895765e22], ['Harvest curtailed', 4.793213222655338e21]]) {
    const mass = inspection.match(new RegExp(label + ' ([0-9.e+]+) kg'))?.[1];
    assert.ok(Math.abs(Number(mass) - expected) <= expected * 1e-12);
  }
  assert.ok(await chart.evaluate(canvas => {
    const context = canvas.getContext('2d');
    return context.getImageData(0, 0, canvas.width, canvas.height).data.some((byte, index) => index % 4 === 3 && byte);
  }));

  await year.press('ArrowDown');
  assert.equal(await year.inputValue(), '443');
  assert.match(await readout.textContent(), /Harvest curtailed 0e\+0 kg/);
  const before = await chart.evaluate(canvas => canvas.toDataURL());
  await page.locator('#efficiency').fill('0');
  assert.deepEqual(await years(), ['Unreachable', 'Unreachable', 'Unreachable', 'Unreachable', '444']);
  assert.equal(await year.inputValue(), '443');
  assert.match(await readout.textContent(), /Delivered film 0e\+0 kg/);
  assert.notEqual(await chart.evaluate(canvas => canvas.toDataURL()), before);

  const pending = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download annual bottleneck data (CSV)' }).click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'mercury-swarm-bottlenecks.csv');
  const [heading, ...rows] = (await readFile(await download.path(), 'utf8')).trimEnd().split(/\r?\n/);
  assert.equal(heading, 'year,potential_harvest_kg,harvested_kg,curtailed_harvest_kg,delivery_loss_kg,delivered_film_kg,' +
    'doubling_years,delivery_percent,thickness_um,initial_harvest_million_kg_per_year,usable_mercury_percent,' +
    'density_kg_per_m3,orbital_radius_thousand_km');
  const { annual } = materialBottlenecks({ efficiency: 0 });
  assert.equal(rows.length, annual.length);
  for (const [index, row] of rows.entries()) {
    const values = row.split(',').map(Number);
    const { year, potential, harvested, curtailed, undelivered, delivered } = annual[index];
    assert.equal(values[0], year);
    for (const [column, mass] of [potential, harvested, curtailed, undelivered, delivered].entries()) {
      assert.ok(Math.abs(values[column + 1] - mass) <= Math.abs(mass) * 1e-12);
    }
    assert.deepEqual(values.slice(6), [10, 0, 100, 1000, 100, 2700, 57909]);
  }
}
