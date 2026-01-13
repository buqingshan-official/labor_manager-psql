// fname:live.js for Live page

/*****************************************************************************
 *                             global var 
 *                             全局变量
 ******************************************************************************/
// data
let usersMap = {};
let usersData = [];
let laborsData = [];
let filtedLaborsData = [];
let dailySummary = [];
let weeklySummary = [];
let yesterdaySummary = [];
let lastWeekSummary = [];

// dom
const usersTableDOM = qs('usersTable');
const laborsTableDOM = qs('laborsTable');
const usersTbody = usersTableDOM.querySelector('tbody');
const laborsTbody = laborsTableDOM.querySelector('tbody');

/* ====== 分页相关 ====== */
let laborsPageSize = 50;   // 每页条数
let laborsCurrentPage = 1; // 当前页码（1 起始）

/* ====== 筛选相关 ====== */
let liveKeyword = '';          // 搜索关键词
let liveStartDate = '';        // 开始日期 yyyy-mm-dd
let liveEndDate = '';          // 结束日期 yyyy-mm-dd

// 关键词搜索筛选
let allLaborsData = []; // 存储所有劳动记录数据
let searchKeyword = ''; // 搜索关键词
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const clearSearchBtn = document.getElementById('clearSearchBtn');

// 日期筛选按钮点击事件
let dateFilter = { startDate: null, endDate: null }; // 日期筛选范围
const dateFilterBtn = document.getElementById('dateFilterBtn');
const dateFilterContainer = document.getElementById('dateFilterContainer');
const startDateInput = document.getElementById('startDate');
const endDateInput = document.getElementById('endDate');
const applyDateFilterBtn = document.getElementById('applyDateFilterBtn');
const clearDateFilterBtn = document.getElementById('clearDateFilterBtn');

/* ====== 导出相关 ====== */
// 导出按钮
const exportBtn = qs('exportRange') || qs('exportRangeBtn');
/* 导出日期弹窗 DOM */
const exportDateFilterModal = document.getElementById('exportDateFilterModal');
const exportStartDateInput  = document.getElementById('exportStartDate');
const exportEndDateInput    = document.getElementById('exportEndDate');
const exportApplyBtn        = document.getElementById('exportApplyBtn');
const exportCancelBtn       = document.getElementById('exportCancelBtn');
/********************************************************************************
 *                             frontend url route
 *                             前端路由
 * *****************************************************************************/

// 获取指定日汇总
async function getDailySummary(day){
  const r = await fetch(`/api/summary/daily?day=${day}`, {credentials:'include'});
  if (!r.ok) return null;
  const j = await r.json();
  return j.rows || [];   // 数组，空表示当天无记录
}

// 获取指定周汇总
async function getWeeklySummary(monday){
  const r = await fetch(`/api/summary/weekly?monday=${monday}`, {credentials:'include'});
  if (!r.ok) return null;
  const j = await r.json();
  return j.rows || [];
}

/********************************************************************************
 *                             data convert function
 *                             数据处理
 * *****************************************************************************/

// 库表 -> Map<wechat, total_hours>
function mapSummary(list) {
  const m = new Map();
  (list || []).forEach(r => m.set(r.worker_wechat, r.total_hours || 0));
  return m;
}

/********************************************************************************
 *                             view user detail
 *                             显示用户详情
 * *****************************************************************************/

// Function to show all labor records for a specific user
function showUserLabors(userInfo, userLabors){
    console.log('showUserLabors函数被调用');
    createUserLaborsModal();
    const modal = document.getElementById('userLaborsModal');
    const contentEl = document.getElementById('userLaborsContent');
    console.log('modal存在:', !!modal);
    console.log('contentEl存在:', !!contentEl);
    if (!modal) {
      console.error('模态窗口不存在');
      return;
    }
    if (!contentEl) {
      console.error('内容元素不存在');
      return;
    }
    
    // Sort labor records by start time (newest first)
    userLabors.sort((a, b) => {
      const dateA = a.start_at ? parseLocalDateTime(a.start_at) : new Date(0);
      const dateB = b.start_at ? parseLocalDateTime(b.start_at) : new Date(0);
      return dateB - dateA;
    });
    
    // Format the labor records list
    let laborsHtml = '';
    if (userLabors.length === 0) {
      laborsHtml = '<div style="text-align: center; color: var(--muted); padding: 20px;">暂无劳动记录</div>';
    } else {
      laborsHtml = `
        <table style="width: auto;white-space: normal;word-wrap: break-word; border-collapse: collapse;">
          <thead>
            <tr>
              <th>操作</th>
              <th>开始时间</th>
              <th>结束时间</th>
              <th>劳动名称</th>
              <th>劳动内容</th>
              <th>工时</th>
              <th>权重</th>
              <th>工分</th>
            </tr>
          </thead>
          <tbody>
      `;
      
      userLabors.forEach(labor => {
        const startStr = labor.start_at ? formatLocal(labor.start_at) : '-';
        const endStr = labor.end_at ? formatLocal(labor.end_at) : '进行中';
        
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
        
        const weightVal = labor.weight != null ? labor.weight : '-';
        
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
        
        laborsHtml += `
          <tr>
            <td><button class="btn-small view-labor" data-id="${labor.id}" title="查看详情">查看</button></td>
            <td>${startStr}</td>
            <td>${endStr}</td>
            <td>${labor.name || '-'}</td>
            <td>${labor.content || '-'}</td>
            <td>${hoursVal}</td>
            <td>${weightVal}</td>
            <td>${pointsVal}</td>
          </tr>
        `;
      });
      
      laborsHtml += `
          </tbody>
        </table>
      `;
    }
    
    // Calculate total statistics
    const totalHours = userLabors.reduce((sum, labor) => {
      let hours = labor.hours;
      if (hours == null || hours === '' || isNaN(hours)) {
        const isOvertime = labor.name && labor.name.includes('加班');
        if (isOvertime) {
          // For overtime records, don't automatically calculate hours if not filled manually
          hours = 0;
        } else if (labor.start_at && labor.end_at) {
          const pdStart = parseLocalDateTime(labor.start_at);
          const pdEnd = parseLocalDateTime(labor.end_at);
          if (pdStart && pdEnd) {
            hours = (pdEnd - pdStart) / 3600000;
            if (hours < 0) hours += 24;
          } else {
            hours = 0;
          }
        } else {
          hours = 0;
        }
      }
      hours = parseFloat(hours) || 0;
      return sum + hours;
    }, 0);
    
    const totalPoints = userLabors.reduce((sum, labor) => {
      // First calculate hours if needed
      let hours = labor.hours;
      if (hours == null || hours === '' || isNaN(hours)) {
        const isOvertime = labor.name && labor.name.includes('加班');
        if (isOvertime) {
          // For overtime records, don't automatically calculate hours if not filled manually
          hours = 0;
        } else if (labor.start_at && labor.end_at) {
          const pdStart = parseLocalDateTime(labor.start_at);
          const pdEnd = parseLocalDateTime(labor.end_at);
          if (pdStart && pdEnd) {
            hours = (pdEnd - pdStart) / 3600000;
            if (hours < 0) hours += 24;
          } else {
            hours = 0;
          }
        } else {
          hours = 0;
        }
      }
      hours = parseFloat(hours) || 0;
      
      // Then calculate points
      let points = labor.points;
      if (points == null || points === '' || isNaN(points)) {
        const isOvertime = labor.name && labor.name.includes('加班');
        if (isOvertime) {
          // For overtime records, don't automatically calculate points if hours not filled manually
          points = 0;
        } else {
          const weight = parseFloat(labor.weight) || 1;
          points = hours * weight;
        }
      }
      points = parseFloat(points) || 0;
      return sum + points;
    }, 0);
    
    // Display the user labors modal
    const modalHtml = `
      <h3 style="margin-top: 0; color: var(--accent-2);">${userInfo.nickname} 的劳动记录</h3>
      <div style="margin-bottom: 15px; font-size: 14px; color: var(--muted);">
        共 ${userLabors.length} 条记录 | 总工时: ${totalHours.toFixed(2)} 小时 | 总工分: ${totalPoints.toFixed(2)}
      </div>
      <div style="max-height: 500px; overflow-y: auto;">
        ${laborsHtml}
      </div>
    `;
    
    contentEl.innerHTML = modalHtml;
    // 更直接地设置模态窗口的显示，避免样式覆盖问题
    console.log('修改前modal.style.display:', modal.style.display);
    // 移除所有可能的样式冲突，直接设置为flex
    Object.assign(modal.style, {
      display: 'flex',
      position: 'fixed',
      left: '0',
      top: '0',
      right: '0',
      bottom: '0',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      zIndex: '10000',
      overflow: 'auto'
    });
    console.log('修改后modal.style.display:', modal.style.display);
    
    // Add event listeners for view buttons in the modal
    contentEl.querySelectorAll('.view-labor').forEach(btn => {
      btn.addEventListener('click', () => {
        const laborId = parseInt(btn.dataset.id);
        const labor = userLabors.find(l => l.id === laborId);
        if (labor) {
          showLaborDetail(labor);
        }
      });
    });
    
    // Debug: Check modal style after setting
    console.log('设置后modal.style.display:', modal.style.display);
    console.log('设置后modal.style.position:', modal.style.position);
    console.log('modal的计算样式display:', window.getComputedStyle(modal).display);
}


// Function to create the user labors modal window
function createUserLaborsModal(){
	console.log('createUserLaborsModal函数被调用');
	if (qs('userLaborsModal')) {
		console.log('模态窗口已经存在');
		return;
	}

	// 创建一个div元素而不是使用HTML字符串，这样可以更好地控制样式
	const modal = document.createElement('div');
	modal.id = 'userLaborsModal';
	modal.className = 'modal';
	console.log('创建了模态窗口元素:', modal);

	// 设置默认样式，避免受CSS文件中display: none的影响
	modal.style.display = 'none';
	//modal.style.position = 'fixed';
	modal.style.left = '0';
	modal.style.top = '0';
	modal.style.right = '0';
	modal.style.bottom = '0';
	modal.style.backgroundColor = 'rgba(0, 0, 0, 0.5)';
	modal.style.zIndex = '10000';
	modal.style.overflow = 'auto';

	// 创建模态内容
	const modalContent = document.createElement('div');
	modalContent.className = 'modal-content';
	// 添加内联样式，确保内容能正确显示
	Object.assign(modalContent.style, {
		backgroundColor: '#fff',
		borderRadius: '8px',
		padding: '20px',
		maxWidth: '90%',
		maxHeight: '90%',
		overflow: 'auto',
		boxShadow: '0 5px 15px rgba(0,0,0,0.3)'
	});

	// 创建模态头部
	const modalHeader = document.createElement('div');
	modalHeader.className = 'modal-header';
	modalHeader.innerHTML = '<h2>成员劳动记录</h2><span class="close">&times;</span>';

	// 创建模态主体
	const modalBody = document.createElement('div');
	modalBody.className = 'modal-body';
	modalBody.id = 'userLaborsContent';
	console.log('创建了内容元素:', modalBody);

	// 组装模态窗口
	modalContent.appendChild(modalHeader);
	modalContent.appendChild(modalBody);
	modal.appendChild(modalContent);

	// 添加到页面
	document.body.appendChild(modal);
	console.log('模态窗口已经添加到页面');

	// Add close event listeners
	const closeBtn = modal.querySelector('.close');
	console.log('关闭按钮:', closeBtn);

	closeBtn.addEventListener('click', () => {
		modal.style.display = 'none';
	});

	window.addEventListener('click', (e) => {
		if (e.target === modal) {
		modal.style.display = 'none';
		}
	});
}

/********************************************************************************
 *                             labors table DOM
 *                             劳动记录表格
 * *****************************************************************************/

async function refreshUsersTable(){
	usersTbody.innerHTML='';
	const map = {};
	Object.keys(usersMap).forEach(w=> map[w] = {nickname: usersMap[w].nickname});
	// fill usersData from laborsData too
	laborsData.forEach(l=>{ if (!map[l.worker_wechat]) map[l.worker_wechat]={nickname:l.worker_wechat}; });

	// 0. users table
	const dailySummaryMap = mapSummary(dailySummary);
	const weeklySummaryMap = mapSummary(weeklySummary);
	const yesterdaySummaryMap = mapSummary(yesterdaySummary);
	const lastWeekSummaryMap = mapSummary(lastWeekSummary);
	Object.keys(map).forEach(w=>{
		const nickname = map[w].nickname;
		const running = laborsData.some(l=>l.worker_wechat===w && !l.end_at);
		const todayHours = dailySummaryMap.get(w) || 0;
		const yesterdayHours = yesterdaySummaryMap.get(w) || 0;
		const weekHours = weeklySummaryMap.get(w) || 0;
		const lastWeekHours = lastWeekSummaryMap.get(w) || 0;

		// insert tr
		const tr = document.createElement('tr');
		const viewBtn = `<button class="btn-small view-user-labors" data-wechat-id="${w}" data-nickname="${nickname}" title="查看该成员所有劳动记录">查看</button>`;
		tr.innerHTML = `<td>${viewBtn}</td><td>${nickname}</td><td>${running?'<strong style="color:#d00">忙碌</strong>':'休息'}</td><td>${formatHours(todayHours)}</td><td>${formatHours(yesterdayHours)}</td><td>${formatHours(weekHours)}</td><td>${formatHours(lastWeekHours)}</td>`;
		usersTbody.appendChild(tr);
	});

	// 为新创建的查看按钮添加事件监听器
	usersTbody.querySelectorAll('.view-user-labors').forEach(btn=> {
		btn.addEventListener('click', async (e)=>{
			e.preventDefault();
			console.log('查看按钮被点击');
			try {
				const wechatId = btn.dataset.wechatId;
				const nickname = btn.dataset.nickname;
				console.log('wechatId:', wechatId, 'nickname:', nickname);
				// 确保两边都是字符串类型进行比较，避免数值溢出问题
				const userLabors = await getFiltedLabors(null, null, wechatId);
				console.log('userLabors:', userLabors);
				const userInfo = { nickname: nickname || wechatId };
				console.log('调用showUserLabors');
				showUserLabors(userInfo, userLabors);
				console.log('showUserLabors调用完成');
			} catch (error) {
				console.error('查看按钮点击事件发生错误:', error);
			}
        })
	});
}

async function refreshLaborsTable(){
	// 筛选劳动记录
	// filtedLaborsData = filterLaborsByDate(laborsData, dateFilter.startDate, dateFilter.endDate);
	// 不进行日期筛选
	filtedLaborsData = laborsData;
	filtedLaborsData = filterLaborsByKeyword(filtedLaborsData, searchKeyword);
	
	// 1. labors table -- 带分页
	renderLaborsWithPagination(filtedLaborsData, laborsTbody, null,laborsPageSize); // <- 新增入口
}

async function refresh(){
	/*
	laborsTbody.innerHTML='';
	laborsData.forEach(l=>{
		// prepare display values: start datetime, end datetime (short for UI)
		const startStr = l.start_at ? formatShort(l.start_at) : '';
		const endStr = l.end_at ? formatShort(l.end_at) : '';
		// compute hours in hours (float) if not provided
		let hoursVal = null;
		if (typeof l.hours === 'number') hoursVal = l.hours;
		else if (l.start_at && l.end_at){
		const st = parseLocalDateTime(l.start_at); const ed = parseLocalDateTime(l.end_at);
			let hours = (ed - st)/3600000;
			if (hours < 0) hours += 24; // simple midnight fix
			hoursVal = Math.round(hours*100)/100;
		}
		// compute points = hours * weight
		const weightVal = (typeof l.weight === 'number') ? l.weight : (l.weight ? Number(l.weight) : 1);
		const pointsVal = (l.points || '');

		// show nickname when available, fallback to wechat id
		// prefer nickname stored on the labor record (if any), then users map, then fallback to wechat id
		const workerNick = l.nickname || ((map[l.worker_wechat] && map[l.worker_wechat].nickname) ? map[l.worker_wechat].nickname : l.worker_wechat);
		// show only nickname; fallback to wechat id if nickname absent
		const workerDisplay = workerNick || l.worker_wechat;
		const tr = document.createElement('tr');
		// new order: start, end, nickname, name, hours, weight, points
		tmpHtml = '';
		tmpHtml += `<td><button class="btn-small view-labor" data-id="${l.id}" title="查看详情">查看</button></td>`;
		tmpHtml += `<td>${startStr}</td>`;
		tmpHtml += `<td>${endStr||'进行中'}</td>`;
		tmpHtml += `<td>${workerDisplay}</td>`;
		tmpHtml += `<td>${l.name||''}</td>`;
		tmpHtml += `<td>${l.content||''}</td>`;
		tmpHtml += `<td>${hoursVal!=null?hoursVal.toFixed(2):''}</td>`;
		tmpHtml += `<td>${(weightVal||1).toFixed? (weightVal||1).toFixed(2) : (weightVal||1)}</td>`;
		tmpHtml += `<td>${(typeof pointsVal === 'number')? pointsVal.toFixed(2) : pointsVal}</td>`;
		tr.innerHTML = tmpHtml;
		laborsTbody.appendChild(tr);
	});

	// attach click handlers for view buttons
	laborsTbody.querySelectorAll('.view-labor').forEach(btn=>{
		btn.addEventListener('click', async (e)=>{
		e.preventDefault();
		const id = btn.dataset.id;
		// 获取所有记录并找到对应ID的记录
		const labor = await fetchLaborById(id);
		if (labor) {
			showLaborDetail(labor);
		} else {
			alert('未找到该记录');
		}
		});
	});
	*/
}

// Re render callback
async function bind_laborsTable_events(callback) {
	// 搜索按钮点击事件
	if (searchBtn) {
		searchBtn.addEventListener('click', async () => {
			searchKeyword = searchInput.value;
			laborsCurrentPage = 1; // 搜索时重置为第一页
			await callback();
		});
	}

	// 搜索框回车事件
	if (searchInput) {
	searchInput.addEventListener('keypress', async (e) => {
		if (e.key === 'Enter') {
		searchKeyword = searchInput.value;
		laborsCurrentPage = 1; // 搜索时重置为第一页
		await callback();
		}
	});
	
	// 搜索框内容变化事件，每次输入都执行搜索筛选
	searchInput.addEventListener('input', async () => {
		searchKeyword = searchInput.value;
		laborsCurrentPage = 1; // 搜索时重置为第一页
		await callback();
	});
	}

	// Get current month date range and set as default
	const timeRange = getCurrentMonthDateRange();
	dateFilter.startDate = "";//timeRange.startDate;
	dateFilter.endDate = "";//timeRange.endDate;	

	// Update the date input fields to show current time range
	if (startDateInput) startDateInput.value = "";//todayStr(timeRange.startDate);
	if (endDateInput) endDateInput.value = "";//todayStr(timeRange.endDate);

	if (dateFilterBtn) {
		dateFilterBtn.addEventListener('click', () => {
			if (dateFilterContainer) {
			const isVisible = dateFilterContainer.style.display !== 'none';
			dateFilterContainer.style.display = isVisible ? 'none' : 'block';
			}
		});
	}

	// 应用日期筛选按钮点击事件
	if (applyDateFilterBtn) {
	applyDateFilterBtn.addEventListener('click', async () => {
		const startDate = startDateInput ? startDateInput.value : null;
		const endDate = endDateInput ? endDateInput.value : null;
		
		dateFilter.startDate = startDate || null;
		dateFilter.endDate = endDate || null;
		laborsCurrentPage = 1; // 应用筛选时重置为第一页
		await callback();
	});
	}

	// 清空搜索和日期筛选按钮点击事件
	if (clearSearchBtn) {
	clearSearchBtn.addEventListener('click', async () => {
		searchInput.value = '';
		searchKeyword = '';
		laborsCurrentPage = 1; // 清空搜索时重置为第一页
		await callback();
	});
	}

	// 清除日期筛选按钮点击事件
	if (clearDateFilterBtn) {
	clearDateFilterBtn.addEventListener('click', async () => {
		if (startDateInput) startDateInput.value = '';
		if (endDateInput) endDateInput.value = '';
		dateFilter.startDate = null;
		dateFilter.endDate = null;
		laborsCurrentPage = 1; // 清除筛选时重置为第一页
		await callback();
	});
	}
}


/********************************************************************************
 *                             export CSV 
 *                             数据导出为文件
 * *****************************************************************************/

// 导出功能UI事件绑定
function exportEventBind(){
	// 导出模态框显示按钮
	if (exportBtn) {
	exportBtn.onclick = () => { exportDateFilterModal.style.display = 'flex'; }
	}

	/* 导出弹窗 */
	exportCancelBtn.addEventListener('click', () => exportDateFilterModal.style.display = 'none');
	exportApplyBtn.addEventListener('click', () => {
		const start = exportStartDateInput.value ? exportStartDateInput.value + ' 00:00:00' : null;
		const end   = exportEndDateInput.value   ? exportEndDateInput.value   + ' 23:59:59' : null;
		exportDateFilterModal.style.display = 'none';
		exportCSVRange(start, end);
	});
}

// processLaborForExport 函数已弃用，逻辑已移至 uiUtil.js 中的 generateLaborExportHtml 函数

// generateLaborExportHtml 函数已移至 uiUtil.js 中实现

// bind exports
async function exportCSV(range) {
	const labors = await loadLabors();
	let filtered = labors;
	const todayStart = getTodayRange(); const weekStart = getWeekStart();
	if (range==='today') {
		const tkey = getTodayKey();
		filtered = labors.filter(l=>{ const k = beijingKeyFromString(l.start_at); return k && k === tkey; });
	}
	if (range==='week'){
		const wkey = getWeekStartKey();
		filtered = labors.filter(l=>{ const k = beijingKeyFromString(l.start_at); return k && k >= wkey; });
	}
	// if nothing to export, let user know
	if (filtered.length === 0){ alert('没有可导出的记录'); return; }

	const html = generateLaborExportHtml(filtered, usersMap);
	const filename = range==='today' ? 'labors_today' : (range==='week' ? 'labors_week' : 'labors');
	await exportTableToExcel(html, filename, true);
}

// export by explicit datetime range (DB-format strings 'YYYY-MM-DD HH:MM:SS' assumed local)
async function exportCSVRange(start_dt_str, end_dt_str){
	// ask server to return only labors that fall in or overlap the requested range
	// the server expects start_dt and end_dt as query params in 'YYYY-MM-DD HH:MM:SS' local format
	// 如果提供了日期范围，进行筛选
	let paramsString = '';
	if (start_dt_str && end_dt_str) {
		const params = new URLSearchParams();
		params.set('start_dt', start_dt_str);
		params.set('end_dt', end_dt_str);
		paramsString = params.toString();
	}
	
	const apiUrl = '/api/labors?' + paramsString;
	const r = await fetch(apiUrl, {credentials:'include'});
	if (!r.ok){ alert('从服务器获取记录失败'); return; }
	const j = await r.json();
	const filtered = j.labors || [];
	if (filtered.length === 0){ alert('没有可导出的记录'); return; }

	const html = generateLaborExportHtml(filtered, usersMap);
	await exportTableToExcel(html, 'labors_range', true);
}

/********************************************************************************
 *                             webpage trigger function
 *                             页面加载时执行函数
 * *****************************************************************************/

(async function livePage_init(params) {
	usersMap = await loadUsersMap();
	laborsData = await loadLabors();
	dailySummary = await getDailySummary(todayStr());
	weeklySummary = await getWeeklySummary(mondayStr());
	yesterdaySummary = await getDailySummary(yesterdayStr());
	lastWeekSummary = await getWeeklySummary(lastMondayStr());
	// 非权限数据过滤
	// 筛选 usersMap
	usersMap = Object.fromEntries(
		Object.entries(usersMap || {}).filter(([wechatId]) =>
			validWechatIds.has(wechatId)
		)
	);
	laborsData = laborsData.filter(labor => validWechatIds.has(labor.worker_wechat));
	dailySummary = dailySummary.filter(record => validWechatIds.has(record.worker_wechat));
	weeklySummary = weeklySummary.filter(record => validWechatIds.has(record.worker_wechat));
	yesterdaySummary = yesterdaySummary.filter(record => validWechatIds.has(record.worker_wechat));
	lastWeekSummary = lastWeekSummary.filter(record => validWechatIds.has(record.worker_wechat));
	bind_laborsTable_events(refreshLaborsTable);
	await refreshUsersTable();
	await refreshLaborsTable();
	exportEventBind();
})()

