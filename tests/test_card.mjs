#!/usr/bin/env node
// Render the bundled schedule dialog with fixed states.
//
//   node tests/test_card.mjs
//
// The card is a browser custom element. A tiny VM stub lets us call its
// renderSchedule() without Home Assistant, then inspect the HTML it returns.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CARD = `${ROOT}custom_components/svitlo_poltava/www/svitlo-poltava-card.js`;
const source = readFileSync(CARD, 'utf8');

const sandbox = {
  window: { customCards: [] },
  customElements: { get: () => undefined, define: () => {} },
  HTMLElement: class {},
};
vm.createContext(sandbox);
vm.runInContext(
  `${source}\n;globalThis.renderSchedule = renderSchedule;\n;globalThis.TEXT = TEXT;`,
  sandbox,
  { filename: CARD },
);

const allOn = () => Array(48).fill('on');
const windowOf = (from, to, state = 'off') => {
  const slots = allOn();
  for (let i = Math.round(from * 2); i < Math.round(to * 2); i += 1) slots[i] = state;
  return slots;
};
const hassFor = (lang, today, tomorrow) => ({
  language: lang,
  states: {
    'sensor.svitlo_poltava_3_1_electricity': {
      state: 'Grid ON',
      attributes: { today_48half: today, tomorrow_48half: tomorrow, today_outage_hours: 0 },
    },
    'binary_sensor.grid_present': { state: 'on' },
    'sensor.grid_off_today': { state: '0' },
  },
});

const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) console.log(`OK   ${name}`);
  else failures.push(`${name}${detail ? `: ${detail}` : ''}`);
};
const containsAll = (name, out, needles) => {
  const missing = needles.filter((needle) => !out.includes(needle));
  check(name, missing.length === 0, `missing ${missing.join(', ')}`);
};

check('uk title', sandbox.TEXT.uk.title === 'Графік відключень');
check('en title', sandbox.TEXT.en.title === 'Outage schedule');

const enCases = [
  {
    name: 'today empty, tomorrow has windows',
    today: allOn(),
    tomorrow: windowOf(5, 7.5),
    need: ['Today', 'No schedule for today', 'Tomorrow', '05:00–07:30'],
  },
  {
    name: 'today has windows, tomorrow not published',
    today: windowOf(9, 10.5),
    tomorrow: allOn(),
    need: ['Today', '09:00–10:30', 'Tomorrow', 'not published yet'],
  },
  {
    name: 'both days empty',
    today: allOn(),
    tomorrow: allOn(),
    need: ['No schedule for today', 'Tomorrow', 'not published yet'],
  },
  {
    name: 'both days have windows',
    today: windowOf(9, 10.5),
    tomorrow: windowOf(17, 20),
    need: ['Today', '09:00–10:30', 'Tomorrow', '17:00–20:00'],
  },
  {
    name: 'tomorrow only possible',
    today: allOn(),
    tomorrow: windowOf(7.5, 8, 'possible'),
    need: ['No schedule for today', 'Tomorrow', '07:30–08:00', 'class="part possible"'],
  },
];
for (const test of enCases) {
  const out = sandbox.renderSchedule(hassFor('en', test.today, test.tomorrow), {});
  containsAll(test.name, out, test.need);
}

const uk = sandbox.renderSchedule(hassFor('uk', allOn(), windowOf(5, 7.5)), {});
containsAll('uk labels', uk, ['Сьогодні', 'На сьогодні графіка немає', 'Завтра', '05:00–07:30']);

const manifest = JSON.parse(readFileSync(`${ROOT}custom_components/svitlo_poltava/manifest.json`, 'utf8'));
const constSource = readFileSync(`${ROOT}custom_components/svitlo_poltava/const.py`, 'utf8');
const version = constSource.match(/^VERSION = "([^"]+)"/m)?.[1];
check('manifest and const.py version match', version === manifest.version, `${version} != ${manifest.version}`);

if (failures.length) {
  console.log(`\nFAIL (${failures.length})`);
  failures.forEach((line) => console.log(`  ${line}`));
  process.exit(1);
}
console.log('\nok - card renders both days in every case');
