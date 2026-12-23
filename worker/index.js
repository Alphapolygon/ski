import {replayVersion,verifyReplay} from '../replay.js'
import {configured,issue,validTicket,verifyChallenge} from './protection.js'

const maxBytes=8192
const weekAt=now=>Math.floor((now+3*86400000)/604800000) // Monday at 00:00 UTC

async function hash(value){
  const bytes=new TextEncoder().encode(value)
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
}

function countryOf(request,env){
  // The local emulator can be run with an explicit test country. Never
  // trust client headers, URL parameters or a country in the replay.
  const local=['localhost','127.0.0.1'].includes(new URL(request.url).hostname)
  const code=(local&&env.LOCAL_COUNTRY)||request.cf?.country
  return typeof code==='string'&&/^[A-Z]{2}$/.test(code)&&code!=='XX'?code:''
}

async function parseBody(request){
  if(!request.body||!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||'')) return null
  const reader=request.body.getReader()
  const buffer=new Uint8Array(maxBytes)
  let length=0
  while(true){
    const {value,done}=await reader.read()
    if(done) break
    if(length+value.length>maxBytes){
      await reader.cancel()
      return null
    }
    buffer.set(value,length)
    length+=value.length
  }
  try{return JSON.parse(new TextDecoder().decode(buffer.subarray(0,length)))}catch{return null}
}

// One indexed row for each of the player's personal bests. A better
// world result in another country leaves the original country best intact.
const saveBest=`INSERT INTO bests
  (player,region,weekly,week,metric,value,name,country,skin,score,peak,achieved)
  SELECT player,region,weekly,weekly*?1,metric,value,?2,?3,?4,?5,?6,?7
  FROM receipts
  CROSS JOIN (SELECT 'world' AS region UNION ALL SELECT ?3 WHERE ?3<>'')
  CROSS JOIN (SELECT 0 AS weekly UNION ALL SELECT 1)
  CROSS JOIN (SELECT 'score' AS metric,?5 AS value UNION ALL SELECT 'peak',?6)
  WHERE digest=?8 AND ticket=?9
  ON CONFLICT(player,region,weekly,metric) DO UPDATE SET
    week=excluded.week,value=excluded.value,name=excluded.name,country=excluded.country,
    skin=excluded.skin,score=excluded.score,peak=excluded.peak,achieved=excluded.achieved
  WHERE excluded.week>bests.week OR
        (excluded.week=bests.week AND excluded.value>bests.value)`

async function submit(env,request,player,country,body,now,reply){
  if(!body||body.version!==replayVersion||typeof body.name!=='string'||
    !/^[A-Z]{3}$/.test(body.name)||!Number.isInteger(body.skin)||body.skin<0||body.skin>3||
    Object.keys(body).some(k=>!['version','name','skin','inputs','ticket','challenge'].includes(k)))
    return reply({error:'replay'},422)
  const {ticket,challenge}=body
  if(!await validTicket(env,player,ticket,now)) return reply({error:'ticket'},410)
  if(typeof challenge!=='string'||!challenge.length||challenge.length>2048)
    return reply({error:'challenge'},403)
  const result=verifyReplay(body.inputs)
  if(!result) return reply({error:'replay'},422)
  const {score,peak,durationMs}=result
  if(now-ticket.start<durationMs) return reply({error:'early'},425)
  if(!await verifyChallenge(env,request,challenge,ticket.id)) return reply({error:'challenge'},403)

  const db=env.DB
  const digest=await hash(JSON.stringify([body.version,body.inputs]))
  const claim='run:'+ticket.id
  const attempt=crypto.randomUUID()
  // Two distinct primary keys in the existing receipts table bind one run
  // to one replay. Only a fresh pair has this attempt ID. An exact retry
  // can acknowledge a lost response but cannot write another weekly best.
  const [,,,receipt]=await db.batch([
    db.prepare(`INSERT OR IGNORE INTO receipts(digest,player,ticket)
      SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM receipts WHERE digest=?)`)
      .bind(claim,player,attempt,digest),
    db.prepare(`INSERT INTO receipts(digest,player,ticket)
      SELECT ?,player,ticket FROM receipts WHERE digest=? AND ticket=?`)
      .bind(digest,claim,attempt),
    db.prepare(saveBest).bind(weekAt(now),body.name,country,body.skin,score,peak,now,digest,attempt),
    db.prepare(`SELECT r.player FROM receipts r JOIN receipts t ON t.ticket=r.ticket
      WHERE r.digest=? AND t.digest=?`).bind(digest,claim)
  ])
  if(receipt.results[0]?.player!==player) return reply({error:'duplicate'},409)
  return reply({score,peak,country})
}

async function standings(db,player,country,query,now){
  const local=query.get('scope')==='country'
  if(local&&!country) return {country,rows:[],mine:null}
  const weekly=Number(query.get('period')==='week')
  const metric=query.get('metric')==='peak'?'peak':'score'
  const args=[local?country:'world',weekly,weekly*weekAt(now),metric]
  const board='region=? AND weekly=? AND week=? AND metric=?'
  const list=db.prepare(`SELECT name,country,skin,score,peak,player=? AS me FROM bests
    WHERE ${board} ORDER BY value DESC,achieved,id LIMIT 100`).bind(player,...args)
  const own=db.prepare(`SELECT name,country,skin,score,peak,value,achieved,id FROM bests
    WHERE player=? AND ${board}`).bind(player,...args)
  const [top,personal]=await db.batch([list,own])
  const rows=top.results
  const self=personal.results[0]
  let mine=null
  if(self){
    let rank=rows.findIndex(row=>row.me)+1
    if(!rank){
      const {value,achieved,id}=self
      const count=await db.prepare(`SELECT COUNT(*)+1 AS rank FROM bests WHERE ${board}
        AND (value>? OR (value=? AND (achieved,id)<(?,?)))`)
        .bind(...args,value,value,achieved,id).first()
      rank=count.rank
    }
    mine={rank,name:self.name,score:self.score,peak:self.peak}
  }
  return {country,rows,mine}
}

export default {
  async fetch(request,env){
    const now=Date.now()
    const origin=request.headers.get('Origin')
    if(!env.GAME_ORIGIN||origin!==env.GAME_ORIGIN) return new Response(null,{status:403})
    const headers={
      'Access-Control-Allow-Origin':origin,'Vary':'Origin',
      'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers':'Content-Type, Authorization',
      'Access-Control-Max-Age':'3600','Cache-Control':'no-store'
    }
    const reply=(data,status=200)=>Response.json(data,{status,headers})
    const url=new URL(request.url)
    const start=url.pathname==='/runs'
    if(!start&&url.pathname!=='/scores') return reply({error:'route'},404)
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers})
    if(request.method!=='POST'&&(start||request.method!=='GET')) return reply({error:'method'},405)
    const token=request.headers.get('Authorization')||''
    if(!/^Bearer [0-9a-f]{64}$/.test(token)) return reply({error:'player'},401)
    const write=request.method==='POST'
    try {
      const limiter=start?env.RUN_LIMIT:write?env.POST_LIMIT:env.READ_LIMIT
      const {success}=await limiter.limit({key:request.headers.get('CF-Connecting-IP')||'local'})
      if(!success) return reply({error:'slow'},429)
      const player=await hash(token)
      const country=countryOf(request,env)
      if(!write) return reply(await standings(env.DB,player,country,url.searchParams,now))
      if(!configured(env)) return reply({error:'unavailable'},503)
      if(start) return reply(await issue(env,player,now))
      const body=await parseBody(request)
      return await submit(env,request,player,country,body,now,reply)
    } catch {
      return reply({error:'unavailable'},503)
    }
  }
}
