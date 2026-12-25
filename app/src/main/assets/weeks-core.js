(function(root){
function parseWeeks(value){
 let s=String(value||'').normalize('NFKC').replace(/odd/gi,'单').replace(/even/gi,'双').replace(/weeks?/gi,'周').replace(/\s/g,'');if(!s)return null;
 const parity=s.includes('单')?1:s.includes('双')?0:null;
 s=s.replace(/[()第周单双]/g,'').replace(/[，、]/g,',').replace(/[~～至—–]/g,'-');
 if(!/^\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*$/.test(s))throw Error('invalid weeks');
 const ranges=s.split(',').map(part=>{const [a,b=a]=part.split('-').map(Number);if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<1||a>b)throw Error('invalid weeks');return [a,b];});
 const first=(a)=>parity===null||a%2===parity?a:a+1;
 if(!ranges.some(([a,b])=>first(a)<=b))throw Error('empty weeks');
 return {ranges,parity,includes:n=>(parity===null||n%2===parity)&&ranges.some(([a,b])=>n>=a&&n<=b)};
}
function weekNumber(monday,date=new Date()){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(monday||''))return null;
 const [y,m,d]=monday.split('-').map(Number),epoch=Date.UTC(y,m-1,d),check=new Date(epoch);
 if(check.getUTCFullYear()!==y||check.getUTCMonth()!==m-1||check.getUTCDate()!==d||check.getUTCDay()!==1)return null;
 return Math.floor((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-epoch)/604800000)+1;
}
function weeksOverlap(a,b){try{const x=parseWeeks(a),y=parseWeeks(b);if(!x||!y)return true;if(x.parity!==null&&y.parity!==null&&x.parity!==y.parity)return false;const parity=x.parity??y.parity;return x.ranges.some(([a,b])=>y.ranges.some(([c,d])=>{let first=Math.max(a,c);if(parity!==null&&first%2!==parity)first++;return first<=Math.min(b,d);}));}catch{return true;}}
root.WeekRules={parseWeeks,weekNumber,weeksOverlap};if(typeof module!=='undefined')module.exports=root.WeekRules;
})(typeof window==='undefined'?globalThis:window);
