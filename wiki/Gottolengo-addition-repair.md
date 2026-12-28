# Gottolengo addition: what broke and how it was repaired

## Scope

Repair of the in-progress Gottolengo addition on top of `3e81f6e`, investigated on 28 December 2026. These changes are local and have not been deployed.

## What was broken

| Problem                              | Evidence and effect                                                                                                                                                                                                                                         | Repair                                                                                                                                                                                                        |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wrong municipality                   | The importer used OSM relation `44379` and a bounding box around longitude `11.74`. The resulting file contained **Solesino**, including its municipality and church, roughly 113 km east of Gambara.                                                       | Import Gottolengo using [relation `44634`](https://www.openstreetmap.org/relation/44634) and bounding box `[10.2372, 45.2651, 10.3096, 45.3532]`.                                                             |
| Startup rejected valid data          | `assemble()` preserves Gambara's metadata, whose relation is `44490`, but startup had been changed to require `44379`. The build succeeded while the game could not start.                                                                                  | Restore the `44490` check and exercise loading and gameplay in Edge.                                                                                                                                          |
| No surveyed buildings                | Solesino is outside Lombardia. Every cached regional layer for the attempted addition was empty; the generated file contained 340 road/waterway features and no buildings.                                                                                  | Archive the invalid OSM and regional caches, fetch the correct survey, and regenerate. The repaired Gottolengo file contains 3,720 buildings, 2,150 surfaces and 873 road features.                           |
| Incomplete terrain integration       | Assembly still selected Asola's terrain. In addition, the terrain generator kept its predecessor's origin, so it could only grow east/south, not toward Gottolengo in the northwest.                                                                        | Select Gottolengo's cumulative terrain. Expand the grid north/west in whole cells and copy earlier terrain using its original world coordinates.                                                              |
| Invented geometry in the wrong place | The added roundabout, cemetery and 600 m connection strip used positions around `[1400, 3500]`, southeast of Gambara. Actual Gottolengo is northwest, with its centre around `[-1848, -3984]`. The strip was visual geometry, not a routable surveyed road. | Remove these placeholders. Use the actual survey and join its road endpoints to the existing network; the importer joined 12 endpoints at the border. No replacement landmark is claimed to be hand-modelled. |
| Regeneration omitted Gottolengo      | The boot loader and ditch builder required the new file, but `npm run data` still generated only three towns. The supplied ditch file also failed the existing roadside-network regression.                                                                 | Add Gottolengo after Asola in the data command and rebuild the complete ditch network.                                                                                                                        |
| Service names and types collided     | The correct survey includes another Cassa Padana and Poste Italiane. Duplicate destination names are ambiguous, and `post_office` is not the game's interactive `post` type.                                                                                | Qualify these names with Gottolengo and normalize service types, following Asola's existing convention. Gottolengo's post office gets a reachable shop doorway.                                               |

## Prevention and regression coverage

The importer now rejects a municipal boundary whose name does not match the requested town and refuses a regional survey without buildings or road surfaces, before replacing the output file.

The regression tests verify:

- Gottolengo's real centre is inside the playable boundary and Solesino is outside it.
- The selected terrain covers all four sides of the enlarged map and preserves earlier Gambara ground samples.
- All feature IDs and destination names remain unique, and named destinations have reachable road spawns.
- Both the Asola and Gottolengo routes are connected, free at their borders and have no abrupt ground step.
- All four towns have post-office doorways.
- The rebuilt ditches remain connected and do not duplicate canals or appear on the carriageway.
- In a real local Edge browser, the game loads, computes the Gottolengo route, fast-travels into the town and allows walking there without console or page errors.

The playable map now covers approximately **150.4 km²**, of which **29.1 km²** is Gottolengo.

## Reproduction and verification

```sh
# Requires the regional source/cache downloads, as described in README.md.
npm run data

# Regenerate only the corrected addition and the combined ditches.
npx tsx scripts/import-osm.mjs gottolengo
npm run ditches

# Automated verification.
npm run lint
npm run build
npm test
npm run test:browser -- --grep 'Gottolengo|walk, look around|map destination'
```

The browser checks use the repository's configured Microsoft Edge executable and actual local map files, not mocked map responses. `test-results/gottolengo.png` captures the visited town. The three selected browser scenarios passed; they do not represent a full browser-suite run or a production deployment.

Formatting, the production build and all **83 unit tests** passed after repair. Vite still reports its existing large-bundle warning.

The initial unit run had four failures: the roundabout total, total map area, roadside ditch network and a bazooka simulation. The first three were affected by the map addition. The bazooka simulation also failed before repair, passed in the final full run, and no combat code was changed.

## Publishing this page

This is a local wiki draft. The required Microsoft GitHub account has read-only repository access (`push: false`), and the remote wiki is not initialized. Publication requires an authorized maintainer to initialize the repository wiki and add this page, or grant the required account wiki-write access. No alternative account was used to bypass that restriction.

## Data sources

- [OpenStreetMap Gottolengo boundary](https://www.openstreetmap.org/relation/44634), ODbL 1.0.
- Regione Lombardia DBGT and orthophoto, CC BY 4.0, as attributed in the generated metadata and README.
