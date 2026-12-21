// сколько тюбиков краски в среднем уходит: неудача добавляет +a к следующему шансу
const tries=(p,a)=>{let q=1,e=0,n=0;while(q>1e-9){n++;const c=Math.min(1,p+a*(n-1));e+=q;q*=1-c}return[e,n]};
const one=[.9,.75,.6,.45];const E=one.map(p=>tries(p,.1)[0]);console.log('кисть, тюбиков на ступень',E.map(x=>x.toFixed(2)).join(' '),'всего',E.reduce((a,b)=>a+b).toFixed(2));
for(const[n,a]of[[2,.2],[3,.3]])for(let L=0;L+n<=4;L++){const need=E.slice(L,L+n).reduce((x,y)=>x+y);let best;for(let p=.05;p<1;p+=.05){const[e,m]=tries(p,a),c=e*n;if(!best||Math.abs(c-need)<Math.abs(best[1]-need))best=[p,c,m]}console.log(`+${n} со ступени ${L}: нужно ${need.toFixed(2)}, шанс ${(best[0]*100).toFixed(0)} % даёт ${best[1].toFixed(2)}, гарантия на ${best[2]}-й`)}
// казино: ×2 при 48 %
console.log('RubUP: 5 удач подряд ×2',(.48**5*100).toFixed(1)+' %','после 10 прокрутов остаётся',(.96**10*100).toFixed(0)+' %')
