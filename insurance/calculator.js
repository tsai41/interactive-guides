// Cashflow engine: no browser dependencies, networking or storage.
const InsuranceMath = (() => {
  const sum = a => a.reduce((x,y)=>x+y,0);
  const real = (amount,t,inflation) => amount / (1+inflation)**t;
  const total = (events,kind) => sum(events.filter(e=>e.kind===kind).map(e=>e.amount));
  function irr(events) {
    const net = new Map();
    for (const e of events) net.set(e.t,(net.get(e.t)||0)+(e.kind==='premium'?-e.amount:e.amount));
    const cf = [...net].sort((a,b)=>a[0]-b[0]).filter(([,v])=>v!==0);
    if (cf.length<2 || cf.slice(1).filter(([,v],i)=>Math.sign(v)!==Math.sign(cf[i][1])).length!==1) return null;
    const f = x => {
      const m = Math.max(...cf.map(([t])=>-t*x));
      return sum(cf.map(([t,v])=>v*Math.exp(-t*x-m)));
    };
    let lo=-1,hi=1;
    while(Math.sign(f(lo))===Math.sign(f(hi)) && hi<512) {lo*=2;hi*=2;}
    if(Math.sign(f(lo))===Math.sign(f(hi))) return null;
    for(let i=0;i<100;i++){const mid=(lo+hi)/2;if(f(mid)===0){lo=hi=mid;break;}if(Math.sign(f(mid))===Math.sign(f(lo)))lo=mid;else hi=mid;}
    const r=Math.expm1((lo+hi)/2);
    return Number.isFinite(r)&&r>-1?r:null;
  }
  function metrics(events,inflation) {
    const premiums=total(events,'premium'), benefits=total(events,'benefit');
    const rp=sum(events.filter(e=>e.kind==='premium').map(e=>real(e.amount,e.t,inflation)));
    const rb=sum(events.filter(e=>e.kind==='benefit').map(e=>real(e.amount,e.t,inflation)));
    const r=irr(events);
    return {premiums,benefits,net:benefits-premiums,multiple:premiums?benefits/premiums:null,irr:r,realIRR:r===null?null:(1+r)/(1+inflation)-1,realPremiums:rp,realBenefits:rb,realNet:rb-rp,realMultiple:rp?rb/rp:null};
  }
  function annualPremium(product,age,term,cover) {
    const rate=product.rates[term]?.[age-18];
    if(!Number.isInteger(age)||!Number.isInteger(cover)||cover<50||cover>product.maxCover||!rate) throw Error('投保參數超出本工具的成人費率表範圍');
    return rate*cover;
  }
  // year is a policy year; model claim/death just before its end.
  // waiting scenario uses day 60; never implies subsequent cancer eligibility.
  function scenario(product,{age,term,cover,premium,inflation,year,type}) {
    const horizon=product.endAge-age, face=cover*10000;
    if(!Number.isInteger(year)||year<1||year>horizon||!(premium>0)||inflation<=-1)throw Error('無效試算條件');
    const n=Math.min(term,year), t=year-1/365, severe=['severe','special'].includes(type);
    const waiting=type==='waiting', terminal=['none','death','surrender'].includes(type);
    const time=waiting?60/365:type==='none'?horizon:t;
    const count=type==='none'?term:waiting?1:n;
    let claim=0, bonus=0;
    if(type==='mild')claim=year===1?premium*1.06:face*.1;
    if(severe){claim=year===1?premium*1.06:product.severeFloor?Math.max(face,premium*n*1.06):face;
      if(type==='special')bonus=face*Math.min(5,Math.max(0,year-1))*.1;}
    const waived=severe&&year>=product.waiverFrom&&year<term;
    const paidCount=terminal?count:waived?count:term;
    const payments=k=>Array.from({length:k},(_,i)=>({t:i,amount:premium,kind:'premium',label:'標準年繳保費'}));
    const payouts=[];
    if(claim)payouts.push({t:time,amount:claim,kind:'benefit',label:'癌症一次金'});
    if(bonus)payouts.push({t:time,amount:bonus,kind:'benefit',label:'特定重度加成'});
    // At maturity scheduled base; after waiver CIB actual-year definition merits written confirmation.
    const grossReturn=type==='death'?premium*count*1.06:premium*term*1.06;
    const returnAmount=type==='surrender'?0:Math.max(0,grossReturn-claim-bonus);
    // Surrender at year-end excludes negligible unearned-premium refund; no surrender value.
    const refundTime=type==='death'||type==='surrender'?time:horizon;
    const refund=returnAmount? [{t:refundTime,amount:returnAmount,kind:'benefit',label:type==='death'?'身故金':'滿期／祝壽金'}]:[];
    const first=[...payments(count),...payouts,...(terminal?refund:[])];
    const full=[...payments(paidCount),...payouts,...refund].sort((a,b)=>a.t-b.t);
    return {time,claim:claim+bonus,returnAmount,waived,waivedPremium:waived?(term-count)*premium:0,first:metrics(first,inflation),full:metrics(full,inflation),events:full,realClaim:real(claim+bonus,time,inflation),realRefund:real(returnAmount,refundTime,inflation),
      refundUncertain:product.severeFloor&&waived&&returnAmount>0, lowerRefund:Math.max(0,premium*count*1.06-claim-bonus)};
  }
  function investDifference(difference,term,horizon,rate) {
    return sum(Array.from({length:Math.min(term,horizon)},(_,i)=>difference*(1+rate)**(horizon-i)));
  }
  return {real,irr,metrics,annualPremium,scenario,investDifference};
})();
if(typeof module!=='undefined')module.exports=InsuranceMath;
