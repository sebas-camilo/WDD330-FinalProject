import {
    calculateLevelProgress,
    calculateScaledDamage,
    getXpReward
} from "./utils.js";

export class BattleEngine {
    /**
     * Resolves completing a quest against the current player XP and active boss.
     * Returns an updated snapshot without mutating inputs unexpectedly.
     *
     * @param {{
     *   quest: { difficulty: string, xpReward?: number },
     *   totalXp: number,
     *   currentBoss: Object | null
     * }} params
     */
    applyQuestCompletion({ quest, totalXp, currentBoss }) {
    const previousProgress = calculateLevelProgress(totalXp);
    const playerLevel = previousProgress.level;

    const xpGained = Number(quest?.xpReward) > 0
        ? Number(quest.xpReward)
        : getXpReward(quest?.difficulty);

    const newTotalXp = Math.max(0, Number(totalXp) || 0) + xpGained;
    const nextProgress = calculateLevelProgress(newTotalXp);
    const leveledUp = nextProgress.level > previousProgress.level;

    const damageDealt = currentBoss
        ? calculateScaledDamage(quest?.difficulty, playerLevel)
        : 0;

    const updatedBoss = currentBoss ? { ...currentBoss } : null;
    let bossDefeated = false;

    if (updatedBoss) {
        const maxHp = Math.max(1, Number(updatedBoss.hitPoints) || 40);
        const currentHp = Math.min(
        maxHp,
        Math.max(0, Number(updatedBoss.currentHp ?? maxHp))
        );
        const nextHp = Math.max(0, currentHp - damageDealt);

        updatedBoss.currentHp = nextHp;
        bossDefeated = nextHp === 0;
    }

    return {
        newTotalXp,
        xpGained,
        damageDealt,
        previousLevel: previousProgress.level,
        newLevel: nextProgress.level,
        leveledUp,
        updatedBoss,
        bossDefeated
    };
    }
}