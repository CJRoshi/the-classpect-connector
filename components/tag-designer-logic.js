/* =========================================================================
   TAG DESIGNER LOGIC — pure functions behind tag/designer.html.
   ========================================================================= */

const TagDesignerLogic = (() => {
  const HEX   = /^#[0-9a-fA-F]{6}$/;
  const RGBA  = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/;
  const SLUG  = /^[a-z0-9][a-z0-9-]{1,40}$/;
  const IMG   = /^\.\.\/images\/[A-Za-z0-9_\-. /]+$/;
  const HREF_ABS = /^https?:\/\/[^\s"'<>]+$/;
  const HREF_REL = /^\.\.\/[A-Za-z0-9_\-./#]+$/;
  const BLENDS = ['normal', 'screen', 'multiply', 'lighten', 'darken', 'overlay'];
  const LUNAR  = ['', 'Prospit', 'Derse', 'Dual'];          // '' = none (stored as null)
  const CHAR_SECTIONS = ['canon', 'nonCanon'];

  const classNames  = () => (typeof classesNumeric !== 'undefined' ? Object.keys(classesNumeric) : []);
  const aspectNames = () => (typeof aspectsNumeric !== 'undefined' ? Object.keys(aspectsNumeric) : []);

  const newSection = () => ({
    title: '', logoSrc: '', logoAlt: '', logoBlend: 'normal', logoMaxWidth: '380',
    subtitle: '', links: [],
    picks: [],                            // roster names to show here; empty = everyone in the roster
    emptyText: '',
    colorOverrides: [], linkLabels: [],
  });

  const newMember = () => ({
    name: '', color: '#888888', cls: 'Heir', asp: 'Breath', logo: '', label: '', note: '',
  });

  /* A character to add to characters.json. */
  const newChar = () => ({
    section: 'nonCanon', name: '', color: '#888888', cls: 'Heir', asp: 'Breath', lunar: '',
    useTag: true, extraTags: '', reactions: [{ text: '', color: '' }],
  });
  const newCharTag = () => ({ name: '', tag: '' });

  const initialForm = () => ({
    author: '', contact: '', notes: '',
    tagKey: '', pageTitle: '', description: '',
    badge: { label: '', color: '#666666', textColor: '#ffffff' }, searchTerms: '',
    charTags: [], newChars: [], handChars: [],
    theme: { bg: '#626262', contentBg: '#d0d0d0', textColor: '#000000', accentBg: '#a0a0a0', headerBg: '', isDark: false },
    background: '', pixelated: false,
    linkColor: '#0000ee', mutedColor: '#4b5563', credit: '',
    sections: [newSection()],
  });

  const t = (v) => (typeof v === 'string' ? v.trim() : '');

  /* ── form → config ─────────────────────────────────────────────────────── */
  /* Which roster entries a section shows (no picks = everyone). Unresolved entries are skipped. */
  const pickFromRoster = (s, roster) => {
    const picks = s.picks || [];
    return roster.filter((r) => r.cls && r.asp && (!picks.length || picks.includes(r.name)));
  };

  const buildSection = (s, roster) => {
    const out = { title: t(s.title) };

    if (t(s.logoSrc)) {
      out.logo = { src: t(s.logoSrc) };
      if (t(s.logoAlt)) out.logo.alt = t(s.logoAlt);
      if (s.logoBlend && s.logoBlend !== 'normal') out.logo.blend = s.logoBlend;
      const w = parseInt(s.logoMaxWidth, 10);
      if (w && w !== 380) out.logo.maxWidth = `${w}px`;
    }
    if (t(s.subtitle)) out.subtitle = t(s.subtitle);

    const links = (s.links || [])
      .filter((l) => t(l.label) || t(l.href))
      .map((l) => ({ label: t(l.label), href: t(l.href) }));
    if (links.length) out.links = links;

    out.members = pickFromRoster(s, roster).map((r) => {
      const o = { name: r.name, color: r.color, classpect: [r.cls, r.asp] };
      if (t(r.logo))  o.logo  = t(r.logo);
      if (t(r.label)) o.label = t(r.label);
      if (t(r.note))  o.note  = t(r.note);
      return o;
    });
    if (t(s.emptyText)) out.emptyText = t(s.emptyText);

    const toMap = (rows, valueKey) => {
      const m = {};
      (rows || []).forEach((r) => { if (t(r.name) && t(r[valueKey])) m[t(r.name)] = t(r[valueKey]); });
      return m;
    };
    const co = toMap(s.colorOverrides, 'color');
    const ll = toMap(s.linkLabels, 'text');
    if (Object.keys(co).length) out.colorOverrides = co;
    if (Object.keys(ll).length) out.linkLabels = ll;
    return out;
  };

  /* The roster: everyone this page is about. */
  const rosterOf = (form, charData) => {
    const pageTag = t(form.tagKey);
    const out = [];
    const seen = new Set();
    const add = (r) => { if (r.name && !seen.has(r.name)) { seen.add(r.name); out.push(r); } };
    const fromData = (name, origin) => {
      CHAR_SECTIONS.forEach((k) => {
        const c = charData && charData[k] && charData[k][name];
        if (c) add({ name, group: k, color: c.color, cls: (c.classpect || [])[0], asp: (c.classpect || [])[1], origin });
      });
    };
    (form.charTags || []).forEach((r) => { if (t(r.name)) fromData(t(r.name), 'existing'); });
    if (charData && pageTag) CHAR_SECTIONS.forEach((k) => Object.entries(charData[k] || {}).forEach(([name, c]) => { if ((c.tags || []).includes(pageTag)) fromData(name, 'tagged'); }));
    (form.newChars || []).forEach((c) => add({ name: t(c.name), group: c.section, color: t(c.color), cls: c.cls, asp: c.asp, origin: 'new' }));
    (form.handChars || []).forEach((m) => add({ name: t(m.name), group: 'hand', color: t(m.color), cls: m.cls, asp: m.asp, logo: m.logo, label: m.label, note: m.note, origin: 'hand' }));
    const rank = { canon: 0, nonCanon: 1, hand: 2 };
    return out.map((r, i) => [r, i]).sort((a, b) => (rank[a[0].group] - rank[b[0].group]) || (a[1] - b[1])).map((x) => x[0]);
  };

  const buildConfig = (form, charData) => {
    const th = form.theme || {};
    const theme = { bg: t(th.bg), contentBg: t(th.contentBg), textColor: t(th.textColor), accentBg: t(th.accentBg) };
    if (t(th.headerBg)) theme.headerBg = t(th.headerBg);
    theme.isDark = !!th.isDark;

    const cfg = { theme };
    if (t(form.background)) cfg.background = t(form.background);
    if (form.pixelated) cfg.pixelated = true;
    if (t(form.linkColor))  cfg.linkColor  = t(form.linkColor);
    if (t(form.mutedColor)) cfg.mutedColor = t(form.mutedColor);
    if (t(form.credit)) cfg.credit = t(form.credit);
    const roster = rosterOf(form, charData);
    cfg.sections = (form.sections || []).map((s) => buildSection(s, roster));
    return cfg;
  };

  /* Every image path the page refers to (authors must send these files). */
  const assets = (form) => {
    const list = [t(form.background)];
    (form.sections || []).forEach((s) => {
      list.push(t(s.logoSrc));
    });
    (form.handChars || []).forEach((m) => list.push(t(m.logo)));
    return [...new Set(list.filter(Boolean))];
  };

  /* Proposed edits to characters.json, in submission form. */
  const buildCharacters = (form) => {
    const addTags = (form.charTags || [])
      .filter((r) => t(r.name))
      .map((r) => ({ name: t(r.name), tag: t(r.tag) || t(form.tagKey) }));
    const fresh = (form.newChars || []).filter((c) => t(c.name)).map((c) => {
      const tags = [];
      if (t(form.tagKey)) tags.push(t(form.tagKey));   // every roster character carries the page's tag
      t(c.extraTags).split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => { if (!tags.includes(x)) tags.push(x); });
      const color = t(c.color);
      const entry = {
        color,
        classpect: [c.cls, c.asp],
        lunarsway: c.lunar || null,
        reaction: (c.reactions || []).filter((r) => t(r.text)).map((r) => ({ text: t(r.text), color: t(r.color) || color })),
        tags,
      };
      return { section: c.section, name: t(c.name), entry };
    });
    if (!addTags.length && !fresh.length) return null;
    const out = {};
    if (addTags.length) out.addTags = addTags;
    if (fresh.length) out.new = fresh;
    return out;
  };

  const buildSubmission = (form, charData) => {
    const sub = {
      format: 'classpect-connector-submission',
      version: 1,
    };
    if (t(form.author))  sub.author  = t(form.author);
    if (t(form.contact)) sub.contact = t(form.contact);
    sub.tagKey = t(form.tagKey);
    sub.pageTitle = t(form.pageTitle);
    sub.description = t(form.description);
    sub.config = buildConfig(form, charData);
    if (t(form.badge && form.badge.label)) {
      sub.badge = { label: t(form.badge.label), color: t(form.badge.color), textColor: t(form.badge.textColor) };
    }
    const terms = t(form.searchTerms).split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (terms.length) sub.searchTerms = [...new Set(terms)];
    const chars = buildCharacters(form);
    if (chars) sub.characters = chars;
    const a = assets(form);
    if (a.length) sub.assets = a;
    if (t(form.notes)) sub.notes = t(form.notes);
    return sub;
  };

  /* ── validation (friendly mirror of tools/make-tag-page.js) ────────────── */
  const colorOk = (v, rgba) => HEX.test(v) || (rgba && RGBA.test(v));

  const problems = (form, ctx = {}) => {
    const p = [];
    const charData = ctx.charData || null;          // characters.json (optional)
    const existingTags = ctx.existingTags || null;  // Set of tag keys from tags.js (optional)
    if (!SLUG.test(t(form.tagKey))) p.push('Tag key: use lowercase letters, numbers and dashes (e.g. "my-tag").');
    if (!t(form.pageTitle)) p.push('Page title (browser tab / link preview) is required.');
    if (!t(form.description)) p.push('Page description (link preview) is required.');

    const th = form.theme || {};
    [['bg', 'Page background'], ['contentBg', 'Content box'], ['textColor', 'Text'], ['accentBg', 'Accent']].forEach(([k, label]) => {
      if (!colorOk(t(th[k]), k === 'bg' || k === 'contentBg')) p.push(`${label} color must be #RRGGBB${k === 'bg' || k === 'contentBg' ? ' or rgba(...)' : ''}.`);
    });
    if (t(th.headerBg) && !colorOk(t(th.headerBg), true)) p.push('Header color must be #RRGGBB or rgba(...).');
    if (!colorOk(t(form.linkColor), false)) p.push('Link color must be #RRGGBB.');
    if (!colorOk(t(form.mutedColor), false)) p.push('Subtitle color must be #RRGGBB.');
    if (t(form.background) && !IMG.test(t(form.background))) p.push('Wallpaper path must look like ../images/yourtag/wallpaper.png');

    const secs = form.sections || [];
    const roster = rosterOf(form, charData);
    if (secs.length < 1) p.push('Add at least one section.');
    secs.forEach((s, i) => {
      const n = `Section ${i + 1}`;
      if (!t(s.title)) p.push(`${n}: a title is required.`);
      if (t(s.logoSrc) && !IMG.test(t(s.logoSrc))) p.push(`${n}: logo path must look like ../images/yourtag/logo.png`);
      (s.links || []).forEach((l, j) => {
        if (!t(l.label) && !t(l.href)) return;
        if (!t(l.label)) p.push(`${n}: link ${j + 1} needs a label.`);
        if (!(HREF_ABS.test(t(l.href)) || HREF_REL.test(t(l.href)))) p.push(`${n}: link ${j + 1} must start with http:// or https://`);
      });
      if (!pickFromRoster(s, roster).length && !t(s.emptyText)) p.push(`${n}: nobody is listed (add characters, or set a "nobody listed" text).`);
      ['colorOverrides', 'linkLabels'].forEach((k) => {
        (s[k] || []).forEach((r) => {
          if (k === 'colorOverrides' && t(r.name) && t(r.color) && !HEX.test(t(r.color))) p.push(`${n}: color swap for "${t(r.name)}" must be #RRGGBB.`);
        });
      });
    });

    /* Badge (only needed when the tag doesn't exist yet) */
    const tagIsNew = !existingTags || !existingTags.has(t(form.tagKey));
    if (tagIsNew && SLUG.test(t(form.tagKey))) {
      if (!t((form.badge || {}).label)) p.push('Tag badge: give the tag a label (this is a new tag, so it needs a badge).');
      if (!HEX.test(t((form.badge || {}).color))) p.push('Tag badge: background color must be #RRGGBB.');
      if (!HEX.test(t((form.badge || {}).textColor))) p.push('Tag badge: text color must be #RRGGBB.');
    }

    /* Character changes */
    const allNames = new Set(charData ? CHAR_SECTIONS.flatMap((k) => Object.keys(charData[k] || {})) : []);
    const knownTags = existingTags;
    const pageTags = new Set([t(form.tagKey)].filter(Boolean));
    (form.handChars || []).forEach((m, i) => {
      if (!t(m.name)) return;
      const w = `Display-only character ${i + 1} (${t(m.name)})`;
      if (!HEX.test(t(m.color))) p.push(`${w}: color must be #RRGGBB.`);
      if (!classNames().includes(m.cls) || !aspectNames().includes(m.asp)) p.push(`${w}: pick a class and aspect.`);
      if (t(m.logo) && !IMG.test(t(m.logo))) p.push(`${w}: logo path must look like ../images/yourtag/name.png`);
    });
    (form.charTags || []).forEach((r, i) => {
      if (!t(r.name)) return;
      const w = `Tag change ${i + 1}`;
      if (charData && !allNames.has(t(r.name))) p.push(`${w}: "${t(r.name)}" isn't in characters.json (add as a new character instead).`);
      const tag = t(r.tag) || t(form.tagKey);
      if (!SLUG.test(tag)) p.push(`${w}: pick a valid tag.`);
      else if (knownTags && !knownTags.has(tag) && tag !== t(form.tagKey)) p.push(`${w}: tag "${tag}" doesn't exist yet.`);
    });
    const seen = new Set();
    (form.newChars || []).forEach((c, i) => {
      if (!t(c.name)) return;
      const w = `New character ${i + 1} (${t(c.name)})`;
      if (seen.has(t(c.name))) p.push(`${w}: listed twice.`);
      seen.add(t(c.name));
      if (allNames.has(t(c.name))) p.push(`${w}: a character with this name is already in characters.json.`);
      if (!CHAR_SECTIONS.includes(c.section)) p.push(`${w}: pick canon or non-canon.`);
      if (!HEX.test(t(c.color))) p.push(`${w}: color must be #RRGGBB.`);
      if (!classNames().includes(c.cls) || !aspectNames().includes(c.asp)) p.push(`${w}: pick a class and aspect.`);
      if (!LUNAR.includes(c.lunar || '')) p.push(`${w}: lunar sway must be Prospit, Derse, Dual or none.`);
      const rx = (c.reactions || []).filter((r) => t(r.text));
      if (!rx.length) p.push(`${w}: add at least one reaction (what they say on their page).`);
      rx.forEach((r, j) => { if (t(r.color) && !HEX.test(t(r.color))) p.push(`${w}: reaction ${j + 1} color must be #RRGGBB (or blank to use their color).`); });
      t(c.extraTags).split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => {
        if (!SLUG.test(x)) p.push(`${w}: "${x}" isn't a valid tag name.`);
        else if (knownTags && !knownTags.has(x) && !pageTags.has(x)) p.push(`${w}: tag "${x}" doesn't exist.`);
      });
    });
    return p;
  };

  /* ── characters.json preview + paste-ready snippets ───────────────────── */
  /* Returns a copy of `data` (characters.json) with the form's proposed
     tag additions and new characters applied, for the live preview. */
  const applyCharacterChanges = (data, form) => {
    if (!data) return data;
    const out = { canon: { ...(data.canon || {}) }, nonCanon: { ...(data.nonCanon || {}) } };
    const chars = buildCharacters(form);
    if (!chars) return out;
    (chars.addTags || []).forEach(({ name, tag }) => {
      CHAR_SECTIONS.forEach((k) => {
        if (out[k][name]) {
          const tags = out[k][name].tags || [];
          if (!tags.includes(tag)) out[k][name] = { ...out[k][name], tags: [...tags, tag] };
        }
      });
    });
    (chars.new || []).forEach(({ section, name, entry }) => {
      if (CHAR_SECTIONS.includes(section) && !out.canon[name] && !out.nonCanon[name]) out[section][name] = entry;
    });
    return out;
  };

  /* Tag keys and the next free TAG_PRIORITY, read from tags.js source text. */
  const parseTagsSource = (src) => {
    const meta = ((src || '').match(/const TAG_METADATA\s*=\s*\{([\s\S]*?)\n\};/) || [])[1] || '';
    const keys = new Set([...meta.matchAll(/^\s{2}'([\w-]+)':\s*\{/gm)].map((m) => m[1]));
    const pri = ((src || '').match(/const TAG_PRIORITY\s*=\s*\{([\s\S]*?)\n\};/) || [])[1] || '';
    const nums = [...pri.matchAll(/'[\w-]+':\s*(\d+)/g)].map((m) => Number(m[1])).filter((n) => n < 999);
    return { keys, nextPriority: nums.length ? Math.max(...nums) + 1 : 100 };
  };

  const jsStr = (v) => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

  /* Paste-ready text for everything that lives outside the page file.
     sub: a submission object; ctx: { charData, tagsInfo: {keys,nextPriority}, today } */
  const snippets = (sub, ctx = {}) => {
    const out = {};
    const key = sub.tagKey;
    const c = sub.characters;
    const charData = ctx.charData || {};

    if (c) {
      const lines = [];
      (c.addTags || []).forEach(({ name, tag }) => {
        const sec = CHAR_SECTIONS.find((k) => (charData[k] || {})[name]);
        const before = sec ? ((charData[sec][name].tags) || []) : null;
        const after = before ? (before.includes(tag) ? before : [...before, tag]) : [tag];
        lines.push(`// ${sec ? `data/characters.json > ${sec} > "${name}"` : `"${name}" (not found)`}: set the tags to`);
        lines.push(`"tags": ${JSON.stringify(after)}`);
        lines.push('');
      });
      CHAR_SECTIONS.forEach((k) => {
        const fresh = (c.new || []).filter((n) => n.section === k);
        if (!fresh.length) return;
        lines.push(`// data/characters.json > "${k}": add ${fresh.length === 1 ? 'this entry' : 'these entries'}`);
        fresh.forEach((n) => {
          const body = JSON.stringify({ [n.name]: n.entry }, null, 2).split('\n').slice(1, -1).map((l) => '  ' + l).join('\n');
          lines.push(body + ',');
        });
        lines.push('');
      });
      out.characters = lines.join('\n').trimEnd();
    }

    const tagsInfo = ctx.tagsInfo;
    if (sub.badge && !(tagsInfo && tagsInfo.keys.has(key))) {
      const b = sub.badge;
      out.tagMetadata =
        `// components/tags.js > TAG_METADATA\n` +
        `  ${jsStr(key)}: {\n    label: ${jsStr(b.label)},\n    color: ${jsStr(b.color)},\n    textColor: ${jsStr(b.textColor)},\n    route: ${jsStr('/tag/' + key)}\n  },\n` +
        `// components/tags.js > TAG_PRIORITY\n  ${jsStr(key)}: ${tagsInfo ? tagsInfo.nextPriority : 103},`;
      const terms = sub.searchTerms && sub.searchTerms.length ? sub.searchTerms : [b.label.toLowerCase(), key];
      out.searchbar =
        `// components/searchbar.js (next to the other tag pages)\n` +
        `    pages.push({\n      type: 'tag',\n      display: ${jsStr(b.label)},\n      path: ${jsStr('./tag/' + key + '.html')},\n      searchTerms: [${[...new Set(terms)].map(jsStr).join(', ')}],\n      isExternal: true\n    });`;
    }
    out.sitemap =
      `<!-- sitemap.xml -->\n  <url>\n    <loc>https://cjroshi.github.io/the-classpect-connector/tag/${key}.html</loc>\n` +
      `    <lastmod>${ctx.today || new Date().toISOString().slice(0, 10)}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.6</priority>\n  </url>`;
    return out;
  };

  /* ── submission → form (for "load a saved submission") ─────────────────── */
  const formFromSubmission = (sub) => {
    const f = initialForm();
    if (!sub || typeof sub !== 'object') return f;
    f.author = sub.author || ''; f.contact = sub.contact || ''; f.notes = sub.notes || '';
    f.tagKey = sub.tagKey || ''; f.pageTitle = sub.pageTitle || ''; f.description = sub.description || '';
    if (sub.badge) f.badge = { label: sub.badge.label || '', color: sub.badge.color || '#666666', textColor: sub.badge.textColor || '#ffffff' };
    f.searchTerms = (sub.searchTerms || []).join(', ');
    const ch = sub.characters || {};
    f.charTags = (ch.addTags || []).map((r) => ({ name: r.name || '', tag: r.tag || '' }));
    f.newChars = (ch.new || []).map((n) => {
      const e = n.entry || {};
      const tags = e.tags || [];
      return {
        section: n.section || 'nonCanon', name: n.name || '', color: e.color || '#888888',
        cls: (e.classpect || [])[0] || 'Heir', asp: (e.classpect || [])[1] || 'Breath', lunar: e.lunarsway || '',
        useTag: tags.includes(sub.tagKey), extraTags: tags.filter((x) => x !== sub.tagKey).join(', '),
        reactions: (e.reaction || []).map((r) => ({ text: r.text || '', color: r.color === e.color ? '' : (r.color || '') })),
      };
    });
    const c = sub.config || {};
    const th = c.theme || {};
    f.theme = {
      bg: th.bg || f.theme.bg, contentBg: th.contentBg || f.theme.contentBg,
      textColor: th.textColor || f.theme.textColor, accentBg: th.accentBg || f.theme.accentBg,
      headerBg: th.headerBg || '', isDark: !!th.isDark,
    };
    f.background = c.background || ''; f.pixelated = !!c.pixelated;
    f.linkColor = c.linkColor || f.linkColor; f.mutedColor = c.mutedColor || f.mutedColor;
    f.credit = c.credit || '';
    f.sections = (c.sections || []).map((s) => {
      const o = newSection();
      o.title = s.title || ''; o.subtitle = s.subtitle || ''; o.emptyText = s.emptyText || '';
      if (s.logo) {
        o.logoSrc = s.logo.src || ''; o.logoAlt = s.logo.alt || '';
        o.logoBlend = s.logo.blend || 'normal';
        o.logoMaxWidth = String(parseInt(s.logo.maxWidth, 10) || 380);
      }
      o.links = (s.links || []).map((l) => ({ label: l.label || '', href: l.href || '' }));
      const rosterNames = new Set([...f.charTags.map((r) => r.name), ...f.newChars.map((n) => n.name)]);
      const mem = s.members || (s.source && s.source.names ? s.source.names.map((name) => ({ name })) : []);
      o.picks = mem.map((m) => m.name || '');
      mem.forEach((m) => {
        if (!m.name || rosterNames.has(m.name) || !m.classpect) return;       // existing characters are looked up, not copied
        if (f.handChars.some((x) => x.name === m.name)) return;
        f.handChars.push({
          name: m.name, color: m.color || '#888888',
          cls: (m.classpect || [])[0] || 'Heir', asp: (m.classpect || [])[1] || 'Breath',
          logo: m.logo || '', label: m.label || '', note: m.note || '',
        });
      });
      o.colorOverrides = Object.entries(s.colorOverrides || {}).map(([name, color]) => ({ name, color }));
      o.linkLabels = Object.entries(s.linkLabels || {}).map(([name, text]) => ({ name, text }));
      return o;
    });
    if (!f.sections.length) f.sections = [newSection()];
    return f;
  };

  return {
    BLENDS, LUNAR, CHAR_SECTIONS, newSection, newMember, newChar, newCharTag, initialForm,
    buildConfig, buildCharacters, rosterOf, pickFromRoster, buildSubmission, assets, problems, formFromSubmission,
    applyCharacterChanges, parseTagsSource, snippets,
    classNames, aspectNames,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = TagDesignerLogic;
