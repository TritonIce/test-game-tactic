// AI decisions and autonomous faction combat. This file uses the game state
// and helpers declared by index.html.
function isNearLockedAIBattle(x, y) {
  if (state.battle && state.battle.enemy && state.battle.enemy.alive) {
    const engaged = state.battle.enemy;
    if ((engaged.x === x && engaged.y === y) || isAdjacent(x, y, engaged.x, engaged.y)) return true;
  }
  return state.aiBattles.some((battle) => [battle.a, battle.b].some((id) => {
    const unit = state.ais.find((ai) => ai.id === id && ai.alive);
    return unit && ((unit.x === x && unit.y === y) || isAdjacent(x, y, unit.x, unit.y));
  }));
}

function getAIProfile(ai) {
  return ai.profile || { aggression: 0.65, weaponConfidence: 0.6, visionRadius: 2 };
}

function getAIVisionRadius(ai) {
  const baseRadius = getAIProfile(ai).visionRadius || 2;
  return Math.max(1, baseRadius - (isTileInRain(ai.x, ai.y) ? 1 : 0));
}

function getAIVisibleEnemies(ai) {
  const radius = getAIVisionRadius(ai);
  const engagedAIId = state.battle && state.battle.enemy ? state.battle.enemy.id : null;
  const candidates = [
    ...(!state.battle && !state.player.hidden ? [state.player] : []),
    ...state.ais.filter((other) => other.alive && other.id !== ai.id && other.id !== engagedAIId && other.faction !== ai.faction)
  ];
  return candidates.filter((target) => {
    if (!target.alive || target.hidden) return false;
    return !state.fogEnabled || gridDistance(ai.x, ai.y, target.x, target.y) <= radius;
  });
}

function updateAIEnemyMemory(ai, visibleEnemies) {
  ai.knownEnemies = ai.knownEnemies || {};
  for (const enemy of visibleEnemies) {
    ai.knownEnemies[enemy.id] = { x: enemy.x, y: enemy.y, turn: state.turn };
  }
  for (const [id, memory] of Object.entries(ai.knownEnemies)) {
    if (state.turn - memory.turn > 4) delete ai.knownEnemies[id];
  }
}

function chooseAICombatCard(ai, opponent) {
  const profile = getAIProfile(ai);
  const cards = getUnitCards(ai);
  const hpRatio = ai.hp / ai.maxHp;
  const shieldBreaker = cards.find((card) => card.icon === "BLUE" && card.tags.includes("negateS"));
  if (shieldBreaker && getUnitCards(opponent).some((card) => card.icon === "SHIELD")) return shieldBreaker;
  const shieldCards = cards.filter((card) => card.icon === "SHIELD");
  const firstStrikes = cards.filter((card) => card.icon === "RED" && card.tags.includes("firstStrike"));
  const lethalFirstStrike = firstStrikes.find((card) => card.damage >= opponent.hp);
  if (hpRatio <= 0.35 && lethalFirstStrike) return lethalFirstStrike;
  const reflectiveShield = shieldCards.find((card) => card.tags.includes("reflect"));
  if (hpRatio <= 0.35 && reflectiveShield) return reflectiveShield;
  if (reflectiveShield && state.rng() < profile.weaponConfidence * 0.35) return reflectiveShield;
  if (hpRatio <= 0.35) {
    // Under pressure, prefer a first strike that could finish the opponent;
    // otherwise protect the remaining HP with SHIELD.
    if (firstStrikes.length && state.rng() < profile.weaponConfidence * 0.35) return firstStrikes[0];
    if (shieldCards.length) return shieldCards[Math.floor(state.rng() * shieldCards.length)];
  }

  const attackCards = cards.filter((card) => card.icon !== "SHIELD");
  if (attackCards.length && state.rng() < profile.weaponConfidence) {
    const highDamageCards = attackCards.filter((card) => card.tags.includes("highDmg"));
    const options = highDamageCards.length ? highDamageCards : attackCards;
    return options[Math.floor(state.rng() * options.length)];
  }
  return cards[Math.floor(state.rng() * cards.length)];
}

function chooseAIWorldStep(ai) {
  const visibleEnemies = getAIVisibleEnemies(ai);
  const visibleEnemyIds = new Set(visibleEnemies.map((enemy) => enemy.id));
  const knownTiles = ai.exploredTiles || new Set([`${ai.x},${ai.y}`, `${state.campfire.x},${state.campfire.y}`]);
  const neighbors = getNeighbors(ai.x, ai.y).filter((tile) => {
    if (getAliveNPCAt(tile.x, tile.y)) return false;
    const occupant = getAliveAIAt(tile.x, tile.y);
    const rivalAtTile = occupant && occupant.id !== ai.id && occupant.faction !== ai.faction && visibleEnemyIds.has(occupant.id);
    const playerAtTile = state.player.alive && tile.x === state.player.x && tile.y === state.player.y && visibleEnemyIds.has("P");
    return (!occupant || occupant.id === ai.id || rivalAtTile) &&
      (!(tile.x === state.player.x && tile.y === state.player.y) || playerAtTile) &&
      !isNearLockedAIBattle(tile.x, tile.y);
  });
  if (!neighbors.length) return null;
  let target = { x: state.campfire.x, y: state.campfire.y };
  let retreating = ai.hp <= ai.maxHp * 0.35 && visibleEnemies.length > 0;
  if (!retreating && visibleEnemies.length && state.rng() < getAIProfile(ai).aggression) {
    const enemy = visibleEnemies.slice().sort((a, b) => gridDistance(ai.x, ai.y, a.x, a.y) - gridDistance(ai.x, ai.y, b.x, b.y))[0];
    target = { x: enemy.x, y: enemy.y };
  } else if (!retreating && ai.loot.length < 3) {
    const radius = getAIVisionRadius(ai);
    const sources = [
      ...state.lootRegistry.filter((item) => item.holder === "GROUND" && item.locationType === "FLOOR").map((item) => ({ x: item.x, y: item.y })),
      ...state.containers
        .filter((container) => !container.opened || (container.itemSerials || []).some((serial) => state.lootRegistry.some((item) => item.serial === serial && item.holder === "GROUND")))
        .map((container) => ({ x: container.x, y: container.y }))
    ].filter((source) => gridDistance(ai.x, ai.y, source.x, source.y) <= radius)
      .sort((a, b) => gridDistance(ai.x, ai.y, a.x, a.y) - gridDistance(ai.x, ai.y, b.x, b.y));
    if (sources[0]) target = { x: sources[0].x, y: sources[0].y };
  }

  let destination;
  if (retreating) {
    destination = neighbors.slice().sort((a, b) =>
      Math.min(...visibleEnemies.map((enemy) => gridDistance(b.x, b.y, enemy.x, enemy.y))) -
      Math.min(...visibleEnemies.map((enemy) => gridDistance(a.x, a.y, enemy.x, enemy.y))))[0];
    if (destination && Math.min(...visibleEnemies.map((enemy) => gridDistance(destination.x, destination.y, enemy.x, enemy.y))) <=
      Math.min(...visibleEnemies.map((enemy) => gridDistance(ai.x, ai.y, enemy.x, enemy.y)))) destination = null;
  } else {
    if (ai.x === state.campfire.x && ai.y === state.campfire.y && target.x === state.campfire.x && target.y === state.campfire.y) {
      target = neighbors[Math.floor(state.rng() * neighbors.length)];
    }
    destination = neighbors.slice().sort((a, b) =>
      gridDistance(a.x, a.y, target.x, target.y) - gridDistance(b.x, b.y, target.x, target.y))[0];
  }
  if (!destination) return null;
  return { type: knownTiles.has(`${destination.x},${destination.y}`) ? "move" : "scout", x: destination.x, y: destination.y };
}

function chooseAIWorldAction(ai) {
  const currentTargets = getScavengeTargetsAt(ai.x, ai.y, ai.id);
  if (ai.loot.length < 3) {
    const unopened = currentTargets.find((target) => target.kind === "container" && !target.searched);
    if (unopened) return { type: "scavenge", targetKind: "container", targetId: unopened.id, targetName: unopened.name, remaining: SCAVENGE_COST };
    const available = [
      ...currentTargets.filter((target) => target.kind === "floor").map((target) => ({ ...target, containerId: null })),
      ...currentTargets.filter((target) => target.kind === "container").flatMap((target) =>
        target.contents.map((item) => ({ kind: "containerItem", id: item.id, name: item.name, containerId: target.id })))
    ].sort((a, b) => {
      const itemA = state.lootRegistry.find((item) => item.serial === a.id);
      const itemB = state.lootRegistry.find((item) => item.serial === b.id);
      const score = (item) => item?.cards?.length ? 0 : 1;
      return score(itemA) - score(itemB);
    });
    if (available[0]) {
      const target = available[0];
      return { type: "scavenge", targetKind: target.kind, targetId: target.id, targetName: target.name, containerId: target.containerId, remaining: SCAVENGE_COST };
    }
  }
  if (ai.x === state.campfire.x && ai.y === state.campfire.y && ai.hp < ai.maxHp && getAIVisibleEnemies(ai).length === 0) {
    return { type: "wait", remaining: WAIT_COST };
  }
  const decision = chooseAIWorldStep(ai);
  if (!decision) return { type: "wait", remaining: WAIT_COST };
  return { ...decision, remaining: decision.type === "scout" ? SCOUT_COST : (ai.moveCost || MOVE_COST) };
}

function runAIPhase() {
  if (state.inBattle || state.gameOver || state.paused) return;
  advanceWorldPoints(30);
}

function startAIBattle(a, b) {
  if (state.paused) return null;
  if (state.aiBattles.some((battle) => [battle.a, battle.b].includes(a.id) || [battle.a, battle.b].includes(b.id))) return null;
  b.x = a.x;
  b.y = a.y;
  const battle = { a: a.id, b: b.id, round: 0, maxRounds: 3 };
  state.aiBattles.push(battle);
  logWorld(`⚔️ ${a.id} (${a.faction}) encountered rival ${b.id} (${b.faction}); three-round autonomous battle started.`, "battle");
  return battle;
}

function resolveAIBattles(onlyBattles = null) {
  const selected = onlyBattles ? new Set(onlyBattles) : null;
  state.aiBattles = state.aiBattles.filter((battle) => {
    if (selected && !selected.has(battle)) return true;
    const a = state.ais.find((unit) => unit.id === battle.a);
    const b = state.ais.find((unit) => unit.id === battle.b);
    if (!a || !b || !a.alive || !b.alive) return false;
    const aCard = chooseAICombatCard(a, b);
    const bCard = chooseAICombatCard(b, a);
    const inRain = isTileInRain(a.x, a.y) || isTileInRain(b.x, b.y);
    const applyHit = (attacker, defender, attackerCard, defenderCard) => {
      if (defenderCard.icon === "SHIELD") {
        if (attackerCard.icon === "BLUE" && attackerCard.tags.includes("negateS")) {
          logWorld(`🔵 ${attacker.id}'s hammer negated ${defender.id}'s shield.`, "effect");
        } else if (attackerCard.icon === "GREEN" && defenderCard.tags.includes("reflect")) {
          const reflected = inRain ? Math.max(1, Math.round(attackerCard.damage * 0.97)) : attackerCard.damage;
          attacker.hp = Math.max(0, attacker.hp - reflected);
          logWorld(`🪞 ${defender.id} reflected ${reflected} damage to ${attacker.id}.`, "shield");
          return;
        } else {
          logWorld(`🛡️ ${defender.id}'s shield blocked ${attacker.id}'s attack.`, "shield");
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
    logWorld(`⚔️ Seeded faction battle round ${battle.round}/3: ${a.id} played ${aCard.name}, ${b.id} played ${bCard.name}. HP: ${a.id} ${a.hp}, ${b.id} ${b.hp}.`, "battle");

    const knockedOut = a.hp <= 0 || b.hp <= 0;
    const finished = knockedOut || battle.round >= battle.maxRounds;
    if (!finished) return true;
    const winner = a.hp > b.hp ? a : b.hp > a.hp ? b : null;
    if (knockedOut && winner) {
      const loser = winner === a ? b : a;
      loser.alive = false;
      if (loser.loot.length) {
        const serials = loser.loot.map((item) => item.serial).join(", ");
        loser.loot.forEach((item) => { item.holder = winner.id; winner.loot.push(item); });
        loser.loot = [];
        logWorld(`🏆 ${winner.id} defeated ${loser.id} and claimed ${serials}.`, "win");
      } else {
        logWorld(`🏆 ${winner.id} defeated ${loser.id}.`, "win");
      }
    } else if (knockedOut) {
      a.alive = false;
      b.alive = false;
      logWorld(`⚔️ ${a.id} and ${b.id} knocked each other out.`, "battle");
    } else if (winner) {
      logWorld(`⚖️ ${winner.id} won the three-round encounter by HP; both units survived.`, "battle");
    } else {
      logWorld(`⚖️ ${a.id} and ${b.id} drew after three rounds; both survived.`, "battle");
    }
    if (!knockedOut) {
      logWorld(`⏸️ Three-round batch complete. ${a.id} and ${b.id} stay together for a 30-point standoff before choosing again.`, "battle");
      createStandoff(a.id, b.id);
      return false;
    }
    return false;
  });
}
