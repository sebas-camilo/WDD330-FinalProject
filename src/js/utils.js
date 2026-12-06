export const MAX_LEVEL = 20;
export const XP_PER_LEVEL = 100;
export const STORAGE_KEY = 'taskslater_state_v1';

export const DIFICULTY_CONFIG = Object.freeze({
    easy: { label: 'Easy', baseDamage: 15, xpReward: 25},
    medium: { label: 'Medium', baseDamage: 30, xpReward: 50},
    hard: { label: 'Hard', baseDamage: 55, xpReward: 100},
});

/**
 * Calculates player level (1-20) and XP progress towards next level.
 * @param {number} totalXp 
 * @returns {{ level: number, currentLevelXp: number, xpForNextLevel: number, isMaxLevel: boolean }}
 */
export function calculateLevelProgress(totalXp) {
    const safeXp = Math.max(0, Number(totalXp) || 0);
    const rawLEvel = Math.floor(safeXp / XP_PER_LEVEL) + 1;
    const level = Math.min(MAX_LEVEL, Math.max(1, rawLEvel));
    const isMaxLevel = level >= MAX_LEVEL;

    if (isMaxLevel) {
        return {
            level: MAX_LEVEL,
            currentLevelXp: XP_PER_LEVEL,
            xpForNextLevel: XP_PER_LEVEL,
            isMaxLevel: true,
        };
    }

    return {
        level,
        currentLevelXp: safeXp % XP_PER_LEVEL,
        xpForNextLevel: XP_PER_LEVEL,
        isMaxLevel: false,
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
 * Returns XP reward for completing a quest of the given difficulty.
 * @param {'easy' | 'medium' | 'hard'} difficulty
 * @returns config.xpReward
 */
export function getXpReward(difficulty) {
    const config = DIFICULTY_CONFIG[difficulty] || DIFICULTY_CONFIG.medium;
    return config.xpReward;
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