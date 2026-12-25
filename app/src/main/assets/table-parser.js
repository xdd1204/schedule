// Layout suggestions with explicit metadata parsing. Review before saving.
(function(root){
const clean=s=>String(s||'').normalize('NFKC').replace(/\u3000/g,' ').trim();
function weekday(text) {
 const s=clean(text).replace(/\s/g,'').replace(/\[(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\]$/i,'');
 const m=s.match(/^(?:周|星期|礼拜)([一二三四五六日天1-7])(?:\d{1,2}[/.]\d{1,2})?$/);
 if(m)return /\d/.test(m[1])?+m[1]-1:'一二三四五六日'.indexOf(m[1].replace('天','日'));
 const en=s.match(/^(mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)$/i);
 return en?['mon','tue','wed','thu','fri','sat','sun'].indexOf(en[1].slice(0,3).toLowerCase()):-1;
}
function periodRange(text) {
 const m=clean(text).replace(/\s/g,'').match(/^(?:第)?([1-9]|10|11)(?:[-~—–至、,]([1-9]|10|11))?(?:节|节课)?$/);
 if(!m)return null;
 const start=+m[1],end=+(m[2]||m[1]);return end>=start?{start,end}:null;
}
function meta(text) {
 return /^(?:\d{1,2}[:：]\d{2}(?:[-~]\d{1,2}[:：]\d{2})?|\d{1,2}[/.]\d{1,2}|\d+[-~至]\d+周.*|第?\d+周.*|[单双]周.*|午休|晚休|上午|下午|晚上|Lunch break|Dinner break)$/i.test(text);
}
function roomToken(text) {
 const s=clean(text).replace(/^[\[【(]|[\]】)]$/g,'');
 return /^(?:[A-Z]{1,3}\s*[-]?\s*\d{2,5}(?:室)?|[A-Z]?阶[一二三四五六七八九十\d]+|[\u4e00-\u9fffA-Za-z\d -]{0,18}(?:楼|馆|教|区|室)[ -]*\d{0,5}(?:室)?|线上|在线)$/i.test(s);
}
function normalizeRoom(s) {return clean(s).replace(/([A-Za-z])\s+(\d)/g,'$1$2').replace(/\s*-\s*/g,'-');}
function parseCourseFields(input) {
 // University exports concatenate a course code, study weeks, teacher and room.
 // Parse the complete cell first so wrapped teacher/building names stay intact.
 const compact=(Array.isArray(input)?input.join(''):String(input||'')).normalize('NFKC').replace(/\s/g,'');
 const academic=compact.match(/^(.+?)([A-Z]{1,5}\d{6,})(?:-[^\[【]*?)?[\[【](\d+\s*[-~–—至]\s*\d+周[^\]】]*)[\]】]([^\[【]{2,12})[\[【](.+?)[\]】]$/i);
 if(academic){
   return {name:academic[1],teacher:academic[4],room:academic[5],warnings:['teacherInferred'],source:Array.isArray(input)?input.join('\n'):String(input)};
 }
 const text=(Array.isArray(input)?input.join('\n'):String(input||'')).replace(/\s*(课程名称|课程名|课程|任课教师|授课教师|教师|老师|上课地点|教室|地点|Course(?: name)?|Teacher|Room|Classroom)\s*[:：]/gi,'\n$1：');
 const lines=text.split(/\n/).map(clean).filter(Boolean);
 let name='',room='',teacher='',day,start,end;
 const rest=[];
 for(let i=0;i<lines.length;i++){
   const s=lines[i];
   const named=s.match(/^(?:课程名称|课程名|课程|Course(?: name)?)\s*[:：]\s*(.*)$/i);
   const who=s.match(/^(?:任课教师|授课教师|教师|老师|Teacher|Lecturer|Instructor)\s*[:：]?\s*(.*)$/i);
   const where=s.match(/^(?:上课地点|教室|地点|Room|Classroom)\s*[:：]?\s*(.*)$/i);
   if(named){name=named[1]||lines[++i]||'';continue;}
   if(who){teacher=who[1]||lines[++i]||'';continue;}
   if(where){room=normalizeRoom(where[1]||lines[++i]||'');continue;}
   const d=s.match(/(?:周|星期|礼拜)([一二三四五六日天])|(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/i);
   if(d)day=d[1]?'一二三四五六日'.indexOf(d[1].replace('天','日')):weekday(d[0]);
   const p=s.match(/第?\s*(\d{1,2})\s*(?:[-~—–至]\s*(\d{1,2}))?\s*节|periods?\s*(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?/i);
   if(p){start=+(p[1]||p[3]);end=+(p[2]||p[4]||start);}
   if(d||p||weekday(s)>=0||meta(s)||/课程表|^ColorOS|^MY SCHEDULE|^添加课程|^学期$|^导出$|^\d{4}-\d{4}.*学期$/.test(s))continue;
   if(roomToken(s)){if(!room)room=normalizeRoom(s);continue;}
   if(/^[\u4e00-\u9fff·]{1,5}(?:老师|教授)$/.test(s)){if(!teacher)teacher=s;continue;}
   rest.push({text:s,index:i});
 }
 let inferredTeacher=false;
 const roomIndex=lines.findIndex(s=>roomToken(s)||/^(?:教室|地点|Room|Classroom)\s*[:：]/i.test(s));
 if(!teacher&&roomIndex>=0){
   const candidate=rest.find(r=>r.index>roomIndex&&/^[\u4e00-\u9fff·]{2,4}$/.test(r.text));
   if(candidate){teacher=candidate.text;rest.splice(rest.indexOf(candidate),1);inferredTeacher=true;}
 }
 if(!name)name=rest.map(r=>r.text).join(rest.every(r=>/[\u4e00-\u9fff]/.test(r.text))?'':' ');
 else {
   const boundary=lines.findIndex(s=>roomToken(s)||/^(?:教师|任课教师|授课教师|老师|教室|上课地点|地点|Teacher|Room|Classroom)\s*[:：]/i.test(s));
   const continuation=rest.filter(r=>boundary<0||r.index<boundary).map(r=>r.text).join('');
   if(continuation)name+=continuation;
 }
 const warnings=[];
 if(!teacher)warnings.push('teacherMissing');else if(inferredTeacher)warnings.push('teacherInferred');
 if(!room)warnings.push('roomMissing');
 if(!(start>=1&&end>=start&&end<=11)){start=undefined;end=undefined;}
 return {name,room,teacher,day,start,end,warnings,source:lines.join('\n')};
}
function dedupeLines(raw) {
 const sorted=raw.filter(l=>l&&typeof l.text==='string'&&Number.isFinite(l.x)&&Number.isFinite(l.y)&&l.height>0&&l.width>0)
 .map(l=>({...l,text:clean(l.text)})).sort((a,b)=>(b.pass||0)-(a.pass||0));
 const result=[];
 for(const line of sorted){
   const duplicate=result.some(old=>{
     const x=Math.max(0,Math.min(line.left+line.width,old.left+old.width)-Math.max(line.left,old.left));
     const y=Math.max(0,Math.min(line.top+line.height,old.top+old.height)-Math.max(line.top,old.top));
     const cover=x*y/Math.min(line.width*line.height,old.width*old.height);
     return cover>.65&&(line.text===old.text||(old.pass||0)>(line.pass||0));
   });
   if(!duplicate)result.push(line);
 }
 return result.sort((a,b)=>a.y-b.y||a.x-b.x);
}
function median(values){const s=values.slice().sort((a,b)=>a-b);return s.length?s[Math.floor(s.length/2)]:0;}
function suggestCourses(rawLines) {
 const lines=dedupeLines(rawLines);
 const headers=lines.filter(l=>weekday(l.text)>=0).map(l=>({...l,day:weekday(l.text)}));
 let days=[];
 for(const h of headers){
   const band=headers.filter(l=>Math.abs(l.y-h.y)<Math.max(l.height,h.height)*1.8).sort((a,b)=>a.x-b.x);
   if(band.length>days.length&&new Set(band.map(d=>d.day)).size===band.length)days=band;
 }
 if(days.length<2)return [];
 const step=median(days.slice(1).map((l,i)=>(l.x-days[i].x)/Math.max(1,l.day-days[i].day)));
 const headerY=median(days.map(d=>d.y)),left=days[0].x-step*.55;
 let anchors=lines.filter(l=>l.x<left&&l.y>headerY&&periodRange(l.text)).map(l=>({...l,...periodRange(l.text)}));
 anchors=anchors.filter((a,i)=>!anchors.slice(0,i).some(b=>a.start===b.start)).sort((a,b)=>a.y-b.y);
 if(anchors.length<2)return [];
 const out=[];
 for(let di=0;di<days.length;di++){
   const day=days[di],colLeft=di?(days[di-1].x+day.x)/2:day.x-step*.5,colRight=di<days.length-1?(day.x+days[di+1].x)/2:day.x+step*.5;
   const column=lines.filter(l=>l.y>headerY+day.height*1.5&&l.x>=colLeft&&l.x<colRight&&!meta(l.text)&&weekday(l.text)<0).sort((a,b)=>a.y-b.y||a.x-b.x);
   const gap=Math.max(8,median(column.map(l=>l.height))*1.8);
   const groups=[];
   for(const line of column){
     const group=groups[groups.length-1],last=group&&group[group.length-1];
     const parsed=group?parseCourseFields(group.map(l=>l.text)):null;
     const looksTitle=!roomToken(line.text)&&!/^(?:教师|老师|Teacher|教室|Room|地点)/i.test(line.text);
     if(!last||line.top-(last.top+last.height)>gap||(parsed.teacher&&looksTitle&&!/周|节/.test(line.text)))groups.push([line]);else group.push(line);
   }
   for(const group of groups){
     const c=parseCourseFields(group.map(l=>l.text));
     if(!c.name||/课程表|^ColorOS|^MY SCHEDULE|添加课程/.test(c.name))continue;
     const nearest=anchors.reduce((a,b)=>Math.abs(b.y-group[0].y)<Math.abs(a.y-group[0].y)?b:a);
     if(group[0].y>anchors[anchors.length-1].y+step)continue;
     c.day=day.day;
     if(c.start===undefined){c.start=nearest.start;c.end=nearest.end>nearest.start?nearest.end:undefined;c.warnings.push('periodInferred');}
     if(c.end===undefined){c.end=Math.min(c.start+1,11);c.warnings.push('durationInferred');}
     out.push(c);
   }
 }
 return out.slice(0,60);
}
root.suggestCourses=suggestCourses;root.parseCourseFields=parseCourseFields;root.dedupeLines=dedupeLines;
if(typeof module!=='undefined')module.exports={suggestCourses,weekday,parseCourseFields,dedupeLines,periodRange};
})(typeof window!=='undefined'?window:globalThis);
