import { BOARD_TILES, getTile } from './board.js';
import { canBuildHouse, canMortgageProperty, canSellHouse, getCurrentPlayer, getPlayerById, hasFullGroup, } from './engine.js';
import { GROUP_META } from './types.js';
function getCashReserve(bot) {
    if (bot.botDifficulty === 'hard')
        return 1800;
    if (bot.botDifficulty === 'medium')
        return 1200;
    return 500;
}
function evaluatesPropertyValue(state, bot, tileId) {
    const tile = getTile(tileId);
    if (!tile.price)
        return 0;
    let score = tile.price;
    if (tile.group) {
        const groupIds = GROUP_META[tile.group].tileIds;
        const ownedByBot = groupIds.filter((id) => state.properties[id]?.ownerId === bot.id).length;
        const ownedByOthers = groupIds.filter((id) => state.properties[id]?.ownerId && state.properties[id]?.ownerId !== bot.id).length;
        // Completing a monopoly is huge!
        if (ownedByBot === groupIds.length - 1)
            score *= 1.65;
        else if (ownedByBot > 0 && ownedByOthers === 0)
            score *= 1.25;
        // Blocking another player's monopoly
        if (ownedByOthers === groupIds.length - 1)
            score *= bot.botDifficulty === 'hard' ? 1.45 : 1.15;
    }
    if (tile.kind === 'rail') {
        score *= 1.15;
    }
    if (bot.botDifficulty === 'easy')
        score *= 0.8 + Math.random() * 0.35;
    return Math.round(score);
}
/**
 * Returns the next action an AI bot should take in the current game state, or null if waiting on humans.
 */
export function getNextBotDecision(state) {
    if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER')
        return null;
    // 1. Handle active trade directed at a bot
    if (state.activeTrade && state.activeTrade.status === 'pending') {
        const target = getPlayerById(state, state.activeTrade.toPlayerId);
        if (target && target.isBot && !target.bankrupt) {
            const t = state.activeTrade;
            const offerVal = t.offerCash +
                t.offerJailCards * 400 +
                t.offerProperties.reduce((sum, id) => sum + evaluatesPropertyValue(state, target, id), 0);
            const reqVal = t.requestCash +
                t.requestJailCards * 400 +
                t.requestProperties.reduce((sum, id) => sum + evaluatesPropertyValue(state, target, id), 0);
            const accept = target.botDifficulty === 'easy'
                ? offerVal >= reqVal * 0.85
                : target.botDifficulty === 'medium'
                    ? offerVal >= reqVal * 1.05
                    : offerVal >= reqVal * 1.18;
            return {
                actorId: target.id,
                action: { type: 'RESPOND_TRADE', tradeId: t.id, accept },
                delayMs: 1100,
            };
        }
    }
    // 2. Manual collect rent for a bot owner
    if (state.pendingRent) {
        const owner = getPlayerById(state, state.pendingRent.toPlayerId);
        if (owner && owner.isBot && !owner.bankrupt) {
            // Easy bots occasionally forget!
            const remember = owner.botDifficulty === 'easy' ? Math.random() < 0.65 : true;
            if (remember) {
                return {
                    actorId: owner.id,
                    action: { type: 'COLLECT_RENT' },
                    delayMs: 650,
                };
            }
        }
    }
    // 3. Handle Auction bidding for any eligible bot
    if (state.phase === 'AUCTION' && state.auction) {
        const auc = state.auction;
        const minBid = auc.currentBid === 0 ? auc.startingBid : auc.currentBid + 50;
        const bots = state.players.filter((p) => p.isBot &&
            !p.bankrupt &&
            !auc.passedPlayerIds.includes(p.id) &&
            auc.highestBidderId !== p.id);
        if (bots.length === 0) {
            if (Date.now() >= auc.endsAt) {
                return { actorId: state.players[0].id, action: { type: 'FINALIZE_AUCTION' }, delayMs: 250 };
            }
            return null;
        }
        const bot = bots[Math.floor(Math.random() * bots.length)];
        const maxWilling = Math.min(bot.cash - (bot.botDifficulty === 'hard' ? 400 : 100), Math.round(evaluatesPropertyValue(state, bot, auc.tileId) * (bot.botDifficulty === 'hard' ? 0.95 : 0.8)));
        if (minBid <= maxWilling && bot.cash >= minBid) {
            const bump = bot.botDifficulty === 'hard' && maxWilling - minBid > 300 ? 100 : 50;
            const bid = Math.min(maxWilling, auc.currentBid === 0 ? auc.startingBid : auc.currentBid + bump);
            return {
                actorId: bot.id,
                action: { type: 'PLACE_BID', amount: bid },
                delayMs: 850 + Math.floor(Math.random() * 500),
            };
        }
        else {
            return {
                actorId: bot.id,
                action: { type: 'PASS_AUCTION' },
                delayMs: 650,
            };
        }
    }
    // 4. Handle pending debt for any bot
    if (state.pendingDebt) {
        const debtor = getPlayerById(state, state.pendingDebt.playerId);
        if (debtor && debtor.isBot && !debtor.bankrupt) {
            if (debtor.cash >= state.pendingDebt.amount) {
                return { actorId: debtor.id, action: { type: 'PAY_DEBT' }, delayMs: 650 };
            }
            // Try selling a house first
            for (const prop of Object.values(state.properties)) {
                if (prop.ownerId === debtor.id && prop.houses > 0) {
                    if (canSellHouse(state, debtor.id, prop.tileId).ok) {
                        return { actorId: debtor.id, action: { type: 'SELL_HOUSE', tileId: prop.tileId }, delayMs: 550 };
                    }
                }
            }
            // Try mortgaging an unbuilt property
            const candidates = Object.values(state.properties)
                .filter((p) => p.ownerId === debtor.id && !p.mortgaged)
                .sort((a, b) => (getTile(a.tileId).price ?? 0) - (getTile(b.tileId).price ?? 0));
            for (const prop of candidates) {
                if (canMortgageProperty(state, debtor.id, prop.tileId).ok) {
                    return { actorId: debtor.id, action: { type: 'MORTGAGE_PROPERTY', tileId: prop.tileId }, delayMs: 550 };
                }
            }
            return { actorId: debtor.id, action: { type: 'DECLARE_BANKRUPTCY' }, delayMs: 750 };
        }
        return null;
    }
    // 5. Normal turn actions for current bot
    const current = getCurrentPlayer(state);
    if (!current || !current.isBot || current.bankrupt)
        return null;
    if (state.phase === 'MOVING') {
        return { actorId: current.id, action: { type: 'FINISH_MOVE' }, delayMs: 650 };
    }
    if (state.phase === 'ROLL') {
        if (current.inJail) {
            if (current.getOutOfJailCards > 0) {
                return { actorId: current.id, action: { type: 'USE_JAIL_CARD' }, delayMs: 600 };
            }
            if (current.cash > state.rules.bailAmount + 2000 && current.botDifficulty !== 'easy') {
                return { actorId: current.id, action: { type: 'PAY_BAIL' }, delayMs: 600 };
            }
        }
        return { actorId: current.id, action: { type: 'ROLL_DICE' }, delayMs: 850 };
    }
    if (state.phase === 'ACTION' && state.pendingTileActionId !== null) {
        const tileId = state.pendingTileActionId;
        const tile = getTile(tileId);
        const price = tile.price ?? 0;
        const reserve = getCashReserve(current);
        const canAfford = current.cash >= price;
        const wantsToBuy = canAfford &&
            (current.cash - price >= reserve * 0.4 ||
                (tile.group && hasFullGroup({ ...state, properties: { ...state.properties, [tileId]: { tileId, ownerId: current.id, houses: 0, mortgaged: false } } }, current.id, tile.group)) ||
                (current.botDifficulty === 'easy' && Math.random() < 0.72) ||
                current.cash >= price * 1.15);
        if (wantsToBuy) {
            return { actorId: current.id, action: { type: 'BUY_PROPERTY', tileId }, delayMs: 800 };
        }
        return { actorId: current.id, action: { type: 'DECLINE_PROPERTY', tileId }, delayMs: 800 };
    }
    if (state.phase === 'END_TURN') {
        // Smart even building before ending turn
        const reserve = getCashReserve(current);
        if (current.cash > reserve + 600) {
            const groups = Object.keys(GROUP_META);
            for (const g of groups) {
                if (!hasFullGroup(state, current.id, g))
                    continue;
                for (const tid of GROUP_META[g].tileIds) {
                    const tile = getTile(tid);
                    if (tile.houseCost &&
                        current.cash - tile.houseCost >= reserve &&
                        canBuildHouse(state, current.id, tid).ok) {
                        return { actorId: current.id, action: { type: 'BUILD_HOUSE', tileId: tid }, delayMs: 600 };
                    }
                }
            }
        }
        // Occasional smart unmortgage when flush with cash
        for (const tile of BOARD_TILES) {
            const prop = state.properties[tile.id];
            if (prop && prop.ownerId === current.id && prop.mortgaged) {
                const cost = Math.ceil((tile.mortgage ?? 0) * 1.1);
                if (current.cash - cost >= reserve + 1500) {
                    return { actorId: current.id, action: { type: 'UNMORTGAGE_PROPERTY', tileId: tile.id }, delayMs: 600 };
                }
            }
        }
        return { actorId: current.id, action: { type: 'END_TURN' }, delayMs: 750 };
    }
    return null;
}
