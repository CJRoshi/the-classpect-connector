#!/usr/bin/env node
/* Builds a tag page from a designer submission.
   Usage (from the repo root):
     node tools/make-tag-page.js path/to/submission.json            # validate + write tag/<key>.html
     node tools/make-tag-page.js path/to/submission.json --check    # validate only, write nothing
     node tools/make-tag-page.js path/to/submission.json --force    # overwrite an existing page

   Submissions come from outside authors, so everything is checked against a
   strict whitelist before any file is written: unknown keys are rejected,
   colors / paths / links are pattern-checked, and the config is embedded
   with `<` escaped so it can't break out of the <script> tag. */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const CHECK_ONLY = args.includes('--check');
const FORCE = args.includes('--force');

if (!file) {
  console.error('Usage: node tools/make-tag-page.js <submission.json> [--check] [--force]');
  process.exit(2);
}

// ── Reference data ──────────────────────────────────────────────────────────
const constantsSrc = fs.readFileSync(path.join(root, 'components/constants.js'), 'utf8');
const namesFrom = (varName) => {
  const block = constantsSrc.match(new RegExp(`const ${varName}\\s*=\\s*\\{([^}]*)\\}`));
  return block ? [...block[1].matchAll(/(\w+)\s*:/g)].map((m) => m[1]) : [];
};
const CLASSES = namesFrom('classesNumeric');
const ASPECTS = namesFrom('aspectsNumeric');
const designerLogic = require(path.join(root, 'components/tag-designer-logic.js'));
const charData = JSON.parse(fs.readFileSync(path.join(root, 'data/characters.json'), 'utf8'));
const tagsInfo = designerLogic.parseTagsSource(fs.readFileSync(path.join(root, 'components/tags.js'), 'utf8'));
const KNOWN_NAMES = new Set(['canon', 'nonCanon'].flatMap((k) => Object.keys(charData[k] || {})));

// ── Validation helpers ──────────────────────────────────────────────────────
const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);

const HEX = /^#[0-9a-fA-F]{6}$/;
const RGBA = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/;
const SLUG = /^[a-z0-9][a-z0-9-]{1,40}$/;
const IMG_PATH = /^\.\.\/images\/[A-Za-z0-9_\-. /]+$/;
const BLENDS = ['normal', 'screen', 'multiply', 'lighten', 'darken', 'overlay'];
const SPACINGS = ['space-y-2', 'space-y-3', 'space-y-4', 'space-y-6', 'space-y-8'];
const SIZE = /^\d(\.\d{1,2})?rem$/;

const checkKeys = (where, obj, allowed) => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { err(where, 'must be an object'); return false; }
  Object.keys(obj).forEach((k) => { if (!allowed.includes(k)) err(where, `unknown field "${k}"`); });
  return true;
};
const str = (where, v, max, { required = false } = {}) => {
  if (v === undefined || v === null || v === '') { if (required) err(where, 'is required'); return; }
  if (typeof v !== 'string') return err(where, 'must be text');
  if (v.length > max) err(where, `is too long (max ${max} characters)`);
  if (/[\u0000-\u001f]/.test(v)) err(where, 'contains control characters');
};
const color = (where, v, { rgba = false } = {}) => {
  if (v === undefined) return;
  if (typeof v !== 'string' || !(HEX.test(v) || (rgba && RGBA.test(v)))) err(where, `"${v}" is not a valid color (use #RRGGBB${rgba ? ' or rgba()' : ''})`);
};
const imgPath = (where, v) => {
  if (v === undefined || v === null || v === '') return;
  if (typeof v !== 'string' || !IMG_PATH.test(v) || v.slice('../images/'.length).includes('..')) {
    err(where, `"${v}" must look like ../images/folder/file.png`);
  }
};
const href = (where, v) => {
  if (typeof v !== 'string' || !(/^https?:\/\/[^\s"'<>]+$/.test(v) || /^\.\.\/[A-Za-z0-9_\-./#]+$/.test(v))) {
    err(where, `"${v}" must be an http(s) link or a ../relative page`);
  }
};

// ── Load + validate ─────────────────────────────────────────────────────────
let sub;
try { sub = JSON.parse(fs.readFileSync(file, 'utf8')); }
catch (e) { console.error(`Cannot read ${file}: ${e.message}`); process.exit(2); }

if (checkKeys('submission', sub, ['format', 'version', 'author', 'contact', 'tagKey', 'pageTitle', 'description', 'config', 'assets', 'notes', 'badge', 'searchTerms', 'characters'])) {
  if (sub.format !== 'classpect-connector-submission') err('format', 'must be "classpect-connector-submission"');
  str('author', sub.author, 80);
  str('contact', sub.contact, 120);
  str('notes', sub.notes, 1000);
  if (typeof sub.tagKey !== 'string' || !SLUG.test(sub.tagKey)) err('tagKey', 'must be lowercase letters, numbers and dashes (2-41 chars)');
  str('pageTitle', sub.pageTitle, 100, { required: true });
  str('description', sub.description, 200, { required: true });
  if (sub.assets !== undefined) {
    if (!Array.isArray(sub.assets)) err('assets', 'must be a list');
    else sub.assets.forEach((a, i) => imgPath(`assets[${i}]`, a));
  }

  // Tag badge (only needed when the tag isn't in tags.js yet)
  if (sub.badge !== undefined && checkKeys('badge', sub.badge, ['label', 'color', 'textColor'])) {
    str('badge.label', sub.badge.label, 60, { required: true });
    if (!HEX.test(sub.badge.color || '')) err('badge.color', 'must be #RRGGBB');
    if (!HEX.test(sub.badge.textColor || '')) err('badge.textColor', 'must be #RRGGBB');
  }
  if (sub.searchTerms !== undefined) {
    if (!Array.isArray(sub.searchTerms) || sub.searchTerms.length > 12) err('searchTerms', 'must be a list of up to 12 words');
    else sub.searchTerms.forEach((x, i) => str(`searchTerms[${i}]`, x, 60, { required: true }));
  }

  // Proposed characters.json changes. Names/tags are cross-checked against the live data.
  const pageTag = typeof sub.tagKey === 'string' ? sub.tagKey : '';
  const tagOk = (where, v) => {
    if (typeof v !== 'string' || !SLUG.test(v)) return err(where, `"${v}" must be a tag name like "my-tag"`);
    if (!tagsInfo.keys.has(v) && v !== pageTag) err(where, `tag "${v}" doesn't exist in tags.js`);
  };
  if (sub.characters !== undefined && checkKeys('characters', sub.characters, ['addTags', 'new'])) {
    const ch = sub.characters;
    if (ch.addTags !== undefined) {
      if (!Array.isArray(ch.addTags) || ch.addTags.length > 400) err('characters.addTags', 'must be a list of up to 400 changes');
      else ch.addTags.forEach((r, i) => {
        const w = `characters.addTags[${i}]`;
        if (!checkKeys(w, r, ['name', 'tag'])) return;
        str(`${w}.name`, r.name, 80, { required: true });
        if (typeof r.name === 'string' && !KNOWN_NAMES.has(r.name)) err(`${w}.name`, `"${r.name}" isn't in characters.json`);
        tagOk(`${w}.tag`, r.tag);
      });
    }
    if (ch.new !== undefined) {
      const seenNew = new Set();
      if (!Array.isArray(ch.new) || ch.new.length > 30) err('characters.new', 'must be a list of up to 30 characters');
      else ch.new.forEach((n, i) => {
        const w = `characters.new[${i}]`;
        if (!checkKeys(w, n, ['section', 'name', 'entry'])) return;
        if (!['canon', 'nonCanon'].includes(n.section)) err(`${w}.section`, 'must be "canon" or "nonCanon"');
        str(`${w}.name`, n.name, 80, { required: true });
        if (typeof n.name === 'string') {
          if (KNOWN_NAMES.has(n.name)) err(`${w}.name`, `"${n.name}" is already in characters.json`);
          if (seenNew.has(n.name)) err(`${w}.name`, `"${n.name}" is listed twice`);
          seenNew.add(n.name);
        }
        const e = n.entry;
        if (!checkKeys(`${w}.entry`, e, ['color', 'classpect', 'lunarsway', 'reaction', 'tags'])) return;
        if (!HEX.test(e.color || '')) err(`${w}.entry.color`, 'must be #RRGGBB');
        if (!Array.isArray(e.classpect) || e.classpect.length !== 2 || !CLASSES.includes(e.classpect[0]) || !ASPECTS.includes(e.classpect[1])) {
          err(`${w}.entry.classpect`, 'must be [Class, Aspect] using the real names');
        }
        if (!(e.lunarsway === null || ['Prospit', 'Derse', 'Dual'].includes(e.lunarsway))) err(`${w}.entry.lunarsway`, 'must be Prospit, Derse, Dual or null');
        if (!Array.isArray(e.reaction) || e.reaction.length < 1 || e.reaction.length > 10) err(`${w}.entry.reaction`, 'needs 1 to 10 reactions');
        else e.reaction.forEach((r, j) => {
          if (!checkKeys(`${w}.entry.reaction[${j}]`, r, ['text', 'color'])) return;
          str(`${w}.entry.reaction[${j}].text`, r.text, 400, { required: true });
          if (!HEX.test(r.color || '')) err(`${w}.entry.reaction[${j}].color`, 'must be #RRGGBB');
        });
        if (!Array.isArray(e.tags) || e.tags.length > 12) err(`${w}.entry.tags`, 'must be a list of up to 12 tags');
        else e.tags.forEach((t, j) => tagOk(`${w}.entry.tags[${j}]`, t));
      });
    }
  }

  const c = sub.config;
  if (checkKeys('config', c, ['theme', 'background', 'pixelated', 'linkColor', 'mutedColor', 'credit', 'sections'])) {
    if (c.theme !== undefined && checkKeys('config.theme', c.theme, ['bg', 'contentBg', 'textColor', 'accentBg', 'headerBg', 'isDark', 'boxShadow'])) {
      ['bg', 'contentBg', 'textColor', 'accentBg', 'headerBg'].forEach((k) => color(`config.theme.${k}`, c.theme[k], { rgba: true }));
      if (c.theme.isDark !== undefined && typeof c.theme.isDark !== 'boolean') err('config.theme.isDark', 'must be true or false');
      if (c.theme.boxShadow !== undefined && !/^[0-9a-z#(),.\s-]{1,80}$/i.test(c.theme.boxShadow)) err('config.theme.boxShadow', 'has unsupported characters');
    }
    imgPath('config.background', c.background);
    if (c.pixelated !== undefined && typeof c.pixelated !== 'boolean') err('config.pixelated', 'must be true or false');
    color('config.linkColor', c.linkColor);
    color('config.mutedColor', c.mutedColor);
    str('config.credit', c.credit, 300);

    if (!Array.isArray(c.sections) || c.sections.length < 1 || c.sections.length > 6) {
      err('config.sections', 'needs 1 to 6 sections');
    } else {
      c.sections.forEach((s, i) => {
        const w = `config.sections[${i}]`;
        if (!checkKeys(w, s, ['title', 'logo', 'subtitle', 'subtitleSize', 'links', 'source', 'members', 'items',
          'colorOverrides', 'linkLabels', 'spacing', 'nameSize', 'emptyText'])) return;
        str(`${w}.title`, s.title, 120, { required: true });
        str(`${w}.subtitle`, s.subtitle, 200);
        str(`${w}.emptyText`, s.emptyText, 200);
        if (s.subtitleSize !== undefined && !SIZE.test(s.subtitleSize)) err(`${w}.subtitleSize`, 'must look like 1.1rem');
        if (s.nameSize !== undefined && !SIZE.test(s.nameSize)) err(`${w}.nameSize`, 'must look like 1.2rem');
        if (s.spacing !== undefined && !SPACINGS.includes(s.spacing)) err(`${w}.spacing`, `must be one of ${SPACINGS.join(', ')}`);

        if (s.logo !== undefined && checkKeys(`${w}.logo`, s.logo, ['src', 'alt', 'blend', 'maxWidth'])) {
          imgPath(`${w}.logo.src`, s.logo.src);
          if (!s.logo.src) err(`${w}.logo.src`, 'is required when a logo is given');
          str(`${w}.logo.alt`, s.logo.alt, 120);
          if (s.logo.blend !== undefined && !BLENDS.includes(s.logo.blend)) err(`${w}.logo.blend`, `must be one of ${BLENDS.join(', ')}`);
          if (s.logo.maxWidth !== undefined && !/^\d{2,4}px$/.test(s.logo.maxWidth)) err(`${w}.logo.maxWidth`, 'must look like 380px');
        }

        if (s.links !== undefined) {
          if (!Array.isArray(s.links) || s.links.length > 6) err(`${w}.links`, 'must be a list of up to 6 links');
          else s.links.forEach((l, j) => {
            if (checkKeys(`${w}.links[${j}]`, l, ['label', 'href'])) { str(`${w}.links[${j}].label`, l.label, 80, { required: true }); href(`${w}.links[${j}].href`, l.href); }
          });
        }

        const bodies = ['source', 'members', 'items'].filter((k) => s[k] !== undefined);
        if (bodies.length !== 1) err(w, 'needs exactly one of: source, members, items');

        if (s.source !== undefined && checkKeys(`${w}.source`, s.source, ['tag', 'sections', 'exclude', 'names'])) {
          if (typeof s.source.tag !== 'string' || !SLUG.test(s.source.tag)) err(`${w}.source.tag`, 'must be a tag name like "my-tag"');
          if (s.source.sections !== undefined && (!Array.isArray(s.source.sections) || s.source.sections.some((x) => !['canon', 'nonCanon'].includes(x)))) {
            err(`${w}.source.sections`, 'must be a list of "canon" and/or "nonCanon"');
          }
          if (s.source.names !== undefined) {
            if (!Array.isArray(s.source.names) || s.source.names.length > 300) err(`${w}.source.names`, 'must be a list of up to 300 names');
            else s.source.names.forEach((n, j) => str(`${w}.source.names[${j}]`, n, 80));
          }
          if (s.source.exclude !== undefined) {
            if (!Array.isArray(s.source.exclude)) err(`${w}.source.exclude`, 'must be a list of names');
            else s.source.exclude.forEach((n, j) => str(`${w}.source.exclude[${j}]`, n, 80));
          }
        }

        if (s.members !== undefined) {
          if (!Array.isArray(s.members) || s.members.length > 60) err(`${w}.members`, 'must be a list of up to 60 characters');
          else s.members.forEach((m, j) => {
            const mw = `${w}.members[${j}]`;
            if (!checkKeys(mw, m, ['name', 'color', 'classpect', 'logo', 'label', 'note'])) return;
            str(`${mw}.name`, m.name, 80, { required: true });
            if (!HEX.test(m.color || '')) err(`${mw}.color`, 'must be #RRGGBB');
            if (!Array.isArray(m.classpect) || m.classpect.length !== 2 || !CLASSES.includes(m.classpect[0]) || !ASPECTS.includes(m.classpect[1])) {
              err(`${mw}.classpect`, 'must be [Class, Aspect] using the real names');
            }
            imgPath(`${mw}.logo`, m.logo);
            str(`${mw}.label`, m.label, 160);
            str(`${mw}.note`, m.note, 400);
          });
        }

        if (s.items !== undefined) {
          if (!Array.isArray(s.items) || s.items.length > 30) err(`${w}.items`, 'must be a list of up to 30 links');
          else s.items.forEach((it, j) => {
            const iw = `${w}.items[${j}]`;
            if (!checkKeys(iw, it, ['label', 'subtitle', 'href', 'locked'])) return;
            str(`${iw}.label`, it.label, 80, { required: true });
            str(`${iw}.subtitle`, it.subtitle, 160);
            href(`${iw}.href`, it.href);
          });
        }

        ['colorOverrides', 'linkLabels'].forEach((k) => {
          if (s[k] === undefined) return;
          if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) return err(`${w}.${k}`, 'must be an object of name: value');
          Object.entries(s[k]).forEach(([n, v]) => {
            str(`${w}.${k} name`, n, 80);
            if (k === 'colorOverrides') color(`${w}.colorOverrides["${n}"]`, v); else str(`${w}.linkLabels["${n}"]`, v, 160);
          });
        });
      });
    }
  }
}

if (sub && typeof sub.tagKey === 'string' && SLUG.test(sub.tagKey) && !tagsInfo.keys.has(sub.tagKey) && !sub.badge) {
  err('badge', `"${sub.tagKey}" isn't in tags.js yet, so the submission needs a badge (label + colors)`);
}

// ── Report / write ──────────────────────────────────────────────────────────
if (errors.length) {
  console.log(`\n${file} has ${errors.length} problem(s):\n`);
  errors.forEach((e) => console.log('  ERROR ' + e));
  process.exit(1);
}

const key = sub.tagKey;
const outPath = path.join(root, 'tag', `${key}.html`);
const missingAssets = [...new Set([
  sub.config.background,
  ...sub.config.sections.flatMap((s) => [s.logo && s.logo.src, ...(s.members || []).map((m) => m.logo)]),
  ...(sub.assets || []),
].filter(Boolean))].filter((p) => !fs.existsSync(path.join(root, 'tag', p)));

console.log(`\nSubmission OK: "${sub.pageTitle}" (tag/${key}.html) by ${sub.author || 'unknown'}`);
if (missingAssets.length) {
  console.log('\n  Images not in the repo yet (get them from the author):');
  missingAssets.forEach((p) => console.log('    ' + p.replace('../', '')));
}

// Paste-ready text for the files this tool doesn't touch.
const printSnippets = () => {
  const sn = designerLogic.snippets(sub, { charData, tagsInfo });
  const blocks = [['characters.json', sn.characters], ['tags.js', sn.tagMetadata], ['searchbar.js', sn.searchbar], ['sitemap.xml', sn.sitemap]];
  const shown = blocks.filter(([, t]) => t);
  if (!shown.length) return false;
  console.log('\nPaste-ready changes:');
  shown.forEach(([name, text]) => console.log(`\n----- ${name} -----\n${text}`));
  return true;
};

if (CHECK_ONLY) { printSnippets(); console.log('\n(--check: nothing written)'); process.exit(0); }

if (fs.existsSync(outPath) && !FORCE) {
  console.log(`\ntag/${key}.html already exists. Re-run with --force to overwrite.`);
  process.exit(1);
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const ogImage = 'https://cjroshi.github.io/the-classpect-connector/' +
  ((sub.config.background || (sub.config.sections[0].logo && sub.config.sections[0].logo.src) || '../images/logos/connector/regular.png').replace('../', ''));
const configJs = JSON.stringify(sub.config, null, 2).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

let html = fs.readFileSync(path.join(__dirname, 'tag-page-template.html'), 'utf8');
html = html
  .replace(/\{\{TITLE\}\}/g, esc(`${sub.pageTitle} - The Classpect Connector`))
  .replace(/\{\{DESCRIPTION\}\}/g, esc(sub.description))
  .replace(/\{\{KEY\}\}/g, key)
  .replace(/\{\{OG_IMAGE\}\}/g, ogImage)
  .replace('{{CONFIG}}', () => configJs);   // function form: no $-pattern surprises
fs.writeFileSync(outPath, html);

console.log(`\nWrote tag/${key}.html`);
const printed = printSnippets();
console.log('\nStill to do by hand:');
if (printed) {
  console.log('  - paste the changes above into their files (tags.js first, so the tag exists), then run: node tools/validate.js');
} else {
  console.log(`  - tags.js: add a TAG_METADATA entry for "${key}" with route '/tag/${key}' (if it should be a badge)`);
  console.log(`  - searchbar.js: add a search entry for ./tag/${key}.html`);
  console.log(`  - sitemap.xml: add https://cjroshi.github.io/the-classpect-connector/tag/${key}.html`);
  console.log('  - add the tag to the relevant characters in characters.json, then run: node tools/validate.js');
}
