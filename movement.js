// Shared point-clock and player movement/action controls.
const MOVE_COST = 256;
const SCOUT_COST = 80;
const SCAVENGE_COST = 180;
const WAIT_COST = 100;
const POINTS_PER_TICK = 1;
const POINT_TICK_MS = 100;

function isActionSlowedByRain(unit) {
  return isTileInRain(unit.x, unit.y);
}

function startMovementClock() {
  if (state.movementClock) clearInterval(state.movementClock);
  state.movementClock = setInterval(() => advanceWorldPoints(POINTS_PER_TICK), POINT_TICK_MS);
}

function advanceWorldPoints(points = POINTS_PER_TICK) {
  if (!state || !state.player || state.paused || (state.gameOver && state.player.alive)) return;
  state.elapsedPoints = (state.elapsedPoints || 0) + points;
  advanceCorpseDecay(points);
  const action = state.gameOver ? null : state.player.action;
  if (action) {
    action.remaining = Math.max(0, action.remaining - points * (isActionSlowedByRain(state.player, action) ? 0.5 : 1));
    if (action.remaining === 0) completePlayerAction(action);
  }
  advanceAIMovement(points);
  advanceTraderMovement(points);
  advanceAIBattlesByPoints(points);
  advanceStandoffs(points);
  if (state.elapsedPoints % 100 === 0) {
    driftWeather();
    updateFogOfWar();
  }
  renderAll();
}

function completePlayerAction(action) {
  state.player.action = null;
  if (action.type === "scout") {
    state.explored.add(`${action.x},${action.y}`);
    state.scoutedTiles.add(`${action.x},${action.y}`);
    logPlayer(`🔭 Scouted (${action.x},${action.y}); tile revealed.`);
  } else if (action.type === "move") {
    if (!state.explored.has(`${action.x},${action.y}`) || !isAdjacent(state.player.x, state.player.y, action.x, action.y)) return;
    if (!canUnitEnterTile(state.player, action.x, action.y)) {
      logPlayer("☢ Radiation blocks the way. Equip an anti-radiation mask to enter.", "effect");
      renderAll();
      return;
    }
    state.player.facing = getFacingFromMovement(state.player.x, state.player.y, action.x, action.y);
    state.player.x = action.x;
    state.player.y = action.y;
    state.player.hidden = false;
    state.inspectedTile = null;
    state.selectedTileObject = null;
    state.player.restTurns = 0;
    updateFogOfWar();
    const target = getAliveAIAt(action.x, action.y);
    if (target) createStandoff("P", target.id);
    else {
      logPlayer(`Player moved to (${action.x},${action.y}).`);
      queueNextPlayerEncounter();
    }
  } else if (action.type === "scavenge") {
    resolveScavengeAction(state.player, action);
  } else if (action.type === "wait") {
    state.player.restTurns = (state.player.restTurns || 0) + 1;
    if (state.player.restTurns % 2 === 0 && state.player.hp < state.player.maxHp) {
      state.player.hp += 1;
      logPlayer("🩹 Player recovered +1 HP while waiting.", "effect");
    }
  }
}

function advanceAIMovement(points) {
  if (state.inBattle || hasActiveStandoff("P")) return;
  for (const ai of state.ais) {
    if (!ai.alive || hasActiveStandoff(ai.id) || state.aiBattles.some((b) => b.a === ai.id || b.b === ai.id) || (state.battle && state.battle.enemy.id === ai.id)) continue;
    if (!ai.action) {
      ai.action = chooseAIWorldAction(ai);
      if (ai.action?.type === "scavenge" && !reserveScavengeTarget(ai, ai.action)) ai.action = null;
      if (ai.action?.type === "scout") logWorld(isPlayerTileVisible(ai.action.x, ai.action.y)
        ? `🔭 ${ai.id} started scouting (${ai.action.x},${ai.action.y}) · ${ai.action.remaining} points.`
        : `🔭 ${ai.id} started scouting beyond your sight.`);
      else if (ai.action?.type === "scavenge") {
        const verb = ai.action.targetKind === "container" ? "searching" : ai.action.targetKind === "containerItem" ? "taking" : "scavenging";
        const targetName = isPlayerTileVisible(ai.x, ai.y) ? ai.action.targetName || "a tile item" : "a tile item";
        logWorld(isPlayerTileVisible(ai.x, ai.y)
          ? `🔍 ${ai.id} started ${verb} ${targetName} · ${ai.action.remaining} points.`
          : "🔍 An AI began searching beyond your sight.");
      }
    }
    if (!ai.action) continue;
    ai.action.remaining = Math.max(0, ai.action.remaining - points * (isActionSlowedByRain(ai, ai.action) ? 0.5 : 1));
    if (ai.action.remaining > 0) continue;
    const action = ai.action;
    ai.action = null;
    if (action.type === "scout") {
      ai.exploredTiles = ai.exploredTiles || new Set([`${ai.x},${ai.y}`]);
      ai.exploredTiles.add(`${action.x},${action.y}`);
      ai.scoutedTiles = ai.scoutedTiles || new Set([`${ai.x},${ai.y}`]);
      ai.scoutedTiles.add(`${action.x},${action.y}`);
      logWorld(isPlayerTileVisible(action.x, action.y)
        ? `🔭 ${ai.id} scouted adjacent tile (${action.x},${action.y}).`
        : `🔭 ${ai.id} scouted a tile beyond your sight.`);
      continue;
    }
    if (action.type === "scavenge") {
      resolveScavengeAction(ai, action);
      continue;
    }
    if (action.type === "wait") {
      ai.restTurns = (ai.restTurns || 0) + 1;
      if (ai.restTurns % 2 === 0 && ai.hp < ai.maxHp) {
        ai.hp += 1;
        logWorld(`🩹 ${ai.id} rested and recovered +1 HP (${ai.hp}/${ai.maxHp}).`, "effect");
      }
      continue;
    }
    if (action.type === "trade") {
      resolveAITrade(ai, action);
      continue;
    }
    if (action.type === "move") {
      if (!isAdjacent(ai.x, ai.y, action.x, action.y)) continue;
      if (!canUnitEnterTile(ai, action.x, action.y)) {
        ai.exploredTiles.add(`${action.x},${action.y}`);
        ai.scoutedTiles.add(`${action.x},${action.y}`);
        logWorld(isPlayerTileVisible(action.x, action.y)
          ? `☢ ${ai.id} found a radiation zone and cannot enter without a mask.`
          : "☢ An AI found a radiation zone and stopped beyond your sight.");
        continue;
      }
      ai.facing = getFacingFromMovement(ai.x, ai.y, action.x, action.y);
      ai.x = action.x;
      ai.y = action.y;
      ai.hidden = false;
      ai.exploredTiles = ai.exploredTiles || new Set();
      ai.exploredTiles.add(`${ai.x},${ai.y}`);
      ai.restTurns = 0;
      logWorld(isPlayerTileVisible(ai.x, ai.y)
        ? `🤖 ${ai.id} moved to (${ai.x},${ai.y}).`
        : `🤖 ${ai.id} moved beyond your sight.`);
      const trader = getAliveNPCAt(ai.x, ai.y);
      if (state.player.alive && state.player.x === ai.x && state.player.y === ai.y) {
        createStandoff("P", ai.id);
        continue;
      }
      if (trader) {
        const plan = chooseAITradePlan(ai, trader);
        if (plan) startAITrade(ai, trader, plan);
      }
      const coLocated = state.ais.find((other) => other.alive && other.id !== ai.id && other.x === ai.x && other.y === ai.y);
      if (trader) continue;
      if (coLocated && coLocated.faction !== ai.faction) createStandoff(ai.id, coLocated.id);
      continue;
    }
  }
}

function advanceTraderMovement(points) {
  for (const trader of state.npcs || []) {
    if (!trader.alive) continue;
    if (trader.tradingWith) {
      const tradingAI = state.ais.find((ai) => ai.id === trader.tradingWith);
      if (tradingAI?.action?.type === "trade" && tradingAI.action.npcId === trader.id) continue;
      trader.tradingWith = null;
    }
    if (!trader.action) {
      trader.action = chooseAITraderWorldAction(trader);
      if (trader.action?.type === "scavenge" && !reserveScavengeTarget(trader, trader.action)) trader.action = null;
      if (trader.action?.type === "scout") logWorld(isPlayerTileVisible(trader.action.x, trader.action.y)
        ? `🔭 ${trader.name} scouted (${trader.action.x},${trader.action.y}).`
        : `🔭 ${trader.name} scouted beyond your sight.`, "effect");
      else if (trader.action?.type === "scavenge") logWorld(`🔍 ${trader.name} started ${trader.action.targetKind === "container" ? "searching" : "scavenging"} · ${trader.action.remaining} points.`, "effect");
    }
    if (!trader.action) continue;
    trader.action.remaining = Math.max(0, trader.action.remaining - points * (isActionSlowedByRain(trader, trader.action) ? 0.5 : 1));
    if (trader.action.remaining > 0) continue;
    const action = trader.action;
    trader.action = null;
    if (action.type === "scout") {
      trader.exploredTiles.add(`${action.x},${action.y}`);
      trader.scoutedTiles.add(`${action.x},${action.y}`);
      logWorld(isPlayerTileVisible(action.x, action.y)
        ? `🔭 ${trader.name} finished scouting (${action.x},${action.y}).`
        : `🔭 ${trader.name} finished scouting beyond your sight.`, "effect");
      continue;
    }
    if (action.type === "scavenge") {
      resolveScavengeAction(trader, action);
      continue;
    }
    if (action.type === "move" && isAdjacent(trader.x, trader.y, action.x, action.y)) {
      if (!canUnitEnterTile(trader, action.x, action.y)) continue;
      trader.facing = getFacingFromMovement(trader.x, trader.y, action.x, action.y);
      trader.x = action.x;
      trader.y = action.y;
      trader.exploredTiles.add(`${trader.x},${trader.y}`);
      trader.scoutedTiles.add(`${trader.x},${trader.y}`);
      logWorld(isPlayerTileVisible(trader.x, trader.y)
        ? `🧑‍💼 ${trader.name} wandered to (${trader.x},${trader.y}).`
        : `🧑‍💼 ${trader.name} wandered beyond your sight.`, "effect");
      const ai = getAliveAIAt(trader.x, trader.y);
      if (ai) {
        const plan = chooseAITradePlan(ai, trader);
        if (plan) startAITrade(ai, trader, plan);
      }
    }
  }
}

function advanceAIBattlesByPoints(points) {
  if (state.inBattle) return;
  state.aiBattlePointBank = (state.aiBattlePointBank || 0) + points;
  while (state.aiBattlePointBank >= 10) {
    state.aiBattlePointBank -= 10;
    resolveAIBattles();
  }
}

function toggleWorldPause() {
  if (state.cancelConfirmationOpen || state.tradeSession) return;
  if (state.standoffs?.some((encounter) => encounter.awaitingPlayerDecision && encounter.participants.includes("P"))) return;
  state.paused = !state.paused;
  logPlayer(state.paused ? "⏸️ World paused. Point countdowns and world events are stopped." : "▶️ World resumed.", "effect");
  renderAll();
}

function pauseAwareDelay(duration) {
  return new Promise((resolve) => {
    let remaining = duration;
    let last = Date.now();
    const step = () => {
      const now = Date.now();
      const elapsed = now - last;
      last = now;
      if (!state.paused) remaining -= elapsed;
      if (remaining <= 0) resolve();
      else setTimeout(step, Math.min(50, Math.max(10, remaining)));
    };
    setTimeout(step, 10);
  });
}

function hasActiveStandoff(unitId) {
  return (state.standoffs || []).some((encounter) => !encounter.resolved && encounter.participants.includes(unitId));
}

function createCorpseContainer(unit) {
  if (!unit) return null;
  const existing = (state.containers || []).find((container) => container.corpse && container.unitId === unit.id);
  if (existing) return existing;

  const corpse = {
    id: `CORPSE-${unit.id}-${state.elapsedPoints || 0}`,
    name: `Body of ${unit.name || unit.id}`,
    x: unit.x,
    y: unit.y,
    opened: false,
    revealedTo: [],
    itemSerials: [],
    corpse: true,
    unitId: unit.id,
    decayRemaining: 5000,
    createdAtPoint: state.elapsedPoints || 0
  };
  for (const item of [...(unit.loot || [])]) {
    removeInventoryItemFromUnit(unit, item.serial);
    item.holder = "GROUND";
    item.locationType = "CONTAINER";
    item.containerId = corpse.id;
    item.x = corpse.x;
    item.y = corpse.y;
    corpse.itemSerials.push(item.serial);
  }
  state.containers.push(corpse);
  const corpseMessage = isPlayerTileVisible(corpse.x, corpse.y)
    ? `☠️ ${corpse.name} was left on (${corpse.x},${corpse.y}) as a searchable body.`
    : "☠️ A body was left behind beyond your sight.";
  if (unit.id === "P") logPlayer(corpseMessage, "effect");
  else logWorld(corpseMessage, "effect");
  return corpse;
}

function advanceCorpseDecay(points) {
  const expired = [];
  for (const corpse of state.containers || []) {
    if (!corpse.corpse) continue;
    corpse.decayRemaining = Math.max(0, (corpse.decayRemaining ?? 5000) - points);
    if (corpse.decayRemaining === 0) expired.push(corpse);
  }
  for (const corpse of expired) {
    let droppedItems = 0;
    for (const serial of corpse.itemSerials || []) {
      const item = state.lootRegistry.find((candidate) => candidate.serial === serial && candidate.holder === "GROUND" && candidate.containerId === corpse.id);
      if (!item) continue;
      item.locationType = "FLOOR";
      item.containerId = null;
      item.x = corpse.x;
      item.y = corpse.y;
      droppedItems += 1;
    }
    state.containers = state.containers.filter((container) => container !== corpse);
    if (corpse.unitId === "P") {
      logPlayer(`🦴 Your body decayed after 5,000 points${droppedItems ? `; ${droppedItems} remaining item(s) fell to the floor` : ""}.`, "effect");
    }
  }
}

function createStandoff(firstId, secondId) {
  if (!firstId || !secondId || firstId === secondId) return null;
  const existing = (state.standoffs || []).find((encounter) =>
    !encounter.resolved && encounter.participants.includes(firstId) && encounter.participants.includes(secondId));
  if (existing) return existing;
  const first = firstId === "P" ? state.player : state.ais.find((ai) => ai.id === firstId);
  const second = secondId === "P" ? state.player : state.ais.find((ai) => ai.id === secondId);
  if (!first || !second || !first.alive || !second.alive) return null;
  const tile = { x: first.x, y: first.y };
  second.x = tile.x;
  second.y = tile.y;
  for (const unit of [first, second]) {
    releaseScavengeTarget(unit, unit.action);
    if (unit.action?.type === "trade") {
      const trader = state.npcs.find((npc) => npc.id === unit.action.npcId);
      if (trader?.tradingWith === unit.id) trader.tradingWith = null;
    }
  }
  first.action = null;
  second.action = null;
  const encounter = { participants: [firstId, secondId], x: tile.x, y: tile.y, remaining: 30, createdAtPoint: state.elapsedPoints || 0, ready: false, resolved: false };
  state.standoffs = state.standoffs || [];
  state.standoffs.push(encounter);
  const standoffMessage = isPlayerTileVisible(tile.x, tile.y)
    ? `👀 ${first.name || first.id} and ${second.name || second.id} share (${tile.x},${tile.y}). 30-point standoff before deciding.`
    : "👀 A 30-point standoff began beyond your sight.";
  if (firstId === "P" || secondId === "P") logPlayer(standoffMessage, "battle");
  else logWorld(standoffMessage, "battle");
  renderAll();
  return encounter;
}

function advanceStandoffs(points) {
  if (state.inBattle || !state.standoffs?.length) return;
  for (const encounter of [...state.standoffs]) {
    if (encounter.resolved) continue;
    if (state.elapsedPoints <= encounter.createdAtPoint) continue;
    encounter.remaining = Math.max(0, encounter.remaining - points);
    if (encounter.remaining > 0) continue;
    encounter.ready = true;
    if (encounter.participants.includes("P")) {
      const enemyId = encounter.participants.find((id) => id !== "P");
      const enemy = state.ais.find((ai) => ai.id === enemyId && ai.alive);
      if (enemy && !encounter.aiDecision) {
        encounter.aiDecision = chooseAIStandoffIntent(enemy);
        if (encounter.aiDecision.action === "fight") {
          encounter.awaitingPlayerDecision = true;
          encounter.pausedByEncounter = true;
          state.paused = true;
          logPlayer(`⚔️ ${enemy.id} offered a fight. World paused until you choose Fight or Retreat.`, "battle");
        }
      }
      continue;
    }
    resolveAIStandoff(encounter);
  }
  state.standoffs = state.standoffs.filter((encounter) => !encounter.resolved);
}

function finishStandoff(encounter) {
  if (!encounter) return;
  encounter.resolved = true;
  state.standoffs = (state.standoffs || []).filter((item) => item !== encounter);
  renderAll();
}

function queueNextPlayerEncounter(excludeId = null) {
  if (state.inBattle || state.gameOver || !state.player.alive || hasActiveStandoff("P")) return null;
  const waitingAI = state.ais.find((ai) => ai.alive && ai.id !== excludeId &&
    ai.x === state.player.x && ai.y === state.player.y && !ai.hidden &&
    ai.action?.type !== "move" && !hasActiveStandoff(ai.id) &&
    !state.aiBattles.some((battle) => battle.a === ai.id || battle.b === ai.id));
  return waitingAI ? createStandoff("P", waitingAI.id) : null;
}

function choosePlayerEncounter(choice) {
  const encounter = (state.standoffs || []).find((item) => item.participants.includes("P") && item.ready);
  if (!encounter || (state.paused && !encounter.awaitingPlayerDecision)) return;
  if (encounter.pausedByEncounter) state.paused = false;
  encounter.awaitingPlayerDecision = false;
  encounter.pausedByEncounter = false;
  const enemyId = encounter.participants.find((id) => id !== "P");
  const enemy = state.ais.find((ai) => ai.id === enemyId && ai.alive);
  if (!enemy) {
    finishStandoff(encounter);
    queueNextPlayerEncounter();
    return;
  }
  if (choice === "fight") {
    if (encounter.aiDecision?.action !== "fight") {
      finishStandoff(encounter);
      commitAIStandoffIntent(enemy, encounter.aiDecision);
      logPlayer(`🤝 ${enemy.id} chose ${encounter.aiDecision?.action || "hide"}; walang battle dahil hindi pareho ang piniling fight.`, "effect");
      queueNextPlayerEncounter(enemy.id);
      renderAll();
      return;
    }
    finishStandoff(encounter);
    startBattle(enemy, "PLAYER_INIT");
    return;
  }
  if (choice === "retreat") {
    const options = getNeighbors(state.player.x, state.player.y).filter((tile) =>
      state.explored.has(`${tile.x},${tile.y}`) && !isTileOccupiedByOther(tile.x, tile.y, "P") &&
      canUnitEnterTile(state.player, tile.x, tile.y));
    const target = options.sort((a, b) => gridDistance(b.x, b.y, enemy.x, enemy.y) - gridDistance(a.x, a.y, enemy.x, enemy.y))[0];
    finishStandoff(encounter);
    if (target) state.player.action = { type: "move", x: target.x, y: target.y, remaining: MOVE_COST };
    else state.player.hidden = true;
    logPlayer(target ? `🏃 Player chose retreat; moving to (${target.x},${target.y}) for ${MOVE_COST} points.` : "🏃 No free adjacent tile; player hides in place.", "effect");
    commitAIStandoffIntent(enemy, encounter.aiDecision);
    if (!target) queueNextPlayerEncounter(enemy.id);
    renderAll();
    return;
  }
  finishStandoff(encounter);
  state.player.hidden = true;
  commitAIStandoffIntent(enemy, encounter.aiDecision);
  logPlayer("🫥 Player chose hide and held position. Movement is available again.", "effect");
  queueNextPlayerEncounter(enemy.id);
  renderAll();
}

function chooseAIStandoffIntent(ai) {
  const freeTile = getNeighbors(ai.x, ai.y).find((tile) => !isTileOccupiedByOther(tile.x, tile.y, ai.id) &&
    (hasRadiationMask(ai) || !isAITileVisible(ai, tile.x, tile.y) || !isRadiationTile(tile.x, tile.y)));
  if (ai.hp <= ai.maxHp * 0.35) return freeTile ? { action: "retreat", target: freeTile } : { action: "hide" };
  const profile = getAIProfile(ai);
  if (state.rng() < profile.aggression) return { action: "fight" };
  return freeTile && state.rng() < 0.5 ? { action: "retreat", target: freeTile } : { action: "hide" };
}

function commitAIStandoffIntent(ai, decision) {
  if (!ai || !decision || decision.action === "fight") return;
  if (decision.action === "retreat" && decision.target) {
    ai.action = { type: "move", x: decision.target.x, y: decision.target.y, remaining: ai.moveCost || MOVE_COST };
    ai.hidden = false;
    logWorld(isPlayerTileVisible(ai.x, ai.y)
      ? `🏃 ${ai.id} chose retreat and will move for ${ai.action.remaining} points.`
      : "🏃 A unit retreated after a standoff beyond your sight.", "effect");
  } else {
    ai.hidden = true;
    logWorld(isPlayerTileVisible(ai.x, ai.y) ? `🫥 ${ai.id} chose to hide.` : "🫥 A unit hid after a standoff beyond your sight.", "effect");
  }
}

function isTileOccupiedByOther(x, y, unitId) {
  if (unitId !== "P" && state.player.alive && state.player.x === x && state.player.y === y) return true;
  if ((state.npcs || []).some((npc) => npc.alive && npc.x === x && npc.y === y)) return true;
  return state.ais.some((ai) => ai.alive && ai.id !== unitId && ai.x === x && ai.y === y);
}

function resolveAIStandoff(encounter) {
  const units = encounter.participants.map((id) => id === "P" ? state.player : state.ais.find((ai) => ai.id === id)).filter(Boolean);
  if (units.length !== 2 || units.some((unit) => !unit.alive)) return finishStandoff(encounter);
  const fight = units.map((unit) => {
    const profile = unit.id === "P" ? null : getAIProfile(unit);
    return profile && unit.hp > unit.maxHp * 0.35 && state.rng() < profile.aggression;
  });
  if (fight.every(Boolean)) {
    const [a, b] = units;
    finishStandoff(encounter);
    startAIBattle(a, b);
    return;
  }
  const retreating = units.filter((unit, index) => !fight[index] && unit.id !== "P");
  if (retreating.length) {
    const unit = retreating[0];
    const target = getNeighbors(unit.x, unit.y).find((tile) => !isTileOccupiedByOther(tile.x, tile.y, unit.id) &&
      (hasRadiationMask(unit) || !isAITileVisible(unit, tile.x, tile.y) || !isRadiationTile(tile.x, tile.y)));
    if (target) {
      unit.action = { type: "move", x: target.x, y: target.y, remaining: unit.moveCost || MOVE_COST };
      logWorld(isPlayerTileVisible(unit.x, unit.y)
        ? `🏃 ${unit.id} chose retreat after the standoff; moving to (${target.x},${target.y}) for ${unit.action.remaining} points.`
        : "🏃 A unit retreated after a standoff beyond your sight.", "effect");
    } else {
      unit.hidden = true;
      logWorld(isPlayerTileVisible(unit.x, unit.y) ? `🫥 ${unit.id} chose to hide in place after the standoff.` : "🫥 A unit hid after a standoff beyond your sight.", "effect");
    }
  } else if (units.some((unit) => unit.id !== "P")) {
    const unit = units.find((candidate) => candidate.id !== "P");
    unit.hidden = true;
    logWorld(isPlayerTileVisible(unit.x, unit.y) ? `🫥 ${unit.id} chose to hide after the standoff.` : "🫥 A unit hid after a standoff beyond your sight.", "effect");
  }
  finishStandoff(encounter);
}

function endTurnAndAdvance() {
  advanceWorldPoints(30);
}
