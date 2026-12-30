---
name: add-town
description: Add a neighbouring town to the Gambara simulator, from the data import to modelled landmarks, railway and tests. Use when asked to add, extend or characterise a town ("aggiungi Remedello", "manca il palazzetto a Gottolengo", "add a village").
---

# Add a town

Follow the steps in order. Details are in `reference.md`, beside this file:
open only the section a step sends you to.

## Rules

1. **Nothing without a source.** No front, tower, name, position or height that
   you have not seen in a picture or read on a site.
2. **A command that saves an image has shown you nothing.** Open the file with
   the tool that views images. If you cannot open images, do steps 1 and 2,
   leave the buildings plain and tell the user what is still to be modelled.
3. **Never type an id or a coordinate from memory.** Copy them from the output
   of `town:look` or `town:check`.
4. **The repository starts clean.** Every error of `tsc`, lint or tests is
   yours: fix it, do not call it pre-existing.
5. **Never loosen a gate**: no raised limit, no deleted test, nothing declared
   reviewed without having looked. If one cannot be passed, stop and tell the
   user which and why.

Coordinates are metres from the centre of Gambara: x east, z **south** (north
is negative).

## Step 1. Import

Skip it if the town is in `src/town-list.ts` already.

```sh
npm run town:new -- Isorella
```

Give the name of the municipality; write no queries for OpenStreetMap. It takes
a few minutes and creates `src/<town>.ts` (names, places, heights, buildings
made by hand) and `src/<town>-sites.ts` (the landmarks).

## Step 2. Names and places

```sh
npm run town:check -- <town>
npm run town:check -- <town> --places
```

The first prints what is wrong, the second what is on the map already. Fix the
lines one kind at a time (`reference.md`, "Lines of the check") and run it
again. Leave `plain:landmarks` for step 3.

What turns out to be right goes in `scripts/town-reviewed.json` with what you
saw: `{ "<town>": { "tall:is-v205": "The bell tower." } }`.

## Step 3. Landmarks, one at a time

Make a todo for each: what the user named, then town hall, churches, main
square, monuments, station, schools, water tower and the `tall` lines. For
**each one**, do all of this before starting the next:

1. **Look.** `npm run town:look -- <town> "<name of the place>"` (or an id, or
   `x,z`). It prints the ids and the walls and saves one image: the real
   building on the left, the game on the right, the view from above below.
2. **Open that image.**
3. **Write what you saw** in `scripts/town-seen.json`, with the code at the top
   of the image: storeys, how many windows in a row, colours, door, cornice,
   roof, lettering. `town:check` refuses the building otherwise. If a tree or a
   wall hides it, look from another point (`reference.md`, "Pictures").
4. **Model it** in `src/<town>-sites.ts`, with the lines `new Site(…).wall(…)`
   copied from the output. Copy the shape of the code from `townHall` in
   `src/remedello-square.ts`, for a church from `museum`. Read "Modelling" in `reference.md` first.
   Add its ids to `HANDMADE` in `src/<town>.ts`: `"is-v120": { windows: "none" }`.
5. `npx tsc --noEmit`, until it prints nothing.
6. **Look again**: same command, open the image again. What is the first
   difference that a resident would name? Fix it. Two rounds at least.

Model only what the image shows. A side that no picture shows stays plain.

## Step 4. Railway, if one goes through

`reference.md`, "Railway".

## Step 5. Gates

All have to pass; read the results.

```sh
npm run town:check -- <town>
npx tsc --noEmit
npm run lint
npm test
npx playwright test
```

`reference.md`, "Performance" when the speed test fails, "Test and publish" for
the totals to update, the README and the deploy.

## Done when

- every gate passes;
- every landmark was looked at after its last change;
- the user knows what is estimated and what is still plain.
