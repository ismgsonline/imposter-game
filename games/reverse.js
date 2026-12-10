// Reverse Audio (co-op): the speaker records a phrase. The next player hears it backwards and copies
// that sound as well as they can. Their copy is played backwards to everyone, who guess the original phrase.
// Everyone is the speaker once.
const { clean, deal, norm } = require('./lib');
const MAX_CLIP = 400000; // about 4 seconds of audio

module.exports = {
  name: 'Reverse Audio',
  min: 3,
  counts: false, // a group guess
  packs: ['reverse'],

  options: packs => [
    { id: 'cats', label: 'Phrase packs', type: 'multi', choices: Object.keys(packs.get('reverse')), hint: 'Nothing picked means phrases from all of them.' },
  ],

  async start(ids, settings, packs, c = {}) {
    const g = { players: ids, phrases: deal(await packs.load('reverse'), settings.cats, c.seen, ids.length * 2), round: 0, done: null, hits: 0, tries: 0 };
    nextRound(g);
    return g;
  },

  on(g, id, m, c) {
    const isHost = c.host === id;
    const [speaker, copier] = roles(g);
    const clip = typeof m.data === 'string' && m.data.startsWith('data:audio') && m.data.length < MAX_CLIP ? m.data : null;
    if (m.a === 'clip' && clip && g.phase === 'say' && id === speaker) {
      g.original = c.putClip(clip);
      g.phase = 'copy';
    } else if (m.a === 'clip' && clip && g.phase === 'copy' && id === copier) {
      g.copy = c.putClip(clip);
      g.phase = 'guess';
    } else if (m.a === 'guess' && g.phase === 'guess' && g.players.includes(id) && id !== speaker && !g.guesses[id]) {
      const text = clean(m.text, 60);
      if (text) g.guesses[id] = text;
    } else if (m.a === 'skip' && isHost && g.phase !== 'result') {
      if (g.phase === 'guess') reveal(g);
      else if (g.phase !== 'reveal') nextRound(g);
    } else if (m.a === 'next' && isHost && g.phase === 'reveal') {
      nextRound(g);
    }
  },

  check(g, c) {
    const [speaker, copier] = roles(g);
    // a speaker or copier who left: skip this round
    if ((g.phase === 'say' && !c.online.includes(speaker)) || (g.phase === 'copy' && !c.online.includes(copier))) return nextRound(g);
    if (g.phase === 'guess' && g.players.filter(p => p !== speaker && c.online.includes(p)).every(p => g.guesses[p])) reveal(g);
  },

  view(g, id) {
    const [speaker, copier] = roles(g);
    const shown = g.phase === 'reveal';
    return {
      phase: g.phase, players: g.players, mine: g.players.includes(id), round: g.round, rounds: g.players.length,
      speaker, copier, phrase: id === speaker || shown ? g.phrase : null,
      original: (g.phase === 'copy' && id === copier) || shown ? g.original : null,
      copy: g.phase === 'guess' || shown ? g.copy : null,
      guessed: Object.keys(g.guesses), myGuess: g.guesses[id] || null,
      guesses: shown ? g.guesses : null, right: shown ? g.right : null, hits: g.hits, tries: g.tries,
    };
  },
};

// the team scores a point for every right guess
function reveal(g) {
  g.right = Object.keys(g.guesses).filter(p => norm(g.guesses[p]) === norm(g.phrase));
  g.hits += g.right.length;
  g.tries += Object.keys(g.guesses).length;
  g.phase = 'reveal';
}

const roles = g => [g.players[(g.round - 1) % g.players.length], g.players[g.round % g.players.length]];

function nextRound(g) {
  if (g.round >= g.players.length) { g.phase = 'result'; g.done = { winners: [] }; return; }
  g.round++;
  Object.assign(g, { phase: 'say', phrase: g.phrases[g.round % g.phrases.length], original: null, copy: null, guesses: {} });
}
