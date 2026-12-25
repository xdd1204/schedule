function dayIndex(date = new Date()) { return (date.getDay()+6)%7; }
let weekShift=0, overview=false;
function viewDate(day=state.day){
  const d=new Date();
  d.setHours(12,0,0,0);
  d.setDate(d.getDate()+7*weekShift+day-dayIndex(d));
  return d;
}
renderTabs = function() {
  const today = viewDate();
  $('#dateText').textContent = today.toLocaleDateString(language==='en'?'en-US':'zh-CN',{year:'numeric',month:'long',day:'numeric'})+' '+DAYS[dayIndex(today)];
  $('#dayTabs').innerHTML = DAYS.map((d,i)=>{
    const date = new Date(today); date.setDate(today.getDate()+i-dayIndex(today));
    return `<button class="day ${i===state.day?'active':''}" data-day="${i}">${d}<span>${!weekShift && i===dayIndex()?t('今天'):(date.getMonth()+1)+'/'+date.getDate()}</span></button>`;
  }).join('');
  document.querySelectorAll('.day').forEach(b=>b.onclick=()=>{overview=false;state.day=+b.dataset.day;render()});
  if(window.refreshPhoneCalendar) window.refreshPhoneCalendar();
};
render = function() {
  renderTabs();
  let html = '';
  for (let p=1;p<=11;p++) {
    if (p===5 || p===9) html += `<div class="break">${p===5?t('午休'):t('晚休')}</div>`;
    const c = state.courses.find(x=>x.day===state.day&&x.start===p);
    if (state.courses.some(x=>x.day===state.day&&x.start<p&&x.end>=p)) continue;
    const end = c ? c.end : p;
    html += `<section class="period compact"><div class="time"><b>${p===end?p:p+'–'+end}</b><span>${state.times[p-1][0]}</span><span>${state.times[end-1][1]}</span></div>`;
    html += c ? `<article class="slot course ${c.color}" data-id="${c.id}"><h3>${esc(c.name)}</h3><p>${esc(c.room)||t('教室待定')}</p><p>${esc(c.teacher)||t('教师待定')} · ${t('第 {n} 节',{n:p===end?p:p+'–'+end})}</p></article>` : `<button class="slot empty" data-period="${p}">＋ ${t(t('添加课程'))}</button>`;
    html += '</section>';
  }
  $('#schedule').innerHTML = html;
  document.querySelectorAll('.course').forEach(e=>e.onclick=()=>openCourse(+e.dataset.id));
  document.querySelectorAll('[data-period]').forEach(e=>e.onclick=()=>{openCourse();$('#start').value=e.dataset.period;$('#end').value=e.dataset.period;if(typeof updateConsecutive==='function')updateConsecutive();if(typeof validateSingleConflict==='function')validateSingleConflict()});
};
function syncToday() { weekShift=0;overview=false; state.day=dayIndex();render(); }
window.syncToday = syncToday;
document.addEventListener('visibilitychange',()=>{if(!document.hidden && calendarDay!==new Date().toDateString())syncToday()});
let calendarDay = new Date().toDateString();
setInterval(()=>{const now=new Date().toDateString();if(now!==calendarDay){calendarDay=now;syncToday()}},30000);

// OCR never saves automatically; the user reviews one course before committing.
function parseCourseText(text) {
  const lines = text.split(/\n/).map(s=>s.trim()).filter(Boolean);
  const day = text.match(/(?:周|星期|礼拜)([一二三四五六日天])/);
  const period = text.match(/第?\s*(\d{1,2})\s*(?:[-—–~～至]\s*(\d{1,2}))?\s*节/);
  const room = text.match(/(?:教室|地点)\s*[:：]\s*([^\n]+)/) || text.match(/\b[A-Za-z]\d{3,5}\b|[A-Za-z]阶[一二三四五六七八九十]/);
  const teacher = text.match(/(?:教师|老师|任课教师)\s*[:：]\s*([^\n]+)/);
  const named = text.match(/(?:课程名称|课程)\s*[:：]\s*([^\n]+)/);
  const name = named ? named[1] : lines.find(s=>!/(?:周|星期|礼拜)[一二三四五六日天]|\d\s*节|教室|地点|教师|老师|课程表|^\d|^[A-Za-z]\d{3,5}$|^[A-Za-z]阶/.test(s));
  const result = {name:name||'',room:room?(room[1]||room[0]):'',teacher:teacher?teacher[1]:''};
  if(day) result.day='一二三四五六日'.indexOf(day[1].replace('天','日'));
  if(period && +period[1]>=1 && +(period[2]||period[1])<=11 && +(period[2]||period[1])>=+period[1]) {result.start=+period[1];result.end=+(period[2]||period[1]);}
  return result;
}
$('#scanBtn').onclick=()=>{
  if(!window.PhotoScanner) {toast(t('请在安卓 App 中使用照片识别'));return;}
  $('#scanBtn').disabled=true;$('#scanBtn').textContent=t('正在打开图片…');
  window.PhotoScanner.choosePhoto();
};
window.onPhotoText = function(text,error) {
  $('#scanBtn').disabled=false;$('#scanBtn').textContent=language==='en'?'Choose screenshot · AI recognition':'选择课表截图 · AI识别';
  $('#ocrReview').classList.remove('hidden');
  $('#ocrStatus').textContent=t(error)||t('已收到文字，请保留一门课程的文字，点击填入后核对。');
  if(!error) $('#ocrText').value=text;
};
$('#pasteOcr').onclick=()=>{
  if(window.PhotoScanner)window.PhotoScanner.pasteText();
  else toast(t('请长按文字框粘贴识别结果'));
};
$('#applyOcr').onclick=()=>{
  const result=parseCourseText($('#ocrText').value);
  for(const field of ['name','room','teacher']) $('#'+field).value=result[field];
  // Missing fields require an explicit selection instead of guessing a weekday.
  $('#day').value=result.day===undefined?'':result.day;
  $('#start').value=result.start===undefined?'':result.start;
  $('#end').value=result.end===undefined?'':result.end;
  $('#ocrStatus').textContent=t('已填入；未识别的星期、节次及其他内容请手动补全后保存。');
};
for (const id of ['day','start','end']) $('#'+id).required=true;
syncToday();
window.resumeSchedule=()=>{if(calendarDay!==new Date().toDateString()){calendarDay=new Date().toDateString();syncToday()}};


