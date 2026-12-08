import {
    calculateLevelProgress,
    calculateScaledDamage
} from "./utils.js";

export class BattleEngine {
    /**
     * Resolves completing a quest against the current player XP and active boss.
     * Returns an updated snapshot without mutating inputs unexpectedly.
     *
     * @param {{
     *   quest: { difficulty: string },
     *   totalXp: number,
     *   currentBoss: Object | null
     * }} params
     */
    applyQuestCompletion({ quest, totalXp, currentBoss }) {
        const previousProgress = calculateLevelProgress(totalXp);
        const playerLevel = previousProgress.level;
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
            bossDefeated = currentHp > 0 && nextHp === 0;
        }

        const monsterXp = Number(updatedBoss?.xpValue);
        const xpGained = bossDefeated && Number.isFinite(monsterXp)
            ? Math.max(0, monsterXp)
            : 0;
        const newTotalXp = Math.max(0, Number(totalXp) || 0) + xpGained;
        const nextProgress = calculateLevelProgress(newTotalXp);

        return {
            newTotalXp,
            xpGained,
            damageDealt,
            previousLevel: previousProgress.level,
            newLevel: nextProgress.level,
            leveledUp: nextProgress.level > previousProgress.level,
            updatedBoss,
            bossDefeated
        };
    }
}