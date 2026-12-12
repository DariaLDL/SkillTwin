import test from 'node:test';
import assert from 'node:assert/strict';
import {MOTIONS,motionAt} from './twin-animation.js';

test('all motion curves remain finite for their full duration',()=>{
 for(const [mode,duration] of Object.entries(MOTIONS)){
  for(let t=0;t<=Math.max(duration,1);t+=25){
   assert.ok(Object.values(motionAt(mode,t,2,.8)).every(Number.isFinite),`${mode} at ${t}`);
  }
 }
});
test('reduced motion disables all animated pose components',()=>{
 for(const mode of Object.keys(MOTIONS))assert.ok(Object.values(motionAt(mode,450,2,.8,true)).every(x=>x===0));
});
test('greeting moves the head and raised paw independently without a whole-body hop',()=>{
 const p=motionAt('hello',600,0,0);
 assert.notEqual(p.arm,0);assert.notEqual(p.head,0);assert.equal(p.jump,0);
});
test('lesson completion raises both paws and includes a hop',()=>{
 const p=motionAt('victory',450,0,0);
 assert.ok(p.jump>0);assert.notEqual(p.left,0);assert.notEqual(p.arm,0);
});
test('reactions return to the idle pose at the end of their duration',()=>{
 for(const mode of ['hello','cheer','pet','support','victory']){
  const p=motionAt(mode,MOTIONS[mode],0,0);
  assert.ok(Math.abs(p.arm)<1e-10);assert.ok(Math.abs(p.jump)<1e-10);
 }
});
