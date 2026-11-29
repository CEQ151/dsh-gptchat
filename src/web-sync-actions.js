/**
 * 官网同步的宿主侧动作：正式设置面板与自动同步共用。
 * 不包含诊断页面或其他临时测试入口。
 */
import {
  clearWebToken,
  hasWebToken,
  saveWebToken,
  webAccount,
  webBootstrap,
  webSessionHistory,
  webSessionList,
} from './web-sync-store.js'
import { captureBrowserLogin } from './web-login-browser.js'

/**
 * @param {string} home DSH_HOME
 * @param {{action?: string, id?: string}} input
 */
export async function runWebSyncAction(home, input = {}) {
  const action = typeof input.action === 'string' ? input.action : ''
  try {
    if (action === 'login') {
      const captured = await captureBrowserLogin()
      await saveWebToken(home, captured.token, captured.cookies)
      return { ok: true, action, saved: true }
    }
    if (action === 'saved') {
      return { ok: true, action, saved: await hasWebToken(home) }
    }
    if (action === 'account') {
      return { ok: true, action, result: await webAccount(home) }
    }
    if (action === 'clear') {
      await clearWebToken(home)
      return { ok: true, action, saved: false }
    }
    if (action === 'bootstrap') {
      return { ok: true, action, result: await webBootstrap(home) }
    }
    if (action === 'sessions') {
      return { ok: true, action, result: await webSessionList(home) }
    }
    if (action === 'history') {
      return { ok: true, action, result: await webSessionHistory(home, String(input.id ?? '')) }
    }
    return { ok: false, error: '未知 action' }
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error) }
  }
}
