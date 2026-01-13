// version-check.js
const CHECK_INTERVAL = 60_000; // 1 分钟
let currentBuild = null;

async function checkVersion() {
  const res = await fetch('/version.json?t=' + Date.now());
  const { build, js } = await res.json();

  if (!currentBuild) {                 // 首次
    currentBuild = build;
    return;
  }

  if (build !== currentBuild) {        // 发现新版本
    console.warn('🔔 发现新版本:', build);
    // 1. 预加载新脚本
    preloadNewScripts(js).then(() => {
      // 2. 静默提示用户（可选）
      showUpdateBar(() => location.reload()); // 或热替换
    });
  }
}

function preloadNewScripts(jsMap) {
  return Promise.all(
    Object.values(jsMap).map(file => {
      return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/' + file;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    })
  );
}

function showUpdateBar(reload) {
  const bar = document.createElement('div');
  bar.innerHTML = `
    <span>新版本可用</span>
    <button onclick="(${reload})()">立即使用</button>
    <button onclick="this.parentElement.remove()">稍后</button>`;
  bar.style.cssText = `
    position:fixed;bottom:0;left:0;right:0;
    background:#007bff;color:#fff;padding:8px;text-align:center;z-index:9999`;
  document.body.appendChild(bar);
}

checkVersion(); // 立即执行一次