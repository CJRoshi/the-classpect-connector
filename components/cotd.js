/* =========================
   CLASSPECT OF THE DAY - date keys, guessing and scoring
   Requires: constants.js (classesNumeric, aspectsNumeric, polarityValueString),
             settings.js (Settings), links.js (ClasspectLink),
             index.html's classInverses / aspectInverses
   ========================= */

const COTD_MAX = 10;
const COTD_STORE = 'cc.cotdGuesses';        // { 'YYYY-MM-DD': { cls, asp } } keyed by the day being guessed
const COTD_KEEP_DAYS = 60;

/* ---- date keys (US Eastern) ---- */
const cotdDateKey = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

const cotdAddDays = (key, n) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/* The classpect for a date key: FNV-1a hash of the key -> one of 14 x 12. */
const classpectForKey = (key) => {
  const classes = Object.keys(classesNumeric);
  const aspects = Object.keys(aspectsNumeric);
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  const idx = (h >>> 0) % (classes.length * aspects.length);
  return { cls: classes[Math.floor(idx / aspects.length)], asp: aspects[idx % aspects.length] };
};

/* ---- scoring ---- */
const cotdTotal = (c, a) => classesNumeric[c] + aspectsNumeric[a];
const cotdSameGroup = (inv, a, b) => a === b || inv[a].slice(0, 3).includes(b);
const cotdNameByValue = (map, v) => Object.keys(map).find((k) => map[k] === v);

/* Siblings keep the total, shadows negate it; both swap the class for a pair,
   quasipair or antipair of it (same rule as the classpect pages). */
const cotdRelated = (cls, asp) => {
  const T = cotdTotal(cls, asp);
  const siblings = new Set();
  const shadows = new Set();
  [0, 1, 2].forEach((i) => {
    const nc = classInverses[cls][i];
    const sa = cotdNameByValue(aspectsNumeric, T - classesNumeric[nc]);
    const ha = cotdNameByValue(aspectsNumeric, -T - classesNumeric[nc]);
    if (sa) siblings.add(`${nc}|${sa}`);
    if (ha) shadows.add(`${nc}|${ha}`);
  });
  return { siblings, shadows };
};

/* 10 points:
     Class    4 exact, 2 same group          Total value  2 exact
     Aspect   4 exact, 2 same group          Sibling/shadow of the answer  3
   (An exact class or aspect replaces its group credit, so a perfect guess is
   exactly 10 and the best non-exact guess is 9.) */
const scoreCotdGuess = (guess, target) => {
  const cExact = guess.cls === target.cls;
  const aExact = guess.asp === target.asp;
  const cGroup = cotdSameGroup(classInverses, target.cls, guess.cls);
  const aGroup = cotdSameGroup(aspectInverses, target.asp, guess.asp);
  const gT = cotdTotal(guess.cls, guess.asp);
  const tT = cotdTotal(target.cls, target.asp);
  const rel = cotdRelated(target.cls, target.asp);
  const key = `${guess.cls}|${guess.asp}`;
  const isSibling = rel.siblings.has(key);
  const isShadow = rel.shadows.has(key);

  const rows = [
    { key: 'class',  label: 'Class',  max: 4, points: cExact ? 4 : cGroup ? 2 : 0, level: cExact ? 'exact' : cGroup ? 'group' : 'none' },
    { key: 'aspect', label: 'Aspect', max: 4, points: aExact ? 4 : aGroup ? 2 : 0, level: aExact ? 'exact' : aGroup ? 'group' : 'none' },
    { key: 'total',  label: 'Total value', max: 2, points: gT === tT ? 2 : 0, level: gT === tT ? 'exact' : 'none', values: [gT, tT] },
    { key: 'related', label: 'Sibling or shadow', max: 3, points: isSibling || isShadow ? 3 : 0, level: isSibling ? 'sibling' : isShadow ? 'shadow' : 'neither' },
  ];
  return { rows, total: rows.reduce((s, r) => s + r.points, 0), max: COTD_MAX };
};

/* ---- storage ---- */
const loadCotdGuesses = () => {
  try { return JSON.parse(window.localStorage.getItem(COTD_STORE)) || {}; } catch (_) { return {}; }
};
const saveCotdGuess = (forKey, guess, todayKey) => {
  const all = loadCotdGuesses();
  all[forKey] = guess;
  const cutoff = cotdAddDays(todayKey, -COTD_KEEP_DAYS);
  Object.keys(all).forEach((k) => { if (k < cutoff) delete all[k]; });
  try { window.localStorage.setItem(COTD_STORE, JSON.stringify(all)); } catch (_) { /* storage blocked */ }
  return all;
};

/* ---- text ---- */
const COTD_ROW_NOTES = {
  class:   { exact: 'Bullseye!', group: 'Right family', none: 'Not even close' },
  aspect:  { exact: 'Bullseye!', group: 'Right family', none: 'Not even close' },
  total:   { exact: 'The numbers agree', none: null },
  related: { sibling: 'A sibling, spooky close', shadow: 'You caught its shadow', neither: 'No kin at all' },
};
const cotdVerdict = (n) =>
  n >= 10 ? 'Well done! A perfect match.' :
  n === 9 ? 'One step from greatness.' :
  n >= 7  ? 'You have strong vision.' :
  n >= 5  ? 'It seems murky, but something is there. You\'re on the right track.' :
  n >= 3  ? 'Your vision is clouded. You could do better.' :
  n >= 1  ? 'Seems opaque. You\'re not seeing clearly.' :
  'You are blind to the truth. You see nothing.';

const COTD_CSS = `
.cotd-layout { display: grid; grid-template-columns: 1fr; gap: 16px; justify-items: center; align-items: start; }
@media (min-width: 820px) { .cotd-layout { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr) minmax(0, 1fr); } }
.cotd-layout > * { width: 100%; max-width: 340px; }
`;

/* ---- UI ---- */
/* Left: the day's classpect (children). Middle: how yesterday's guess did.
   Right: tomorrow's guess. Stacks vertically on narrow screens. */
const CotdPanel = ({ todayKey, target, onNavigate, theme, children }) => {
  const tomorrowKey = cotdAddDays(todayKey, 1);
  const [guesses, setGuesses] = React.useState(loadCotdGuesses);
  const classes = Object.keys(classesNumeric);
  const aspects = Object.keys(aspectsNumeric);
  const saved = guesses[tomorrowKey];
  const [cls, setCls] = React.useState(saved ? saved.cls : '');
  const [asp, setAsp] = React.useState(saved ? saved.asp : '');
  React.useEffect(() => {
    const g = loadCotdGuesses()[tomorrowKey];
    setGuesses(loadCotdGuesses());
    setCls(g ? g.cls : ''); setAsp(g ? g.asp : '');
  }, [tomorrowKey]);

  const fg = theme?.textColor || '#000';
  const muted = theme?.isDark ? '#aaaaaa' : '#4b5563';
  const panel = { background: theme?.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.55)', border: `1px solid ${theme?.isDark ? '#555' : '#9ca3af'}`, borderRadius: 6, padding: '10px 14px', textAlign: 'center' };
  const sel = { fontFamily: "'Courier New', monospace", fontSize: '0.9rem', padding: '3px 6px', background: theme?.isDark ? '#222' : '#fff', color: theme?.isDark ? '#eee' : '#000', border: `1px solid ${theme?.isDark ? '#666' : '#6b7280'}`, borderRadius: 4 };
  const dirty = !saved || saved.cls !== cls || saved.asp !== asp;
  const ready = cls && asp && dirty;
  const btn = { fontFamily: "'Courier New', monospace", fontSize: '0.85rem', padding: '4px 12px', cursor: ready ? 'pointer' : 'not-allowed', opacity: ready ? 1 : 0.5, border: `1px solid ${theme?.isDark ? '#888' : '#374151'}`, borderRadius: 4, background: theme?.isDark ? '#333' : '#f3f4f6', color: fg };
  const lock = () => { if (ready) setGuesses(saveCotdGuess(tomorrowKey, { cls, asp }, todayKey)); };

  const yesterday = guesses[todayKey];
  const result = yesterday ? scoreCotdGuess(yesterday, target) : null;

  return (
    <div className="cotd-layout font-courier" style={{ color: fg }}>
      <style>{COTD_CSS}</style>

      <div>{children}</div>

      <div style={panel}>
        {result ? (
          <>
            <div style={{ fontWeight: 'bold', marginBottom: 2 }}>Yesterday's guess</div>
            <div style={{ marginBottom: 8 }}>
              <ClasspectLink c={yesterday.cls} a={yesterday.asp} onClick={onNavigate} theme={theme} />
            </div>
            <div style={{ display: 'grid', gap: 3, fontSize: '0.85rem', textAlign: 'left' }}>
              {result.rows.map((r) => {
                const gap = r.values ? Math.abs(r.values[0] - r.values[1]) : 0;
                const note = r.key === 'total' && !r.points ? `Off by ${gap}` : COTD_ROW_NOTES[r.key][r.level];
                return (
                  <div key={r.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, opacity: r.points ? 1 : 0.55 }}>
                    <span>{r.label}: <span style={{ color: muted }}>{note}</span></span>
                    <b>+{r.points}</b>
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 8, fontWeight: 'bold', fontSize: '1.15rem' }}>{result.total} / {result.max}</div>
            <div style={{ fontSize: '0.85rem', fontStyle: 'italic', color: muted }}>{cotdVerdict(result.total)}</div>
          </>
        ) : (
          <>
            <div style={{ fontWeight: 'bold', marginBottom: 4 }}>Yesterday's guess</div>
            <div style={{ fontSize: '0.85rem', color: muted }}>
              No guess for yesterday. Make one now and check back tomorrow to see how you did!
            </div>
          </>
        )}
      </div>

      <div style={panel}>
        <div style={{ fontWeight: 'bold', marginBottom: 8 }}>Guess tomorrow's classpect</div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
          <select aria-label="Class" value={cls} onChange={(e) => setCls(e.target.value)} style={sel}>
            <option value="">Class...</option>
            {classes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <span>of</span>
          <select aria-label="Aspect" value={asp} onChange={(e) => setAsp(e.target.value)} style={sel}>
            <option value="">Aspect...</option>
            {aspects.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div style={{ marginTop: 8 }}>
          <button type="button" style={btn} disabled={!ready} onClick={lock}>{saved ? 'Change guess' : 'Lock it in'}</button>
        </div>
        <div style={{ marginTop: 8, fontSize: '0.8rem', color: muted }}>
          {saved && !dirty ? `Locked in: ${saved.cls} of ${saved.asp}. Come back after midnight Eastern.` : 'Closest to the cueball wins nothing but pride.'}
        </div>
      </div>
    </div>
  );
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { cotdDateKey, cotdAddDays, classpectForKey, scoreCotdGuess, cotdRelated };
}
