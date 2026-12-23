import test from 'node:test'
import assert from 'node:assert/strict'
import {skins,rewards,available} from '../skins.js'

test('the elf is free and the other outfits require a personal best',()=>{
  assert.equal(available(0,0),true)
  for(const [idx,threshold] of [[1,500],[2,3000],[3,9000]]) {
    assert.equal(available(idx,threshold-1),false)
    assert.equal(available(idx,threshold),true)
  }
  assert.equal(available(4,12000),false)
})
test('a single score can unlock several outfits and never awards duplicates',()=>{
  assert.deepEqual(rewards(0,10000),skins.slice(1))
  assert.deepEqual(rewards(500,3100),[skins[2]])
  assert.deepEqual(rewards(9000,9100),[])
  assert.deepEqual(rewards(9000,0),[])
})
