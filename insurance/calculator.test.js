const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('./calculator.js'),p=require('./products.js');
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' != '+b);
const base={age:40,term:20,cover:100,premium:35900,inflation:.02,year:2,type:'severe'};
const calc=(product,changes={})=>M.scenario(product,{...base,...changes});
test('published rate examples and boundary',()=>{
  assert.equal(M.annualPremium(p.CIB,40,20,100),35900);
  assert.equal(M.annualPremium(p.MFB,40,20,100),36100);
  assert.equal(M.annualPremium(p.FMC,40,20,100),32700);
  assert.throws(()=>M.annualPremium(p.FMC,51,20,100));
});
test('waiting period has no cancer payment',()=>{const s=calc(p.CIB,{type:'waiting',year:1});assert.equal(s.claim,0);assert.equal(s.first.irr,null);});
test('first year waiver difference',()=>{
  const c=calc(p.CIB,{year:1}),m=calc(p.MFB,{year:1});
  approx(c.claim,35900*1.06);assert.equal(c.waived,true);assert.equal(m.waived,false);
  assert.equal(c.full.premiums,35900);assert.equal(m.full.premiums,718000);
});
test('special bonus begins year 2 and stops increasing year 6',()=>{
  assert.equal(calc(p.MFB,{year:2,type:'special'}).claim,1100000);
  assert.equal(calc(p.FMC,{year:6,type:'special'}).claim,1500000);
  assert.equal(calc(p.FMC,{year:30,type:'special'}).claim,1500000);
});
test('CIB severe has premium floor',()=>{
  assert.equal(calc(p.CIB,{year:20,premium:100000}).claim,2120000);
});
test('maturity refund and claim offset',()=>{
  const n=calc(p.CIB,{type:'none',year:55}),m=calc(p.CIB,{type:'mild',year:20});
  assert.equal(n.returnAmount,761080);assert.equal(m.returnAmount,661080);
  assert.equal(m.full.benefits,n.full.benefits);assert.ok(n.full.realIRR<0);
});
test('no surrender return and no IRR; death ends premiums',()=>{
  const s=calc(p.MFB,{type:'surrender',year:5}),d=calc(p.MFB,{type:'death',year:5});assert.equal(s.full.benefits,0);assert.equal(s.full.irr,null);assert.equal(d.full.premiums,179500);assert.equal(d.full.benefits,190270);
});
test('irr known results and nonunique signs',()=>{
  const flow=[{t:0,kind:'premium',amount:100},{t:2,kind:'benefit',amount:121}];
  approx(M.irr(flow),.1);approx(M.metrics(flow,.02).realIRR,1.1/1.02-1);
  assert.equal(M.irr([...flow,{t:3,kind:'premium',amount:30}]),null);
});
test('inflation and difference compounding',()=>{approx(M.real(121,2,.1),100);approx(M.investDifference(100,2,3,.1),254.1);});
