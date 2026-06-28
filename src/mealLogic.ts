import type { HistoryEntry, MealItem, MealWheelData, Settings, WheelPick } from './types'

export const defaultSettings: Settings = {
  recentAvoidDays: 7,
}

export const emptyData: MealWheelData = {
  meals: [],
  history: [],
  settings: defaultSettings,
}

export function clampWeight(weight: number): number {
  if (!Number.isFinite(weight)) {
    return 1
  }

  return Math.min(5, Math.max(1, Math.round(weight)))
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function normalizeData(data: Partial<MealWheelData>): MealWheelData {
  const recentAvoidDays = Math.round(
    Number(data.settings?.recentAvoidDays ?? defaultSettings.recentAvoidDays),
  )

  return {
    meals: Array.isArray(data.meals)
      ? data.meals.map((meal) => ({
          ...meal,
          weight: clampWeight(meal.weight),
          enabled: meal.enabled !== false,
        }))
      : [],
    history: Array.isArray(data.history) ? data.history : [],
    settings: {
      ...defaultSettings,
      ...(data.settings ?? {}),
      recentAvoidDays: Number.isFinite(recentAvoidDays) ? Math.max(0, recentAvoidDays) : 7,
    },
  }
}

export function recentMealIds(
  history: HistoryEntry[],
  avoidDays: number,
  now = new Date(),
): Set<string> {
  if (avoidDays <= 0) {
    return new Set()
  }

  const cutoff = now.getTime() - avoidDays * 24 * 60 * 60 * 1000
  return new Set(
    history
      .filter((entry) => {
        const eatenAt = new Date(entry.eatenAt).getTime()
        return Number.isFinite(eatenAt) && eatenAt >= cutoff
      })
      .map((entry) => entry.mealId),
  )
}

export function pickWeightedMeal(
  meals: MealItem[],
  random = Math.random,
): MealItem | null {
  const totalWeight = meals.reduce((sum, meal) => sum + clampWeight(meal.weight), 0)

  if (totalWeight <= 0) {
    return null
  }

  let cursor = random() * totalWeight

  for (const meal of meals) {
    cursor -= clampWeight(meal.weight)
    if (cursor < 0) {
      return meal
    }
  }

  return meals.at(-1) ?? null
}

export function getWheelPick(
  data: MealWheelData,
  options: {
    now?: Date
    random?: () => number
  } = {},
): WheelPick {
  const normalized = normalizeData(data)
  const enabledMeals = normalized.meals.filter((meal) => meal.enabled && meal.name.trim())
  const recentIds = recentMealIds(
    normalized.history,
    normalized.settings.recentAvoidDays,
    options.now ?? new Date(),
  )
  const freshCandidates = enabledMeals.filter((meal) => !recentIds.has(meal.id))
  const avoided = enabledMeals.filter((meal) => recentIds.has(meal.id))
  const candidates = freshCandidates.length > 0 ? freshCandidates : enabledMeals
  const relaxedAvoidance = freshCandidates.length === 0 && enabledMeals.length > 0 && avoided.length > 0

  return {
    meal: pickWeightedMeal(candidates, options.random),
    candidates,
    avoided,
    relaxedAvoidance,
  }
}

export function addHistoryEntry(
  data: MealWheelData,
  meal: MealItem,
  eatenAt = new Date().toISOString(),
): MealWheelData {
  return normalizeData({
    ...data,
    history: [
      {
        id: createId('history'),
        mealId: meal.id,
        mealName: meal.name,
        eatenAt,
      },
      ...data.history,
    ],
  })
}
