// Shared point-clock and player movement/action controls.
const MOVE_COST = 256;
const SCOUT_COST = 80;
const SCAVENGE_COST = 180;
const WAIT_COST = 100;
const POINTS_PER_TICK = 1;
const POINT_TICK_MS = 100;

function isActionSlowedByRain(unit, action) {
  return isTileInRain(unit.x, unit.y) ||
    (Number.isFinite(action?.x) && Number.isFinite(action?.y) && isTileInRain(action.x, action.y));
}

function startMovementClock() {
  if (state.movementClock) clearInterval(state.movementClock);
  state.movementClock = setInterval(() => advanceWorldPoints(POINTS_PER_TICK), POINT_TICK_MS);
}

function advanceWorldPoints(points = POINTS_PER_TICK) {
  if (!state || !state.player || state.gameOver || state.paused) return;
  state.elapsedPoints = (state.elapsedPoints || 0) + points;
  const action = state.player.action;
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
    logWorld(`🔭 Scouted (${action.x},${action.y}); tile revealed.`);
  } else if (action.type === "move") {
    if (!state.explored.has(`${action.x},${action.y}`) || !isAdjacent(state.player.x, state.player.y, action.x, action.y)) return;
    state.player.x = action.x;
    state.player.y = action.y;
    state.player.hidden = false;
    state.inspectedTile = null;
    state.selectedTileObject = null;
    state.player.restTurns = 0;
    updateFogOfWar();
    const target = getAliveAIAt(action.x, action.y);
    if (target) createStandoff("P", target.id);
    else logWorld(`Player moved to (${action.x},${action.y}).`);
  } else if (action.type === "scavenge") {
    resolveScavengeAction(state.player, action);
  } else if (action.type === "wait") {
    state.player.restTurns = (state.player.restTurns || 0) + 1;
    if (state.player.restTurns % 2 === 0 && state.player.hp < state.player.maxHp) {
      state.player.hp += 1;
      logWorld("🩹 Player recovered +1 HP while waiting.", "effect");
    }
  }
}

function advanceAIMovement(points) {
  for (const ai of state.ais) {
    if (!ai.alive || hasActiveStandoff(ai.id) || state.aiBattles.some((b) => b.a === ai.id || b.b === ai.id) || (state.battle && state.battle.enemy.id === ai.id)) continue;
    if (!ai.action) {
      ai.action = chooseAIWorldAction(ai);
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
  state.aiBattlePointBank = (state.aiBattlePointBank || 0) + points;
  while (state.aiBattlePointBank >= 10) {
    state.aiBattlePointBank -= 10;
    resolveAIBattles();
  }
}

function toggleWorldPause() {
  if (state.cancelConfirmationOpen || state.tradeSession) return;
  state.paused = !state.paused;
  logWorld(state.paused ? "⏸️ World paused. Point countdowns and world events are stopped." : "▶️ World resumed.", "effect");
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
  logWorld(isPlayerTileVisible(tile.x, tile.y)
    ? `👀 ${first.name || first.id} and ${second.name || second.id} share (${tile.x},${tile.y}). 30-point standoff before deciding.`
    : "👀 A 30-point standoff began beyond your sight.", "battle");
  renderAll();
  return encounter;
}

function advanceStandoffs(points) {
  if (!state.standoffs?.length) return;
  for (const encounter of [...state.standoffs]) {
    if (encounter.resolved) continue;
    if (state.elapsedPoints <= encounter.createdAtPoint) continue;
    encounter.remaining = Math.max(0, encounter.remaining - points);
    if (encounter.remaining > 0) continue;
    encounter.ready = true;
    if (encounter.participants.includes("P")) {
      const enemyId = encounter.participants.find((id) => id !== "P");
      const enemy = state.ais.find((ai) => ai.id === enemyId && ai.alive);
      if (enemy && !encounter.aiDecision) encounter.aiDecision = chooseAIStandoffIntent(enemy);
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

function choosePlayerEncounter(choice) {
  if (state.paused) return;
  const encounter = (state.standoffs || []).find((item) => item.participants.includes("P") && item.ready);
  if (!encounter) return;
  const enemyId = encounter.participants.find((id) => id !== "P");
  const enemy = state.ais.find((ai) => ai.id === enemyId && ai.alive);
  if (!enemy) return finishStandoff(encounter);
  if (choice === "fight") {
    if (encounter.aiDecision?.action !== "fight") {
      finishStandoff(encounter);
      commitAIStandoffIntent(enemy, encounter.aiDecision);
      logWorld(`🤝 ${enemy.id} chose ${encounter.aiDecision?.action || "hide"}; walang battle dahil hindi pareho ang piniling fight.`, "effect");
      renderAll();
      return;
    }
    finishStandoff(encounter);
    startBattle(enemy, "PLAYER_INIT");
    return;
  }
  if (choice === "retreat") {
    const options = getNeighbors(state.player.x, state.player.y).filter((tile) =>
      state.explored.has(`${tile.x},${tile.y}`) && !isTileOccupiedByOther(tile.x, tile.y, "P"));
    const target = options.sort((a, b) => gridDistance(b.x, b.y, enemy.x, enemy.y) - gridDistance(a.x, a.y, enemy.x, enemy.y))[0];
    finishStandoff(encounter);
    if (target) state.player.action = { type: "move", x: target.x, y: target.y, remaining: MOVE_COST };
    else state.player.hidden = true;
    logWorld(target ? `🏃 Player chose retreat; moving to (${target.x},${target.y}) for ${MOVE_COST} points.` : "🏃 No free adjacent tile; player hides in place.", "effect");
    commitAIStandoffIntent(enemy, encounter.aiDecision);
    renderAll();
    return;
  }
  finishStandoff(encounter);
  state.player.hidden = true;
  commitAIStandoffIntent(enemy, encounter.aiDecision);
  logWorld("🫥 Player chose hide and held position. Movement is available again.", "effect");
}

function chooseAIStandoffIntent(ai) {
  const freeTile = getNeighbors(ai.x, ai.y).find((tile) => !isTileOccupiedByOther(tile.x, tile.y, ai.id));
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
    const target = getNeighbors(unit.x, unit.y).find((tile) => !isTileOccupiedByOther(tile.x, tile.y, unit.id));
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
