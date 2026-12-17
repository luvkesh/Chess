'use strict';
// What each character says when a visitor picks it on the website, in one language, for
// tools/record-voices.py:  node apps/website/tools/voice-lines.js <lang>
// The friends (Friends section) and the world champions (Worlds) say their hello from
// packages/content/campaign.json, translated the way the page shows it: the website's own
// i18n/<lang>.json first, then the game's tables. A line with no translation is left out.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..', '..');
const load = (...p) => JSON.parse(fs.readFileSync(path.join(...p), 'utf8'));
const lang = process.argv[2] || 'en';
const campaign = load(root, 'packages', 'content', 'campaign.json');
let tr = (en) => en;
if (lang !== 'en') {
  const site = (() => { try { return load(root, 'apps', 'website', 'i18n', lang + '.json'); } catch (e) { return {}; } })();
  const game = require(path.join(root, 'tools', 'voice', 'lines')).translator(lang);
  tr = (en) => (typeof site[en] === 'string' && site[en]) || game(en) || null;
}
const out = [];
const said = (en) => { const t = tr(en); return lang === 'en' || t !== en ? t : null; };
for (const o of campaign.opponents) out.push({ key: 'friend-' + o.id, who: o.id, kind: 'friends', text: said(o.hello) });
for (const e of campaign.eras) out.push({ key: 'world-' + e.id, who: e.coach.id, kind: 'champions', text: said(e.coach.hello) });
process.stdout.write(JSON.stringify({ lang, lines: out.filter((l) => l.text) }, null, 1) + '\n');
