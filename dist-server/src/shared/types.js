export const DEFAULT_HOUSE_RULES = {
    startingCash: 15000,
    startSalary: 2000,
    bailAmount: 500,
    freeParkingJackpot: true,
    skipAuctions: false,
    collectRentInJail: true,
    manualCollectRent: false,
    auctionDurationSec: 20,
};
export const TOKEN_OPTIONS = [
    { id: 'lotus', name: 'Lotus', color: '#e11d48', symbol: '🪷' },
    { id: 'peacock', name: 'Peacock', color: '#0891b2', symbol: '🦚' },
    { id: 'elephant', name: 'Elephant', color: '#d97706', symbol: '🐘' },
    { id: 'tiger', name: 'Tiger', color: '#ea580c', symbol: '🐅' },
    { id: 'crown', name: 'Crown', color: '#7c3aed', symbol: '👑' },
    { id: 'diamond', name: 'Kohinoor', color: '#059669', symbol: '💎' },
    { id: 'train', name: 'Express', color: '#2563eb', symbol: '🚂' },
];
export const GROUP_META = {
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
