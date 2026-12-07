// Packs are the editable JSON files in packs/.
// On Render they are read from GitHub at the start of each game, so editing a pack on GitHub
// needs no redeploy or restart. Anywhere else (your own computer) the local file is used.
// Either way the file is read fresh every game, so changes show up without a restart.
const fs = require('fs');
const path = require('path');

const GITHUB = 'https://raw.githubusercontent.com/ismgsonline/imposter-game/main/packs/';
const cache = {};

async function load(name) {
  if (process.env.RENDER) {
    try {
      const res = await fetch(GITHUB + name + '.json', { signal: AbortSignal.timeout(4000) });
      if (res.ok) return (cache[name] = await res.json());
    } catch {}
  }
  try {
    cache[name] = JSON.parse(fs.readFileSync(path.join(__dirname, 'packs', name + '.json'), 'utf8'));
  } catch (e) {
    console.log('Could not read pack', name, e.message);
  }
  return cache[name] || {};
}

// last loaded copy, for showing categories in the lobby without waiting
const get = name => cache[name] || {};

module.exports = { load, get };
