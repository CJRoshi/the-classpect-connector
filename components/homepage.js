/* =========================
   HOMEPAGE COMPONENT
   Main landing page showing all classes and aspects
   Requires: constants.js (classesNumeric, aspectsNumeric)
   Requires: links.js (ClassLink, AspectLink)
   ========================= */

/* Classpect of the Day - one of the 168 classpects, picked from the calendar
   date in US Eastern time so everyone sees the same one all day; it changes at
   midnight Eastern. Date keys, guessing and scoring live in cotd.js. */
const classpectOfTheDay = (date = new Date()) => classpectForKey(cotdDateKey(date));

const ClasspectOfTheDay = ({ onNavigate, theme }) => {
  // Re-check the (Eastern) date every 30 seconds so a page left open rolls over at midnight.
  const [todayKey, setTodayKey] = React.useState(() => cotdDateKey());
  React.useEffect(() => {
    const id = setInterval(() => setTodayKey(cotdDateKey()), 30000);
    return () => clearInterval(id);
  }, []);
  const { cls, asp } = React.useMemo(() => classpectForKey(todayKey), [todayKey]);
  return (
    <div className="text-center">
      <div className="knock-bg" style={{ width: 'fit-content', margin: '0 auto 12px' }}>
        <h2 className="font-typostuck" style={{ fontSize: '1.5rem', fontWeight: 'normal' }}>Classpect of the Day</h2>
      </div>
      <CotdPanel todayKey={todayKey} target={{ cls, asp }} onNavigate={onNavigate} theme={theme}>
        <div className="knock-bg" style={{ width: 'fit-content', margin: '0 auto' }}>
          <div className="flex justify-center">
            <ClasspectGlyph className={cls} aspectName={asp} theme={theme} size={200}
                            canonCharacters={[]} nonCanonCharacters={[]} showButtons={false} />
          </div>
          <div className="font-verdana mt-2" style={{ fontSize: '1.1rem' }}>
            <ClasspectLink c={cls} a={asp} onClick={onNavigate} theme={theme} />
          </div>
        </div>
      </CotdPanel>
    </div>
  );
};

const Homepage = ({ onNavigate, theme }) => {
  const classes = Object.keys(classesNumeric);
  
  // Force order of activity rather than wheel order
  const aspectWheelOrder = [
    'Space',    // Top (12 o'clock)
    'Void',     // 11 o'clock
    'Doom',     // 10 o'clock
    'Heart',    // 9 o'clock
    'Blood',     // 8 o'clock
    'Time',    // 7 o'clock
    'Rage',     // 6 o'clock (bottom)
    'Breath',    // 5 o'clock
    'Mind',     // 4 o'clock
    'Life',   // 3 o'clock
    'Light',     // 2 o'clock
    'Hope'      // 1 o'clock
  ];

  return (
    <div className="space-y-6">
      {/* Title Banner — a knock-group so title + subtitle move as one. */}
      <div className="text-center mb-8 knock-group">
        <h1 className="mb-2" style={{ margin: 0 }}>
          {/* The wordmark's lettering is near-black, so dark themes get a light plate behind it. */}
          <img src="./images/logos/connector/wordmark.png" alt="The Classpect Connector"
               style={{
                 display: 'block', margin: '0 auto 8px', width: 'min(520px, 90%)', height: 'auto',
                 ...(theme?.isDark ? { background: '#e8e8e8', borderRadius: '10px', padding: '10px 18px' } : {}),
               }} />
        </h1>
        <p className="font-verdana-subtitle opacity-80">
          A web-based tool for searching numerically and/or geometrically related classpects.
        </p>
      </div>

      <ClasspectOfTheDay onNavigate={onNavigate} theme={theme} />

      {/* Divider between the daily feature and the class / aspect lists */}
      <hr style={{ border: 0, borderTop: `2px solid ${theme?.isDark ? '#555555' : '#9ca3af'}`, width: 'min(560px, 80%)', margin: '8px auto' }} />

      {/* Classes and Aspects Grid */}
      <div className="grid grid-cols-2 gap-4 md:gap-8">
        {/* Classes — the header + list are grouped in a single mx-auto
            block sized to fit-content. The block centers horizontally
            in its column, and within the block both the header and the
            list rows share the same left edge. Effect: the header
            visually establishes the column origin and the list flows
            left-aligned beneath it. */}
        <div>
          <div className="mx-auto knock-bg" style={{width: 'fit-content'}}>
            <h2 className="font-verdana mb-4" style={{fontSize: "1.5rem"}}>
              All Classes
            </h2>
            <div className="space-y-2">
              {classes.map(cls => (
                <div key={cls} className="flex items-center gap-2 knock-group">
                  <span className="font-courier" style={{color: theme?.textColor || '#000'}}>{'>'}</span>
                  <ClassLink c={cls} onClick={onNavigate} theme={theme} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Aspects — same header+list grouping as Classes. */}
        <div>
          <div className="mx-auto knock-bg" style={{width: 'fit-content'}}>
            <h2 className="font-verdana mb-4" style={{fontSize: "1.5rem"}}>
              All Aspects
            </h2>
            <div className="space-y-2">
              {aspectWheelOrder.map(asp => (
                <div key={asp} className="flex items-center gap-2 knock-group">
                  <span className="font-courier" style={{color: theme?.textColor || '#000'}}>{'>'}</span>
                  <AspectLink a={asp} onClick={onNavigate} theme={theme} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Prospit and Derse Links */}
      <div className="mt-8 pt-6 border-t-2 knock-bg" style={{borderColor: theme?.accentBg || '#a0a0a0'}}>
        <h2 className="font-typostuck mb-4 text-center" style={{fontSize: "1.5rem"}}>
          {'>'} Lunar Sway
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center knock-group">
            <a
              href="./prospit.html"
              className="font-typostuck hover:underline inline-block"
              style={{color: '#d69500', fontSize: '2rem'}}
            >
              Prospit
            </a>
          </div>
          <div className="text-center knock-group">
            <a
              href="./derse.html"
              className="font-typostuck hover:underline inline-block"
              style={{color: '#9954cf', fontSize: '2rem'}}
            >
              Derse
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};