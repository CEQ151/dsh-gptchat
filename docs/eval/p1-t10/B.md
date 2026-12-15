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
