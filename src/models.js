/** 仅接受官方 Messages 模型；兼容旧面板保存的官方路由前缀。 */
export function officialModel(value) {
  if (typeof value !== 'string') return undefined
  const id = value.replace(/^deepseek-(?:official|account)\//u, '')
  if (id === 'deepseek-flash' || id === 'deepseek-v4-pro') return id
  if (id === 'deepseek-chat' || id === 'deepseek-reasoner' ||
      id === 'deepseek-v4-flash' || id === 'deepseek-v4-flash-vision-exp') return 'deepseek-flash'
  return undefined
}
