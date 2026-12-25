# Knee Down
A browser motorbike game on the Buddh circuit. This is a first test, to find out how leaning into a corner feels.

- `npm run dev` plays it at http://localhost:5210
- `node tools/laps.mjs` rides laps without drawing, in under a second
- `node tools/human.mjs` rides like a person: late, clumsy, keys only. Use it to judge how hard the game is
- `node tools/ride.mjs [desk|phone|speed]` plays it as a person would; `node tools/shots.mjs` takes pictures
- `npm run track` rebuilds the track from the map

Where things are: `src/ride.js` how the bike rides, `src/track.js` the circuit, `src/land.js` everything round it, `src/machine.js` and `src/body.js` bike and rider, `src/main.js` cameras, controls and laps.

Sky, light and finishing pass come from [boris-bikes](https://github.com/terminum-labs/boris-bikes) (MIT). The track's line is © OpenStreetMap contributors (ODbL); its widths and heights, the stands and all brands are made up here. Not connected with any circuit or racing series.
