import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { getNextBotDecision } from '../src/shared/ai.js';
import { addLog, applyGameAction, createGameState, createPlayer, generateRoomCode, MAX_PLAYERS, } from '../src/shared/engine.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const app = express();
app.use(cors());
app.use(express.json());
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
});
const rooms = new Map();
const socketSession = new Map();
const botTimers = new Map();
const auctionTimers = new Map();
let saveTimeout = null;
function ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}
function loadRoomsFromDisk() {
    try {
        ensureDataDir();
        if (!fs.existsSync(ROOMS_FILE))
            return;
        const raw = fs.readFileSync(ROOMS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        const cutoff = Date.now() - 1000 * 60 * 60 * 24; // keep rooms from last 24h
        for (const [code, state] of Object.entries(parsed)) {
            if (state.updatedAt >= cutoff) {
                for (const p of state.players) {
                    if (!p.isBot)
                        p.connected = false;
                }
                rooms.set(code, state);
            }
        }
        console.log(`Loaded ${rooms.size} persisted room(s).`);
    }
    catch (err) {
        console.error('Failed to load rooms from disk:', err);
    }
}
function scheduleSaveRooms() {
    if (saveTimeout)
        clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
        try {
            ensureDataDir();
            const obj = {};
            for (const [code, state] of rooms.entries()) {
                obj[code] = state;
            }
            fs.writeFileSync(ROOMS_FILE, JSON.stringify(obj, null, 2), 'utf-8');
        }
        catch (err) {
            console.error('Failed to persist rooms:', err);
        }
    }, 400);
}
function sanitizeStateForBroadcast(state) {
    // Hide reconnect tokens from other players
    return {
        ...state,
        players: state.players.map((p) => ({ ...p, reconnectToken: undefined })),
    };
}
function broadcastRoom(roomCode) {
    const state = rooms.get(roomCode);
    if (!state)
        return;
    io.to(roomCode).emit('state_update', sanitizeStateForBroadcast(state));
    scheduleSaveRooms();
    scheduleBotTick(roomCode);
    scheduleAuctionCheck(roomCode);
}
function scheduleAuctionCheck(roomCode) {
    const prev = auctionTimers.get(roomCode);
    if (prev)
        clearTimeout(prev);
    auctionTimers.delete(roomCode);
    const state = rooms.get(roomCode);
    if (!state || state.phase !== 'AUCTION' || !state.auction)
        return;
    const wait = Math.max(150, state.auction.endsAt - Date.now() + 100);
    const timer = setTimeout(() => {
        const current = rooms.get(roomCode);
        if (!current || current.phase !== 'AUCTION' || !current.auction)
            return;
        if (Date.now() >= current.auction.endsAt) {
            const host = current.players[0];
            const res = applyGameAction(current, host.id, { type: 'FINALIZE_AUCTION' });
            if (res.ok) {
                rooms.set(roomCode, res.state);
                broadcastRoom(roomCode);
            }
        }
        else {
            scheduleAuctionCheck(roomCode);
        }
    }, wait);
    auctionTimers.set(roomCode, timer);
}
function scheduleBotTick(roomCode) {
    const prev = botTimers.get(roomCode);
    if (prev)
        clearTimeout(prev);
    botTimers.delete(roomCode);
    const state = rooms.get(roomCode);
    if (!state || state.phase === 'LOBBY' || state.phase === 'GAME_OVER')
        return;
    const decision = getNextBotDecision(state);
    if (!decision)
        return;
    const timer = setTimeout(() => {
        const current = rooms.get(roomCode);
        if (!current)
            return;
        const nextDecision = getNextBotDecision(current);
        if (!nextDecision)
            return;
        const res = applyGameAction(current, nextDecision.actorId, nextDecision.action);
        if (res.ok) {
            rooms.set(roomCode, res.state);
            broadcastRoom(roomCode);
        }
    }, decision.delayMs);
    botTimers.set(roomCode, timer);
}
io.on('connection', (socket) => {
    socket.on('create_room', (payload, cb) => {
        try {
            let code = generateRoomCode();
            while (rooms.has(code))
                code = generateRoomCode();
            const host = createPlayer(payload.playerName || 'Host', [], {
                isHost: true,
                startingCash: payload.rules?.startingCash,
            });
            const state = createGameState(code, 'multiplayer', host, payload.rules);
            rooms.set(code, state);
            socket.join(code);
            socketSession.set(socket.id, { roomCode: code, playerId: host.id });
            scheduleSaveRooms();
            cb?.({
                ok: true,
                roomCode: code,
                playerId: host.id,
                reconnectToken: host.reconnectToken,
                state: sanitizeStateForBroadcast(state),
            });
        }
        catch (err) {
            cb?.({ ok: false, error: 'Failed to create room' });
        }
    });
    socket.on('join_room', (payload, cb) => {
        const code = (payload.roomCode || '').trim().toUpperCase();
        const state = rooms.get(code);
        if (!state)
            return cb?.({ ok: false, error: 'Room not found' });
        if (state.phase !== 'LOBBY')
            return cb?.({ ok: false, error: 'Match already in progress' });
        if (state.players.length >= MAX_PLAYERS) {
            return cb?.({ ok: false, error: `Room is full (max ${MAX_PLAYERS} players)` });
        }
        const player = createPlayer(payload.playerName || `Player ${state.players.length + 1}`, state.players, {
            startingCash: state.rules.startingCash,
        });
        state.players.push(player);
        state.updatedAt = Date.now();
        addLog(state, 'system', `${player.name} joined the room.`, player.id);
        socket.join(code);
        socketSession.set(socket.id, { roomCode: code, playerId: player.id });
        broadcastRoom(code);
        cb?.({
            ok: true,
            roomCode: code,
            playerId: player.id,
            reconnectToken: player.reconnectToken,
            state: sanitizeStateForBroadcast(state),
        });
    });
    socket.on('reconnect_room', (payload, cb) => {
        const code = (payload.roomCode || '').trim().toUpperCase();
        const state = rooms.get(code);
        if (!state)
            return cb?.({ ok: false, error: 'Room expired or not found' });
        const player = state.players.find((p) => p.id === payload.playerId && p.reconnectToken === payload.reconnectToken);
        if (!player)
            return cb?.({ ok: false, error: 'Session token invalid' });
        player.connected = true;
        state.updatedAt = Date.now();
        socket.join(code);
        socketSession.set(socket.id, { roomCode: code, playerId: player.id });
        addLog(state, 'system', `${player.name} reconnected.`, player.id);
        broadcastRoom(code);
        cb?.({ ok: true, state: sanitizeStateForBroadcast(state) });
    });
    socket.on('game_action', (payload, cb) => {
        const sess = socketSession.get(socket.id);
        if (!sess)
            return cb?.({ ok: false, error: 'Not in a room' });
        const state = rooms.get(sess.roomCode);
        if (!state)
            return cb?.({ ok: false, error: 'Room not found' });
        const result = applyGameAction(state, sess.playerId, payload.action);
        if (!result.ok) {
            return cb?.({ ok: false, error: result.error });
        }
        rooms.set(sess.roomCode, result.state);
        broadcastRoom(sess.roomCode);
        cb?.({ ok: true });
    });
    socket.on('send_chat', (payload) => {
        const sess = socketSession.get(socket.id);
        if (!sess)
            return;
        const state = rooms.get(sess.roomCode);
        if (!state)
            return;
        const player = state.players.find((p) => p.id === sess.playerId);
        if (!player)
            return;
        const text = (payload.text || '').trim().slice(0, 240);
        if (!text)
            return;
        state.chat.push({
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            playerId: player.id,
            playerName: player.name,
            tokenColor: player.tokenColor,
            text,
            timestamp: Date.now(),
        });
        if (state.chat.length > 100)
            state.chat = state.chat.slice(-100);
        broadcastRoom(sess.roomCode);
    });
    socket.on('leave_room', () => {
        const sess = socketSession.get(socket.id);
        if (!sess)
            return;
        socket.leave(sess.roomCode);
        socketSession.delete(socket.id);
        const state = rooms.get(sess.roomCode);
        if (!state)
            return;
        const player = state.players.find((p) => p.id === sess.playerId);
        if (player && state.phase === 'LOBBY') {
            if (player.isHost) {
                const nextHuman = state.players.find((p) => p.id !== player.id && !p.isBot);
                if (nextHuman) {
                    nextHuman.isHost = true;
                }
            }
            state.players = state.players.filter((p) => p.id !== player.id);
            if (state.players.length === 0) {
                rooms.delete(sess.roomCode);
                scheduleSaveRooms();
                return;
            }
            addLog(state, 'system', `${player.name} left the room.`);
            broadcastRoom(sess.roomCode);
        }
        else if (player) {
            player.connected = false;
            broadcastRoom(sess.roomCode);
        }
    });
    socket.on('disconnect', () => {
        const sess = socketSession.get(socket.id);
        if (!sess)
            return;
        socketSession.delete(socket.id);
        const state = rooms.get(sess.roomCode);
        if (!state)
            return;
        const player = state.players.find((p) => p.id === sess.playerId);
        if (player) {
            player.connected = false;
            state.updatedAt = Date.now();
            broadcastRoom(sess.roomCode);
        }
    });
});
app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, uptime: process.uptime() });
});
app.get('/api/room/:code', (req, res) => {
    const code = (req.params.code || '').toUpperCase();
    const state = rooms.get(code);
    if (!state)
        return res.status(404).json({ ok: false, error: 'Room not found' });
    res.json({
        ok: true,
        roomCode: code,
        phase: state.phase,
        playerCount: state.players.length,
        maxPlayers: MAX_PLAYERS,
    });
});
// Serve built frontend in production
const distDir = path.resolve(__dirname, '..', '..', 'dist');
const altDistDir = path.resolve(__dirname, '..', 'dist');
const staticDir = fs.existsSync(distDir) ? distDir : altDistDir;
if (fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get('*', (_req, res) => {
        res.sendFile(path.join(staticDir, 'index.html'));
    });
}
loadRoomsFromDisk();
const PORT = Number(process.env.PORT || 3001);
server.listen(PORT, () => {
    console.log(`Indian Business server listening on http://localhost:${PORT}`);
});
