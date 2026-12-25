from pathlib import Path
import struct,zipfile
root=Path('app/src/main/assets')
base=Path('D:/matlabcode/我的课程表-1.6.0-离线识别.apk')
def manifest(data):
 b=bytearray(data)
 old='1.6.0'.encode('utf-16le')
 assert b.count(old)==1
 b=b.replace(old,'1.7.1'.encode('utf-16le'))
 pos=8
 while pos<len(b):
  typ,head,size=struct.unpack_from('<HHI',b,pos)
  assert size>0
  if typ==0x180:
   ids=struct.unpack_from('<'+'I'*((size-head)//4),b,pos+head)
   version=ids.index(0x0101021b)
  if typ==0x102:
   start,step,count=struct.unpack_from('<HHH',b,pos+head+8)
   for i in range(count):
    at=pos+head+start+i*step
    if struct.unpack_from('<I',b,at+4)[0]==version:
     assert struct.unpack_from('<I',b,at+16)[0]==16
     struct.pack_into('<I',b,at+16,18)
     return b
  pos+=size
 raise ValueError('Version code missing')
Path('build').mkdir(exist_ok=True)
with zipfile.ZipFile(base) as src,zipfile.ZipFile('build/unsigned.apk','w') as out:
 for info in src.infolist():
  n=info.filename
  if n.startswith('META-INF/') and n.endswith(('.RSA','.SF','.MF','.DSA','.EC')):continue
  data=src.read(n)
  if n=='AndroidManifest.xml':data=manifest(data)
  if n.startswith('assets/') and n.count('/')==1:
   data=(root/Path(n).name).read_bytes()
  out.writestr(n,data,compress_type=info.compress_type)
