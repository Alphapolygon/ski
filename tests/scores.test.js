import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../worker/index.js'
import {RecordedRun,verifyReplay,replayVersion} from '../replay.js'
import {lip} from '../run.js'

function jump({pushes=30,moves=0,brace=.22,offset=0}={}){
  const r=new RecordedRun()
  for(let i=0;i<pushes;i++){
    r.press()
    r.step(6)
    r.lift()
    r.step(12)
  }
  r.press()
  while(r.travel<lip-21) r.step(1)
  r.lift()
  while(r.phase==='ski') r.step(1)
  r.step(offset)
  for(let i=0;i<moves;i++){
    r.trick(i%4)
    r.step(96)
  }
  while(r.remaining>brace) r.step(1)
  if(brace) r.press()
  r.step(180)
  return r
}
function payload(opts){
  return {version:replayVersion,name:'ICE',skin:1,inputs:jump(opts).inputs}
}

// Exercise the production SQL, including the conditional upsert, in SQLite.
// Stub Siteverify and edge metadata, but use real signing and replay code.
function service(t,now=Date.now()){
  t.mock.timers.enable({apis:['Date'],now})
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(readFileSync(new URL('../worker/schema.sql',import.meta.url),'utf8'))
  const DB={
    prepare(sql){
      const stmt=db.prepare(sql)
      return {bind(...values){
        const args=sql.includes('?1')?[Object.fromEntries(values.map((v,i)=>['?'+(i+1),v]))]:values
        return {all:()=>({results:stmt.all(...args)}),first:()=>stmt.get(...args)}
      }}
    },
    batch(statements){
      db.exec('BEGIN')
      try{
        const data=statements.map(s=>s.all())
        db.exec('COMMIT')
        return data
      }catch(e){db.exec('ROLLBACK');throw e}
    }
  }
  const GAME_ORIGIN='https://alphapolygon.github.io'
  const limiter={limit:()=>({success:true})}
  const env={DB,GAME_ORIGIN,READ_LIMIT:limiter,POST_LIMIT:limiter,RUN_LIMIT:limiter,
    RUN_SECRET:'a'.repeat(64),TURNSTILE_SECRET:'private-test',TURNSTILE_SITE_KEY:'public-test'}
  const verification={}
  const verify=t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify')
    assert.equal(options.redirect,'manual')
    const body=JSON.parse(options.body)
    assert.equal(body.secret,env.TURNSTILE_SECRET)
    return Response.json({success:true,hostname:'alphapolygon.github.io',action:'post_score',
      cdata:body.response,...verification})
  })
  const api=async({body,path='/scores',query='',id='a',country='FI',origin=GAME_ORIGIN,method=body?'POST':'GET'}={})=>{
    const headers={Origin:origin,Authorization:'Bearer '+id.repeat(64),'Content-Type':'application/json','CF-IPCountry':'ZZ'}
    const req=new Request('https://scores.example'+path+query,{method,headers,body:JSON.stringify(body)})
    req.cf={country}
    const res=await worker.fetch(req,env)
    const result=res.headers.get('content-type')?.includes('json')?await res.json():null
    return {status:res.status,data:result,headers:res.headers}
  }
  async function prepare(body,id='a',elapsed=25000){
    const res=await api({path:'/runs',method:'POST',id})
    assert.equal(res.status,200)
    assert.equal(res.data.sitekey,env.TURNSTILE_SITE_KEY)
    const {ticket}=res.data
    t.mock.timers.tick(elapsed)
    return {...body,ticket,challenge:ticket.id}
  }
  async function play(body,options={}){
    return api({...options,body:await prepare(body,options.id)})
  }
  return {db,api,env,prepare,play,verification,verify}
}

test('replay is independent of frame rate, including pauses and cancelled controls',()=>{
  let original
  for(const fps of [20,30,60,90,120,165,240]){
    const r=new RecordedRun()
    const wait=seconds=>{
      for(let left=seconds;left>1e-10;left-=1/fps) r.advance(Math.min(left,1/fps))
    }
    wait(8)
    r.press()
    wait(.1)
    r.lift(true)
    for(let i=0;i<28;i++){
      r.press(); wait(.05); r.lift(); wait(.1)
    }
    r.press()
    while(r.travel<lip-20) wait(1/120)
    r.lift()
    wait(.3)
    for(const i of [2,0,1,3]){
      r.trick(i)
      r.trick(i)
      wait(.8)
    }
    assert.equal(r.last.pose,'star')
    wait(r.remaining-.22)
    r.press()
    wait(1)
    assert.equal(r.landing,'perfect')
    original??=r.inputs
    assert.deepEqual(r.inputs,original)
    const result=verifyReplay(r.inputs)
    assert.equal(result.score,r.score)
    assert.equal(result.peak,Math.floor(r.peak))
    assert.ok(result.durationMs>10000)
  }
})

test('malformed, unfinished, impossible and crashed runs do not qualify',()=>{
  const {inputs}=jump()
  for(const bad of [null,[],[1],[[1,'P']],[[0,'P'],[1,2]],[[0,'P'],[0,'P']],
    [[0,'P'],[4000,'U']],[[0,'P'],[1.2,'U']],[[0,'P'],[4,'U'],[3,'P']],
    [[0,'P'],[11,'bad']],Array(400).fill([0,'P']),inputs.slice(0,-1),
    [...inputs,[2999,1]],jump({brace:.45}).inputs]){
    assert.equal(verifyReplay(bad),null)
  }
})

test('only the configured origin may use the browser API and rate limits apply',async t=>{
  const {api,env}=service(t)
  const preflight=await api({method:'OPTIONS'})
  assert.equal(preflight.status,204)
  assert.equal(preflight.headers.get('access-control-allow-origin'),env.GAME_ORIGIN)
  assert.equal((await api({origin:'https://other.example'})).status,403)
  assert.equal((await api({id:'!'})).status,401)
  env.POST_LIMIT={limit:()=>({success:false})}
  assert.equal((await api({body:payload()})).status,429)
  assert.deepEqual((await api()).data.rows,[])
})

test('forged values and invalid submissions never touch the leaderboard',async t=>{
  const {play,db}=service(t)
  for(const change of [{score:500000},{country:'CA'},{peak:1},{skin:9},{name:'<>'},{version:-1},
    {name:'TOOLONG'},{name:'A'.repeat(9000)},{inputs:[[0,'P']]}]){
    assert.equal((await play({...payload(),...change})).status,422)
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM receipts').get().n,0)
})

test('tickets require configured secrets and their own rate limit, reads remain available',async t=>{
  const {api,env,db}=service(t)
  const start={path:'/runs',method:'POST'}
  assert.equal((await api({...start,method:'OPTIONS'})).status,204)
  assert.equal((await api({...start,method:'GET'})).status,405)
  const issued=await api(start)
  assert.equal(issued.status,200)
  assert.deepEqual(Object.keys(issued.data).sort(),['sitekey','ticket'])
  assert.equal(db.prepare('SELECT count(*) AS n FROM receipts').get().n,0)
  for(const key of ['RUN_SECRET','TURNSTILE_SECRET','TURNSTILE_SITE_KEY']){
    const saved=env[key]
    delete env[key]
    assert.equal((await api(start)).status,503)
    assert.equal((await api({body:payload()})).status,503)
    assert.equal((await api()).status,200)
    env[key]=saved
  }
  env.RUN_LIMIT={limit:()=>({success:false})}
  assert.equal((await api(start)).status,429)
})

test('signed tickets expire after five minutes and bind the player, timestamp and ID',async t=>{
  const {api,prepare,verify}=service(t)
  const body=await prepare(payload())
  assert.equal((await api({body:payload()})).status,410)
  assert.equal((await api({body,id:'b'})).status,410)
  for(const edit of [{start:body.ticket.start-1},{id:crypto.randomUUID()},{signature:'f'.repeat(64)}]){
    const ticket={...body.ticket,...edit}
    assert.equal((await api({body:{...body,ticket}})).status,410)
  }
  t.mock.timers.tick(275000)
  assert.equal((await api({body})).status,410)
  assert.equal(verify.mock.callCount(),0)
})

test('timing is based on server receipt and the full replay through ski contact',async t=>{
  const {api,prepare,verify}=service(t)
  const body=await prepare(payload({moves:4}),'a',0)
  const {durationMs}=verifyReplay(body.inputs)
  assert.ok(durationMs>body.inputs.at(-1)[0]*1000/120)
  t.mock.timers.tick(durationMs-1)
  assert.equal((await api({body})).status,425)
  assert.equal(verify.mock.callCount(),0)
  t.mock.timers.tick(1)
  assert.equal((await api({body})).status,200)
})

test('Siteverify must confirm success, hostname, action and this run before any writes',async t=>{
  const {api,db,prepare,verification,verify}=service(t)
  const body=await prepare(payload())
  for(const challenge of ['',null,'x'.repeat(2049)]){
    assert.equal((await api({body:{...body,challenge}})).status,403)
  }
  assert.equal(verify.mock.callCount(),0)
  for(const [field,value] of [['success',false],['hostname','example.com'],['action','other'],['cdata',crypto.randomUUID()]]){
    verification[field]=value
    assert.equal((await api({body})).status,403)
    delete verification[field]
  }
  verify.mock.mockImplementationOnce(async()=>{throw Error('offline')})
  assert.equal((await api({body})).status,503)
  assert.equal(db.prepare('SELECT count(*) AS n FROM receipts').get().n,0)
  assert.equal((await api({body})).status,200)
})

test('only one of two concurrent different replays can redeem a ticket',async t=>{
  const {api,prepare,db}=service(t)
  const first=await prepare(payload({moves:1}))
  const second={...first,...payload({moves:4})}
  const results=await Promise.all([api({body:first}),api({body:second})])
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
  assert.equal((await api()).data.mine.score,results.find(r=>r.status===200).data.score)
  assert.equal(db.prepare('SELECT count(*) AS n FROM receipts').get().n,2)
})

test('a Siteverify redirect or public test keys cannot authorize production scores',async t=>{
  const {api,env,prepare,verification,verify}=service(t)
  const body=await prepare(payload())
  verify.mock.mockImplementationOnce(async()=>Response.redirect('https://example.com/'))
  assert.equal((await api({body})).status,503)
  env.TURNSTILE_SITE_KEY='1x00000000000000000000AA'
  env.TURNSTILE_SECRET='1x0000000000000000000000000000000AA'
  verification.hostname='example.com'
  assert.equal((await api({body})).status,403)
  assert.deepEqual((await api()).data.rows,[])
})

test('a database failure rolls back the ticket so the same run can be retried',async t=>{
  const {api,db,prepare}=service(t)
  const body=await prepare(payload())
  db.exec("CREATE TRIGGER broken BEFORE INSERT ON bests BEGIN SELECT RAISE(ABORT,'offline'); END")
  assert.equal((await api({body})).status,503)
  assert.equal(db.prepare('SELECT count(*) AS n FROM receipts').get().n,0)
  db.exec('DROP TRIGGER broken')
  assert.equal((await api({body})).status,200)
})

test('a retry across the weekly boundary cannot re-enter the previous run',async t=>{
  const {api,prepare}=service(t,Date.parse('2026-12-20T23:59:34Z'))
  const body=await prepare(payload())
  assert.equal((await api({body})).status,200)
  t.mock.timers.tick(1500)
  assert.equal((await api({body})).status,200)
  assert.equal((await api({query:'?period=week'})).data.mine,null)
})

test('posting is idempotent and a copied replay cannot place another player',async t=>{
  const {api,db,prepare,play}=service(t)
  const body=await prepare(payload({moves:4}))
  const first=await api({body})
  assert.equal(first.status,200)
  assert.ok(first.data.score>9000)
  assert.equal((await api({body,country:'CA'})).status,200)
  assert.equal((await play({...body,name:'AAA'},{id:'b'})).status,409)
  assert.equal(db.prepare('SELECT count(*) AS n FROM receipts').get().n,2)
  assert.equal(db.prepare('SELECT count(*) AS n FROM bests').get().n,8)
  const {data}=await api()
  assert.equal(data.rows.length,1)
  assert.equal(data.mine.rank,1)
  assert.deepEqual(Object.keys(data.rows[0]).sort(),['country','me','name','peak','score','skin'])
  assert.deepEqual((await api({country:'CA',query:'?scope=country'})).data.rows,[])
})

test('countries are resolved at the edge, including travel and unknown locations',async t=>{
  const {api,play}=service(t)
  await play(payload({moves:1}))
  await play(payload({moves:4}),{id:'b',country:'SE'})
  await play(payload({moves:3}),{country:'SE'})
  await play(payload({moves:2}),{id:'c',country:'XX'})
  const world=(await api()).data
  assert.equal(world.rows.length,3)
  assert.equal(world.mine.rank,2)
  const query='?scope=country&country=SE'
  const finland=(await api({query})).data
  assert.equal(finland.rows.length,1)
  assert.equal(finland.rows[0].country,'FI')
  assert.equal(finland.mine.rank,1)
  assert.ok(finland.mine.score<world.mine.score)
  assert.equal((await api({query,country:'SE'})).data.rows.length,2)
  for(const country of [null,'XX','T1']) assert.deepEqual((await api({query,country})).data.rows,[])
})

test('weekly rollover uses Monday UTC and altitude has an independent best',async t=>{
  const {api,play}=service(t,Date.parse('2026-12-20T23:59:09Z'))
  await play(payload({moves:4,brace:.295}))
  await play(payload({moves:3}))
  const top=(await api()).data.mine
  const peak=(await api({query:'?metric=peak'})).data.mine
  assert.ok(peak.peak>top.peak&&peak.score<top.score)
  const query='?scope=country&period=week'
  assert.equal((await api({query})).data.mine.score,top.score)
  t.mock.timers.tick(1000)
  assert.equal((await api({query})).data.mine,null)
  await play(payload({pushes:0}))
  assert.ok((await api({query})).data.mine.score<top.score)
  assert.deepEqual((await api()).data.mine,top)
})

test('the board shows at most 100 results and keeps the personal rank beyond them',async t=>{
  const {db,api,play}=service(t)
  const stmt=db.prepare("INSERT INTO bests(player,region,weekly,week,metric,value,name,country,skin,score,peak,achieved) VALUES (?,'world',0,0,'score',9000,'ACE','FI',0,9000,1200,1)")
  for(let i=0;i<104;i++) stmt.run(String(i))
  await play(payload({pushes:0}))
  const {data}=await api()
  assert.equal(data.rows.length,100)
  assert.equal(data.mine.rank,105)
})
