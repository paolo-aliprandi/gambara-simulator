import type { Point } from "./geo";
import type { WorldData } from "./types";

export type Place = WorldData["places"][number];

/** In front of Raffaele, Via G. Marconi 4, looking at the shop. */
export const START = {
  name: "Via G. Marconi 4",
  point: [164.2, 372.5] as Point,
  heading: 0.36,
};

type Kind = { group: string; awning?: string; sign?: string; garage?: boolean };
const shop = (awning: string, sign = "#f3ecd9"): Kind => ({
  group: "Negozi",
  awning,
  sign,
});
/** Where each kind is listed, and how its front is dressed. */
export const KINDS: Record<string, Kind> = {
  monument: { group: "Monumenti e luoghi" },
  shrine: { group: "Madonnine e santelle" },
  service: { group: "Scuole e servizi", sign: "#e9e4d6" },
  sport: { group: "Sport" },
  bakery: shop("#b9762f", "#f6e3b4"),
  mechanic: { group: "Officine e distributori", sign: "#27466b", garage: true },
  computer: { group: "Negozi", sign: "#1e3a78" },
  grocery: shop("#2f7d46"),
  greengrocer: shop("#2f7d46", "#e7efd5"),
  butcher: shop("#a5332c"),
  clothes: shop("#6b5a86"),
  tobacco: shop("#27466b", "#27466b"),
  optician: shop("#2f6f8f"),
  jeweller: shop("#6d5a2c", "#2b2a28"),
  hardware: shop("#c46a2b"),
  florist: shop("#4f8a4a", "#dcebcf"),
  shop: shop("#8a5a3c"),
  hair: shop("#7a4a5e"),
  bar: { ...shop("#7d2f22"), group: "Bar e ristoranti" },
  restaurant: { ...shop("#8a3b2a"), group: "Bar e ristoranti" },
  fast_food: { ...shop("#c0392b"), group: "Bar e ristoranti" },
  bank: { group: "Scuole e servizi", sign: "#2b5d3f" },
  pharmacy: { group: "Scuole e servizi", awning: "#2f7d46", sign: "#e4f2e2" },
  post: { group: "Scuole e servizi", sign: "#f0cf3a" },
  supermarket: { group: "Negozi", sign: "#c7362b" },
  vending_machine: { group: "Negozi" },
  drinking_water: { group: "Scuole e servizi" },
  company: { group: "Aziende" },
  fuel: { group: "Officine e distributori" },
};

/** Names and positions as shown on public maps, checked by hand. */
const LIST: [name: string, x: number, z: number, type: string][] = [
  ["Castello di Gambara", 622, -104, "monument"],
  ["Cannone di Via Marconi", 232.7, 364.7, "monument"],
  ["Monumento ai Caduti, Piazza IV Novembre", 531, 22, "monument"],
  ["Monumento al Fante", 93, 370, "monument"],
  ["Monumento ai Bersaglieri", -135, -226, "monument"],
  ["Piazza Avis (piazza del mercato)", -106, 192, "monument"],
  ["Arco del Corvione", 2788, -1806.5, "monument"],
  ["Rotonda di Gambara", 1102, 34, "monument"],
  ["Ochette del Gambara", 832, -190, "monument"],
  ["Santella di Via Tovini", -403, 33, "shrine"],
  ["Santella della SP72", 529, 973, "shrine"],
  ["Santella della Madonnina", -44.7, 194, "shrine"],
  ["Madonnina del Parco Breda", 709.3, 160.4, "shrine"],
  ["Fermata bus Farmacia", 575.4, 8, "monument"],
  ["Fermata bus Piazza XXV Aprile", 143.6, -86.3, "monument"],
  ["Cimitero", -307, -606, "monument"],
  ["Scuola Media Allegri", -247, 81, "service"],
  ["Biblioteca", -236, 69, "service"],
  ["Scuola Elementare Bagnaschi", -311, 173, "service"],
  ["Casa di riposo Dante Cusi", 214, 151, "service"],
  ["Asilo Mettica", 3144.5, -1838, "service"],
  ["Ostello Corvione", 2776, -1840, "service"],
  ["Asilo Margherita", 242, 148, "service"],
  ["Oratorio Femminile e Asilo San Giuseppe", 547.8, 43.7, "service"],
  ["Depuratore", 977, 421.8, "service"],
  ["Isola ecologica", 1184, 336, "service"],
  ["Centro Parrocchiale Paolo VI", 460, 151, "service"],
  ["Poste Italiane", 558, 23, "post"],
  ["Farmacia Losio", 568, -5, "pharmacy"],
  ["Palazzetto dello sport", -228, 155, "sport"],
  ["Campo sportivo dei Pioppi", 1148, -81, "sport"],
  ["Tennis Club Gambara", 1159, -153, "sport"],
  ["USO Gambara", 470, 147, "sport"],
  ["Maccagym", 143, -27, "sport"],
  ["Cartoleria Raffaele", 168, 384, "stationery"],
  ["Forneria Donelli", 387, 5, "bakery"],
  ["Non solo pane", 86, -113, "bakery"],
  ["Forno Ferrarini", 129, -84, "bakery"],
  ["Pasticceria Desirée", 412, 2, "bakery"],
  ["Elettrauto Ghidelli", -106, 225, "mechanic"],
  ["Officina Cigala", -11, -253, "mechanic"],
  ["Micheletti e Lorenzetti", 850, 16, "mechanic"],
  ["Officina Manfredi", -68, -177, "mechanic"],
  ["Officina Morbini", -38, -78, "mechanic"],
  ["Officina Bonazzoli", 562, 1103, "mechanic"],
  ["Aliprandi Beverage, sede amministrativa", 154, 503, "company"],
  ["Aliprandi Beverage, sede logistica", 548, 860, "company"],
  ["NBA Batterie", 1031, 49, "company"],
  ["NBA Batterie per privati", 917, 83, "company"],
  ["Z. Ebano Arredamenti", 475, 998, "company"],
  ["Luca's Moda", -380, -476, "company"],
  ["JCN Informatica", 128, 168, "computer"],
  ["JEN Informatica", 106, 51, "computer"],
  ["Ipercasa", 136, 198, "hardware"],
  ["Supermercati Peroni", -290, -402, "supermarket"],
  ["Conad", 281, 626, "supermarket"],
  ["Semaforo di Via Monte Grappa", -148, -30, "monument"],
  ["Fontana del Parco Avis", -163.3, 184.2, "monument"],
  ["Parco Breda", 672, 80, "monument"],
  ["Fontana del Parco Breda", 640.2, 50.3, "monument"],
  ["Macelleria Olivetti", -110, 60, "butcher"],
  ["MAD Store", 271, 620, "clothes"],
  ["Pesca Sport Giocattoli", 341, 4, "shop"],
  ["My Way", 261, 637, "clothes"],
  ["La Bancarella", 142, -46, "shop"],
  ["Edicola", 110, -123, "shop"],
  ["Tabacchi Pedretti", 454, -1, "tobacco"],
  ["Ottica Gardini", 113, -95, "optician"],
  ["Ottica Duezeta", 244, 8, "optician"],
  ["Gioielleria Angeli", 142, -69, "jeweller"],
  ["Mini Market", -4, -71, "grocery"],
  ["Pakminimarket Ortofrutta", -40, 151, "greengrocer"],
  ["Ferramenta Euroutensil", 608, 1004, "hardware"],
  ["Gabella fiori", -4, 592, "florist"],
  ["Fiorigabella", 30, 675, "florist"],
  ["Lavanderia Armanetti", 351, 115, "shop"],
  ["Mercatino dell'usato", -276, -294, "shop"],
  ["Printio", 827, 334, "shop"],
  ["Bar Vittoria", -34, 0, "bar"],
  ["Circolo ARCI Antonio Cavalli", 57, 166, "bar"],
  ["Bar Caffè", 531.4, -1.6, "bar"],
  ["Mirò", 261, 637, "bar"],
  ["Jeroboam", 240, 603, "bar"],
  ["Bloom", 1162, -158, "bar"],
  ["Strapizzati", 3, -73, "fast_food"],
  ["Ristorante Pizzeria Maestrale", -192.3, 237.6, "restaurant"],
  ["Golden Pizza", -788, 13, "fast_food"],
  ["Dolci Dolcezze Doni", -252, -346, "bakery"],
  ["Elite by Barby", 6, 294, "hair"],
  ["Barbiere Piacentini", -12, -34, "hair"],
  ["Parrucchiera Massari", 10, -88, "hair"],
  ["Parrucchiera Ardesi", 546, 144, "hair"],
  ["Parrucchiera Claudia", 283, 621, "hair"],
  ["Beauty's Home", -253, -350, "hair"],
];

/** Their fronts are drawn by hand, see services.ts and town.ts. */
export const MODELLED = new Set([
  "McDonald's",
  "McDonald's di Ghedi",
  "Caserma dei Carabinieri di Asola",
  "Ospedale di Asola",
  "Centro Funerario Giani",
  "Elettrauto Ghidelli",
  "Farmacia Losio",
  "Non solo pane",
  "MAD Store",
  "My Way",
  "Mirò",
  "Jeroboam",
  "Parrucchiera Claudia",
  "Casa di riposo Dante Cusi",
  "Scuola Media Allegri",
  "Scuola Media Don Luigi Sturzo",
  "Chiesa dei Santi Pietro e Paolo, Gottolengo",
  "Scuola Elementare Bagnaschi",
  "Asilo Mettica",
  "Ostello Corvione",
  "Asilo Margherita",
  "Oratorio Femminile e Asilo San Giuseppe",
  "Depuratore",
  "Isola ecologica",
  "Elite by Barby",
  "Bar Vittoria",
  "Ristorante Pizzeria Maestrale",
  "Bar Caffè",
  "Circolo ARCI Antonio Cavalli",
  "Automobili Pacetti Opel",
  "Bar Brescia",
  "UBI Banco di Brescia",
  "Fondazione Centro Servizi Assistenziali Cami-Alberini Onlus",
  "Bar Grandi",
  "Italmark Isorella",
  "Farmacia Losio di Isorella",
  "Farmacia Conzadori",
  "Banca Intesa",
  "Cassa Padana",
  "Banca Monte dei Paschi di Siena",
  "BCC",
  "BCC Agrobresciano",
  "Intesa SanPaolo",
  "Unicredit di Ghedi",
  "Farmacia Comunale Due",
  "Farmacia Comunale Tre",
  "Farmacia Sabotino",
  "Farmacia San Rocco",
  "BCC Agrobresciano di Fiesse",
  "Banca Cremasca e Mantovana di Isorella",
  "Intesa Sanpaolo di Isorella",
  "Cassa Padana di Isorella",
  "Intesa Sanpaolo di Remedello",
]);
/** Still on OpenStreetMap, no longer in town. */
const CLOSED = new Set(["Farmacia Insieme"]);

const plain = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");
/** Adds the checked list to the places already named in OpenStreetMap. */
export function withPlaces(mapped: Place[]): Place[] {
  const places = mapped
    .filter((p) => !CLOSED.has(p.name))
    .map((p) =>
      p.name === "Pakminimarket"
        ? { ...p, name: "Pakminimarket Ortofrutta", type: "greengrocer" }
        : p,
    );
  const known = new Set(places.map((p) => plain(p.name)));
  return [
    ...places,
    ...LIST.filter(([name]) => !known.has(plain(name))).map(
      ([name, x, z, type]): Place => ({ name, point: [x, z], type }),
    ),
  ];
}
export const groupOf = (type: string) =>
  KINDS[type]?.group ??
  { stationery: "Negozi", hamlet: "Monumenti e luoghi" }[type] ??
  (["place_of_worship", "townhall"].includes(type)
    ? "Monumenti e luoghi"
    : "Altro");
