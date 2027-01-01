import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const origin = process.env.MEDBRIDGE_JOURNEY_URL ? new URL(process.env.MEDBRIDGE_JOURNEY_URL).origin : 'http://127.0.0.1:5173';
const publicDemo = Boolean(process.env.MEDBRIDGE_JOURNEY_URL);
if (publicDemo && !origin.startsWith('https://')) throw new Error('Live journey requires HTTPS');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const viewport = { width: 390, height: 844 };
const button = (scope, name) => scope.getByRole('button', { name, exact: true }).click();
const fill = (scope, label, text) => scope.getByLabel(label).first().fill(text);

async function check(page, stage) {
  await page.locator('.notice[role=status]').waitFor({ state: 'hidden' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width, stage);
  const small = await page.evaluate(() =>
    Array.from(document.querySelectorAll('body *'))
      .filter((e) => e.clientWidth && parseFloat(getComputedStyle(e).fontSize) < 12.5)
      .map((e) => e.tagName),
  );
  assert.deepEqual(small, [], stage);
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  assert.deepEqual(
    audit.violations.map((v) => v.id),
    [],
    stage,
  );
  console.log('Checked', stage);
}
async function open(path) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(publicDemo ? 90000 : 12000);
  await page.goto(origin + path);
  return page;
}
async function login(role) {
  const page = await open('/login');
  await button(page, role);
  await button(page, 'Login');
  await page.waitForURL('**/dashboard');
  return page;
}
async function visit(page, path) {
  await page.locator(".demo-bottom").waitFor();
  const link = page.locator('nav a[href="' + path + '"]:visible').first();
  if (!(await link.count())) await button(page, 'More');
  await link.click();
  await page.waitForURL(origin + path);
}
try {
  const donor = await open('/');
  await donor.getByRole('heading', { name: /Unused medicine/ }).waitFor();
  await check(donor, 'home');
  await donor.goto(origin + '/register');
  await fill(donor, 'Full name', 'Sample donor');
  await fill(donor, 'Email address', randomUUID() + (publicDemo ? '@demo.medbridge.invalid' : '@example.invalid'));
  await fill(donor, 'Password', randomUUID());
  await button(donor, 'Create account');
  await donor.waitForURL('**/dashboard');
  await visit(donor, '/donations/new');
  await button(donor, 'Use synthetic sample details');
  const title = await donor.getByLabel('Medicine name').inputValue();
  const expiry = await donor.getByLabel('Expiry date').inputValue();
  await button(donor, 'Continue →');
  const downloaded = donor.waitForEvent('download');
  await button(donor, 'Download synthetic sample label');
  const sample = await downloaded;
  await donor.locator('input[type=file]').setInputFiles({name: sample.suggestedFilename(), mimeType: 'image/png', buffer: await readFile(await sample.path())});
  await donor.getByRole('checkbox').check();
  await button(donor, 'Continue →');
  for (const box of await donor.getByRole('checkbox').all()) await box.check();
  await fill(donor, 'Storage conditions', 'Sample carton');
  await button(donor, 'Continue →');
  await check(donor, 'donation review');
  await button(donor, 'Submit for review');
  await donor.waitForURL('**/donations');
  const admin = await login('Admin');
  await visit(admin, '/donations');
  const listing = admin.locator('article').filter({ hasText: title });
  await listing.getByText(expiry, { exact: true }).waitFor();
  await fill(listing, 'Review note', 'Synthetic test fixture');
  await button(listing, 'Approve listing');
  await listing.getByText('Approved', { exact: true }).waitFor();
  await check(admin, 'admin approval');
  const ngo = await login('Verified NGO');
  await visit(ngo, '/browse');
  await fill(ngo, 'Search by medicine', title);
  await ngo.getByText(expiry, { exact: true }).waitFor();
  await button(ngo, 'Request');
  await fill(ngo, 'Note to the donor', 'Test request');
  await button(ngo, 'Send request');
  await ngo.waitForURL('**/requests');
  await visit(donor, '/requests');
  await fill(donor, 'Decision note', 'One sample pack');
  await button(donor, 'Accept request');
  await fill(donor, 'Collection instructions', 'Sample desk');
  await button(donor, 'Schedule collection');
  await button(donor, 'Reveal my handoff code');
  const code = await donor.locator('output').innerText();
  await visit(ngo, '/collections');
  const request = ngo.locator('article').filter({ hasText: title });
  await fill(request, 'four-digit', code);
  await button(request, 'Confirm collection');
  await request.getByText('Collected', { exact: true }).waitFor();
  await check(ngo, 'collection');
  await visit(ngo, '/notifications');
  await ngo.getByRole('button', { name: 'Mark all as read' }).waitFor();
  await check(ngo, 'notifications');
} finally {
  await browser.close();
}
