const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const code = fs.readFileSync('app/src/main/assets/app.js', 'utf8');
const storage = new Map();
function boot() {
  const nodes = new Map();
  const get = key => {
    if (!nodes.has(key)) {
      const classes = new Set(['hidden']);
      nodes.set(key, { value: '', innerHTML: '', textContent: '', classList: {
        add: c => classes.add(c), remove: c => classes.delete(c),
        contains: c => classes.has(c), toggle: (c, on) => on ? classes.add(c) : classes.delete(c)
      }});
    }
    return nodes.get(key);
  };
  const ctx = vm.createContext({
    t: (s,values={})=>Object.entries(values).reduce((text,[k,v])=>text.replaceAll('{'+k+'}',String(v)),s),
    translateMessage:s=>s,
    language:'zh',getDayNames:()=>['周一','周二','周三','周四','周五','周六','周日'],
    document: { querySelector: get, querySelectorAll: () => [], addEventListener: () => {} },
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v) },
    setTimeout: () => 0, setInterval: () => 0
  });
  vm.runInContext(code, ctx);
  ctx.window = ctx;
  vm.runInContext(fs.readFileSync('app/src/main/assets/enhancements.js','utf8'), ctx);
  vm.runInContext(fs.readFileSync('app/src/main/assets/calendar.js','utf8'), ctx);
  vm.runInContext(fs.readFileSync('app/src/main/assets/consecutive.js','utf8'), ctx);
  return { get, run: expr => vm.runInContext(expr, ctx) };
}
assert.equal(boot().run('state.courses.length'), 0);
storage.delete('schedule_reset_1_7_1');
storage.set('schedule_reset_1_2_0', 'done');
storage.set('schedule_courses', JSON.stringify([{id:1,name:'Old',day:0,start:1,end:2,weeks:'1-8'}]));
storage.set('schedule_semesterMonday', JSON.stringify('2026-09-07'));
const app = boot();
assert.equal(storage.get('schedule_courses'), '[]');
assert.equal(storage.get('schedule_semesterMonday'), JSON.stringify('2026-09-07'));
assert.match(app.get('#dayTabs').innerHTML, /周一/);
assert.match(app.get('#schedule').innerHTML, /period/);
assert.equal(app.run('state.courses.length'), 0);
app.get('#addBtn').onclick();
assert.equal(app.get('#modal').classList.contains('hidden'), false);
for (const [field, value] of Object.entries({ name:'测试课程', day:2, start:1, end:2, room:'A101', teacher:'老师', color:'blue' })) app.get('#'+field).value = value;
app.get('#courseForm').onsubmit({ preventDefault() {} });
assert.equal(app.run('state.courses.length'), 1);
const reopened = boot();
assert.equal(reopened.run('state.courses.length'), 1);
reopened.get('#settingsBtn').onclick();
assert.equal(reopened.get('#settingsModal').classList.contains('hidden'), false);
assert.match(reopened.get('#timeEditor').innerHTML, /08:00/);
console.log('PASS: first launch, schedule render, add course, persistence, settings open');
assert.equal(app.run("dayIndex(new Date(2026,8,6))"),6);
assert.equal(app.run("dayIndex(new Date(2026,8,8))"),1);
assert.equal(app.run("dayIndex(new Date(2026,8,12))"),5);
assert.match(app.get('#dayTabs').innerHTML,/周日/);
app.run("onCalendarDay(calendarRequestId,'permission',[])");
assert.match(app.get('#calendarStatus').textContent,/尚未授权/);
assert.equal(app.get('#holiday').classList.contains('hidden'),true);
app.run("onCalendarDay(calendarRequestId,'ok',['春节放假'])");
assert.match(app.get('#holiday').textContent,/放假/);
app.run("onCalendarDay(calendarRequestId-1,'ok',['旧日期'])");
assert.doesNotMatch(app.get('#holiday').textContent,/旧日期/);
app.run("onCalendarDay(calendarRequestId,'ok',[])");
assert.equal(app.get('#holiday').classList.contains('hidden'),true);
app.run("onCalendarDay(calendarRequestId,'unavailable',[])");
assert.match(app.get('#calendarStatus').textContent,/暂时无法读取/);
app.run("state.day=0;syncToday()");
assert.equal(app.run('state.day'),(new Date().getDay()+6)%7);
assert.equal(app.run("parseCourseText('高等数学\\n周日 第3-4节\\nB471\\n教师：杨老师').day"),6);
app.run("onPhotoText('课程：高等数学\\n周六 第3-4节\\n教室：B471\\n教师：杨老师','')");
app.get('#applyOcr').onclick();
assert.equal(app.get('#name').value,'高等数学');
assert.equal(app.get('#day').value,5);
assert.equal(app.get('#start').value,3);
assert.equal(app.get('#end').value,4);
app.get('#courseForm').onsubmit({preventDefault(){}});
assert.equal(app.run('state.courses.length'),2);
console.log('PASS: weekend dates, return to today, holidays, OCR review to saved course');
