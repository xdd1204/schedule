const {chromium}=require('C:/Users/xianming/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {suggestCourses}=require('../app/src/main/assets/table-parser');
const assert=require('node:assert/strict');
const line=(text,x,y)=>({text,x,y,left:x-20,top:y-10,width:40,height:20});
const fixture=[line('周一',150,50),line('周二',270,50),line('周三',390,50),
 ...Array.from({length:11},(_,i)=>line(String(i+1),30,120+i*100)),
 line('数学',150,110),line('B471',150,140),line('杨老师',150,170),
 line('英语',270,310),line('B261',270,340),line('周老师',270,370)];
const candidates=suggestCourses(fixture);
assert.equal(candidates.length,2);
assert.deepEqual(candidates.map(c=>[c.name,c.day,c.start,c.end]),[['数学',0,1,2],['英语',1,3,4]]);
assert.equal(suggestCourses([line('数学',100,100)]).length,0);
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const page=await browser.newPage({viewport:{width:393,height:852}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(require('url').pathToFileURL(require('path').resolve('app/src/main/assets/index.html')).href);
 await page.locator('#addBtn').click();
 await page.evaluate(lines=>{
   window.onRecognitionStarted();window.onRecognitionProgress(1,4);
   window.onDetailedRecognition({text:'数学\nB471\n杨老师\n英语\nB261\n周老师',lines,partial:false});
 },fixture);
 assert.equal(await page.locator('#scanBtn').isEnabled(),true);
 assert.equal(await page.locator('.import-row').count(),2);
 await page.locator('#saveImport').click();
 assert.equal(await page.evaluate(()=>state.courses.length),2);
 await page.reload();
 assert.equal(await page.evaluate(()=>state.courses.length),2);
 await page.evaluate(c=>showImport(c),candidates);
 await page.locator('#saveImport').click();
 assert.match(await page.locator('#importError').textContent(),/冲突/);
 assert.equal(await page.evaluate(()=>state.courses.length),2);
 await page.locator('#closeImport').click();
 await page.evaluate(()=>window.onScheduleRecognized('课程：物理\n周日 第5-6节\nB111',[]));
 assert.equal(await page.locator('#name').inputValue(),'物理');
 assert.equal(await page.locator('#day').inputValue(),'6');
 await page.locator('#courseForm button[type=submit]').click();
 assert.equal(await page.evaluate(()=>state.courses.length),3);
 await page.locator('#settingsBtn').click();await page.locator('#language').selectOption('en');await page.locator('#settingsClose').click();
 await page.evaluate(c=>showImport(c),candidates);
 assert.match(await page.locator('#saveImport').textContent(),/Save selected/);
 await page.screenshot({path:'preview-1.3.0-import.png',fullPage:true});
 assert.deepEqual(errors,[]);
 await browser.close();
 console.log('PASS layout suggestions, batch save, persistence, conflict safety, single-course fallback, English review');
})().catch(e=>{console.error(e);process.exit(1)});
