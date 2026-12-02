const DND_API_BASE = 'https://api.dnd5eapi.co/api';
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
        this.monsterIndexCard = null;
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
        : this.getAvatarUrl(raw.index || raw.name, 'botts-neutral');

        return {
            index: raw.index,
            name: raw.name || 'Unknown Creature',
            size: raw.size || 'Medium',
            type: raw.type || 'Beast',
            alignment: raw.alignment || 'Unaligned',
            armorClass: parseArmorClass(raw.armor_class),
            hitPoints: maxHp,
            challengeRating: Number(raw.challenge_rating ?? 1),
            xpValue: Number(raw.xp) || 100,
            imageUrl: artworkUrl,
            actions
        };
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

    /**
     * Offline/fallback monster with 8+ attributes so gameplay never stalls.
     * @param {number} playerLevel
     * @returns {object}
     */
    createFallbackMonster(playerLevel) {
        const hp = 45 + (Math.max(1, playerLevel) - 1) * 15;
        return {
            index: 'fallback-monster',
            name: 'Goblin Raider',
            size: 'Small',
            type: 'Humanoid',
            alignment: 'Chaotic Evil',
            armorClass: 15,
            hitPoints: hp,
            currentHp: hp,
            challengeRating: Math.min(20, Math.max(0.25, Number((playerLevel * 0.5).toFixed(2)))),
            xpValue: 150,
            image: this.getAvatarUrl('goblin-raider', 'bottts-neutral'),
            actions: [
                { name: 'Scimitar Slash', desc: 'A quick slash with a scimitar.' },
                { name: 'Shortbow Shot', desc: 'Fires a shortbow at a distant target.' },
            ]
        };
    }
}
