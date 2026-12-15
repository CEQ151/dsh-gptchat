# T10 修订二审与 T12 接口指南

> **2026-12-15 · 二审 · 四例完整围栏可以进入示例**
>
> 审核人：Grok Build。修订在 `codex/intelligent-ui-integration` 的 `9d089f665314ee1f8212a660c080bc5f5bad117f`，说明是 `test: correct electron pairs, frog cycle and timeline labels in training examples`。该提交只改了 `docs/eval/p1-t10/` 的 C、B、T 和 README。画面在 `/Users/cabbage/Documents/gptchat-intelligent-ui-evidence/p1-revised-20261215/` 的 `revrc1`、`revrc2`。补丁仍是 `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a`，Chrome 仍是 `159.0.8154.59`。
>
> 本次没有改产品、引擎或提示词，没有查看隐藏题，没有发起真实模型请求，也没有推送。浏览器回放没有重跑。判断来自 `9d089f6` 的围栏、两套宿主保存的正文，以及下面点名的截图和像素范围。上一篇是 [T10 内容审核](t10-content-review.md)。

## 1. 结论

化学、蛙和渡船的三项退回点，在这次打开的修订图里已经和句子对齐。经济围栏没有改，两套宿主保存的正文与 `9d089f6` 的 `E.md` 逐字节相同，读数仍是利润 -12、0、12 元。四例都可以进入接口示例。

化学的八个电子记号是同一种圆点：原子之间一对，氯的上、下、右侧各一对。偏移层在键线下方画了指向氯的箭头，氢为 δ+，氯为 δ−。蛙的同一张图里有卵、带尾的蝌蚪、有腿的成蛙，以及从成蛙下方回到卵的箭头。渡船直达时不再出现停留字；停留 35 分和 15 分的字落在橙色段上，35 分的橙色段越过截止线，15 分的橙色段停在截止线之前。

第 7 节按回放文件原样引用这四段完整围栏。上一篇第 7 节的缩短骨架没有出现在这批 `output.txt` 里，不能当作通过示例。删短之后再回放、键盘路径、关闭交互视图和真实生成，仍然待验证。本篇不写入产品。

两份清单把 `head` 写成 `9505079048ad164bfca2b892b4389d756f3aeb2f`。那个提交的 C、B、T 与 `9d089f6` 不同。`revrc1` 和 `revrc2` 的四个 `output.txt` 与 `9d089f6` 的源文件逐字节相同，与 `9505079` 的 C、B、T 不同。下面的画面按修订后的围栏核对。

## 2. 核对范围

`revrc1` 的宿主是 DSH `0.3.0-rc.1`，`revrc2` 是 `0.3.0-rc.2`。每套都是 4 个原型 × 2 个宽度 × 2 个主题 × 4 个状态，共 64 张图。状态顺序仍是初始、点第二项、点第三项、再点第一项。沙箱宽度仍是 360 对应 320、666 对应 626。

两套共 128 条 JSON：读数结尾、主题和沙箱宽度都与上表一致，复位记录与初始记录相同，滚动范围没有超出沙箱。C、B、E、T 的 `output.txt` 长度分别是 1868、2204、1479、1684 字节，与 `9d089f6` 的四个文件相同。

逐张打开的是 `revrc2` 里会暴露上次问题的状态：

| 原型 | 打开的图 |
|---|---|
| C | 360 浅色的电子、偏移；666 深色的电子、偏移 |
| B | 360 浅色的蝌蚪、成蛙；360 深色的卵；666 深色的成蛙 |
| T | 360 浅色的直达、逛展、茶歇；360 深色的茶歇；666 深色的逛展 |

`revrc1` 的 360 浅色直达、逛展、茶歇没有逐张打开。这三张的青绿条和橙色条像素范围与 `revrc2` 的同名图相同，见第 5 节。经济原型的图这次没有重开；围栏字节和 16×2 条读数与上次通过的那份相同。

## 3. 化学

上次退回的两点是：同一类电子对画成冒号和圆点两种符号；偏移层只有 δ+、δ− 和居中键线，没有画出偏向。

电子层现在的八个点都是 `r="2.7"` 的圆。共用对在 (121, 46) 和 (121, 54)，位于氢圆右缘 x=87 与氯圆左缘 x=155 之间。氯的三对孤电子在 (176, 26)、(184, 26)、(176, 74)、(184, 74)、(205, 46)、(205, 54)。右侧这一对的圆心落在氯圆右缘 x=205 上。360 浅色和 666 深色里，这一对仍是两个分开的圆点，形状与其余六点和同，没有盖住 Cl。句子「共用一对，氯另有三对孤电子」和这八个点对得上。

偏移层在键线下方加了 `M94 72H149`，箭头在右端指向氯，x=100 处有一条竖线穿过箭尾。360 浅色和 666 深色都能看见这支箭指向氯，氢上方是 δ+，氯上方是 δ−。句子「电子云偏向氯，标记为部分电荷」和这支箭、这两个符号对得上。键线本身仍从 x=87 画到 x=153。偏向画在键线下方的箭头上。

标题仍写「三个图层」。三个按钮各自换成一张图：骨架是键线，电子是八个点，偏移是键线加上箭头和部分电荷。选中的图和当句一致。这个标题不阻止本例进入示例。

## 4. 蛙

上次退回的三点是：图上只有「卵」而读数写受精卵；蝌蚪圆里没有尾或四肢；成蛙之后没有回到卵的箭头。

现在三个阶段都是图形。卵是外圆套一个实心小圆。蝌蚪是向右的尾、身体和一只眼睛。成蛙是身体、两只眼睛和向两侧及下方伸出的腿。360 浅色的蝌蚪、成蛙，360 深色的卵，666 深色的成蛙，都能辨认这三张图。阶段名在图标下方，正向箭头在圆之间，没有压住「卵」「蝌蚪」「成蛙」。

回到卵的路径是 `M252 47V87H18V47`，箭头向上指回左侧的卵。上述四张图里，这条线都沿着阶段名下方走，右端从成蛙外侧向下，左端向上指回卵。成蛙读数「下一代从卵开始」和这条回路对得上。

按钮和图下的字仍是「卵」，读数仍是「受精卵在水中发育」。图上是一枚卵，标题写明简化三阶段。受精没有画成单独的一步。蝌蚪图标有尾，没有肢芽；四肢画在同一张图的成蛙上。蝌蚪读数「用尾游泳，逐渐长出四肢」对应的是这条带尾的幼体，以及旁边已经画出的成蛙。这两处用词留在图和句子里，不再是上次那种只有词、没有尾、没有腿、没有回路的图。

选中阶段的圆更明显。`opacity` 写成 `i===j?.24:.04`。在这批已打开的图里，当前阶段比另外两个更亮，表达式已经按当前下标生效。

## 5. 渡船

时刻和条长与上次相同。09:00 出发，步行 20 分钟，截止 09:40。停留 0、35、15 分钟时，到达是 09:20、09:55、09:35，读数是剩余 20 分钟、迟到 15 分钟、剩余 5 分钟。两套宿主的 32 条渡船记录都是这些结尾。

停留字改为橙色段的中点：`x = 95 + pause * 2`。停留为 0 时字是空的。`revrc2` 的 360 浅色像素如下。青绿条固定在 x=29–115。截止虚线在逛展那张上约为 x=203–204。

| 状态 | 橙色条 | 停留字的墨迹 | 和截止线的关系 |
|---|---|---|---|
| 直达 | 没有橙色像素 | 只有「步行20分」，x=33–102 | 截止线下方没有停留字 |
| 逛展 | x=116–268 | x=164–221 | 橙色条越过虚线；停留字落在橙色段上 |
| 茶歇 | x=116–181 | x=121–176 | 橙色条停在虚线之前；停留字落在橙色段上 |

`revrc1` 的三张 360 浅色图，青绿条和橙色条的范围与上表相同。`revrc2` 的 360 深色直达同样只有步行字；360 深色逛展的橙色条是 x=116–268，停留字墨迹是 x=164–221。666 浅色逛展的青绿条是 x=163–262，橙色条是 x=263–437，停留字墨迹是 x=317–383，位于橙色段内，橙色段继续向右越过截止位置。

360 宽时，读数末尾的「分钟」仍会单独换到下一行。666 深色逛展的整句在一行里。两处打开的图都能读完。停留字已经跟着橙色段，本例可以进入示例。

## 6. 经济

`E.md` 不在 `9d089f6` 的改动里。两套宿主的 `output.txt` 与该文件的 1479 字节相同。16×2 条读数的结尾是 `利润 -12元`、`利润 0元`、`利润 12元`，复位与初始相同。销量、收入、成本和条宽的关系仍是上一篇第 5 节那张表。这次没有重开经济原型的图。

## 7. T12 接口指南

下面四段是 `revrc1` 和 `revrc2` 都保存过、并且第 3–6 节接受的完整围栏。纯 JS 两例用 `document.getElementById('dsui-root')`。HTML 两例用 `<section id="card">` 再取 `#card`。四例都把读数写进 `#note`。缩短后的骨架、删掉按钮或读数的变体，这批回放里没有，不能算通过。

### 签名、容器和数据

这四例实际调用的是：

```text
DSUI.readout(元素, [{ value: 字符串 }])
```

`value` 是同一次 `view(i)` 算好的短句。回放宿主里，这个 `value` 会先做 `& < > "` 的转义，再放进读数。四句正文没有这些字符。卡片自己的 `innerHTML` 是围栏里写好的标记，不经过这条转义。

纯 JS 围栏由宿主放进 `#dsui-root`。以标签开头、或带 `<script>` 的 HTML 围栏按片段放进同一个根。四例的按钮都是普通 `button`，当前项为 `aria-pressed="true"`，其余为 `"false"`。一个整数下标同时决定图形和句子。E 的销量与金额、T 的停留与分钟，都是有限整数，句子里的数来自画条的那一次计算。

围栏语言是 `ui`。本次回放覆盖 DSH `0.3.0-rc.1` 和 `0.3.0-rc.2`，补丁 `cce2683ac2ef16c0cffef7fa7c83be8252c6072cbb0f23c8db7f6aa79899077a`。原型正文以 `9d089f6` 为准。清单里的 `9505079` 只说明记录的提交号和保存的正文不一致，见第 1 节。

### 禁用和错误

用户要求纯文字、原始 JSON，或说明里的围栏不要执行时，不用这四段。关闭交互视图后的行为，这次固定回放没有覆盖，待验证。

错误示例是图和句子不再来自同一个下标。例如读数写「利润 12元」，条却仍按 2 份画成 18 元和 30 元。这样的错卡没有在这批回放里单独跑过；通过的 E 是 8 份时两条分别为 72 元和 60 元，读数是 12 元。

键盘点选这次仍是 DOM `click`。打开的图里，选中按钮和读数一致。键盘路径待验证。逐个删掉按钮或读数之后再回放，待验证。模型会不会自己写出这四段，待验证。

### 纯 JS：化学

~~~~text
```ui
const card=document.getElementById('dsui-root')
card.innerHTML=`<style>
nav{display:flex;gap:6px;margin:12px 0}
nav button{flex:1;background:var(--ui-surface);border:1px solid var(--ui-border);border-radius:12px;color:inherit;padding:9px 0;font:inherit;cursor:pointer}
nav button[aria-pressed=true]{background:var(--ui-accent);color:var(--ui-bg)}
svg{display:block;width:100%;height:120px;background:var(--ui-surface);border-radius:14px}
#note{min-height:66px;white-space:normal}
#note span{white-space:normal}
</style><strong>氯化氢 · 键的三个图层</strong><nav><button>骨架</button><button>电子</button><button>偏移</button></nav><svg viewBox="0 0 270 96" text-anchor="middle" fill="currentColor" style="font-size:16px"></svg><div id="note"></div>`
function draw(markup){card.querySelector('svg').innerHTML=markup}
function view(i){
const dots=i===1?[[121,46],[121,54],[176,26],[184,26],[176,74],[184,74],[205,46],[205,54]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.7"/>').join(''):'<path d="M87 50H153" stroke="currentColor" stroke-width="3"/>'
const charge=i===2?'<text x="68" y="20">δ+</text><text x="180" y="20">δ−</text><path d="M94 72H149M141 66L149 72L141 78M100 66V78" fill="none" stroke="currentColor" stroke-width="2"/>':''
draw('<circle cx="68" cy="50" r="19" fill="#16b8ac" opacity=".28"/><circle cx="180" cy="50" r="25" fill="#638afa" opacity=".3"/><text x="68" y="57">H</text><text x="180" y="57">Cl</text>'+dots+charge)
return ['键线表示一对共用电子','共用一对，氯另有三对孤电子','电子云偏向氯，标记为部分电荷'][i]
}
const buttons=card.querySelectorAll('button')
function select(i){
 buttons.forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
 DSUI.readout(card.querySelector('#note'),[{value:view(i)}])
}
buttons.forEach((el,i)=>el.onclick=()=>select(i))
select(0)
```
~~~~

### 纯 JS：经济

~~~~text
```ui
const card=document.getElementById('dsui-root')
card.innerHTML=`<style>
nav{display:flex;gap:6px;margin:12px 0}
nav button{flex:1;background:var(--ui-surface);border:1px solid var(--ui-border);border-radius:12px;color:inherit;padding:9px 0;font:inherit;cursor:pointer}
nav button[aria-pressed=true]{background:var(--ui-accent);color:var(--ui-bg)}
svg{display:block;width:100%;height:120px;background:var(--ui-surface);border-radius:14px}
#note{min-height:66px;white-space:normal}
#note span{white-space:normal}
</style><strong>假设摊位 · 当日盈亏</strong><nav><button>2 份</button><button>5 份</button><button>8 份</button></nav><svg viewBox="0 0 270 96" text-anchor="middle" fill="currentColor" style="font-size:16px"></svg><div id="note"></div>`
function draw(markup){card.querySelector('svg').innerHTML=markup}
function view(i){
const q=[2,5,8][i],r=9*q,c=20+5*q
draw([r,c].map((v,j)=>'<text x="25" y="'+(35+j*40)+'">'+['收入','成本'][j]+'</text><rect x="52" y="'+(18+j*40)+'" width="'+v*2+'" height="22" rx="5" fill="'+['#149c91','#788ee0'][j]+'"/><text x="'+(78+v*2)+'" y="'+(35+j*40)+'">'+v+'元</text>').join(''))
return '每份卖9元、耗5元，固定20元。利润 '+(r-c)+'元'
}
const buttons=card.querySelectorAll('button')
function select(i){
 buttons.forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
 DSUI.readout(card.querySelector('#note'),[{value:view(i)}])
}
buttons.forEach((el,i)=>el.onclick=()=>select(i))
select(0)
```
~~~~

### HTML：蛙

~~~~text
```ui
<section id="card"></section>
<script>
const card=document.getElementById('card')
card.innerHTML=`<style>
nav{display:flex;gap:6px;margin:12px 0}
nav button{flex:1;background:var(--ui-surface);border:1px solid var(--ui-border);border-radius:12px;color:inherit;padding:9px 0;font:inherit;cursor:pointer}
nav button[aria-pressed=true]{background:var(--ui-accent);color:var(--ui-bg)}
svg{display:block;width:100%;height:120px;background:var(--ui-surface);border-radius:14px}
#note{min-height:66px;white-space:normal}
#note span{white-space:normal}
</style><strong>蛙的生活史 · 简化三阶段</strong><nav><button>卵</button><button>蝌蚪</button><button>成蛙</button></nav><svg viewBox="0 0 270 96" text-anchor="middle" fill="currentColor" style="font-size:16px"></svg><div id="note"></div>`
function draw(markup){card.querySelector('svg').innerHTML=markup}
function view(i){
const icons=[
 '<circle r="13" fill="#75b6da" fill-opacity=".55"/><circle r="6"/>',
 '<path d="M-6 0Q10 -13 21 -5Q15 -4 12 4Q5 10 -6 4Z"/><ellipse cx="-9" rx="10" ry="8"/><circle cx="-13" cy="-2" r="2" fill="var(--ui-bg)"/>',
 '<path d="M-7 2L-18 9L-10 14H-20M7 2L18 9L10 14H20M-5 1L-7 12M5 1L7 12" fill="none" stroke="currentColor" stroke-width="3"/><ellipse rx="11" ry="9"/><circle cx="-7" cy="-7" r="5"/><circle cx="7" cy="-7" r="5"/><path d="M-7 -7h.1M7 -7h.1" stroke="var(--ui-bg)" stroke-width="4" stroke-linecap="round"/>'
]
draw(icons.map((icon,j)=>'<g transform="translate('+(45+j*90)+' 29)"><circle r="26" fill="var(--ui-accent)" opacity="'+(i===j?.24:.04)+'" stroke="currentColor"/>'+icon+'<text y="44">'+['卵','蝌蚪','成蛙'][j]+'</text></g>').join('')+'<path d="M76 29h28l-6 -5m6 5l-6 5M166 29h28l-6 -5m6 5l-6 5M252 47V87H18V47l-5 6m5 -6l5 6" fill="none" stroke="currentColor" stroke-width="1.6"/>')
return ['受精卵在水中发育','幼体用尾游泳，逐渐长出四肢','成蛙繁殖，下一代从卵开始'][i]
}
const buttons=card.querySelectorAll('button')
function select(i){
 buttons.forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
 DSUI.readout(card.querySelector('#note'),[{value:view(i)}])
}
buttons.forEach((el,i)=>el.onclick=()=>select(i))
select(0)
</script>
```
~~~~

### HTML：渡船

~~~~text
```ui
<section id="card"></section>
<script>
const card=document.getElementById('card')
card.innerHTML=`<style>
nav{display:flex;gap:6px;margin:12px 0}
nav button{flex:1;background:var(--ui-surface);border:1px solid var(--ui-border);border-radius:12px;color:inherit;padding:9px 0;font:inherit;cursor:pointer}
nav button[aria-pressed=true]{background:var(--ui-accent);color:var(--ui-bg)}
svg{display:block;width:100%;height:120px;background:var(--ui-surface);border-radius:14px}
#note{min-height:66px;white-space:normal}
#note span{white-space:normal}
</style><strong>假设行程 · 赶上渡船</strong><nav><button>直达</button><button>逛展</button><button>茶歇</button></nav><svg viewBox="0 0 270 96" text-anchor="middle" fill="currentColor" style="font-size:16px"></svg><div id="note"></div>`
function draw(markup){card.querySelector('svg').innerHTML=markup}
function view(i){
const pause=[0,35,15][i],m=20+pause
draw('<rect x="15" y="40" width="80" height="18" fill="#149c91"/><rect x="95" y="40" width="'+pause*4+'" height="18" fill="#dc913d"/><path d="M175 27V68" stroke="currentColor" stroke-dasharray="3 2"/><text x="175" y="20">09:40 截止</text><text x="51" y="84">步行20分</text><text x="'+(95+pause*2)+'" y="84" font-size="13">'+(pause?'停留'+pause+'分':'')+'</text>')
return '09:00 出发，09:'+m+' 到达。'+(m>40?'误船，迟到 '+(m-40):'可乘，剩余 '+(40-m))+' 分钟'
}
const buttons=card.querySelectorAll('button')
function select(i){
 buttons.forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
 DSUI.readout(card.querySelector('#note'),[{value:view(i)}])
}
buttons.forEach((el,i)=>el.onclick=()=>select(i))
select(0)
</script>
```
~~~~

## 8. 交给下一份任务

四段完整围栏可以当作现有接口的手写示例：C 和 E 是纯 JS，B 和 T 是 HTML。不要用上一篇里的缩短骨架代替它们。删短、键盘、关闭交互视图和真实生成都还没有这批证据。清单中的 `head` 与保存正文不一致，后续若引用提交号，以 `9d089f6` 和 `output.txt` 的字节为准。
