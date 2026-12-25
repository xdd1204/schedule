let calendarRequestId=0;
function selectedCalendarDate() {
  const date=viewDate();
  date.setHours(12,0,0,0);return date;
}
function calendarNotice(text) {
  $('#holiday').textContent=text;
  $('#holiday').classList.toggle('hidden',!text);
}
function calendarStatus(text) { $('#calendarStatus').textContent=text; }
window.refreshPhoneCalendar=function() {
  const id=++calendarRequestId;
  calendarNotice('');
  if(overview)return;
  if(!window.PhoneCalendar) {
    calendarStatus(t('请在安卓 App 中授权手机日历。'));return;
  }
  calendarStatus(t('正在读取手机日历…'));
  window.PhoneCalendar.readDay(selectedCalendarDate().getTime(),id);
};
window.onCalendarDay=function(id,status,titles) {
  if(id!==calendarRequestId)return;
  calendarNotice('');
  if(status==='permission') {
    calendarStatus(t('日历尚未授权，请点击上方按钮授权。'));return;
  }
  if(status!=='ok') {
    calendarStatus(t('暂时无法读取手机日历，可打开系统日历核对。'));return;
  }
  if(!Array.isArray(titles)||!titles.length) {
    calendarStatus(t('未读到所选日期的节假日日程；部分手机不共享假期标记。'));return;
  }
  calendarStatus(t('手机日历：')+titles.join(' / ')+t('。上课安排以学校通知为准。'));
  const label=!weekShift && state.day===dayIndex()?t('今日'):t('当日');
  // Generic festival names or ambiguous "调休" alone do not establish a day off.
  if(titles.some(t=>/补班|补课|上班|工作日/.test(t)))calendarNotice(label+t('调休上班'));
  else if(titles.some(t=>/放假|休息日|公休|法定假日|法定节假日|public holiday/i.test(t)&&!/不放假|取消放假/.test(t)))calendarNotice(label+t('放假'));
};
$('#calendarAccess').onclick=()=>{
  if(window.PhoneCalendar)window.PhoneCalendar.requestAccess();
  else toast(t('请在安卓 App 中授权日历'));
};
$('#openCalendar').onclick=()=>{
  if(window.PhoneCalendar)window.PhoneCalendar.openCalendar(selectedCalendarDate().getTime());
  else toast(t('请在手机上打开系统日历'));
};
window.refreshPhoneCalendar();
