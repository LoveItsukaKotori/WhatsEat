const { createDefaultMeals } = require('./defaultMeals')
const { normalizeData } = require('./mealLogic')

const storageKey = 'meal-wheel-data'

function createInitialData() {
  return normalizeData({
    meals: createDefaultMeals(),
    history: [],
    settings: {
      recentAvoidDays: 7,
    },
  })
}

function loadMealData() {
  try {
    const saved = wx.getStorageSync(storageKey)
    if (saved) {
      return normalizeData(saved)
    }
  } catch (error) {
    console.warn('load meal data failed', error)
  }

  const initialData = createInitialData()
  saveMealData(initialData)
  return initialData
}

function saveMealData(data) {
  const normalized = normalizeData(data)
  wx.setStorageSync(storageKey, normalized)
  return normalized
}

function resetMealData() {
  const initialData = createInitialData()
  saveMealData(initialData)
  return initialData
}

module.exports = {
  createInitialData,
  loadMealData,
  saveMealData,
  resetMealData,
}
