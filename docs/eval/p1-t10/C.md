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
const dots=i===1?'<text x="121" y="57">:</text><text x="180" y="31">••</text><text x="180" y="84">••</text><text x="209" y="57">:</text>':'<path d="M87 50H153" stroke="currentColor" stroke-width="3"/>'
const charge=i===2?'<text x="68" y="20">δ+</text><text x="180" y="20">δ−</text>':''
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
