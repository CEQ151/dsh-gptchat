export const jordanQuestion = '画图讲解一下Jordan block'
export const flowQuestion = '画图解释非齐次矩阵微分方程的通解，分别画出分支汇合和常数变易的逐步公式流程。'
export const odeQuestion = '总结常系数齐次矩阵 ODE 的解法，重点讲不同特征值、复数特征值和重根。'
export const branchQuestion = '解释行列式如何判断矩阵可逆，并画流程图'
export const fieldQuestion = '解释毕奥–萨伐尔定律，画图并附交互滑块'
export const failureQuestion = '画图讲解一下Jordan block，并演示单个组件失败'
export const runnerFailureQuestion = '画图讲解控件签名错误并附交互滑块'

const fence = String.fromCharCode(96).repeat(3)
const block = (kind, source) => [fence + kind, source, fence, ''].join('\n')
const native = (card) => block('dsh-visual', JSON.stringify(card))
const lambda = '\\lambda'
const partition = [[3], [2, 1], [1, 1, 1]]
const jordanCard = {
  v: 1, id: 'jordan-gm', kind: 'matrix', title: '固定 AM = 3，切换 GM', defaultId: 'gm2',
  options: partition.map((sizes, index) => {
    const gm = index + 1
    return {
      id: 'gm' + gm, label: 'GM = ' + gm,
      rows: [[lambda, gm < 3 ? '1' : '0', '0'], ['0', lambda, gm === 1 ? '1' : '0'], ['0', '0', lambda]],
      diagonalBlocks: sizes,
      metrics: [
        { label: 'Jordan 块数', value: String(gm) },
        { label: '块大小', value: sizes.join(' + ') },
        { label: '广义特征向量缺额', value: String(3 - gm) },
      ],
      note: ['一条长度为 3 的链。', '一条长度为 2 的链和一个普通特征向量。', '三个线性无关的普通特征向量。'][index],
    }
  }),
}
const chain = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 104" role="img" aria-label="Jordan 链 v₃ 到 v₂ 到 v₁ 到零">
  <g fill="none" stroke="currentColor" stroke-width="1.8">
    <rect x="12" y="36" width="70" height="46" rx="9"/>
    <rect x="134" y="36" width="70" height="46" rx="9"/>
    <rect x="256" y="36" width="70" height="46" rx="9"/>
    <rect x="378" y="36" width="70" height="46" rx="9"/>
    <path d="M88 59h40l-8-5m8 5-8 5M210 59h40l-8-5m8 5-8 5M332 59h40l-8-5m8 5-8 5"/>
  </g>
  <g fill="currentColor" text-anchor="middle" font-family="system-ui">
    <text x="47" y="66" font-size="24">v₃</text>
    <text x="169" y="66" font-size="24">v₂</text>
    <text x="291" y="66" font-size="24">v₁</text>
    <text x="413" y="66" font-size="24">0</text>
    <text x="108" y="48" font-size="15">N</text>
    <text x="230" y="48" font-size="15">N</text>
    <text x="352" y="48" font-size="15">N</text>
  </g>
</svg>`
const exponentCard = {
  v: 1, id: 'jordan-exp', kind: 'matrix', title: '阶数为 3 时，指数级数如何截断', defaultId: 'k2',
  options: [0, 1, 2].map((k) => ({
    id: 'k' + k, label: ['常数项', '加一次项', '加二次项'][k],
    rows: [['1', k >= 1 ? 't' : '0', k === 2 ? '\\frac{t^2}{2}' : '0'], ['0', '1', k >= 1 ? 't' : '0'], ['0', '0', '1']],
    note: ['I', 'I + tN', 'I + tN + t²N²/2'][k] + '，整体乘以外因子。',
  })),
}
const jordanLead = String.raw`**Jordan 块**把同一个特征值的多条向量关系放进矩阵。对角线是 $\lambda$，超对角线的 $1$ 代表链向前走一步。

### 矩阵分块

固定代数重数 AM = 3，几何重数 GM 等于 Jordan 块数。三档块大小分别是 3、2+1、1+1+1。

`
const jordanTail = String.raw`

### 广义特征向量链

令 $N=J-\lambda I$。在长度为 3 的链上，$Nv_3=v_2$、$Nv_2=v_1$、$Nv_1=0$。

` + block('svg', chain) + String.raw`

### 矩阵指数只需前三项

因为 $N^3=0$，三次及更高次项都消失，留下有限和。

$$e^{tJ}=e^{\lambda t}\left(I+tN+\frac{t^2}{2}N^2\right).$$

`
const jordanParts = [jordanLead, native(jordanCard).slice(0, -1), '\n', jordanTail, native(exponentCard)]

const branchParts = [String.raw`对同一域上的方阵 $A$，行列式是否为零可以判断等式 $Ax=b$ 有没有对任意 $b$ 的唯一解。

$$\det(A)\ne 0 \iff A \text{ 可逆}.$$

` + block('mermaid', `flowchart TD
  A["给定方阵 A"] --> B{"det(A) = 0？"}
  B -->|否| C["可逆"]
  B -->|是| D["不可逆"]`) + String.raw`

单位矩阵的行列式为 1，沿「否」到可逆，对任意 $b$ 有唯一解。两行相同的方阵行列式为 0，沿「是」到不可逆，存在非零向量落入零空间。
`]
const odeParts = [String.raw`对常系数齐次系统，先用特征值判断该怎么求一组基本解。统一写法是：

$$x(t)=e^{(t-t_0)A}x_0.$$

### 先选解法

` + block('mermaid', `flowchart TD
  A["求特征值"] --> B["不同实根"]
  A --> C["共轭复根"]
  A --> D["重复实根"]
  B --> E["求实特征向量"]
  C --> F["取复解的实部和虚部"]
  D --> G{"AM = GM?"}
  G -->|"是"| E
  G -->|"否"| H["构造广义特征向量链"]`) + String.raw`

### 重根时如何识别 Jordan 块

对三阶矩阵，若某个实特征值的几何重数小于代数重数，可以按下列三种结构核对。

`, native({
  v: 1, id: 'ode-blocks', kind: 'comparison', title: '三种不可对角化的三阶结构', layout: 'rows',
  items: [
    { label: 'AM = 2，GM = 1', note: '一个二阶块，外加另一个特征值的一阶块。',
      math: [String.raw`J=\begin{pmatrix}\lambda&1&0\\0&\lambda&0\\0&0&\mu\end{pmatrix},\quad \mu\ne\lambda`] },
    { label: 'AM = 3，GM = 2', note: '同一特征值对应一个二阶块和一个一阶块。',
      math: [String.raw`J=\begin{pmatrix}\lambda&1&0\\0&\lambda&0\\0&0&\lambda\end{pmatrix}`] },
    { label: 'AM = 3，GM = 1', note: '同一特征值对应一个三阶块。',
      math: [String.raw`J=\begin{pmatrix}\lambda&1&0\\0&\lambda&1\\0&0&\lambda\end{pmatrix}`] },
  ],
}), String.raw`

### 块大小如何改变矩阵指数

把每块写成 $J=\lambda I+N$。二阶块的 $N^2=0$，三阶块的 $N^3=0$，所以只有三阶块会留下 $t^2/2$ 项。

`, native({
  v: 1, id: 'ode-exponents', kind: 'comparison', title: '对照二阶与三阶矩阵指数', layout: 'grid',
  items: [
    { label: '二阶 Jordan 块', math: [
      String.raw`J=\begin{pmatrix}\lambda&1\\0&\lambda\end{pmatrix}`,
      String.raw`e^{tJ}=e^{\lambda t}\begin{pmatrix}1&t\\0&1\end{pmatrix}`,
    ] },
    { label: '三阶 Jordan 块', math: [
      String.raw`J=\begin{pmatrix}\lambda&1&0\\0&\lambda&1\\0&0&\lambda\end{pmatrix}`,
      String.raw`e^{tJ}=e^{\lambda t}\begin{pmatrix}1&t&\frac{t^2}{2}\\0&1&t\\0&0&1\end{pmatrix}`,
    ] },
  ],
}), `

### 计算前速查

| 已知条件 | 先做什么 |
| --- | --- |
| 有足够多的实特征向量 | 用特征向量展开初值 |
| 有共轭复根 | 求一个复特征向量，取一对实基本解 |
| 重根且特征向量不足 | 求广义特征向量链 |
`]
const flowParts = [
  String.raw`在区间上，非齐次矩阵微分方程的通解是齐次通解与任意一个特解之和。

### 通解的两部分

`,
  native({
    v: 1, id: 'ode-solution-flow', kind: 'flow', title: '从原方程到通解',
    stages: [
      [{ label: '原方程', math: [String.raw`X'=A(t)X+b(t)`] }],
      [
        { label: '齐次通解', note: '求基本解矩阵 Ψ', math: [String.raw`X'=A(t)X`, String.raw`X_h=\Psi(t)C`] },
        { label: '非齐次特解', note: '应用常数变易法', math: [String.raw`X'=A(t)X+b(t)`, String.raw`X_p=\Psi(t)\int_{t_0}^t\Psi(s)^{-1}b(s)\,\mathrm ds`] },
      ],
      [{ label: '叠加', math: [String.raw`X=X_h+X_p`] }],
    ],
  }),
  String.raw`

### 特解怎么逐步算

取下限 $t_0$ 得到满足 $X_p(t_0)=0$ 的一个特解。

`,
  native({
    v: 1, id: 'ode-variation-flow', kind: 'flow', title: '常数变易法',
    stages: [
      [{ label: '解齐次系统', math: [String.raw`\Psi'(t)=A(t)\Psi(t)`] }],
      [{ label: '求基本解矩阵的逆', math: [String.raw`\Psi(t)^{-1}`] }],
      [{ label: '乘上非齐次项', math: [String.raw`\Psi(t)^{-1}b(t)`] }],
      [{ label: '逐分量积分', math: [String.raw`\int_{t_0}^{t}\Psi(s)^{-1}b(s)\,\mathrm ds`] }],
      [{ label: '左乘基本解矩阵', math: [String.raw`X_p(t)=\Psi(t)\int_{t_0}^{t}\Psi(s)^{-1}b(s)\,\mathrm ds`] }],
    ],
  }),
  '\n积分变量使用 s，积分完成后再左乘在时刻 t 计算的基本解矩阵。\n',
]

const fieldSpec = { version: 1, items: [{
  id: 'field-current', kind: 'ui', title: '连续改变电流', goal: '联动磁场大小与方向',
  facts: ['电流元沿 +x，场点沿 +y，非零磁场沿 +z', 'I = 0,5,10 A 对应 0,0.50,1.00 μT'],
}] }
const fieldParts = [String.raw`保持几何不动，电流 $I$ 加倍时，磁场微元 $dB$ 也加倍。取 $d\ell=0.01\,\mathrm m$、$r=0.10\,\mathrm m$、$\theta=90^\circ$。

$$dB=\frac{\mu_0}{4\pi}\frac{I\,d\ell\sin\theta}{r^2}\approx(0.10\,\mu\mathrm T/\mathrm A)I.$$

<!-- DS_VISUAL_SLOT: field-current -->

电流元沿 +x，场点沿 +y。电流大于零时，右手定则给出 +z 方向。电流为零时，磁场微元为零。

<!-- DS_VISUAL_SPEC_START -->
` + JSON.stringify(fieldSpec) + '\n<!-- DS_VISUAL_SPEC_END -->']
export const fieldCode = String.raw`DSUI.lab({
  title: '电流与磁场微元',
  eq: 'dB \\approx (0.10\\,\\mu\\mathrm T/\\mathrm A) I',
  controls: { I: [5, 0, 10, 0.5, 'A', '电流 I'] },
  render: ({ I }) => ({
    scene: {
      x: [-1, 4], y: [-1, 3],
      points: [{ at: [2, 1.8], symbol: I > 0 ? 'out' : 'dot', label: I > 0 ? 'P，dB +z' : 'P，dB = 0', color: I > 0 ? 'success' : 'muted' }],
      vectors: [
        [[0, 0], [2, 0], 'I dℓ（+x）', 'accent'],
        [[2, 0], [2, 1.8], 'r（+y）', 'muted'],
      ],
    },
    readout: [
      { label: '磁场微元', value: (I * 0.10).toFixed(2), unit: 'μT', color: 'accent' },
      { label: '方向', value: I > 0 ? '+z（出纸面）' : '零场' },
    ],
  }),
});`
const runnerIds = ['bad-controls', 'bad-render']
const runnerParts = [`已有公式和原图继续可读。以下两个沙箱片段用于复现控件失败。\n\n` +
  runnerIds.map((id) => '<!-- DS_VISUAL_SLOT: ' + id + ' -->\n').join('\n') +
  '\n<!-- DS_VISUAL_SPEC_START -->\n' +
  JSON.stringify({ version: 1, items: runnerIds.map((id) => ({
    id, kind: 'ui', title: id, goal: '运行错误回放', facts: ['保留可读正文'],
  })) }) + '\n<!-- DS_VISUAL_SPEC_END -->']

export function chooseHybridReplay(body) {
  const message = body.messages?.findLast((entry) => entry.role === 'user')
  const content = typeof message?.content === 'string' ? message.content :
    message?.content?.filter((item) => item.type === 'text').map((item) => item.text).join('') ?? ''
  if (content.includes('【图规 JSON】')) {
    if (content.includes(fieldQuestion)) {
      return { scenario: 'field-widget', chunks: ['<!-- DS_VISUAL_ITEM: field-current -->\n' + block('ui', fieldCode)] }
    }
    if (content.includes(runnerFailureQuestion)) {
      return { scenario: 'runner-errors', chunks: [
        '<!-- DS_VISUAL_ITEM: bad-controls -->\n' + block('ui', 'DSUI.controls({ i: [1, 0, 2, 1] });'),
        '<!-- DS_VISUAL_ITEM: bad-render -->\n' + block('ui', 'DSUI.render(() => ({}));'),
      ] }
    }
    return null
  }
  switch (content.trim()) {
    case failureQuestion:
      return { scenario: 'jordan-failure', title: 'Jordan 单块失败回放', chunks: [
        ...jordanParts.slice(0, 4),
        block('dsh-visual', '{"v":1,"kind":"matrix",'),
        '\n指数公式和上方已可用的矩阵卡片都仍可继续阅读。\n',
      ] }
    case jordanQuestion: return { scenario: 'jordan', title: 'Jordan block · 混合图文', chunks: jordanParts }
    case flowQuestion: return { scenario: 'flow', title: '非齐次矩阵 ODE · 公式流程', chunks: flowParts }
    case odeQuestion: return { scenario: 'ode', title: '矩阵 ODE · 混合讲解', chunks: odeParts }
    case branchQuestion: return { scenario: 'branch', title: '可逆性 · 条件分支', chunks: branchParts }
    case fieldQuestion: return { scenario: 'field', title: '毕奥–萨伐尔 · 连续交互', chunks: fieldParts }
    case runnerFailureQuestion: return { scenario: 'runner', title: '沙箱诊断回放', chunks: runnerParts }
    default: return null
  }
}

export async function replayHybridMessages(req, res) {
  const buffers = []
  for await (const chunk of req) buffers.push(chunk)
  const replay = chooseHybridReplay(JSON.parse(Buffer.concat(buffers).toString()))
  if (!replay) {
    res.writeHead(422, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ error: { message: 'This test bundle only accepts defined fixtures.' } }))
    return
  }

  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-store',
    'x-dsh-hybrid-replay': replay.scenario,
  })
  function write(type, fields = {}) {
    res.write('event: ' + type + '\ndata: ' + JSON.stringify({ type, ...fields }) + '\n\n')
  }
  const usage = { input_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 230 }
  write('message_start', { message: { id: replay.scenario, role: 'assistant', model: 'deepseek-flash', usage } })
  write('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })
  for (const [index, text] of replay.chunks.entries()) {
    if (res.destroyed) return
    write('content_block_delta', { index: 0, delta: { type: 'text_delta', text } })
    if (replay.scenario === 'jordan' && index === 1) await new Promise((resolve) => setTimeout(resolve, 1500))
    if (replay.scenario === 'jordan' && index === 2) await new Promise((resolve) => setTimeout(resolve, 3800))
  }
  write('content_block_stop', { index: 0 })
  write('message_delta', { delta: { stop_reason: 'end_turn', title: replay.title }, usage })
  write('message_stop')
  res.end()
}
