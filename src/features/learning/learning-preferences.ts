import type { ExamBoard } from "../../data/curriculum";

export interface LearningPreferences {
  qualification: ExamBoard;
  dailyGoalXp: number;
  onboarded: boolean;
}

export const DEFAULT_LEARNING_PREFERENCES: LearningPreferences = {
  qualification: "IGCSE",
  dailyGoalXp: 30,
  onboarded: false,
};

export function normalizeLearningPreferences(value: unknown): LearningPreferences {
  const raw = value && typeof value === "object" ? value as Partial<LearningPreferences> : {};
  return {
    qualification: raw.qualification === "GED" || raw.qualification === "IGCSE" ? raw.qualification : "IGCSE",
    dailyGoalXp: [10, 20, 30, 50, 80].includes(Number(raw.dailyGoalXp))
      ? Number(raw.dailyGoalXp)
      : DEFAULT_LEARNING_PREFERENCES.dailyGoalXp,
    onboarded: Boolean(raw.onboarded),
  };
}
