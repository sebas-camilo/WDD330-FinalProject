import { ApiClient } from './ApiClient.js';
import { BattleEngine } from "./BattleEngine.js";
import { BattleRenderer } from './BattleRenderer.js';
import {
    STORAGE_KEY,
    calculateLevelProgress,
    getXpReward,
    readFromLocalStorage,
    writeStorage
} from './utils.js';

const api = new ApiClient();
const engine = new BattleEngine();
const renderer = new BattleRenderer();

const defaultState = {
    totalXp: 0,
    defeatedCount: 0,
    showBossDetails: true,
    difficultyFilter: 'all',
    searchQuery: '',
    currentBoss: null,
    tasks: []
};


const savedState = readFromLocalStorage(STORAGE_KEY, defaultState);
const state = {
    ...defaultState,
    ...savedState,
    tasks: Array.isArray(savedState?.tasks) ? savedState.tasks : []
};

function persistState() {
    writeStorage(STORAGE_KEY, state);
}

function getFilteredTasks() {
    const filter = state.difficultyFilter || "all";
    const query = (state.searchQuery || "").trim().toLowerCase();

    return state.tasks.filter((quest) => {
        const matchesDifficulty = filter === "all" || quest.difficulty === filter;
        const matchesSearch = !query || String(quest.title || "").toLowerCase().includes(query);
        return matchesDifficulty && matchesSearch;
    });
}

function handleDeleteQuest(questId) {
    state.tasks = state.tasks.filter((quest) => quest.id !== questId);
    persistState();
    renderAll();
}

async function handleCompleteQuest(questId) {
    const quest = state.tasks.find((item) => item.id === questId);
    if (!quest || quest.completed) {
        return;
    }

    const outcome = engine.applyQuestCompletion({
        quest,
        totalXp: state.totalXp,
        currentBoss: state.currentBoss
    });

    quest.completed = true;
    state.totalXp = outcome.newTotalXp;
    state.currentBoss = outcome.updatedBoss;

    if (outcome.bossDefeated) {
        state.defeatedCount += 1;
    }

    persistState();
    renderAll();

    if (outcome.leveledUp) {
        renderer.triggerLevelUpAnimation();
    }

    if (outcome.bossDefeated) {
        renderer.triggerBossDefeatedAnimation();
        await new Promise((resolve) => {
            window.setTimeout(resolve, 650);
        });
        await loadNewLevelMatchedBoss();
        return;
    }

    if (outcome.damageDealt > 0) {
        renderer.triggerBossHitAnimation();
    }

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

    renderer.renderQuestList(
        getFilteredTasks(),
        handleCompleteQuest,
        handleDeleteQuest
    );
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

    const questForm = document.getElementById("quest-form");
    const questTitleInput = document.getElementById("quest-title");
    const questDifficultySelect = document.getElementById("quest-difficulty");
    const questFilterSelect = document.getElementById("quest-filter");
    const questSearchInput = document.getElementById("quest-search");

    if (questFilterSelect) {
        questFilterSelect.value = state.difficultyFilter || "all";
    }
    if (questSearchInput) {
        questSearchInput.value = state.searchQuery || "";
    }

    renderAll();

    // Quest creation form submit
    questForm?.addEventListener("submit", (event) => {
        event.preventDefault();

        const title = questTitleInput?.value.trim() || "";
        const difficulty = questDifficultySelect?.value || "medium";
        if (!title) {
            questTitleInput?.focus();
            return;
        }

        const newQuest = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            title,
            difficulty,
            xpReward: getXpReward(difficulty),
            completed: false
        };

        state.tasks = [newQuest, ...state.tasks];
        questTitleInput.value = "";
        questTitleInput.focus();
        persistState();
        renderAll();
    });

    // Difficulty filter & search
    questFilterSelect?.addEventListener("change", (event) => {
        state.difficultyFilter = event.target.value;
        persistState();
        renderAll();
    });

    questSearchInput?.addEventListener("input", (event) => {
        state.searchQuery = event.target.value;
        renderAll();
    });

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

    const resetProgressBtn = document.getElementById('reset-progress-btn');
    resetProgressBtn?.addEventListener('click', async () => {
        Object.assign(state, defaultState, { tasks: [] });
        persistState();
        renderAll();
        await loadNewLevelMatchedBoss();
    });

    if (savedBoss?.index && savedBoss.index !== 'fallback-monster') {
        reloadSavedBoss(savedBoss);
    } else {
        loadNewLevelMatchedBoss();
    }
});