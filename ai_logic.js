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
    ...(!state.battle ? [state.player] : []),
    ...state.ais.filter((other) => other.alive && other.id !== ai.id && other.id !== engagedAIId && other.faction !== ai.faction)
  ];
  return candidates.filter((target) => {
    if (!target.alive) return false;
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

function runAIPhase() {
  if (state.inBattle || state.gameOver) return;
  const pausedBattle = state.battle;
  const aliveAIs = state.ais.filter((ai) => ai.alive);
  if (!aliveAIs.length) {
    endTurnAndAdvance();
    resumePlayerBattleAfterWorldTurn(pausedBattle);
    return;
  }

  // Complete one three-round batch for autonomous fights this world turn.
  for (let round = 0; round < 3; round++) resolveAIBattles();
  const locked = new Set(state.aiBattles.flatMap((battle) => [battle.a, battle.b]));
  if (pausedBattle && pausedBattle.enemy.alive) locked.add(pausedBattle.enemy.id);
  for (const ai of aliveAIs) {
    if (!ai.alive || locked.has(ai.id)) continue;

    const visibleEnemies = getAIVisibleEnemies(ai);
    updateAIEnemyMemory(ai, visibleEnemies);

    // A visible adjacent opponent always triggers combat. Hidden positions are
    // never consulted for target selection or engagement.
    const adjacentEnemy = visibleEnemies.find((enemy) => isAdjacent(ai.x, ai.y, enemy.x, enemy.y));
    if (adjacentEnemy && ai.hp > ai.maxHp * 0.35) {
      logWorld(`⚔️ ${ai.id} spotted ${adjacentEnemy.id} nearby and started a battle!`, "battle");
      renderAll();
      if (adjacentEnemy.id === state.player.id) {
        startBattle(ai, "AI_INIT");
      } else {
        const battle = startAIBattle(ai, adjacentEnemy);
        if (battle) for (let round = 0; round < 3; round++) resolveAIBattles([battle]);
      }
      if (adjacentEnemy.id === state.player.id) return;
      continue;
    }

    const hereLoot = getGroundLootAt(ai.x, ai.y);
    if (hereLoot) {
      hereLoot.holder = ai.id;
      ai.loot.push(hereLoot);
      ai.restTurns = 0;
      logWorld(`🤖 <b>${ai.id}</b> scavenged <b>${hereLoot.serial}</b> (${hereLoot.name}) at (${ai.x},${ai.y})! No duplicates left.`, "loot");
      continue;
    }

    const neighbors = getNeighbors(ai.x, ai.y).filter((tile) => {
      const occupant = getAliveAIAt(tile.x, tile.y);
      return (!occupant || occupant.id === ai.id) &&
        !(tile.x === state.player.x && tile.y === state.player.y) &&
        !isNearLockedAIBattle(tile.x, tile.y);
    });

    // Low-health units retreat from the closest threat. If cornered, they
    // hold position and recover one HP every two consecutive waits.
    if (ai.hp <= ai.maxHp * 0.35) {
      const threats = visibleEnemies;
      if (!threats.length && (ai.x !== state.campfire.x || ai.y !== state.campfire.y)) {
        const campStep = neighbors.slice().sort((a, b) =>
          gridDistance(a.x, a.y, state.campfire.x, state.campfire.y) -
          gridDistance(b.x, b.y, state.campfire.x, state.campfire.y))[0];
        if (campStep) {
          ai.x = campStep.x;
          ai.y = campStep.y;
          ai.restTurns = 0;
          logWorld(`🏃 ${ai.id} moved toward the known campfire node at (${state.campfire.x},${state.campfire.y}).`, "effect");
          continue;
        }
      }
      const nearestThreatDistance = (x, y) => Math.min(...threats.map((threat) => gridDistance(x, y, threat.x, threat.y)));
      const currentDistance = nearestThreatDistance(ai.x, ai.y);
      const escape = neighbors
        .filter((tile) => nearestThreatDistance(tile.x, tile.y) > currentDistance)
        .sort((a, b) => nearestThreatDistance(b.x, b.y) - nearestThreatDistance(a.x, a.y))[0];
      if (escape) {
        ai.x = escape.x;
        ai.y = escape.y;
        ai.restTurns = 0;
        logWorld(`🏃 ${ai.id} is low on HP and retreated to (${ai.x},${ai.y}).`, "effect");
      } else {
        ai.restTurns = (ai.restTurns || 0) + 1;
        if (ai.restTurns % 2 === 0 && ai.hp < ai.maxHp) {
          ai.hp += 1;
          logWorld(`🩹 ${ai.id} held position and recovered +1 HP (${ai.hp}/${ai.maxHp}).`, "effect");
        } else {
          logWorld(`⏸️ ${ai.id} is holding position to recover.`, "effect");
        }
      }
      continue;
    }

    const radius = getAIVisionRadius(ai);
    const visibleLoot = state.lootRegistry.filter((item) => item.holder === "GROUND" &&
      gridDistance(ai.x, ai.y, item.x, item.y) <= radius);
    const profile = getAIProfile(ai);
    const aggressiveTarget = visibleEnemies.length && state.rng() < profile.aggression
      ? visibleEnemies.slice().sort((a, b) => gridDistance(ai.x, ai.y, a.x, a.y) - gridDistance(ai.x, ai.y, b.x, b.y))[0]
      : null;
    const visibleEnemyIds = new Set(visibleEnemies.map((enemy) => enemy.id));
    const recentMemory = Object.entries(ai.knownEnemies || {})
      .filter(([id, memory]) => !visibleEnemyIds.has(id) && state.turn - memory.turn <= 4)
      .map(([, memory]) => memory)
      .sort((a, b) => gridDistance(ai.x, ai.y, a.x, a.y) - gridDistance(ai.x, ai.y, b.x, b.y))[0];
    let target = { x: state.campfire.x, y: state.campfire.y };
    if (aggressiveTarget) {
      target = { x: aggressiveTarget.x, y: aggressiveTarget.y };
    } else if (recentMemory && state.rng() < profile.aggression) {
      target = { x: recentMemory.x, y: recentMemory.y };
    } else if (visibleLoot.length && ai.loot.length === 0) {
      const nearestLoot = visibleLoot.slice().sort((a, b) =>
        gridDistance(ai.x, ai.y, a.x, a.y) - gridDistance(ai.x, ai.y, b.x, b.y))[0];
      target = { x: nearestLoot.x, y: nearestLoot.y };
    }

    if (ai.x === state.campfire.x && ai.y === state.campfire.y && !aggressiveTarget && !visibleLoot.length) {
      if (ai.hp < ai.maxHp) {
        ai.restTurns = (ai.restTurns || 0) + 1;
        if (ai.restTurns % 2 === 0) {
          ai.hp += 1;
          logWorld(`🔥 ${ai.id} rested at the campfire and recovered +1 HP (${ai.hp}/${ai.maxHp}).`, "effect");
        } else {
          logWorld(`🔥 ${ai.id} is resting at the campfire.`, "effect");
        }
        continue;
      }
      const patrolTiles = getNeighbors(state.campfire.x, state.campfire.y).filter((tile) => {
        const occupant = getAliveAIAt(tile.x, tile.y);
        return (!occupant || occupant.id === ai.id) && !(tile.x === state.player.x && tile.y === state.player.y);
      });
      if (patrolTiles.length) {
        const patrol = patrolTiles[Math.floor(state.rng() * patrolTiles.length)];
        ai.x = patrol.x;
        ai.y = patrol.y;
        ai.restTurns = 0;
        logWorld(`🔥 ${ai.id} patrolled around the campfire to (${ai.x},${ai.y}).`, "effect");
        continue;
      }
    }

    const step = neighbors.sort((a, b) =>
      gridDistance(a.x, a.y, target.x, target.y) - gridDistance(b.x, b.y, target.x, target.y))[0];
    if (step) {
      ai.x = step.x;
      ai.y = step.y;
      ai.restTurns = 0;
      logWorld(`🤖 ${ai.id} moved to (${ai.x},${ai.y}).`);
      const reachedVisibleEnemy = getAIVisibleEnemies(ai).find((enemy) => isAdjacent(ai.x, ai.y, enemy.x, enemy.y));
      if (reachedVisibleEnemy && ai.hp > ai.maxHp * 0.35) {
        renderAll();
        logWorld(`⚔️ ${ai.id} reached ${reachedVisibleEnemy.id} and started a battle!`, "battle");
        if (reachedVisibleEnemy.id === state.player.id) {
          startBattle(ai, "AI_INIT");
          return;
        }
        const battle = startAIBattle(ai, reachedVisibleEnemy);
        if (battle) for (let round = 0; round < 3; round++) resolveAIBattles([battle]);
      }
    } else {
      ai.restTurns = (ai.restTurns || 0) + 1;
      if (ai.restTurns % 2 === 0 && ai.hp < ai.maxHp) {
        ai.hp += 1;
        logWorld(`🩹 ${ai.id} held position and recovered +1 HP (${ai.hp}/${ai.maxHp}).`, "effect");
      }
    }
  }

  renderAll();
  endTurnAndAdvance();
  resumePlayerBattleAfterWorldTurn(pausedBattle);
}

function resumePlayerBattleAfterWorldTurn(battle) {
  if (!battle || state.battle !== battle || state.gameOver || !battle.enemy.alive) return;
  state.inBattle = true;
  battle.clash = 1;
  battle.resolving = false;
  document.getElementById("battleModal").classList.add("open");
  document.getElementById("battleTitle").textContent = `⚔️ CONTINUE BATTLE: Player vs ${battle.enemy.id}`;
  document.getElementById("btnBattleReveal").classList.remove("hidden");
  document.getElementById("btnBattleReveal").disabled = true;
  document.getElementById("btnBattleContinue").classList.add("hidden");
  resetBattleCards();
  updateBattleUI();
  logBattle(`World turn ${state.turn}: next three-round batch begins.`, "turn");
}

function startAIBattle(a, b) {
  if (state.aiBattles.some((battle) => [battle.a, battle.b].includes(a.id) || [battle.a, battle.b].includes(b.id))) return null;
  const battle = { a: a.id, b: b.id, round: 0, maxRounds: 3 };
  state.aiBattles.push(battle);
  logWorld(`⚔️ ${a.id} (${a.faction}) encountered rival ${b.id} (${b.faction}); three-round autonomous battle started.`, "battle");
  return battle;
}

function separateAIBattleUnits(a, b) {
  const isFree = (tile, unit) => {
    if (state.player.alive && tile.x === state.player.x && tile.y === state.player.y) return false;
    return !state.ais.some((other) => other.alive && other.id !== a.id && other.id !== b.id && other.x === tile.x && other.y === tile.y);
  };
  const allTiles = [];
  for (let y = 0; y < GRID_ROWS; y++) for (let x = 0; x < GRID_COLS; x++) allTiles.push({ x, y });
  const bTile = allTiles.filter((tile) => isFree(tile, b) && gridDistance(tile.x, tile.y, a.x, a.y) >= 2)
    .sort((x, y) => gridDistance(x.x, x.y, b.x, b.y) - gridDistance(y.x, y.y, b.x, b.y))[0];
  if (bTile) { b.x = bTile.x; b.y = bTile.y; }
  const aTile = allTiles.filter((tile) => isFree(tile, a) && gridDistance(tile.x, tile.y, b.x, b.y) >= 2)
    .sort((x, y) => gridDistance(x.x, x.y, a.x, a.y) - gridDistance(y.x, y.y, a.x, a.y))[0];
  if (aTile) { a.x = aTile.x; a.y = aTile.y; }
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
      battle.round = 0;
      logWorld(`⚔️ ${a.id} and ${b.id} remain engaged; their next batch continues next world turn.`, "battle");
      return true;
    }
    separateAIBattleUnits(a, b);
    return false;
  });
}
