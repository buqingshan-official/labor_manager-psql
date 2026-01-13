/***********************************************************************
 *  eval-recordsPage.js  –– 瘦身版
 *  职责：列表/搜索/分页/详情/导出，不再关心任何图片细节
 *********************************************************************/
// data
let laborsData = [];
let allEvaluationRecords = [];

// dom
const evalRecordsTableHead = document.getElementById('evalRecordsTableHead');
const evalRecordsTableBody = document.getElementById('evalRecordsTableBody');

const headerMap = {
	"操作" : "",
	"评价人" : "evaluator_name",
	"成员昵称" : "nickname",
	"劳动名称" : "laborName",
	"劳动内容" : "laborContent",
	"评价系数" : "eval_coeff",
	"原工分" : "",
	"新工分" : "",
	"创建时间" : "created_at",
	"修改时间" : "updated_at",
} 

/* 筛选 FOM */
const evalRecordsContent   = document.getElementById('evalRecordsContent');
const searchInput          = document.getElementById('searchInput');
// 搜索锁定字段
const fieldFilterRangeDefault = ["评价人", "成员昵称", "劳动名称"];
const fieldCheckList       = document.getElementById('fieldCheckList');
const fieldFilterBtn       = document.getElementById('fieldFilterBtn');
const fieldFilterModal     = document.getElementById('fieldFilterModal');
const searchEvaluator      = document.getElementById('searchEvaluator');
const searchNickname       = document.getElementById('searchNickname');
const searchLaborName      = document.getElementById('searchLaborName');
const searchLaborContent   = document.getElementById('searchLaborContent');
const applyFieldFilterBtn  = document.getElementById('applyFieldFilterBtn');
const clearFieldFilterBtn  = document.getElementById('clearFieldFilterBtn');
const closeFieldFilterBtn  = document.getElementById('closeFieldFilterBtn');
const fieldModalCloseBtn   = fieldFilterModal.querySelector('.close');
// 日期筛选
const dateFilterBtn        = document.getElementById('dateFilterBtn');
const dateFilterModal      = document.getElementById('dateFilterModal');
const startDateInput       = document.getElementById('startDate');
const endDateInput         = document.getElementById('endDate');
// 实施筛选
const applyFilterBtn       = document.getElementById('applyFilterBtn');
const clearFilterBtn       = document.getElementById('clearFilterBtn');
const closeFilterBtn       = document.getElementById('closeFilterBtn');
const filterModalCloseBtn  = dateFilterModal.querySelector('.close');

// 导出按钮
const exportEvalRecordsBtn = document.getElementById('exportEvalRecordsBtn');
/* 导出日期弹窗 DOM */
const exportDateFilterModal = document.getElementById('exportDateFilterModal');
const exportStartDateInput  = document.getElementById('exportStartDate');
const exportEndDateInput    = document.getElementById('exportEndDate');
const exportApplyBtn        = document.getElementById('exportApplyBtn');
const exportCancelBtn       = document.getElementById('exportCancelBtn');

/* 详情弹窗 DOM */
const viewEvalModal           = document.getElementById('viewEvalModal');
const viewEvalModalCloseBtn   = viewEvalModal.querySelector('.close');
const closeDetailBtn   = document.getElementById('closeDetailBtn');
const evalDetailContent = document.getElementById('evalDetailContent');

/* 数据与分页 */
let currentFilters = { searchTerm: '', startDate: null, endDate: null, selectedFields: ['evaluator', 'nickname', 'laborName', 'laborContent'] };
let filteredRecords = [];
let currentPage = 1;
const recordsPerPage = 50;

/* ---------- 初始化 ---------- */
function bindEvents() {
	searchInput.addEventListener('input', () => {
		currentFilters.searchTerm = searchInput.value;
		filterEvaluationRecords();
	});

	fieldFilterBtn.addEventListener('click', () => fieldFilterModal.style.display = 'block');
	applyFieldFilterBtn.addEventListener('click', () => applyFieldFilter());
	clearFieldFilterBtn.addEventListener('click', () => clearFieldFilter());
	closeFieldFilterBtn.addEventListener('click', () => fieldFilterModal.style.display = 'none');
	fieldModalCloseBtn.addEventListener('click', () => fieldFilterModal.style.display = 'none');

	dateFilterBtn.addEventListener('click', () => dateFilterModal.style.display = 'block');
	applyFilterBtn.addEventListener('click', () => applyDateFilter());
	clearFilterBtn.addEventListener('click', () => clearDateFilter());
	closeFilterBtn.addEventListener('click', () => dateFilterModal.style.display = 'none');
	filterModalCloseBtn.addEventListener('click', () => dateFilterModal.style.display = 'none');
	viewEvalModalCloseBtn.addEventListener('click', () => viewEvalModal.style.display = 'none');
	closeDetailBtn.addEventListener('click', () => viewEvalModal.style.display = 'none');

	// 导出按钮事件绑定
	exportEvalRecordsBtn.addEventListener('click', () => exportDateFilterModal.style.display = 'flex');

	/* 点击遮罩关闭 */
	document.addEventListener('click', e => {
		if (e.target === fieldFilterModal) fieldFilterModal.style.display = 'none';
		if (e.target === dateFilterModal) dateFilterModal.style.display = 'none';
		if (e.target === exportDateFilterModal) exportDateFilterModal.style.display = 'none';
		if (e.target === viewEvalModal) viewEvalModal.style.display = 'none';
	});

	/* 导出弹窗 */
	exportCancelBtn.addEventListener('click', () => exportDateFilterModal.style.display = 'none');
	exportApplyBtn.addEventListener('click', () => {
		const start = exportStartDateInput.value ? exportStartDateInput.value + ' 00:00:00' : null;
		const end   = exportEndDateInput.value   ? exportEndDateInput.value   + ' 23:59:59' : null;
		exportDateFilterModal.style.display = 'none';
		exportEvaluationRecords(start, end);
	});
}

/* ---------- 数据加载 ---------- */
function loadAllEvaluationRecords() {
	fetch('/api/evaluations', { credentials: 'include' })
		.then(r => r.ok ? r.json() : Promise.reject('网络错误'))
		.then(data => {
			if (data.evaluations) {
				allEvaluationRecords = data.evaluations;
				/* 1. 建 ID→name 映射表 */
				const id2name = new Map();
				(_allUsers || []).forEach(u => id2name.set(u.id, u.nickname));
				/* 2. add table evaluations column evaluator_name */
				allEvaluationRecords = data.evaluations.map(item => ({
					...item,
					evaluator_name: id2name.get(item.evaluator_id) || '未知用户'
				}));
				filterEvaluationRecords();
			} else {
				evalRecordsTableBody.innerHTML = '<tr><td colspan="8" style="text-align: center;">加载评价记录失败: ' + (data.error || '未知错误') + '</td></tr>';
			}
		})
		.catch(err => {
			console.error(err);
			evalRecordsTableBody.innerHTML = '<tr><td colspan="8" style="text-align: center;">加载评价记录失败: 网络错误</td></tr>';
		});
}

/* ---------- 搜索/过滤 ---------- */
function filterEvaluationRecords() {
	if (!allEvaluationRecords.length) {
		evalRecordsTableBody.innerHTML = '<tr><td colspan="8" style="text-align: center;">加载中...</td></tr>';
		return;
	}

	const { searchTerm, startDate, endDate, selectedFields } = currentFilters;
	const key = searchTerm.trim().toLowerCase();

	filteredRecords = allEvaluationRecords.filter(r => {
		// 获取关联的labor记录
		const labor = getLaborById(r.labor_id, laborsData);

		let searchOk = !key;
		if (key) {
			searchOk = selectedFields.some(field => {
				switch (field) {
					case 'evaluator':
						return (r.evaluator_name && r.evaluator_name.toLowerCase().includes(key)) ||
							   (r.evaluator_id && r.evaluator_id.toString().includes(key));
					case 'nickname':
						return labor.nickname && labor.nickname.toLowerCase().includes(key);
					case 'laborName':
						return labor.name && labor.name.toLowerCase().includes(key);
					case 'laborContent':
						return labor.content && labor.content.toLowerCase().includes(key);
					default:
						return false;
				}
			});
		}

		let dateOk = true;
		if (r.created_at) {
			const d = new Date(r.created_at);
			if (startDate && d < startDate) dateOk = false;
			if (endDate && d > endDate)   dateOk = false;
		}
		return searchOk && dateOk;
	});

	currentPage = 1;
	renderEvalRecordsWithPagination();
}

function applyDateFilter() {
	currentFilters.startDate = startDateInput.value ? new Date(startDateInput.value) : null;
	currentFilters.endDate   = endDateInput.value   ? new Date(endDateInput.value + 'T23:59:59') : null;
	filterEvaluationRecords();
	dateFilterModal.style.display = 'none';
}

function clearDateFilter() {
	[startDateInput.value, endDateInput.value] = ['', ''];
	currentFilters.startDate = currentFilters.endDate = null;
	filterEvaluationRecords();
	dateFilterModal.style.display = 'none';
}

function applyFieldFilter() {
	const selectedFields = [];
	if (searchEvaluator.checked) selectedFields.push('evaluator');
	if (searchNickname.checked) selectedFields.push('nickname');
	if (searchLaborName.checked) selectedFields.push('laborName');
	if (searchLaborContent.checked) selectedFields.push('laborContent');
	currentFilters.selectedFields = selectedFields;
	filterEvaluationRecords();
	fieldFilterModal.style.display = 'none';
}

function clearFieldFilter() {
	searchEvaluator.checked = true;
	searchNickname.checked = true;
	searchLaborName.checked = true;
	searchLaborContent.checked = true;
	currentFilters.selectedFields = ['evaluator', 'nickname', 'laborName', 'laborContent'];
	filterEvaluationRecords();
	fieldFilterModal.style.display = 'none';
}

/* ***********************************************
 * ---------- 渲染 ---------- 
 *
 ********************************************** */
// 
function renderEvalRecordsWithPagination() {
	const start = (currentPage - 1) * recordsPerPage;
	renderEvalRecords(filteredRecords.slice(start, start + recordsPerPage));
	renderPagination();
}

function renderEvalRecords(list) {
	const tbody = evalRecordsTableBody;
	if (!list || !list.length) {
		tbody.innerHTML = '<tr><td colspan="8" style="text-align: center;">暂无评价记录</td></tr>';
		return;
	}
	tbody.innerHTML = '';
	list.forEach(r => {
		let labor = getLaborById(r.labor_id, laborsData);
		const tr = document.createElement('tr');
		tr.innerHTML = `
			<td><button class="btn-small" style="background:var(--accent);color:#fff;border:none">查看</button></td>
			<td>${getNicknameById(r.evaluator_id) || '-'}</td>
			<td>${labor.nickname || '-'}</td>
			<td>${labor.name || '-'}</td>
			<td style="color:${+r.eval_coeff>1?'green':+r.eval_coeff<1?'red':'#555'}">${r.eval_coeff || '-'}</td>
			<td>${labor.points || '-'}</td>
			<td class="new-points">${labor.points&&r.eval_coeff?(labor.points*r.eval_coeff).toFixed(2):'-'}</td>
			<td>${r.created_at?new Date(r.created_at).toLocaleString('zh-CN'):'-'}</td>`;
		tr.querySelector('button').onclick = () => showEvalDetail(r);
		tbody.appendChild(tr);
	});
}

function renderPagination() {
	const total = Math.ceil(filteredRecords.length / recordsPerPage);
	const paginationControls = document.getElementById('paginationControls');
	paginationControls.innerHTML = `
		<button ${currentPage===1?'disabled':''} onclick="goToPage(${currentPage-1})" class="btn">上一页</button>
		<span>第 ${currentPage} / ${total} 页 (共 ${filteredRecords.length} 条记录)</span>
		<button ${currentPage===total?'disabled':''} onclick="goToPage(${currentPage+1})" class="btn">下一页</button>`;
	// 导出按钮已在 HTML 中，事件在 bindEvents 中绑定
}

window.goToPage = p => {
	const total = Math.ceil(filteredRecords.length / recordsPerPage);
	if (p < 1 || p > total) return;
	currentPage = p;
	renderEvalRecordsWithPagination();
};

/* ---------- 详情弹窗 ---------- */
async function showEvalDetail(r) {
	const labor = getLaborById(r.labor_id, laborsData);
	const created = r.created_at ? new Date(r.created_at).toLocaleString('zh-CN') : '-';
	const updated = r.updated_at ? new Date(r.updated_at).toLocaleString('zh-CN') : '-';
	const newPoints = labor.points && r.eval_coeff ? (labor.points * r.eval_coeff).toFixed(2) : '-';

	// 计算工时
	let hours = '-';
	if (labor.start_at && labor.end_at) {
		const start = new Date(labor.start_at);
		const end = new Date(labor.end_at);
		if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
			const diffMs = end - start;
			hours = (diffMs / (1000 * 60 * 60)).toFixed(2);
		}
	}

	evalDetailContent.innerHTML = `
		<div style="display:flex;flex-direction:column;gap:12px">
			<div style="display:flex;flex-wrap:wrap;gap:20px">
				<div style="flex:1;min-width:250px">
					<h3>基本信息</h3>
					<div class="detail-item"><span class="detail-label">评价人:</span> ${getNicknameById(r.evaluator_id)||'-'}</div>
					<div class="detail-item"><span class="detail-label">被评价人:</span> ${labor.nickname||'-'}</div>
					<div class="detail-item"><span class="detail-label">劳动名称:</span> ${labor.name||'-'}</div>
					<div class="detail-item"><span class="detail-label">劳动内容:</span> ${labor.content?`<p style="margin:4px 0">${labor.content}</p>`:'-'}</div>
					<div class="detail-item"><span class="detail-label">开始时间:</span> ${labor.start_at ? new Date(labor.start_at).toLocaleString('zh-CN') : '-'}</div>
					<div class="detail-item"><span class="detail-label">结束时间:</span> ${labor.end_at ? new Date(labor.end_at).toLocaleString('zh-CN') : '-'}</div>
					<div class="detail-item"><span class="detail-label">工时:</span> ${hours} 小时</div>
					<div class="detail-item"><span class="detail-label">权重:</span> ${labor.weight || '-'}</div>
					<div class="detail-item"><span class="detail-label">评价系数:</span> <span style="color:${+r.eval_coeff>1?'green':+r.eval_coeff<1?'red':'#555'}">${r.eval_coeff||'-'}</span></div>
					<div class="detail-item"><span class="detail-label">原工分:</span> ${labor.points||'-'}</div>
					<div class="detail-item"><span class="detail-label">新工分:</span> ${newPoints!== '-'?`<span class="new-points">${newPoints}</span>`:'-'}</div>
					<div class="detail-item"><span class="detail-label">创建时间:</span> ${created}</div>
					<div class="detail-item"><span class="detail-label">修改时间:</span> ${updated}</div>
				</div>
				<div style="flex:1;min-width:250px">
					<h3>评价内容</h3>
					<div class="detail-item"><span class="detail-label">评价理由:</span> ${r.reason?`<p style="margin:4px 0">${r.reason}</p>`:'-'}</div>
					<div class="detail-item"><span class="detail-label">事实依据:</span> ${r.evidence?`<p style="margin:4px 0">${r.evidence}</p>`:'-'}</div>
					<div class="detail-item">
						<span class="detail-label">事实依据图片:</span>
						<div id="modalEvidenceImages" class="eval-images-container" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:10px"></div>
					</div>
				</div>
			</div>
		</div>`;

	/* 加载并显示评价图片 */
	loadEvaluationImages(r.id, document.getElementById('modalEvidenceImages'));

	/* 删除按钮权限 */
	const session = await getSession();
	const isSelf  = session && +session.id === +r.evaluator_id;
	let delBtn    = document.getElementById('deleteEvalBtn');
	if (!delBtn) {
		delBtn = document.createElement('button');
		delBtn.id = 'deleteEvalBtn';
		delBtn.className = 'btn danger';
		delBtn.textContent = '删除';
		document.querySelector('.modal-footer').insertBefore(delBtn, document.getElementById('closeDetailBtn'));
	}
	delBtn.style.display = isSelf ? 'inline-block' : 'none';
	delBtn.onclick = isSelf ? async () => {
		if (!confirm('确定要删除这条评价记录吗？')) return;
		try {
			const res = await fetch('/api/evaluations/' + r.id, {
				method : 'DELETE',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' }
			});
			const j = await res.json();
			if (j.ok) { viewEvalModal.style.display = 'none'; loadAllEvaluationRecords(); }
			else alert('删除失败：' + (j.error || '未知错误'));
		} catch (e) {
			console.error(e);
			alert('删除失败：网络错误');
		}
	} : null;

	viewEvalModal.style.display = 'block';
}

/* ****************************************************************
 * -------------------------- 导出表格 -----------------------------
 *
 ******************************************************************/
window.exportEvaluationRecords = async (startDateTime, endDateTime) => {
	let rows = allEvaluationRecords;
	if (startDateTime || endDateTime) {
		const start = startDateTime ? new Date(startDateTime) : null;
		const end   = endDateTime   ? new Date(endDateTime)   : null;
		rows = allEvaluationRecords.filter(r => {
			if (!r.created_at) return false;
			const d = new Date(r.created_at);
			return (!start || d >= start) && (!end || d <= end);
		});
	}
	if (!rows.length) { alert('没有可导出的评价记录'); return; }

	const html = await generateEvalRecordsTableHtml(rows, laborsData);

	await exportTableToExcel(html, '评价记录', true); // processImages = true
};

/********************************************************************************
 *                             webpage trigger function
 *                             页面加载时执行函数
 * 
 * deleteEvaluation()
 *  |
 *  \>
 * loadAllEvaluationRecords() -> filterEvaluationRecords() -> renderEvalRecordsWithPagination()
 * *****************************************************************************/

(async function evalRecordsPage_init(params) {
	laborsData = await loadLabors();
	// 过滤非权限数据
	laborsData = laborsData.filter(labor => validWechatIds.has(labor.worker_wechat));
	loadAllEvaluationRecords();
	bindEvents();
})()