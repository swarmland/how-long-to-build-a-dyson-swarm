import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const address = process.argv[2];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const [query, expected] of [['', '403 years'], ['?doubling=20&efficiency=30&thickness=200', '826 years']]) {
    await page.goto(address + query);
    await page.waitForFunction(value => document.querySelector('#result')?.textContent === value, expected);
    await page.getByText('Year-by-year results', {exact:true}).click();
    await page.locator('tbody tr').first().waitFor({state:'visible'});
    assert.ok(await page.locator('tbody tr').count() > 1);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
