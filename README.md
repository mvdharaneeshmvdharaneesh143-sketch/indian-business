# Indian Business — Classic Real-Time Board Game

A complete, responsive, real-time web application for the classic Indian **Business** board game (inspired by Indian Monopoly editions), built with **React 19 + TypeScript + Tailwind CSS v4**, **Node.js + Express + Socket.IO**, and a shared deterministic rules engine.

## Features

### Game Modes & Player Limits
- **Strict 4–7 Player Range:** Every match requires a minimum of **4** and a maximum of **7** players.
- **Solo vs. AI:** Play against 3 to 6 AI bots with selectable difficulty (**Easy**, **Medium**, **Hard**). Bots evaluate monopolies, bid in live auctions, build evenly, respond to trades, and mortgage/sell houses when low on cash.
- **Online Multiplayer:** Real-time rooms with a 5-character room code, host option to add AI bots / fill empty slots to 4, in-game chat drawer, and **automatic state persistence & reconnect** on page refresh.
- **Pass & Play (Local):** Play on a single device with 4–7 players (mix human players and AI bots if desired).

### Board & Rules Engine
- **40-Square Indian Board:** 8 color groups (Panaji, Varanasi, Kochi, Mysuru, Shimla, Chandigarh, Indore, Surat, Nagpur, Lucknow, Jaipur, Ahmedabad, Pune, Kolkata, Hyderabad, Chennai, Bengaluru, Gurugram, Noida, New Delhi, South Mumbai, Mumbai), 4 Railways/Airports, 2 Utilities (Electric Company, Water Works), and special tiles (START, Jail / Just Visiting, Rest House / Free Parking, Go To Jail, Income Tax, Wealth Tax, Chance, Community Chest / Treasure).
- **Deterministic State Machine:** Phases `LOBBY`, `ROLL`, `MOVING`, `ACTION`, `AUCTION`, `TRADE`, `BUILD`, `END_TURN`, `GAME_OVER`.
- **Full Rules:** Doubles extra turn (3 consecutive doubles → Jail), live timed property auctions, double base rent for full color group monopolies, **Even Building rule** (max 1-house difference across group; 4 houses → 1 hotel), interactive trading of unbuilt properties/cash/Jail Free cards, mortgaging (+10% interest to unmortgage), debt resolution, and clean bankruptcy transfer.
- **Configurable House Rules:** Starting cash (`₹10,000`–`₹30,000`), START salary (`₹1,500`–`₹2,500`), Rest House tax jackpot, skip auctions, collect rent while in Jail, and manual "Collect Rent" button.
- **Audio:** Built-in Web Audio API sound synthesizer with mute toggle (zero external audio dependencies).

## Running Locally

### Prerequisites
- Node.js 18+ (tested on v26)

### 1. Install Dependencies
```bash
npm install
```

### 2. Development Mode (Frontend + Multiplayer Server)
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173`
- Backend (Express + Socket.IO): `http://localhost:3001` (proxied automatically by Vite)

> Note: **Solo vs. AI** and **Pass & Play** run cleanly right in the browser, while **Online Multiplayer** uses the server-authoritative Socket.IO backend.

### 3. Production Build & Start
```bash
npm run build
npm start
```
The Express server serves the compiled React app and Socket.IO backend together on `http://localhost:3001` (or `process.env.PORT`).

## Deploying

You can deploy this as a single Node.js web service on **Render**, **Railway**, **Fly.io**, or any VPS:
- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Environment variable:** `PORT` (provided automatically by most hosts)

Room states are persisted to `server/data/rooms.json` (last 24 hours). For multi-instance horizontal scaling, swap the in-memory `rooms` map in `server/index.ts` for Redis or Postgres.

## Project Structure
```
src/
  shared/          # Shared deterministic TypeScript rules engine
    types.ts       # State machine types, house rules, tokens, color groups
    board.ts       # 40 Indian board tiles & grid positioning
    cards.ts       # Chance & Community Chest (Treasure) decks
    engine.ts      # Action validator & reducer
    ai.ts          # Smart AI decision engine (Easy / Medium / Hard)
  components/      # React UI (Board, Dice3D, LobbyScreen, TitleDeedModal, AuctionModal, TradeModal, PlayerDashboard, LogAndChat)
  utils/sound.ts   # Web Audio API sound synthesizer
  App.tsx          # App shell & Socket.IO / local mode controller
server/
  index.ts         # Express + Socket.IO server-authoritative backend with JSON persistence
```
