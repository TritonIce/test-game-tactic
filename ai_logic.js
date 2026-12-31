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
  return ai.profile || { aggression: 0.65, weaponConfidence: 0.6, visionRadius: 1 };
}

function getAIVisionRadius(ai) {
  const baseRadius = getAIProfile(ai).visionRadius || 1;
  return Math.max(1, baseRadius);
}

function isAITileVisible(ai, x, y) {
  if (!state.fogEnabled) return true;
  if (x === ai.x && y === ai.y) return true;
  return gridDistance(ai.x, ai.y, x, y) <= getAIVisionRadius(ai) && !!ai.scoutedTiles?.has(`${x},${y}`);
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
    return isAITileVisible(ai, target.x, target.y) && gridDistance(ai.x, ai.y, target.x, target.y) <= radius;
  });
}

function getAITradeItemRank(ai, item) {
  const category = getInventoryCategory(item);
  if (!["weapon", "shield"].includes(category)) return Number.NEGATIVE_INFINITY;
  const cards = item.cards || [];
  const tags = new Set([...(item.tags || []), ...cards.flatMap((card) => card.tags || [])]);
  const maxDamage = Math.max(ai.baseAtk + (item.atkBonus || 0), ...cards.map((card) => ai.baseAtk + (item.atkBonus || 0) + (card.damageBonus || 0)));
  const preferredTags = getAIProfile(ai).tradeTraits || ["highDmg"];
  const preferenceScore = preferredTags.reduce((score, tag, index) => score + (tags.has(tag) ? Math.max(4, 18 - index * 4) : 0), 0);
  return (category === "weapon" ? 100 : 35) + maxDamage + (tags.has("highDmg") ? 30 : 0) + preferenceScore + (tags.has("firstStrike") ? 8 : 0);
}

function findAITradeOffer(ai, requestedItem) {
  const candidates = ai.loot.slice().sort((a, b) => {
    const effectiveA = (a.value || 0) + getTradeConditionAdjustment(a);
    const effectiveB = (b.value || 0) + getTradeConditionAdjustment(b);
    return effectiveA - effectiveB || getAITradeItemRank(ai, a) - getAITradeItemRank(ai, b);
  });
  const targetValue = requestedItem.value || 0;
  let best = null;
  const maxOfferCount = Math.min(4, candidates.length);
  const visit = (index, chosen, effectiveValue, sacrificeScore) => {
    if (chosen.length && effectiveValue >= targetValue) {
      const candidate = { items: [...chosen], overpay: effectiveValue - targetValue, sacrificeScore };
      if (!best || candidate.overpay < best.overpay ||
          (candidate.overpay === best.overpay && candidate.sacrificeScore < best.sacrificeScore) ||
          (candidate.overpay === best.overpay && candidate.sacrificeScore === best.sacrificeScore && candidate.items.length < best.items.length)) best = candidate;
      return;
    }
    if (index >= candidates.length || chosen.length >= maxOfferCount) return;
    for (let i = index; i < candidates.length; i++) {
      const item = candidates[i];
      chosen.push(item);
      visit(i + 1, chosen, effectiveValue + (item.value || 0) + getTradeConditionAdjustment(item), sacrificeScore + Math.max(0, getAITradeItemRank(ai, item)));
      chosen.pop();
    }
  };
  visit(0, [], 0, 0);
  return best?.items || null;
}

function chooseAITradePlan(ai, trader) {
  if (!ai?.loot || !trader?.tradeInventory?.length) return null;
  const bestEquipped = Math.max(0, ...getEquippedCombatItems(ai).map((item) => getAITradeItemRank(ai, item)));
  const options = trader.tradeInventory
    .filter((item) => getAITradeItemRank(ai, item) > bestEquipped)
    .sort((a, b) => getAITradeItemRank(ai, b) - getAITradeItemRank(ai, a));
  for (const requestedItem of options) {
    const offeredItems = findAITradeOffer(ai, requestedItem);
    if (offeredItems?.length) return { requestedSerial: requestedItem.serial, offeredSerials: offeredItems.map((item) => item.serial) };
  }
  return null;
}

function chooseAITraderWorldAction(trader) {
  const currentTargets = getScavengeTargetsAt(trader.x, trader.y, trader.id);
  if (trader.loot.length < 12) {
    const unopened = currentTargets.find((target) => target.kind === "container" && !target.searched);
    if (unopened) return { type: "scavenge", targetKind: "container", targetId: unopened.id, targetName: unopened.name, remaining: SCAVENGE_COST };
    const available = [
      ...currentTargets.filter((target) => target.kind === "floor"),
      ...currentTargets.filter((target) => target.kind === "container").flatMap((target) => target.contents.map((item) => ({ kind: "containerItem", ...item })))
    ].sort((a, b) => (b.item?.value || 0) - (a.item?.value || 0));
    if (available[0]) {
      const target = available[0];
      return { type: "scavenge", targetKind: target.kind, targetId: target.id, targetName: target.name, containerId: target.containerId || null, remaining: SCAVENGE_COST };
    }
  }

  const neighbors = getNeighbors(trader.x, trader.y).filter((tile) => {
    if (isAITileVisible(trader, tile.x, tile.y) && state.player.alive && state.player.x === tile.x && state.player.y === tile.y) return false;
    if (isAITileVisible(trader, tile.x, tile.y) && isNearLockedAIBattle(tile.x, tile.y)) return false;
    const ai = isAITileVisible(trader, tile.x, tile.y) ? getAliveAIAt(tile.x, tile.y) : null;
    return !ai || !!chooseAITradePlan(ai, trader);
  });
  if (!neighbors.length) return { type: "wait", remaining: WAIT_COST };
  const known = trader.exploredTiles || new Set([`${trader.x},${trader.y}`]);
  const unexplored = neighbors.filter((tile) => !known.has(`${tile.x},${tile.y}`));
  const target = unexplored.length ? unexplored[Math.floor(state.rng() * unexplored.length)] : neighbors[Math.floor(state.rng() * neighbors.length)];
  return { type: known.has(`${target.x},${target.y}`) ? "move" : "scout", x: target.x, y: target.y, remaining: known.has(`${target.x},${target.y}`) ? MOVE_COST : SCOUT_COST };
}

function startAITrade(ai, trader, plan) {
  if (!ai || !trader || !plan || ai.action || trader.tradingWith) return false;
  if (ai.x !== trader.x || ai.y !== trader.y) return false;
  ai.action = { type: "trade", npcId: trader.id, targetSerial: plan.requestedSerial, offeredSerials: plan.offeredSerials, remaining: 15 };
  trader.tradingWith = ai.id;
  trader.action = null;
  logWorld(isPlayerTileVisible(ai.x, ai.y)
    ? `🤝 ${ai.id} began trading with ${trader.name}; seeking its best affordable weapon.`
    : "🤝 An AI began trading with a trader beyond your sight.", "effect");
  return true;
}

function resolveAITrade(ai, action) {
  const trader = state.npcs.find((npc) => npc.id === action.npcId && npc.alive);
  const requested = trader?.tradeInventory.find((item) => item.serial === action.targetSerial);
  const offered = (action.offeredSerials || []).map((serial) => ai.loot.find((item) => item.serial === serial)).filter(Boolean);
  if (!trader || !requested || !offered.length || ai.x !== trader.x || ai.y !== trader.y) {
    if (trader) trader.tradingWith = null;
    logWorld(isPlayerTileVisible(ai.x, ai.y)
      ? `🤝 ${ai.id} exited the trade; the selected item or offer was no longer available.`
      : "🤝 An AI exited a trade beyond your sight.", "effect");
    return false;
  }
  const offerScore = offered.reduce((sum, item) => sum + (item.value || 0) + getTradeConditionAdjustment(item), 0) - (requested.value || 0);
  if (offerScore < 0) {
    trader.tradingWith = null;
    logWorld(isPlayerTileVisible(ai.x, ai.y)
      ? `🤝 ${ai.id} exited the trade with ${trader.name}; it could not match the value.`
      : "🤝 An AI left a trade without a deal beyond your sight.", "effect");
    return false;
  }
  for (const item of offered) {
    removeInventoryItemFromUnit(ai, item.serial);
    item.locationType = "TRADE";
    item.containerId = null;
    item.x = trader.x;
    item.y = trader.y;
    addInventoryItemToUnit(trader, item, { autoEquip: false });
  }
  removeInventoryItemFromUnit(trader, requested.serial);
  requested.locationType = "INVENTORY";
  requested.x = ai.x;
  requested.y = ai.y;
  addInventoryItemToUnit(ai, requested);
  if (["weapon", "shield"].includes(getInventoryCategory(requested))) {
    equipInventoryItem(ai, requested, { replace: true });
  }
  trader.tradingWith = null;
  logWorld(isPlayerTileVisible(ai.x, ai.y)
    ? `🤝 ${ai.id} traded ${offered.map((item) => item.name).join(", ")} for ${requested.name} from ${trader.name}.`
    : "🤝 An AI completed a trade beyond your sight.", "loot");
  return true;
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
  const knownTiles = ai.exploredTiles || new Set([`${ai.x},${ai.y}`]);
  const neighbors = getNeighbors(ai.x, ai.y).filter((tile) => {
    if (isAITileVisible(ai, tile.x, tile.y) && isNearLockedAIBattle(tile.x, tile.y)) return false;
    if (!isAITileVisible(ai, tile.x, tile.y)) return true;
    const occupant = getAliveAIAt(tile.x, tile.y);
    const rivalAtTile = occupant && occupant.id !== ai.id && occupant.faction !== ai.faction && visibleEnemyIds.has(occupant.id);
    const playerAtTile = state.player.alive && tile.x === state.player.x && tile.y === state.player.y && visibleEnemyIds.has("P");
    return (!occupant || occupant.id === ai.id || rivalAtTile) &&
      (!(tile.x === state.player.x && tile.y === state.player.y) || playerAtTile) &&
      true;
  });
  if (!neighbors.length) return null;
  let target = { x: state.campfire.x, y: state.campfire.y };
  let retreating = ai.hp <= ai.maxHp * 0.35 && visibleEnemies.length > 0;
  if (!retreating && visibleEnemies.length && state.rng() < getAIProfile(ai).aggression) {
    const enemy = visibleEnemies.slice().sort((a, b) => gridDistance(ai.x, ai.y, a.x, a.y) - gridDistance(ai.x, ai.y, b.x, b.y))[0];
    target = { x: enemy.x, y: enemy.y };
  } else if (!retreating) {
    const trader = state.npcs.find((npc) => npc.alive && !npc.tradingWith && isAITileVisible(ai, npc.x, npc.y) && chooseAITradePlan(ai, npc));
    if (trader) target = { x: trader.x, y: trader.y };
    else if (ai.loot.length < 8) {
    const sources = [
      ...state.lootRegistry.filter((item) => item.holder === "GROUND" && item.locationType === "FLOOR").map((item) => ({ x: item.x, y: item.y })),
      ...state.containers
        .filter((container) => !container.opened || (container.itemSerials || []).some((serial) => state.lootRegistry.some((item) => item.serial === serial && item.holder === "GROUND")))
        .map((container) => ({ x: container.x, y: container.y }))
    ].filter((source) => isAITileVisible(ai, source.x, source.y))
      .sort((a, b) => gridDistance(ai.x, ai.y, a.x, a.y) - gridDistance(ai.x, ai.y, b.x, b.y));
    if (sources[0]) target = { x: sources[0].x, y: sources[0].y };
    }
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
  const trader = getAliveNPCAt(ai.x, ai.y);
  if (trader) {
    const tradePlan = chooseAITradePlan(ai, trader);
    if (tradePlan && startAITrade(ai, trader, tradePlan)) return ai.action;
    if (ai.lastTraderExitId !== trader.id) {
      logWorld(isPlayerTileVisible(ai.x, ai.y)
        ? `🤝 ${ai.id} checked ${trader.name}'s stock and left; no affordable weapon upgrade was available.`
        : "🤝 An AI left a trader without making a deal beyond your sight.", "effect");
      ai.lastTraderExitId = trader.id;
    }
  }
  const currentTargets = getScavengeTargetsAt(ai.x, ai.y, ai.id);
  if (ai.loot.length < 8) {
    const unopened = currentTargets.find((target) => target.kind === "container" && !target.searched);
    if (unopened) return { type: "scavenge", targetKind: "container", targetId: unopened.id, targetName: unopened.name, remaining: SCAVENGE_COST };
    const available = [
      ...currentTargets.filter((target) => target.kind === "floor").map((target) => ({ ...target, containerId: null })),
      ...currentTargets.filter((target) => target.kind === "container").flatMap((target) =>
        target.contents.map((item) => ({ kind: "containerItem", id: item.id, name: item.name, containerId: target.id })))
    ].sort((a, b) => {
      const itemA = state.lootRegistry.find((item) => item.serial === a.id);
      const itemB = state.lootRegistry.find((item) => item.serial === b.id);
      const order = (item) => ({ weapon: 0, shield: 1, material: 2, equipment: 3 })[getInventoryCategory(item)] ?? 4;
      return order(itemA) - order(itemB) || getAITradeItemRank(ai, itemB) - getAITradeItemRank(ai, itemA) || (itemB?.value || 0) - (itemA?.value || 0);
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
      if (loser.loot.length) {
        for (const item of [...loser.loot]) {
          removeInventoryItemFromUnit(loser, item.serial);
          addInventoryItemToUnit(winner, item);
        }
        logWorld(observed ? `🏆 ${winner.id} defeated ${loser.id} and claimed their loot.` : "🏆 A faction battle ended beyond your sight; the winner claimed the loot.", "win");
      } else {
        logWorld(observed ? `🏆 ${winner.id} defeated ${loser.id}.` : "🏆 A faction battle ended beyond your sight.", "win");
      }
    } else if (knockedOut) {
      a.alive = false;
      b.alive = false;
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
