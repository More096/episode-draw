// Original inline artwork keeps preview pages independent of external image services.
function Star({x,y,size=10,color="#ffe0a0"}){
  return <path transform={'translate('+x+' '+y+') scale('+size/12+')'} fill={color}
    d="M0 -12 Q1 -1 10 0 Q1 1 0 12 Q-1 1 -10 0 Q-1 -1 0 -12Z"/>;
}
export function Emblem({film}:{film:boolean}){
  const c=film?'f':'t';
  const gold=film?'#ffce77':'#99c0ff',deep=film?'#bd7939':'#3f64ca';
  const paint='url(#'+c+'foil)',dark='url(#'+c+'dark)';
  return <svg viewBox="0 0 340 320" fill="none" className="emblem" aria-hidden="true">
    <defs>
      <linearGradient id={c+"foil"} x1="0" y1="0" x2="0.83" y2="1">
        <stop stopColor={gold}/><stop offset=".25" stopColor={film?'#fff0cc':'#d9edff'}/><stop offset=".52" stopColor={gold}/><stop offset=".74" stopColor={deep}/><stop offset="1" stopColor={gold}/>
      </linearGradient>
      <linearGradient id={c+"dark"} x1="0" y1="0" x2="0.9" y2=".8">
        <stop stopColor={film?'#57402c':'#5271c2'}/><stop offset=".6" stopColor={film?'#2b2530':'#24376a'}/><stop offset="1" stopColor={film?'#1b1a24':'#0b1848'}/>
      </linearGradient>
      <radialGradient id={c+"halo"}><stop stopColor={gold} stopOpacity=".29"/><stop offset="1" stopColor={deep} stopOpacity="0"/></radialGradient>
    </defs>
    <circle cx="182" cy="171" r="157" fill={'url(#'+c+'halo)'}/>
    {[122,136,174].map(r=><circle key={r} cx="186" cy="165" r={r} stroke={gold} opacity={r===136?.25:.14} strokeDasharray={r===136?'1 5':undefined}/>)}
    <ellipse cx="187" cy="265" rx="101" ry="9" fill="#000" opacity=".23"/>
    {film?<g>
      <g transform="translate(222 134) rotate(14)">
        <circle cx="7" cy="4" r="79" fill="#533422" stroke="#b47f49" strokeWidth="2"/>
        <circle r="79" fill={paint} stroke="#ffecc4" strokeWidth="2"/>
        <circle r="74" stroke="#9b5c29" strokeWidth="2"/>
        {[0,60,120,180,240,300].map(a=><g key={a} transform={'rotate('+a+')'}>
          <circle cy="-49" r="19" fill={dark} stroke="#ffe1a3" strokeWidth="2"/>
          <path d="M-4 -67A18 18 0 0 1 8 -33A16 16 0 0 0 -4 -67" fill="#8e5728"/>
          <circle cy="-24" r="2.7" fill="#74401d"/>
        </g>)}
        <circle r="14" fill={dark} stroke="#fff0b7" strokeWidth="3"/>
        <circle r="7" fill={paint}/>
      </g>
      <g transform="translate(53 148) rotate(-9)">
        <rect x="5" y="5" width="177" height="128" rx="9" fill="#79522b" stroke="#e1a35b"/>
        <rect width="177" height="128" rx="8" fill={dark} stroke={paint} strokeWidth="3"/>
        <path d="M0 27H177M13 50H164M13 77H164M13 104H164M60 51V77M120 51V77M99 77V104" stroke="#f9d694" strokeWidth="1.7" opacity=".75"/>
        {[4,45,86,127].map(x=><path key={x} transform={'translate('+x+' 0)'} d="M0 26L19 1H39L20 26Z" fill={paint}/>)}
        <g transform="rotate(-18 6 0)">
          <rect x="-2" y="-26" width="181" height="26" fill={dark} stroke={paint} strokeWidth="2.5" rx="3"/>
          {[5,46,87,128].map(x=><path key={x} transform={'translate('+x+' 0)'} d="M0 -25L19 -1H39L20 -25Z" fill={paint}/>)}
        </g>
        <path d="M-4 -9Q-3 -16 5 -15L34 12V27H-4Z" fill={paint} stroke="#846346"/>
        <circle cx="5" cy="-5" r="3.9" fill="#543b26"/><circle cx="7" cy="17" r="3.9" fill="#493020"/><circle cx="24" cy="17" r="3" fill="#493020"/>
      </g>
    </g>:<g>
      {[-28,-5].map((a,k)=><g transform={k?'translate(64 120) rotate(12 112 60)':'translate(64 75) rotate(-23 112 60)'} key={a}>
        <path d="M10 5H214Q224 5 224 15V53A14 14 0 0 0 224 81V119Q224 129 214 129H10Q0 129 0 119V81A14 14 0 0 0 0 53V15Q0 5 10 5Z" fill="#112453" stroke="#7297ec" strokeWidth="2"/>
        <path d="M10 0H214Q224 0 224 10V48A14 14 0 0 0 224 76V114Q224 124 214 124H10Q0 124 0 114V76A14 14 0 0 0 0 48V10Q0 0 10 0Z" fill={k?dark:paint} stroke={k?paint:'#c3defe'} strokeWidth="3"/>
        <g stroke={k?gold:'#385ab0'} strokeWidth="1.7">
          <path d="M164 0V124" strokeDasharray="6 5"/>
          <path d="M12 38V12H151V112H12V86M177 12H211V39M177 112H211V85"/>
          {Array.from({length:11},(_,i)=><path key={i} d={'M180 '+(26+7*i)+'h19'} strokeWidth={i%3?2:4}/>)}
          <path d="M83 27L94 49L119 53L101 70L105 94L83 83L61 94L65 70L47 53L72 49Z" fill={k?paint:dark} strokeLinejoin="round" strokeWidth="4"/>
          <path d="M27 47H47M27 61H39M27 75H47M120 47H140M128 61H140M120 75H140"/>
        </g>
      </g>)}
    </g>}
    {[[66,87,11],[133,38,7],[292,216,14],[236,267,6],[39,202,6],[286,60,8],[98,274,9]].map(([x,y,s],i)=><Star key={i} x={x} y={y} size={s} color={gold}/>)}
  </svg>;
}
export function Poster({mountain}:{mountain:boolean}){
  const name=mountain?'frost':'iron';
  return <svg viewBox="0 0 720 246" preserveAspectRatio="xMidYMid slice" className="poster" aria-hidden="true">
    <defs>
      <linearGradient id={name} x1="0" y1="0" x2="0.15" y2="1">
        <stop stopColor={mountain?"#0c2441":"#201834"}/><stop offset=".62" stopColor={mountain?"#608eb5":"#a35057"}/><stop offset="1" stopColor={mountain?"#fbd6a0":"#ffbb7d"}/>
      </linearGradient>
      <linearGradient id={name+'shadow'} x1="0" x2="1">
        <stop stopColor="#041126" stopOpacity=".66"/><stop offset=".87" stopColor="#071728" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <rect width="720" height="246" fill={'url(#'+name+')'}/>
    <circle cx={mountain?515:477} cy="121" r="93" fill="#ffdb99" opacity=".09"/>
    <circle cx={mountain?515:477} cy="121" r="71" fill={mountain?"#ffeecc":"#ffb471"}/>
    {Array.from({length:68},(_,i)=><circle key={i} cx={(123+i*173)%720} cy={i*71%149} r={i%3===0?1.25:.7} fill="#fff7d9" opacity=".65"/>)}
    {mountain?<g>
      <path fill="#758fa9" d="M0 200L131 99L208 144L276 92L400 160L476 101L523 139L609 82L720 168V246H0"/>
      <path fill="#314e76" d="M0 219L153 116L213 152L330 45L354 70L385 67L453 126L472 126L523 171L653 120L720 170V246H0"/>
      <path fill="#d9e7e9" d="M213 152L330 45L354 70L385 67L453 126L420 111L392 88L381 111L352 88L363 124L329 78L315 121L307 91L279 132L278 117Z"/>
      <path fill="#1a354f" d="M0 176L95 134L225 190L288 143L316 160L339 145L480 208L575 136L602 148L720 85V246H0"/>
      <path fill="#aac4d6" d="M525 174L575 136L602 148L720 85L634 154L634 148L603 162L580 150L569 159L567 152Z"/>
      <path fill="#102639" d="M0 174L111 213L243 217L348 195L437 219L538 191L649 181L720 173V246H0"/>
      {Array.from({length:60},(_,i)=><path key={i} fill="#081a2e" d="M0 0L-9 24H-5L-13 39H-7L-16 56H-2V67H2V56H16L7 39H13L5 24H9Z"
         transform={'translate('+i*12+' '+(140+i*41%62+60*Math.sin(i*0.05))+') scale('+(0.75+i%5*.16)+')'}/>)}
    </g>:<g>
      {[0,1].map(k=><g key={k} fill={k?"#1e1d39":"#60354c"}>
        {Array.from({length:22},(_,i)=>{
          const h=45+(i*47+k*99)%92+(i===17?46:0),x=i*34+k*8,y=248-h+k*24;
          return <g key={i}><rect x={x} y={y} width={32+k*3} height={h}/>
            {i%3===2&&<path d={'M'+(x+4)+' '+y+'v-9h10l2 -23 2 23h10v9'}/>}
            {Array.from({length:Math.floor(h/9)},(_,j)=><path key={j} d={'M'+(x+5)+' '+(y+6+j*9)+'h23'} stroke="#ffce94" strokeWidth="3" opacity={(i*j%7)*.1} strokeDasharray={i%2?"3 5":"7 4"}/>)}</g>
        })}
      </g>)}
      <path fill="#121326" d="M0 227Q346 196 720 216V246H0"/>
      <g stroke="#141424" fill="none">
        <path d="M-2 201L722 187" strokeWidth="11"/>
        <path d="M315 246L321 100M343 246L337 100M314 122H344M314 142H344M603 246L604 71M636 246L634 71M598 90H642M598 115H642" strokeWidth="9"/>
        <path d="M0 183Q234 208 329 105Q490 253 619 74Q661 157 720 165" strokeWidth="4"/>
        {Array.from({length:36},(_,i)=><path key={i} d={'M'+(i*20)+' 193v-'+Math.max(7,Math.abs((i+5)%15-7)**2*1.6)}/>)}
      </g>
      <path d="M0 194L720 180" fill="none" stroke="#ffd091" strokeWidth="3" strokeDasharray="2 16"/>
    </g>}
    <rect width="720" height="246" fill={'url(#'+name+'shadow)'}/>
  </svg>
}
