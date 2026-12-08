export const MAX_LEVEL = 20;
export const STORAGE_KEY = 'taskslater_state_v1';
const XP_THRESHOLDS = [
    0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
    85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000,
    305000, 355000,
];

export const DIFICULTY_CONFIG = Object.freeze({
    easy: { label: 'Easy', baseDamage: 15},
    medium: { label: 'Medium', baseDamage: 30},
    hard: { label: 'Hard', baseDamage: 55},
});

/**
 * Calculates player level (1-20) and XP progress using D&D 5e thresholds.
 * @param {number} totalXp 
 * @returns {{ level: number, currentLevelXp: number, xpForNextLevel: number, nextLevelTotalXp: number | null, isMaxLevel: boolean }}
 */
export function calculateLevelProgress(totalXp) {
    const safeXp = Math.max(0, Number(totalXp) || 0);
    let level = 1;
    while (level < MAX_LEVEL && safeXp >= XP_THRESHOLDS[level]) {
        level += 1;
    }

    const levelStartXp = XP_THRESHOLDS[level - 1];
    const isMaxLevel = level === MAX_LEVEL;
    const xpForNextLevel = isMaxLevel
        ? levelStartXp - XP_THRESHOLDS[level - 2]
        : XP_THRESHOLDS[level] - levelStartXp;

    return {
        level,
        currentLevelXp: isMaxLevel ? xpForNextLevel : safeXp - levelStartXp,
        xpForNextLevel,
        nextLevelTotalXp: isMaxLevel ? null : XP_THRESHOLDS[level],
        isMaxLevel,
    };
}

/**
 * Scales base task damage upward as the plater levels up.
 * Level 1 = 1.0x, level 10 = 1.9x, level 20 = 2.9x.
 * @param {'easy' | 'medium' | 'hard'} difficulty
 * @param {number} playerLevel
 * @returns {number}
 */
export function calculateScaledDamage(difficulty, playerLevel) {
    const config = DIFICULTY_CONFIG[difficulty] || DIFICULTY_CONFIG.medium;
    const clampedLevel = Math.min(MAX_LEVEL, Math.max(1, Number(playerLevel) || 1));
    const levelMultiplier = 1 + (clampedLevel - 1) * 0.1; 
    return Math.max(1, Math.round(config.baseDamage * levelMultiplier));
}

/**
 * Safely reads JSON data from localStorage.
 * @param {string} key
 * @param {*} fallbackValue
 * @returns {*}
 */
export function readFromLocalStorage(key, fallbackValue) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) {
            return fallbackValue;
        }
        return JSON.parse(raw);
    } catch (error) {
        console.error(`Failed to read from localStorage:`, error);
        return fallbackValue;
    }
}

/**
 * Safely writes JSON data to localStorage.
 * @param {string} key
 * @param {*} value
 */
export function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.warn(`Failed to write to localStorage:`, error);
    }
}

/**
 * Escapes HTML special characters to prevent XSS in dynamically generated content.
 * @param {*} value
 * @returns {string}
 */
export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}