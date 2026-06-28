import { createDefaultMeals } from './defaultMeals'
import { createId, normalizeData } from './mealLogic'
import type { MealWheelData } from './types'

const localStorageKey = 'meal-wheel-data'

function mergeDefaultMeals(data: MealWheelData): MealWheelData {
  const normalized = normalizeData(data)
  const now = new Date().toISOString()
  const existingNames = new Set(normalized.meals.map((meal) => meal.name.trim()).filter(Boolean))
  const existingIds = new Set(normalized.meals.map((meal) => meal.id))
  const additions = createDefaultMeals(now)
    .filter((meal) => {
      const name = meal.name.trim()
      if (!name || existingNames.has(name)) {
        return false
      }

      existingNames.add(name)
      return true
    })
    .map((meal) => {
      let id = meal.id
      if (existingIds.has(id)) {
        id = createId('default-added')
      }

      existingIds.add(id)
      return {
        ...meal,
        id,
      }
    })

  if (additions.length === 0) {
    return normalized
  }

  return normalizeData({
    ...normalized,
    meals: [...normalized.meals, ...additions],
  })
}

export async function loadMealData(): Promise<MealWheelData> {
  if (window.mealWheel) {
    return window.mealWheel.loadData()
  }

  const saved = window.localStorage.getItem(localStorageKey)
  if (saved) {
    const normalized = normalizeData(JSON.parse(saved))
    const merged = mergeDefaultMeals(normalized)

    if (merged.meals.length !== normalized.meals.length) {
      window.localStorage.setItem(localStorageKey, JSON.stringify(merged))
    }

    return merged
  }

  return normalizeData({
    meals: createDefaultMeals(),
    history: [],
    settings: {
      recentAvoidDays: 7,
    },
  })
}

export async function saveMealData(data: MealWheelData): Promise<MealWheelData> {
  const normalized = normalizeData(data)

  if (window.mealWheel) {
    return window.mealWheel.saveData(normalized)
  }

  window.localStorage.setItem(localStorageKey, JSON.stringify(normalized))
  return normalized
}
