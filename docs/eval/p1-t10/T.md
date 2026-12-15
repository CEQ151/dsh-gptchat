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
