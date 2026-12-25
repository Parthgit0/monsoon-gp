# Monsoon GP

**Play: https://parthgit0.github.io/monsoon-gp/**

![Six bikes on a wet track](public/cover.jpg)

A browser motorbike race on the Buddh circuit, just after the rain: you against five others, two laps.

- `npm run dev` plays it at http://localhost:5210
- `node tools/laps.mjs` rides laps without drawing, in under a second
- `node tools/human.mjs` rides like a person: late, clumsy, keys only. Use it to judge how hard the game is
- `node tools/ride.mjs [desk|phone|speed|race]` plays it as a person would; `node tools/shots.mjs` takes pictures
- `node tools/race.mjs` runs whole races without drawing, to judge how hard the rivals are; `node tools/cover.mjs` checks that nothing lies on the road
- `node tools/clip.mjs` and `python3 tools/clip_music.py` film it for sharing
- `npm run track` rebuilds the track from the map

Where things are: `src/ride.js` how the bike rides, `src/track.js` the circuit, `src/land.js` everything round it, `src/life.js` the people beside it, `src/pack.js` the rivals, `src/replay.js` the replay, `src/machine.js` and `src/body.js` bike and rider, `src/main.js` cameras, controls and laps.

Road, grass, concrete and leather are photographs, and the trees are scans, from [Poly Haven](https://polyhaven.com) (CC0): asphalt_track, withered_grass, sparse_grass, concrete_wall_007, fabric_leather_02, tree_small_02, island_tree_02, jacaranda_tree, fir_tree_01. `tools/bake.mjs` prepares them (put the 1k glTF files in `work/ph` first). The after-rain sky joins two of its skies, industrial_sunset_puresky and overcast_soil_puresky (`tools/sky.py`).

Sky, light and finishing pass come from [boris-bikes](https://github.com/terminum-labs/boris-bikes) (MIT). The track's line is © OpenStreetMap contributors (ODbL); its widths and heights, the stands and all brands are made up here. Not connected with any circuit or racing series.
