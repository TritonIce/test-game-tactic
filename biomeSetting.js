const TERRAIN_LIB = {
  FOG: { id: "FOG", name: "Unexplored", col: 0, row: 0, dmgTakenMult: 1.0, visionMod: 0 },
  DIRT: { id: "DIRT", name: "Dirt", col: 1, row: 0, dmgTakenMult: 1.0, visionMod: 0 },
  GRASS: { id: "GRASS", name: "Grass", col: 2, row: 0, dmgTakenMult: 1.0, visionMod: 0 },
  FOREST: { id: "FOREST", name: "Forest", col: 3, row: 0, dmgTakenMult: 0.90, visionMod: -1 },
  RUIN: { id: "RUIN", name: "Ruin", col: 4, row: 0, dmgTakenMult: 0.88, visionMod: 0 },
  JUNKYARD: { id: "JUNKYARD", name: "Junkyard", col: 5, row: 0, dmgTakenMult: 0.95, visionMod: 0 }
};

const TERRAIN_KEYS = ["DIRT", "GRASS", "FOREST", "RUIN", "JUNKYARD"];

const BIOME_RECIPES = [
  { id: "GREENBELT", name: "Greenbelt", terrainKeys: ["GRASS", "FOREST", "JUNKYARD"] },
  { id: "OVERGROWN_RUINS", name: "Overgrown Ruins", terrainKeys: ["GRASS", "FOREST", "RUIN", "JUNKYARD"] },
  { id: "IRONWOOD", name: "Ironwood Reach", terrainKeys: ["DIRT", "FOREST", "JUNKYARD"] },
  { id: "BROKEN_FRONTIER", name: "Broken Frontier", terrainKeys: ["GRASS", "FOREST", "RUIN", "JUNKYARD"] },
  { id: "ASHEN_GROVE", name: "Ashen Grove", terrainKeys: ["DIRT", "FOREST", "RUIN"] },
  { id: "MOSSFIELDS", name: "Mossfields", terrainKeys: ["GRASS", "FOREST", "RUIN"] },
  { id: "SCRAPLANDS", name: "Scraplands", terrainKeys: ["DIRT", "GRASS", "JUNKYARD"] },
  { id: "OLD_PROVINCE", name: "Old Province", terrainKeys: ["DIRT", "GRASS", "RUIN", "JUNKYARD"] },
  { id: "WILDLANDS", name: "Wildlands", terrainKeys: ["GRASS", "FOREST", "RUIN"] }
];

const REGION_GRID_DIVISIONS = 3;
const RADIATION_REGION_COUNT = 3;
const RADIATION_PATCHES_PER_REGION = 2;
const RADIATION_TILES_PER_PATCH = 4;
const RADIATION_MASK_COUNT = 12;

// Edit these four lists to change the syllables used in generated region names.
const REGION_NAME_SYLLABLES = [
  ["Ar", "Bel", "Cor", "Dar", "Eld", "Fen", "Gal", "Hal", "Is", "Jor", "Kel", "Lor", "Myr", "Nor", "Or", "Pyr", "Riv", "Sol", "Tor", "Val", "Wes", "Yor", "Zan"],
  ["a", "e", "i", "o", "u", "ae", "ei", "ia", "io", "ora", "una", "y"],
  ["brin", "car", "dell", "fen", "glen", "har", "kel", "mor", "nor", "rin", "ven", "wyn"],
  ["a", "en", "ia", "is", "on", "or", "os", "um", "eth", "ar", "ir", "el"]
];

const REGION_NAME_SUFFIXES = ["City", "Province", "County", "District", "Valley", "Forest", "Wastes", "Territory"];