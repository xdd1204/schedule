const weekText=(zh,en)=>language==='en'?en:zh;
const weekLabel=document.createElement('label');weekLabel.innerHTML='<span id="weeksLabel"></span><input id="courseWeeks" placeholder="1-16 / 1-16单周 / 1,3,5"><small id="weeksHelp"></small>';
$('#teacher').closest('label').after(weekLabel);
const semesterLabel=document.createElement('label');semesterLabel.innerHTML='<span id="semesterLabel"></span><input id="semesterMonday" type="date"><small id="semesterHelp"></small>';
$('#timeEditor').before(semesterLabel);
let semesterMonday=load('semesterMonday','');
const allCoursesSelect=document.createElement('select');allCoursesSelect.id='allCoursesSelect';$('#dayTabs').after(allCoursesSelect);allCoursesSelect.onchange=()=>{if(allCoursesSelect.value)openCourse(+allCoursesSelect.value);allCoursesSelect.value='';};
const originalLanguage=applyLanguage;applyLanguage=function(){originalLanguage();$('#weeksLabel').textContent=weekText('上课周次','Teaching weeks');$('#weeksHelp').textContent=weekText('留空表示每周；支持范围、逗号分隔和单双周。','Blank: every week. Examples: 1-16, 1,3,5, 1-16 odd, 1-16 even.');$('#courseWeeks').placeholder=weekText('1-16 / 1-16单周 / 1,3,5','1-16 / 1-16 odd / 1,3,5');$('#semesterLabel').textContent=weekText('第一周的周一日期','Monday of week 1');$('#semesterHelp').textContent=weekText('必须选择周一；保存后按手机日期计算当前教学周。','Select a Monday. The current teaching week follows the phone date.');};
const beforeWeekOpen=openCourse;openCourse=function(id){beforeWeekOpen(id);const viewed=WeekRules.weekNumber(semesterMonday,viewDate());$('#courseWeeks').value=state.courses.find(c=>c.id===id)?.weeks||(!id&&weekShift&&viewed>0?String(viewed):'');validateSingleConflict();};
const beforeSettings=openSettings;openSettings=function(){beforeSettings();$('#semesterMonday').value=semesterMonday;};$('#settingsBtn').onclick=()=>openSettings();
const beforeSaveSettings=$('#saveTimes').onclick;$('#saveTimes').onclick=()=>{const value=$('#semesterMonday').value;if(value&&WeekRules.weekNumber(value)===null){toast(weekText('请选择有效的周一日期','Select a valid Monday'));return;}try{localStorage.setItem('schedule_semesterMonday',JSON.stringify(value));semesterMonday=value;}catch{toast(weekText('保存失败','Save failed'));return;}beforeSaveSettings();};
const timeOverlap=overlaps;overlaps=(a,b)=>timeOverlap(a,b)&&WeekRules.weeksOverlap(a.weeks,b.weeks);
$('#prevWeek').onclick=()=>{weekShift--;render()};
$('#nextWeek').onclick=()=>{weekShift++;render()};
$('#goToday').onclick=()=>{weekShift=0;overview=false;state.day=dayIndex();render()};
$('#toggleWeek').onclick=()=>{overview=!overview;render()};
function renderOverview(){
 const grid=document.createElement('div');
 grid.className='weekGrid';
 for(let p=1;p<=11;p++){
  const stamp=document.createElement('div');
  stamp.className='stamp';
  stamp.innerHTML='<b>'+p+'</b><br>'+esc(state.times[p-1][0]);
  stamp.style.gridArea=p+' / 1';
  grid.appendChild(stamp);
  DAYS.forEach((day,i)=>{
   const list=state.courses.filter(c=>c.day===i && c.start===p);
   if(!list.length && state.courses.some(c=>c.day===i && c.start<p && c.end>=p))return;
   const cell=document.createElement('button');
   cell.style.gridArea=p+' / '+(i+2)+' / span '+(list.length?Math.max(...list.map(c=>c.end))-p+1:1);
   cell.className=list.length?'filled '+list[0].color:'vacant';
   cell.setAttribute('aria-label',day+' '+p+' '+list.map(c=>c.name).join(' '));
   cell.innerHTML=list.map(c=>esc(c.name)+'<small>'+esc(c.room)+'</small>').join('<hr>')||'＋';
   cell.onclick=()=>{
    state.day=i;
    if(list.length>1){allCoursesSelect.focus();toast(weekText('请从全部课程中选择','Choose from all courses'));return}
    if(list.length){openCourse(list[0].id);return}
    openCourse();$('#start').value=$('#end').value=p;updateConsecutive();validateSingleConflict();
   };
   grid.appendChild(cell);
  });
 }
 $('#schedule').innerHTML='';
 $('#schedule').appendChild(grid);
}
const beforeWeekRender=render;render=function(){
 const all=state.courses,w=WeekRules.weekNumber(semesterMonday,viewDate());
 try{if(w!==null)state.courses=all.filter(c=>{try{const list=WeekRules.parseWeeks(c.weeks);return w>=1&&(!list||list.includes(w));}catch{return true;}});beforeWeekRender();
 $('#prevWeek').textContent=weekText('‹ 上周','‹ Prev');
 $('#nextWeek').textContent=weekText('下周 ›','Next ›');
 $('#goToday').textContent=weekText('今天','Today');
 $('#toggleWeek').textContent=overview?weekText('单日','Day'):weekText('整周','Week');
 document.body.classList.toggle('overview',overview);
 if(overview){
  const fmt=d=>(d.getMonth()+1)+'/'+d.getDate();
  $('#dateText').textContent=viewDate(0).getFullYear()+' · '+fmt(viewDate(0))+' – '+fmt(viewDate(6));
  renderOverview();
 }}
 finally{state.courses=all;}
 $('#dateText').textContent+=' · '+(w===null?weekText('未设置第一周','Week 1 not set'):w<1?weekText('尚未开学','Before semester'):weekText('第 '+w+' 周','Week '+w));
 allCoursesSelect.innerHTML='<option value="">'+weekText('管理全部课程（含非本周课程）','Manage all courses (including other weeks)')+'</option>'+all.map(c=>`<option value="${c.id}">${esc(c.name)} · ${DAYS[c.day]} · ${esc(c.weeks)||weekText('每周','Every week')}</option>`).join('');
};
$('#courseForm').onsubmit=e=>{e.preventDefault();const weeks=$('#courseWeeks').value.trim();try{WeekRules.parseWeeks(weeks);}catch{toast(weekText('周次格式无效，请填写如1-16或1-16单周','Invalid weeks; use 1-16 or 1-16单周'));return;}
 const c={id:+$('#courseId').value||Date.now(),name:$('#name').value.trim(),day:+$('#day').value,start:+$('#start').value,end:+$('#end').value,teacher:$('#teacher').value.trim(),room:$('#room').value.trim(),color:$('#color').value,weeks};
 if(!c.name||$('#day').value===''||c.start<1||c.end<c.start||c.end>11)return;
 if(!validateSingleConflict())return;
 const old=state.courses;state.courses=old.some(x=>x.id===c.id)?old.map(x=>x.id===c.id?c:x):[...old,c];try{save();}catch{state.courses=old;toast(weekText('保存失败','Save failed'));return;}
 closeCourse();state.day=c.day;render();toast(t('课程已保存'));
};
$('#courseWeeks').addEventListener('input',validateSingleConflict);
const beforeReason=conflictReason;conflictReason=(a,b,source)=>beforeReason(a,b,source)+weekText('（上课周次有重叠）',' (Teaching weeks overlap)');
render();


