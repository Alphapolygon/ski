import {box,disc,line,star,panel,mod,ink,gold,random} from './pixels.js'
import {surface} from './renderer.js'

const bulbs=['#ff3455','#ffe246','#41fac0','#ff8260','#69ceff']
const glows=[[.41,.03,.06],[.35,.22,.02],[0,.32,.13],[.4,.11,.04],[.06,.14,.4]]

export function gift(c,x,y,shade='#f02550',ribbon=gold) {
  box(c,x-7,y-4,15,12,ink)
  box(c,x-6,y-3,13,10,shade)
  box(c,x-6,y-1,13,2,'#17062477')
  box(c,x-8,y-5,17,4,ink)
  box(c,x-7,y-4,15,3,shade)
  box(c,x-1,y-5,3,12,ribbon)
  for(const s of [-1,1]) {
    disc(c,x+s*3,y-6,2,ribbon)
    box(c,x+s*3,y-7,1,2,shade)
  }
  box(c,x-1,y-6,2,2,'#fffada')
}

export function lights(render,t) {
  const c=render.ctx,w=c.canvas.width
  const span=w/Math.max(2,Math.round(w/145))
  const yAt=x=>Math.round(13*Math.sin(Math.PI*x/span)**2-3)
  for(let x=0;x<w;x+=2) box(c,x,yAt(x),2,3,'#06162b')
  const count=Math.floor(w/18)
  for(let i=0;i<count;i++) {
    const x=Math.floor(w*(i+.5)/count),y=yAt(x)+6,k=i%5
    if(x<97||x>w-43) continue
    box(c,x-1,y-5,3,5,'#12394a')
    disc(c,x,y,3,ink)
    disc(c,x,y,2,bulbs[k])
    box(c,x-1,y-1,2,2,'#fffecf')
    render.light(x,y,Math.round(20+9*Math.sin(3*t+i)),...glows[k])
  }
}

function tree(seed) {
  const c=surface(112,190),rand=random(seed)
  box(c,52,148,9,38,'#481c36')
  // Snow caps, needles and garlands sit on separate tiers of boughs.
  for(let j=5;j>=0;j--) {
    const bottom=46+23*j,w=14+j*7
    for(let i=-w;i<=w;i++) {
      const k=Math.abs(i/w),base=bottom-Math.round(Math.sin(k*8)*3+rand()*3)
      const y=Math.round(base-(1-k)*41-5)
      const h=base-y
      box(c,56+i,y,1,h+3,'#091638')
      box(c,56+i,y,1,h-2,'#064452')
      box(c,56+i,y,1,h*.64,i<0?'#078765':'#10616a')
      box(c,56+i,y-1,1,Math.min(h,3+rand()*5),'#6989ca')
      box(c,56+i,y-2,1,2+rand()*3,i<0?'#d8fbff':'#8cc6f7')
    }
    const n=2+j
    for(let i=0;i<n;i++) {
      const x=Math.round(56-w*.73+1.46*w*i/(n-1))
      const y=bottom-8-Math.round(6*Math.cos(i/(n-1)*Math.PI*2))
      const k=(i+j+seed)%bulbs.length
      disc(c,x,y,5,bulbs[k]+'32')
      disc(c,x,y,3,'#211634')
      disc(c,x,y,2,bulbs[k])
      box(c,x-1,y-1,2,2,'#fffbd9')
    }
  }
  for(const s of [-1,1]) {
    line(c,56,8,56+s*6,20,'#ff912a',2)
    line(c,56+s*8,12,56-s*5,20,gold,2)
  }
  star(c,56,14,9,gold)
  disc(c,56,14,4,'#fff590')
  star(c,56,14,3,'white')
  gift(c,43,173,'#ed1841')
  gift(c,59,174,'#0ebea4','#fff2c3')
  gift(c,71,177,'#842cd7')
  return c.canvas
}
const trees=[tree(23),tree(9)]
export function christmasTrees(render,t,travel,height,title) {
  if(height>125) return
  const c=render.ctx,w=c.canvas.width
  const scale=title?Math.min(1.05,w/480):.69
  const gap=title?Math.min(75,w*.072):90
  for(let i=0;i<2;i++) {
    const x=Math.round(title?(i?w-gap:gap):mod(i*254-travel*.84+56,508)-35)
    const y=Math.round(438-(title&&w>440?7:0)+height*1.78)
    const h=Math.round(190*scale),b=Math.round(112*scale)
    c.drawImage(trees[i],x-Math.floor(b/2),y-h,b,h)
    render.light(x,y-h+14*scale,48+9*Math.sin(3*t+i),.42,.25,.04)
  }
}
