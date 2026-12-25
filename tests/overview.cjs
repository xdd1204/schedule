const assert=require('node:assert/strict');
const {chromium}=require('C:/Users/xianming/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(3500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.clock.setFixedTime(new Date(2026,8,7,9));
 await p.goto(require('url').pathToFileURL(require('path').resolve('app/src/main/assets/index.html')).href);
 await p.evaluate(()=>{
 localStorage.schedule_semesterMonday=JSON.stringify('2026-09-07');
 localStorage.schedule_courses=JSON.stringify(['构造地质学','岩体力学','工程地质学','研究生英语','遥感原理','学术交流','地质统计学'].map((name,i)=>({id:i+1,day:i%5,start:[1,3,5,1,7,9,1][i],end:[2,4,6,2,8,11,2][i],name,teacher:'',room:'B40'+i,weeks:i===0?'1-16单周':i===5?'1-16双周':'',color:['indigo','green','rose','blue','amber'][i%5]})));
 });
 await p.reload();
 await p.click('#toggleWeek');
 assert.equal(await p.locator('.filled').count(),6);
 await p.screenshot({path:'build/week.png',fullPage:true});
 await p.click('#nextWeek');
 assert.match(await p.innerText('#dateText'),/第 2 周/);
 assert.doesNotMatch(await p.innerText('#schedule'),/构造地质学/);
 assert.match(await p.innerText('#schedule'),/学术交流/);
 assert.equal(await p.evaluate(()=>selectedCalendarDate().getDate()),14);
 await p.click('.vacant');await p.fill('#name','测试课');await p.click('#courseForm button[type=submit]');
 assert.match(await p.innerText('#schedule'),/测试课/);
 await p.click('#goToday');assert.match(await p.innerText('#schedule'),/构造地质学/);
 await p.setViewportSize({width:320,height:700});await p.click('#toggleWeek');
 assert.ok(await p.evaluate(()=>document.body.scrollWidth<=320));
 assert.deepEqual(errors,[]);console.log('PASS weekly view');
 }finally{await browser.close()}
})();
