// Small helpers the games share.
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const clean = (s, n) => String(s || '').trim().slice(0, n);

// for comparing typed answers: ignore case, punctuation, "a/an/the" and a plural s
const norm = t => String(t || '').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/^(a|an|the) /, '').replace(/\s+/g, ' ').trim().replace(/s$/, '');

// the pack keys the host picked, or all of them
const chosen = (data, picked) => {
  const keys = (Array.isArray(picked) ? picked : []).filter(k => data[k]);
  return keys.length ? keys : Object.keys(data);
};

// everything in the chosen packs of a { pack: [items] } file, shuffled.
// seen is a Set the room keeps: things it hasn't shown yet come first. Once every one
// of them has been shown, the pool starts over.
const key = x => JSON.stringify(x);
const deck = (data, picked, seen) => {
  const all = shuffle(chosen(data, picked).flatMap(k => data[k]));
  if (!seen) return all;
  const fresh = all.filter(x => !seen.has(key(x)));
  if (!fresh.length) { all.forEach(x => seen.delete(key(x))); return all; }
  return [...fresh, ...all.filter(x => seen.has(key(x)))];
};
// remember that something was shown
const saw = (seen, x) => { if (seen) seen.add(key(x)); return x; };

// winners of a points game: everyone tied on the top score (nobody if all scored 0)
const top = (scores, ids) => {
  const max = Math.max(0, ...ids.map(i => scores[i] || 0));
  return max ? ids.filter(i => (scores[i] || 0) === max) : [];
};

// a whole number from a setting like "5 rounds", or the fallback
const num = (v, fallback) => parseInt(v, 10) || fallback;

// a deck for a game that will use its first n things
const deal = (data, picked, seen, n) => {
  const d = deck(data, picked, seen);
  d.slice(0, n).forEach(x => saw(seen, x));
  return d;
};

module.exports = { pick, shuffle, clean, norm, chosen, deck, deal, saw, top, num };
