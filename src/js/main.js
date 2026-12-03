import { ApiClient } from './ApiClient.js';
import { BattleRenderer } from './BattleRenderer.js';
import {
    STORAGE_KEY,
    calculateLevelProgress,
    readFromLocalStorage,
    writeStorage
} from './utils.js';

const api = new ApiClient();
const renderer = new BattleRenderer();

const defaultState = {
    totalXp: 0,
    defeatedCount: 0,
    showBossDetails: true,
    currentBoss: null,
    tasks: []
};

let state = readFromLocalStorage(STORAGE_KEY, defaultState);

function persistState() {
    writeStorage(STORAGE_KEY, state);
}

function renderAll() {
    const { level } = calculateLevelProgress(state.totalXp);
    const heroAvatarUrl = api.getAvatarUrl(`hero-level-${level}`, "adventurer");

    renderer.renderHeroStatus({
        totalXp: state.totalXp,
        defeatedCount: state.defeatedCount,
        heroAvatarUrl
    });

    if (state.currentBoss) {
        renderer.renderBossCard(state.currentBoss, {
            showDetails: state.showBossDetails
        });
    }
}

async function loadNewLevelMatchedBoss() {
    const { level } = calculateLevelProgress(state.totalXp);
    const spawnBossBtn = document.getElementById('spawn-boss-btn');
    if (spawnBossBtn) {
        spawnBossBtn.disabled = true;
    }
    renderer.renderBossLoading();

    try {
        const monster = await api.fetchMonsterForLevel(level, state.currentBoss?.index);
        state.currentBoss = monster;
        persistState();
        renderAll();
    } catch (error) {
        console.error('Unable to load a monster from the D&D API.', error);
        state.currentBoss = null;
        renderer.renderBossError('Could not load a monster from the D&D API. Check your connection and try again.');
    } finally {
        if (spawnBossBtn) {
            spawnBossBtn.disabled = false;
        }
    }
}

async function reloadSavedBoss(savedBoss) {
    const spawnBossBtn = document.getElementById('spawn-boss-btn');
    if (spawnBossBtn) {
        spawnBossBtn.disabled = true;
    }
    renderer.renderBossLoading();

    try {
        const monster = await api.fetchMonsterByIndex(savedBoss.index);
        const savedHp = Number(savedBoss.currentHp);
        monster.currentHp = Number.isFinite(savedHp)
            ? Math.min(monster.hitPoints, Math.max(0, savedHp))
            : monster.hitPoints;
        state.currentBoss = monster;
        persistState();
        renderAll();
    } catch (error) {
        console.error('Unable to refresh the saved monster from the D&D API.', error);
        state.currentBoss = null;
        renderer.renderBossError('Could not load the saved monster from the D&D API. Check your connection and try again.');
    } finally {
        if (spawnBossBtn) {
            spawnBossBtn.disabled = false;
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const savedBoss = state.currentBoss;
    state.currentBoss = null;
    renderAll();

    // Interactive HP bar preview
    const bossContainer = document.getElementById('boss-container');
    bossContainer?.addEventListener('input', (event) => {
        if (event.target.id !== 'boss-hp-scrubber' || !state.currentBoss) {
            return;
        } 
        const newHp = Number(event.target.value);
        const tookDamage = newHp < state.currentBoss.currentHp;
        state.currentBoss.currentHp = newHp;
        persistState();
        renderAll();

        const refreshedSlider = document.getElementById('boss-hp-scrubber');
        refreshedSlider?.focus();

        if (tookDamage) {
            renderer.triggerBossHitAnimation();
        }
    });

    //Toggle monster lore & stats visibility
    const toggleStatsBtn = document.getElementById('toggle-stats-button');
    toggleStatsBtn?.addEventListener('click', () => {
        state.showBossDetails = !state.showBossDetails;
        toggleStatsBtn.setAttribute('aria-expanded', String(state.showBossDetails));
        persistState();
        renderAll();
    });

    //Summon a new Monster
    const spawnBossBtn = document.getElementById('spawn-boss-btn');
    spawnBossBtn?.addEventListener('click', async () => {
        await loadNewLevelMatchedBoss();
    });

    if (savedBoss?.index && savedBoss.index !== 'fallback-monster') {
        reloadSavedBoss(savedBoss);
    } else {
        loadNewLevelMatchedBoss();
    }
});