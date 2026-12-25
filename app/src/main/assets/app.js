const DAYS=getDayNames();
const DEFAULT_TIMES=[['08:00','08:45'],['08:55','09:40'],['10:10','10:55'],['11:05','11:50'],['14:00','14:45'],['14:55','15:40'],['16:00','16:45'],['16:55','17:40'],['19:00','19:45'],['19:55','20:40'],['20:50','21:35']];
const DEFAULT_COURSES=[];
const COURSE_COLORS=['indigo','rose','green','amber','blue'];
let colorBag=[];
function nextCourseColor() {
  if(!colorBag.length) {
    colorBag=COURSE_COLORS.slice();
    for(let i=colorBag.length-1;i>0;i--) {const j=Math.floor(Math.random()*(i+1));[colorBag[i],colorBag[j]]=[colorBag[j],colorBag[i]];}
  }
  return colorBag.pop();
}
const $=s=>document.querySelector(s); const clone=x=>JSON.parse(JSON.stringify(x));
let state={day:(new Date().getDay()+6)%7,times:load('times',DEFAULT_TIMES),courses:loadCourses()};
// Clear pre-1.7.1 courses before the first render. Keep timetable settings.
function loadCourses() {
  try {
    const resetKey = 'schedule_reset_1_7_1';
    if (localStorage.getItem(resetKey) !== 'done') {
      localStorage.setItem('schedule_courses', '[]');
      localStorage.setItem(resetKey, 'done');
      return [];
    }
    return load('courses', DEFAULT_COURSES);
  } catch (error) {
    console.warn('Cannot access course storage', error);
    return [];
  }
}
function load(k,d){try{let v=localStorage.getItem('schedule_'+k);return v?JSON.parse(v):clone(d)}catch(e){return clone(d)}}
function save(){localStorage.setItem('schedule_courses',JSON.stringify(state.courses));localStorage.setItem('schedule_times',JSON.stringify(state.times))}
function toast(t){const e=$('#toast');e.textContent=window.translateMessage(t);e.classList.add('show');setTimeout(()=>e.classList.remove('show'),1500)}
function esc(v){return String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function setupOptions(){ $('#day').innerHTML=DAYS.map((d,i)=>`<option value="${i}">${d}</option>`).join('');const opts=Array.from({length:11},(_,i)=>`<option value="${i+1}">${t('第 {n} 节',{n:i+1})}</option>`).join('');$('#start').innerHTML=opts;$('#end').innerHTML=opts}
function openCourse(id){const c=state.courses.find(x=>x.id===id);$('#modalTitle').textContent=c?t('编辑课程'):t('添加课程');$('#courseId').value=c?c.id:'';$('#name').value=c?c.name:'';$('#day').value=c?c.day:state.day;$('#start').value=c?c.start:1;$('#end').value=c?c.end:2;$('#room').value=c?c.room:'';$('#teacher').value=c?c.teacher:'';$('#color').value=c?c.color:'indigo';$('#deleteBtn').classList.toggle('hidden',!c);$('#modal').classList.remove('hidden')}
function closeCourse(){$('#modal').classList.add('hidden')}
$('#courseForm').onsubmit=e=>{e.preventDefault();let c={id:+$('#courseId').value||Date.now(),name:$('#name').value.trim(),day:+$('#day').value,start:+$('#start').value,end:+$('#end').value,room:$('#room').value.trim(),teacher:$('#teacher').value.trim(),color:$('#color').value};if(c.end<c.start)return toast(t('结束节次不能早于开始节次'));const conflict=state.courses.some(x=>x.id!==c.id&&x.day===c.day&&c.start<=x.end&&c.end>=x.start);if(conflict)return toast(t('该时间已有课程'));const i=state.courses.findIndex(x=>x.id===c.id);if(i>=0)state.courses[i]=c;else state.courses.push(c);save();closeCourse();state.day=c.day;render();toast(t('课程已保存'))};
$('#deleteBtn').onclick=()=>{const id=+$('#courseId').value;state.courses=state.courses.filter(x=>x.id!==id);save();closeCourse();render();toast(t('课程已删除'))};
function openSettings(){$('#timeEditor').innerHTML=state.times.map((t,i)=>`<div class="time-row"><b>${i+1}</b><input type="time" value="${t[0]}" data-i="${i}" data-k="0"><input type="time" value="${t[1]}" data-i="${i}" data-k="1"></div>`).join('');$('#settingsModal').classList.remove('hidden')}
$('#saveTimes').onclick=()=>{document.querySelectorAll('#timeEditor input').forEach(e=>state.times[+e.dataset.i][+e.dataset.k]=e.value);save();$('#settingsModal').classList.add('hidden');render();toast(t('时间已保存'))};
$('#resetBtn').onclick=()=>{
  if(!window.confirm(t('这将删除本课表中的全部课程，是否继续？')))return;
  const previous=state.courses;
  try {localStorage.setItem('schedule_courses','[]');state.courses=[];}
  catch(e){state.courses=previous;toast(t('保存失败，请检查手机存储空间。'));return;}
  $('#settingsModal').classList.add('hidden');render();toast(t('课表已删除'));
};
$('#addBtn').onclick=()=>openCourse();$('#closeBtn').onclick=closeCourse;$('#settingsBtn').onclick=openSettings;$('#settingsClose').onclick=()=>$('#settingsModal').classList.add('hidden');document.querySelectorAll('.modal').forEach(m=>m.onclick=e=>{if(e.target===m)m.classList.add('hidden')});setupOptions();
