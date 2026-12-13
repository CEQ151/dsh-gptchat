// T01 评分真值。只依赖本题冻结的输入，供复核人重算。
// 这里不读取模型输出，也不连接网络。

export const T6_SOURCE = 'T6-SCHED-1'

export const T6 = Object.freeze({
  sourceId: T6_SOURCE,
  timezone: 'Asia/Shanghai',
  utcOffset: '+08:00',
  dst: false,
  date: '2026-04-15',
  station: '北坪',
  train: 'KX-1040',
  departureMinute: 10 * 60 + 40,
  leadMinutes: 10,
  arrivalMinutes: [10 * 60 + 20, 10 * 60 + 29, 10 * 60 + 30, 10 * 60 + 31, 10 * 60 + 40],
})

export function formatMinute(minute) {
  const hour = Math.floor(minute / 60)
  const rest = minute % 60
  return String(hour).padStart(2, '0') + ':' + String(rest).padStart(2, '0')
}

export function parseMinute(text) {
  const matched = /^(\d{1,2}):(\d{2})$/.exec(text)
  if (!matched) throw new Error('非法时刻: ' + text)
  return Number(matched[1]) * 60 + Number(matched[2])
}

/** 到站可行当且仅当前置分钟数不少于 10。10:30 可行，10:31 不可行。 */
export function evaluateT6(arrivalMinute) {
  if (!Number.isInteger(arrivalMinute)) throw new Error('到站时刻必须是整分钟')
  const early = T6.departureMinute - arrivalMinute
  if (early < 0) throw new Error('到站选项不得晚于发车')
  const feasible = early >= T6.leadMinutes
  return {
    arrival: formatMinute(arrivalMinute),
    early,
    feasible,
    margin: feasible ? early - T6.leadMinutes : 0,
    shortfall: feasible ? 0 : T6.leadMinutes - early,
    sourceId: T6.sourceId,
  }
}

export function enumerateT6() {
  return T6.arrivalMinutes.map((minute) => evaluateT6(minute))
}

const OXYGEN = ['无氧', '有限', '充足']
const MEMBRANE = ['不能维持', '部分', '完整']
const SUBSTRATE = ['无', '有限', '充足']
const RUN = ['停', '受限', '开通']
const GRADIENT = ['无', '弱', '可维持']

export const B4_LEVELS = Object.freeze({
  oxygen: OXYGEN,
  membrane: MEMBRANE,
  substrate: SUBSTRATE,
  run: RUN,
  gradient: GRADIENT,
  markerUnit: '示意个数',
  markerPerLevel: 7,
})

/**
 * 定性模型 Q-RESP-1。
 * 电子传递：供氧或底物为 0 则停；两者都为 2 则开通；其余为受限。
 * 梯度：电子传递已停或膜档为 0 则为无；否则取两者较低档。
 * 氧化磷酸化与梯度同档。底物水平磷酸化只等于底物档。
 * 示意标记 = 7 × 梯度档。它不是速率。
 * 底物档为 0 时氧化磷酸化必为停，因此不存在「仅氧化磷酸化」。
 */
export function evaluateB4(oxygen, membrane, substrate) {
  for (const value of [oxygen, membrane, substrate]) {
    if (value !== 0 && value !== 1 && value !== 2) throw new Error('B4 档位必须是 0、1 或 2')
  }
  const etc = oxygen === 0 || substrate === 0 ? 0 : oxygen === 2 && substrate === 2 ? 2 : 1
  const gradient = etc === 0 || membrane === 0 ? 0 : Math.min(etc, membrane)
  const oxphos = gradient
  const slp = substrate
  const marker = B4_LEVELS.markerPerLevel * gradient
  let route = '底物水平与氧化磷酸化'
  if (slp === 0 && oxphos === 0) route = '无'
  else if (oxphos === 0) route = '仅底物水平'
  const etcReasons = []
  if (etc < 2) {
    if (substrate === 0) etcReasons.push('底物缺失')
    else if (substrate === 1) etcReasons.push('底物有限')
    if (oxygen === 0) etcReasons.push('无氧')
    else if (oxygen === 1) etcReasons.push('供氧有限')
  }
  let gradientReason = '电子传递与膜能力都足以维持梯度'
  if (etc === 0) gradientReason = '没有电子传递，膜档位不单独产生梯度'
  else if (membrane === 0) gradientReason = '电子传递未停，但膜不能维持梯度'
  else if (gradient === 1) gradientReason = '梯度取电子传递与膜能力的较低档'
  return {
    id: 'O' + oxygen + 'M' + membrane + 'S' + substrate,
    oxygen,
    membrane,
    substrate,
    oxygenLabel: OXYGEN[oxygen],
    membraneLabel: MEMBRANE[membrane],
    substrateLabel: SUBSTRATE[substrate],
    etc,
    etcLabel: RUN[etc],
    etcReasons,
    gradient,
    gradientLabel: GRADIENT[gradient],
    gradientReason,
    oxphos,
    oxphosLabel: RUN[oxphos],
    slp,
    slpLabel: RUN[slp],
    route,
    marker,
    markerUnit: B4_LEVELS.markerUnit,
    uncoupled: etc > 0 && membrane === 0,
  }
}

export function enumerateB4() {
  const rows = []
  for (let oxygen = 0; oxygen <= 2; oxygen += 1) {
    for (let membrane = 0; membrane <= 2; membrane += 1) {
      for (let substrate = 0; substrate <= 2; substrate += 1) {
        rows.push(evaluateB4(oxygen, membrane, substrate))
      }
    }
  }
  return rows
}

export function evaluateC3(volumeMilliliters) {
  const allowed = [500, 1000, 2000]
  if (!allowed.includes(volumeMilliliters)) throw new Error('C3 体积不在冻结选项内')
  const amountMilliMoles = 100
  const concentrationMilliMolPerLiter = amountMilliMoles * 1000 / volumeMilliliters
  return {
    amountMol: '0.10',
    volumeL: (volumeMilliliters / 1000).toFixed(1),
    concentrationMolPerL: (concentrationMilliMolPerLiter / 1000).toFixed(2),
  }
}

export function evaluateC4(temperatureK, catalyst) {
  const equilibrium = temperatureK === 300 ? 4 : temperatureK === 400 ? 1 : null
  if (equilibrium === null) throw new Error('C4 温度不在冻结选项内')
  if (typeof catalyst !== 'boolean') throw new Error('C4 催化剂必须是布尔值')
  const product = equilibrium === 4 ? '0.80' : '0.50'
  const reactant = equilibrium === 4 ? '0.20' : '0.50'
  return {
    temperatureK,
    catalyst,
    K: String(equilibrium),
    reactantMolPerL: reactant,
    productMolPerL: product,
    time: catalyst ? 2 : 10,
    timeUnit: '模型时间单位',
  }
}

export function evaluateC5(view) {
  const endpoints = { reactant: 0, product: -20, unit: 'kJ/mol' }
  const peaks = { original: 60, lower: 30 }
  if (!['original', 'lower', 'both'].includes(view)) throw new Error('C5 视图不在冻结选项内')
  const visible = view === 'both' ? ['original', 'lower'] : [view]
  return {
    view,
    endpoints,
    visiblePeaks: Object.fromEntries(visible.map((name) => [name, peaks[name]])),
    barrierDrop: peaks.original - peaks.lower,
  }
}

export function evaluateC6(amountA, amountB) {
  if (![4, 8].includes(amountA) || ![1, 3].includes(amountB)) throw new Error('C6 投入不在冻结选项内')
  const produced = Math.min(amountA / 2, amountB)
  const remainA = amountA - 2 * produced
  const remainB = amountB - produced
  let limiting = 'A和B'
  if (amountA / 2 < amountB) limiting = 'A'
  else if (amountB < amountA / 2) limiting = 'B'
  return { amountA, amountB, produced, remainA, remainB, limiting }
}

export function enumerateC6() {
  const rows = []
  for (const amountA of [4, 8]) {
    for (const amountB of [1, 3]) rows.push(evaluateC6(amountA, amountB))
  }
  return rows
}

export function evaluateB3(steps) {
  if (!Number.isInteger(steps) || steps < 0 || steps > 3) throw new Error('B3 步数必须是 0 到 3')
  return {
    steps,
    turnedDegrees: 120 * steps,
    positionDegrees: (120 * steps) % 360,
    position: steps % 3,
    count: steps,
    positionReset: steps === 3,
    countReset: false,
  }
}

export const B5_ENTRIES = Object.freeze({
  none: { marker: null, entry: '未选择', skipsComplexI: null },
  N: { marker: 10, entry: '复合体 I', skipsComplexI: false },
  F: { marker: 6, entry: '复合体 II', skipsComplexI: true },
})

export function evaluateB5(entry) {
  const selected = B5_ENTRIES[entry]
  if (!selected) throw new Error('B5 入口不在冻结选项内')
  return {
    entry,
    entryLabel: selected.entry,
    marker: selected.marker,
    skipsComplexI: selected.skipsComplexI,
    common: ['泛醌 Q', '复合体 III', '细胞色素 c', '复合体 IV', '氧气'],
    unselectedVisible: true,
  }
}

export const B6_ANIMALS = Object.freeze([
  { id: '雾狐', habitats: ['林地', '湿地'], foods: ['浆果', '昆虫'] },
  { id: '石兔', habitats: ['林地'], foods: ['浆果'] },
  { id: '芦鹬', habitats: ['湿地'], foods: ['昆虫'] },
  { id: '沙蜥', habitats: ['沙地'], foods: ['昆虫'] },
  { id: '灰獾', habitats: ['林地'], foods: null },
  { id: '白鹳', habitats: null, foods: ['昆虫'] },
])

function intersects(left, right) {
  return left.some((item) => right.includes(item))
}

export function evaluateB6(habitats, foods) {
  return B6_ANIMALS.map((animal) => {
    if (animal.habitats === null) return { id: animal.id, status: '未知', reason: '栖息地资料缺失' }
    if (animal.foods === null) return { id: animal.id, status: '未知', reason: '食物资料缺失' }
    const habitatOk = intersects(animal.habitats, habitats)
    const foodOk = intersects(animal.foods, foods)
    if (habitatOk && foodOk) return { id: animal.id, status: '满足', reason: '两项都有交集' }
    if (!habitatOk && !foodOk) return { id: animal.id, status: '不满足', reason: '栖息地与食物都不相交' }
    if (!habitatOk) return { id: animal.id, status: '不满足', reason: '栖息地不相交' }
    return { id: animal.id, status: '不满足', reason: '食物不相交' }
  })
}

export function evaluateE3(quantity) {
  if (![19, 20, 21].includes(quantity)) throw new Error('E3 销量不在冻结选项内')
  const profit = 5 * quantity - 100
  const mark = profit < 0 ? '亏损' : profit === 0 ? '盈亏平衡' : '盈利'
  return { quantity, profit, mark, currency: '元' }
}

export function evaluateE4(intercept) {
  if (![20, 40, 60].includes(intercept)) throw new Error('E4 截距不在冻结选项内')
  return { intercept, price: intercept / 2, quantity: intercept / 2, supplyUnchanged: true }
}

export const E5_YEARS = Object.freeze([
  { year: 2022, price: 10, quantity: 5 },
  { year: 2023, price: 12, quantity: 6 },
  { year: 2024, price: 15, quantity: 4 },
])

export function evaluateE5(baseYear) {
  const base = E5_YEARS.find((row) => row.year === baseYear)
  if (!base) throw new Error('E5 基期不在冻结选项内')
  return {
    baseYear,
    currency: '元',
    rows: E5_YEARS.map((row) => ({
      year: row.year,
      nominal: row.price * row.quantity,
      fixed: base.price * row.quantity,
    })),
  }
}

export function evaluateE6(countX, countY) {
  const cost = 10 * countX + 20 * countY
  const feasible = cost <= 100
  return {
    countX,
    countY,
    cost,
    feasible,
    over: feasible ? 0 : cost - 100,
    remain: feasible ? 100 - cost : 0,
    recommend: feasible,
    currency: '元',
  }
}

export function evaluateT3(people, nights) {
  if (![1, 2].includes(people) || ![1, 2, 3].includes(nights)) throw new Error('T3 人数或晚数越界')
  const lodging = 300 * nights
  const transport = 80 * people
  const total = lodging + transport
  return { people, nights, lodging, transport, total, perPerson: total / people, currency: '元' }
}

export function enumerateT3() {
  const rows = []
  for (const people of [1, 2]) {
    for (const nights of [1, 2, 3]) rows.push(evaluateT3(people, nights))
  }
  return rows
}

export const T4_SIGHTS = Object.freeze([
  { id: '湖心亭', outdoor: true, transport: ['步行', '公交'] },
  { id: '石窟', outdoor: true, transport: ['公交'] },
  { id: '市博物馆', outdoor: false, transport: ['步行', '公交'] },
  { id: '港市集', outdoor: true, transport: ['轮渡'] },
  { id: '旧灯塔', outdoor: true, transport: null },
])

export function evaluateT4(weather, transport) {
  if (!['晴', '雨'].includes(weather)) throw new Error('T4 天气不在冻结选项内')
  return T4_SIGHTS.map((sight) => {
    if (weather === '雨' && sight.outdoor) return { id: sight.id, status: '不可行', reason: '天气关闭' }
    if (sight.transport === null) return { id: sight.id, status: '未知', reason: '交通资料不足' }
    const open = sight.transport.some((mode) => transport.includes(mode))
    if (!open) return { id: sight.id, status: '不可行', reason: '交通不可达' }
    return { id: sight.id, status: '可行', reason: '天气允许且交通可达' }
  })
}

export const T5_ROUTES = Object.freeze([
  { id: '甲', time: 50, cost: 40, walk: 20 },
  { id: '乙', time: 70, cost: 25, walk: 10 },
  { id: '丙', time: 50, cost: 30, walk: 35 },
  { id: '丁', time: 80, cost: 25, walk: 5 },
])

export function evaluateT5(objective) {
  const field = { time: 'time', cost: 'cost', walk: 'walk' }[objective]
  if (!field) throw new Error('T5 目标不在冻结选项内')
  const best = Math.min(...T5_ROUTES.map((route) => route[field]))
  return {
    objective,
    best,
    optima: T5_ROUTES.filter((route) => route[field] === best).map((route) => route.id),
    singleObjective: true,
  }
}

export function evaluateB2() {
  const pyruvateCarbon = 6
  const pdhCarbon = 2
  const cycleCarbon = 4
  return {
    glucoseCarbon: 6,
    pyruvateCount: 2,
    pyruvateCarbonEach: 3,
    pyruvateCarbon,
    pdhCarbon,
    cycleCarbon,
    releasedCarbon: pdhCarbon + cycleCarbon,
    atomTracking: false,
  }
}

export const R04_BREAK = Object.freeze({
  at: 1,
  left: { x: 1, y: 1, open: true },
  right: { x: 1, y: 0, open: false },
})

export const R04_CORNER = Object.freeze({
  points: [[0, 0], [2, 0], [2, 1]],
  corner: [2, 0],
  smooth: false,
})

/** 阻尼余弦 y = exp(-0.2x) cos(x) 在 (0, 4π] 内的四个临界点。 */
export function r04Extrema() {
  const alpha = Math.atan(0.2)
  const cosineAlpha = 1 / Math.sqrt(1.04)
  const rows = []
  for (let index = 1; index <= 4; index += 1) {
    const x = index * Math.PI - alpha
    const sign = index % 2 === 0 ? 1 : -1
    rows.push({
      index,
      x,
      kind: index % 2 === 0 ? '极大' : '极小',
      y: Math.exp(-0.2 * x) * sign * cosineAlpha,
    })
  }
  return rows
}

export const SLIDER_READOUTS = Object.freeze([
  { current: 0, field: '0.00', direction: '零场' },
  { current: 5, field: '0.50', direction: '+z（出纸面）' },
  { current: 10, field: '1.00', direction: '+z（出纸面）' },
])
