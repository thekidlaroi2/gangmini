import test from 'node:test';
import assert from 'node:assert/strict';
import {createTestGame,prepareTestRound,testGuess,testWord,TEST_UID,QUESTIONS,containsLetter} from '../speed-quiz-test.mjs';
test('question clues do not reveal forbidden letters',()=>{assert.ok(QUESTIONS.length>=30);for(const q of QUESTIONS){assert(q.clues.length);for(const hint of q.clues)assert.equal(containsLetter(hint,q.word),false);}});
for(const count of [4,6,8,10]){
 test(count+' local characters, ready and scoring',()=>{
  const g=createTestGame(count,100,()=>.3);const r=g.room,m=r.match;
  assert.equal(r.testMode,true);assert.equal(r.slots.s1.uid,TEST_UID);assert.equal(Object.keys(r.slots).length,count);assert.equal(Object.keys(m.stats).length,count/2);
  assert.equal(testGuess(g,'t0',testWord(g),200),'stale');
  assert(prepareTestRound(g,200));assert(!prepareTestRound(g,300));assert.equal(Object.keys(m.hints).length,count/2);
  assert.equal(testGuess(g,'t0','안녕',350),'talk');assert.equal(m.stats.t0.score,0);
  const word=testWord(g);assert.equal(testGuess(g,'t0',word,400),'correct');assert.equal(m.stats.t0.score,1);assert.equal(m.lastCorrect.team,'t0');assert.equal(m.round,2);assert.equal(m.readyRound,0);
  assert.equal(testGuess(g,'t1',word,400),'stale');assert.equal(m.stats.t1.score,0);
  prepareTestRound(g,500);assert.equal(testGuess(g,'t1',testWord(g),600),'correct');assert.equal(m.stats.t1.score,1);
  assert.equal(m.lastCorrect.team,'t1');assert.equal(m.stats.t0.score,1);
 });
}
test('last point ends match and blocks duplicate submissions',()=>{
 const g=createTestGame(8,100,()=>.4);const r=g.room,m=r.match;m.stats.t0.score=m.stats.t0.correct=14;
 prepareTestRound(g,200);assert.equal(testGuess(g,'t0',testWord(g),300),'correct');assert.equal(r.status,'finished');assert.equal(m.winner,'t0');assert.equal(m.stats.t0.score,15);assert.equal(testGuess(g,'t0',testWord(g),350),'stale');assert.equal(m.stats.t0.score,15);assert.equal(prepareTestRound(g,400),false);
});
test('deck wraps safely and log stays bounded on long games',()=>{
 const g=createTestGame(10,0,()=>.3),m=g.room.match;let seen=new Set();
 for(let i=0;i<55;i++){assert(prepareTestRound(g,i+1));const word=testWord(g);if(i<g.deck.length){assert(!seen.has(word));seen.add(word);}assert.equal(testGuess(g,'t'+i%5,word,i+2),'correct');}
 assert.equal(m.round,56);assert.equal(g.room.status,'playing');assert(Object.keys(m.log).length<=100);
});
