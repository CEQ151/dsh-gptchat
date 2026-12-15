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
