import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { odeQuestion, jordanQuestion, branchQuestion, fieldQuestion, failureQuestion, runnerFailureQuestion } from '../test/fixtures/hybrid-visuals.mjs'

const [hostLog, out, dependencyDir, executablePath] = process.argv.slice(2)
if (!hostLog || !out || !dependencyDir || !executablePath) {
  throw new Error('Usage: node scripts/smoke-hybrid-web.mjs <private-host-log> <output-dir> <playwright-install-dir> <chrome-executable>')
}
const { chromium } = createRequire(path.resolve(dependencyDir, 'package.json'))('playwright-core')
const raw = fs.readFileSync(hostLog, 'utf8')
const entry = raw.match(/dsh web: (http[:][/][/]127[.]0[.]0[.]1:\d+[/]\?token=\S+)/)?.[1]
if (!entry) throw new Error('The supplied log does not contain a test loopback DSH URL.')
fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath, headless: true })
const evidence = { screenshots: [], responses: [], checks: [] }
try {
 const context = await browser.newContext({viewport:{width:1440,height:960}, deviceScaleFactor: 1, colorScheme:'light'})
 const page = await context.newPage()
 page.setDefaultTimeout(9000)
 page.on('response', async (response) => {
   if (new URL(response.url()).pathname !== '/webchat/anthropic/v1/messages') return
   evidence.responses.push({status:response.status(), replay:response.headers()['x-dsh-hybrid-replay']})
 })
 page.on('pageerror', error => { console.log('pageerror',error.message) })
 await page.addInitScript(() => {
   window.__qaSandboxErrors = [];
   window.addEventListener('message', ({ data, origin }) => {
     if (origin === 'null' && data?.type === 'dsui:error') window.__qaSandboxErrors.push(data.message);
   });
 });
 await page.goto(entry,{waitUntil:'domcontentloaded'})
 async function dismissIntro() {
   for (const label of ['继续','稍后配置']) {
     const button = page.getByText(label,{exact:true})
     if (await button.waitFor({timeout:2500}).then(()=>true,()=>false)) await button.click()
   }
 }
 await dismissIntro()
 await page.getByRole('button',{name:'GPTChat',exact:true}).click()
 const frame = page.frameLocator('iframe[title="GPTChat"]')
 const input = frame.getByPlaceholder('给 DeepSeek 发送消息')
 await input.waitFor()
 async function ask(question) {
   await frame.getByRole('button',{name:'开启新对话',exact:true}).click()
   await input.fill(question)
   await frame.getByRole('button',{name:'发送',exact:true}).click()
 }
 async function screenshot(file, state, element) {
   const iframe = page.locator('iframe[title="GPTChat"]')
   const dimensions = await iframe.boundingBox()
   if (file.includes('narrow')) assert.ok(dimensions?.width >= 345 && dimensions?.width <= 405)
   if (!file.includes('zoom')) await page.waitForFunction(() =>
     [...document.querySelectorAll('[role="status"]')].every(el =>
       !el.textContent?.includes('重置') || Number(getComputedStyle(el).opacity) < 0.02))
   await frame.locator('body').evaluate(() => document.fonts.ready)
   await (element ?? page).screenshot({path:path.join(out,file),animations:'disabled'})
   evidence.screenshots.push({file,state,window:page.viewportSize(),frameWidth: dimensions?.width,
     theme:await frame.locator('body').evaluate(b=>b.classList.contains('dark')?'dark':'light'),
     zoom:await frame.locator('html').evaluate(el=>el.style.zoom || '100%')})
 }
 async function narrow() {
   const iframe = page.locator('iframe[title="GPTChat"]')
   await page.setViewportSize({width:426,height:960})
   await page.waitForFunction(()=>{
     const width = document.querySelector('iframe[title="GPTChat"]')?.getBoundingClientRect().width
     return width >= 345 && width <= 405
   })
   const width = Math.round((await iframe.boundingBox())?.width ?? 0)
   assert.ok(width >= 345 && width <= 405,'narrow GPTChat frame width: '+width)
   const overflow = await frame.locator('html').evaluate(e=>e.scrollWidth - e.clientWidth)
   assert.ok(overflow <= 1,'outer document has horizontal overflow: '+overflow)
   return width
 }
 async function restoreWidth() {
   await page.setViewportSize({width:1440,height:960})
 }
 const variant = (card) => card.locator('[data-selected-option]').getAttribute('data-selected-option')
 const gm = frame.locator('[data-visual-id="jordan-gm"]')
 const exp = frame.locator('[data-visual-id="jordan-exp"]')
 await ask(jordanQuestion)
 await frame.getByText('矩阵分块',{exact:true}).waitFor()
 assert.equal(await gm.count(),0,'incomplete closing line must not mount')
 await gm.waitFor()
 assert.equal(await exp.count(),0,'GM is available before subsequent SSE chunks')
 assert.equal(await variant(gm),'gm2')
 const gm2 = gm.getByRole('radio',{name:'GM = 2',exact:true})
 await gm2.focus()
 await gm2.press('ArrowRight')
 assert.equal(await variant(gm),'gm3')
 await exp.waitFor()
 assert.equal(await variant(gm),'gm3','subsequent SSE must retain selected state')
 await frame.locator('img.md-genui-svg-img').waitFor()
 assert.ok(await frame.locator('img.md-genui-svg-img').evaluate(e=>e.complete && e.naturalWidth > 0))
 await gm.getByRole('radio',{name:'GM = 2',exact:true}).check()
 assert.equal(await variant(gm),'gm2')
 assert.equal(await gm.locator('td[data-block="0"]').count(),4)
 assert.equal(await gm.locator('td[data-block="1"]').count(),1)
 assert.match(await gm.innerText(), /广义特征向量缺额\s*1/)
 assert.equal(await gm.locator('td .katex').count(),9)
 await gm.scrollIntoViewIfNeeded()
 await screenshot('01-jordan-dsh.png','Jordan GM=2，DSH GPTChat 全窗口')
 await gm.getByRole('radio',{name:'GM = 1',exact:true}).check()
 assert.equal(await gm.locator('td[data-block="0"]').count(),9)
 await screenshot('02-jordan-gm1.png','Jordan GM=1',gm)
 await gm.getByRole('radio',{name:'GM = 3',exact:true}).check()
 assert.equal(await gm.locator('td[data-block]').count(),3)
 for (const [i,label] of ['常数项','加一次项','加二次项'].entries()) {
   await exp.getByRole('radio',{name:label,exact:true}).check()
   assert.equal(await variant(exp),'k'+i)
 }
 await screenshot('03-jordan-exp.png','Jordan 第 2 次项已加入',exp)
 const chain = frame.locator('img.md-genui-svg-img')
 await chain.scrollIntoViewIfNeeded()
 await screenshot('08-jordan-chain.png','Jordan 链和周围公式')
 await gm.getByRole('radio',{name:'GM = 3',exact:true}).focus()
 for (const key of ['Control+-','Control+-']) await page.keyboard.press(key)
 assert.equal(await frame.locator('html').evaluate(el=>el.style.zoom),'80%')
 await screenshot('11-jordan-zoom-80.png','Jordan GM=3，面板 80%',gm)
 for (const key of ['Control+=','Control+=','Control+=','Control+=']) await page.keyboard.press(key)
 assert.equal(await frame.locator('html').evaluate(el=>el.style.zoom),'125%')
 await screenshot('12-jordan-zoom-125.png','Jordan GM=3，面板 125%',gm)
 await page.keyboard.press('Control+0')
 assert.equal(await variant(gm),'gm3')
 const narrowJordan = await narrow()
 await screenshot('13-jordan-narrow.png','Jordan GM=3，窄面板 '+narrowJordan+'px',gm)
 await restoreWidth()
 await page.emulateMedia({colorScheme:'dark'})
 await frame.locator('body.dark').waitFor({state:'attached'})
 await gm.scrollIntoViewIfNeeded()
 await screenshot('09-jordan-dark.png','Jordan GM=3 深色',gm)
 await page.emulateMedia({colorScheme:'light'})
 await frame.locator('body.light').waitFor({state:'attached'})
 assert.equal(evidence.responses.filter(r=>r.replay==='jordan').length,1)
 evidence.checks.push('Jordan 档位、矩阵、KaTeX、SVG、真实 SSE 闭合与后续流式状态、单次 Messages 请求')

 await ask(failureQuestion)
 const fallback = frame.locator('[data-visual-error="invalid_json"]')
 await fallback.waitFor()
 assert.equal(await gm.count(),1)
 await frame.getByText('指数公式和上方已可用的矩阵卡片都仍可继续阅读。',{exact:true}).waitFor()
 await fallback.scrollIntoViewIfNeeded()
 await screenshot('04-jordan-fallback.png','Jordan 单块错误，邻近公式仍可见')
 evidence.checks.push('无效原生块局部降级且兄弟卡片与正文保留')

 await ask(branchQuestion)
 const diagram=frame.locator('.md-mermaid-canvas svg')
 await diagram.waitFor()
 assert.match(await diagram.textContent(),/给定方阵/)
 assert.match(await diagram.textContent(),/可逆/)
 assert.match(await diagram.textContent(),/不可逆/)
 assert.ok((await diagram.textContent()).includes('是'))
 assert.ok((await diagram.textContent()).includes('否'))
 await frame.getByText(/存在非零向量落入零空间/).waitFor()
 await diagram.scrollIntoViewIfNeeded()
 await screenshot('05-branch-dsh.png','独立分支流程及上下文')
 await page.emulateMedia({colorScheme:'dark'})
 await frame.locator('body.dark').waitFor({state:'attached'})
 await screenshot('10-branch-dark.png','独立分支流程，深色')
 const narrowBranch = await narrow()
 await diagram.scrollIntoViewIfNeeded()
 await screenshot('14-branch-narrow.png','分支流程，窄面板 '+narrowBranch+'px')
 await restoreWidth()
 await page.emulateMedia({colorScheme:'light'})
 await frame.locator('body.light').waitFor({state:'attached'})
 evidence.checks.push('Mermaid 两条路径、分支标签与可逆性结论')

 await ask(fieldQuestion)
 const widget=frame.frameLocator('iframe[sandbox="allow-scripts"]')
 const slider=widget.locator('input[type="range"]')
 await slider.waitFor()
 const value=widget.locator('.ui-readout b').first()
 assert.equal(await value.innerText(),'0.50 μT')
 await slider.press('Home')
 await widget.getByText('0.00 μT',{exact:true}).waitFor()
 await slider.press('End')
 await widget.getByText('1.00 μT',{exact:true}).waitFor()
 assert.match(await widget.locator('.ui-readout').innerText(),/出纸面/)
 await widget.getByText('P，dB +z',{exact:true}).waitFor()
 await slider.press('ArrowLeft')
 assert.equal(await slider.inputValue(),'9.5')
 await widget.getByText('0.95 μT',{exact:true}).waitFor()
 await page.emulateMedia({colorScheme:'dark'})
 await frame.locator('body[data-ds-dark-theme="dark"]').waitFor({state:'attached'})
 await widget.locator('html[data-theme="dark"]').waitFor({state:'attached'})
 assert.equal(await slider.inputValue(),'9.5')
 await widget.getByText('0.95 μT',{exact:true}).waitFor()
 await screenshot('06-field-dsh-dark.png','毕奥–萨伐尔滑块，I=9.5 A，深色')
 await page.emulateMedia({colorScheme:'light'})
 await frame.locator('body.light').waitFor({state:'attached'})
 await screenshot('07-field-dsh-light.png','毕奥–萨伐尔滑块，I=9.5 A，浅色')
 const narrowField = await narrow()
 await slider.scrollIntoViewIfNeeded()
 assert.equal(await slider.inputValue(),'9.5')
 await screenshot('15-field-narrow.png','毕奥–萨伐尔，窄面板 '+narrowField+'px')
 await restoreWidth()
 assert.equal(evidence.responses.filter(r=>['field','field-widget'].includes(r.replay)).length,2)
 evidence.checks.push('连续滑块 0/5/10 A、方向、键盘、主题保持状态、两阶段请求')

 let odePromptDelivered = false
 page.on('request', (request) => {
   if (request.method() !== 'POST' || new URL(request.url()).pathname !== '/webchat/anthropic/v1/messages') return
   const body = request.postDataJSON()
   if (JSON.stringify(body.messages).includes(odeQuestion)) {
     const system = JSON.stringify(body.system)
     odePromptDelivered = system.includes('comparison') && system.includes('路线图')
   }
 })
 await ask(odeQuestion)
 const odeRows = frame.locator('[data-visual-id="ode-blocks"]')
 const odeGrid = frame.locator('[data-visual-id="ode-exponents"]')
 const odeTable = frame.locator('.markdown-table-wrapper table')
 await odeTable.waitFor()
 assert.equal(await odeRows.getByRole('listitem').count(), 3)
 assert.equal(await odeGrid.getByRole('listitem').count(), 2)
 assert.equal(await odeGrid.locator('math').count(), 4)
 assert.ok((await odeGrid.locator('annotation').last().textContent()).includes(String.raw`\frac{t^2}{2}`))
 assert.match(await diagram.textContent(), /广义特征向量链/)
 assert.equal(await odeTable.getByRole('row').count(), 4)
 const sections = await frame.locator('.ds-markdown').evaluateAll(nodes => [...nodes.flatMap(root =>
   [...root.querySelectorAll('.md-mermaid-canvas svg, [data-visual-id], .markdown-table-wrapper table')].map(node =>
     node.getAttribute('data-visual-id') ?? node.tagName.toLowerCase()))])
 assert.deepEqual(sections, ['svg', 'ode-blocks', 'ode-exponents', 'table'])
 const gridColumns = () => odeGrid.getByRole('list').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)
 assert.equal(await gridColumns(), 2)
 assert.ok(odePromptDelivered, 'the request must carry the new prompt')
 assert.equal(evidence.responses.filter(r=>r.replay==='ode').length, 1)
 await diagram.scrollIntoViewIfNeeded()
 await screenshot('16-ode-flow-dsh.png','矩阵 ODE 的解法流程位于分类推导之前')
 await odeRows.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
 await screenshot('20-ode-rows.png','三种 Jordan 结构逐行对照', odeRows)
 await odeGrid.scrollIntoViewIfNeeded()
 await screenshot('17-ode-compare-dsh.png','矩阵 ODE 的行式结构与双栏公式对照')
 await page.emulateMedia({colorScheme:'dark'})
 await frame.locator('body.dark').waitFor({state:'attached'})
 await screenshot('18-ode-compare-dark.png','矩阵指数双栏对照，深色', odeGrid)
 const narrowOde = await narrow()
 assert.equal(await gridColumns(), 1)
 assert.ok(await odeGrid.evaluate(node => node.scrollWidth <= node.clientWidth + 1), 'comparison has no horizontal overflow')
 await screenshot('19-ode-compare-narrow.png','宽度 ' + narrowOde + 'px 时，矩阵指数对照切到一栏', odeGrid)
 await restoreWidth()
 await page.emulateMedia({colorScheme:'light'})
 await frame.locator('body.light').waitFor({state:'attached'})
 evidence.checks.push('矩阵 ODE 发送新提示词，单轮按序渲染流程图、三行与两栏 KaTeX 对照、速查表；窄屏折为单栏')

 await ask(runnerFailureQuestion)
 await frame.getByText('bad-controls',{exact:true}).waitFor()
 await frame.getByText('bad-render',{exact:true}).waitFor()
 await frame.getByText('生成失败',{exact:true}).nth(1).waitFor()
 const sandboxErrors = await frame.locator('body').evaluate(()=>window.__qaSandboxErrors)
 assert.ok(sandboxErrors.some(error=>error.includes('requires an onChange callback')))
 assert.ok(sandboxErrors.some(error=>error.includes('DSUI.render is not a function')))
 evidence.checks.push('原始两种 DSUI API 误用在沙箱中独立标记失败')

 const seenBeforeReload = evidence.responses.length
 await page.reload({waitUntil:'domcontentloaded'})
 await dismissIntro()
 const tab = page.getByRole('button',{name:'GPTChat',exact:true})
 if (!await input.isVisible()) await tab.click()
 await frame.getByText('Jordan block · 混合图文',{exact:true}).first().click()
 await gm.waitFor()
 await exp.waitFor()
 assert.equal(await variant(gm),'gm2')
 assert.equal(evidence.responses.length,seenBeforeReload)
 evidence.checks.push('刷新后从测试会话库重开 Jordan，无需重新生成')
} finally {
 fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify(evidence,null,2))
 await browser.close()
 console.log(JSON.stringify(evidence))
}
