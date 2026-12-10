// Sound Effects: everyone records the same prompt ("a dragon sneezing"), the clips play anonymously,
// and everyone votes for the best one (not their own). A point for every vote your sound gets.
const { deal, shuffle, top, num } = require('./lib');
const MAX_CLIP = 400000; // about 4 seconds of audio

module.exports = {
  name: 'Sound Effects',
  min: 3,
  counts: true,
  packs: ['sounds'],

  options: packs => [
    { id: 'cats', label: 'Prompt packs', type: 'multi', choices: Object.keys(packs.get('sounds')), hint: 'Nothing picked means prompts from all of them.' },
    { id: 'rounds', label: 'Rounds', type: 'one', choices: ['3 rounds', '5 rounds'] },
  ],

  async start(ids, settings, packs, c = {}) {
    const prompts = deal(await packs.load('sounds'), settings.cats, c.seen, num(settings.rounds, 3));
    const g = { players: ids, prompts, rounds: Math.min(num(settings.rounds, 3), prompts.length), round: 0, scores: {}, done: null };
    nextRound(g);
    return g;
  },

  on(g, id, m, c) {
    const isHost = c.host === id;
    if (m.a === 'clip' && g.phase === 'record' && g.players.includes(id) && !g.clips[id]
        && typeof m.data === 'string' && m.data.startsWith('data:audio') && m.data.length < MAX_CLIP) {
      g.clips[id] = c.putClip(m.data);
    } else if (m.a === 'skip' && isHost && g.phase === 'record') {
      toVote(g);
    } else if (m.a === 'vote' && g.phase === 'vote' && g.players.includes(id) && g.votes[id] === undefined) {
      const entry = g.entries[m.i];
      if (entry && entry.by !== id) g.votes[id] = m.i;
    } else if (m.a === 'skip' && isHost && g.phase === 'vote') {
      reveal(g);
    } else if (m.a === 'next' && isHost && g.phase === 'reveal') {
      nextRound(g);
    }
  },

  check(g, c) {
    const on = g.players.filter(p => c.online.includes(p));
    if (g.phase === 'record' && on.every(p => g.clips[p])) toVote(g);
    if (g.phase === 'vote' && on.every(p => g.votes[p] !== undefined || g.entries.every(e => e.by === p))) reveal(g);
  },

  view(g, id) {
    const shown = g.phase === 'reveal';
    return {
      phase: g.phase, players: g.players, mine: g.players.includes(id), round: g.round, rounds: g.rounds, prompt: g.prompt,
      recorded: Object.keys(g.clips), sent: !!g.clips[id], voted: Object.keys(g.votes), myVote: g.votes[id],
      entries: g.entries.map((e, i) => ({ clip: e.clip, mine: e.by === id, by: shown ? e.by : null,
        votes: shown ? Object.values(g.votes).filter(v => v === i).length : null })),
      scores: g.scores, winners: g.done ? g.done.winners : null,
    };
  },
};

function nextRound(g) {
  if (g.round >= g.rounds) { g.phase = 'result'; g.done = { winners: top(g.scores, g.players) }; return; }
  g.prompt = g.prompts[g.round++];
  Object.assign(g, { phase: 'record', clips: {}, entries: [], votes: {} });
}

function toVote(g) {
  g.entries = shuffle(Object.entries(g.clips).map(([by, clip]) => ({ by, clip })));
  g.phase = g.entries.length > 1 ? 'vote' : 'reveal';
}

function reveal(g) {
  for (const i of Object.values(g.votes)) g.scores[g.entries[i].by] = (g.scores[g.entries[i].by] || 0) + 1;
  g.phase = 'reveal';
}
