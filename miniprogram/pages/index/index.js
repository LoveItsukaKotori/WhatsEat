const {
  addHistoryEntry,
  clampWeight,
  createId,
  getWheelPick,
  normalizeData,
} = require('../../utils/mealLogic')
const {
  loadMealData,
  saveMealData,
  resetMealData,
} = require('../../utils/storageClient')

const tabs = [
  { id: 'wheel', label: '轮盘' },
  { id: 'meals', label: '菜单' },
  { id: 'history', label: '历史' },
  { id: 'settings', label: '设置' },
]

function pad(value) {
  const text = String(value)
  return text.length >= 2 ? text : `0${text}`
}

function formatDateTime(value) {
  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return value
  }

  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function createViewState(mealData, extra) {
  const normalized = normalizeData(mealData)
  const preview = getWheelPick(normalized, { random: () => 0 })
  const enabledCount = normalized.meals.filter((meal) => meal.enabled).length
  const history = normalized.history
    .slice()
    .sort((left, right) => new Date(right.eatenAt).getTime() - new Date(left.eatenAt).getTime())
    .map((entry) => ({
      ...entry,
      displayTime: formatDateTime(entry.eatenAt),
    }))

  return {
    mealData: normalized,
    meals: normalized.meals,
    candidates: preview.candidates,
    avoidedMeals: preview.avoided,
    history,
    enabledCount,
    totalCount: normalized.meals.length,
    recentCount: preview.avoided.length,
    avoidDays: normalized.settings.recentAvoidDays,
    hasCandidates: preview.candidates.length > 0,
    ...(extra || {}),
  }
}

Page({
  data: {
    tabs,
    activeTab: 'wheel',
    mealData: {
      meals: [],
      history: [],
      settings: {
        recentAvoidDays: 7,
      },
    },
    meals: [],
    candidates: [],
    avoidedMeals: [],
    history: [],
    enabledCount: 0,
    totalCount: 0,
    recentCount: 0,
    avoidDays: 7,
    hasCandidates: false,
    message: '',
    spinning: false,
    selectedMeal: null,
    relaxedAvoidance: false,
    rollingMealName: '',
    newMealName: '',
    newMealWeight: 3,
  },

  onLoad() {
    const mealData = loadMealData()
    this.refreshView(mealData, {
      message: '菜单已准备好',
    })
  },

  onUnload() {
    this.clearSpinTimers()
  },

  refreshView(mealData, extra) {
    this.setData(createViewState(mealData, extra))
  },

  persist(nextData, message, extra) {
    try {
      const saved = saveMealData(nextData)
      this.refreshView(saved, {
        message: message || '已保存',
        ...(extra || {}),
      })

      if (message) {
        wx.showToast({
          title: message,
          icon: 'none',
          duration: 1200,
        })
      }
    } catch (error) {
      console.warn('save meal data failed', error)
      this.setData({
        message: '保存失败，请稍后重试',
      })
    }
  },

  clearSpinTimers() {
    if (this.rollTimer) {
      clearInterval(this.rollTimer)
      this.rollTimer = null
    }

    if (this.resultTimer) {
      clearTimeout(this.resultTimer)
      this.resultTimer = null
    }
  },

  switchTab(event) {
    const tab = event.currentTarget.dataset.tab
    this.setData({
      activeTab: tab,
    })
  },

  onNewMealNameInput(event) {
    this.setData({
      newMealName: event.detail.value,
    })
  },

  onNewMealWeightInput(event) {
    this.setData({
      newMealWeight: clampWeight(event.detail.value),
    })
  },

  addMeal() {
    const name = this.data.newMealName.trim()

    if (!name) {
      this.setData({ message: '请输入菜品名称' })
      return
    }

    const duplicated = this.data.mealData.meals.some((meal) => meal.name.trim() === name)
    if (duplicated) {
      this.setData({ message: '这个菜品已经在菜单里' })
      return
    }

    const now = new Date().toISOString()
    const nextMeal = {
      id: createId('meal'),
      name,
      weight: clampWeight(this.data.newMealWeight),
      enabled: true,
      createdAt: now,
      updatedAt: now,
    }

    this.persist(
      {
        ...this.data.mealData,
        meals: [nextMeal, ...this.data.mealData.meals],
      },
      '已添加菜品',
      {
        newMealName: '',
        newMealWeight: 3,
      },
    )
  },

  toggleMeal(event) {
    const mealId = event.currentTarget.dataset.id
    const enabled = event.detail.value
    const now = new Date().toISOString()
    const nextMeals = this.data.mealData.meals.map((meal) => (
      meal.id === mealId
        ? {
            ...meal,
            enabled,
            updatedAt: now,
          }
        : meal
    ))

    this.persist(
      {
        ...this.data.mealData,
        meals: nextMeals,
      },
      '菜单已更新',
    )
  },

  renameMeal(event) {
    const mealId = event.currentTarget.dataset.id
    const name = event.detail.value.trim()
    const currentMeal = this.data.mealData.meals.find((meal) => meal.id === mealId)

    if (!currentMeal) {
      return
    }

    if (!name) {
      this.refreshView(this.data.mealData, {
        message: '菜品名称不能为空',
      })
      return
    }

    const duplicated = this.data.mealData.meals.some((meal) => meal.id !== mealId && meal.name.trim() === name)
    if (duplicated) {
      this.refreshView(this.data.mealData, {
        message: '这个菜品已经在菜单里',
      })
      return
    }

    if (currentMeal.name === name) {
      return
    }

    const now = new Date().toISOString()
    const nextMeals = this.data.mealData.meals.map((meal) => (
      meal.id === mealId
        ? {
            ...meal,
            name,
            updatedAt: now,
          }
        : meal
    ))

    this.persist(
      {
        ...this.data.mealData,
        meals: nextMeals,
      },
      '名称已更新',
    )
  },

  changeMealWeight(event) {
    const mealId = event.currentTarget.dataset.id
    const weight = clampWeight(event.detail.value)
    const now = new Date().toISOString()
    const nextMeals = this.data.mealData.meals.map((meal) => (
      meal.id === mealId
        ? {
            ...meal,
            weight,
            updatedAt: now,
          }
        : meal
    ))

    this.persist(
      {
        ...this.data.mealData,
        meals: nextMeals,
      },
      '权重已更新',
    )
  },

  deleteMeal(event) {
    const mealId = event.currentTarget.dataset.id
    const meal = this.data.mealData.meals.find((item) => item.id === mealId)

    wx.showModal({
      title: '删除菜品',
      content: `确定删除「${meal ? meal.name : '这个菜品'}」吗？`,
      confirmColor: '#d9483b',
      success: (result) => {
        if (!result.confirm) {
          return
        }

        this.persist(
          {
            ...this.data.mealData,
            meals: this.data.mealData.meals.filter((item) => item.id !== mealId),
          },
          '已删除菜品',
        )
      },
    })
  },

  spinWheel() {
    if (this.data.spinning) {
      return
    }

    const pick = getWheelPick(this.data.mealData)

    if (!pick.meal) {
      this.setData({
        selectedMeal: null,
        rollingMealName: '',
        relaxedAvoidance: false,
        message: '菜单里没有可用菜品',
      })
      return
    }

    this.clearSpinTimers()

    const selectedMeal = pick.meal
    const candidates = pick.candidates
    this.setData({
      spinning: true,
      selectedMeal: null,
      relaxedAvoidance: false,
      rollingMealName: candidates[0] ? candidates[0].name : selectedMeal.name,
      message: '',
    })

    wx.vibrateShort({ type: 'light' })

    let tick = 0
    this.rollTimer = setInterval(() => {
      tick += 1
      const meal = tick > 14
        ? selectedMeal
        : candidates[Math.floor(Math.random() * candidates.length)] || selectedMeal

      this.setData({
        rollingMealName: meal.name,
      })
    }, 80)

    this.resultTimer = setTimeout(() => {
      this.clearSpinTimers()
      this.setData({
        spinning: false,
        selectedMeal,
        relaxedAvoidance: pick.relaxedAvoidance,
        rollingMealName: selectedMeal.name,
        message: pick.relaxedAvoidance ? '最近吃过的都在候选里，已自动放宽避重' : '抽签完成',
      })
    }, 1300)
  },

  confirmMeal() {
    if (!this.data.selectedMeal || this.data.spinning) {
      return
    }

    const nextData = addHistoryEntry(this.data.mealData, this.data.selectedMeal)
    this.persist(nextData, '已记录到最近吃过', {
      selectedMeal: null,
      relaxedAvoidance: false,
      rollingMealName: '',
    })
  },

  deleteHistory(event) {
    const historyId = event.currentTarget.dataset.id
    this.persist(
      {
        ...this.data.mealData,
        history: this.data.mealData.history.filter((entry) => entry.id !== historyId),
      },
      '已删除历史记录',
    )
  },

  clearHistory() {
    if (this.data.history.length === 0) {
      return
    }

    wx.showModal({
      title: '清空历史',
      content: '确定清空全部吃过记录吗？',
      confirmColor: '#d9483b',
      success: (result) => {
        if (!result.confirm) {
          return
        }

        this.persist(
          {
            ...this.data.mealData,
            history: [],
          },
          '历史记录已清空',
        )
      },
    })
  },

  updateAvoidDays(event) {
    const recentAvoidDays = Math.min(30, Math.max(0, Math.round(Number(event.detail.value))))
    const nextData = {
      ...this.data.mealData,
      settings: {
        ...this.data.mealData.settings,
        recentAvoidDays: Number.isFinite(recentAvoidDays) ? recentAvoidDays : 7,
      },
    }

    this.persist(nextData, '设置已保存')
  },

  resetAllData() {
    wx.showModal({
      title: '恢复默认菜单',
      content: '这会清空历史记录，并恢复默认菜品。确定继续吗？',
      confirmColor: '#d9483b',
      success: (result) => {
        if (!result.confirm) {
          return
        }

        const nextData = resetMealData()
        this.refreshView(nextData, {
          selectedMeal: null,
          relaxedAvoidance: false,
          rollingMealName: '',
          message: '已恢复默认菜单',
        })
      },
    })
  },
})
