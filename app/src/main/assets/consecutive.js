function updateConsecutive() {
  const start=+$('#start').value,end=+$('#end').value;
  $('#consecutive').checked=start>0&&end>start;
  $('#consecutive').disabled=start<1||start>=11;
  $('#consecutiveHint').textContent=start>=11?t('第11节为最后一节，不能向后合并。'):end>start?t('保存后合并显示为 {start}–{end} 节。',{start,end}):t('勾选后自动包含下一节课。');
}
const previousOpenCourse=openCourse;
openCourse=function(id) {
  previousOpenCourse(id);
  if(!id) {$('#end').value=$('#start').value;$('#color').value=nextCourseColor();}
  updateConsecutive();
};
$('#consecutive').onchange=()=>{
  const start=+$('#start').value;
  $('#end').value=$('#consecutive').checked?Math.min(start+1,11):start;
  updateConsecutive();
};
$('#start').onchange=()=>{
  const start=+$('#start').value;
  $('#end').value=$('#consecutive').checked?Math.min(start+1,11):start;
  updateConsecutive();
};
$('#end').onchange=updateConsecutive;
const previousOcrApply=$('#applyOcr').onclick;
$('#applyOcr').onclick=()=>{previousOcrApply();updateConsecutive()};
