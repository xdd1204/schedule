// AI 识别配置：智谱 Key 直连，或改用自建识别服务。
// 没有 PhotoScanner（浏览器预览）时整块失效，不影响其他功能。
const ai$=id=>document.getElementById(id);

function aiBridge(){
  return window.PhotoScanner&&PhotoScanner.aiStatus?PhotoScanner:null;
}

function refreshAiStatus(){
  const bridge=aiBridge();
  if(!bridge){ai$('aiModeHint').textContent='浏览器预览中，配置需在安卓 App 内完成。';return;}
  let status={};
  try{status=JSON.parse(PhotoScanner.aiStatus());}catch(e){status={};}
  const mode=status.mode==='direct'?(language==='en'?'Provider key':'智谱直连')
    :status.mode==='gateway'?(language==='en'?'Self-hosted gateway':'自建识别服务')
    :(language==='en'?'Not configured':'未配置');
  ai$('aiModeHint').textContent=status.ready
    ? (language==='en'?'In use: '+mode:'当前使用：'+mode)
    : (language==='en'?'Not configured. Recognition is unavailable.':'尚未配置，AI 识别暂不可用。');
  ai$('aiStatus').textContent=status.hasKey
    ? (language==='en'?'Saved key '+status.keyHint:'已保存 Key '+status.keyHint)
    : '';
  if(status.gatewayUrl)ai$('aiGatewayUrl').value=status.gatewayUrl;
  ai$('aiGatewayToken').value='';
  ai$('aiGatewayToken').placeholder=status.gatewayHasToken
    ? (language==='en'?'Already set, leave blank to keep':'已保存，留空则不修改')
    : '';
}

ai$('saveAiKey').onclick=()=>{
  const bridge=aiBridge();
  if(!bridge)return toast(language==='en'?'Use the Android app':'请在安卓 App 中使用');
  const key=ai$('aiKey').value.trim();
  if(key.length<16){ai$('aiStatus').textContent=language==='en'?'That key looks too short.':'Key 长度不对，请检查是否复制完整。';return;}
  PhotoScanner.setAiKey(key);
  ai$('aiKey').value='';
  refreshAiStatus();
  ai$('aiStatus').textContent=language==='en'?'Saved. Tap "Test" to confirm it works.':'已保存，点「测试连接」确认能用。';
};

ai$('saveGateway').onclick=()=>{
  const bridge=aiBridge();
  if(!bridge)return toast(language==='en'?'Use the Android app':'请在安卓 App 中使用');
  const url=ai$('aiGatewayUrl').value.trim();
  if(!/^https?:\/\//i.test(url)){ai$('aiStatus').textContent=language==='en'?'Address must start with http:// or https://':'服务地址要以 http:// 或 https:// 开头。';return;}
  const token=ai$('aiGatewayToken').value.trim();
  PhotoScanner.setGateway(url,token);
  ai$('aiGatewayToken').value='';
  refreshAiStatus();
  ai$('aiStatus').textContent=language==='en'?'Saved. Tap "Test" to confirm it works.':'已保存，点「测试连接」确认能用。';
};

ai$('testAi').onclick=()=>{
  const bridge=aiBridge();
  if(!bridge)return toast(language==='en'?'Use the Android app':'请在安卓 App 中使用');
  ai$('aiStatus').textContent=language==='en'?'Testing…':'正在测试连接…';
  PhotoScanner.testAi();
};

window.onAiTest=(ok,message)=>{
  ai$('aiStatus').textContent=message||(ok?'连接正常。':'测试失败。');
};

// 挂在原有的设置入口上，和 weeks.js 的扩展方式保持一致。
const beforeAiSettings=openSettings;
openSettings=function(){beforeAiSettings();refreshAiStatus();};
$('#settingsBtn').onclick=()=>openSettings();
