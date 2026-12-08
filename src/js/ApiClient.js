const DND_API_BASE = 'https://www.dnd5eapi.co/api';
const DICEBEAR_BASE = 'https://api.dicebear.com/9.x';

/**
 * Maps plater level (1-20) to an appropriate D&D challenge rating (CR).
 * @param {number} level
 * @returns {{ minCr: number, maxCr: number }}
 */
function getCrBandForLevel(level) {
    const safeLevel = Math.min(20, Math.max(1, Number(level) || 1));
    
    if (safeLevel <= 2) {
        return { minCr: 0, maxCr: 0.5 };
    }
    if (safeLevel <= 5) {
        return { minCr: 0.5, maxCr: 2 };
    }
    if (safeLevel <= 10) {
        return { minCr: 2, maxCr: 6 };
    }
    if (safeLevel <= 15) {
        return { minCr: 6, maxCr: 12 };
    }
    return { minCr: 12, maxCr: 24 };
}

/**
 * Extracts Armor Class cleanly from  D&D 5e API variations.
 * @param {Array|number|undefined} armorClassField
 * @returns {number}
 */
function parseArmorClass(armorClassField) {
    if (Array.isArray(armorClassField) && armorClassField.length > 0) {
        return Number(armorClassField[0].value) || 12;
    }
    return Number(armorClassField) || 12;
}

export class ApiClient {
    constructor() {
        this.monsterIndexCache = null;
    }

    /**
     * Build a dynamic DiceBear SVG URL for hero progression or monster avatars.
     * @param {string} seed
     * @param {'adventurer' | 'bottts-neutral'} style
     * @returns
     */
    getAvatarUrl(seed, style = 'bottts-neutral') {
        const safeSeed = encodeURIComponent(String(seed || 'taskslayer').trim().toLowerCase());
        const safeStyle = style === 'adventurer' ? 'adventurer' : 'bottts-neutral';
        return `${DICEBEAR_BASE}/${safeStyle}/svg?seed=${safeSeed}`;
    }

    /**
     * Fetches and caches the list of available monsters from the D&D 5e API.
     * @returns {Promise<Array<{ index: string, name: string, url: string }>>}
     */
    async fetchMonsterIndex() {
        if (Array.isArray(this.monsterIndexCache) && this.monsterIndexCache.length > 0) {
            return this.monsterIndexCache;
        }

        const response = await fetch(`${DND_API_BASE}/monsters`);
        if (!response.ok) {
            throw new Error(`D&D 5e monster index error: ${response.status}`);
        }

        const data = await response.json();
        this.monsterIndexCache = Array.isArray(data.results) ? data.results : [];
        return this.monsterIndexCache;
    }

    /**
     * Fetches detailed monster data by index from the D&D 5e API and normalizes 8+ JSON attributes.
     * @param {string} index
     * @returns {Promise<object>}
     */
    async fetchMonsterByIndex(index) {
        const response = await fetch(`${DND_API_BASE}/monsters/${encodeURIComponent(index)}`);
        if (!response.ok) {
            throw new Error(`D&D 5e monster fetch error (${index}): ${response.status}`);
        }

        const raw = await response.json();
        const maxHp = Math.max(25, Number(raw.hit_points) || 40);
        const actions = Array.isArray(raw.actions)
            ? raw.actions.slice(0, 3).map((act) => ({
                name: act.name || 'Strike',
                desc: act.desc || 'Attacks a nearby target.'
            }))
            : [];
        
        const artworkUrl = raw.image
        ? `${DND_API_BASE.replace('/api', '')}${raw.image}`
        : this.getAvatarUrl(raw.index || raw.name, 'bottts-neutral');
        const rawXp = Number(raw.xp);

        return {
            index: raw.index,
            name: raw.name || 'Unknown Creature',
            size: raw.size || 'Medium',
            type: raw.type || 'Beast',
            alignment: raw.alignment || 'Unaligned',
            armorClass: parseArmorClass(raw.armor_class),
            hitPoints: maxHp,
            currentHp: maxHp,
            challengeRating: Number(raw.challenge_rating ?? 1),
            xpValue: Number.isFinite(rawXp) ? Math.max(0, rawXp) : 0,
            image: artworkUrl,
            actions
        };
    }

    /**
     * Fetches a random monster whose challenge rating matches the player's level.
     * @param {number} playerLevel
     * @param {string} excludedMonsterIndex
     * @returns {Promise<object>}
     */
    async fetchMonsterForLevel(playerLevel, excludedMonsterIndex) {
        const { minCr, maxCr } = getCrBandForLevel(playerLevel);
        const monsterIndex = await this.fetchMonsterIndex();
        const availableMonsters = monsterIndex.filter(
            (monster) => monster.index !== excludedMonsterIndex
        );
        const candidates = this.pickRandomSample(availableMonsters, 24);

        if (candidates.length === 0) {
            throw new Error('The D&D API returned no other monsters to choose from.');
        }

        const results = await Promise.allSettled(
            candidates.map(({ index }) => this.fetchMonsterByIndex(index))
        );
        const monsters = results
            .filter((result) => result.status === 'fulfilled')
            .map((result) => result.value);
        const matchingMonsters = monsters.filter(
            (monster) => monster.challengeRating >= minCr && monster.challengeRating <= maxCr
        );

        if (matchingMonsters.length === 0) {
            const failedRequest = results.find((result) => result.status === 'rejected');
            if (monsters.length === 0 && failedRequest) {
                throw failedRequest.reason;
            }
            throw new Error(`The D&D API returned no monsters in challenge rating range ${minCr}-${maxCr}.`);
        }

        return matchingMonsters[Math.floor(Math.random() * matchingMonsters.length)];
    }

    /**
     * Returns a random subset without duplicates.
     * @param {Array} array
     * @param {number} count
     * @returns {Array}
     */
    pickRandomSample(array, count) {
        const copy = [...array];
        for (let i = copy.length - 1; i > 0; i-= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy.slice(0, Math.min(count, copy.length));
    }

}
