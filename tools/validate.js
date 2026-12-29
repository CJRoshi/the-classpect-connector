#!/usr/bin/env node
/* Data validator for The Classpect Connector.
   Usage (from the repo root):  node tools/validate.js
   Exits with code 1 if any errors are found (warnings don't fail). */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

// ── Load sources ────────────────────────────────────────────────────────────
const loadJson = (p) => {
  try { return JSON.parse(read(p)); }
  catch (e) { err(`${p}: cannot parse JSON (${e.message})`); return null; }
};

const characters = loadJson('data/characters.json');
const unlocks = loadJson('data/unlocks.json');

// Class / aspect names come straight from constants.js
const namesFrom = (src, varName) => {
  const block = src.match(new RegExp(`const ${varName}\\s*=\\s*\\{([^}]*)\\}`));
  return block ? [...block[1].matchAll(/(\w+)\s*:/g)].map((m) => m[1]) : [];
};
const constantsSrc = read('components/constants.js');
const CLASSES = namesFrom(constantsSrc, 'classesNumeric');
const ASPECTS = namesFrom(constantsSrc, 'aspectsNumeric');
if (!CLASSES.length || !ASPECTS.length) err('constants.js: could not read class/aspect names');

// Tag keys + unlock conditions come from TAG_METADATA in tags.js
const tagsSrc = read('components/tags.js');
const metaBlock = (tagsSrc.match(/const TAG_METADATA\s*=\s*\{([\s\S]*?)\n\};/) || [])[1] || '';
const TAGS = new Set([...metaBlock.matchAll(/^\s{2}'([\w-]+)':\s*\{/gm)].map((m) => m[1]));
const tagUnlocks = [...metaBlock.matchAll(/^\s{2}'([\w-]+)':\s*\{[\s\S]*?unlockCondition:\s*'([\w-]+)'/gm)]
  .map((m) => ({ tag: m[1], condition: m[2] }));
if (!TAGS.size) err('tags.js: could not read TAG_METADATA');

const HEX = /^#[0-9a-fA-F]{6}$/;
const LUNAR = ['Prospit', 'Derse', 'Dual', null];
const usedUnlocks = new Set();

// ── unlocks.json ────────────────────────────────────────────────────────────
if (unlocks) {
  for (const [key, def] of Object.entries(unlocks)) {
    if (!def || typeof def.page !== 'string') err(`unlocks.json: "${key}" needs a "page" string`);
    else if (!fs.existsSync(path.join(root, def.page))) err(`unlocks.json: "${key}" page "${def.page}" does not exist`);
  }
}
// Keys granted elsewhere (search redirects, logo spam, etc.) are listed in the
// Settings page's SECRET_REGISTRY; treat those as known too.
const settingsKeys = new Set();
try {
  const settingsSrc = read('settings.html');
  [...settingsSrc.matchAll(/keys:\s*\[([^\]]*)\]/g)].forEach((m) =>
    [...m[1].matchAll(/'([\w-]+)'/g)].forEach((k) => settingsKeys.add(k[1])));
} catch { warn('settings.html: could not read SECRET_REGISTRY keys'); }
const unlockKnown = (k) => (unlocks && Object.prototype.hasOwnProperty.call(unlocks, k)) || settingsKeys.has(k);

// tags.js unlock conditions
tagUnlocks.forEach(({ tag, condition }) => {
  usedUnlocks.add(condition);
  if (!unlockKnown(condition)) err(`tags.js: tag "${tag}" unlockCondition "${condition}" is not in unlocks.json`);
});

// ── characters.json ─────────────────────────────────────────────────────────
const checkReaction = (where, reaction) => {
  if (!Array.isArray(reaction) || reaction.length === 0) { err(`${where}: reaction must be a non-empty array`); return; }
  reaction.forEach((r, i) => {
    if (r && typeof r.image === 'string') {
      // Image reaction: { image, alt, scale } — file must exist
      if (!r.image.length) err(`${where}: reaction[${i}] has an empty "image"`);
      else if (!/^https?:/.test(r.image) && !fs.existsSync(path.join(root, r.image))) err(`${where}: reaction[${i}] image "${r.image}" does not exist`);
      if (r.alt !== undefined && typeof r.alt !== 'string') err(`${where}: reaction[${i}] alt must be a string`);
      return;
    }
    if (!r || typeof r.text !== 'string' || !r.text.length) err(`${where}: reaction[${i}] needs "text" (or an "image")`);
    if (!r || !HEX.test(r.color || '')) err(`${where}: reaction[${i}] color "${r && r.color}" is not #RRGGBB`);
  });
};

if (characters) {
  const seen = new Map();
  for (const section of ['canon', 'nonCanon']) {
    if (!characters[section]) { err(`characters.json: missing "${section}" section`); continue; }
    for (const [name, c] of Object.entries(characters[section])) {
      const where = `${section}/${name}`;
      if (seen.has(name)) err(`${where}: duplicate name (also in ${seen.get(name)})`);
      seen.set(name, section);

      if (!HEX.test(c.color || '')) err(`${where}: color "${c.color}" is not #RRGGBB`);

      if (!Array.isArray(c.classpect) || c.classpect.length !== 2) err(`${where}: classpect must be [Class, Aspect]`);
      else {
        if (!CLASSES.includes(c.classpect[0])) err(`${where}: unknown class "${c.classpect[0]}"`);
        if (!ASPECTS.includes(c.classpect[1])) err(`${where}: unknown aspect "${c.classpect[1]}"`);
      }

      if (!('lunarsway' in c) || !LUNAR.includes(c.lunarsway)) err(`${where}: lunarsway "${c.lunarsway}" must be Prospit, Derse, Dual or null`);

      if (c.reaction !== undefined) checkReaction(`${where}`, c.reaction);

      if (c.unlockable) {
        const u = c.unlockable;
        if (!u.condition) err(`${where}: unlockable needs a "condition"`);
        else {
          usedUnlocks.add(u.condition);
          if (!unlockKnown(u.condition)) err(`${where}: unlockable condition "${u.condition}" is not in unlocks.json`);
        }
        checkReaction(`${where} (unlockable)`, u.reaction);
      }

      if (c.reaction === undefined && !c.unlockable) warn(`${where}: has no reaction and no unlockable`);

      if (c.unlockCondition) {
        usedUnlocks.add(c.unlockCondition);
        if (!unlockKnown(c.unlockCondition)) err(`${where}: unlockCondition "${c.unlockCondition}" is not in unlocks.json`);
      }

      if (c.tags !== undefined) {
        if (!Array.isArray(c.tags)) err(`${where}: tags must be an array`);
        else {
          if (new Set(c.tags).size !== c.tags.length) warn(`${where}: duplicate entries in tags`);
          c.tags.forEach((t) => { if (!TAGS.has(t)) err(`${where}: unknown tag "${t}"`); });
        }
      } else warn(`${where}: no tags`);
    }
  }
}

if (unlocks) {
  // A key counts as used if any JS/HTML file (other than tools/) mentions it
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (['.git', 'node_modules', 'tools', '.vscode'].includes(e.name)) return [];
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full) : /\.(js|html)$/.test(e.name) ? [full] : [];
  });
  const sources = walk(root).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  Object.keys(unlocks).forEach((k) => {
    if (!usedUnlocks.has(k) && !sources.includes(k)) warn(`unlocks.json: "${k}" is never used`);
  });
}

// ── Report ──────────────────────────────────────────────────────────────────
warnings.forEach((w) => console.log('  warn  ' + w));
errors.forEach((e) => console.log('  ERROR ' + e));
const count = characters ? Object.values(characters).reduce((n, s) => n + Object.keys(s).length, 0) : 0;
console.log(`\nChecked ${count} characters, ${TAGS.size} tags, ${unlocks ? Object.keys(unlocks).length : 0} unlocks: ${errors.length} error(s), ${warnings.length} warning(s).`);
process.exit(errors.length ? 1 : 0);
