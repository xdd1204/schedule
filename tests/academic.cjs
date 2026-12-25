const assert=require('node:assert/strict');
const {parseCourseFields:p,weekday,suggestCourses}=require('../app/src/main/assets/table-parser');
['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].forEach((d,i)=>assert.equal(weekday('星期'+'一二三四五六日'[i]+' ['+d+']'),i));
const samples=[
 ['英 语 论 文 写 作 技 巧\nZSG00012006[2-18周]何子\n章[3号楼(教务处)3508]','英语论文写作技巧','何子章','3号楼(教务处)3508'],
 ['工程伦理ZSG00005002-媒体\n计算方向[10-18周]刘阳洋[3\n号楼(教务处)3207]','工程伦理','刘阳洋','3号楼(教务处)3207'],
 ['学 科 通 用 研 究 方 法\nSG00046004-媒体计算方向\n[1-13周]张海波[3号楼(教务\n处)3205]','学科通用研究方法','张海波','3号楼(教务处)3205'],
 ['计算机软件开发实践\nZS042004001-媒体计算方向\n[1-13周]李康[1号楼1503]','计算机软件开发实践','李康','1号楼1503'],
 ['新时代中国特色社会主义\n理 论 与 实 践\nZSG00037006[2-18周]曹\n建军[6号楼6505]','新时代中国特色社会主义理论与实践','曹建军','6号楼6505'],
 ['软 件 工 程 数 学 基 础\nZS042003001-媒体计算方\n向[1-18周]李展[3号楼(教务\n处)3405]','软件工程数学基础','李展','3号楼(教务处)3405']
];
for(const [text,name,teacher,room] of samples){const c=p(text);assert.equal(c.name,name);assert.equal(c.teacher,teacher);assert.equal(c.room,room);}
const line=(text,x,y)=>({text,x,y,left:x-40,top:y-10,width:80,height:20});
const grid=[line('星期一 [Monday]',200,50),line('星期二 [Tuesday]',500,50),line('第1节',20,120),line('第2节',20,200),line('第3节',20,280),line('第4节',20,360),...samples[0][0].split('\n').map((s,i)=>line(s,200,270+i*27))];
const result=suggestCourses(grid);assert.equal(result.length,1);assert.equal(result[0].name,samples[0][1]);assert.equal(result[0].day,0);assert.equal(result[0].start,3);
console.log('PASS academic bilingual headers, six transcribed cells, wrapped teacher/room, grid routing (synthetic OCR coordinates)');
