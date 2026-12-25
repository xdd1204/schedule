window.onRecognitionStarted=()=>{
  $('#scanBtn').disabled=true;$('#scanBtn').textContent=t('正在识别课表…');
  $('#ocrStatus').textContent=language==='en'
    ?'Recognising the timetable. The first run often takes 30–90 seconds, keep the network on.'
    :'正在识别课表…首次通常需要 30–90 秒，请保持网络畅通。';
};
window.onRecognitionProgress=(done,total)=>{
  $('#ocrStatus').textContent=t('正在分区复识：{done}/{total}',{done:done+1,total});
  $('#scanBtn').textContent=t('正在分区复识：{done}/{total}',{done:done+1,total});
};
window.onDetailedRecognition=result=>{
  const lines=dedupeLines(result.lines||[]);
  const text=lines.map(l=>l.text).join('\n')||result.text||'';
  onScheduleRecognized(text,lines);
  if(result.partial) {
    $('#ocrStatus').textContent=t('部分区域复识未完成，已保留整图识别结果，请核对原始文字。');
    $('#importError').textContent=t('部分区域复识未完成，已保留整图识别结果，请核对原始文字。');
  }
};
// Use the same field parser for text imports and full-photo fallbacks.
parseCourseText=text=>parseCourseFields(text);
window.onScheduleRecognized=(text,lines)=>{
  onPhotoText(text,text.trim()?'':'未识别到文字，请使用清晰截图。');
  if(!text.trim())return;
  const suggestions=suggestCourses(lines);
  if(suggestions.length){showImport(suggestions);return;}
  // A whole-table failure must never silently become one giant course title.
  if((text.match(/星期|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday/g)||[]).length>=2){
    $('#ocrStatus').textContent=language==='en'?'Table layout could not be determined. Crop one course with its weekday and period labels, then retry.':'未能确定课表结构，未自动填入课程。请保留星期和节次，裁剪一门课后重试。';
    return;
  }
  // No reliable grid: keep the raw text and offer a single editable suggestion.
  $('#applyOcr').click();
  $('#ocrStatus').textContent=t('已识别文字并填入表单。未找到完整表格，请核对课程名称、星期和节次。');
};

// A field the user must actually look at: the model flagged it, or a value is missing.
function rowNeedsReview(c){
  return (c.warnings||[]).length>0 || !c.name
    || !Number.isInteger(c.day) || !Number.isInteger(c.start) || !Number.isInteger(c.end);
}
function dayLabel(value){
  return Number.isInteger(value)&&DAYS[value]?DAYS[value]:(language==='en'?'Day?':'星期待定');
}
function periodLabel(start,end){
  return Number.isInteger(start)&&Number.isInteger(end)
    ? start+'-'+end+(language==='en'?'':'节')
    : (language==='en'?'Period?':'节次待定');
}
function rowMeta(c){return dayLabel(c.day)+' · '+periodLabel(c.start,c.end);}
// Collapse the noisy rows; expand only what needs a decision.
function setRowExpanded(row,expanded){
  row.dataset.expanded=expanded?'1':'0';
  const body=row.querySelector('.row-body');
  const toggle=row.querySelector('.row-toggle');
  if(body)body.classList.toggle('hidden',!expanded);
  if(toggle)toggle.textContent=language==='en'?(expanded?'Collapse':'Review'):(expanded?'收起':'核对');
}
function syncRowSummary(row){
  const title=row.querySelector('.row-title'),meta=row.querySelector('.row-meta');
  const nameInput=row.querySelector('.course-name');
  const daySel=row.querySelector('.course-day'),startSel=row.querySelector('.course-start'),endSel=row.querySelector('.course-end');
  if(title&&nameInput)title.textContent=nameInput.value.trim()||(language==='en'?'Unnamed':'课程名待确认');
  if(meta&&daySel&&startSel&&endSel){
    const day=daySel.value===''?null:+daySel.value;
    const start=startSel.value===''?null:+startSel.value;
    const end=endSel.value===''?null:+endSel.value;
    meta.textContent=(Number.isInteger(day)&&DAYS[day]?DAYS[day]:dayLabel(null))+' · '+periodLabel(start,end);
  }
}
function showImport(courses) {
  $('#importError').textContent='';
  const periods=value=>'<option value="">'+t('请选择')+'</option>'+Array.from({length:11},(_,i)=>`<option value="${i+1}" ${value===i+1?'selected':''}>${i+1}</option>`).join('');
  $('#importRows').innerHTML=courses.map((c,i)=>{
    const review=rowNeedsReview(c);
    return `<div class="import-row ${review?'needs-review':'is-clean'}" data-color="${nextCourseColor()}" data-expanded="${review?'1':'0'}" data-review="${review?'1':'0'}">
    <div class="row-summary">
      <input class="include" type="checkbox" checked aria-label="${t('导入课程')} ${i+1}">
      <span class="row-state ${review?'is-bad':'is-ok'}" aria-hidden="true"></span>
      <span class="row-text"><span class="row-title">${esc(c.name||'')||(language==='en'?'Unnamed':'课程名待确认')}</span><span class="row-meta">${esc(rowMeta(c))}</span></span>
      <button type="button" class="row-toggle">${language==='en'?(review?'Review':'Details'):(review?'收起':'核对')}</button>
    </div>
    <div class="row-body${review?'':' hidden'}">
    <label>${t('课程名称')}<input class="course-name" value="${esc(c.name||'')}"></label>
    <label>${t('星期')}<select class="course-day"><option value="">${t('请选择')}</option>${DAYS.map((d,j)=>`<option value="${j}" ${j===c.day?'selected':''}>${d}</option>`).join('')}</select></label>
    <div class="two"><label>${t('开始节次')}<select class="course-start">${periods(c.start)}</select></label><label>${t('结束节次')}<select class="course-end">${periods(c.end)}</select></label></div>
    <div class="two"><label>${t('教室')}<input class="course-room" value="${esc(c.room||'')}"></label><label>${t('教师')}<input class="course-teacher" value="${esc(c.teacher||'')}"></label></div>
    <label>${language==='en'?'Teaching weeks':'上课周次'}<input class="course-weeks" value="${esc(c.weeks||'')}" placeholder="1-16 / 1-16单周"></label>
    ${(c.warnings||[]).length?`<p class="review-note">${t('请核对：')}${c.warnings.map(w=>esc(t(w))).join(' · ')}</p>`:''}
    <details><summary>${t('原始文字')}</summary><pre>${esc(c.source||'')}</pre></details>
    <p class="conflict-message hidden" role="alert"></p>
    </div>
  </div>`}).join('');
  const clean=courses.filter(c=>!rowNeedsReview(c)).length;
  const dirty=courses.length-clean;
  $('#modal').classList.add('hidden');
  $('#importModal').classList.remove('hidden');
  validateImport();
}
$('#closeImport').onclick=()=>{$('#importModal').classList.add('hidden');$('#modal').classList.remove('hidden')};
// Toggle a single row without disturbing the others.
$('#importRows').addEventListener('click',event=>{
  const toggle=event.target.closest('.row-toggle');
  if(!toggle)return;
  const row=toggle.closest('.import-row');
  setRowExpanded(row,row.dataset.expanded!=='1');
});
function validateImport() {
  const entries=[];const rows=Array.from(document.querySelectorAll('.import-row'));
  rows.forEach((row,index)=>{
    row.classList.remove('has-conflict');
    row.querySelector('.conflict-message').classList.add('hidden');
    row.querySelector('.conflict-message').textContent='';
    markConflictFields(Array.from(row.querySelectorAll('input,select')),false);
    if(!row.querySelector('.include').checked)return;
    const field=name=>row.querySelector('.course-'+name).value;
    const course={id:Date.now()+index,name:field('name').trim(),day:+field('day'),start:+field('start'),end:+field('end'),room:field('room').trim(),teacher:field('teacher').trim(),color:row.dataset.color};
    course.weeks=field('weeks').trim();
    const entry={row,course,messages:[]};entries.push(entry);
    try{WeekRules.parseWeeks(course.weeks);}catch{entry.invalid=true;entry.messages.push(language==='en'?'Invalid teaching weeks':'上课周次格式无效');markConflictFields([row.querySelector('.course-weeks')],true);return;}
    if(!course.name||field('day')===''||course.start<1||course.end>11||course.end<course.start) {
      entry.messages.push(t('请补全课程名称、星期和有效节次。'));
      markConflictFields(['name','day','start','end'].map(k=>row.querySelector('.course-'+k)),true);
      entry.invalid=true;return;
    }
    state.courses.filter(c=>overlaps(course,c)).forEach(c=>entry.messages.push(conflictReason(course,c,'已有课程')));
  });
  for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++) {
    const a=entries[i],b=entries[j];
    if(!a.invalid&&!b.invalid&&overlaps(a.course,b.course)) {
      a.messages.push(conflictReason(a.course,b.course,'本次导入课程'));
      b.messages.push(conflictReason(b.course,a.course,'本次导入课程'));
    }
  }
  const errors=entries.filter(e=>e.messages.length);
  errors.forEach(e=>{
    e.row.classList.add('has-conflict');
    const message=e.row.querySelector('.conflict-message');message.textContent=e.messages.join('\n');message.classList.remove('hidden');
    markConflictFields(['day','start','end'].map(k=>e.row.querySelector('.course-'+k)),true);
  });
  // Keep the collapsed summaries honest: for most users they are the only thing read.
  let pending=0,skipped=0;
  rows.forEach(row=>{
    const isSkipped=!row.querySelector('.include').checked;
    const bad=row.classList.contains('has-conflict');
    // Once the user edits a row and it validates, stop calling it unverified.
    if(!bad&&row.dataset.touched==='1')row.dataset.review='0';
    const review=row.dataset.review==='1';
    row.classList.toggle('is-skipped',isSkipped);
    const dot=row.querySelector('.row-state');
    if(dot)dot.className='row-state '+(isSkipped?'is-off':(bad||review)?'is-bad':'is-ok');
    syncRowSummary(row);
    if(bad&&row.dataset.expanded!=='1')setRowExpanded(row,true);
    if(isSkipped)skipped++;else if(bad||review)pending++;
  });
  const total=rows.length-skipped;
  const errorEl=$('#importError');
  errorEl.classList.toggle('is-error',errors.length>0);
  // One line has to carry both facts: how many are safe, and how many block saving.
  if(language==='en'){
    const head=pending?`${total-pending} ready, ${pending} to review.`:`All ${total} courses look complete.`;
    errorEl.textContent=errors.length?`${head} ${errors.length} still need required fields before saving.`:`${head} Save when ready.`;
  }else{
    const head=pending?`已认出 ${total} 门：${total-pending} 门可直接保存，${pending} 门需要核对（已展开标出）。`:`已认出 ${total} 门，未发现异常。`;
    errorEl.textContent=errors.length?`${head}其中 ${errors.length} 门缺少必填信息，补全后才能保存。`:`${head}可直接保存。`;
  }
  return {courses:entries.map(e=>e.course),errors};
}
const markTouched=event=>{const row=event.target.closest('.import-row');if(row)row.dataset.touched='1';};
$('#importRows').addEventListener('input',event=>{markTouched(event);validateImport();});
$('#importRows').addEventListener('change',event=>{markTouched(event);validateImport();});
$('#saveImport').onclick=()=>{
  const {courses,errors}=validateImport();
  if(errors.length){errors[0].row.scrollIntoView({block:'center',behavior:'smooth'});return;}
  if(!courses.length){const errorEl=$('#importError');errorEl.classList.add('is-error');errorEl.textContent=t('请至少勾选一门课程。');return;}
  const previous=state.courses;
  try {state.courses=[...previous,...courses];save();}
  catch(e){state.courses=previous;$('#importError').textContent=t('保存失败，请检查手机存储空间。');return;}
  $('#importModal').classList.add('hidden');state.day=courses[0].day;render();toast(t('课程已保存'));
};
