import { surface } from './renderer.js'

export const ink='#090b31', ice='#89eaff', gold='#ffda47'
export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
export const mod=(a,n)=>((a%n)+n)%n
export function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
export function box(c,x,y,w,h,color) {
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
export function line(c,x,y,u,v,col,size=1) {
  const d=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v)))||1
  for(let i=0;i<=d;i++) box(c,x+(u-x)*i/d,y+(v-y)*i/d,size,size,col)
}
export function disc(c,x,y,r,col) {
  for(let i=-r;i<=r;i++){
    const dx=Math.round(Math.sqrt(r*r-i*i))
    box(c,x-dx,y+i,dx*2+1,1,col)
  }
}
export function star(c,x,y,r,col='#fff') {
  box(c,x-r,y,2*r+1,1,col)
  box(c,x,y-r,1,2*r+1,col)
  if(r>2) box(c,x-1,y-1,3,3,col)
}
export function panel(c,x,y,w,h,color,k=3) {
  box(c,x+k,y,w-k*2,h,color)
  box(c,x,y+k,w,h-k*2,color)
  if(k>=2) box(c,x+Math.ceil(k/2),y+Math.floor(k/2),w-2*Math.ceil(k/2),h-2*Math.floor(k/2),color)
}

const font={
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',
 E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101711110f',H:'1111111f111111',
 I:'1f04040404041f',J:'1f02020202120c',K:'11121418141211',L:'1010101010101f',
 M:'111b1515111111',N:'11191915131311',O:'0e11111111110e',P:'1e11111e101010',
 Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',
 U:'1111111111110e',V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',
 Y:'11110a04040404',Z:'1f01020408101f',0:'0e11131519110e',1:'040c040404040e',
 2:'1e01010e10101f',3:'1e01010e01011e',4:'02060a121f0202',5:'1f10101e01011e',
 6:'0e10101e11110e',7:'1f010204080808',8:'0e11110e11110e',9:'0e11110f01010e',
 '!':'04040404040004','?':'0e110106040004','-':'0000001f000000','+':'0004041f040400',
 '.':'00000000000606','/':'01010204081010',':':'00060600060600',"'":'04040800000000'
}
const masks={}
for(const [ch,str] of Object.entries(font)) {
  masks[ch]=[]
  for(let y=0;y<7;y++) for(let x=0;x<5;x++)
    if(parseInt(str.slice(y*2,y*2+2),16)&(16>>x)) masks[ch].push([x,y])
}
const cache=new Map()
export function text(c,str,x,y,s=1,col='#fff',align='center',shadow=true) {
  str=String(str)
  if(!str.length) return
  const bold=s>=2?1:0, advance=6*s+bold, width=str.length*advance-s
  const key=[str,s,col,shadow].join('|')
  let sprite=cache.get(key)
  if(!sprite) {
    const a=surface(width+4,7*s+6)
    const print=(dy,color,dx=0)=>{
      for(let i=0;i<str.length;i++) for(const [u,v] of masks[str[i]]||[])
        box(a,2+dx+i*advance+u*s,2+dy+v*s,s+bold,s,color)
    }
    if(shadow==='outline') for(const dx of [-1,0,1]) for(const dy of [-1,0,1]) print(dy,ink,dx)
    if(shadow) print(s>1?2:1,ink)
    print(0,col)
    sprite=a.canvas
    if(cache.size>240) cache.delete(cache.keys().next().value)
    cache.set(key,sprite)
  }
  c.drawImage(sprite,Math.round(x-(align==='center'?width/2:align==='right'?width:0))-2,Math.round(y)-2)
}

const letters={
 L:[96,96,96,96,96,96,96,127,127],
 U:[99,99,99,99,99,99,99,127,62],
 N:[99,115,123,123,111,111,103,99,99],
 A:[62,127,99,99,127,127,99,99,99],
 R:[126,127,99,99,126,124,110,103,99],
 S:[63,127,96,126,63,3,3,127,126],
 H:[99,99,99,127,127,99,99,99,99]
}
export function logo() {
  const a=surface(276,132)
  // Hand-cut speed stripes behind the wordmark.
  for(const sign of [-1,1]) for(let i=0;i<3;i++) {
    for(let j=0;j<7;j++) {
      const len=124-i*9-j
      box(a,sign>0?138:138-len,72+i*11+j,len,1,['#fffaca','#ffda43','#fe7936'][i])
    }
  }
  function word(label,y,sx,sy,palette) {
    const w=label.length*8*sx-sx
    const h=sy*9
    function paint(d,k,col) {
      for(let j=0;j<h;j++) {
        const shift=Math.floor((h/2-j)*.24)
        for(let i=0;i<label.length;i++) {
          const mask=letters[label[i]][Math.floor(j/sy)]
          for(let u=0;u<7;u++) if(mask&(64>>u))
            box(a,138-w/2+shift+(i*8+u)*sx-k,y+j+d-k,sx+k*2,1+k*2,col||palette[Math.floor(j*palette.length/h)])
        }
      }
    }
    for(let d=9;d>=0;d-=3) paint(d,5,'#080929')
    paint(6,2,palette[palette.length-1])
    paint(3,2,palette[palette.length-2])
    paint(1,3,ink)
    paint(-1,0,'#fffff0')
    paint(1,0)
  }
  word('LUNAR',7,5,5,['#ffffff','#ffffff','#f1fdff','#dafff6','#a5ffde','#68f3bc','#32e1a3','#04c989','#008264','#075758'])
  word('RUSH',59,6,6,['#ffedbc','#ffb18e','#ff8473','#ff5e59','#ff343b','#ff2737','#fc1c30','#e21841','#bd113d','#800c36'])
  return a.canvas
}
