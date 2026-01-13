// Evaluation page

/*****************************************************************************
 *                             global var
 *                             全局变量
 ******************************************************************************/
// data
let allLaborsData = []; // 存储所有劳动记录数据
let allEvaluationRecords = []; // store all evaluations

const evaluationContent = qs('evaluationContent'); // qs函数只接受ID，不需要#前缀

// 图片上传相关变量
let uploadedImages = []; // 存储已上传的图片URL
let laborsCurrentPage = 1;
const laborsPageLimit = 50;
const evaluations = new Map(); // 存储评价数据，key为labor id，value为评价数组

const evaluationTbody = qs("evaluationTbody");
const evaluationTpagi = qs("evaluationTpagi");

// 关键词搜索筛选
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

// 绑定导出新工分记录按钮点击事件
const exportEvalBtn = document.getElementById('exportEvalBtn');
/* 导出日期弹窗 DOM */
const exportDateFilterModal = document.getElementById('exportDateFilterModal');
const exportStartDateInput  = document.getElementById('exportStartDate');
const exportEndDateInput    = document.getElementById('exportEndDate');
const exportApplyBtn        = document.getElementById('exportApplyBtn');
const exportCancelBtn       = document.getElementById('exportCancelBtn');

// 子页面链接
const viewAllEvalsBtn = document.getElementById('viewAllEvalsBtn');
const compareScoresBtn = document.getElementById('compareScoresBtn');
/********************************************************************************
 *                             frontend url route
 *                             前端路由
 * *****************************************************************************/

// 加载评价数据
async function loadEvaluations() {
	const r = await fetch('/api/evaluations', {credentials: 'include'});
	if (!r.ok) return [];
	const j = await r.json();
	const evalList = j.evaluations || [];
	// 将评价数据按labor_id分组存入Map
	evaluations.clear();
	evalList.forEach(evalItem => {
		if (!evaluations.has(evalItem.labor_id)) {
		evaluations.set(evalItem.labor_id, []);
		}
		evaluations.get(evalItem.labor_id).push(evalItem);
	});
	return evalList;
}

// 注意：图片处理函数已移至imageUtil.js中统一管理

// 导出新工分记录
async function exportEvaluationRecords(start_dt_str, end_dt_str) {
try {
	console.log('开始导出新工分记录...');
	// 加载所有数据
	const laborData = await loadLabors();
	let labors = laborData || [];
	
	// 如果提供了日期范围，进行筛选
	if (start_dt_str && end_dt_str) {
	const startDateTime = parseLocalDateTime(start_dt_str);
	const endDateTime = parseLocalDateTime(end_dt_str);
	labors = labors.filter(labor => {
		const laborStart = parseLocalDateTime(labor.start_at);
		const laborEnd = parseLocalDateTime(labor.end_at);
		// 检查劳动记录是否在时间范围内，或者与时间范围有重叠
		return laborStart && (laborStart <= endDateTime) && (!laborEnd || laborEnd >= startDateTime);
	});
	}
	
	const evalData = await loadEvaluations();
	// 创建临时评价Map
	const evalMap = new Map();
	evalData.forEach(evalItem => {
	if (!evalMap.has(evalItem.labor_id)) {
		evalMap.set(evalItem.labor_id, []);
	}
	evalMap.get(evalItem.labor_id).push(evalItem);
	});

	const xlsContent = generateNewPointsTableHtml(labors, evalMap);

	await exportTableToExcel(xlsContent, '新工分记录', true); // processImages = true

	console.log('导出完成');
} catch (error) {
	console.error('导出新工分记录时发生错误:', error);
	alert('导出失败，请重试');
}
}

// 保存评价
async function saveEvaluation(laborId, evaluationData) {
try {
	const r = await fetch('/api/evaluations', {
	method: 'POST',
	credentials: 'include',
	headers: {'Content-Type': 'application/json'},
	body: JSON.stringify({...evaluationData, labor_id: laborId})
	});
	
	if (!r.ok) {
	console.error('API请求失败:', r.status, r.statusText);
	return null;
	}
	
	const j = await r.json();
	
	if (!j.ok) {
	console.error('评价保存失败:', j.error);
	
	// 如果是未授权错误，提示用户重新登录
	if (j.error === 'unauthorized') {
		alert('登录已过期，请重新登录');
		// 跳转到登录页面
		window.location.href = 'auth.html';
	}
	
	return null;
	}
	
	// 更新本地Map
	if (!evaluations.has(laborId)) {
	evaluations.set(laborId, []);
	}
	
	// 获取当前用户ID（这里假设用户ID可以从某个全局变量获取）
	// 由于当前代码没有直接获取用户ID的方式，我们暂时使用一个标记来更新最新的评价
	// 实际项目中应该从sessionStorage或API获取当前登录用户的ID
	const updatedEval = {...evaluationData, id: j.id};
	const laborEvals = evaluations.get(laborId);
	const existingIndex = laborEvals.findIndex(evalItem => evalItem.id === j.id);
	
	if (existingIndex !== -1) {
	laborEvals[existingIndex] = updatedEval;
	} else {
	laborEvals.push(updatedEval);
	}
	
	evaluations.set(laborId, laborEvals);
	return j.id; // 返回评价ID
} catch (error) {
	console.error('评价保存过程中发生错误:', error);
	return null;
}
}

// 渲染基本统计模块
function renderBasicStats(labors, evaluations) {
const basicStatsEl = document.getElementById('basicStats');
if (!basicStatsEl) return;

let totalOriginalHours = 0;
let totalNewHours = 0;
let totalEvalCoeff = 0;
let evalCount = 0;

labors.forEach(labor => {
	const laborEvals = evaluations.get(labor.id) || [];
	
	let hoursVal = labor.hours;
	if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor.start_at && labor.end_at) {
	const isOvertime = labor.name && labor.name.includes('加班');
	if (isOvertime) {
		hoursVal = 0;
	} else {
		const st = parseLocalDateTime(labor.start_at);
		const ed = parseLocalDateTime(labor.end_at);
		let hours = (ed - st) / 3600000;
		if (hours < 0) hours += 24;
		hoursVal = Math.round(hours * 100) / 100;
	}
	}
	
	const hours = !isNaN(parseFloat(hoursVal)) ? parseFloat(hoursVal) : 0;
	const weight = parseFloat(labor.weight) || 1;
	const originalPoints = hours * weight;
	totalOriginalHours += originalPoints;
	
	const evalCoeff = laborEvals.length > 0 
	? laborEvals.reduce((sum, evalItem) => sum + evalItem.eval_coeff, 0) / laborEvals.length 
	: 1;
	const newPoints = hours * weight * evalCoeff;
	totalNewHours += newPoints;
	
	if (laborEvals.length > 0) {
	totalEvalCoeff += evalCoeff;
	evalCount++;
	}
});

const avgEvalCoeff = evalCount > 0 ? totalEvalCoeff / evalCount : 1;

basicStatsEl.innerHTML = `
	<div style="display: flex; flex-direction: column; gap: 10px;">
	<div style="display: flex; justify-content: space-between; padding: 8px; background: var(--bg-secondary); border-radius: 4px;">
		<span>总劳动记录数：</span>
		<strong>${labors.length}</strong>
	</div>
	<div style="display: flex; justify-content: space-between; padding: 8px; background: var(--bg-secondary); border-radius: 4px;">
		<span>总原工时：</span>
		<strong>${totalOriginalHours.toFixed(2)}</strong>
	</div>
	<div style="display: flex; justify-content: space-between; padding: 8px; background: var(--bg-secondary); border-radius: 4px;">
		<span>总新工时：</span>
		<strong>${totalNewHours.toFixed(2)}</strong>
	</div>
	<div style="display: flex; justify-content: space-between; padding: 8px; background: var(--bg-secondary); border-radius: 4px;">
		<span>平均评价系数：</span>
		<strong>${avgEvalCoeff.toFixed(2)}</strong>
	</div>
	</div>
`;
}

// 渲染评价比例饼状图
function renderEvalRatio(labors, evaluations) {
	const evalRatioEl = document.getElementById('evalRatio');
	if (!evalRatioEl) return;

	let evaluatedCount = 0;
	let unevaluatedCount = 0;

	labors.forEach(labor => {
		const laborEvals = evaluations.get(labor.id) || [];
		if (laborEvals.length > 0) {
		evaluatedCount++;
		} else {
		unevaluatedCount++;
		}
	});

	const total = evaluatedCount + unevaluatedCount;
	const evaluatedPercent = total > 0 ? (evaluatedCount / total * 100).toFixed(2) : '0.00';
	const unevaluatedPercent = total > 0 ? (unevaluatedCount / total * 100).toFixed(2) : '0.00';

	const evaluatedColor = '#22c55e';
	const unevaluatedColor = '#ef4444';

	evalRatioEl.innerHTML = `
	<div style="display: flex; flex-direction: column; align-items: center; gap: 15px;">
	<svg width="150" height="150" viewBox="0 0 150 150" style="transform: rotate(-90deg);">
		${total > 0 ? `
		<circle cx="75" cy="75" r="60" fill="none" stroke="${evaluatedColor}" stroke-width="30"
			stroke-dasharray="${evaluatedPercent * 3.77} ${100 * 3.77}"
			stroke-dashoffset="0" />
		<circle cx="75" cy="75" r="60" fill="none" stroke="${unevaluatedColor}" stroke-width="30"
			stroke-dasharray="${unevaluatedPercent * 3.77} ${100 * 3.77}"
			stroke-dashoffset="-${evaluatedPercent * 3.77}" />
		` : `
		<circle cx="75" cy="75" r="60" fill="none" stroke="#e5e7eb" stroke-width="30" />
		`}
	</svg>
	<div style="display: flex; gap: 20px; font-size: 14px;">
		<div style="display: flex; align-items: center; gap: 5px;">
		<span style="width: 12px; height: 12px; background: ${evaluatedColor}; border-radius: 50%;"></span>
		<span>已评价：${evaluatedPercent}%</span>
		</div>
		<div style="display: flex; align-items: center; gap: 5px;">
		<span style="width: 12px; height: 12px; background: ${unevaluatedColor}; border-radius: 50%;"></span>
		<span>未评价：${unevaluatedPercent}%</span>
		</div>
	</div>
	</div>
`;
}

// 渲染工时排名
function renderHoursRanking(labors, evaluations) {
	const hoursRankingEl = document.getElementById('hoursRanking');
	if (!hoursRankingEl) return;

	const memberHours = {};

	labors.forEach(labor => {
		const memberName = labor.nickname || labor.worker_wechat;
		const laborEvals = evaluations.get(labor.id) || [];
		
		let hoursVal = labor.hours;
		if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor.start_at && labor.end_at) {
		const isOvertime = labor.name && labor.name.includes('加班');
		if (isOvertime) {
			hoursVal = 0;
		} else {
			const st = parseLocalDateTime(labor.start_at);
			const ed = parseLocalDateTime(labor.end_at);
			let hours = (ed - st) / 3600000;
			if (hours < 0) hours += 24;
			hoursVal = Math.round(hours * 100) / 100;
		}
		}
		
		const hours = !isNaN(parseFloat(hoursVal)) ? parseFloat(hoursVal) : 0;
		const weight = parseFloat(labor.weight) || 1;
		const evalCoeff = laborEvals.length > 0 
		? laborEvals.reduce((sum, evalItem) => sum + evalItem.eval_coeff, 0) / laborEvals.length 
		: 1;
		const newPoints = hours * weight * evalCoeff;
		
		if (!memberHours[memberName]) {
		memberHours[memberName] = 0;
		}
		memberHours[memberName] += newPoints;
	});

	const sortedMembers = Object.entries(memberHours)
		.sort((a, b) => b[1] - a[1])
		.slice(0, 10);

	let rankingHtml = '';
	sortedMembers.forEach((member, index) => {
		const rank = index + 1;
		const rankColor = rank === 1 ? '#ffd700' : rank === 2 ? '#c0c0c0' : rank === 3 ? '#cd7f32' : '#6b7280';
		rankingHtml += `
		<div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; 
			${index % 2 === 0 ? 'background: var(--bg-secondary);' : ''} border-radius: 4px; font-size: 11px;">
			<div style="display: flex; align-items: center; gap: 8px;">
			<span style="width: 20px; height: 20px; display: flex; align-items: center; justify-content: center; 
				background: ${rankColor}; color: white; border-radius: 50%; font-size: 12px; font-weight: bold;">
				${rank}
			</span>
			<span>${member[0]}</span>
			</div>
			<strong>${member[1].toFixed(2)}</strong>
		</div>
		`;
	});

	if (sortedMembers.length === 0) {
		rankingHtml = '<p style="text-align: center; color: var(--muted);">暂无数据</p>';
	}

	hoursRankingEl.innerHTML = `
		<div style="display: flex; flex-direction: column; gap: 5px;">
		${rankingHtml}
		</div>
	`;
}

// 渲染评价表格
async function renderEvaluationTable() {
try {
	console.log('开始加载劳动记录数据...');
	let filteredLabors = filterLaborsByKeyword(allLaborsData, searchKeyword);
	filteredLabors = filterLaborsByDate(filteredLabors, dateFilter.startDate, dateFilter.endDate);
	console.log('劳动记录数据加载完成:', filteredLabors);
	const labors = filteredLabors || [];
	// 调试信息：查看数据结构
	console.log('第一条劳动记录数据结构:', labors[0]);
	console.log('第一条记录的hours字段值:', labors[0]?.hours);
	console.log('第一条记录的hours字段类型:', typeof labors[0]?.hours);
	console.log('第一条记录的hours字段是否为真值:', Boolean(labors[0]?.hours));
	console.log('第一条记录的hours字段是否为空字符串:', labors[0]?.hours === '');
	const totalRecords = labors.length || 0;
	const totalPages = Math.ceil(totalRecords / laborsPageLimit); // 计算总页数
	// 确保当前页码不超过总页数
	if (laborsCurrentPage > totalPages) {
	laborsCurrentPage = totalPages;
	}

	console.log('开始加载评价数据...');
	await loadEvaluations();
	console.log('评价数据加载完成:', evaluations);

	renderBasicStats(labors, evaluations);
	renderEvalRatio(labors, evaluations);
	renderHoursRanking(labors, evaluations);

	// 获取当前页的数据
	const startIndex = (laborsCurrentPage - 1) * laborsPageLimit;
	const endIndex = startIndex + laborsPageLimit;
	const currentPageLabors = labors.slice(startIndex, endIndex);
	console.log(`当前显示第 ${laborsCurrentPage} 页，共 ${totalPages} 页，每页 ${laborsPageLimit} 条记录`);

	let rows = '';
	currentPageLabors.forEach(labor => {
	const laborEvals = evaluations.get(labor.id) || [];
	// 计算平均评价系数
	const evalCoeff = laborEvals.length > 0 
		? laborEvals.reduce((sum, evalItem) => sum + evalItem.eval_coeff, 0) / laborEvals.length 
		: 1;
	// Check if this is an overtime record
	const isOvertime = labor.name && labor.name.includes('加班');
	// 计算工时，参考劳动实况页面逻辑
	let hoursVal = labor.hours;
	if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor.start_at && labor.end_at) {
	if (isOvertime) {
		// For overtime records, don't automatically calculate hours
		// They need to be filled manually
		hoursVal = 0;
	} else {
		const st = parseLocalDateTime(labor.start_at);
		const ed = parseLocalDateTime(labor.end_at);
		let hours = (ed - st)/3600000;
		if (hours < 0) hours += 24;
		hoursVal = Math.round(hours*100)/100;
	}
	}
	const hours = !isNaN(parseFloat(hoursVal)) ? parseFloat(hoursVal) : 0;
	const weight = parseFloat(labor.weight) || 1;
	const newPoints = (hours * weight * parseFloat(evalCoeff)).toFixed(2);

	rows += `
		<tr data-labor-id="${labor.id}">
		<td>${labor.start_at ? formatShort(labor.start_at) : ''}</td>
		<td>${labor.end_at ? formatShort(labor.end_at) : '进行中'}</td>
		<td>${labor.nickname || labor.worker_wechat}</td>
		<td>${labor.name || '未命名'}</td>
		<td>${labor.content || '-'}</td>
		<td>${(() => {
		const isOvertime = labor.name && labor.name.includes('加班');
		let hoursVal = labor.hours;
		if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor.start_at && labor.end_at) {
			if (isOvertime) {
			// For overtime records, don't automatically calculate hours
			// They need to be filled manually
			hoursVal = 0;
			} else {
			const st = parseLocalDateTime(labor.start_at);
			const ed = parseLocalDateTime(labor.end_at);
			let hours = (ed - st)/3600000;
			if (hours < 0) hours += 24;
			hoursVal = Math.round(hours*100)/100;
			}
		}
		return !isNaN(parseFloat(hoursVal)) ? parseFloat(hoursVal).toFixed(2) : '0.00';
		})()}</td>
		<td>${!isNaN(parseFloat(labor.weight)) ? parseFloat(labor.weight).toFixed(2) : '1.00'}</td>
		<td>${(() => {
		const isOvertime = labor.name && labor.name.includes('加班');
		let hoursVal = labor.hours;
		if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor.start_at && labor.end_at) {
			if (isOvertime) {
			// For overtime records, don't automatically calculate hours
			// They need to be filled manually
			hoursVal = 0;
			} else {
			const st = parseLocalDateTime(labor.start_at);
			const ed = parseLocalDateTime(labor.end_at);
			let hours = (ed - st)/3600000;
			if (hours < 0) hours += 24;
			hoursVal = Math.round(hours*100)/100;
			}
		}
		const weightVal = !isNaN(parseFloat(labor.weight)) ? parseFloat(labor.weight) : 1.00;
		if (isOvertime) {
			return !isNaN(parseFloat(hoursVal)) ? '0.00' : '0.00';
		} else {
			return !isNaN(parseFloat(hoursVal)) ? Math.round(parseFloat(hoursVal) * weightVal * 100)/100 : '0.00';
		}
		})()}</td>
		<td>
			<span class="eval-coeff-value" style="color: ${evalCoeff > 1 ? '#22c55e' : evalCoeff < 1 ? '#ef4444' : '#6b7280'}">
			${evalCoeff.toFixed(2)}
			</span>
		</td>
		<td>
			<span class="new-points">${newPoints}</span>
		</td>
		<td>
			<button class="open-eval-modal btn" data-labor-id="${labor.id}">评价</button>
		</td>
		<td>
			<button class="view-eval-modal btn" data-labor-id="${labor.id}">查看评价</button>
		</td>
		</tr>
	`;
	});
	evaluationTbody.innerHTML = rows;

	// 生成分页控件
	let pagination = '';
	if (totalPages > 1) {
		pagination = `
			<button ${laborsCurrentPage === 1 ? 'disabled' : ''} id="prevPageBtn" class="btn">上一页</button>
			<span>第 ${laborsCurrentPage} / ${totalPages} 页 (共 ${totalRecords} 条记录)</span>
			<button ${laborsCurrentPage === totalPages ? 'disabled' : ''} id="nextPageBtn" class="btn">下一页</button>
		`;
		evaluationTpagi.innerHTML = pagination;
	}

	// 绑定分页按钮事件
	const prevPageBtn = document.getElementById('prevPageBtn');
	const nextPageBtn = document.getElementById('nextPageBtn');
	
	if (prevPageBtn) {
	prevPageBtn.addEventListener('click', () => {
		if (laborsCurrentPage > 1) {
		laborsCurrentPage--;
		renderEvaluationTable();
		}
	});
	}
	
	if (nextPageBtn) {
	nextPageBtn.addEventListener('click', () => {
		if (laborsCurrentPage < totalPages) {
		laborsCurrentPage++;
		renderEvaluationTable();
		}
	});
	}



	// 绑定模态窗口保存评价事件 - 确保只绑定一次
	const saveEvalBtn = document.getElementById('saveEvalBtn');
	if (!saveEvalBtn.dataset.listenerAttached) {
	saveEvalBtn.addEventListener('click', async () => {
		// 从模态窗口获取数据
		const laborId = parseInt(document.getElementById('modalLaborId').value);
		const evalCoeff = document.getElementById('modalEvalCoeff').value;
		const reason = document.getElementById('modalEvalReason').value;
		const evidence = document.getElementById('modalEvalEvidence').value;

		// 验证必填项
		let coeff;
		if (evalCoeff === undefined || evalCoeff === null || evalCoeff === '') {
		// 使用默认值1
		coeff = 1;
		} else {
		coeff = parseFloat(evalCoeff);
		if (isNaN(coeff)) {
			alert('请输入有效的评价系数');
			return;
		}
		if (coeff < 0.1) {
			alert('评价系数不能小于0.1');
			return;
		}
		if (coeff > 2) {
			alert('评价系数不能大于2');
			return;
		}
		}
		if (!reason.trim()) {
		alert('请输入评价理由');
		return;
		}
		if (!evidence.trim()) {
		alert('请输入事实依据');
		return;
		}

		const evaluationData = {
		eval_coeff: coeff,
		reason: reason.trim(),
		evidence: evidence.trim()
		};

		try {
		// saveEvaluation 返回评价ID而不是布尔值
		const evaluationId = await saveEvaluation(laborId, evaluationData);
		if (evaluationId) {
			// 复用imageUtil.js逻辑上传图片（如果有）
			if (uploadedImages.length > 0) {
				// 过滤出File对象（新上传的图片）
				const fileList = uploadedImages.filter(img => img instanceof File);
				if (fileList.length > 0) {
					// 使用复用的uploadEvaluationImages函数
					await uploadEvaluationImages(evaluationId, fileList, document.getElementById('evalImagePreview'));
				}
			}

			alert('评价保存成功');
			// 更新表格中的新工分显示
			const tr = document.querySelector(`tr[data-labor-id="${laborId}"]`);
			if (tr) {
			const labor = labors.find(l => l.id === laborId);
			if (labor) {
				// 计算工时，参考劳动实况页面逻辑
				let hoursVal = labor.hours;
				if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor.start_at && labor.end_at) {
				const st = parseLocalDateTime(labor.start_at);
				const ed = parseLocalDateTime(labor.end_at);
				let hours = (ed - st)/3600000;
				if (hours < 0) hours += 24;
				hoursVal = Math.round(hours*100)/100;
				}
				const hours = !isNaN(parseFloat(hoursVal)) ? parseFloat(hoursVal) : 0;
				const weight = parseFloat(labor.weight) || 1;
				const newPoints = (hours * weight * coeff).toFixed(2);
				tr.querySelector('.new-points').textContent = newPoints;
			}
			}
			// 关闭模态窗口
			document.getElementById('evalModal').style.display = 'none';
			// 清空上传图片数组和预览
			uploadedImages = [];
			const previewContainer = document.getElementById('evalImagePreview');
			if (previewContainer) {
			previewContainer.innerHTML = '';
			}
			// 所有操作完成后刷新页面
			window.location.reload();
		} else {
			alert('评价保存失败，请检查网络连接或登录状态');
		}
		} catch (error) {
		console.error('评价保存过程中发生错误:', error);
		alert('评价保存过程中发生错误，请刷新页面重试');
		}
	});
	saveEvalBtn.dataset.listenerAttached = 'true';
	}



	// 评价按钮点击事件已经在页面初始化时绑定，避免重复绑定
	console.log('评价按钮事件监听器已在页面初始化时绑定');
	console.log('当前页面的labors数组:', labors);

	// 获取评价图片列表（为指定的评价ID数组获取图片）
	async function loadEvaluationImages(evaluationIds) {
	try {
		const allImages = [];
		// 为每个评价ID获取图片
		for (const evalId of evaluationIds) {
			const r = await fetch(`/api/get_evaluation_images?evaluation_id=${evalId}`, {credentials: 'include'});
			if (!r.ok) {
				console.error(`获取评价${evalId}图片失败，HTTP状态:`, r.status);
				continue;
			}
			const j = await r.json();
			const images = j.images || [];
			// 为每个图片添加evaluation_id字段
			images.forEach(img => {
				allImages.push({
					evaluation_id: evalId,
					image_path: img
				});
			});
		}
		console.log('加载的评价图片:', allImages);
		return allImages;
	} catch (error) {
		console.error('加载评价图片时发生错误:', error);
		return [];
	}
	}

	// 绑定进行评价按钮点击事件，打开进行评价模态窗口
	document.querySelectorAll('.open-eval-modal').forEach(btn => {
	btn.addEventListener('click', async (e) => {
		handleEvalButtonClick(e);
	})
	});

	// 绑定查看评价按钮点击事件，打开查看评价模态窗口
	document.querySelectorAll('.view-eval-modal').forEach(btn => {
	btn.addEventListener('click', async (e) => {
		// 获取触发事件的按钮元素，确保能找到data-labor-id属性
		const buttonElement = e.target.closest('.view-eval-modal');
		const laborId = parseInt(buttonElement.dataset.laborId);
		const labor = labors.find(l => l.id === laborId);
		if (labor) {
		// 获取该劳动记录的所有评价
		const laborEvals = evaluations.get(laborId) || [];

		// 获取评价图片（传递所有评价ID）
		const evaluationIds = laborEvals.map(evalItem => evalItem.id);
		const images = await loadEvaluationImages(evaluationIds);
		// 将图片按评价ID分组
		const imagesByEvalId = {};
		images.forEach(img => {
			if (!imagesByEvalId[img.evaluation_id]) {
			imagesByEvalId[img.evaluation_id] = [];
			}
			imagesByEvalId[img.evaluation_id].push(img);
		});
		
		// 生成评价记录HTML
		let evalContent = '';
		
		// 创建两列布局容器
		evalContent += `
			<div style="display: flex; gap: 20px; flex-wrap: wrap;">
			<!-- 左列：劳动记录详情 -->
			<div class="labor-record-details" style="flex: 1; min-width: 300px; padding: 15px; background-color: var(--bg-card); border-radius: 8px; border: 1px solid var(--border);">
				<h3 style="margin-top: 0; margin-bottom: 15px; color: var(--text-primary);">劳动记录详情</h3>
				<div style="display: flex; flex-direction: column; gap: 10px; font-size: 14px;">
				<div class="detail-item"><strong>开始时间：</strong>${labor.start_at ? formatLocal(labor.start_at) : '-'}</div>
				<div class="detail-item"><strong>结束时间：</strong>${labor.end_at ? formatLocal(labor.end_at) : '-'}</div>
				<div class="detail-item"><strong>成员昵称：</strong>${labor.nickname || labor.worker_wechat || '-'}</div>
				<div class="detail-item"><strong>劳动名称：</strong>${labor.name || '-'}</div>
				<div class="detail-item"><strong>劳动内容：</strong>${labor.content || '-'}</div>
				<div class="detail-item">
					<strong>劳动内容图片：</strong>
					<div id="viewModalLaborImages_${labor.id}" class="image-preview-container" style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px;"></div>
				</div>
			`;
			
			// 计算原工时
			let hoursVal = labor.hours;
			if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor.start_at && labor.end_at) {
				const st = parseLocalDateTime(labor.start_at);
				const ed = parseLocalDateTime(labor.end_at);
				let hours = (ed - st)/3600000;
				if (hours < 0) hours += 24;
				hoursVal = Math.round(hours*100)/100;
			}
			const weightVal = !isNaN(parseFloat(labor.weight)) ? parseFloat(labor.weight) : 1.00;
			const originalPoints = !isNaN(parseFloat(hoursVal)) ? Math.round(parseFloat(hoursVal) * weightVal * 100)/100 : 0;
			
			evalContent += `
				<div class="detail-item"><strong>原工时：</strong>${!isNaN(parseFloat(hoursVal)) ? parseFloat(hoursVal).toFixed(2) : '0.00'}</div>
				<div class="detail-item"><strong>原权重：</strong>${weightVal.toFixed(2)}</div>
				<div class="detail-item"><strong>原工分：</strong>${originalPoints.toFixed(2)}</div>
				</div>
			</div>
			
			<!-- 右列：评价记录 -->
			<div class="eval-records" style="flex: 1; min-width: 300px; padding: 15px; background-color: var(--bg-card); border-radius: 8px; border: 1px solid var(--border);">
				<h3 style="margin-top: 0; margin-bottom: 15px; color: var(--text-primary);">评价记录</h3>`;
		
		if (laborEvals.length > 0) {
			// 计算总评价人数（去重）
			const uniqueEvaluators = new Set(laborEvals.map(evalItem => evalItem.evaluator_name || evalItem.evaluator_id));
			const totalEvaluators = uniqueEvaluators.size;
			
			evalContent += `<div style="margin-bottom: 10px; font-weight: bold; color: var(--muted); font-size: 14px;">总评价人数：${totalEvaluators}</div>`;
			laborEvals.forEach((evalItem, index) => {
			const evalImages = imagesByEvalId[evalItem.id] || [];
			
			evalContent += `
				<div class="eval-item" style="margin-bottom: 15px; padding-bottom: 15px; border-bottom: 1px solid var(--border);">
				<h4 style="margin-top: 0; margin-bottom: 10px;">评价 ${index + 1}</h4>
				<div class="eval-field" style="margin-bottom: 5px;">
					<strong>评价人：</strong>${getNicknameById(evalItem.evaluator_id) || '未知'}
				</div>
				<div class="eval-field" style="margin-bottom: 5px;">
					<strong>评价系数：</strong>
					<span style="color: ${evalItem.eval_coeff > 1 ? '#22c55e' : evalItem.eval_coeff < 1 ? '#ef4444' : '#6b7280'}">
					${evalItem.eval_coeff}
					</span>
				</div>
				<div class="eval-field" style="margin-bottom: 5px;">
					<strong>评价理由：</strong>${evalItem.reason || '无'}
				</div>`;
			
			// 添加图片显示区域
			if (evalImages.length > 0) {
				evalContent += `
				<div class="eval-field" style="margin-bottom: 5px;">
					<strong>事实依据图片：</strong>
					<div class="eval-images" style="margin-top: 8px; display: flex; flex-wrap: wrap; gap: 10px;">`;
				
				evalImages.forEach(img => {
				// 确保图片路径以斜杠开头，是相对于网站根目录的路径
				let imagePath = img.image_path;
				// 如果路径不以斜杠开头，添加斜杠
				if (imagePath && !imagePath.startsWith('/')) {
					imagePath = '/' + imagePath;
				}
				console.log('图片路径:', imagePath);
				evalContent += `
					<div class="eval-image-item" style="position: relative; width: 80px; height: 80px; border: 1px solid var(--border); border-radius: 4px; overflow: hidden;">
					<img src="${imagePath}" style="width: 100%; height: 100%; object-fit: cover; cursor: zoom-in;" onclick="showZoomImage('${imagePath}')" alt="评价图片" title="点击查看大图"
						onerror="this.onerror=null; this.src='/images/default-image.png'; this.alt='图片加载失败'; console.error('图片加载失败:', '${imagePath}')">
					</div>`;
				});
				
				evalContent += `
					</div>
				</div>`;
			}
			
			evalContent += `
				<div class="eval-field" style="margin-bottom: 5px;">
					<strong>评价时间：</strong>${formatLocal(evalItem.created_at) || '未知'}
				</div>
				<div class="eval-field" style="margin-bottom: 5px;">
					<strong>修改时间：</strong>${evalItem.updated_at ? formatLocal(evalItem.updated_at) : '未修改'}
				</div>
				</div>
			`;
			});
			evalContent += '</div>';
		} else {
			evalContent += '<p>暂无评价记录</p></div>';
		}
		
		// 关闭两列布局容器
		evalContent += '</div>';
		
		// 填充模态窗口数据
		document.getElementById('viewEvalContent').innerHTML = evalContent;
		
		// 加载劳动内容图片
		const modalLaborImagesContainer = document.getElementById(`viewModalLaborImages_${labor.id}`);
		if (modalLaborImagesContainer) {
			modalLaborImagesContainer.innerHTML = '';
			loadLaborImages(labor.id, modalLaborImagesContainer);
		}
		
		// 显示模态窗口
		document.getElementById('viewEvalModal').style.display = 'block';
		}
	});
	});
} catch (e) {
	console.error('渲染评价表格时出错:', e);
	evaluationContent.innerHTML = '<p>加载失败，请刷新页面重试</p>';
}
}

// 评价按钮点击事件处理函数
function handleEvalButtonClick(e) {
	console.log('评价按钮被点击了！');
	console.log('点击的是open-eval-modal按钮');
	const laborId = parseInt(e.target.dataset.laborId);
	console.log('获取到的laborId:', laborId);
	
	// 重新获取最新的劳动记录数据，确保使用最新数据
	loadLabors(laborsCurrentPage, laborsPageLimit).then(async laborsData => {
	const currentLabors = laborsData || [];
	console.log('重新获取的currentLabors数组:', currentLabors);
	const labor = currentLabors.find(l => parseInt(l.id) === laborId);
	console.log('找到的labor记录:', labor);
	
	if (labor) {
		console.log('准备填充模态窗口数据');
		// 初始化上传图片数组
		uploadedImages = [];
		// 清空预览容器
		const previewContainer = document.getElementById('evalImagePreview');
		if (previewContainer) {
		previewContainer.innerHTML = '';
		}
		// 填充模态窗口数据
		document.getElementById('modalLaborId').value = labor.id;
		document.getElementById('modalStartTime').textContent = labor.start_at ? formatLocal(labor.start_at) : '-';
		document.getElementById('modalEndTime').textContent = labor.end_at ? formatLocal(labor.end_at) : '-';
		document.getElementById('modalMemberName').textContent = labor.nickname || labor.worker_wechat || '-';
		document.getElementById('modalLaborName').textContent = labor.name || '-';
		document.getElementById('modalLaborContent').textContent = labor.content || '-';
		
		// 计算原工时
		let hoursVal = labor.hours;
		if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor.start_at && labor.end_at) {
		const st = parseLocalDateTime(labor.start_at);
		const ed = parseLocalDateTime(labor.end_at);
		let hours = (ed - st)/3600000;
		if (hours < 0) hours += 24;
		hoursVal = Math.round(hours*100)/100;
		}
		document.getElementById('modalOriginalHours').textContent = !isNaN(parseFloat(hoursVal)) ? parseFloat(hoursVal).toFixed(2) : '0.00';
		
		// 原权重
		document.getElementById('modalOriginalWeight').textContent = !isNaN(parseFloat(labor.weight)) ? parseFloat(labor.weight).toFixed(2) : '1.00';
		
		// 原工分
		const weightVal = !isNaN(parseFloat(labor.weight)) ? parseFloat(labor.weight) : 1.00;
		const originalPoints = !isNaN(parseFloat(hoursVal)) ? Math.round(parseFloat(hoursVal) * weightVal * 100)/100 : 0;
		document.getElementById('modalOriginalPoints').textContent = originalPoints.toFixed(2);
		
		// 加载并显示劳动记录的图片
		const modalLaborImagesContainer = document.getElementById('modalLaborImages');
		if (modalLaborImagesContainer) {
		modalLaborImagesContainer.innerHTML = ''; // 清空预览容器
		loadLaborImages(labor.id, modalLaborImagesContainer);
		}
		
		// 获取该劳动记录的所有评价记录
		let userEval = null;
		if (labor.evaluations && Array.isArray(labor.evaluations)) {
		// 在劳动记录的评价数组中查找当前用户的评价
		userEval = labor.evaluations.find(evalItem => evalItem.evaluator_id === userCookie.id);
		} else {
		// 如果劳动记录中没有评价信息，则从API获取
		try {
			const r = await fetch('/api/evaluations', {credentials: 'include'});
			const data = await r.json();
			if (data.evaluations && Array.isArray(data.evaluations)) {
			// 查找当前用户对该劳动记录的评价
			userEval = data.evaluations.find(evalItem => 
				evalItem.labor_id === labor.id && evalItem.evaluator_id === userCookie.id
			);
			}
		} catch (error) {
			console.error('获取评价记录失败:', error);
		}
		}
		
		// 设置评价表单数据
		if (userEval) {
		// 如果找到用户的旧评价，填充旧评价数据
		document.getElementById('modalEvalCoeff').value = userEval.eval_coeff || '1.00';
		document.getElementById('modalEvalReason').value = userEval.reason || '';
		document.getElementById('modalEvalEvidence').value = userEval.evidence || '';
		console.log('已填充旧评价数据:', userEval);
		
		// 加载并显示用户之前上传的图片
		await renderEvaluationModalImages(userEval.id, document.getElementById('evalImagePreview'), uploadedImages);
		} else {
		// 否则设置默认值
		document.getElementById('modalEvalCoeff').value = '1.00';
		document.getElementById('modalEvalReason').value = '';
		document.getElementById('modalEvalEvidence').value = '';
		console.log('使用默认评价数据');
		
		// 清空预览容器和已上传图片数组
		const previewContainer = document.getElementById('evalImagePreview');
		previewContainer.innerHTML = '';
		uploadedImages = [];
		}
		
		// 显示模态窗口
		const modal = document.getElementById('evalModal');
		console.log('模态窗口元素:', modal);
		if (modal) {
		modal.style.display = 'block';
		modal.style.position = 'fixed';
		modal.style.zIndex = '10000';
		console.log('模态窗口已显示');
		}
	} else {
		console.error('未找到对应的劳动记录');
	}
	}).catch(error => {
	console.error('获取劳动记录数据时出错:', error);
	});
}

// 搜索功能UI事件绑定
function searchEventBind(){
	// 搜索按钮点击事件
	if (searchBtn) {
		searchBtn.addEventListener('click', async () => {
			searchKeyword = searchInput.value;
			laborsCurrentPage = 1; // 搜索时重置为第一页
			await renderEvaluationTable();
		});
	}

	// 搜索框回车事件
	if (searchInput) {
	searchInput.addEventListener('keypress', async (e) => {
		if (e.key === 'Enter') {
		searchKeyword = searchInput.value;
		laborsCurrentPage = 1; // 搜索时重置为第一页
		await renderEvaluationTable();
		}
	});
	
	// 搜索框内容变化事件，每次输入都执行搜索筛选
	searchInput.addEventListener('input', async () => {
		searchKeyword = searchInput.value;
		laborsCurrentPage = 1; // 搜索时重置为第一页
		await renderEvaluationTable();
	});
	}
}

// 日期筛选UI事件绑定
function dateFilterEventBind(){
	// Get current month date range and set as default
	const timeRange = getCurrentMonthDateRange();
	dateFilter.startDate = timeRange.startDate;
	dateFilter.endDate = timeRange.endDate;	

	// Update the date input fields to show current time range
	if (startDateInput) startDateInput.value = todayStr(timeRange.startDate);
	if (endDateInput) endDateInput.value = todayStr(timeRange.endDate);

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
		await renderEvaluationTable();
	});
	}

	// 清空搜索和日期筛选按钮点击事件
	if (clearSearchBtn) {
	clearSearchBtn.addEventListener('click', async () => {
		searchInput.value = '';
		searchKeyword = '';
		laborsCurrentPage = 1; // 清空搜索时重置为第一页
		await renderEvaluationTable();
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
		await renderEvaluationTable();
	});
	}
}

// 导出功能UI事件绑定
function exportEventBind(){
	// 导出模态框显示按钮
	if (exportEvalBtn) {
	exportEvalBtn.onclick = () => { exportDateFilterModal.style.display = 'flex'; }
	}

	/* 导出弹窗 */
	exportCancelBtn.addEventListener('click', () => exportDateFilterModal.style.display = 'none');
	exportApplyBtn.addEventListener('click', () => {
		const start = exportStartDateInput.value ? exportStartDateInput.value + ' 00:00:00' : null;
		const end   = exportEndDateInput.value   ? exportEndDateInput.value   + ' 23:59:59' : null;
		exportDateFilterModal.style.display = 'none';
		exportEvaluationRecords(start, end);
	});
}

// 除特定功能的Event Bind外
function generalEventBind(){
	// 初始化模态窗口事件
	const modal = document.getElementById('evalModal');
	const viewModal = document.getElementById('viewEvalModal');
	const closeBtn = document.querySelector('.close');
	const viewCloseBtn = document.querySelector('#viewEvalModal .close');
	const cancelBtn = document.getElementById('closeEvalBtn');
	const viewCancelBtn = document.getElementById('closeViewEvalBtn');
	
	// 点击关闭按钮关闭模态窗口
	if (closeBtn) {
	closeBtn.addEventListener('click', () => {
		modal.style.display = 'none';
	});
	}
	
	if (viewCloseBtn) {
	viewCloseBtn.addEventListener('click', () => {
		viewModal.style.display = 'none';
	});
	}
	
	// 点击取消按钮关闭模态窗口
	if (cancelBtn) {
	cancelBtn.addEventListener('click', () => {
		modal.style.display = 'none';
	});
	}
	
	if (viewCancelBtn) {
	viewCancelBtn.addEventListener('click', () => {
		viewModal.style.display = 'none';
	});
	}
	
	// 点击模态窗口外部区域关闭窗口
	window.addEventListener('click', (e) => {
	if (e.target === modal) {
		modal.style.display = 'none';
	} else if (e.target === viewModal) {
		viewModal.style.display = 'none';
	}
	});
	
	// 键盘事件：ESC键关闭模态窗口
	document.addEventListener('keydown', (e) => {
	if (e.key === 'Escape') {
		if (modal.style.display === 'block') {
		modal.style.display = 'none';
		} else if (viewModal.style.display === 'block') {
		viewModal.style.display = 'none';
		}
	}
	});

	// 评价图片上传按钮事件监听器
	const evalImageUploadBtn = document.getElementById('evalImageUploadBtn');
	if (evalImageUploadBtn) {
	evalImageUploadBtn.addEventListener('click', () => {
		const fileInput = document.getElementById('evalImageUpload');
		const previewContainer = document.getElementById('evalImagePreview');
		
		// 检查DOM元素是否存在
		if (!fileInput) {
		console.error('文件输入元素未找到');
		alert('上传功能异常，请刷新页面重试');
		return;
		}
		if (!previewContainer) {
		console.error('预览容器元素未找到');
		alert('上传功能异常，请刷新页面重试');
		return;
		}
		
		const files = fileInput.files;
		
		if (!files || files.length === 0) {
		alert('请先选择要上传的图片');
		return;
		}
		
		console.log('开始处理图片上传，共选择', files.length, '个文件');

		// 遍历所有选择的文件
		for (let i = 0; i < files.length; i++) {
		const file = files[i];
		
		// 检查文件类型
		if (!file.type.startsWith('image/')) {
			console.error('文件不是图片类型:', file.name, file.type);
			alert('请选择图片文件');
			continue;
		}

		// 限制文件大小（例如5MB）
		if (file.size > 5 * 1024 * 1024) {
			console.error('图片大小超过限制:', file.name, file.size);
			alert('图片大小不能超过5MB');
			continue;
		}

		// 创建FileReader读取文件
		const reader = new FileReader();
		
		// 使用let和const确保正确的闭包
		const currentFile = file;
		
		// 当FileReader加载完成时执行
		reader.onload = function(e) {
			try {
			// 创建预览元素
			const previewItem = document.createElement('div');
			previewItem.className = 'image-preview-item';
			previewItem.style.cssText = 'position: relative; width: 120px; height: 120px; border: 1px solid #ccc; border-radius: 4px; overflow: hidden;';
			
			// 创建图片元素
			const imgElement = document.createElement('img');
			imgElement.src = e.target.result;
			imgElement.style.cssText = 'width: 100%; height: 100%; object-fit: cover;';
			
			// 创建删除按钮
			const deleteBtn = document.createElement('button');
			deleteBtn.innerHTML = '×';
			deleteBtn.className = 'image-preview-delete';
			deleteBtn.style.cssText = 'position: absolute; top: 5px; right: 5px; background-color: rgba(255, 0, 0, 0.7); color: white; border: none; border-radius: 50%; width: 20px; height: 20px; cursor: pointer; font-size: 12px; display: flex; align-items: center; justify-content: center;';
			
			// 绑定删除事件
			deleteBtn.addEventListener('click', () => {
				try {
				// 从预览容器中移除
				previewContainer.removeChild(previewItem);
				
				// 从已上传图片数组中移除
				const index = uploadedImages.indexOf(currentFile);
				if (index > -1) {
					uploadedImages.splice(index, 1);
				}
				console.log('图片已从预览中删除:', currentFile.name);
				} catch (deleteError) {
				console.error('删除图片预览时发生错误:', deleteError);
				}
			});
			
			// 添加到预览容器
			previewItem.appendChild(imgElement);
			previewItem.appendChild(deleteBtn);
			previewContainer.appendChild(previewItem);
			
			// 添加到已上传图片数组
			uploadedImages.push(currentFile);
			console.log('图片预览已添加:', currentFile.name);
			} catch (previewError) {
			console.error('生成图片预览时发生错误:', previewError);
			alert('生成图片预览失败，请重试');
			}
		};
		
		// 处理文件读取错误
		reader.onerror = function() {
			console.error('读取文件时发生错误:', currentFile.name);
			alert('读取图片文件失败，请重试');
		};
		
		// 开始读取文件
		reader.readAsDataURL(currentFile);
		console.log('开始读取文件:', currentFile.name);
		}
		
		// 清空文件输入，允许重复选择相同文件
		fileInput.value = '';
	});
	}
	
	// 绑定查看全部评价记录按钮点击事件
	const viewAllEvalsBtn = document.getElementById('viewAllEvalsBtn');
	if (viewAllEvalsBtn) {
	viewAllEvalsBtn.addEventListener('click', function() {
		window.location.href = 'eval-records.html';
	});
	}
	
	// 绑定成员评分对比按钮点击事件
	const compareScoresBtn = document.getElementById('compareScoresBtn');
	if (compareScoresBtn) {
	compareScoresBtn.addEventListener('click', function() {
		window.location.href = 'member-compare.html';
	});
	}
}

function modalEvalCoeffEventBind(){
	// 评价系数输入框处理
	const modalEvalCoeff = document.getElementById('modalEvalCoeff');
	if (modalEvalCoeff) {
	// 实时输入时允许自由输入，但不强制限制显示
	modalEvalCoeff.addEventListener('input', function(e) {
		let value = parseFloat(e.target.value);
		// 允许空白输入，但保留原始值以便用户继续输入
		if (isNaN(value)) {
		return;
		}
	});
	
	// 离开输入框时自动调整数值到有效范围
	modalEvalCoeff.addEventListener('blur', function(e) {
		let value = parseFloat(e.target.value);
		if (isNaN(value)) {
		// 如果输入无效，设置为默认值1
		e.target.value = 1;
		} else {
		// 自动调整到有效范围内
		value = Math.max(0.1, Math.min(2, value));
		// 保留两位小数显示
		e.target.value = value.toFixed(2);
		}
	});
	}
}

/********************************************************************************
 *                             webpage trigger function
 *                             页面加载时执行函数
 * *****************************************************************************/
// initialize button state: if there's running task
(async function evaluationPage_init(params) {
	allEvaluationRecords = await loadEvaluations();
	// 获取劳动记录数据
	allLaborsData = await getFiltedLabors(null, null, '', 0, '0'); // 加载所有数据到allLaborsData
	// 过滤非权限数据
	allLaborsData = allLaborsData.filter(labor => validWechatIds.has(labor.worker_wechat));
	console.log('准备初始化评价页面');
	// 初始化页面
	try {
		searchEventBind();
		dateFilterEventBind();
		
		await renderEvaluationTable();
		console.log('评价页面初始化完成');

		// 一般功能UI绑定
		generalEventBind();
		
		// 导出功能UI绑定
		exportEventBind();
		
		// 评价系数UI绑定
		modalEvalCoeffEventBind();
	} catch (e) {
		console.error('评价页面初始化错误:', e);
		evaluationContent.innerHTML = '<p>加载失败，请刷新页面重试</p>';
	}
})();
