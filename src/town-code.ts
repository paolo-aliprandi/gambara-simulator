import * as asola from "./asola";
import type { Style } from "./buildings";
import * as fiesse from "./fiesse";
import type { FuelPumps } from "./fuel";
import * as gottolengo from "./gottolengo";
import { addGottolengoCemetery } from "./gottolengo-cemetery";
import { addGottolengoCommerce } from "./gottolengo-commerce";
import { addGottolengoLandmarks } from "./gottolengo-landmarks";
import { addGottolengoSchool } from "./gottolengo-school";
import { addGottolengoServices } from "./gottolengo-services";
import { addGottolengoSquare } from "./gottolengo-square";
import type { Navigation } from "./navigation";
import * as remedello from "./remedello";
import { addRemedelloSites } from "./remedello-sites";
import { addRemedelloSquare } from "./remedello-square";
import * as isorella from "./isorella";
import { addIsorellaSites } from "./isorella-sites";
import * as ghedi from "./ghedi";
import { addGhediSites } from "./ghedi-sites";
import type { Front, Signs } from "./shops";
import type { At, Paving } from "./street";
import type { TownId } from "./town-list";
import type { WorldData } from "./types";

/** What the landmarks of a town are built with. */
export type Works = {
  data: WorldData;
  at: At;
  nav: Navigation;
  signs: Signs;
  paving: Paving;
  fuel: FuelPumps;
  fronts: Front[];
};
export type TownCode = {
  /** Places to visit, besides those of the extract: name, x, z and type. */
  places: [name: string, x: number, z: number, type: string][];
  /** Corrects the extract before it joins the map. */
  retouch(town: WorldData): void;
  /** Looks of single buildings by id, mostly bare walls for `add` to dress. */
  handmade?: Record<string, Style>;
  /** Builds its landmarks. */
  add?(works: Works): void;
};

/** What is known by hand of each town in town-list.ts. */
export const TOWN_CODE: Record<Exclude<TownId, "gambara">, TownCode> = {
  // Their landmarks are built by world.ts.
  fiesse: {
    places: fiesse.PLACES,
    retouch: fiesse.retouchFiesse,
    handmade: fiesse.HANDMADE,
  },
  asola: {
    places: asola.PLACES,
    retouch: asola.retouchAsola,
    handmade: asola.HANDMADE,
  },
  gottolengo: {
    places: gottolengo.PLACES,
    retouch: gottolengo.retouchGottolengo,
    handmade: gottolengo.HANDMADE,
    add({ data, at, nav, signs, paving, fronts, fuel }) {
      addGottolengoLandmarks(data, at, nav, signs);
      addGottolengoCemetery(data, at, nav, signs);
      addGottolengoSchool(data, at, nav, signs, paving);
      addGottolengoSquare(data, at, nav, signs, paving);
      addGottolengoServices(data, at, nav, signs);
      addGottolengoCommerce(data, at, nav, signs, paving, fronts, fuel);
    },
  },
  remedello: {
    places: remedello.PLACES,
    retouch: remedello.retouchRemedello,
    handmade: remedello.HANDMADE,
    add({ data, at, nav, signs, paving }) {
      addRemedelloSquare(data, at, nav, signs, paving);
      addRemedelloSites(data, at, nav, signs);
    },
  },
  isorella: {
    places: isorella.PLACES,
    retouch: isorella.retouchIsorella,
    handmade: isorella.HANDMADE,
    add: addIsorellaSites,
  },
  ghedi: {
    places: ghedi.PLACES,
    retouch: ghedi.retouchGhedi,
    handmade: ghedi.HANDMADE,
    add: addGhediSites,
  },
};
