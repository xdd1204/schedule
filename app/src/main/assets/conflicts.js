function overlaps(a,b) {return a.day===b.day&&a.start<=b.end&&b.start<=a.end;}
function conflictReason(a,b,source) {
  const start=Math.max(a.start,b.start),end=Math.min(a.end,b.end);
  return t('“{name}”与{source}“{other}”冲突：{day} 第 {period} 节重叠。',{
    name:a.name||t('未命名课程'),other:b.name||t('未命名课程'),source:t(source),
    day:DAYS[a.day],period:start===end?start:start+'–'+end
  });
}
function markConflictFields(elements,active) {
  elements.forEach(e=>{e.classList.toggle('conflict-field',active);if(active)e.setAttribute('aria-invalid','true');else e.removeAttribute('aria-invalid')});
}
function validateSingleConflict() {
  const candidate={name:$('#name').value.trim(),day:+$('#day').value,start:+$('#start').value,end:+$('#end').value,weeks:$('#courseWeeks')?$('#courseWeeks').value:''};
  const conflicts=$('#day').value!==''&&candidate.start>=1&&candidate.end>=candidate.start?
    state.courses.filter(c=>c.id!==+$('#courseId').value&&overlaps(candidate,c)):[];
  $('#courseConflict').textContent=conflicts.map(c=>conflictReason(candidate,c,'已有课程')).join('\n');
  $('#courseConflict').classList.toggle('hidden',!conflicts.length);
  markConflictFields(['day','start','end'].map(id=>$('#'+id)),!!conflicts.length);
  return !conflicts.length;
}
const priorCourseOpen=openCourse;
openCourse=function(id){priorCourseOpen(id);validateSingleConflict()};
['name','day','start','end','consecutive'].forEach(id=>$('#'+id).addEventListener('change',validateSingleConflict));
$('#name').addEventListener('input',validateSingleConflict);
const priorSubmit=$('#courseForm').onsubmit;
$('#courseForm').onsubmit=e=>{
  if(!validateSingleConflict()) {e.preventDefault();$('#courseConflict').scrollIntoView({block:'center',behavior:'smooth'});toast(t('该时间已有课程'));return;}
  priorSubmit(e);
};
