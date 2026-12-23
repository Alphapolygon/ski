import {box,panel,text,star,ink,ice,gold} from './pixels.js'
import {button,sheet,trophy} from './ui.js'
import {skins} from './skins.js'

function arrow(c,x,y,dx,dy){
  for(let i=0;i<6;i++) for(let j=-i;j<=i;j++)
    box(c,x+(5-i*2)*dx+j*dy,y+(5-i*2)*dy+j*dx,2,2,'white')
}

export function drawEntry(c,t,b){
  const m=c.canvas.width/2
  sheet(c,b.busy?'VERIFICATION':b.locked?'LOCAL SCORE':'YOUR INITIALS')
  if(b.busy||b.locked){
    if(b.busy) text(c,'CHECKING'+'.'.repeat(Math.floor(t*4)%4),m,315,1,ice)
    else {
      text(c,b.run.score+' PTS',m,171,2,ice)
      text(c,b.error,m,215,1,'#ff859b')
      text(c,'LOCAL BEST STILL ENABLED',m,242,1,ice)
    }
    button(c,m,366,154,31,'BACK')
    return
  }
  text(c,b.run.score+' PTS',m,133,2,ice)
  for(let i=0;i<3;i++){
    const x=m+(i-1)*53
    const active=b.cursor===i
    for(const dir of [-1,1]){
      const y=211+dir*36
      button(c,x,y,39,24,'',active?'green':'blue')
      arrow(c,x,y,0,dir)
    }
    text(c,b.name[i],x,199,3,active?gold:'white')
    if(active&&Math.sin(t*7)>-.5) box(c,x-10,224,20,2,gold)
  }
  if(b.error) text(c,b.error,m,277,1,'#ff859b')
  else {
    text(c,b.local?'LOCAL TEST ONLY':'PUBLIC INITIALS AND COUNTRY',m,270,1,ice)
    text(c,'SCORE / HEIGHT / OUTFIT',m,283,1,ice)
  }
  button(c,m,318,154,31,'POST SCORE','yellow')
  button(c,m,366,154,31,'BACK')
}

function face(c,x,y,skin){
  const {light,coat,trim,scarf}=skins[skin]||skins[0]
  box(c,x-6,y-4,12,10,ink)
  box(c,x-4,y-6,7,2,light)
  box(c,x-5,y-4,10,3,coat)
  box(c,x-5,y-2,10,1,trim)
  box(c,x-3,y,8,2,skin===3?gold:ice)
  box(c,x+1,y,2,1,'white')
  box(c,x-4,y+3,8,2,skin===1||skin===3?'white':scarf)
  if(skin===2){
    for(const side of [-1,1]) box(c,x+side*4-1,y-7,2,4,trim)
    box(c,x+4,y+2,2,2,'#ff3e53')
  }else box(c,x-7,y-5,3,3,gold)
}

const regionNames=new Map()
function countryName(code){
  if(!code) return 'MY COUNTRY'
  if(!regionNames.has(code)){
    let label=code
    try{
      const name=new Intl.DisplayNames(['en'],{type:'region'}).of(code).toUpperCase()
      if(/^[A-Z .-]{1,12}$/.test(name)) label=name
    }catch{}
    regionNames.set(code,label)
  }
  return regionNames.get(code)
}

export function drawBoard(c,t,b){
  const m=c.canvas.width/2
  panel(c,m-109,35,218,413,ink,8)
  panel(c,m-106,38,212,406,'#7fcbff',6)
  panel(c,m-104,40,208,402,'#252d74',5)
  panel(c,m-100,44,200,394,'#10143f',4)
  text(c,'HIGH SCORES',m,48,2,gold)
  for(const s of [-1,1]){
    trophy(c,m-9+s*86,47)
    star(c,m+s*92,46,Math.sin(t*5)>0?2:1)
  }
  const tab=(side,y,label,color)=>button(c,m+side*48,y,86,24,label,color,'',false,1)
  tab(-1,86,'WORLD',b.scope==='world'?'teal':'blue')
  tab(1,86,countryName(b.country),b.scope==='country'?'teal':'blue')
  tab(-1,123,b.period==='all'?'ALL TIME':'THIS WEEK','green')
  tab(1,123,b.metric==='score'?'POINTS':'ALTITUDE','green')
  for(const x of [m-48,m+48]) for(let i=0;i<4;i++) box(c,x+30+i,121+i,7-2*i,1,'#a3ffdb')
  const points=b.metric==='score'
  for(const [x,label,align,accent] of [
    [-93,'POS','left'],[-51,'NAME','left'],[-14,'CTY','center'],
    [48,'PTS','right',points],[92,'ALT M','right',!points]
  ]) text(c,label,m+x,146,1,accent?gold:ice,align)
  box(c,m-95,157,190,1,'#5478c7')
  const missing=b.scope==='country'&&!b.country
  if(b.busy){
    text(c,'LOADING'+'.'.repeat(Math.floor(t*4)%4),m,234,2,ice)
  }else if(b.error){
    text(c,b.error,m,218,1,'#ff859b')
    if(b.error==='SCORES NOT CONFIGURED') text(c,'LOCAL BEST STILL ENABLED',m,244,1,ice)
    else button(c,m,277,112,30,'RETRY')
  }else if(!b.rows.length){
    text(c,missing?'COUNTRY UNKNOWN':'NO SCORES YET',m,219,2,gold)
    text(c,missing?'WORLD SCORES ARE AVAILABLE':'LAND A JUMP AND SUBMIT IT',m,249,1,ice)
  }else{
    b.rows.slice(b.page*10,b.page*10+10).forEach((row,i)=>{
      const rank=b.page*10+i+1,y=167+i*18
      const color=[gold,'#dfeaff','#ff9563'][rank-1]||ice
      panel(c,m-96,y-6,192,17,row.me?'#046362':i%2?'#171d50':'#222966',2)
      if(rank<=3) star(c,m-91,y+3,3,color)
      text(c,rank,m-75,y,1,color,'right')
      face(c,m-63,y+3,row.skin)
      text(c,row.name,m-51,y,1,'white','left')
      text(c,row.country||'--',m-14,y,1,ice)
      text(c,row.score,m+48,y,1,points?gold:'white','right')
      text(c,row.peak,m+92,y,1,points?'white':gold,'right')
    })
  }
  box(c,m-95,344,190,1,'#5478c7')
  if(b.mine){
    text(c,'YOU '+b.mine.name+' / RANK '+b.mine.rank,m,349,1,'#6fffc9')
    text(c,'BEST '+b.mine.score+' PTS / '+b.mine.peak+' M',m,360,1,'white')
  }else if(!b.busy&&!b.error&&!missing) text(c,'YOU ARE UNRANKED',m,360,1,ice)
  if(b.verified) text(c,'VERIFIED '+b.verified+' PTS',m,372,1,gold)
  const pages=Math.max(1,Math.ceil(b.rows.length/10))
  text(c,(b.local?'LOCAL TEST  ':'')+'PAGE '+(b.page+1)+'/'+pages,m,383,1,ice)
  for(const side of [-1,1]){
    if(side<0?b.page===0:b.page+1>=pages) continue
    button(c,m+75*side,416,36,29,'','green')
    arrow(c,m+75*side,416,side,0)
  }
  button(c,m,416,91,29,'BACK','yellow')
}
