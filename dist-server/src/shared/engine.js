import { BOARD_TILES, getTile } from './board.js';
import { ALL_CARDS, CHANCE_CARDS, TREASURE_CARDS } from './cards.js';
import { DEFAULT_HOUSE_RULES, GROUP_META, RAIL_TILE_IDS, TOKEN_OPTIONS, UTILITY_TILE_IDS, } from './types.js';
export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 7;
const BOT_NAMES = [
    'Aarav AI',
    'Priya AI',
    'Vikram AI',
    'Ananya AI',
    'Rohan AI',
    'Kavya AI',
    'Arjun AI',
    'Diya AI',
];
function uid(prefix = 'id') {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}
function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
export function formatINR(amount) {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
export function createInitialProperties() {
    const props = {};
    for (const tile of BOARD_TILES) {
        if (tile.kind === 'property' || tile.kind === 'rail' || tile.kind === 'utility') {
            props[tile.id] = {
                tileId: tile.id,
                ownerId: null,
                houses: 0,
                mortgaged: false,
            };
        }
    }
    return props;
}
export function createPlayer(name, existingPlayers, options = {}) {
    const usedTokens = new Set(existingPlayers.map((p) => p.tokenId));
    const chosenToken = TOKEN_OPTIONS.find((t) => t.id === options.tokenId && !usedTokens.has(t.id)) ||
        TOKEN_OPTIONS.find((t) => !usedTokens.has(t.id)) ||
        TOKEN_OPTIONS[existingPlayers.length % TOKEN_OPTIONS.length];
    return {
        id: options.id || uid(options.isBot ? 'bot' : 'p'),
        name: name.trim().slice(0, 20) || 'Player',
        tokenId: chosenToken.id,
        tokenColor: chosenToken.color,
        tokenSymbol: chosenToken.symbol,
        cash: options.startingCash ?? DEFAULT_HOUSE_RULES.startingCash,
        position: 0,
        inJail: false,
        jailTurns: 0,
        getOutOfJailCards: 0,
        isBot: !!options.isBot,
        botDifficulty: options.botDifficulty || 'medium',
        bankrupt: false,
        connected: true,
        isHost: !!options.isHost,
        reconnectToken: options.reconnectToken || uid('tok'),
    };
}
export function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
}
export function createGameState(roomCode, mode, hostPlayer, customRules) {
    const rules = { ...DEFAULT_HOUSE_RULES, ...customRules };
    const now = Date.now();
    return {
        roomCode,
        mode,
        phase: 'LOBBY',
        rules,
        players: [{ ...hostPlayer, cash: rules.startingCash, isHost: true }],
        properties: createInitialProperties(),
        currentPlayerIndex: 0,
        dice: null,
        diceRollCount: 0,
        consecutiveDoubles: 0,
        hasRolledThisTurn: false,
        extraTurnGranted: false,
        pendingTileActionId: null,
        pendingRent: null,
        pendingDebt: null,
        freeParkingPot: 0,
        auction: null,
        activeTrade: null,
        lastCard: null,
        chanceDeck: shuffle(CHANCE_CARDS.map((c) => c.id)),
        treasureDeck: shuffle(TREASURE_CARDS.map((c) => c.id)),
        logs: [
            {
                id: uid('log'),
                timestamp: now,
                type: 'system',
                message: `Room ${roomCode} created. Need ${MIN_PLAYERS}–${MAX_PLAYERS} players to start.`,
            },
        ],
        chat: [],
        winnerId: null,
        turnNumber: 1,
        createdAt: now,
        updatedAt: now,
    };
}
export function addLog(state, type, message, playerId) {
    state.logs.push({
        id: uid('log'),
        timestamp: Date.now(),
        type,
        message,
        playerId,
    });
    if (state.logs.length > 200) {
        state.logs = state.logs.slice(-200);
    }
}
export function getPlayerById(state, playerId) {
    if (!playerId)
        return undefined;
    return state.players.find((p) => p.id === playerId);
}
export function getCurrentPlayer(state) {
    return state.players[state.currentPlayerIndex];
}
export function getActivePlayers(state) {
    return state.players.filter((p) => !p.bankrupt);
}
export function hasFullGroup(state, playerId, group) {
    const tileIds = GROUP_META[group].tileIds;
    return tileIds.every((id) => state.properties[id]?.ownerId === playerId);
}
export function getGroupHouses(state, group) {
    return GROUP_META[group].tileIds.map((id) => state.properties[id]?.houses ?? 0);
}
export function groupHasAnyBuildings(state, group) {
    return getGroupHouses(state, group).some((h) => h > 0);
}
export function groupHasAnyMortgaged(state, group) {
    return GROUP_META[group].tileIds.some((id) => state.properties[id]?.mortgaged);
}
export function getUnmortgageCost(tileId) {
    const tile = getTile(tileId);
    const mortgage = tile.mortgage ?? Math.floor((tile.price ?? 0) / 2);
    return Math.ceil(mortgage * 1.1);
}
export function countOwnedRails(state, ownerId) {
    return RAIL_TILE_IDS.filter((id) => state.properties[id]?.ownerId === ownerId).length;
}
export function countOwnedUtilities(state, ownerId) {
    return UTILITY_TILE_IDS.filter((id) => state.properties[id]?.ownerId === ownerId).length;
}
export function calculateRent(state, tileId, diceTotal) {
    const tile = getTile(tileId);
    const prop = state.properties[tileId];
    if (!prop || !prop.ownerId || prop.mortgaged)
        return 0;
    const owner = getPlayerById(state, prop.ownerId);
    if (!owner || owner.bankrupt)
        return 0;
    if (owner.inJail && !state.rules.collectRentInJail)
        return 0;
    if (tile.kind === 'property' && tile.rent && tile.group) {
        if (prop.houses > 0) {
            return tile.rent[prop.houses];
        }
        const base = tile.rent[0];
        return hasFullGroup(state, prop.ownerId, tile.group) ? base * 2 : base;
    }
    if (tile.kind === 'rail') {
        const owned = countOwnedRails(state, prop.ownerId);
        const tiers = [0, 250, 500, 1000, 2000];
        return tiers[Math.min(owned, 4)];
    }
    if (tile.kind === 'utility') {
        const owned = countOwnedUtilities(state, prop.ownerId);
        const mult = owned >= 2 ? 100 : 40;
        return Math.max(1, diceTotal) * mult;
    }
    return 0;
}
export function getPlayerNetWorth(state, playerId) {
    const player = getPlayerById(state, playerId);
    if (!player || player.bankrupt)
        return 0;
    let total = player.cash;
    for (const prop of Object.values(state.properties)) {
        if (prop.ownerId === playerId) {
            const tile = getTile(prop.tileId);
            if (prop.mortgaged) {
                total += Math.floor((tile.price ?? 0) / 2);
            }
            else {
                total += tile.price ?? 0;
            }
            if (prop.houses > 0 && tile.houseCost) {
                total += prop.houses * tile.houseCost;
            }
        }
    }
    return total;
}
export function getPlayerPropertyCount(state, playerId) {
    return Object.values(state.properties).filter((p) => p.ownerId === playerId).length;
}
export function canBuildHouse(state, playerId, tileId) {
    const tile = getTile(tileId);
    const prop = state.properties[tileId];
    const player = getPlayerById(state, playerId);
    if (!player || player.bankrupt)
        return { ok: false, reason: 'Invalid player' };
    if (!tile || tile.kind !== 'property' || !tile.group || !tile.houseCost) {
        return { ok: false, reason: 'Only city properties can have houses' };
    }
    if (!prop || prop.ownerId !== playerId)
        return { ok: false, reason: 'You do not own this city' };
    if (prop.mortgaged)
        return { ok: false, reason: 'Property is mortgaged' };
    if (!hasFullGroup(state, playerId, tile.group))
        return { ok: false, reason: 'Own full color group first' };
    if (groupHasAnyMortgaged(state, tile.group))
        return { ok: false, reason: 'Unmortgage all cities in group first' };
    if (prop.houses >= 5)
        return { ok: false, reason: 'Already has a hotel' };
    if (player.cash < tile.houseCost)
        return { ok: false, reason: `Need ${formatINR(tile.houseCost)}` };
    // Even Building rule
    const minHouses = Math.min(...getGroupHouses(state, tile.group));
    if (prop.houses > minHouses) {
        return { ok: false, reason: 'Build evenly across color group' };
    }
    return { ok: true };
}
export function canSellHouse(state, playerId, tileId) {
    const tile = getTile(tileId);
    const prop = state.properties[tileId];
    if (!tile || tile.kind !== 'property' || !tile.group || !tile.houseCost) {
        return { ok: false, reason: 'No buildings here' };
    }
    if (!prop || prop.ownerId !== playerId)
        return { ok: false, reason: 'Not your property' };
    if (prop.houses <= 0)
        return { ok: false, reason: 'No houses to sell' };
    const maxHouses = Math.max(...getGroupHouses(state, tile.group));
    if (prop.houses < maxHouses) {
        return { ok: false, reason: 'Sell evenly across color group' };
    }
    return { ok: true };
}
export function canMortgageProperty(state, playerId, tileId) {
    const tile = getTile(tileId);
    const prop = state.properties[tileId];
    if (!prop || prop.ownerId !== playerId)
        return { ok: false, reason: 'Not your property' };
    if (prop.mortgaged)
        return { ok: false, reason: 'Already mortgaged' };
    if (tile.group && groupHasAnyBuildings(state, tile.group)) {
        return { ok: false, reason: 'Sell all houses in color group first' };
    }
    return { ok: true };
}
export function canUnmortgageProperty(state, playerId, tileId) {
    const player = getPlayerById(state, playerId);
    const prop = state.properties[tileId];
    if (!player || !prop || prop.ownerId !== playerId)
        return { ok: false, reason: 'Not your property' };
    if (!prop.mortgaged)
        return { ok: false, reason: 'Not mortgaged' };
    const cost = getUnmortgageCost(tileId);
    if (player.cash < cost)
        return { ok: false, reason: `Need ${formatINR(cost)}` };
    return { ok: true };
}
export function canTradeProperty(state, tileId, ownerId) {
    const prop = state.properties[tileId];
    const tile = getTile(tileId);
    if (!prop || prop.ownerId !== ownerId)
        return false;
    if (tile.group && groupHasAnyBuildings(state, tile.group))
        return false;
    return true;
}
function sendToJail(state, player, reason) {
    player.position = 10;
    player.inJail = true;
    player.jailTurns = 0;
    player.lastRoll = state.dice ?? undefined;
    state.consecutiveDoubles = 0;
    state.extraTurnGranted = false;
    state.pendingTileActionId = null;
    addLog(state, 'jail', `${player.name} was sent to Jail (${reason}).`, player.id);
}
function checkWinner(state) {
    const alive = getActivePlayers(state);
    if (alive.length <= 1) {
        state.phase = 'GAME_OVER';
        state.winnerId = alive[0]?.id ?? null;
        if (alive[0]) {
            addLog(state, 'win', `🏆 ${alive[0].name} wins the game with net worth ${formatINR(getPlayerNetWorth(state, alive[0].id))}!`, alive[0].id);
        }
        return true;
    }
    return false;
}
function applyCharge(state, player, amount, creditorId, reason, addToJackpot = false) {
    if (amount <= 0)
        return true;
    if (player.cash >= amount) {
        player.cash -= amount;
        if (creditorId === 'bank') {
            if (addToJackpot && state.rules.freeParkingJackpot) {
                state.freeParkingPot += amount;
            }
        }
        else {
            const creditor = getPlayerById(state, creditorId);
            if (creditor && !creditor.bankrupt)
                creditor.cash += amount;
        }
        return true;
    }
    // Player cannot afford immediately -> create pendingDebt
    state.pendingDebt = {
        playerId: player.id,
        creditorId,
        amount,
        reason,
    };
    addLog(state, 'system', `${player.name} owes ${formatINR(amount)} (${reason}) and needs to raise ${formatINR(amount - player.cash)}!`, player.id);
    return false;
}
function startAuction(state, tileId) {
    const tile = getTile(tileId);
    const eligible = getActivePlayers(state).map((p) => p.id);
    const now = Date.now();
    const minStart = Math.max(50, Math.round((tile.price ?? 100) * 0.1 / 50) * 50);
    state.auction = {
        tileId,
        startingBid: minStart,
        currentBid: 0,
        highestBidderId: null,
        eligiblePlayerIds: eligible,
        passedPlayerIds: [],
        endsAt: now + state.rules.auctionDurationSec * 1000,
        turnStartedAt: now,
    };
    state.pendingTileActionId = null;
    state.phase = 'AUCTION';
    addLog(state, 'auction', `Auction started for ${tile.name} (starting bid ${formatINR(minStart)}).`);
}
function drawCard(state, deck) {
    const list = deck === 'chance' ? state.chanceDeck : state.treasureDeck;
    if (list.length === 0) {
        const refill = shuffle((deck === 'chance' ? CHANCE_CARDS : TREASURE_CARDS).map((c) => c.id));
        if (deck === 'chance')
            state.chanceDeck = refill;
        else
            state.treasureDeck = refill;
    }
    const activeList = deck === 'chance' ? state.chanceDeck : state.treasureDeck;
    const cardId = activeList.shift();
    activeList.push(cardId);
    return cardId;
}
function resolveTileLanding(state, player, diceTotal, fromCard = false) {
    const tile = getTile(player.position);
    switch (tile.kind) {
        case 'start':
            addLog(state, 'info', `${player.name} landed on START.`, player.id);
            state.phase = 'END_TURN';
            return;
        case 'jail':
            addLog(state, 'info', `${player.name} is just visiting Jail.`, player.id);
            state.phase = 'END_TURN';
            return;
        case 'parking':
            if (state.rules.freeParkingJackpot && state.freeParkingPot > 0) {
                const pot = state.freeParkingPot;
                player.cash += pot;
                state.freeParkingPot = 0;
                addLog(state, 'card', `${player.name} rested at Rest House and won the ${formatINR(pot)} jackpot!`, player.id);
            }
            else {
                addLog(state, 'info', `${player.name} is relaxing at the Rest House.`, player.id);
            }
            state.phase = 'END_TURN';
            return;
        case 'gotojail':
            sendToJail(state, player, 'Landed on Go To Jail');
            state.phase = 'END_TURN';
            return;
        case 'tax': {
            const amount = tile.taxAmount ?? 1000;
            const paid = applyCharge(state, player, amount, 'bank', tile.name, true);
            if (paid) {
                addLog(state, 'rent', `${player.name} paid ${formatINR(amount)} for ${tile.name}${state.rules.freeParkingJackpot ? ' (added to Rest House jackpot)' : ''}.`, player.id);
            }
            state.phase = 'END_TURN';
            return;
        }
        case 'chance':
        case 'treasure': {
            if (fromCard) {
                state.phase = 'END_TURN';
                return;
            }
            const cardId = drawCard(state, tile.kind);
            const card = ALL_CARDS[cardId];
            state.lastCard = {
                deck: card.deck,
                title: card.title,
                description: card.description,
                playerId: player.id,
                timestamp: Date.now(),
            };
            addLog(state, 'card', `${player.name} drew ${card.deck === 'chance' ? 'Chance' : 'Treasure'}: "${card.title}"`, player.id);
            applyCardEffect(state, player, card.id, diceTotal);
            return;
        }
        case 'property':
        case 'rail':
        case 'utility': {
            const prop = state.properties[tile.id];
            if (!prop || !prop.ownerId) {
                state.pendingTileActionId = tile.id;
                state.phase = 'ACTION';
                return;
            }
            if (prop.ownerId === player.id) {
                addLog(state, 'info', `${player.name} landed on their own property (${tile.name}).`, player.id);
                state.phase = 'END_TURN';
                return;
            }
            const owner = getPlayerById(state, prop.ownerId);
            if (!owner || owner.bankrupt) {
                state.phase = 'END_TURN';
                return;
            }
            if (prop.mortgaged) {
                addLog(state, 'info', `${tile.name} is mortgaged — no rent owed.`, player.id);
                state.phase = 'END_TURN';
                return;
            }
            if (owner.inJail && !state.rules.collectRentInJail) {
                addLog(state, 'info', `${owner.name} is in Jail — no rent collected (house rule).`, player.id);
                state.phase = 'END_TURN';
                return;
            }
            const rent = calculateRent(state, tile.id, diceTotal);
            if (rent > 0) {
                if (state.rules.manualCollectRent) {
                    state.pendingRent = {
                        tileId: tile.id,
                        fromPlayerId: player.id,
                        toPlayerId: owner.id,
                        amount: rent,
                        reason: `Rent for ${tile.name}`,
                    };
                    addLog(state, 'rent', `${player.name} landed on ${owner.name}'s ${tile.name} — ${owner.name} can collect ${formatINR(rent)} before next roll!`, player.id);
                }
                else {
                    const paid = applyCharge(state, player, rent, owner.id, `Rent for ${tile.name}`);
                    if (paid) {
                        addLog(state, 'rent', `${player.name} paid ${formatINR(rent)} rent to ${owner.name} for ${tile.name}.`, player.id);
                    }
                }
            }
            state.phase = 'END_TURN';
            return;
        }
    }
}
function applyCardEffect(state, player, cardId, diceTotal) {
    const card = ALL_CARDS[cardId];
    const eff = card.effect;
    switch (eff.type) {
        case 'cash': {
            const amt = eff.amount ?? 0;
            if (amt >= 0) {
                player.cash += amt;
                addLog(state, 'card', `${player.name} received ${formatINR(amt)}.`, player.id);
            }
            else {
                const paid = applyCharge(state, player, Math.abs(amt), 'bank', card.title, true);
                if (paid)
                    addLog(state, 'card', `${player.name} paid ${formatINR(Math.abs(amt))}.`, player.id);
            }
            state.phase = 'END_TURN';
            return;
        }
        case 'jail_card':
            player.getOutOfJailCards += 1;
            addLog(state, 'card', `${player.name} kept a Get Out of Jail Free card.`, player.id);
            state.phase = 'END_TURN';
            return;
        case 'gotojail':
            sendToJail(state, player, card.title);
            state.phase = 'END_TURN';
            return;
        case 'move': {
            const target = eff.targetTileId ?? 0;
            const oldPos = player.position;
            const passedStart = target < oldPos || target === 0;
            player.position = target;
            if (passedStart && oldPos !== 0) {
                player.cash += state.rules.startSalary;
                addLog(state, 'info', `${player.name} passed START and collected ${formatINR(state.rules.startSalary)}.`, player.id);
            }
            resolveTileLanding(state, player, diceTotal, true);
            return;
        }
        case 'move_relative': {
            const steps = eff.steps ?? 0;
            const nextPos = (player.position + steps + 40) % 40;
            player.position = nextPos;
            resolveTileLanding(state, player, diceTotal, true);
            return;
        }
        case 'nearest_rail': {
            const target = RAIL_TILE_IDS.find((id) => id > player.position) ?? RAIL_TILE_IDS[0];
            if (target < player.position) {
                player.cash += state.rules.startSalary;
                addLog(state, 'info', `${player.name} passed START and collected ${formatINR(state.rules.startSalary)}.`, player.id);
            }
            player.position = target;
            resolveTileLanding(state, player, diceTotal, true);
            return;
        }
        case 'nearest_utility': {
            const target = UTILITY_TILE_IDS.find((id) => id > player.position) ?? UTILITY_TILE_IDS[0];
            if (target < player.position) {
                player.cash += state.rules.startSalary;
                addLog(state, 'info', `${player.name} passed START and collected ${formatINR(state.rules.startSalary)}.`, player.id);
            }
            player.position = target;
            resolveTileLanding(state, player, diceTotal, true);
            return;
        }
        case 'pay_each_player': {
            const each = eff.amount ?? 0;
            const others = getActivePlayers(state).filter((p) => p.id !== player.id);
            const total = each * others.length;
            if (player.cash >= total) {
                player.cash -= total;
                for (const other of others)
                    other.cash += each;
                addLog(state, 'card', `${player.name} paid ${formatINR(each)} to each player (${formatINR(total)} total).`, player.id);
            }
            else {
                // Pay bank-handled debt for simplicity
                applyCharge(state, player, total, 'bank', card.title, false);
            }
            state.phase = 'END_TURN';
            return;
        }
        case 'collect_from_each': {
            const each = eff.amount ?? 0;
            let total = 0;
            for (const other of getActivePlayers(state)) {
                if (other.id === player.id)
                    continue;
                const paidAmt = Math.min(other.cash, each);
                other.cash -= paidAmt;
                total += paidAmt;
            }
            player.cash += total;
            addLog(state, 'card', `${player.name} collected ${formatINR(total)} from other players.`, player.id);
            state.phase = 'END_TURN';
            return;
        }
        case 'repairs': {
            let houses = 0;
            let hotels = 0;
            for (const prop of Object.values(state.properties)) {
                if (prop.ownerId === player.id) {
                    if (prop.houses === 5)
                        hotels += 1;
                    else
                        houses += prop.houses;
                }
            }
            const total = houses * (eff.perHouse ?? 250) + hotels * (eff.perHotel ?? 1000);
            if (total > 0) {
                const paid = applyCharge(state, player, total, 'bank', card.title, true);
                if (paid)
                    addLog(state, 'card', `${player.name} paid ${formatINR(total)} for repairs (${houses} houses, ${hotels} hotels).`, player.id);
            }
            else {
                addLog(state, 'card', `${player.name} owns no buildings — no repair fee!`, player.id);
            }
            state.phase = 'END_TURN';
            return;
        }
    }
}
/**
 * Pure-style state reducer (mutates a deep clone so React/server updates are clean & predictable).
 */
export function applyGameAction(prevState, actorId, action) {
    const state = structuredClone(prevState);
    const actor = getPlayerById(state, actorId);
    if (!actor)
        return { ok: false, error: 'Player not found', state: prevState };
    const current = getCurrentPlayer(state);
    const isCurrentTurn = current?.id === actorId;
    state.updatedAt = Date.now();
    switch (action.type) {
        case 'UPDATE_RULES': {
            if (state.phase !== 'LOBBY')
                return { ok: false, error: 'Game already started', state: prevState };
            if (!actor.isHost)
                return { ok: false, error: 'Only host can change rules', state: prevState };
            state.rules = { ...state.rules, ...action.rules };
            if (action.rules.startingCash) {
                for (const p of state.players)
                    p.cash = state.rules.startingCash;
            }
            return { ok: true, state };
        }
        case 'ADD_BOT': {
            if (state.phase !== 'LOBBY')
                return { ok: false, error: 'Game already started', state: prevState };
            if (!actor.isHost)
                return { ok: false, error: 'Only host can add bots', state: prevState };
            if (state.players.length >= MAX_PLAYERS)
                return { ok: false, error: `Maximum ${MAX_PLAYERS} players`, state: prevState };
            const usedNames = new Set(state.players.map((p) => p.name));
            const botName = action.name || BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot ${state.players.length + 1}`;
            const bot = createPlayer(botName, state.players, {
                isBot: true,
                botDifficulty: action.difficulty || 'medium',
                startingCash: state.rules.startingCash,
            });
            state.players.push(bot);
            addLog(state, 'system', `${bot.name} (${bot.botDifficulty}) joined the lobby.`, bot.id);
            return { ok: true, state };
        }
        case 'FILL_WITH_BOTS': {
            if (state.phase !== 'LOBBY')
                return { ok: false, error: 'Game already started', state: prevState };
            if (!actor.isHost)
                return { ok: false, error: 'Only host can fill bots', state: prevState };
            const diff = action.difficulty || 'medium';
            while (state.players.length < MIN_PLAYERS) {
                const usedNames = new Set(state.players.map((p) => p.name));
                const botName = BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot ${state.players.length + 1}`;
                const bot = createPlayer(botName, state.players, {
                    isBot: true,
                    botDifficulty: diff,
                    startingCash: state.rules.startingCash,
                });
                state.players.push(bot);
                addLog(state, 'system', `${bot.name} (${diff}) filled an empty slot.`, bot.id);
            }
            return { ok: true, state };
        }
        case 'REMOVE_PLAYER': {
            if (state.phase !== 'LOBBY')
                return { ok: false, error: 'Cannot remove after start', state: prevState };
            if (!actor.isHost && actorId !== action.targetPlayerId) {
                return { ok: false, error: 'Only host can remove players', state: prevState };
            }
            const target = getPlayerById(state, action.targetPlayerId);
            if (!target || target.isHost)
                return { ok: false, error: 'Cannot remove host', state: prevState };
            state.players = state.players.filter((p) => p.id !== action.targetPlayerId);
            addLog(state, 'system', `${target.name} left the lobby.`);
            return { ok: true, state };
        }
        case 'START_GAME': {
            if (state.phase !== 'LOBBY')
                return { ok: false, error: 'Game already started', state: prevState };
            if (!actor.isHost)
                return { ok: false, error: 'Only host can start', state: prevState };
            if (state.players.length < MIN_PLAYERS) {
                return { ok: false, error: `Need at least ${MIN_PLAYERS} players to start`, state: prevState };
            }
            if (state.players.length > MAX_PLAYERS) {
                return { ok: false, error: `Maximum ${MAX_PLAYERS} players allowed`, state: prevState };
            }
            for (const p of state.players) {
                p.cash = state.rules.startingCash;
                p.position = 0;
                p.inJail = false;
                p.jailTurns = 0;
                p.bankrupt = false;
            }
            state.phase = 'ROLL';
            state.currentPlayerIndex = 0;
            state.turnNumber = 1;
            addLog(state, 'system', `Game started with ${state.players.length} players! ${state.players[0].name}'s turn.`);
            return { ok: true, state };
        }
        case 'COLLECT_RENT': {
            if (!state.pendingRent)
                return { ok: false, error: 'No pending rent', state: prevState };
            if (actorId !== state.pendingRent.toPlayerId && !actor.isHost) {
                return { ok: false, error: 'Only the property owner can collect this rent', state: prevState };
            }
            const pr = state.pendingRent;
            const from = getPlayerById(state, pr.fromPlayerId);
            const to = getPlayerById(state, pr.toPlayerId);
            state.pendingRent = null;
            if (from && to && !from.bankrupt && !to.bankrupt) {
                const paid = applyCharge(state, from, pr.amount, to.id, pr.reason);
                if (paid) {
                    addLog(state, 'rent', `${to.name} collected ${formatINR(pr.amount)} rent from ${from.name}!`, to.id);
                }
            }
            return { ok: true, state };
        }
        case 'PAY_BAIL': {
            if (!isCurrentTurn)
                return { ok: false, error: 'Not your turn', state: prevState };
            if (state.phase !== 'ROLL')
                return { ok: false, error: 'Pay bail before rolling', state: prevState };
            if (!actor.inJail)
                return { ok: false, error: 'Not in Jail', state: prevState };
            if (actor.cash < state.rules.bailAmount) {
                return { ok: false, error: `Need ${formatINR(state.rules.bailAmount)} to pay bail`, state: prevState };
            }
            actor.cash -= state.rules.bailAmount;
            if (state.rules.freeParkingJackpot)
                state.freeParkingPot += state.rules.bailAmount;
            actor.inJail = false;
            actor.jailTurns = 0;
            addLog(state, 'jail', `${actor.name} paid ${formatINR(state.rules.bailAmount)} bail and is out of Jail!`, actor.id);
            return { ok: true, state };
        }
        case 'USE_JAIL_CARD': {
            if (!isCurrentTurn)
                return { ok: false, error: 'Not your turn', state: prevState };
            if (state.phase !== 'ROLL')
                return { ok: false, error: 'Use card before rolling', state: prevState };
            if (!actor.inJail)
                return { ok: false, error: 'Not in Jail', state: prevState };
            if (actor.getOutOfJailCards <= 0)
                return { ok: false, error: 'No Get Out of Jail Free card', state: prevState };
            actor.getOutOfJailCards -= 1;
            actor.inJail = false;
            actor.jailTurns = 0;
            addLog(state, 'jail', `${actor.name} used a Get Out of Jail Free card!`, actor.id);
            return { ok: true, state };
        }
        case 'ROLL_DICE': {
            if (!isCurrentTurn)
                return { ok: false, error: 'Not your turn', state: prevState };
            if (state.phase !== 'ROLL')
                return { ok: false, error: 'Cannot roll right now', state: prevState };
            if (state.pendingDebt)
                return { ok: false, error: 'Resolve your pending debt first', state: prevState };
            // If manual rent was forgotten before the next roll, waive it!
            if (state.pendingRent) {
                const missed = state.pendingRent;
                const owner = getPlayerById(state, missed.toPlayerId);
                addLog(state, 'rent', `${owner?.name ?? 'Owner'} forgot to collect ${formatINR(missed.amount)} rent — waived!`);
                state.pendingRent = null;
            }
            const d1 = 1 + Math.floor(Math.random() * 6);
            const d2 = 1 + Math.floor(Math.random() * 6);
            const total = d1 + d2;
            const isDouble = d1 === d2;
            state.dice = [d1, d2];
            state.diceRollCount += 1;
            state.hasRolledThisTurn = true;
            actor.lastRoll = [d1, d2];
            addLog(state, 'roll', `${actor.name} rolled ${d1} + ${d2} = ${total}${isDouble ? ' (DOUBLES!)' : ''}.`, actor.id);
            if (actor.inJail) {
                if (isDouble) {
                    actor.inJail = false;
                    actor.jailTurns = 0;
                    state.extraTurnGranted = false;
                    addLog(state, 'jail', `${actor.name} rolled doubles and escaped Jail!`, actor.id);
                }
                else {
                    actor.jailTurns += 1;
                    if (actor.jailTurns >= 3) {
                        const bail = state.rules.bailAmount;
                        const paid = applyCharge(state, actor, bail, 'bank', 'Mandatory Jail Bail', true);
                        actor.inJail = false;
                        actor.jailTurns = 0;
                        if (paid) {
                            addLog(state, 'jail', `${actor.name}'s 3rd turn in Jail — paid ${formatINR(bail)} bail and moved.`, actor.id);
                        }
                    }
                    else {
                        addLog(state, 'jail', `${actor.name} stayed in Jail (attempt ${actor.jailTurns}/3).`, actor.id);
                        state.phase = 'END_TURN';
                        return { ok: true, state };
                    }
                }
            }
            else {
                if (isDouble) {
                    state.consecutiveDoubles += 1;
                    if (state.consecutiveDoubles >= 3) {
                        sendToJail(state, actor, '3 consecutive doubles');
                        state.phase = 'END_TURN';
                        return { ok: true, state };
                    }
                    state.extraTurnGranted = true;
                }
                else {
                    state.consecutiveDoubles = 0;
                    state.extraTurnGranted = false;
                }
            }
            const from = actor.position;
            const to = (from + total) % 40;
            const passedStart = from + total >= 40;
            actor.position = to;
            if (passedStart) {
                actor.cash += state.rules.startSalary;
                addLog(state, 'info', `${actor.name} passed START and collected ${formatINR(state.rules.startSalary)}.`, actor.id);
            }
            state.lastMove = {
                playerId: actor.id,
                from,
                to,
                steps: total,
                passedStart,
                rollId: state.diceRollCount,
            };
            state.phase = 'MOVING';
            return { ok: true, state };
        }
        case 'FINISH_MOVE': {
            if (state.phase !== 'MOVING')
                return { ok: true, state: prevState };
            const player = getCurrentPlayer(state);
            const total = state.dice ? state.dice[0] + state.dice[1] : 0;
            resolveTileLanding(state, player, total, false);
            return { ok: true, state };
        }
        case 'BUY_PROPERTY': {
            if (!isCurrentTurn)
                return { ok: false, error: 'Not your turn', state: prevState };
            if (state.phase !== 'ACTION' || state.pendingTileActionId !== action.tileId) {
                return { ok: false, error: 'Cannot buy this property now', state: prevState };
            }
            const tile = getTile(action.tileId);
            const prop = state.properties[action.tileId];
            if (!tile.price || !prop || prop.ownerId)
                return { ok: false, error: 'Property unavailable', state: prevState };
            if (actor.cash < tile.price)
                return { ok: false, error: `Need ${formatINR(tile.price)}`, state: prevState };
            actor.cash -= tile.price;
            prop.ownerId = actor.id;
            state.pendingTileActionId = null;
            addLog(state, 'buy', `${actor.name} bought ${tile.name} for ${formatINR(tile.price)}.`, actor.id);
            state.phase = 'END_TURN';
            return { ok: true, state };
        }
        case 'DECLINE_PROPERTY': {
            if (!isCurrentTurn)
                return { ok: false, error: 'Not your turn', state: prevState };
            if (state.phase !== 'ACTION' || state.pendingTileActionId !== action.tileId) {
                return { ok: false, error: 'No property to decline', state: prevState };
            }
            const tile = getTile(action.tileId);
            if (state.rules.skipAuctions) {
                state.pendingTileActionId = null;
                addLog(state, 'info', `${actor.name} skipped buying ${tile.name}.`, actor.id);
                state.phase = 'END_TURN';
            }
            else {
                addLog(state, 'auction', `${actor.name} passed on ${tile.name} — opening auction!`, actor.id);
                startAuction(state, action.tileId);
            }
            return { ok: true, state };
        }
        case 'PLACE_BID': {
            if (state.phase !== 'AUCTION' || !state.auction) {
                return { ok: false, error: 'No active auction', state: prevState };
            }
            if (actor.bankrupt)
                return { ok: false, error: 'Bankrupt players cannot bid', state: prevState };
            if (state.auction.passedPlayerIds.includes(actorId)) {
                return { ok: false, error: 'You already passed this auction', state: prevState };
            }
            const minBid = state.auction.currentBid === 0 ? state.auction.startingBid : state.auction.currentBid + 50;
            const bid = Math.floor(action.amount);
            if (bid < minBid)
                return { ok: false, error: `Minimum bid is ${formatINR(minBid)}`, state: prevState };
            if (bid > actor.cash)
                return { ok: false, error: 'Insufficient cash for bid', state: prevState };
            state.auction.currentBid = bid;
            state.auction.highestBidderId = actorId;
            // Extend timer slightly so others have time to react
            const now = Date.now();
            state.auction.endsAt = Math.max(state.auction.endsAt, now + 8000);
            addLog(state, 'auction', `${actor.name} bid ${formatINR(bid)} for ${getTile(state.auction.tileId).name}!`, actorId);
            return { ok: true, state };
        }
        case 'PASS_AUCTION': {
            if (state.phase !== 'AUCTION' || !state.auction) {
                return { ok: false, error: 'No active auction', state: prevState };
            }
            if (!state.auction.passedPlayerIds.includes(actorId)) {
                state.auction.passedPlayerIds.push(actorId);
                addLog(state, 'auction', `${actor.name} passed the auction.`, actorId);
            }
            const remaining = state.auction.eligiblePlayerIds.filter((id) => !state.auction.passedPlayerIds.includes(id));
            if (remaining.length === 0 ||
                (remaining.length === 1 && state.auction.highestBidderId === remaining[0])) {
                return applyGameAction(state, actorId, { type: 'FINALIZE_AUCTION' });
            }
            return { ok: true, state };
        }
        case 'FINALIZE_AUCTION': {
            if (state.phase !== 'AUCTION' || !state.auction)
                return { ok: true, state: prevState };
            const auc = state.auction;
            const tile = getTile(auc.tileId);
            const prop = state.properties[auc.tileId];
            if (auc.highestBidderId && auc.currentBid > 0 && prop && !prop.ownerId) {
                const winner = getPlayerById(state, auc.highestBidderId);
                if (winner && winner.cash >= auc.currentBid) {
                    winner.cash -= auc.currentBid;
                    prop.ownerId = winner.id;
                    addLog(state, 'auction', `${winner.name} won ${tile.name} at auction for ${formatINR(auc.currentBid)}!`, winner.id);
                }
            }
            else {
                addLog(state, 'auction', `No bids for ${tile.name} — remains with the Bank.`);
            }
            state.auction = null;
            state.phase = 'END_TURN';
            return { ok: true, state };
        }
        case 'BUILD_HOUSE': {
            const check = canBuildHouse(state, actorId, action.tileId);
            if (!check.ok)
                return { ok: false, error: check.reason, state: prevState };
            const tile = getTile(action.tileId);
            const prop = state.properties[action.tileId];
            actor.cash -= tile.houseCost;
            prop.houses += 1;
            const label = prop.houses === 5 ? 'a Hotel' : `House #${prop.houses}`;
            addLog(state, 'build', `${actor.name} built ${label} on ${tile.name} (${formatINR(tile.houseCost)}).`, actor.id);
            return { ok: true, state };
        }
        case 'SELL_HOUSE': {
            const check = canSellHouse(state, actorId, action.tileId);
            if (!check.ok)
                return { ok: false, error: check.reason, state: prevState };
            const tile = getTile(action.tileId);
            const prop = state.properties[action.tileId];
            const refund = Math.floor(tile.houseCost / 2);
            prop.houses -= 1;
            actor.cash += refund;
            addLog(state, 'build', `${actor.name} sold a building on ${tile.name} for ${formatINR(refund)}.`, actor.id);
            return { ok: true, state };
        }
        case 'MORTGAGE_PROPERTY': {
            const check = canMortgageProperty(state, actorId, action.tileId);
            if (!check.ok)
                return { ok: false, error: check.reason, state: prevState };
            const tile = getTile(action.tileId);
            const prop = state.properties[action.tileId];
            const value = tile.mortgage ?? Math.floor((tile.price ?? 0) / 2);
            prop.mortgaged = true;
            actor.cash += value;
            addLog(state, 'info', `${actor.name} mortgaged ${tile.name} for ${formatINR(value)}.`, actor.id);
            return { ok: true, state };
        }
        case 'UNMORTGAGE_PROPERTY': {
            const check = canUnmortgageProperty(state, actorId, action.tileId);
            if (!check.ok)
                return { ok: false, error: check.reason, state: prevState };
            const tile = getTile(action.tileId);
            const prop = state.properties[action.tileId];
            const cost = getUnmortgageCost(action.tileId);
            prop.mortgaged = false;
            actor.cash -= cost;
            addLog(state, 'info', `${actor.name} unmortgaged ${tile.name} for ${formatINR(cost)} (incl. 10% interest).`, actor.id);
            return { ok: true, state };
        }
        case 'PAY_DEBT': {
            if (!state.pendingDebt || state.pendingDebt.playerId !== actorId) {
                return { ok: false, error: 'No pending debt', state: prevState };
            }
            const debt = state.pendingDebt;
            if (actor.cash < debt.amount) {
                return { ok: false, error: `Still short by ${formatINR(debt.amount - actor.cash)}`, state: prevState };
            }
            actor.cash -= debt.amount;
            if (debt.creditorId === 'bank') {
                if (state.rules.freeParkingJackpot && debt.reason.toLowerCase().includes('tax')) {
                    state.freeParkingPot += debt.amount;
                }
            }
            else {
                const creditor = getPlayerById(state, debt.creditorId);
                if (creditor && !creditor.bankrupt)
                    creditor.cash += debt.amount;
            }
            addLog(state, 'rent', `${actor.name} settled debt of ${formatINR(debt.amount)} (${debt.reason}).`, actor.id);
            state.pendingDebt = null;
            return { ok: true, state };
        }
        case 'DECLARE_BANKRUPTCY': {
            const debtor = getPlayerById(state, actorId);
            if (!debtor || debtor.bankrupt)
                return { ok: false, error: 'Already bankrupt', state: prevState };
            const creditorId = state.pendingDebt?.playerId === actorId ? state.pendingDebt.creditorId : 'bank';
            debtor.bankrupt = true;
            debtor.inJail = false;
            if (creditorId === 'bank') {
                for (const prop of Object.values(state.properties)) {
                    if (prop.ownerId === debtor.id) {
                        prop.ownerId = null;
                        prop.houses = 0;
                        prop.mortgaged = false;
                    }
                }
                debtor.cash = 0;
                debtor.getOutOfJailCards = 0;
                addLog(state, 'bankrupt', `💥 ${debtor.name} went bankrupt! Their properties returned to the Bank.`, debtor.id);
            }
            else {
                const creditor = getPlayerById(state, creditorId);
                if (creditor && !creditor.bankrupt) {
                    creditor.cash += Math.max(0, debtor.cash);
                    creditor.getOutOfJailCards += debtor.getOutOfJailCards;
                    for (const prop of Object.values(state.properties)) {
                        if (prop.ownerId === debtor.id) {
                            prop.ownerId = creditor.id;
                        }
                    }
                    addLog(state, 'bankrupt', `💥 ${debtor.name} went bankrupt! All assets transferred to ${creditor.name}.`, debtor.id);
                }
                debtor.cash = 0;
                debtor.getOutOfJailCards = 0;
            }
            if (state.pendingDebt?.playerId === actorId)
                state.pendingDebt = null;
            if (state.pendingRent?.fromPlayerId === actorId || state.pendingRent?.toPlayerId === actorId) {
                state.pendingRent = null;
            }
            if (state.activeTrade?.fromPlayerId === actorId || state.activeTrade?.toPlayerId === actorId) {
                state.activeTrade = null;
            }
            if (checkWinner(state))
                return { ok: true, state };
            if (isCurrentTurn) {
                advanceToNextPlayer(state);
            }
            return { ok: true, state };
        }
        case 'PROPOSE_TRADE': {
            if (state.activeTrade && state.activeTrade.status === 'pending') {
                return { ok: false, error: 'Another trade is currently pending', state: prevState };
            }
            const { offer } = action;
            const from = getPlayerById(state, offer.fromPlayerId);
            const to = getPlayerById(state, offer.toPlayerId);
            if (!from || !to || from.bankrupt || to.bankrupt || from.id === to.id) {
                return { ok: false, error: 'Invalid trade partners', state: prevState };
            }
            if (offer.offerCash < 0 || offer.requestCash < 0)
                return { ok: false, error: 'Cash cannot be negative', state: prevState };
            if (from.cash < offer.offerCash)
                return { ok: false, error: 'You do not have enough cash', state: prevState };
            if (to.cash < offer.requestCash)
                return { ok: false, error: `${to.name} does not have enough cash`, state: prevState };
            if (from.getOutOfJailCards < offer.offerJailCards || to.getOutOfJailCards < offer.requestJailCards) {
                return { ok: false, error: 'Invalid Jail Free card count', state: prevState };
            }
            for (const tid of offer.offerProperties) {
                if (!canTradeProperty(state, tid, from.id)) {
                    return { ok: false, error: `${getTile(tid).name} cannot be traded (sell buildings first)`, state: prevState };
                }
            }
            for (const tid of offer.requestProperties) {
                if (!canTradeProperty(state, tid, to.id)) {
                    return { ok: false, error: `${getTile(tid).name} cannot be traded (sell buildings first)`, state: prevState };
                }
            }
            state.activeTrade = {
                ...offer,
                id: uid('trade'),
                status: 'pending',
                createdAt: Date.now(),
            };
            addLog(state, 'trade', `${from.name} proposed a trade to ${to.name}.`, from.id);
            return { ok: true, state };
        }
        case 'RESPOND_TRADE': {
            const trade = state.activeTrade;
            if (!trade || trade.id !== action.tradeId || trade.status !== 'pending') {
                return { ok: false, error: 'Trade no longer active', state: prevState };
            }
            if (actorId !== trade.toPlayerId) {
                return { ok: false, error: 'Only the recipient can respond', state: prevState };
            }
            const from = getPlayerById(state, trade.fromPlayerId);
            const to = getPlayerById(state, trade.toPlayerId);
            if (!from || !to) {
                state.activeTrade = null;
                return { ok: false, error: 'Players missing', state: prevState };
            }
            if (!action.accept) {
                trade.status = 'rejected';
                addLog(state, 'trade', `${to.name} rejected ${from.name}'s trade offer.`, to.id);
                state.activeTrade = null;
                return { ok: true, state };
            }
            // Re-validate before executing
            if (from.cash < trade.offerCash || to.cash < trade.requestCash) {
                state.activeTrade = null;
                return { ok: false, error: 'Cash balance changed; trade cancelled', state: prevState };
            }
            from.cash -= trade.offerCash;
            to.cash += trade.offerCash;
            to.cash -= trade.requestCash;
            from.cash += trade.requestCash;
            from.getOutOfJailCards -= trade.offerJailCards;
            to.getOutOfJailCards += trade.offerJailCards;
            to.getOutOfJailCards -= trade.requestJailCards;
            from.getOutOfJailCards += trade.requestJailCards;
            for (const tid of trade.offerProperties) {
                if (state.properties[tid])
                    state.properties[tid].ownerId = to.id;
            }
            for (const tid of trade.requestProperties) {
                if (state.properties[tid])
                    state.properties[tid].ownerId = from.id;
            }
            addLog(state, 'trade', `🤝 Trade completed between ${from.name} and ${to.name}!`, to.id);
            state.activeTrade = null;
            return { ok: true, state };
        }
        case 'CANCEL_TRADE': {
            if (!state.activeTrade || state.activeTrade.id !== action.tradeId) {
                return { ok: false, error: 'Trade not found', state: prevState };
            }
            if (actorId !== state.activeTrade.fromPlayerId) {
                return { ok: false, error: 'Only proposer can cancel', state: prevState };
            }
            addLog(state, 'trade', `${actor.name} cancelled their trade offer.`, actor.id);
            state.activeTrade = null;
            return { ok: true, state };
        }
        case 'OPEN_PHASE': {
            if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER' || state.phase === 'AUCTION') {
                return { ok: false, error: 'Unavailable right now', state: prevState };
            }
            state.previousPhase = state.phase;
            state.phase = action.phase;
            return { ok: true, state };
        }
        case 'CLOSE_OVERLAY': {
            if (state.phase === 'BUILD' || state.phase === 'TRADE') {
                state.phase = state.previousPhase || (state.hasRolledThisTurn ? 'END_TURN' : 'ROLL');
                state.previousPhase = undefined;
            }
            return { ok: true, state };
        }
        case 'END_TURN': {
            if (!isCurrentTurn)
                return { ok: false, error: 'Not your turn', state: prevState };
            if (state.phase !== 'END_TURN' && state.phase !== 'BUILD' && state.phase !== 'TRADE') {
                return { ok: false, error: 'Finish your turn action first', state: prevState };
            }
            if (state.pendingDebt) {
                return { ok: false, error: 'Settle your pending debt or declare bankruptcy first', state: prevState };
            }
            if (state.extraTurnGranted && !actor.inJail && !actor.bankrupt) {
                state.extraTurnGranted = false;
                state.hasRolledThisTurn = false;
                state.pendingTileActionId = null;
                state.phase = 'ROLL';
                addLog(state, 'roll', `${actor.name} gets an extra turn for rolling doubles!`, actor.id);
                return { ok: true, state };
            }
            advanceToNextPlayer(state);
            return { ok: true, state };
        }
        default:
            return { ok: false, error: 'Unknown action', state: prevState };
    }
}
function advanceToNextPlayer(state) {
    const n = state.players.length;
    let nextIdx = (state.currentPlayerIndex + 1) % n;
    let guard = 0;
    while (state.players[nextIdx].bankrupt && guard < n) {
        nextIdx = (nextIdx + 1) % n;
        guard += 1;
    }
    state.currentPlayerIndex = nextIdx;
    state.hasRolledThisTurn = false;
    state.extraTurnGranted = false;
    state.consecutiveDoubles = 0;
    state.pendingTileActionId = null;
    state.previousPhase = undefined;
    state.turnNumber += 1;
    state.phase = 'ROLL';
    addLog(state, 'info', `— ${state.players[nextIdx].name}'s turn —`, state.players[nextIdx].id);
}
