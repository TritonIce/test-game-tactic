const ITEM_LIB = [
  { serial: "WPN-SWD-001", name: "Basic Sword", iconType: "RED", category: "weapon", equipSlot: "hand", handedness: "1H", weight: 2, tags: ["weapon", "firstStrike"], atkBonus: 4, value: 10, cards: [
    { icon: "GREEN", name: "Sword Basic Attack", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "RED", name: "Sword First Strike", damageBonus: 2, tags: ["firstStrike", "highDmg"] }
  ] },
  { serial: "WPN-HMR-001", name: "Forge Hammer", iconType: "BLUE", category: "weapon", equipSlot: "hand", handedness: "2H", weight: 4, tags: ["weapon", "negateS"], atkBonus: 3, value: 12, cards: [
    { icon: "GREEN", name: "Hammer Basic Attack", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "BLUE", name: "Shield Breaker", damageBonus: 1, tags: ["negateS", "highDmg"] }
  ] },
  { serial: "SHD-RFL-001", name: "Reflective Shield", iconType: "SHIELD", category: "shield", equipSlot: "hand", handedness: "1H", weight: 3, tags: ["shield", "reflect"], atkBonus: 0, value: 9, cards: [
    { icon: "GREEN", name: "Shield Bash", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "SHIELD", name: "Reflect", damageBonus: 0, tags: ["reflect"] }
  ] },
  { serial: "SHD-PLN-001", name: "Plain Shield", iconType: "SHIELD", category: "shield", equipSlot: "hand", handedness: "1H", weight: 3, tags: ["shield"], atkBonus: 0, value: 8, cards: [
    { icon: "GREEN", name: "Shield Bash", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "SHIELD", name: "Block", damageBonus: 0, tags: [] }
  ] },
  { serial: "WPN-RED-001", name: "Crimson Blade", iconType: "RED", category: "weapon", equipSlot: "hand", handedness: "1H", weight: 2, tags: ["weapon", "firstStrike"], atkBonus: 5, value: 12, cards: [
    { icon: "GREEN", name: "Crimson Basic Attack", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "RED", name: "Crimson First Strike", damageBonus: 2, tags: ["firstStrike", "highDmg"] }
  ] },
  { serial: "WPN-RED-002", name: "Viper Edge", iconType: "RED", category: "weapon", equipSlot: "hand", handedness: "1H", weight: 2, tags: ["weapon", "firstStrike"], atkBonus: 4, value: 10, cards: [
    { icon: "GREEN", name: "Viper Basic Attack", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "RED", name: "Viper First Strike", damageBonus: 1, tags: ["firstStrike", "highDmg"] }
  ] },
  { serial: "MOD-BLU-001", name: "Phase Disrupter", iconType: "BLUE", category: "weapon", equipSlot: "hand", handedness: "2H", weight: 4, tags: ["weapon", "negateS"], atkBonus: 3, value: 11, cards: [
    { icon: "GREEN", name: "Disrupter Attack", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "BLUE", name: "Shield Breaker", damageBonus: 1, tags: ["negateS", "highDmg"] }
  ] },
  { serial: "MOD-BLU-002", name: "Null Capacitor", iconType: "BLUE", category: "weapon", equipSlot: "hand", handedness: "1H", weight: 2, tags: ["weapon", "negateS"], atkBonus: 2, value: 9, cards: [
    { icon: "GREEN", name: "Capacitor Attack", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "BLUE", name: "Null Strike", damageBonus: 0, tags: ["negateS"] }
  ] },
  { serial: "SHD-GRN-001", name: "Scrap Buckler", iconType: "SHIELD", category: "shield", equipSlot: "hand", handedness: "1H", weight: 2, tags: ["shield", "reflect"], atkBonus: 0, value: 7, cards: [
    { icon: "GREEN", name: "Buckler Bash", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "SHIELD", name: "Reflect", damageBonus: 0, tags: ["reflect"] }
  ] },
  { serial: "WPN-GRN-001", name: "Iron Knuckle", iconType: "GREEN", category: "weapon", equipSlot: "hand", handedness: "1H", weight: 2, tags: ["weapon"], atkBonus: 4, value: 8, cards: [
    { icon: "GREEN", name: "Knuckle Strike", damageBonus: 2, tags: ["basicAttack", "highDmg"] }
  ] },
  { serial: "SHD-002", name: "Alloy Guard", iconType: "SHIELD", category: "shield", equipSlot: "hand", handedness: "1H", weight: 3, tags: ["shield"], atkBonus: 0, value: 8, cards: [
    { icon: "GREEN", name: "Guard Bash", damageBonus: 0, tags: ["basicAttack"] },
    { icon: "SHIELD", name: "Block", damageBonus: 0, tags: [] }
  ] },
  { serial: "MAT-SCR-001", name: "Scrap Metal", iconType: "GREEN", category: "material", weight: 2, tags: ["material", "scrap"], atkBonus: 0, value: 5, cards: [] },
  { serial: "MAT-STN-001", name: "Stone", iconType: "GREEN", category: "material", weight: 3, tags: ["material", "stone"], atkBonus: 0, value: 2, cards: [] },
  { serial: "GEAR-HAT-001", name: "Canvas Cap", iconType: "GREEN", category: "equipment", equipSlot: "head", weight: 1, tags: ["equipment", "clothing", "head"], atkBonus: 0, value: 3, cards: [] },
  { serial: "GEAR-SHR-001", name: "Work Shirt", iconType: "GREEN", category: "equipment", equipSlot: "shirt", weight: 2, tags: ["equipment", "clothing", "shirt"], atkBonus: 0, value: 4, cards: [] },
  { serial: "GEAR-PNT-001", name: "Cargo Pants", iconType: "GREEN", category: "equipment", equipSlot: "pants", weight: 2, tags: ["equipment", "clothing", "pants"], atkBonus: 0, value: 5, cards: [] },
  { serial: "GEAR-SHO-001", name: "Worn Boots", iconType: "GREEN", category: "equipment", equipSlot: "shoes", weight: 2, tags: ["equipment", "clothing", "shoes"], atkBonus: 0, value: 4, cards: [] },
  { serial: "GEAR-GLV-001", name: "Work Gloves", iconType: "GREEN", category: "equipment", equipSlot: "gloves", weight: 1, tags: ["equipment", "clothing", "gloves"], atkBonus: 0, value: 3, cards: [] },
  { serial: "GEAR-BAG-001", name: "Canvas Backpack", iconType: "GREEN", category: "equipment", equipSlot: "backpack", weight: 3, tags: ["equipment", "backpack"], atkBonus: 0, value: 6, cards: [] },
  { serial: "GEAR-MSK-001", name: "Anti-Radiation Mask", iconType: "GREEN", category: "equipment", equipSlot: "face", weight: 1, tags: ["equipment", "protective", "antiRadiation"], atkBonus: 0, value: 12, cards: [] }
];

const WORLD_POPULATION = 150;
const WORLD_TRADER_COUNT = 5;
const WORLD_AI_COUNT = WORLD_POPULATION - WORLD_TRADER_COUNT - 1;
const WORLD_WEAPON_COUNT = 50;
const LOW_CONDITION_WEAPON_COUNT = 25;
const TRADER_WEAPON_COUNT = 2;
const LOW_CONDITION_TRADER_WEAPON_COUNT = 1;
const GROUND_WEAPON_COUNT = WORLD_WEAPON_COUNT - WORLD_TRADER_COUNT * TRADER_WEAPON_COUNT;
const GROUND_LOW_CONDITION_WEAPON_COUNT = LOW_CONDITION_WEAPON_COUNT - WORLD_TRADER_COUNT * LOW_CONDITION_TRADER_WEAPON_COUNT;
const PLAYER_SPAWN_SAFE_RADIUS = 2;
const CONTAINER_RICH_TERRAIN = new Set(["FACTORY", "RUIN", "JUNKYARD"]);
const RAIN_FRONT_COUNT = 4;
const RAIN_TILES_PER_FRONT = 5;
const AI_FACTIONS = ["EMBER", "TIDE"];
const AI_PROFILE_PRESETS = [
  { aggression: 0.82, weaponConfidence: 0.78, visionRadius: 1, tradeTraits: ["highDmg", "firstStrike"] },
  { aggression: 0.58, weaponConfidence: 0.52, visionRadius: 1, tradeTraits: ["highDmg", "negateS"] },
  { aggression: 0.72, weaponConfidence: 0.68, visionRadius: 1, tradeTraits: ["highDmg", "reflect"] }
];

function hashSeed(str) {
  let hash = 2166136261 >>> 0;
  for (let index = 0; index < str.length; index++) {
    hash ^= str.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createRng(seedStr) {
  let value = hashSeed(seedStr || "MAP-9042");
  return function () {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let result = Math.imul(value ^ (value >>> 15), 1 | value);
    result = (result + Math.imul(result ^ (result >>> 7), 61 | result)) ^ result;
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function createRegionName() {
  const syllables = REGION_NAME_SYLLABLES.map((choices) => choices[Math.floor(state.rng() * choices.length)]);
  const suffix = REGION_NAME_SUFFIXES[Math.floor(state.rng() * REGION_NAME_SUFFIXES.length)];
  return `${syllables.join("") } ${suffix}`;
}

function generateVoronoiRegions() {
  const regions = [];
  const divisions = REGION_GRID_DIVISIONS;

  for (let zoneY = 0; zoneY < divisions; zoneY++) {
    for (let zoneX = 0; zoneX < divisions; zoneX++) {
      const minX = Math.floor(zoneX * GRID_COLS / divisions);
      const maxX = Math.floor((zoneX + 1) * GRID_COLS / divisions);
      const minY = Math.floor(zoneY * GRID_ROWS / divisions);
      const maxY = Math.floor((zoneY + 1) * GRID_ROWS / divisions);
      const biome = BIOME_RECIPES[Math.floor(state.rng() * BIOME_RECIPES.length)];
      regions.push({
        id: `REGION-${regions.length + 1}`,
        name: createRegionName(),
        biome: biome.name,
        terrainKeys: [...biome.terrainKeys],
        center: {
          x: minX + Math.floor(state.rng() * (maxX - minX)),
          y: minY + Math.floor(state.rng() * (maxY - minY))
        }
      });
    }
  }

  state.regions = regions;
  state.regionGrid = {};
  state.terrain = {};
  state.tileTraits = {};

  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      let nearestRegion = regions[0];
      let nearestDistance = Infinity;
      for (const region of regions) {
        const distance = gridDistance(x, y, region.center.x, region.center.y);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestRegion = region;
        }
      }

      const key = `${x},${y}`;
      const terrainKey = nearestRegion.terrainKeys[Math.floor(state.rng() * nearestRegion.terrainKeys.length)];
      state.regionGrid[key] = nearestRegion.id;
      state.terrain[key] = terrainKey;
      state.tileTraits[key] = TERRAIN_LIB[terrainKey].name;
    }
  }
}

function getRegionAt(x, y) {
  const regionId = state.regionGrid?.[`${x},${y}`];
  return state.regions?.find((region) => region.id === regionId) || null;
}

function getTilesInRegion(regionId) {
  const tiles = [];
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      if (state.regionGrid[`${x},${y}`] === regionId) tiles.push({ x, y });
    }
  }
  return tiles;
}

function shuffleWorldList(list) {
  for (let index = list.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(state.rng() * (index + 1));
    [list[index], list[swapIndex]] = [list[swapIndex], list[index]];
  }
  return list;
}

function isRadiationTile(x, y) {
  return !!state.radiationTiles?.has(`${x},${y}`);
}

function generateRadiationZones() {
  state.radiationTiles = new Set();
  const selectedRegions = shuffleWorldList([...state.regions]).slice(0, RADIATION_REGION_COUNT);

  for (const region of selectedRegions) {
    region.radiated = true;
    const regionTiles = getTilesInRegion(region.id).filter((tile) =>
      tile.x !== state.campfire.x || tile.y !== state.campfire.y);
    const regionTileKeys = new Set(regionTiles.map((tile) => `${tile.x},${tile.y}`));

    for (let patchIndex = 0; patchIndex < RADIATION_PATCHES_PER_REGION; patchIndex++) {
      const availableTiles = regionTiles.filter((tile) => !isRadiationTile(tile.x, tile.y));
      if (!availableTiles.length) break;
      let anchor = availableTiles[Math.floor(state.rng() * availableTiles.length)];
      state.radiationTiles.add(`${anchor.x},${anchor.y}`);

      for (let index = 1; index < RADIATION_TILES_PER_PATCH; index++) {
        const neighbors = getNeighbors(anchor.x, anchor.y).filter((tile) =>
          regionTileKeys.has(`${tile.x},${tile.y}`) && !isRadiationTile(tile.x, tile.y));
        if (!neighbors.length) break;
        anchor = neighbors[Math.floor(state.rng() * neighbors.length)];
        state.radiationTiles.add(`${anchor.x},${anchor.y}`);
      }
    }
  }
}

function createWorldItems() {
  const weaponTemplates = ITEM_LIB.filter((item) => item.category === "weapon");
  const maskTemplate = ITEM_LIB.find((item) => (item.tags || []).includes("antiRadiation"));
  const weapons = Array.from({ length: GROUND_WEAPON_COUNT }, (_, index) => {
    const template = weaponTemplates[Math.floor(state.rng() * weaponTemplates.length)];
    const conditionOptions = index < GROUND_LOW_CONDITION_WEAPON_COUNT
      ? [25, 35, 45, 50]
      : [70, 75, 85, 95, 100];
    return {
      ...template,
      serial: `WPN-WORLD-${String(index + 1).padStart(3, "0")}`,
      condition: conditionOptions[Math.floor(state.rng() * conditionOptions.length)],
      cards: template.cards.map((card) => ({ ...card, tags: [...card.tags] })),
      tags: [...template.tags]
    };
  });
  const radiationMasks = Array.from({ length: RADIATION_MASK_COUNT }, (_, index) => ({
    ...maskTemplate,
    serial: `RAD-MASK-WORLD-${String(index + 1).padStart(3, "0")}`,
    cards: [] ,
    tags: [...maskTemplate.tags]
  }));
  const otherItems = ITEM_LIB
    .filter((item) => item.category !== "weapon" && item !== maskTemplate)
    .map((item) => ({
      ...item,
      condition: item.cards.length ? [45, 75, 90][Math.floor(state.rng() * 3)] : 100,
      cards: item.cards.map((card) => ({ ...card, tags: [...card.tags] })),
      tags: [...item.tags]
    }));

  return shuffleWorldList([...weapons, ...radiationMasks, ...otherItems]);
}

function seedWorldLoot(freeTiles) {
  const containerNames = ["Cabinet", "Wooden Chest", "Supply Crate", "Locker", "Barrel"];
  const worldItems = createWorldItems();
  state.containers = [];
  const floorIndices = new Set([Math.floor(state.rng() * worldItems.length)]);
  for (let index = 0; index < worldItems.length; index++) {
    if (!floorIndices.has(index) && state.rng() < 0.18) floorIndices.add(index);
  }

  const floorTiles = freeTiles.slice(0, floorIndices.size);
  const hiddenItemCount = worldItems.length - floorIndices.size;
  const remainingTiles = freeTiles.slice(floorIndices.size);
  const industrialTiles = shuffleWorldList(remainingTiles.filter((tile) =>
    CONTAINER_RICH_TERRAIN.has(state.terrain[`${tile.x},${tile.y}`])));
  const otherTiles = shuffleWorldList(remainingTiles.filter((tile) =>
    !CONTAINER_RICH_TERRAIN.has(state.terrain[`${tile.x},${tile.y}`])));
  freeTiles.splice(0, freeTiles.length, ...floorTiles, ...industrialTiles, ...otherTiles);

  const loadedContainerCount = hiddenItemCount;
  const loadedContainerTiles = freeTiles.slice(floorIndices.size, floorIndices.size + loadedContainerCount);
  const loadedContainers = loadedContainerTiles.map((tile, index) => ({
    id: `CONT-${index + 1}`,
    name: containerNames[Math.floor(state.rng() * containerNames.length)],
    x: tile.x,
    y: tile.y,
    opened: false,
    revealedTo: [],
    itemSerials: []
  }));
  state.containers.push(...loadedContainers);

  let floorOrdinal = 0;
  let hiddenOrdinal = 0;
  state.lootRegistry = worldItems.map((item, index) => {
    const onFloor = floorIndices.has(index);
    const container = onFloor ? null : loadedContainers[hiddenOrdinal++];
    const tile = onFloor ? floorTiles[floorOrdinal++] : container;
    if (container) container.itemSerials.push(item.serial);
    return {
      serial: item.serial,
      name: item.name,
      iconType: item.iconType,
      cards: item.cards.map((card) => ({ ...card, tags: [...card.tags] })),
      tags: [...item.tags],
      category: item.category,
      equipSlot: item.equipSlot,
      handedness: item.handedness,
      weight: item.weight,
      atkBonus: item.atkBonus,
      value: item.value,
      condition: item.condition,
      holder: "GROUND",
      locationType: onFloor ? "FLOOR" : "CONTAINER",
      containerId: container?.id || null,
      x: tile.x,
      y: tile.y
    };
  });

  const emptyContainerCount = Math.max(15, Math.floor(worldItems.length * 0.3));
  for (let index = 0; index < emptyContainerCount; index++) {
    const tile = freeTiles[floorIndices.size + loadedContainerCount + index];
    if (!tile) break;
    state.containers.push({
      id: `EMPTY-${index + 1}`,
      name: containerNames[Math.floor(state.rng() * containerNames.length)],
      x: tile.x,
      y: tile.y,
      opened: false,
      revealedTo: [],
      itemSerials: []
    });
  }

  return floorIndices.size + loadedContainerCount + emptyContainerCount;
}

function seedTraderStock(trader) {
  trader.tradeInventory = trader.loot;
  const stock = [
    ["WPN-SWD-001", 75],
    ["WPN-HMR-001", 45],
    ["MAT-SCR-001", 100],
    ["MAT-STN-001", 100]
  ];

  for (const [templateSerial, condition] of stock) {
    const template = ITEM_LIB.find((item) => item.serial === templateSerial);
    const item = {
      ...template,
      serial: `TRD-${trader.id}-${template.serial}`,
      cards: template.cards.map((card) => ({ ...card, tags: [...card.tags] })),
      tags: [...template.tags],
      condition,
      holder: trader.id,
      locationType: "TRADE",
      x: trader.x,
      y: trader.y
    };
    addInventoryItemToUnit(trader, item);
    state.lootRegistry.push(item);
  }
}

function initWorldFromInput() {
  const seed = document.getElementById("seedInput").value.trim() || "MAP-9042";
  initWorld(seed);
}

function initWorld(seedStr) {
  state.seed = seedStr;
  state.turn = 1;
  state.rng = createRng(seedStr);
  state.explored = new Set();
  state.inBattle = false;
  state.gameOver = false;
  state.battle = null;
  state.aiBattles = [];
  state.standoffs = [];
  state.containers = [];
  state.npcs = [];
  state.tradeSession = null;
  state.tileTraits = {};
  state.terrain = {};
  state.regions = [];
  state.regionGrid = {};
  state.paused = false;
  state.cancelConfirmWasPaused = false;
  state.cancelConfirmationOpen = false;
  state.inspectedTile = null;
  state.selectedTileObject = null;
  state.pendingMove = null;
  state.player && (state.player.action = null);
  state.scoutedTiles = new Set();
  state.scoutMode = false;
  state.elapsedPoints = 0;
  state.aiBattlePointBank = 0;
  document.getElementById("moveConfirm").classList.remove("open");
  document.getElementById("playerLogList").innerHTML = "";
  document.getElementById("battleModal").classList.remove("open");
  document.getElementById("tradeModal").classList.remove("open");

  generateVoronoiRegions();
  generateRadiationZones();

  const factionAssignments = shuffleWorldList(state.regions.map((_, index) => AI_FACTIONS[index % AI_FACTIONS.length]));
  state.regions.forEach((region, index) => {
    region.faction = factionAssignments[index];
  });
  const playerRegion = state.regions[Math.floor(state.rng() * state.regions.length)];
  const playerSpawnTiles = shuffleWorldList(getTilesInRegion(playerRegion.id).filter((tile) =>
    (tile.x !== state.campfire.x || tile.y !== state.campfire.y) && !isRadiationTile(tile.x, tile.y)));
  const playerSpawn = playerSpawnTiles[0] || getTilesInRegion(playerRegion.id).find((tile) => !isRadiationTile(tile.x, tile.y)) || playerRegion.center;

  state.player = {
    id: "P",
    name: "Player",
    x: playerSpawn.x,
    y: playerSpawn.y,
    hp: 100,
    maxHp: 100,
    baseAtk: 25,
    loot: [],
    alive: true,
    restTurns: 0,
    action: null
  };
  initializeUnitInventory(state.player);

  state.knownAISightings = new Set();
  const occupied = new Set([`${state.player.x},${state.player.y}`, `${state.campfire.x},${state.campfire.y}`]);
  const aiPerRegion = Math.floor(WORLD_AI_COUNT / state.regions.length);
  const extraAIs = WORLD_AI_COUNT % state.regions.length;
  state.ais = [];

  for (const [regionIndex, region] of state.regions.entries()) {
    const aiCount = aiPerRegion + (regionIndex < extraAIs ? 1 : 0);
    const regionTiles = shuffleWorldList(getTilesInRegion(region.id).filter((tile) => !occupied.has(`${tile.x},${tile.y}`)));
    const spawnTiles = regionTiles.filter((tile) =>
      gridDistance(state.player.x, state.player.y, tile.x, tile.y) > PLAYER_SPAWN_SAFE_RADIUS && !isRadiationTile(tile.x, tile.y));
    if (spawnTiles.length < aiCount) throw new Error(`Not enough safe spawn tiles in ${region.name}.`);

    for (let index = 0; index < aiCount; index++) {
      const tile = spawnTiles[index];
      occupied.add(`${tile.x},${tile.y}`);
      const profile = AI_PROFILE_PRESETS[Math.floor(state.rng() * AI_PROFILE_PRESETS.length)];
      const aiNumber = state.ais.length + 1;
      const aiId = `AI-${String(aiNumber).padStart(3, "0")}`;
      const ai = {
        id: aiId,
        name: aiId,
        faction: region.faction,
        regionId: region.id,
        profile: { ...profile, tradeTraits: [...profile.tradeTraits] },
        moveCost: [190, 220, 256][Math.floor(state.rng() * 3)],
        x: tile.x,
        y: tile.y,
        hp: 60,
        maxHp: 60,
        baseAtk: 18,
        loot: [],
        alive: true,
        restTurns: 0,
        knownEnemies: {}
      };
      initializeUnitInventory(ai);
      ai.exploredTiles = new Set([`${ai.x},${ai.y}`]);
      ai.scoutedTiles = new Set([`${ai.x},${ai.y}`]);
      state.ais.push(ai);
    }
  }

  const freeTiles = [];
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      if (!occupied.has(`${x},${y}`) && !isRadiationTile(x, y)) freeTiles.push({ x, y });
    }
  }
  shuffleWorldList(freeTiles);

  const traderIndex = seedWorldLoot(freeTiles);
  const traderNames = ["Mira", "Rin", "Toma", "Vale", "Juno"];
  state.npcs = [];
  for (let index = 0; index < WORLD_TRADER_COUNT; index++) {
    const traderTile = freeTiles[traderIndex + index];
    if (!traderTile) throw new Error("Not enough free tiles to place all traders.");
    const trader = {
      id: `TRADER-${index + 1}`,
      name: `${traderNames[index]} · Neutral Trader`,
      faction: "NEUTRAL",
      role: "trader",
      profile: { visionRadius: 1 },
      x: traderTile.x,
      y: traderTile.y,
      alive: true,
      loot: [],
      exploredTiles: new Set([`${traderTile.x},${traderTile.y}`]),
      scoutedTiles: new Set([`${traderTile.x},${traderTile.y}`]),
      tradingWith: null
    };
    initializeUnitInventory(trader);
    seedTraderStock(trader);
    state.npcs.push(trader);
  }

  generateWeatherFront();
  updateFogOfWar();
  state.scoutedTiles.add(`${state.player.x},${state.player.y}`);

  logPlayer(`World generated with seed <b>${seedStr}</b>. Loot stays hidden until it is visible or searched.`, "turn");
  logPlayer(`🧑‍💼 ${state.npcs.length} neutral traders are scattered across the world. Explore to find one and trade.`, "effect");
  logPlayer(`👥 Population: ${state.ais.length} AI, ${state.npcs.length} traders, and the player.`, "effect");
  logPlayer(`🌧️ <b>Weather Alert:</b> ${state.weather.tiles.length}-tile Rain Fronts drifting <b>${state.weather.dir === -1 ? "NORTH" : "SOUTH"}</b> together (actions progress at 0.5×, -3% DMG).`, "effect");
  logPlayer(`🔥 Campfire node is at (${state.campfire.x},${state.campfire.y}).`, "effect");
  logPlayer(`Turn 1: Scout nearby tiles, then move or search containers and floor loot.`);
  renderAll();
  centerMapOnPlayer();
}

function generateWeatherFront() {
  const tiles = [];
  const keys = new Set();
  for (let front = 0; front < RAIN_FRONT_COUNT; front++) {
    const availableStarts = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        if (!keys.has(`${x},${y}`)) availableStarts.push({ x, y });
      }
    }
    const start = availableStarts[Math.floor(state.rng() * availableStarts.length)];
    const patch = [start];
    keys.add(`${start.x},${start.y}`);
    let attempts = 0;

    while (patch.length < RAIN_TILES_PER_FRONT && attempts < 100) {
      attempts++;
      const anchor = patch[Math.floor(state.rng() * patch.length)];
      const neighbors = getNeighbors(anchor.x, anchor.y).filter((tile) => !keys.has(`${tile.x},${tile.y}`));
      if (!neighbors.length) continue;
      const next = neighbors[Math.floor(state.rng() * neighbors.length)];
      keys.add(`${next.x},${next.y}`);
      patch.push(next);
    }
    tiles.push(...patch);
  }

  state.weather = { type: "RAIN", tiles, dir: -1 };
}

function startAIBattle(a, b) {
  if (state.paused) return null;
  if (state.aiBattles.some((battle) => [battle.a, battle.b].includes(a.id) || [battle.a, battle.b].includes(b.id))) return null;
  b.x = a.x;
  b.y = a.y;
  const battle = { a: a.id, b: b.id, round: 0, maxRounds: 3 };
  state.aiBattles.push(battle);
  logWorld(isPlayerTileVisible(a.x, a.y)
    ? `⚔️ ${a.id} (${a.faction}) encountered rival ${b.id} (${b.faction}); three-round autonomous battle started.`
    : "⚔️ An autonomous faction battle started beyond your sight.", "battle");
  return battle;
}

function resolveAIBattles(onlyBattles = null) {
  const selected = onlyBattles ? new Set(onlyBattles) : null;
  state.aiBattles = state.aiBattles.filter((battle) => {
    if (selected && !selected.has(battle)) return true;
    const a = state.ais.find((unit) => unit.id === battle.a);
    const b = state.ais.find((unit) => unit.id === battle.b);
    if (!a || !b || !a.alive || !b.alive) return false;
    const observed = isPlayerTileVisible(a.x, a.y) && isPlayerTileVisible(b.x, b.y);
    const aCard = chooseAICombatCard(a, b);
    const bCard = chooseAICombatCard(b, a);
    const inRain = isTileInRain(a.x, a.y) || isTileInRain(b.x, b.y);
    const applyHit = (attacker, defender, attackerCard, defenderCard) => {
      if (defenderCard.icon === "SHIELD") {
        if (attackerCard.icon === "BLUE" && attackerCard.tags.includes("negateS")) {
          if (observed) logWorld(`🔵 ${attacker.id}'s hammer negated ${defender.id}'s shield.`, "effect");
        } else if (attackerCard.icon === "GREEN" && defenderCard.tags.includes("reflect")) {
          const reflected = inRain ? Math.max(1, Math.round(attackerCard.damage * 0.97)) : attackerCard.damage;
          attacker.hp = Math.max(0, attacker.hp - reflected);
          if (observed) logWorld(`🪞 ${defender.id} reflected ${reflected} damage to ${attacker.id}.`, "shield");
          return;
        } else {
          if (observed) logWorld(`🛡️ ${defender.id}'s shield blocked ${attacker.id}'s attack.`, "shield");
          return;
        }
      }
      const damage = inRain ? Math.max(1, Math.round(attackerCard.damage * 0.97)) : attackerCard.damage;
      defender.hp = Math.max(0, defender.hp - damage);
    };
    const strikes = [
      [a, b, aCard, bCard], [b, a, bCard, aCard]
    ].sort((x, y) => (x[2].icon === "RED" ? 0 : x[2].icon === "GREEN" ? 1 : 2) - (y[2].icon === "RED" ? 0 : y[2].icon === "GREEN" ? 1 : 2));
    for (const [attacker, defender, attackerCard, defenderCard] of strikes) {
      if (attackerCard.icon !== "SHIELD" && attacker.hp > 0) applyHit(attacker, defender, attackerCard, defenderCard);
    }
    battle.round += 1;
    logWorld(observed
      ? `⚔️ Seeded faction battle round ${battle.round}/3: ${a.id} played ${aCard.name}, ${b.id} played ${bCard.name}. HP: ${a.id} ${a.hp}, ${b.id} ${b.hp}.`
      : "⚔️ A faction battle round ended beyond your sight.", "battle");

    const knockedOut = a.hp <= 0 || b.hp <= 0;
    const finished = knockedOut || battle.round >= battle.maxRounds;
    if (!finished) return true;
    const winner = a.hp > b.hp ? a : b.hp > a.hp ? b : null;
    if (knockedOut && winner) {
      const loser = winner === a ? b : a;
      loser.alive = false;
      createCorpseContainer(loser);
      logWorld(observed ? `🏆 ${winner.id} defeated ${loser.id}; the body and its loot remain on the tile.` : "🏆 A faction battle ended beyond your sight; a body was left behind.", "win");
    } else if (knockedOut) {
      a.alive = false;
      b.alive = false;
      createCorpseContainer(a);
      createCorpseContainer(b);
      logWorld(observed ? `⚔️ ${a.id} and ${b.id} knocked each other out.` : "⚔️ A faction battle ended beyond your sight.", "battle");
    } else if (winner) {
      logWorld(observed ? `⚖️ ${winner.id} won the three-round encounter by HP; both units survived.` : "⚖️ A three-round faction battle ended beyond your sight; both units survived.", "battle");
    } else {
      logWorld(observed ? `⚖️ ${a.id} and ${b.id} drew after three rounds; both survived.` : "⚖️ A three-round faction battle ended beyond your sight; both units survived.", "battle");
    }
    if (!knockedOut) {
      logWorld(observed
        ? `⏸️ Three-round batch complete. ${a.id} and ${b.id} stay together for a 30-point standoff before choosing again.`
        : "⏸️ A three-round faction battle ended; a standoff is underway beyond your sight.", "battle");
      createStandoff(a.id, b.id);
      return false;
    }
    return false;
  });
}