# Funshi

Party games for 3+ people on a call. Make a room, share the code, line up to 9 games
(the same game can be queued more than once), and play them back to back.
After the last game (or when the host ends the party early) everyone sees the podium.

## Run it on your computer

    npm install
    npm start        # http://localhost:3000

## The games

| Game | Players | Counts towards the party | Pack |
|---|---|---|---|
| Imposter | 3+ | yes | words.json |
| Odd Question | 3+ | yes | questions.json |
| Chameleon | 3+ | yes | chameleon.json |
| Fake Artist | 3+ | yes | words.json |
| Heads Up | 3+ | yes | words.json |
| Taboo | 3+ | yes | taboo.json |
| Herd Mentality | 3+ | yes | herd.json |
| Fibbage | 3+ | yes | fibbage.json |
| Top Ten | 3+ | no (co-op) | topten.json |
| Wavelength | 3+ | no (co-op) | spectrums.json |
| Reflex | 2+ | yes | none |
| Doodle | 3+ | yes | doodle.json |
| Reverse Audio | 3+ | no (co-op) | reverse.json |
| Sound Effects | 3+ | yes | sounds.json |

Reverse Audio and Sound Effects use the microphone, which browsers only allow on https pages
(Netlify) or on localhost.

## How it's organised

    server.js          rooms, the party queue, standings, timers
    games/*.js         one file per game's rules (imposter.js makes Imposter, Odd Question, Chameleon and Fake Artist;
                       headsup.js makes Heads Up and Taboo); lib.js has small shared helpers
    packs.js           reads the pack files
    packs/*.json       the words, questions and prompts (edit these)
    index.html         the page: lobby, settings pop-up, results, and pieces the games share
    client/*.js        each game's screens

To add a game later: add its rules in `games/`, list it at the top of `server.js`,
add its screens in `client/`, and load that file at the bottom of `index.html`.

## Putting it on Netlify

Copy `index.html` and the whole `client` folder into your site's `fun` folder, so you have
`fun/index.html` and `fun/client/*.js`, then deploy the whole site as usual.

## Editing packs

- `words.json`: `"Category": { "Word": "Hint for the imposter" }`
- `questions.json`: `"Pack": [ ["Question for the crew", "Question for the imposter"] ]`
- `chameleon.json`: `"Topic": [16 words]`
- `taboo.json`: `"Category": { "Word": ["banned", "words"] }`
- `fibbage.json`: `"Pack": [ ["A question with a ___ blank.", "the true answer"] ]` (only true facts!)
- `topten.json`: `"Pack": [ ["Theme", "what 1 means", "what 10 means"] ]`
- `spectrums.json`: `"Pack": [ ["Left end", "Right end"] ]`
- `herd.json`, `doodle.json`, `reverse.json`, `sounds.json`: `"Pack": [ "question or prompt", ... ]`

Every game reads its pack fresh when it starts, so edits show up in the next game without a restart.

On Render the packs are read straight from GitHub (`ismgsonline/imposter-game`, `packs/` folder),
so editing a pack on GitHub reaches games within a few minutes. In Render's settings, add
`packs/**` to the build filter's ignored paths so a pack edit doesn't redeploy (and restart) the server.

## Party rules

- Only games with winners and losers count towards the party (Imposter and Odd Question do).
- You played a game if you were in it when it started and still in the room when it ended.
- If your connection drops (phone screen locks), you have 30 seconds to come back before you count as gone.
- Players who left before the last game ended show as ghosts, with "played x/y".
- Imposter and Odd Question: 3% of games have no imposter and 3% have everyone as the imposter. Vote "Nobody" or "Everyone" to catch those.
