import {useId} from 'react';

// The lines and silhouettes are drawn at a common 720 × 246 poster size.
export const scenes={
  beacon:['海角灯塔','#08243d','#386894','#ffac77','#ffe5ae','#19304a','#081b32'],
  dunes:['沙海落日','#632945','#e57653','#ffe49c','#fff3ca','#843d35','#3d2031'],
  aurora:['极光雪屋','#071c3d','#168586','#9ce8c5','#d1ffdf','#144064','#071931'],
  sakura:['樱雨春山','#522456','#ce7899','#ffd9b8','#ffedda','#723f64','#351e42'],
  orbit:['星环远航','#090f35','#503998','#ffae93','#ffdeaf','#39286d','#130d3b'],
  vineyard:['暮色庄园','#234157','#82a79a','#ffe89e','#fff7cb','#385843','#122f32'],
  palace:['月下古堡','#180f3b','#645799','#d099c4','#fff3e0','#3a3061','#160e34'],
  rails:['山谷列车','#8a4438','#f5a960','#ffdd96','#fff1cc','#794036','#291c28'],
  lagoon:['南岛风帆','#074f76','#21adb6','#ffdf9a','#fff3ca','#11556c','#052c3e'],
  rain:['霓虹雨巷','#151439','#483d89','#ee7180','#ff9b9b','#241c50','#0b0b23'],
};
const N=(n:number,fn)=><>{Array.from({length:n},(_,i)=><g key={i}>{fn(i)}</g>)}</>;
function Tree({x,y,k=1,tone}){
  return <path transform={'translate('+x+' '+y+') scale('+k+')'} fill={tone}
    d="M-2 0v-10h-17l11-17h-7l10-16h-6L0-72l11 29H5l10 16H9l11 17H2V0Z"/>;
}
function Birds({x,y,tone}){
  return <g fill="none" stroke={tone} strokeWidth="2" strokeLinecap="round" transform={'translate('+x+' '+y+')'}>
    <path d="M0 0Q9 -2 14 5Q18 -4 30 -6M-21 21Q-15 20 -11 25Q-9 20 -2 18M38 9Q43 8 45 12Q48 7 55 6"/>
  </g>
}
function Water({id,light,x=470,y=164}){
  return <g>
    <rect y={y} width="720" height={246-y} fill={'url(#'+id+'sea)'}/>
    {N(54,i=><rect x={i*149%722} y={y+3+i*17%(244-y)} width={6+i*7%79} height={i%3===0?1.7:.72} fill={light} opacity={.12+i%3*.09}/>)}
    {N(15,i=><rect x={x-20-(i*11%27)} y={y+3+i*4} height={i%2?2:1} width={15+i*39%59} rx="1" fill={light} opacity={.78-.045*i}/>)}
  </g>
}
function Pines({tone,scale=1}){
  return N(30,i=><Tree x={i*25} y={255+8*Math.sin(i)} k={scale*(.3+.8*Math.abs(Math.cos(i*.23))**6+(i*91%19)/34)} tone={tone}/>)
}
function Castle({x,y,tone,light}){
  return <g transform={'translate('+x+' '+y+')'}>
    <path fill={tone} d="M-90 0V-48L-48 -85L12 -53L52 -97L91 -55V0Z"/>
    {[-79,-45,-20,10,40,71].map((a,i)=>{
      const h=[72,118,95,143,112,83][i], w=i===3?29:23;
      return <g key={a} transform={'translate('+a+' 0)'}>
        <rect fill={tone} x={-w/2} y={-h} width={w} height={h}/>
        <path fill={tone} d={'M-18 '+(-h)+'l5 -8L0 '+(-h-43)+'l13 35 5 8Z'}/>
        <path fill="none" stroke={tone} strokeWidth="1.3" d={'M0 '+(-h-42)+'v-12'}/>
        {i%2===1&&<path fill={tone} d={'M0 '+(-h-54)+'q6 -5 17 0l-17 5Z'}/>}
        {N(3,j=><path d={'M-6 '+(-h+9+j*18)+'v8m10 -8v8'} fill="none" stroke={light} opacity={.45+(i+j)%3*.21} strokeWidth="3"/>)}
      </g>
    })}
  </g>
}

export function Scene({kind}){
  const id='p'+useId().replace(/[^a-zA-Z0-9]/g,'');
  const [label,top,mid,low,lit,far,ink]=scenes[kind]||scenes.beacon;
  const night=['palace','aurora','orbit','beacon','rain'].includes(kind);
  const sunX=({beacon:325,dunes:455,aurora:300,orbit:470,sakura:383,vineyard:347,palace:405,rails:517,lagoon:479,rain:354})[kind]??450;
  const sunY=night?84:115;
  const beam=(name:string)=>'url(#'+id+name+')';
  return <svg xmlns="http://www.w3.org/2000/svg" className="poster" role="img" aria-label={label} viewBox="0 0 720 246" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id={id+'sky'} x1="0" y1="0" x2=".12" y2="1">
        <stop stopColor={top}/><stop offset=".56" stopColor={mid}/><stop offset=".91" stopColor={low}/>
      </linearGradient>
      <linearGradient id={id+'sea'} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={mid}/><stop offset="1" stopColor={ink}/>
      </linearGradient>
      <linearGradient id={id+'haze'}>
        <stop stopColor={ink} stopOpacity=".55"/><stop offset=".62" stopColor={ink} stopOpacity="0"/>
      </linearGradient>
      <linearGradient id={id+'light'}>
        <stop stopColor={lit} stopOpacity=".02"/><stop offset="1" stopColor={lit} stopOpacity=".86"/>
      </linearGradient>
      <linearGradient id={id+'aur'} x1="0" y1="0" x2=".07" y2="1">
        <stop stopColor="#10ded1" stopOpacity="0"/><stop offset=".7" stopColor="#6afad7" stopOpacity=".33"/><stop offset="1" stopColor="#dcffa4" stopOpacity=".9"/>
      </linearGradient>
      <radialGradient id={id+'sun'}><stop stopColor={lit} stopOpacity=".58"/><stop offset="1" stopColor={lit} stopOpacity="0"/></radialGradient>
    </defs>
    <rect width="720" height="246" fill={beam('sky')}/>
    <circle cx={sunX} cy={sunY} r={night?132:179} fill={beam('sun')}/>
    {night?N(85,i=><circle cx={i*199%720} cy={i*91%164} r={i%7?.72:1.35} fill="#fff" opacity={.38+i%5*.12}/>):N(10,i=>
      <path transform={'translate('+(i*173%720-60)+' '+(42+i*23%96)+')'} d="M0 0l60 -3 26 -6 29 4 40 1 34 5Z" fill={lit} opacity=".23"/>)}
    {kind!=='orbit'&&kind!=='rain'&&<circle cx={sunX} cy={sunY} r={kind==='aurora'?20:night?49:46} fill={lit}/>}
    {kind==='beacon'&&<>
      <path fill={low} opacity=".68" d="M-30 111l126 -10 66 5 66 -4 35 7 86 3zM305 98l50 -6 47 -4 39 8 32 3z"/>
      <path fill={far} d="M0 128L56 122L97 142L172 131L245 158H0ZM259 159L341 147L398 158ZM605 160L720 96V162Z"/>
      <Water id={id} light={lit} x={sunX} y={158}/>
      <path fill={beam('light')} d="M30 -8L530 62V72L50 139Z"/>
      <g transform="translate(535 60)">
        <path d="M-15 9h30l9 113h-48Z" fill="#fff1cd"/>
        <path fill="#cb5746" d="M-17 32h34l2 20h-38ZM-20 75h40l2 20h-44Z"/>
        <path d="M5 9h10l9 113H11Z" fill={far} opacity=".48"/>
        <path fill={ink} d="M-21 15V9h5V-4l16 -12 16 12V9h5v6ZM-3 105h7v17h-7ZM-2 62h5v10h-5Z"/>
        <rect x="-13" y="-2" width="26" height="11" fill="#fff4ab"/>
        <path d="M0 -14v-10M-6 -2V9M6 -2V9M-25 8h50" fill="none" stroke={ink} strokeWidth="2"/>
        <path fill="#e5c5ac" d="M24 120V91h47v29Z"/><path fill={ink} d="M18 94L44 71L77 94ZM40 107h9v14h-9Z"/>
      </g>
      <path fill={ink} d="M720 135L664 147L619 175L498 174L469 191L447 193L405 215L345 221L320 246H720ZM0 194L88 218L160 222L194 246H0"/>
      <path stroke="#7394ab" strokeWidth="3" fill="none" d="M392 216l62 -18 23 -10M547 181l-57 11 -21 16M646 190l-85 32 36 -3"/>
      <Birds x={226} y={67} tone={ink}/>
    </>}
    {kind==='dunes'&&<>
      <path fill={far} d="M0 169L105 139L175 162L279 118L330 157L477 145L598 107L711 128L720 182V246H0Z" opacity=".52"/>
      {[[510,50,121],[367,99,69],[635,107,67]].map(([x,y,r])=><g key={x}>
        <path fill="#ffbf62" d={'M'+x+' '+y+'L'+(x-r)+' 186H'+(x+r)+'Z'}/>
        <path fill={far} d={'M'+x+' '+y+'L'+(x+14)+' 186H'+(x+r)+'Z'}/>
      </g>)}
      <path fill={mid} d="M0 120Q160 130 334 181T720 139V246H0Z"/>
      <path fill="#ca5e39" d="M0 222Q231 130 404 191T720 193V246H0Z"/>
      <path fill={ink} d="M0 219Q219 264 461 200T720 183V246H0Z"/>
      {N(3,i=><g transform={'translate('+(324+i*49)+' '+(228-i*10)+') scale(.92)'} fill={ink}>
        <path d="M-19 -9l2 -10 6 -6 6 2 6 -4 9 6 4 -1 4 -12 9 1 2 4 -6 1 -4 16 -10 3 3 10H9L2 -8H-8l-7 12h-3l4 -14Z"/>
        <circle cx="-2" cy="-32" r="3"/><path d="M-5 -29h6l4 10h-14Z"/>
      </g>)}
      <Birds x={282} y={68} tone={far}/>
    </>}
    {kind==='aurora'&&<>
      <path d="M0 -20H724V60Q569 32 515 74T347 75T167 86T0 70Z" fill={beam('aur')}/>
      <path d="M221 -5H723V21C593 -8 512 143 383 106S322 48 221 -5" fill={beam('aur')} opacity=".7"/>
      <path fill={far} d="M0 128L118 75L201 136L249 114L340 163L487 94L561 134L638 69L722 109V188H0Z"/>
      <path fill="#91dbd8" d="M69 98L118 75L181 121L129 96L103 109L113 87ZM413 130L487 94L562 134L507 114L495 124L485 104ZM573 124L638 69L705 101L642 86L632 101L623 96Z"/>
      <Water id={id} x={300} y={161} light={lit}/>
      <path fill="#b8e9ed" d="M379 213Q535 168 720 173V246H281Z"/>
      {N(15,i=><Tree x={405+23*i} y={200-10*Math.sin(i)} k={.67+(i*73%17)/16} tone={ink}/>)}
      <path fill={far} d="M491 194V153L530 122L604 148V194Z"/>
      <path fill="#f3fcfa" d="M477 158L527 120L583 119L615 155L562 157L527 132L489 161Z"/>
      <path d="M508 163v15m12 -15v15m46 -15v15m12 -15v15" stroke="#ffc273" strokeWidth="9"/>
      <path d="M0 195Q55 189 121 211L208 243H0ZM720 201Q559 201 462 246H720Z" fill={ink}/>
      <Tree x={58} y={221} k={2.48} tone={ink}/><Tree x={126} y={229} k={1.42} tone={ink}/><Tree x={680} y={236} k={2.6} tone={ink}/>
    </>}
    {kind==='sakura'&&<>
      <path fill={far} opacity=".7" d="M0 173L174 109L222 132L329 60L469 164L580 106L720 141V212H0Z"/>
      <path fill="#ffd7d8" d="M264 104L329 60L392 106L350 86L361 102L331 83L324 90L321 79Z"/>
      <path d="M0 142Q147 111 286 165T538 138L720 124V246H0Z" fill={far}/>
      <path d="M0 212Q271 163 411 198Q525 134 720 151V246H0Z" fill={ink}/>
      <path d="M515 32V180" stroke={ink} strokeWidth="3"/>
      {N(5,i=><g fill={ink} transform={'translate(515 '+(47+25*i)+') scale('+(1+i*.175)+' 1)'}>
        <path d="M0 0Q-21 20 -45 16Q-38 23 -26 24V37H26V24Q38 23 45 16Q19 20 0 0Z"/>
        <path d="M-19 26v7m7 -7v7m24 -7v7m7 -7v7" stroke="#ffaf7f" strokeWidth="3"/>
      </g>)}
      <path stroke={ink} strokeWidth="8" fill="none" d="M718 5Q669 82 557 55M682 38Q689 80 602 91M52 0Q117 108 237 85M142 74Q226 40 277 32"/>
      {N(68,i=><circle cx={i%2?716-i*17%139:49+i*39%192} cy={10+i*9%80} r={5+(i%7)*1.9} fill={['#eb92b1','#feccd9','#bf5688','#f1acbc'][i%4]} opacity=".91"/>)}
      {N(30,i=><ellipse cx={i*113%720} cy={70+i*77%180} rx="3.8" ry="1.8" fill="#ffe2e2" transform={'rotate(23 '+(i*113%720)+' '+(70+i*77%180)+')'}/>)}
      <path fill={ink} d="M0 80Q160 145 222 246H0Z"/>
    </>}
    {kind==='orbit'&&<>
      <circle cx="268" cy="107" r="23" fill="#d9b8ff"/><circle cx="260" cy="103" r="24" fill={far}/>
      <path stroke={lit} d="M74 117l143 -74M276 62l86 -42M590 143l67 -33"/>
      <g transform="translate(493 96) rotate(-17)">
        <ellipse ry="36" rx="194" stroke="#eec2fa" strokeWidth="6" fill="none"/>
        <circle r="90" fill={beam('sea')} stroke={lit} strokeWidth="3"/>
        <path d="M-88 -13Q0 13 88 -13M-78 -38Q-20 -20 78 -38M-53 -67Q-1 -51 53 -67" fill="none" stroke="#fec1bb" opacity=".23" strokeWidth="7"/>
        <path d="M-194 0a194 36 0 0 0 388 0M-161 0a161 26 0 0 0 322 0" stroke="#ffd2ae" strokeWidth="6" fill="none"/>
      </g>
      <path fill="#3a3061" d="M0 125L135 198L216 169L283 201L388 187L473 214L621 145L720 172V246H0Z"/>
      <path fill={ink} d="M0 158L125 187L152 221L254 205L326 218L426 229L538 202L600 208L710 154L720 156V246H0Z"/>
      <g fill={ink} transform="translate(274 208)"><circle cy="-44" r="9"/><rect x="-10" y="-36" width="21" height="26" rx="5"/><path d="M-6 -21L-9 5M6 -21L8 4M8 -34L17 -24L25 -33M-7 -32L-16 -14" fill="none" stroke={ink} strokeWidth="6"/><path stroke={lit} strokeWidth="2" d="M0 -46h8"/></g>
    </>}
    {kind==='vineyard'&&<>
      <path fill={far} opacity=".63" d="M0 138Q103 92 225 130T504 136T720 138V246H0Z"/>
      <path fill="#839044" d="M0 126Q207 194 394 139Q597 89 720 154V246H0Z"/>
      <g transform="translate(537 128)">
        <path fill="#ffdb97" d="M-82 0V-39H-34V-88H-6V-51H60V0Z"/>
        <path fill="#b65636" d="M-92 -39L-61 -59L-21 -39ZM-43 -87L-20 -108L3 -87ZM-9 -50L23 -73L69 -50Z"/>
        {N(9,i=><rect fill={ink} x={-68+i*14} y="-29" width="5" height="11"/>)}
        <path stroke={far} strokeWidth="5" d="M-25 -78v13m10 -13v13"/>
      </g>
      {N(12,i=><ellipse cx={i<5?320+i*23:523+i*16} cy={127-i%4*3} rx={5+i%4} ry={27+i%4*7} fill={far}/>)}
      <path fill="#ceb75c" d="M0 148Q190 117 368 176Q554 226 720 159V246H0Z"/>
      <path fill={far} d="M0 149L395 190L267 246H0ZM414 187Q679 112 720 146V246H315Z"/>
      {N(9,i=><path d={'M'+(i*94-39)+' 249Q'+(298+i*43)+' 181 '+(597+i*13)+' 147'} fill="none" stroke="#8f9c55" strokeWidth="10"/>)}
      {N(5,i=><ellipse cx={i*48-2} cy={159+i%3*18} rx={13+i%3*4} ry={111-i*12} fill={ink}/>)}
      <Birds x={247} y={72} tone={far}/>
    </>}
    {kind==='palace'&&<>
      <path fill={far} d="M0 153L74 89L197 163L259 121L397 206L632 104L720 139V246H0Z"/>
      <path fill="#46335c" d="M0 166L111 99L189 171L323 201L448 139L620 147L720 97V246H0Z"/>
      <Castle x={531} y={204} tone={ink} light="#ffd49d"/>
      <path fill={ink} d="M720 143L624 184L477 174L393 214L281 246H720Z"/>
      <Pines tone={ink} scale={1.45}/>
      <Birds x={318} y={102} tone={ink}/>
    </>}
    {kind==='rails'&&<>
      <path fill={far} opacity=".62" d="M0 89L146 115L229 92L403 163L553 128L661 91L720 114V246H0Z"/>
      <path fill={far} d="M0 160Q211 132 391 213L601 190L720 135V246H0Z"/>
      <path d="M0 147H720" stroke={ink} strokeWidth="12"/>
      {N(9,i=><path d={'M'+(i*85-5)+' 245v-51a42 42 0 0 1 84 0v51'} fill="none" stroke={ink} strokeWidth="12"/>)}
      {N(4,i=><g transform={'translate('+(156+i*85)+' 109)'}><rect x="0" y="1" width="83" height="31" rx="4" fill={ink}/>{N(6,j=><rect x={7+j*12} y="7" width="8" height="12" fill="#ffc576"/>)}</g>)}
      <path fill={ink} d="M495 140V96H486V90H531V97H527V111H555V90H551V84H572V91H568V111H575L596 140Z"/>
      <path d="M506 102V115M518 102V115" stroke={lit} strokeWidth="6"/>
      {N(16,i=><ellipse cx={562-16*i} cy={75-3*i-6*Math.sin(i*.44)} rx={12+2*i} ry={7+1.24*i} fill={lit} opacity={.84-.043*i}/>)}
      <path fill={ink} d="M0 97L167 144L261 246H0ZM720 99L645 145L554 246H720Z"/>
      <Pines tone={ink} scale={.58}/>
    </>}
    {kind==='lagoon'&&<>
      <path fill={far} d="M0 138L120 106L210 86L295 143L362 156H0ZM506 157L558 137L612 144L720 68V167Z"/>
      <Water y={155} x={490} id={id} light={lit}/>
      <path fill={lit} d="M422 75V173H371Q393 145 422 75ZM428 97V173H467Q453 133 428 97Z"/>
      <path fill={ink} d="M364 179H474L460 190H378Z"/>
      <path fill="none" d="M425 72V181" stroke={ink} strokeWidth="3"/>
      <path fill={ink} d="M0 181Q203 220 355 246H0ZM720 169Q572 201 547 246H720Z"/>
      {[['translate(165 75)',1],['translate(623 53) scale(-1 1)',2]].map(([t,i])=><g transform={String(t)} key={i}>
        <path d="M-80 166Q-60 38 0 0Q-42 52 -54 166Z" fill={ink}/>
        {N(10,j=><path fill={ink} transform={'rotate('+(j*27-210)+')'} d="M0 0Q61 -24 110 30L67 8L72 19L44 6L52 15Z"/>)}
      </g>)}
      <Birds x={304} y={68} tone={ink}/>
    </>}
    {kind==='rain'&&<>
      {N(17,i=>{
        const h=52+(i*39)%125;
        return <g transform={'translate('+(i*45)+' '+(194-h)+')'}><rect width={44} height={h} fill={far}/>{N(8,j=><path d={'M6 '+(j*(h-16)/8+8)+'h32'} stroke={j%3?lit:'#66ddff'} opacity={(i+j)%3*.24} strokeWidth="4" strokeDasharray="5 4"/>)}</g>
      })}
      <path fill={ink} d="M0 0H122V41H221V192H0ZM720 0H652V35H589V201H720Z"/>
      <path fill="none" stroke="#fa597f" strokeWidth="8" d="M193 62H122V156H193ZM629 50V113H679"/>
      <path stroke="#50e6fd" fill="none" strokeWidth="4" d="M212 48H140M204 172H66M604 34V143H696"/>
      <Water id={id} light={lit} x={450} y={187}/>
      <path fill={ink} d="M0 179L376 188L0 245ZM720 175L546 185L720 241Z"/>
      <g transform="translate(456 218)">
        <ellipse fill={ink} opacity=".4" rx="45" ry="4"/>
        <path stroke={ink} strokeWidth="7" d="M-5 -27L-7 0M5 -27L7 0"/>
        <circle cy="-76" r="10" fill={ink}/>
        <path fill={ink} d="M-10 -65H9L18 -18H-19Z"/><path stroke={ink} strokeWidth="3" d="M12 -112V-45"/>
        <path fill="#ff546a" d="M-47 -83Q10 -143 73 -84Q42 -92 19 -82Q-8 -93 -47 -83Z"/>
        <path fill="#be234e" d="M12 -111Q-9 -97 -7 -87L-47 -83Q-27 -109 12 -111ZM12 -111Q42 -102 49 -88L73 -84Q55 -109 12 -111Z"/>
      </g>
      {N(100,i=><path stroke="#ffeeff" strokeWidth=".8" opacity=".33" d={'M'+(i*139%730)+' '+(i*91%248)+'l-6 16'}/>)}
    </>}
    <rect width="720" height="246" fill={beam('haze')}/>
  </svg>
}
