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
draw(['卵','蝌蚪','成蛙'].map((s,j)=>'<circle cx="'+(45+j*90)+'" cy="46" r="31" fill="'+(i===j?'var(--ui-accent)':'var(--ui-border)')+'"/><text x="'+(45+j*90)+'" y="52" fill="'+(i===j?'var(--ui-bg)':'currentColor')+'">'+s+'</text>').join('')+'<text x="90" y="52">→</text><text x="180" y="52">→</text>')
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
