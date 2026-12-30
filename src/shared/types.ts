export type GameMode = 'solo' | 'multiplayer' | 'passplay';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export type GamePhase =
  | 'LOBBY'
  | 'ROLL'
  | 'MOVING'
  | 'ACTION'
  | 'AUCTION'
  | 'TRADE'
  | 'BUILD'
  | 'END_TURN'
  | 'GAME_OVER';

export type ColorGroup =
  | 'brown'
  | 'sky'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'blue';

export type TileKind =
  | 'start'
  | 'property'
  | 'rail'
  | 'utility'
  | 'chance'
  | 'treasure'
  | 'tax'
  | 'jail'
  | 'parking'
  | 'gotojail';

export interface BoardTile {
  id: number;
  name: string;
  shortName: string;
  kind: TileKind;
  group?: ColorGroup;
  price?: number;
  mortgage?: number;
  houseCost?: number;
  /** [base, 1h, 2h, 3h, 4h, hotel] */
  rent?: [number, number, number, number, number, number];
  /** For tax squares */
  taxAmount?: number;
  subtitle?: string;
  icon?: string;
}

export interface HouseRules {
  startingCash: number;
  startSalary: number;
  bailAmount: number;
  freeParkingJackpot: boolean;
  skipAuctions: boolean;
  collectRentInJail: boolean;
  manualCollectRent: boolean;
  auctionDurationSec: number;
}

export const DEFAULT_HOUSE_RULES: HouseRules = {
  startingCash: 15000,
  startSalary: 2000,
  bailAmount: 500,
  freeParkingJackpot: true,
  skipAuctions: false,
  collectRentInJail: true,
  manualCollectRent: false,
  auctionDurationSec: 20,
};

export interface PlayerState {
  id: string;
  name: string;
  tokenId: string;
  tokenColor: string;
  tokenSymbol: string;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  getOutOfJailCards: number;
  isBot: boolean;
  botDifficulty: AIDifficulty;
  bankrupt: boolean;
  connected: boolean;
  isHost: boolean;
  lastRoll?: [number, number];
  reconnectToken?: string;
}

export interface PropertyState {
  tileId: number;
  ownerId: string | null;
  /** 0..4 houses, 5 = hotel */
  houses: number;
  mortgaged: boolean;
}

export interface PendingRent {
  tileId: number;
  fromPlayerId: string;
  toPlayerId: string;
  amount: number;
  reason: string;
}

export interface AuctionState {
  tileId: number;
  startingBid: number;
  currentBid: number;
  highestBidderId: string | null;
  eligiblePlayerIds: string[];
  passedPlayerIds: string[];
  endsAt: number;
  turnStartedAt: number;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerProperties: number[];
  requestProperties: number[];
  offerJailCards: number;
  requestJailCards: number;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: number;
}

export interface CardEffect {
  type:
    | 'cash'
    | 'move'
    | 'move_relative'
    | 'gotojail'
    | 'jail_card'
    | 'pay_each_player'
    | 'collect_from_each'
    | 'repairs'
    | 'nearest_rail'
    | 'nearest_utility';
  amount?: number;
  targetTileId?: number;
  steps?: number;
  perHouse?: number;
  perHotel?: number;
}

export interface GameCard {
  id: string;
  deck: 'chance' | 'treasure';
  title: string;
  description: string;
  effect: CardEffect;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  type: 'info' | 'roll' | 'buy' | 'rent' | 'card' | 'build' | 'trade' | 'auction' | 'jail' | 'bankrupt' | 'system' | 'win';
  message: string;
  playerId?: string;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  tokenColor: string;
  text: string;
  timestamp: number;
}

export interface DrawnCardBanner {
  deck: 'chance' | 'treasure';
  title: string;
  description: string;
  playerId: string;
  timestamp: number;
}

export interface GameState {
  roomCode: string;
  mode: GameMode;
  phase: GamePhase;
  rules: HouseRules;
  players: PlayerState[];
  properties: Record<number, PropertyState>;
  currentPlayerIndex: number;
  dice: [number, number] | null;
  diceRollCount: number;
  consecutiveDoubles: number;
  hasRolledThisTurn: boolean;
  extraTurnGranted: boolean;
  pendingTileActionId: number | null;
  pendingRent: PendingRent | null;
  pendingDebt: {
    playerId: string;
    creditorId: string | 'bank';
    amount: number;
    reason: string;
  } | null;
  freeParkingPot: number;
  auction: AuctionState | null;
  activeTrade: TradeOffer | null;
  lastCard: DrawnCardBanner | null;
  chanceDeck: string[];
  treasureDeck: string[];
  logs: LogEntry[];
  chat: ChatMessage[];
  winnerId: string | null;
  turnNumber: number;
  createdAt: number;
  updatedAt: number;
  /** Used to restore phase after BUILD or TRADE modal closes */
  previousPhase?: GamePhase;
  /** Last dice movement path for animation */
  lastMove?: {
    playerId: string;
    from: number;
    to: number;
    steps: number;
    passedStart: boolean;
    rollId: number;
  };
}

export type GameAction =
  | { type: 'UPDATE_RULES'; rules: Partial<HouseRules> }
  | { type: 'ADD_BOT'; difficulty?: AIDifficulty; name?: string }
  | { type: 'REMOVE_PLAYER'; targetPlayerId: string }
  | { type: 'FILL_WITH_BOTS'; difficulty?: AIDifficulty }
  | { type: 'START_GAME' }
  | { type: 'ROLL_DICE' }
  | { type: 'FINISH_MOVE' }
  | { type: 'BUY_PROPERTY'; tileId: number }
  | { type: 'DECLINE_PROPERTY'; tileId: number }
  | { type: 'COLLECT_RENT' }
  | { type: 'PLACE_BID'; amount: number }
  | { type: 'PASS_AUCTION' }
  | { type: 'FINALIZE_AUCTION' }
  | { type: 'BUILD_HOUSE'; tileId: number }
  | { type: 'SELL_HOUSE'; tileId: number }
  | { type: 'MORTGAGE_PROPERTY'; tileId: number }
  | { type: 'UNMORTGAGE_PROPERTY'; tileId: number }
  | { type: 'PAY_BAIL' }
  | { type: 'USE_JAIL_CARD' }
  | { type: 'PAY_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'PROPOSE_TRADE'; offer: Omit<TradeOffer, 'id' | 'status' | 'createdAt'> }
  | { type: 'RESPOND_TRADE'; tradeId: string; accept: boolean }
  | { type: 'CANCEL_TRADE'; tradeId: string }
  | { type: 'END_TURN' }
  | { type: 'OPEN_PHASE'; phase: 'BUILD' | 'TRADE' }
  | { type: 'CLOSE_OVERLAY' };

export const TOKEN_OPTIONS = [
  { id: 'lotus', name: 'Lotus', color: '#e11d48', symbol: '🪷' },
  { id: 'peacock', name: 'Peacock', color: '#0891b2', symbol: '🦚' },
  { id: 'elephant', name: 'Elephant', color: '#d97706', symbol: '🐘' },
  { id: 'tiger', name: 'Tiger', color: '#ea580c', symbol: '🐅' },
  { id: 'crown', name: 'Crown', color: '#7c3aed', symbol: '👑' },
  { id: 'diamond', name: 'Kohinoor', color: '#059669', symbol: '💎' },
  { id: 'train', name: 'Express', color: '#2563eb', symbol: '🚂' },
];

export const GROUP_META: Record<ColorGroup, { label: string; color: string; bg: string; text: string; tileIds: number[] }> = {
  brown: { label: 'Heritage', color: '#7c4a2d', bg: '#7c4a2d', text: '#fff', tileIds: [1, 3] },
  sky: { label: 'Scenic', color: '#38bdf8', bg: '#38bdf8', text: '#0f172a', tileIds: [6, 8, 9] },
  pink: { label: 'Smart Cities', color: '#ec4899', bg: '#ec4899', text: '#fff', tileIds: [11, 13, 14] },
  orange: { label: 'Royal Belt', color: '#f97316', bg: '#f97316', text: '#fff', tileIds: [16, 18, 19] },
  red: { label: 'Commerce', color: '#dc2626', bg: '#dc2626', text: '#fff', tileIds: [21, 23, 24] },
  yellow: { label: 'Tech Hubs', color: '#eab308', bg: '#eab308', text: '#0f172a', tileIds: [26, 27, 29] },
  green: { label: 'NCR Capital', color: '#16a34a', bg: '#16a34a', text: '#fff', tileIds: [31, 32, 34] },
  blue: { label: 'Financial Core', color: '#1d4ed8', bg: '#1d4ed8', text: '#fff', tileIds: [37, 39] },
};

export const RAIL_TILE_IDS = [5, 15, 25, 35];
export const UTILITY_TILE_IDS = [12, 28];
