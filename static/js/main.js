// main.js: 实现登录/注册（基于 config.json 或 localStorage）、计时器、记录管理、实况和导出

/*****************************************************************************
 *                             import package 
 *                             引入包
 ******************************************************************************/


/*****************************************************************************
 *                             global var 
 *                             全局变量
 ******************************************************************************/

// 全局变量，挂载在 window 方便调试
window._allUsers = [];

// set user data object
var userCookie = {
	id: null,
	nickname: null,
	wechat: null
};

// 权限可见数据
var validWechatIds;


/********************************************************************************
 *                             frontend url route
 *                             前端路由
 * *****************************************************************************/



// Helpers
function qs(id){ return document.getElementById(id); }
function readConfig(cb){
	// Compute config.json path relative to the current page so the script works regardless of URL prefix
	const cfgPath = (typeof window !== 'undefined') ? new URL('config.json', window.location.href).toString() : '/config.json';
	// append a timestamp and request no-store to avoid stale cached config.json
	const url = cfgPath + (cfgPath.indexOf('?') === -1 ? '?' : '&') + '_=' + Date.now();
	fetch(url, { cache: 'no-store' }).then(r=>{
		if (!r.ok) throw new Error('no');
		return r.json();
	}).then(cfg=>{
		cb(cfg);
	}).catch(()=>{ const fallback = {allowed_users:{}}; cb(fallback); });
}

/********************************************************************************
 *                             version check update
 *                             版本检查更新
 * *****************************************************************************/

// version-check.js
const CHECK_INTERVAL = 60_000; // 1 分钟
let currentVersion = null;

async function checkVersion() {
  const res = await fetch('/static/version.json?t=' + Date.now());
  const { version } = await res.json();

  if (!currentVersion) {                 // 首次
    currentVersion = version;
	console.log("未发现版本更新");
    return;
  }

  if (version !== currentVersion) {        // 发现新版本
		console.warn('🔔 发现新版本:', version);
		// 直接刷新整个页面 → 所有 JS/CSS 重新拉最新
    	location.reload(true);               // true=强制从服务器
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



/********************************************************************************
 *                             data search function
 *                             数据查找函数
 * *****************************************************************************/
/**
 * 根据用户 id 返回 nickname，找不到返回空串
 * @param {number|string} id
 * @returns {string}
 */
function getNicknameById(id) {
  // 允许数字或字符串 id
  const target = Number(id);
  const hit = window._allUsers.find(u => u.id === target);
  return hit ? hit.nickname : '';
}

/* ====== 使用示例 ====== */
// console.log(getNicknameById(41)); // → "魏照云"

// 通过id获取对应条目的函数
function getLaborById(id,) {
  return laborsData.find(labor => labor.id === id);
}

/********************************************************************************
 *                             DOM function
 *                             浏览器控件
 * *****************************************************************************/

// 从数据库数据Row生成HTML
function generateLaborTrByData(labor_data) {
	const startStr = labor_data.start_at? formatShort(labor_data.start_at) : '';
	const endStr = labor_data.end_at? formatShort(labor_data.end_at) : '';
	// compute hours if possible
	let hoursVal = labor_data.hours;
	if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor_data.start_at && labor_data.end_at){
		const st = parseLocalDateTime(labor_data.start_at); const ed = parseLocalDateTime(labor_data.end_at);
		let hours = (ed - st)/3600000; if (hours < 0) hours += 24; hoursVal = Math.round(hours*100)/100;
	}
	const weightVal = (labor_data.weight!==undefined)? labor_data.weight : 1;
	// 显示工分
	// const pointsVal = (hoursVal !== undefined && hoursVal !== null && hoursVal !== '') ? Math.round(hoursVal * (weightVal||1) * 100)/100 : (labor_data.points || '');
	const pointsVal = labor_data.points;
	// new column order: 
	const viewBtn     = `<button class="btn-small view-labor" data-id="${labor_data.id}" title="查看详情">查看</button>`;
	const nick = labor_data.nickname || labor_data.worker_wechat;
	const startCell   = `<span class="editable editable-datetime" data-id="${labor_data.id}" data-field="start_at" data-full="${formatLocal(labor_data.start_at)}">${startStr}</span>`;
	const endCell     = `<span class="editable editable-datetime" data-id="${labor_data.id}" data-field="end_at" data-full="${formatLocal(labor_data.end_at)}">${endStr||'进行中'}</span>`;
	const nameCell    = `<span class="editable editable-text" data-id="${labor_data.id}" data-field="name">${labor_data.name||''}</span>`;
	const contentCell = `<span class="editable editable-text" data-id="${labor_data.id}" data-field="content">${labor_data.content||''}</span>`;
	const weightCell  = `<span class="editable editable-number" data-id="${labor_data.id}" data-field="weight">${(weightVal||1)}</span>`;
	let tr = '';
	tr+= `<tr data-id="${labor_data.id}" data-start="${formatLocal(labor_data.start_at)}">`;
	tr+= `<td>${viewBtn}</td>`;
	tr+= `<td>${startCell}</td><td>${endCell}</td><td>${nick}</td><td>${nameCell}</td><td>${contentCell}</td>`;
	tr+= `<td>${hoursVal!=null? (typeof hoursVal==='number'?hoursVal.toFixed(2):hoursVal):''}</td>`;
	tr+= `<td>${weightCell}</td><td>${(typeof pointsVal==='number')?pointsVal.toFixed(2):pointsVal}</td>`;
	tr+= `</tr>`;
	return tr;
}

function showLaborDetail(labor){
	createLaborDetailModal();
	const modal = qs('laborDetailModal');
	const contentEl = qs('laborDetailContent');
	if (!modal || !contentEl) return;
	
	// 检查当前页面是否为live.html
	const isLivePage = window.location.pathname.includes('live.html');
	
	// Check if this is an overtime record
	const isOvertime = labor.name && labor.name.includes('加班');
	
	// Calculate hours if missing or invalid
	let hoursVal = labor.hours;
	if (hoursVal == null || hoursVal === '' || isNaN(hoursVal)) {
	if (isOvertime) {
		// For overtime records, don't automatically calculate hours
		// They need to be filled manually
		hoursVal = '-';
	} else if (labor.start_at && labor.end_at) {
		// 原有计时功能的计算逻辑
		const pdStart = parseLocalDateTime(labor.start_at);
		const pdEnd = parseLocalDateTime(labor.end_at);
		if (pdStart && pdEnd) {
		let hours = (pdEnd - pdStart) / 3600000;
		if (hours < 0) hours += 24;
		hoursVal = Math.round(hours * 100) / 100;
		} else {
		hoursVal = '-';
		}
	} else {
		hoursVal = '-';
	}
	}
	
	// Calculate points if missing or invalid
	let pointsVal = labor.points;
	if (pointsVal == null || pointsVal === '' || isNaN(pointsVal)) {
	if (hoursVal !== '-' && hoursVal !== null && hoursVal !== '' && labor.weight) {
		if (!isOvertime) {
		// 非加班记录才重新计算工分
		const weight = parseFloat(labor.weight) || 1;
		pointsVal = Math.round(parseFloat(hoursVal) * weight * 100) / 100;
		} else {
		// 加班记录不重新计算工分，使用存储的工分
		pointsVal = '-';
		}
	} else {
		pointsVal = '-';
	}
	}
	
	// Format the labor record details
	const detailHtml = `
	<div class="labor-record-details">
		<div class="detail-item"><span class="detail-label">ID:</span> ${labor.id || '-'}</div>
		<div class="detail-item"><span class="detail-label">成员:</span> ${labor.nickname || labor.worker_wechat || '-'}</div>
		<div class="detail-item"><span class="detail-label">开始时间:</span> ${formatLocal(labor.start_at) || '-'}</div>
		<div class="detail-item"><span class="detail-label">结束时间:</span> ${formatLocal(labor.end_at) || '进行中'}</div>
		<div class="detail-item"><span class="detail-label">劳动名称:</span> ${labor.name || '-'}</div>
		<div class="detail-item"><span class="detail-label">劳动内容:</span> ${labor.content || '-'}</div>
		<div class="detail-item"><span class="detail-label">工时:</span> ${hoursVal !== '-' ? (typeof hoursVal === 'number' ? hoursVal.toFixed(2) : parseFloat(hoursVal).toFixed(2)) : '-'}</div>
		<div class="detail-item"><span class="detail-label">权重:</span> ${(labor.weight != null && labor.weight !== '') ? labor.weight : '-'}</div>
		<div class="detail-item"><span class="detail-label">工分:</span> ${pointsVal !== '-' ? (typeof pointsVal === 'number' ? pointsVal.toFixed(2) : parseFloat(pointsVal).toFixed(2)) : '-'}</div>
		<div class="detail-item">
		<span class="detail-label">上传图片:</span>
		<div style="margin-top: 8px;">
			<input type="file" id="laborImageUpload_${labor.id}" accept="image/*" multiple style="margin-bottom: 10px; ${isLivePage ? 'display: none;' : ''}">
			<button id="laborImageUploadBtn_${labor.id}" class="btn" style="margin-bottom: 10px; ${isLivePage ? 'display: none;' : ''}">上传图片</button>
			<div id="laborImagePreview_${labor.id}" class="image-preview-container" style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px;"></div>
		</div>
		</div>
	</div>
	`;
	
	contentEl.innerHTML = detailHtml;
	modal.style.display = 'flex';
	
	// 初始化劳动图片上传功能
	const imageUpload = document.getElementById(`laborImageUpload_${labor.id}`);
	const imageUploadBtn = document.getElementById(`laborImageUploadBtn_${labor.id}`);
	const imagePreviewContainer = document.getElementById(`laborImagePreview_${labor.id}`);
	let uploadedLaborImages = [];
	
	// 加载已上传的图片
	loadLaborImages(labor.id, imagePreviewContainer);
	
	// 绑定图片上传按钮点击事件
	imageUploadBtn.onclick = () => {
		if (!imageUpload.files.length) return;
    	uploadLaborImages(labor.id, imageUpload.files, imagePreviewContainer)
      		.then(() => imageUpload.value = '');   // 清空 input
	};
}

// simple reusable confirm modal. showConfirm(message) returns a Promise<boolean>.
function createConfirmModal(){
	if (qs('confirmModal')) return;
	const modal = document.createElement('div'); modal.id = 'confirmModal';
	modal.style.position = 'fixed'; modal.style.left = 0; modal.style.top = 0; modal.style.right = 0; modal.style.bottom = 0;
	modal.style.background = 'rgba(0,0,0,0.4)'; modal.style.display = 'none'; modal.style.alignItems = 'center'; modal.style.justifyContent = 'center'; modal.style.zIndex = 999999;
	const box = document.createElement('div'); box.style.background='white'; box.style.padding='16px'; box.style.borderRadius='8px'; box.style.minWidth='260px'; box.style.boxShadow='0 8px 24px rgba(0,0,0,0.2)';
	box.innerHTML = `<div style="display:flex;flex-direction:column;gap:12px"><div id="confirmMsg" style="font-size:15px">确认操作</div><div style="display:flex;gap:8px;justify-content:flex-end"><button id="confirmCancel" class="btn">取消</button><button id="confirmOk" class="btn primary">确定</button></div></div>`;
	modal.appendChild(box); document.body.appendChild(modal);
	// accessibility / cleanup
	modal.addEventListener('click', (e)=>{ if (e.target === modal) modal.style.display='none'; });
	document.addEventListener('keydown', (e)=>{ if (e.key === 'Escape'){ const m = qs('confirmModal'); if (m) m.style.display='none'; } });
}

// Create a reusable datetime picker modal (works across browsers including Firefox).
// showDateTimeModal(initialFull, allowClear) -> Promise<{action:'ok'|'clear'|'cancel', value?: 'YYYY-MM-DD HH:MM:SS'}>
function createDateTimeModal(){
	if (qs('dateTimeModal')) return;
	const modal = document.createElement('div'); modal.id = 'dateTimeModal';
	modal.style.position = 'fixed'; modal.style.left = 0; modal.style.top = 0; modal.style.right = 0; modal.style.bottom = 0;
	modal.style.background = 'rgba(0,0,0,0.4)'; modal.style.display = 'none'; modal.style.alignItems = 'center'; modal.style.justifyContent = 'center'; modal.style.zIndex = 1000000;
	const box = document.createElement('div'); box.style.background='white'; box.style.padding='14px'; box.style.borderRadius='8px'; box.style.minWidth='280px'; box.style.boxShadow='0 8px 24px rgba(0,0,0,0.2)';
	box.innerHTML = `
		<div style="display:flex;flex-direction:column;gap:10px">
			<div style="font-size:15px">选择日期和时间</div>
			<div style="display:flex;gap:8px">
				<input id="dt_date" type="date" style="flex:1;padding:6px" />
				<input id="dt_time" type="time" step="60" style="width:110px;padding:6px" />
			</div>
			<div style="display:flex;gap:8px;justify-content:flex-end">
				<button id="dt_cancel" class="btn">取消</button>
				<button id="dt_clear" class="btn">清空</button>
				<button id="dt_ok" class="btn primary">确定</button>
			</div>
		</div>`;
	modal.appendChild(box); document.body.appendChild(modal);
	// click outside to cancel
	modal.addEventListener('click', (e)=>{ if (e.target === modal) modal.style.display='none'; });
	// escape to cancel
	document.addEventListener('keydown', (e)=>{ if (e.key === 'Escape'){ const m = qs('dateTimeModal'); if (m) m.style.display='none'; } });
}

// Create a reusable modal for showing labor record details
function createLaborDetailModal(){
	if (qs('laborDetailModal')) return;
	const modal = document.createElement('div'); modal.id = 'laborDetailModal';
	modal.style.position = 'fixed'; modal.style.left = 0; modal.style.top = 0; modal.style.right = 0; modal.style.bottom = 0;
	modal.style.background = 'rgba(0,0,0,0.4)'; modal.style.display = 'none'; modal.style.alignItems = 'center'; modal.style.justifyContent = 'center'; modal.style.zIndex = 1000000;
	const box = document.createElement('div'); box.style.background='white'; box.style.padding='16px'; box.style.borderRadius='8px'; box.style.minWidth='320px'; box.style.maxWidth='600px'; box.style.maxHeight='80vh'; box.style.overflowY='auto'; box.style.boxShadow='0 8px 24px rgba(0,0,0,0.2)';
	box.innerHTML = `
	<div style="display:flex;flex-direction:column;gap:12px">
		<div style="display:flex;justify-content:space-between;align-items:center">
		<div style="font-size:16px;font-weight:bold">劳动详情</div>
		<button id="laborDetailClose" class="btn-small" style="padding:4px 8px">关闭</button>
		</div>
		<div id="laborDetailContent" style="display:flex;flex-direction:column;gap:8px;"></div>
	</div>`;
	modal.appendChild(box); document.body.appendChild(modal);
	// click outside to close
	modal.addEventListener('click', (e)=>{ if (e.target === modal) modal.style.display='none'; });
	// escape to close
	document.addEventListener('keydown', (e)=>{ if (e.key === 'Escape'){ const m = qs('laborDetailModal'); if (m) m.style.display='none'; } });
	// close button
	const closeBtn = qs('laborDetailClose');
	if (closeBtn) closeBtn.addEventListener('click', ()=>{ modal.style.display='none'; });
}
  
// render a top navbar before <main>
async function renderNavbar(){
	try{
		const mainEl = document.querySelector('main');
		if (!mainEl) return;
		// don't double-insert
		if (document.querySelector('.navbar')) return;
		const nav = document.createElement('nav'); nav.className='navbar';
		const brand = document.createElement('div'); brand.className='brand'; brand.innerHTML = '';
		const links = document.createElement('div'); links.className='nav-links';
		const toggle = document.createElement('button'); toggle.className='nav-toggle'; toggle.setAttribute('aria-label','菜单');
		// ensure this button doesn't act as a form submit and expose expanded state for accessibility
		toggle.type = 'button'; toggle.setAttribute('aria-expanded','false');
		toggle.innerHTML = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 6h16M4 12h16M4 18h16" stroke="#0b2740" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
		const s = await getSession();
		// hide brand on auth page; otherwise hide when logged in
		const currentPath = window.location.pathname.split('/').pop();
		const hideBrandOnAuth = (currentPath === 'auth.html');
		if (s){
			const navItems = [
				{ href: 'timer.html', text: '计时' },
				{ href: 'live.html', text: '劳动实况' },
				{ href: 'evaluation.html', text: '评价系统' },
				{ href: 'issues.html', text: '议题决策' },
				{ href: 'member-hr.html', text: '成员人事' },
			];
			// 核心成员可见申请管理
			if (s.role === '核心成员') {
				navItems.push({ href: 'applicate.html', text: '申请管理' });
			}
			links.innerHTML = navItems.map(item => {
				const isActive = currentPath === item.href;
				return `<a href="${item.href}" class="${isActive ? 'active' : ''}">${item.text}</a>`;
			}).join('')
				+`<a id="nav-refresh" href="#" title="刷新缓存">🔄</a>`
				+`<a id="nav-logout" href="#">退出</a>`;
			brand.style.display = 'none';
		}else{
			links.innerHTML = `<a href="auth.html">登录/注册</a>`;
			if (!hideBrandOnAuth){ brand.innerHTML = '<a href="index">任务管理</a>'; brand.style.display = ''; }
			else { brand.innerHTML = ''; brand.style.display = 'none'; }
		}
		nav.appendChild(brand); nav.appendChild(toggle); nav.appendChild(links);
		mainEl.parentNode.insertBefore(nav, mainEl);
		// toggle behavior (also update aria-expanded)
		toggle.addEventListener('click', ()=>{ const open = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', open ? 'true' : 'false'); });
		// keyboard accessibility: allow Enter/Space to toggle
		toggle.addEventListener('keydown', (e)=>{ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle.click(); } });
		const logout = document.getElementById('nav-logout');
		if (logout) logout.addEventListener('click', async (e)=>{ e.preventDefault(); await fetch('/api/logout',{method:'POST',credentials:'include'}); location.href='auth.html'; });
		const refresh = document.getElementById('nav-refresh');
		if (refresh) refresh.addEventListener('click', e => {
			e.preventDefault(); 
			// 强制从服务器重新拉取所有静态资源
			// 0. if browser is firfox
			window.location.reload(true);  
			// 1. 先让当前页面 URL 带一个永不重复的时间戳
			// const url = new URL(location.href);
			// url.searchParams.set('_v', Date.now());   // 任意参数名
			// 2. 替换当前历史记录并立即跳转 → 浏览器必重新拉取
			// location.replace(url.href);
			// Service Worker 强制更新方案
			// unregisterServiceWorkers();
		});
		// close menu when any link clicked (mobile friendly)
		links.addEventListener('click', (e)=>{ if (e.target.tagName === 'A') nav.classList.remove('open'); });
	}catch(e){ console.error(e); }
}

/********************************************************************************
 *                             webpage trigger function
 *                             页面加载时执行函数
 * *****************************************************************************/

// Switch to async IIFE so we can use await for fetch-based storage
(async function(){
	// 版本更新
	checkVersion(); // 立即执行一次
	// render navbar as early as possible //EXE
	renderNavbar();
	// 设置当前用户数据
	userCookie = await getSession();
	// 拉取并缓存用户列表
	try {
		const res = await fetch('/api/users', { credentials: 'include' });
		if (!res.ok) throw new Error('fetch users failed');
		const { users = [] } = await res.json();
		window._allUsers = users;          // 缓存
	} catch (e) {
		console.error('[loadAllUsers]', e);
		window._allUsers = [];             // 保底空数组
	}
	// 过滤非权限数据
	if (userCookie.role == '实习成员' || userCookie.role == '申请成员'){
		window._allUsers = window._allUsers.filter(user => user.role === '实习成员' || user.role === '申请成员');
	}
	// 非权限的微信Ids
	validWechatIds = new Set(window._allUsers.map(user => user.wechat_id));
	createConfirmModal();
	createDateTimeModal();
	createLaborDetailModal();
})();
