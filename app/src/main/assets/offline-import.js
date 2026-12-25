/**
 * 离线识别入口：Java 侧 ML Kit 出文字块，前端重建网格后复用同一个核对面板。
 * 全流程不联网、不需要 Key。
 */
(function () {
  const btn = document.getElementById('offlineBtn');
  const status = document.getElementById('offlineStatus');
  if (!btn) return;

  function say(text) {
    if (status) status.textContent = text || '';
  }

  function reset() {
    btn.disabled = false;
    btn.textContent = t('识别课表截图 · 离线不联网');
  }

  let offlineActive = false;

  btn.onclick = () => {
    if (!window.PhotoScanner || !window.PhotoScanner.choosePhotoOffline) {
      toast(t('请在安卓 App 中使用离线识别'));
      return;
    }
    if (!confirm(t('图片只在手机本地识别，不会上传到任何服务器。是否继续？'))) return;
    offlineActive = true;
    btn.disabled = true;
    btn.textContent = t('正在打开相册…');
    say('');
    window.PhotoScanner.choosePhotoOffline();
  };

  window.onOfflineStarted = () => {
    btn.textContent = t('正在本地识别…');
    say(t('正在识别文字，这一步在手机里完成…'));
  };

  window.onOfflineOcr = async payload => {
    try {
      btn.textContent = t('正在还原课表…');
      say(t('文字已认出，正在按表格还原课程…'));
      if (!window.GridRebuild) { say(t('识别模块未加载，请重试')); return; }
      const result = await window.GridRebuild.fromOcr(payload);
      if (!result.courses.length) {
        say(result.reason || t('没认出课程，换一张更完整的截图试试'));
        return;
      }
      say('');
      showImport(result.courses);
    } catch (e) {
      say(t('识别失败：') + (e && e.message ? e.message : e));
    } finally {
      offlineActive = false;
      reset();
    }
  };

  // Java 侧的失败统一走 onPhotoText：只在离线流程接管，别抢 AI 路径的提示
  const baseOnPhotoText = window.onPhotoText;
  window.onPhotoText = function (text, error) {
    if (offlineActive) {
      offlineActive = false;
      reset();
      if (error) say(error);
      return;
    }
    if (typeof baseOnPhotoText === 'function') baseOnPhotoText(text, error);
  };
})();
