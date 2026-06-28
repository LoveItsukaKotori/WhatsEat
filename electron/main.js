import { app, BrowserWindow, ipcMain } from 'electron'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataFileName = 'meal-wheel-data.json'

const defaultMealNames = [
  '炒饭',
  '蛋炒饭',
  '盖浇饭',
  '黄焖鸡',
  '烤肉饭',
  '煲仔饭',
  '咖喱饭',
  '拌饭',
  '烧腊饭',
  '隆江猪脚饭',
  '卤肉饭',
  '鸡排饭',
  '照烧鸡饭',
  '黑椒牛柳饭',
  '鱼香肉丝饭',
  '木桶饭',
  '海南鸡饭',
  '石锅拌饭',
  '兰州拉面',
  '牛肉面',
  '重庆小面',
  '米线',
  '砂锅米线',
  '螺蛳粉',
  '酸辣粉',
  '热干面',
  '担担面',
  '刀削面',
  '炸酱面',
  '油泼面',
  '云吞面',
  '日式拉面',
  '越南河粉',
  '泰式炒河粉',
  '麻辣烫',
  '冒菜',
  '酸菜鱼',
  '烤鱼',
  '火锅',
  '串串香',
  '钵钵鸡',
  '麻辣香锅',
  '鸡公煲',
  '水煮肉片',
  '毛血旺',
  '麻婆豆腐',
  '宫保鸡丁',
  '鱼香肉丝',
  '辣椒炒肉',
  '小炒黄牛肉',
  '回锅肉',
  '红烧肉',
  '土豆牛腩',
  '番茄炒蛋',
  '地三鲜',
  '干锅花菜',
  '手撕包菜',
  '粉蒸肉',
  '白切鸡',
  '豉油鸡',
  '潮汕牛肉丸',
  '粤式点心',
  '沙县小吃',
  '饺子',
  '馄饨',
  '红油抄手',
  '包子豆浆',
  '粥',
  '肠粉',
  '生煎',
  '锅贴',
  '肉夹馍',
  '煎饼果子',
  '鸡蛋灌饼',
  '葱油饼',
  '凉皮',
  '凉面',
  '烧烤',
  '烤串',
  '炸串',
  '小龙虾',
  '寿司',
  '日式便当',
  '寿喜锅',
  '炸猪排',
  '部队锅',
  '韩式炸鸡',
  '汉堡',
  '披萨',
  '炸鸡',
  '三明治',
  '墨西哥卷饼',
  '轻食沙拉',
  '烤鸡胸饭',
  '自助餐',
  '章鱼烧',
  '铁板烧',
]

function dataFilePath() {
  return path.join(app.getPath('userData'), dataFileName)
}

function clampWeight(weight) {
  const value = Number(weight)
  if (!Number.isFinite(value)) {
    return 1
  }

  return Math.min(5, Math.max(1, Math.round(value)))
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function createDefaultMeals(now = new Date().toISOString()) {
  return defaultMealNames.map((name, index) => ({
    id: `default-${index + 1}`,
    name,
    weight: 3,
    enabled: true,
    createdAt: now,
    updatedAt: now,
  }))
}

function createDefaultData() {
  return {
    meals: createDefaultMeals(),
    history: [],
    settings: {
      recentAvoidDays: 7,
    },
  }
}

function normalizeData(data) {
  const source = data && typeof data === 'object' ? data : {}
  const recentAvoidDays = Math.round(Number(source.settings?.recentAvoidDays ?? 7))

  return {
    meals: Array.isArray(source.meals)
      ? source.meals
          .filter((meal) => meal && typeof meal === 'object')
          .map((meal) => {
            const now = new Date().toISOString()

            return {
              id: String(meal.id || createId('meal')),
              name: String(meal.name || '').trim(),
              weight: clampWeight(meal.weight),
              enabled: meal.enabled !== false,
              createdAt: String(meal.createdAt || now),
              updatedAt: String(meal.updatedAt || now),
            }
          })
      : [],
    history: Array.isArray(source.history)
      ? source.history
          .filter((entry) => entry && typeof entry === 'object')
          .map((entry) => ({
            id: String(entry.id || createId('history')),
            mealId: String(entry.mealId || ''),
            mealName: String(entry.mealName || ''),
            eatenAt: String(entry.eatenAt || new Date().toISOString()),
          }))
      : [],
    settings: {
      recentAvoidDays: Number.isFinite(recentAvoidDays) ? Math.max(0, recentAvoidDays) : 7,
    },
  }
}

function mergeDefaultMeals(data) {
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

async function loadData() {
  try {
    const raw = await readFile(dataFilePath(), 'utf8')
    const normalized = normalizeData(JSON.parse(raw))
    const merged = mergeDefaultMeals(normalized)

    if (merged.meals.length !== normalized.meals.length) {
      await saveData(merged)
    }

    return merged
  } catch {
    const data = createDefaultData()
    await saveData(data)
    return data
  }
}

async function saveData(data) {
  const normalized = normalizeData(data)
  const filePath = dataFilePath()
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, JSON.stringify(normalized, null, 2), 'utf8')
  return normalized
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 960,
    minHeight: 640,
    title: '吃什么轮盘',
    backgroundColor: '#f7f6f2',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    void win.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    void win.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

ipcMain.handle('meal-data:load', () => loadData())
ipcMain.handle('meal-data:save', (_event, data) => saveData(data))

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
