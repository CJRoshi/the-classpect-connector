/* =========================================================================
   TAG LIST PAGE — shared template for simple tag pages.

   A tag page = site header + search bar + one content box + footer. The
   box holds one or more SECTIONS; each section has a heading block and a
   body that is either a list of characters or a list of links.

   Usage (inside a page's <script type="text/babel">):

     root.render(<TagListPage config={{
       theme: { bg, contentBg, textColor, accentBg, headerBg, isDark },
       background: '../images/x/bg.png',   // optional wallpaper
       pixelated: false,                   // optional: crisp upscaled wallpaper
       linkColor: '#0000ee',               // optional
       mutedColor: '#4b5563',              // optional subtitle/credit color
       credit: 'Wallpaper by ...',         // optional small line at the bottom
       afterContent: <JSX/>,               // optional, rendered after the sections
       sections: [{
         title: 'Page Title',              // string or JSX
         logo: { src, alt, blend, maxWidth },   // optional, replaces the title text
         subtitle: 'Italic line under the title',
         subtitleSize: '1.1rem',
         links: [{ label, href }],         // shown as "(also: a, b)"

         // BODY, pick one:
         source: { tag: 'psycholonials', sections: ['canon','nonCanon'], exclude: [] },
         members: [{ name, color, classpect: [Class, Aspect], logo, label, note }],
         items:   [{ label, subtitle, href, locked }],   // plain link list

         colorOverrides: { 'Percy': '#ffffff' },   // display-only color swaps
         linkLabels: { 'Name': 'text shown instead of "Class of Aspect"' },
         spacing: 'space-y-6',   nameSize: '1.2rem',
         emptyText: 'Shown when a source finds nobody.',
         itemClass: 'homestuck-command',          // class for item labels
       }],
       renderNote: (member) => JSX,        // optional extra line under a member
     }} />);

   Requires: Header, SearchBar, Footer (components/*.js).
   ========================================================================= */

const TAG_PAGE_DEFAULT_THEME = {
  bg: "#626262",
  contentBg: "#d0d0d0",
  textColor: "#000000",
  accentBg: "#a0a0a0",
  isDark: false,
};

const TagListPage = ({ config }) => {
  const theme       = { ...TAG_PAGE_DEFAULT_THEME, ...(config.theme || {}) };
  const linkColor   = config.linkColor  || '#0000ee';
  const mutedColor  = config.mutedColor || '#4b5563';
  const sections    = config.sections || [];
  const needsData   = sections.some((s) => s.source);

  const [data, setData] = React.useState(null);      // characters.json, only if a section needs it
  const [loaded, setLoaded] = React.useState(!needsData);

  React.useEffect(() => {
    if (!needsData || data) return;
    fetch('../data/characters.json')
      .then((r) => r.json())
      .then((d) => { setData(d); setLoaded(true); })
      .catch(() => setLoaded(true));
  }, [needsData]);

  // The designer page passes transformData so its preview can show proposed characters.
  const viewData = data && config.transformData ? config.transformData(data) : data;

  // The designer page passes resolveImage so its preview can show images picked from disk.
  const img = (p) => (config.resolveImage ? config.resolveImage(p) : p);

  const handleNavigate = (path) => {
    window.location.href = `../index.html#${path}`;
  };

  /* Resolve a section's character list (static members or tag source). */
  const membersFor = (section) => {
    if (section.members) return section.members;
    if (!section.source || !viewData) return [];
    const { tag, sections: from = ['canon', 'nonCanon'], exclude = [], names } = section.source;
    const list = [];
    from.forEach((sec) => {
      Object.entries(viewData[sec] || {}).forEach(([name, c]) => {
        if ((c.tags || []).includes(tag) && Array.isArray(c.classpect) && !exclude.includes(name) && (!names || names.includes(name))) {
          list.push({ name, color: c.color, classpect: c.classpect });
        }
      });
    });
    // With an explicit names list, follow its order.
    if (names) list.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name));
    return list;
  };

  const renderHeading = (section, index) => {
    const Tag = index === 0 ? 'h1' : 'h2';
    return (
      <div className="text-center mb-4">
        <Tag className="font-typostuck-title mb-2">
          {section.logo ? (
            <img
              src={img(section.logo.src)}
              alt={section.logo.alt || (typeof section.title === 'string' ? section.title : '')}
              style={{
                display: 'block',
                margin: '0 auto',
                width: '100%',
                maxWidth: section.logo.maxWidth || '380px',
                height: 'auto',
                mixBlendMode: section.logo.blend || 'normal',
              }}
            />
          ) : section.title}
        </Tag>
        {section.subtitle && (
          <p className="font-courier italic" style={{ fontSize: section.subtitleSize || '1.1rem', color: mutedColor }}>
            {section.subtitle}
          </p>
        )}
        {section.links && section.links.length > 0 && (
          <p className="font-courier" style={{ marginTop: '4px', fontSize: '0.8rem', color: mutedColor }}>
            (also:{' '}
            {section.links.map((l, i) => (
              <React.Fragment key={l.href}>
                {i > 0 && ', '}
                <a href={l.href} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: linkColor }}>
                  {l.label}
                </a>
              </React.Fragment>
            ))})
          </p>
        )}
      </div>
    );
  };

  const renderMembers = (section) => {
    const members = membersFor(section);
    if (!loaded) {
      return <p className="font-courier text-center" style={{ color: mutedColor }}>Loading...</p>;
    }
    if (members.length === 0 && section.emptyText) {
      return <p className="font-courier italic text-center" style={{ fontSize: '1.0rem', color: mutedColor }}>{section.emptyText}</p>;
    }
    const overrides = section.colorOverrides || {};
    const labels    = section.linkLabels || {};
    return (
      <div className={section.spacing || 'space-y-6'}>
        {members.map((m) => {
          const [cls, asp] = m.classpect;
          const path  = `../index.html#/classpect/${cls.toLowerCase()}-of-${asp.toLowerCase()}`;
          const color = overrides[m.name] || m.color;
          const label = m.label || labels[m.name] || `${cls} of ${asp}`;
          const note  = config.renderNote ? config.renderNote(m) : (m.note || null);
          return (
            <div key={m.name} className="border-l-4 pl-4" style={{ borderColor: color }}>
              <div className={`flex items-baseline gap-2${note ? ' mb-2' : ''}`} style={{ flexWrap: 'wrap' }}>
                {m.logo && (
                  <img
                    src={img(m.logo)}
                    alt={`${m.name} logo`}
                    style={{ height: '24px', width: 'auto', display: 'inline-block', verticalAlign: 'middle', marginRight: '4px' }}
                  />
                )}
                <span className="font-courier-bold" style={{ color, fontSize: section.nameSize || '1.2rem' }}>
                  {m.name}:
                </span>
                <a href={path} className="font-courier-bold hover:underline" style={{ color: linkColor, textDecoration: 'none' }}>
                  {label}
                </a>
              </div>
              {note && (
                <p className="font-courier italic text-sm" style={{ color: '#666', lineHeight: '1.5' }}>
                  {note}
                </p>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderItems = (section) => (
    <div className={section.spacing || 'space-y-3'}>
      {section.items.map((item) => (
        <div key={item.label} className="border-l-4 pl-4" style={{ borderColor: theme.accentBg }}>
          {item.locked ? (
            <div className="flex items-baseline gap-3">
              <span className={section.itemClass} style={{ color: '#999' }}>{item.label}</span>
              <span className="font-courier" style={{ color: '#999', fontSize: '0.9rem' }}>— {item.subtitle}</span>
            </div>
          ) : (
            <div className="flex items-baseline gap-3">
              <a
                href={item.href}
                className={`${section.itemClass || ''} hover:underline`}
                style={{ textDecoration: 'none', color: theme.textColor }}
              >
                {item.label}
              </a>
              <span className="font-courier italic" style={{ color: mutedColor, fontSize: '0.9rem' }}>
                — {item.subtitle}
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );

  // config.preview renders just the page body (used by the designer page).
  const preview = !!config.preview;

  return (
    <div style={{
      backgroundColor: theme.bg,
      backgroundImage: config.background ? `url('${img(config.background)}')` : undefined,
      backgroundSize: config.background ? 'cover' : undefined,
      backgroundPosition: config.background ? 'center' : undefined,
      backgroundAttachment: config.background && !preview ? 'fixed' : undefined,
      imageRendering: config.pixelated ? 'pixelated' : undefined,
      minHeight: preview ? 0 : '100vh',
      padding: preview ? '16px 0' : undefined,
    }}>
      {!preview && <Header onNavigate={handleNavigate} theme={theme} />}

      {!preview && (
        <div className="px-3 sm:px-6">
          <div className="max-w-4xl mx-auto">
            <SearchBar onNavigate={handleNavigate} theme={theme} />
          </div>
        </div>
      )}

      <div className="px-3 sm:px-6 pb-6">
        <div className="max-w-4xl mx-auto">
          <div style={{
            backgroundColor: theme.contentBg,
            color: theme.textColor,
            padding: '24px',
            borderRadius: '8px',
            boxShadow: theme.boxShadow || '0 4px 6px rgba(0,0,0,0.3)',
            border: `2px solid ${theme.accentBg}`,
            imageRendering: 'auto',
          }}>
            {sections.map((section, i) => (
              <React.Fragment key={i}>
                {i > 0 && (
                  <div style={{ borderTop: `2px solid ${theme.accentBg}`, margin: '28px 0' }} />
                )}
                <div>
                  {renderHeading(section, i)}
                  {section.items ? renderItems(section) : renderMembers(section)}
                </div>
              </React.Fragment>
            ))}

            {config.afterContent}

            {config.credit && (
              <p className="font-courier text-center" style={{ marginTop: '24px', fontSize: '0.7rem', color: mutedColor, opacity: 0.8 }}>
                {config.credit}
              </p>
            )}
          </div>

          {!preview && <Footer theme={theme} />}
        </div>
      </div>
    </div>
  );
};
