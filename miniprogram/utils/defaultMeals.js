const defaultMealNames = [
  '炒饭',
  '盖浇饭',
  '麻辣烫',
  '黄焖鸡',
  '兰州拉面',
  '牛肉面',
  '重庆小面',
  '米线',
  '螺蛳粉',
  '饺子',
  '馄饨',
  '煲仔饭',
  '寿司',
  '汉堡',
  '披萨',
  '炸鸡',
  '烤肉饭',
  '沙县小吃',
  '冒菜',
  '酸菜鱼',
  '烤鱼',
  '火锅',
  '轻食沙拉',
  '粥',
  '肠粉',
  '包子豆浆',
  '咖喱饭',
  '日式拉面',
  '拌饭',
  '烧腊饭',
]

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

module.exports = {
  defaultMealNames,
  createDefaultMeals,
}
