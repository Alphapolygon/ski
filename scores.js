import {workerOrigin} from './scores-config.js'
import {replayVersion} from './replay.js'
import {drawBoard,drawEntry} from './score-ui.js'
import {challenge} from './turnstile.js'

const local=location.origin==='http://127.0.0.1:8080'
const origin=local?'http://127.0.0.1:8787':workerOrigin.replace(/\/$/,'')
function read(key){
  try{return localStorage.getItem('rush.'+key)||''}catch{return ''}
}
function save(key,value){
  try{localStorage.setItem('rush.'+key,value)}catch{}
}
let token=read('player')
function player(){
  if(!/^[a-f0-9]{64}$/.test(token)){
    const bytes=crypto.getRandomValues(new Uint8Array(32))
    token=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
    save('player',token)
  }
  return token
}

const errors={403:'CHECK FAILED. RETRY',409:'REPLAY ALREADY USED',410:'RUN EXPIRED. TRY AGAIN',
  422:'INVALID REPLAY',425:'TOO EARLY. RETRY',429:'WAIT A MINUTE'}
export class Scores {
  constructor(status,close){
    this.status=status
    this.close=close
    this.local=local
    this.scope='world'
    this.period='all'
    this.metric='score'
    this.country=''
    this.name=read('name')
    if(!/^[A-Z]{3}$/.test(this.name)) this.name='ELF'
  }
  // Keep the promise on this particular run. A delayed response must
  // never qualify a later jump or interrupt a player who is skating.
  async begin(){
    if(!origin) return null
    try{
      const res=await fetch(origin+'/runs',{
        method:'POST',headers:{Authorization:'Bearer '+player()},
        signal:AbortSignal.timeout(8000),credentials:'omit',redirect:'error'
      })
      if(res.status===429) return {error:'RATE LIMIT. NEW RUN NEEDED'}
      if(res.ok) return await res.json()
    }catch{}
    return null
  }
  open(run,skin){
    this.run=run
    this.skin=skin
    this.cursor=0
    this.busy=false
    this.locked=false
    this.error=''
    this.verified=0
    this.entry=!!run&&run.score>0&&!run.posted
    if(this.entry){
      this.status.textContent='Choose three initials. Posting shares your initials, outfit, score, height and country.'
      if(!origin) this.lock('SCORES NOT CONFIGURED')
    } else this.load()
  }
  get layout(){
    return this.entry?'entry'+this.busy+this.locked+this.name+this.cursor:
      'list'+this.page+this.rows.length+this.error+this.busy+this.scope+this.period+this.metric
  }
  async request(query,body){
    this.controller?.abort()
    const controller=this.controller=new AbortController()
    this.busy=true
    this.error=''
    this.status.textContent=body?'Checking replay':'Loading high scores'
    const timer=setTimeout(()=>controller.abort(),9000)
    try{
      if(!origin){
        this.error='SCORES NOT CONFIGURED'
        return
      }
      const headers={Authorization:'Bearer '+player()}
      if(body) headers['Content-Type']='application/json'
      const response=await fetch(origin+'/scores'+query,{
        method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,
        signal:controller.signal,credentials:'omit',redirect:'error'
      })
      if(controller!==this.controller) return
      if(!response.ok){
        this.error=errors[response.status]||'SCORES OFFLINE'
        if(body&&[409,410,422].includes(response.status)) this.locked=true
        return
      }
      const data=await response.json()
      if(controller===this.controller) return data
    }catch{
      if(controller===this.controller) this.error='SCORES OFFLINE'
    }finally{
      clearTimeout(timer)
      if(controller===this.controller){
        this.busy=false
        if(this.error) this.status.textContent=this.error
      }
    }
  }
  lock(message){
    this.error=message
    this.locked=true
    this.status.textContent=message
  }
  async post(){
    if(this.busy||this.locked||!this.entry||!origin) return
    const name=this.name
    const controller=this.controller=new AbortController()
    this.busy=true
    this.error=''
    this.status.textContent='Verifying with Cloudflare'
    const pass=await this.run.pass
    if(controller.signal.aborted) return
    if(!pass?.sitekey||!pass.ticket){
      this.busy=false
      return this.lock(pass?.error||'OFFLINE START. NEW RUN NEEDED')
    }
    let token
    try{
      token=await challenge(pass.sitekey,pass.ticket.id,controller.signal)
    }catch{
      if(!controller.signal.aborted){
        this.busy=false
        this.status.textContent=this.error='CHECK FAILED. RETRY'
      }
      return
    }
    if(controller.signal.aborted) return
    const data=await this.request('',{
      version:replayVersion,name,skin:this.skin,inputs:this.run.inputs,ticket:pass.ticket,challenge:token
    })
    if(!data) return
    if(data.score!==this.run.score||data.peak!==Math.floor(this.run.peak)){
      this.error='CHECK GAME VERSION'
      return
    }
    save('name',name)
    this.run.posted=true
    this.verified=data.score
    this.entry=false
    this.scope='world'
    this.metric='score'
    this.period='all'
    this.load()
  }
  async load(){
    this.page=0
    this.rows=[]
    this.mine=null
    const {scope,period,metric}=this
    const data=await this.request('?'+new URLSearchParams({scope,period,metric}))
    if(!data) return
    this.country=data.country
    this.rows=data.rows
    this.mine=data.mine
    const label=scope==='world'?'World':this.country||'Country unavailable'
    this.label=label
    this.announce()
  }
  announce(){
    const start=this.page*10
    this.status.textContent=(this.verified?'Verified '+this.verified+' points. ':'')+
      this.label+' '+this.metric+' rankings. '+(this.mine?'Your rank is '+this.mine.rank+'. ':'')+
      this.rows.slice(start,start+10).map((r,i)=>(start+i+1)+' '+r.name+' '+r[this.metric]).join('. ')
  }
  letter(i,value){
    this.name=this.name.slice(0,i)+value+this.name.slice(i+1)
    this.cursor=i
    this.status.textContent=this.name.split('').join(' ')
  }
  action(key){
    if(key==='back'){
      const active=this.controller
      this.controller=null
      active?.abort()
      this.close()
      return
    }
    if(this.entry){
      if(this.busy||this.locked) return
      if(key==='post') return this.post()
      const i=Number(key.at(-1))
      if(key.startsWith('select')) this.cursor=i
      if(key.startsWith('up')||key.startsWith('down')){
        const value=(this.name.charCodeAt(i)-65+(key.startsWith('up')?1:25))%26
        this.letter(i,String.fromCharCode(65+value))
      }
      return
    }
    if(key==='prev'||key==='next'){
      this.page=Math.max(0,Math.min(Math.ceil(this.rows.length/10)-1,this.page+(key==='next'?1:-1)))
      if(this.rows.length) this.announce()
      return
    }
    if(key==='world'||key==='country') this.scope=key
    if(key==='period') this.period=this.period==='all'?'week':'all'
    if(key==='metric') this.metric=this.metric==='score'?'peak':'score'
    this.load()
  }
  key(code){
    if(code==='Escape') return this.action('back')
    if(this.entry){
      if(this.busy||this.locked) return
      if(/^Key[A-Z]$/.test(code)){
        this.letter(this.cursor,code.at(-1))
        this.cursor=(this.cursor+1)%3
      }
      if(code==='ArrowLeft'||code==='Backspace') this.cursor=(this.cursor+2)%3
      if(code==='ArrowRight') this.cursor=(this.cursor+1)%3
      if(code==='ArrowUp'||code==='ArrowDown') this.action((code==='ArrowUp'?'up':'down')+this.cursor)
      if(code==='Enter') this.post()
      return
    }
    const key={KeyW:'world',KeyC:'country',KeyT:'period',KeyH:'metric',ArrowLeft:'prev',ArrowRight:'next',Enter:'back'}[code]
    if(key) this.action(key)
  }
  controls(add,m){
    if(this.entry){
      if(!this.busy&&!this.locked){
        for(let i=0;i<3;i++){
          const x=m+(i-1)*53
          add('up'+i,'Increase letter '+(i+1),x,175,48,36)
          add('select'+i,'Letter '+(i+1)+' '+this.name[i],x,211,48,36)
          add('down'+i,'Decrease letter '+(i+1),x,247,48,36)
        }
        if(origin) add('post','Post score',m,318,164,42)
      }
      add('back','Back',m,366,164,42)
      return
    }
    add('world','World',m-48,86,94,34)
    add('country','My country',m+48,86,94,34)
    add('period',this.period==='all'?'Show weekly':'Show all time',m-48,123,94,34)
    add('metric',this.metric==='score'?'Show altitude':'Show scores',m+48,123,94,34)
    if(this.error&&origin) add('reload','Retry',m,277,125,44)
    if(this.page>0) add('prev','Previous page',m-75,416,46,46)
    if((this.page+1)*10<this.rows.length) add('next','Next page',m+75,416,46,46)
    add('back','Back',m,416,98,46)
  }
  draw(c,t){
    if(this.entry) drawEntry(c,t,this)
    else drawBoard(c,t,this)
  }
}
