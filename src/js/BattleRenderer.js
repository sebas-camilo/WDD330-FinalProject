import { calculateLevelProgress, escapeHtml } from './utils.js';

export class BattleRenderer {
    constructor() {
        this.heroSummaryEl = document.getElementById('hero-summary');
        this.xpTrackEl = document.getElementById('xp-progress-track');
        this.xpFillEl = document.getElementById('xp-bar-fill');
        this.bossContainerEl = document.getElementById('boss-container');
    }

    /**
     * Renders the player's current level, XP bar, and defeated count.
     * @param {{ totalXp: number, defeatedCount: number, heroAvatarUrl: string }} heroState
     */
    renderHeroStatus(heroState) {
        if (!this.heroSummaryEl || !this.xpFillEl || !this.xpTrackEl) { 
            return;
        }

        const { level, currentLevelXp, xpForNextLevel, isMaxLevel } = 
            calculateLevelProgress(heroState.totalXp);
        const percent = Math.min(100, Math.round((currentLevelXp / xpForNextLevel) * 100));
        const xpLabel = isMaxLevel
        ? 'MAX LEVEL (20)'
        : `${currentLevelXp} / ${xpForNextLevel} XP`;

        this.heroSummaryEl.innerHTML = `
            <div class='hero-summary-row'>
                <img
                    class='hero-avatar'
                    src='${escapeHtml(heroState.heroAvatarUrl)}'
                    alt='Level ${level} Hero Avatar'
                    width='44'
                    height='44'
                />
                <div>
                    <strong>Level ${level} TaskSlayer</strong>
                    <div class='hero-meta-text'>
                        ${escapeHtml(xpLabel)} &bull; Monsters Slain: ${Number(heroState.defeatedCount) || 0}
                    </div>
                </div>
            </div>
        `;

        this.xpFillEl.style.width = `${percent}%`;
        this.xpTrackEl.setAttribute('aria-valuenow', String(percent));
    }

    /**
     * Renders a loading message while fetching monster date.
     */
    renderBossLoading() {
        if (!this.bossContainerEl) {
            return;
        }
        this.bossContainerEl.innerHTML = `<p>Summoning your next monster...</p>`;
    }

    renderBossError(message) {
        if (!this.bossContainerEl) {
            return;
        }
        const errorMessage = document.createElement('p');
        errorMessage.textContent = message;
        this.bossContainerEl.replaceChildren(errorMessage);
    }

    /**
     * Dinamically renders the active monster card with JSON attributes, artwork, cations list and interacrive HP bar.
     * @param {Object} monster
     * @param {{ showDetails?: boolean }} options
     */
    renderBossCard(monster, options = {}) {
        if (!this.bossContainerEl || !monster) {
            return;
        }

        const showDetails = options.showDetails !== false;
        const maxHp = Math.max(1, Number(monster.hitPoints) || 40);
        const currentHp = Math.min(maxHp, Math.max(0, Number(monster.currentHp ?? maxHp)));
        const hpPercent = Math.round((currentHp / maxHp) * 100);

        let hpState = 'high';
        if (hpPercent <=25) {
            hpState = 'low';
        } else if (hpPercent <= 55) {
            hpState = 'mid';
        }

        const actionsMarkup =
            Array.isArray(monster.actions) && monster.actions.length > 0
                ? monster.actions
                    .map(
                        (action) =>`
                        <li>
                            <strong>${escapeHtml(action.name)}:</strong> ${escapeHtml(action.desc)}
                        </li>
                        `
                    )
                    .join("")
                : `<li><strong>Strike:</strong> Attacks an approaching adventurer.</li>`;

        this.bossContainerEl.innerHTML = `
            <article class='boss-card' data-monster-index='${escapeHtml(monster.index)}'>
                <div class='boss-header'>
                    <img
                        class='boss-avatar'
                        src='${escapeHtml(monster.image || monster.imageUrl)}'
                        alt='${escapeHtml(monster.name)} artwork'
                        width='84'
                        height='84'
                    />
                    <div>
                        <h3>${escapeHtml(monster.name)}</h3>
                        <p class='boss-subtitle'>
                            ${escapeHtml(monster.size)} ${escapeHtml(monster.type)} (${escapeHtml(monster.alignment)})
                        </p>
                    </div>
                </div>

                <div class="boss-hp-section">
                    <div class="boss-hp-row">
                        <span>Monster HP</span>
                        <span id="boss-hp-readout">${currentHp} / ${maxHp} HP (${hpPercent}%)</span>
                    </div>

                    <div
                        id="boss-hp-track"
                        class="progress-track"
                        role="progressbar"
                        aria-label="Monster hit points remaining"
                        aria-valuemin="0"
                        aria-valuemax="${maxHp}"
                        aria-valuenow="${currentHp}"
                    >
                        <div
                            id="boss-hp-fill"
                            class="progress-fill hp-fill"
                            data-hp-state="${hpState}"
                            style="width: ${hpPercent}%;"
                        ></div>
                    </div>

                    <label for="boss-hp-scrubber" class="boss-hp-label">
                        Interactive HP Bar Preview (Drag to test damage states)
                    </label>
                    <input
                        id="boss-hp-scrubber"
                        class="hp-scrubber"
                        type="range"
                        min="0"
                        max="${maxHp}"
                        value="${currentHp}"
                    />
                </div>

                <div class="boss-details ${showDetails ? "" : "is-hidden"}" id="boss-details-panel">
                    <div class="monster-stats-grid">
                        <div class="stat-pill"><strong>Challenge Rating:</strong> CR ${escapeHtml(monster.challengeRating)}</div>
                        <div class="stat-pill"><strong>Armor Class:</strong> AC ${escapeHtml(monster.armorClass)}</div>
                        <div class="stat-pill"><strong>Max Hit Points:</strong> ${maxHp} HP</div>
                        <div class="stat-pill"><strong>Monster XP:</strong> ${escapeHtml(monster.xpValue)} XP</div>
                    </div>

                    <div>
                        <strong>Monster Actions</strong>
                        <ul class="boss-actions-list">
                            ${actionsMarkup}
                        </ul> 
                    </div>
                </div>
            </article>
        `;
        
    }

    renderQuestList(quests, onCompleteQuest, onDeleteQuest) {
        const listEl = document.getElementById('quest-list');
        if (!listEl) {
            return;
        }

        this.onCompleteQuest = onCompleteQuest;
        this.onDeleteQuest = onDeleteQuest;

        if (!this.hasBoundQuestListEvents) {
            listEl.addEventListener('click', (event) => {
                const button = event.target.closest('button[data-action]');
                if (!button) {
                    return;
                }
                const questId = button.dataset.id;
                if (!questId) {
                    return;
                }
                if (button.dataset.action === 'complete' && typeof this.onCompleteQuest === 'function') {
                    this.onCompleteQuest(questId);
                } else if (button.dataset.action === 'delete' && typeof this.onDeleteQuest === 'function') {
                    this.onDeleteQuest(questId);
                }
            });
            this.hasBoundQuestListEvents = true;
        }

        if (!Array.isArray(quests) || quests.length === 0) {
            listEl.innerHTML = `
                <p class='boss-subtitle'>No quests found. Create a quest above to begin your hunt.</p>
            `;
            return;
        }

        listEl.innerHTML = quests
            .map((quest) => {
                const isCompleted = Boolean(quest.completed);
                return `
                    <article
                        class='quest-item ${isCompleted ? 'is-completed' : ''}'
                        data-quest-id='${escapeHtml(quest.id)}'
                    >
                        <div class='quest-main'>
                            <span class='quest-badge'>${escapeHtml(quest.difficulty)}</span>
                            <strong>${escapeHtml(quest.title)}</strong>
                            <span class='hero-meta-text'>+${Number(quest.xpReward) || 0} XP</span>
                        </div>
                        <div class='quest-actions'>
                            <button
                                type='button'
                                class='btn btn-primary quest-completed-btn'
                                data-action='complete'
                                data-id='${escapeHtml(quest.id)}'
                                ${isCompleted ? 'disabled' : ''}
                            >
                                ${isCompleted ? 'Slain' : 'Complete'}
                            </button>
                            <button
                                type="button"
                                class="btn btn-ghost quest-delete-btn"
                                data-action="delete"
                                data-id="${escapeHtml(quest.id)}"
                            >
                                Delete
                            </button>
                        </div>
                    </article>
                `;
            })
            .join('');
    }

    /**
     * Triggers the CSS animations on the active monster card.
     */
    triggerBossHitAnimation() {
        const card = this.bossContainerEl?.querySelector('.boss-card');
        if (!card) {
            return;
        }
        card.classList.remove('anim-boss-hit');
        void card.offsetWidth;
        card.classList.add('anim-boss-hit');
    }

    triggerBossDefeatedAnimation() {
    const card = this.bossContainerEl?.querySelector(".boss-card");
    if (!card) {
        return;
    }
    card.classList.remove("anim-boss-defeated");
    void card.offsetWidth;
    card.classList.add("anim-boss-defeated");
    }

    triggerLevelUpAnimation() {
        const heroPanel = document.querySelector(".hero-panel");
        if (!heroPanel) {
            return;
        }
        heroPanel.classList.remove("anim-level-up");
        void heroPanel.offsetWidth;
        heroPanel.classList.add("anim-level-up");
    }
}