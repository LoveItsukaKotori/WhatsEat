const defaultSettings = {
  recentAvoidDays: 7,
}

const emptyData = {
  meals: [],
  history: [],
  settings: defaultSettings,
}

function clampWeight(weight) {
  const value = Number(weight)
  if (!Number.isFinite(value)) {
    return 1
  }

  return Math.min(5, Math.max(1, Math.round(value)))
}

function createId(prefix) {
  const randomPart = Math.random().toString(36).slice(2)
  return `${prefix}-${Date.now()}-${randomPart}`
}

function normalizeMeal(meal) {
  const now = new Date().toISOString()
  const source = meal && typeof meal === 'object' ? meal : {}

  return {
    id: String(source.id || createId('meal')),
    name: String(source.name || '').trim(),
    weight: clampWeight(source.weight),
    enabled: source.enabled !== false,
    createdAt: String(source.createdAt || now),
    updatedAt: String(source.updatedAt || now),
  }
}

function normalizeHistory(entry) {
  const source = entry && typeof entry === 'object' ? entry : {}

  return {
    id: String(source.id || createId('history')),
    mealId: String(source.mealId || ''),
    mealName: String(source.mealName || ''),
    eatenAt: String(source.eatenAt || new Date().toISOString()),
  }
}

function normalizeData(data) {
  const source = data && typeof data === 'object' ? data : {}
  const settings = source.settings && typeof source.settings === 'object' ? source.settings : {}
  const recentAvoidDays = Math.round(Number(
    settings.recentAvoidDays !== undefined ? settings.recentAvoidDays : defaultSettings.recentAvoidDays,
  ))

  return {
    meals: Array.isArray(source.meals) ? source.meals.map(normalizeMeal) : [],
    history: Array.isArray(source.history) ? source.history.map(normalizeHistory) : [],
    settings: {
      recentAvoidDays: Number.isFinite(recentAvoidDays) ? Math.min(30, Math.max(0, recentAvoidDays)) : 7,
    },
  }
}

function recentMealIds(history, avoidDays, now = new Date()) {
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

function pickWeightedMeal(meals, random = Math.random) {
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

  return meals[meals.length - 1] || null
}

function getWheelPick(data, options = {}) {
  const normalized = normalizeData(data)
  const enabledMeals = normalized.meals.filter((meal) => meal.enabled && meal.name.trim())
  const recentIds = recentMealIds(
    normalized.history,
    normalized.settings.recentAvoidDays,
    options.now || new Date(),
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

function addHistoryEntry(data, meal, eatenAt = new Date().toISOString()) {
  return normalizeData({
    ...data,
    history: [
      {
        id: createId('history'),
        mealId: meal.id,
        mealName: meal.name,
        eatenAt,
      },
      ...(Array.isArray(data.history) ? data.history : []),
    ],
  })
}

module.exports = {
  defaultSettings,
  emptyData,
  clampWeight,
  createId,
  normalizeData,
  recentMealIds,
  pickWeightedMeal,
  getWheelPick,
  addHistoryEntry,
}
