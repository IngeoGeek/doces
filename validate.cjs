const {bank,cases,modules}=require('./bank.js'),assert=require('node:assert/strict');
assert.equal(new Set(bank.map(q=>q.id)).size,3000);
assert.equal(Object.keys(cases).length,750);
for(const m in modules){
 const qs=bank.filter(q=>q.m===m),hard=qs.filter(q=>q.d===3).length;
 assert.equal(qs.length,500);assert.equal(hard,350);
 assert.equal(new Set(qs.map(q=>q.body+q.ask)).size,500);
 let longest=0;
 for(const q of qs){
  assert.equal(q.answers.length,4);assert.equal(new Set(q.answers).size,4);
  assert.equal(q.why.length,4);assert.equal(q.types.length,3);
  assert(q.body.length>=300&&q.ask&&q.tip&&q.rule&&q.why.every(Boolean));
  assert(!/undefined|NaN|Infinity/.test(JSON.stringify(q)));
  if(q.answers[0].length>Math.max(...q.answers.slice(1).map(s=>s.length)))longest++;
 }
 assert(longest/qs.length<0.40);
 console.log(modules[m][0],qs.length,hard,'nivel 3, correcta estrictamente más larga',longest);
}
for(const k of ['c','m'])assert.equal(['p','l','q',k,'s'].reduce((n,m)=>n+modules[m][2],0),140);
