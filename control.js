// Player-facing controls: directional movement, scouting, scavenging, and wait.
function getDirectionTargets() {
  const odd = state.player.y % 2 === 1;
  const offsets = odd
    ? { NW: [0, -1], NE: [1, -1], E: [1, 0], W: [-1, 0], SW: [0, 1], SE: [1, 1] }
    : { NW: [-1, -1], NE: [0, -1], E: [1, 0], W: [-1, 0], SW: [-1, 1], SE: [0, 1] };
  const targets = {};
  for (const [direction, [dx, dy]] of Object.entries(offsets)) {
    const x = state.player.x + dx;
    const y = state.player.y + dy;
    targets[direction] = x >= 0 && x < GRID_COLS && y >= 0 && y < GRID_ROWS ? { x, y } : null;
  }
  return targets;
}

function renderMovementControls() {
  const panel = document.getElementById("movementDirections");
  if (!panel || !state.player) return;
  if (panel.dataset.ready !== "true") {
    panel.innerHTML = `
      <div class="movement-row offset"><button class="control-dir" data-direction="NW"></button><button class="control-dir" data-direction="NE"></button></div>
      <div class="movement-row"><button class="control-dir" data-direction="W"></button><div class="movement-center" aria-label="Player position">P</div><button class="control-dir" data-direction="E"></button></div>
      <div class="movement-row offset"><button class="control-dir" data-direction="SW"></button><button class="control-dir" data-direction="SE"></button></div>
    `;
    panel.querySelectorAll(".control-dir").forEach((button) => {
      button.addEventListener("click", (event) => performDirection(button.dataset.direction, button, event));
    });
    panel.dataset.ready = "true";
  }
  const targets = getDirectionTargets();
  panel.querySelectorAll(".control-dir").forEach((button) => {
    const direction = button.dataset.direction;
    const target = targets[direction];
    if (!target) {
      button.disabled = true;
      button.className = "control-dir";
      button.textContent = "·";
      button.setAttribute("aria-label", `${direction}: map edge`);
      button.title = `${direction}: map edge`;
      return;
    }
    const known = state.explored.has(`${target.x},${target.y}`);
    const action = known ? "MOVE" : "SCOUT";
    const radiationBlocked = (known || !state.fogEnabled) && !canUnitEnterTile(state.player, target.x, target.y);
    button.disabled = radiationBlocked || isNearLockedAIBattle(target.x, target.y) || state.inBattle || state.gameOver || state.paused || hasActiveStandoff("P") || !!state.player.action;
    button.className = `control-dir ${radiationBlocked ? "dir-blocked" : known ? "dir-move" : "dir-scout"}`;
    button.textContent = radiationBlocked ? "☢" : known ? "•" : "🔍";
    button.setAttribute("aria-label", `${radiationBlocked ? "BLOCKED BY RADIATION" : action} ${direction} at ${target.x},${target.y}`);
    button.title = radiationBlocked ? "Radiation zone: equip an anti-radiation mask to enter" : `${action} ${direction} (${target.x},${target.y})`;
  });
}

function performDirection(direction, button, event) {
  const target = getDirectionTargets()[direction];
  const rect = button?.getBoundingClientRect();
  const x = event?.clientX;
  const y = event?.clientY;
  const inside = !!(rect && Number.isFinite(x) && Number.isFinite(y) && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom);
  console.info("[movement-hitbox]", { direction, target, pointer: { x, y }, rect, inside });
  if (state.inBattle || state.gameOver || state.paused || hasActiveStandoff("P") || state.player.action || !target || isNearLockedAIBattle(target.x, target.y)) return;
  if ((!state.fogEnabled || state.explored.has(`${target.x},${target.y}`)) && !canUnitEnterTile(state.player, target.x, target.y)) {
    logPlayer("☢ Radiation blocks the way. Equip an anti-radiation mask to enter.", "effect");
    renderAll();
    return;
  }
  const known = state.explored.has(`${target.x},${target.y}`);
  state.player.action = { type: known ? "move" : "scout", x: target.x, y: target.y, remaining: known ? MOVE_COST : SCOUT_COST };
  logPlayer(`${known ? "🚶 Moving" : "🔭 Scouting"} ${direction} (${target.x},${target.y}) — ${state.player.action.remaining} points required.`);
  renderAll();
}

function startPlayerSearch(kind, targetId) {
  if (state.inBattle || state.gameOver || state.paused || hasActiveStandoff("P") || state.player.action) return;
  const hasTarget = kind === "floor"
    ? state.lootRegistry.some((item) => item.serial === targetId && item.locationType === "FLOOR" && item.holder === "GROUND" && item.x === state.player.x && item.y === state.player.y)
    : kind === "container"
      ? state.containers.some((container) => container.id === targetId && !container.opened && container.x === state.player.x && container.y === state.player.y)
      : kind === "containerItem" && state.lootRegistry.some((item) => {
          const container = state.containers.find((candidate) => candidate.id === item.containerId);
          return item.serial === targetId && item.holder === "GROUND" && container?.opened && container.x === state.player.x && container.y === state.player.y &&
            ((container.revealedTo || []).includes("P") || isPlayerTileVisible(state.player.x, state.player.y));
        });
  if (!hasTarget) return;
  const targetName = kind === "floor"
    ? state.lootRegistry.find((item) => item.serial === targetId)?.name
    : kind === "container"
      ? state.containers.find((container) => container.id === targetId)?.name
      : state.lootRegistry.find((item) => item.serial === targetId)?.name;
  const containerId = kind === "containerItem" ? state.lootRegistry.find((item) => item.serial === targetId)?.containerId : null;
  const action = { type: "scavenge", targetKind: kind, targetId, targetName, containerId, remaining: SCAVENGE_COST };
  if (!reserveScavengeTarget(state.player, action, { priority: true })) {
    logPlayer("That item is no longer available to take.", "effect");
    renderAll();
    return;
  }
  state.player.action = action;
  const actionLabel = kind === "container" ? "Searching" : kind === "containerItem" ? "Taking" : "Scavenging";
  logPlayer(`${actionLabel} ${targetName || "tile item"} — ${SCAVENGE_COST} points required.`);
  renderAll();
}

function getTradeCalculation(session = state.tradeSession) {
  const npc = state.npcs.find((candidate) => candidate.id === session?.npcId);
  const offered = state.player.loot.filter((item) => session?.offeredSerials.includes(item.serial));
  const requested = npc?.tradeInventory.find((item) => item.serial === session?.requestedSerial) || null;
  const offeredValue = offered.reduce((sum, item) => sum + (item.value || 0), 0);
  const conditionBonus = offered.reduce((sum, item) => sum + getTradeConditionAdjustment(item), 0);
  const happiness = requested ? offeredValue - (requested.value || 0) + conditionBonus : 0;
  return { npc, offered, requested, offeredValue, conditionBonus, happiness };
}

function renderTradeModal() {
  const session = state.tradeSession;
  if (!session) return;
  const { npc, offered, requested, offeredValue, conditionBonus, happiness } = getTradeCalculation(session);
  if (!npc) return closeTradeUI();
  const playerItems = state.player.loot.length
    ? state.player.loot.map((item) => {
        const selected = session.offeredSerials.includes(item.serial);
        const conditionBonusItem = getTradeConditionAdjustment(item);
        const conditionLabel = item.cards?.length
          ? ` · ${item.condition}% condition ${conditionBonusItem >= 0 ? `(+${conditionBonusItem})` : `(${conditionBonusItem})`}`
          : "";
        return `<button class="trade-item ${selected ? "selected" : ""}" onclick="toggleTradeOffer('${item.serial}')" aria-pressed="${selected}"><span>${selected ? "☑" : "☐"} ${item.name}</span><small>Value ${item.value || 0}${conditionLabel}</small></button>`;
      }).join("")
    : `<div class="trade-empty">Wala kang item na maiaalok pa. Mag-scavenge muna sa world.</div>`;
  const npcItems = npc.tradeInventory.length
    ? npc.tradeInventory.map((item) => {
        const selected = session.requestedSerial === item.serial;
        const conditionBonusItem = getTradeConditionAdjustment(item);
        const conditionLabel = item.cards?.length
          ? ` · ${item.condition}% condition ${conditionBonusItem >= 0 ? `(+${conditionBonusItem})` : `(${conditionBonusItem})`}`
          : "";
        return `<button class="trade-item ${selected ? "selected" : ""}" onclick="selectTradeDemand('${item.serial}')" aria-pressed="${selected}"><span>${selected ? "◉" : "○"} ${item.name}</span><small>Value ${item.value || 0}${conditionLabel}</small></button>`;
      }).join("")
    : `<div class="trade-empty">Wala nang item si Mira na maiaalok.</div>`;
  const meterPct = Math.max(0, Math.min(100, 50 + happiness * 2.5));
  const canTrade = !!requested && offered.length > 0 && happiness >= 0;
  document.getElementById("tradeNpcTitle").textContent = npc.name;
  document.getElementById("tradePlayerItems").innerHTML = playerItems;
  document.getElementById("tradeNpcItems").innerHTML = npcItems;
  document.getElementById("tradeHappinessText").textContent = `NPC happiness: ${happiness > 0 ? "+" : ""}${happiness}`;
  document.getElementById("tradeHappinessFill").style.width = `${meterPct}%`;
  document.getElementById("tradeHappinessFill").className = `trade-happiness-fill ${happiness > 0 ? "positive" : happiness < 0 ? "negative" : "neutral"}`;
  document.getElementById("tradeOfferSummary").textContent = `Your offer: ${offeredValue} value · Condition bonus: ${conditionBonus > 0 ? "+" : ""}${conditionBonus}`;
  document.getElementById("tradeDemandSummary").textContent = requested
    ? `Mira's item: ${requested.name} · ${requested.value} value`
    : "Pumili muna ng item na kukunin kay Mira.";
  document.getElementById("tradeDecisionText").textContent = !requested
    ? "Pumili ng item mula sa stock ni Mira para makuwenta ang trade."
    : happiness >= 0
      ? "Tinatanggap ni Mira ang alok na ito."
      : "Hindi pa sapat ang alok; magdagdag o magpalit ng item.";
  document.getElementById("btnAcceptTrade").disabled = !canTrade;
}

function openTradeWithNpc(npcId) {
  const npc = state.npcs.find((candidate) => candidate.id === npcId && candidate.alive);
  if (!npc || state.paused || state.inBattle || state.gameOver || state.player.action || hasActiveStandoff("P") ||
      npc.x !== state.player.x || npc.y !== state.player.y) return;
  state.tradeSession = { npcId, offeredSerials: [], requestedSerial: null, wasPaused: state.paused };
  state.paused = true;
  document.getElementById("tradeModal").classList.add("open");
  logPlayer(`🧑‍💼 Trade opened with ${npc.name}. The world is paused.`, "effect");
  renderTradeModal();
  renderAll();
}

function toggleTradeOffer(serial) {
  const session = state.tradeSession;
  if (!session || !state.player.loot.some((item) => item.serial === serial)) return;
  const index = session.offeredSerials.indexOf(serial);
  if (index >= 0) session.offeredSerials.splice(index, 1);
  else session.offeredSerials.push(serial);
  renderTradeModal();
}

function selectTradeDemand(serial) {
  const session = state.tradeSession;
  const npc = state.npcs.find((candidate) => candidate.id === session?.npcId);
  if (!session || !npc?.tradeInventory.some((item) => item.serial === serial)) return;
  session.requestedSerial = serial;
  renderTradeModal();
}

function closeTradeUI() {
  const session = state.tradeSession;
  if (!session) return;
  state.tradeSession = null;
  document.getElementById("tradeModal").classList.remove("open");
  state.paused = session.wasPaused;
  logPlayer("Trade canceled. The world resumed.", "effect");
  renderAll();
}

function acceptTrade() {
  const session = state.tradeSession;
  if (!session) return;
  const { npc, offered, requested, happiness } = getTradeCalculation(session);
  if (!npc || !requested || !offered.length || happiness < 0) return renderTradeModal();

  for (const item of offered) {
    removeInventoryItemFromUnit(state.player, item.serial);
    item.locationType = "TRADE";
    item.containerId = null;
    item.x = npc.x;
    item.y = npc.y;
    addInventoryItemToUnit(npc, item, { autoEquip: false });
  }
  removeInventoryItemFromUnit(npc, requested.serial);
  requested.locationType = "INVENTORY";
  requested.containerId = null;
  requested.x = state.player.x;
  requested.y = state.player.y;
  addInventoryItemToUnit(state.player, requested);

  state.tradeSession = null;
  document.getElementById("tradeModal").classList.remove("open");
  state.paused = session.wasPaused;
  state.selectedTileObject = null;
  logPlayer(`🤝 Trade accepted with ${npc.name}: received <b>${requested.name}</b>; offered ${offered.map((item) => item.name).join(", ")}. Cost: 15 world points.`, "loot");
  advanceWorldPoints(15);
}

function playerWait() {
  if (state.inBattle || state.gameOver || state.paused || hasActiveStandoff("P") || state.player.action) return;
  state.player.action = { type: "wait", remaining: WAIT_COST };
  logPlayer(`⏸️ Holding position — ${WAIT_COST} points required.`);
  renderAll();
}

function requestCancelPlayerAction() {
  if (!state.player.action || state.inBattle || state.gameOver || state.cancelConfirmationOpen) return;
  state.cancelConfirmWasPaused = state.paused;
  state.cancelConfirmationOpen = true;
  state.paused = true;
  renderAll();
}

function resolveCancelPlayerAction(confirmed) {
  if (!state.cancelConfirmationOpen) return;
  const action = state.player.action;
  if (confirmed && action) {
    const costs = { move: MOVE_COST, scout: SCOUT_COST, scavenge: SCAVENGE_COST, wait: WAIT_COST };
    const spent = Math.max(0, (costs[action.type] || action.remaining) - action.remaining);
    releaseScavengeTarget(state.player, action);
    state.player.action = null;
    logPlayer(`❌ Canceled ${action.type}. The ${spent} points already spent are not refunded.`, "effect");
  }
  state.cancelConfirmationOpen = false;
  state.paused = state.cancelConfirmWasPaused;
  renderAll();
}

function inspectTile(x, y) {
  state.inspectedTile = { x, y };
  state.selectedTileObject = null;
  renderTileOccupants();
  document.querySelectorAll(".tile.tile-inspected").forEach((tile) => tile.classList.remove("tile-inspected"));
  const board = document.getElementById("gridBoard");
  const index = y * GRID_COLS + x;
  const tile = board.children[Math.floor(index / GRID_COLS)]?.children[index % GRID_COLS];
  if (x !== state.player.x || y !== state.player.y) tile?.classList.add("tile-inspected");
}

function selectTileObject(kind, id) {
  state.selectedTileObject = { kind, id };
  renderTileOccupants();
}

function renderTileOccupants() {
  const panel = document.getElementById("tileOccupantsPanel");
  if (!panel || !state.player) return;
  const tile = state.inspectedTile || { x: state.player.x, y: state.player.y };
  const visible = isPlayerTileVisible(tile.x, tile.y);
  const isCurrentTile = tile.x === state.player.x && tile.y === state.player.y;
  const terrain = visible ? getTileTrait(tile.x, tile.y) : "Shrouded";
  const currentTerrain = getTileTrait(state.player.x, state.player.y);
  const region = visible ? getRegionAt(tile.x, tile.y) : null;
  const currentRegion = getRegionAt(state.player.x, state.player.y);
  const occupants = visible
    ? [
        ...(state.player.alive && state.player.x === tile.x && state.player.y === tile.y ? [state.player] : []),
        ...state.ais.filter((ai) => ai.alive && ai.x === tile.x && ai.y === tile.y),
        ...(state.npcs || []).filter((npc) => npc.alive && npc.x === tile.x && npc.y === tile.y)
      ]
    : [];
  const names = occupants.length
    ? occupants.map((unit) => {
        const isTrader = unit.role === "trader";
        const encounter = unit.id === "P" || isTrader ? null : (state.standoffs || []).find((item) => item.participants.includes("P") && item.participants.includes(unit.id));
        const selected = state.selectedTileObject?.kind === "unit" && state.selectedTileObject.id === unit.id;
        const actionDisabled = state.paused || state.gameOver || state.inBattle || !!state.player.action;
        const fightButton = selected && !isTrader && isCurrentTile && encounter?.ready
          ? `<button class="tile-row-action" onclick="choosePlayerEncounter('fight')" ${state.paused && !encounter.awaitingPlayerDecision ? "disabled" : ""}>Fight</button>`
          : selected && encounter && !encounter.ready ? `<small class="tile-standoff-countdown"></small>` : "";
        const tradeButton = selected && isTrader && isCurrentTile
          ? `<button class="tile-row-action" onclick="openTradeWithNpc('${unit.id}')" ${actionDisabled || hasActiveStandoff("P") ? "disabled" : ""}>Trade</button>`
          : "";
        const name = isTrader
          ? `${unit.name} · NEUTRAL`
          : `${unit.id === "P" ? "Player" : `${unit.id} · ${unit.faction}`}`;
        const marker = unit.faction ? `<span class="faction-marker faction-${unit.faction}"></span>` : "👤";
        return `<li class="tile-unit-row"><button class="tile-row-select ${selected ? "selected" : ""}" onclick="selectTileObject('unit','${unit.id}')">${marker}${name}</button>${fightButton}${tradeButton}</li>`;
      }).join("")
    : `<li class="occupant-empty">${visible ? "Walang unit sa tile na ito." : "Hindi pa visible ang tile na ito."}</li>`;
  const targets = visible ? getScavengeTargetsAt(tile.x, tile.y, "P") : [];
  const objects = targets.length
    ? targets.map((target) => {
        const disabled = !isCurrentTile || state.paused || state.gameOver || state.inBattle || hasActiveStandoff("P") || !!state.player.action;
        const selected = (kind, id) => state.selectedTileObject?.kind === kind && state.selectedTileObject.id === id;
        const selectionButton = (kind, id, label, isSelected) => `<button class="tile-row-select ${isSelected ? "selected" : ""}" onclick="selectTileObject('${kind}','${id}')">${label}</button>`;
        if (target.kind === "container") {
          const selectedContainer = selected("container", target.id);
          const title = `Container: ${target.name}${target.searched ? " · searched" : " · contents hidden"}`;
          const searchButton = selectedContainer && !target.searched
            ? `<button class="tile-row-action" onclick="startPlayerSearch('container','${target.id}')" ${disabled ? "disabled" : ""} title="${isCurrentTile ? "" : "Move onto this tile first"}">Search</button>`
            : "";
          const contentRows = target.searched && target.contentsKnown
            ? (target.contents.length
                ? target.contents.map((item) => {
                    const selectedItem = selected("containerItem", item.id);
                    return `<li class="tile-object tile-container-item">${selectionButton("containerItem", item.id, `Inside: ${item.name}`, selectedItem)}${selectedItem ? `<button class="tile-row-action" onclick="startPlayerSearch('containerItem','${item.id}')" ${disabled ? "disabled" : ""}>Take</button>` : ""}</li>`;
                  }).join("")
                : `<li class="occupant-empty tile-container-item">No items left inside.</li>`)
            : "";
          return `<li class="tile-object">${selectionButton("container", target.id, title, selectedContainer)}${searchButton}</li>${contentRows}`;
        }
        const isContainerItem = target.kind === "containerItem";
        const selectedItem = selected(target.kind, target.id);
        const label = isContainerItem ? `Inside: ${target.name}` : `Floor item: ${target.name}`;
        const actionLabel = isContainerItem ? "Take" : "Scavenge";
        return `<li class="tile-object">${selectionButton(target.kind, target.id, label, selectedItem)}${selectedItem ? `<button class="tile-row-action" onclick="startPlayerSearch('${target.kind}','${target.id}')" ${disabled ? "disabled" : ""} title="${isCurrentTile ? "" : "Move onto this tile first"}">${actionLabel}</button>` : ""}</li>`;
      }).join("")
    : `<li class="occupant-empty">${visible ? "No searchable containers or floor items." : "Contents hidden by fog."}</li>`;
  const activeEncounter = (state.standoffs || []).find((item) => item.participants.includes("P"));
  const signature = JSON.stringify({
    tile,
    terrain,
    currentTerrain,
    region: region && [region.name, region.biome],
    currentRegion: currentRegion && [currentRegion.name, currentRegion.biome],
    visible,
    isCurrentTile,
    occupants: occupants.map((unit) => [unit.id, unit.hp, unit.faction, unit.role]),
    targets: targets.map((target) => [target.kind, target.id, target.name, target.searched, target.contentsKnown, target.contents?.map((item) => item.id)]),
    selected: state.selectedTileObject,
    paused: state.paused,
    gameOver: state.gameOver,
    inBattle: state.inBattle,
    action: state.player.action && `${state.player.action.type}:${state.player.action.targetKind || ""}:${state.player.action.targetId || ""}`,
    tradeOpen: !!state.tradeSession,
    encounter: activeEncounter && [activeEncounter.participants.join("|"), activeEncounter.ready, activeEncounter.aiDecision?.action]
  });
  if (panel.dataset.signature !== signature) {
    panel.innerHTML = `<div class="occupants-heading"><b>👣 You are on ${currentTerrain} · ${currentRegion?.name || "Unknown Region"} (${state.player.x}, ${state.player.y})</b><span>${occupants.length} unit${occupants.length === 1 ? "" : "s"}</span></div>${!isCurrentTile ? `<small>Selected tile: ${terrain} · ${region?.name || "Unknown Region"}${region ? ` · ${region.biome}` : ""} (${tile.x}, ${tile.y})</small>` : currentRegion ? `<small>${currentRegion.biome} biome</small>` : ""}<div class="tile-list-title">Units</div><ul>${names}</ul><div class="tile-list-title">Tile contents</div><ul>${objects}</ul><small>Tap a unit or object to reveal its action.</small>`;
    panel.dataset.signature = signature;
  }
  const countdown = panel.querySelector(".tile-standoff-countdown");
  if (countdown && activeEncounter) countdown.textContent = `Standoff · ${activeEncounter.remaining} pts`;
}

function renderEncounterPanel() {
  const panel = document.getElementById("encounterPanel");
  if (!panel) return;
  const encounter = (state.standoffs || []).find((item) => item.participants.includes("P"));
  if (!encounter) {
    panel.classList.add("hidden");
    if (panel.dataset.encounterKey !== "none") {
      panel.innerHTML = "";
      panel.dataset.encounterKey = "none";
    }
    return;
  }
  const enemyId = encounter.participants.find((id) => id !== "P");
  const enemy = state.ais.find((ai) => ai.id === enemyId);
  panel.classList.remove("hidden");
  const aiDecision = encounter.aiDecision?.action || "deciding";
  const awaitingDecision = !!encounter.awaitingPlayerDecision;
  const key = `${encounter.participants.join("|")}:${encounter.x},${encounter.y}:${encounter.ready}:${state.paused}:${awaitingDecision}:${aiDecision}:${enemy?.hp}`;
  if (panel.dataset.encounterKey === key) {
    const countdown = panel.querySelector("#encounterCountdown");
    if (countdown) countdown.textContent = `Decision available in ${encounter.remaining} points.`;
    return;
  }
  if (!encounter.ready) {
    panel.innerHTML = `<b>🤝 Encounter standoff</b><div>Kasama mo si ${enemyId} sa (${encounter.x},${encounter.y}). <span id="encounterCountdown"></span></div>`;
    panel.dataset.encounterKey = key;
    panel.querySelector("#encounterCountdown").textContent = `Decision available in ${encounter.remaining} points.`;
    return;
  }
  const aiIntentText = aiDecision === "fight" ? "ready to fight" : aiDecision === "retreat" ? "plans to retreat" : aiDecision === "hide" ? "plans to hide" : "deciding";
  const decisionText = awaitingDecision
    ? `Nag-alok ng laban si ${enemyId}. Naka-pause ang mundo; pumili ng Fight o Retreat.`
    : `30-point rest finished. AI ${aiIntentText}. Piliin ang susunod na gagawin.`;
  const canChoose = !state.paused || awaitingDecision;
  const hideButton = awaitingDecision ? "" : `<button onclick="choosePlayerEncounter('hide')" ${canChoose ? "" : "disabled"}>🫥 Hide</button>`;
  panel.innerHTML = `<b>🤝 Decide: ${enemyId} · <span id="encounterEnemyHp">${enemy ? `${enemy.hp}/${enemy.maxHp} HP` : ""}</span></b><div>${decisionText}</div><div class="encounter-actions"><button class="btn-battle" onclick="choosePlayerEncounter('fight')" ${canChoose ? "" : "disabled"}>⚔️ Fight</button>${hideButton}<button onclick="choosePlayerEncounter('retreat')" ${canChoose ? "" : "disabled"}>🏃 Retreat</button></div>`;
  panel.dataset.encounterKey = key;
}
