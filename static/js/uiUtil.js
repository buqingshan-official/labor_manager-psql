/********************************************************************************
 *                             table pagination
 *                             表格分页
 * *****************************************************************************/

/**
 * 计算分页所需元数据
 * @param {number} totalRecords  总记录数
 * @param {number} pageLimit     每页条数
 * @param {number} currentPage   当前页码（1 起始）
 * @returns {{totalRecords: number, totalPages: number, currentPage: number, startIndex: number, endIndex: number}}
 */
function calcPagination(totalRecords, pageLimit, currentPage) {
	const totalPages = Math.ceil(totalRecords / pageLimit) || 1; // 至少 1 页
	// 矫正越界的 currentPage
	if (currentPage > totalPages) currentPage = totalPages;
	if (currentPage < 1) currentPage = 1;

	const startIndex = (currentPage - 1) * pageLimit;
	const endIndex   = startIndex + pageLimit;
	return { totalRecords, totalPages, currentPage, startIndex, endIndex };
}

/**
 * 生成分页控件 DOM 字符串（仅字符串，无副作用）
 * @param {number} currentPage
 * @param {number} totalPages
 * @param {number} totalRecords
 * @returns {string} HTML 字符串
 */
function renderPagination(currentPage, totalPages, totalRecords) {
	if (totalPages <= 1) return ''; // 只有 1 页时不显示分页
	return `
	  <div class="pagination">
	    <button ${currentPage === 1 ? 'disabled' : ''} id="prevPageBtn" class="btn">上一页</button>
	    <span>第 ${currentPage} / ${totalPages} 页 (共 ${totalRecords} 条记录)</span>
	    <button ${currentPage === totalPages ? 'disabled' : ''} id="nextPageBtn" class="btn">下一页</button>
	  </div>`;
}

/**
 * 绑定分页按钮事件（纯绑定，不依赖外部变量，通过回调刷新）
 * @param {function} onPrev  点击“上一页”后的回调
 * @param {function} onNext  点击“下一页”后的回调
 */
function bindPaginationEvents(onPrev, onNext) {
	const prev = document.getElementById('prevPageBtn');
	const next = document.getElementById('nextPageBtn');
	if (prev) prev.addEventListener('click', () => {
	  if (!prev.disabled) onPrev();
	});
	if (next) next.addEventListener('click', () => {
	  if (!next.disabled) onNext();
	});
}

/**
 * 纯函数：给任意劳动记录数组做前端分页并渲染
 * @param {Array}  laborsDataIn  已筛选好的劳动记录数组
 * @param {HTMLElement} laborsTbodyIn  要填充的 <tbody> DOM
 * @param {number} [currentPage=1]  当前页码（1 起始）
 * @param {number} [pageSize=50]    每页条数
 */
function renderLaborsWithPagination(
	laborsDataIn,
	laborsTbodyIn,
	currentPage = 1,
	pageSize = 50
) {
	if (!Array.isArray(laborsDataIn) || !laborsTbodyIn) return;
	laborsTbodyIn.innerHTML = '';          // 清空旧 tbody
	const pg = calcPagination(laborsDataIn.length, pageSize, currentPage);
	laborsCurrentPage = pg.currentPage;  // 可能被矫正
	const pageData = laborsDataIn.slice(pg.startIndex, pg.endIndex);

	// 真正画 tbody
	pageData.forEach(l => laborsTbodyIn.appendChild(makeLaborTr(l)));

	// 画分页控件
	// 将旧的分页控件删除
	let oldPg = document.getElementById('laborsPagination');
	if (oldPg) oldPg.remove();           // 避免重复
	// 渲染新的分页控件
	const paginationHtml = renderPagination(pg.currentPage, pg.totalPages, pg.totalRecords);
	if (paginationHtml) {
	  const wrapper = document.createElement('div');
	  wrapper.id = 'laborsPagination';
	  wrapper.innerHTML = paginationHtml;
	  laborsTbodyIn.parentElement.insertAdjacentElement('afterend', wrapper);
	  bindPaginationEvents(
	    () => renderLaborsWithPagination(laborsDataIn, laborsTbodyIn, pg.currentPage - 1, pageSize),
	    () => renderLaborsWithPagination(laborsDataIn, laborsTbodyIn, pg.currentPage + 1, pageSize)
	  );
	}

	// 重新绑定「查看」按钮
	laborsTbodyIn.querySelectorAll('.view-labor').forEach(btn => {
	  btn.addEventListener('click', async e => {
	    e.preventDefault();
	    const labor = await fetchLaborById(btn.dataset.id);
	    labor ? showLaborDetail(labor) : alert('未找到该记录');
	  });
	});
}

/**
 * 把一条 labor 生成 <tr> 元素（原 refresh 里的逻辑搬出来）
 */
function makeLaborTr(l) {
	const map = {};                       // 临时 map，仅用于 nickname
	Object.keys(usersMap).forEach(w => map[w] = { nickname: usersMap[w].nickname });
	laborsData.forEach(lab => { if (!map[lab.worker_wechat]) map[lab.worker_wechat] = { nickname: lab.worker_wechat }; });

	const startStr = l.start_at ? formatShort(l.start_at) : '';
	const endStr   = l.end_at   ? formatShort(l.end_at)   : '进行中';

	let hoursVal = l.hours;
	if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && l.start_at && l.end_at) {
	  const st = parseLocalDateTime(l.start_at);
	  const ed = parseLocalDateTime(l.end_at);
	  let hours = (ed - st) / 3600000;
	  if (hours < 0) hours += 24;
	  hoursVal = Math.round(hours * 100) / 100;
	}
	const weightVal = typeof l.weight === 'number' ? l.weight : (l.weight ? Number(l.weight) : 1);
	const pointsVal = typeof l.points === 'number' ? l.points : (hoursVal * weightVal);

	const workerNick = l.nickname || (map[l.worker_wechat] && map[l.worker_wechat].nickname) || l.worker_wechat;
	const tr = document.createElement('tr');
	tr.innerHTML =
	  `<td><button class="btn-small view-labor" data-id="${l.id}" title="查看详情">查看</button></td>` +
	  `<td>${startStr}</td>` +
	  `<td>${endStr}</td>` +
	  `<td>${workerNick}</td>` +
	  `<td>${l.name || ''}</td>` +
	  `<td>${l.content || ''}</td>` +
	  `<td>${hoursVal != null ? hoursVal.toFixed(2) : ''}</td>` +
	  `<td>${weightVal.toFixed(2)}</td>` +
	  `<td>${typeof pointsVal === 'number' ? pointsVal.toFixed(2) : ''}</td>`;
	return tr;
}

/********************************************************************************
 *                             table search
 *                             表格搜索
 * *****************************************************************************/

/**
 * 表格筛选器
 * @param {Array} source          原数组
 * @param {Object} options
 *        - keyword {String}      搜索关键词（昵称/名称/内容）
 *        - start   {String}      开始日期 yyyy-mm-dd
 *        - end     {String}      结束日期 yyyy-mm-dd
 * @return {Array}                过滤后的新数组
 */
function filterTable(source, { keyword = '', start = '', end = '' } = {}) {
	if (!Array.isArray(source)) return [];

	const key = keyword.trim().toLowerCase();

	// 日期转时间戳（边界处理）
	const startTs = start ? new Date(start + 'T00:00:00').getTime() : 0;
	const endTs = end ? new Date(end + 'T23:59:59.999').getTime() : Infinity;

	return source.filter((item) => {
	  // 1. 关键词过滤
	  if (key) {
	    const nick = (item.nickname || item.worker_wechat || '').toLowerCase();
	    const name = (item.name || '').toLowerCase();
	    const content = (item.content || '').toLowerCase();
	    if (!nick.includes(key) && !name.includes(key) && !content.includes(key)) {
	      return false;
	    }
	  }

	  // 2. 日期过滤
	  if (start || end) {
	    const laborTs = item.start_at ? new Date(item.start_at).getTime() : 0;
	    if (laborTs < startTs || laborTs > endTs) return false;
	  }

	  return true;
	});
}

function resetFilter() {
	searchInput.value = '';
	startDateInput.value = '';
	endDateInput.value = '';
	const filtered = filterTable(allLaborsData); // 无参数即返回全量
	renderPage(filtered);
}

// 搜索筛选函数
function filterLaborsByKeyword(labors, keyword) {
	if (!keyword || keyword.trim() === '') {
		return labors;
	}
	keyword = keyword.toLowerCase().trim();
	return labors.filter(labor => {
		const memberName = (labor.nickname || labor.worker_wechat || '').toLowerCase();
		const laborName = (labor.name || '').toLowerCase();
		const laborContent = (labor.content || '').toLowerCase();
		return memberName.includes(keyword) || laborName.includes(keyword) || laborContent.includes(keyword);
	});
}

// 日期筛选函数
function filterLaborsByDate(labors, startDate, endDate) {
	if (!startDate && !endDate) { return labors; }

	return labors.filter(labor => {
		if (!labor.start_at) return false;

		const laborDate = parseLocalDateTime(labor.start_at);
		if (!laborDate) return false;

		if (startDate) {
			const start = new Date(startDate);
			start.setHours(0, 0, 0, 0);
			if (laborDate < start) return false;
		}

		if (endDate) {
			const end = new Date(endDate);
			end.setHours(23, 59, 59, 999);
			if (laborDate > end) return false;
		}

		return true;
	});
}

/********************************************************************************
 *                             table export
 *                             表格导出
 * *****************************************************************************/

/**
 * 将 HTML 表格字符串导出为 Excel 文件
 * @param {string} htmlContent - HTML 表格内容
 * @param {string} filename - 下载文件名（不含扩展名）
 * @param {boolean} [processImages=false] - 是否处理图片（转换为 base64）
 */
async function exportTableToExcelByHTML(htmlContent, filename, processImages = false) {
	try {
		let content = htmlContent;

		// 如果需要处理图片
		if (processImages) {
			content = await processImagesInHtml(content);
		}

		// 添加 BOM 以确保 Excel 正确显示中文
		const bom = '\uFEFF';
		const blob = new Blob([bom + content], { type: 'application/vnd.ms-excel;charset=utf-8;' });

		// 创建下载链接
		const link = document.createElement('a');
		link.href = URL.createObjectURL(blob);
		link.download = `${filename}_${new Date().toISOString().slice(0, 10)}.xls`;
		link.style.visibility = 'hidden';

		// 触发下载
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);

		// 清理 URL
		URL.revokeObjectURL(link.href);

		console.log('表格导出成功');
	} catch (error) {
		console.error('表格导出失败:', error);
		alert('导出失败，请重试');
	}
}

/**
 * 处理 HTML 内容中的图片，将 URL 转换为 base64 数据 URI
 * @param {string} htmlContent - 包含图片的 HTML 字符串
 * @returns {Promise<string>} 处理后的 HTML 字符串
 */
async function processImagesInHtml(htmlContent) {
	// 提取所有图片 URL
	const imgUrls = [];
	const imgRegex = /<img[^>]+src="([^"]+)"/g;
	let match;
	while ((match = imgRegex.exec(htmlContent)) !== null) {
		imgUrls.push(match[1]);
	}

	if (imgUrls.length === 0) {
		return htmlContent;
	}

	// 去重 URL
	const uniqueUrls = [...new Set(imgUrls)];
	const base64Map = new Map();

	// 将图片转换为 base64
	for (const url of uniqueUrls) {
		try {
			const base64 = await imageUrlToBase64(url);
			base64Map.set(url, base64);
		} catch (error) {
			console.warn('图片转换失败:', url, error);
			base64Map.set(url, url); // 使用原 URL 作为后备
		}
	}

	// 替换 HTML 中的图片 URL
	let processedHtml = htmlContent.replace(/<img[^>]+src="([^"]+)"/g, (match, url) => {
		const base64 = base64Map.get(url) || url;
		return match.replace(url, base64);
	});

	return processedHtml;
}

/**
 * 将图片 URL 转换为 base64 数据 URI
 * @param {string} url - 图片 URL
 * @returns {Promise<string>} base64 数据 URI
 */
function imageUrlToBase64(url) {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => {
			try {
				const canvas = document.createElement('canvas');
				canvas.width = img.width;
				canvas.height = img.height;
				const ctx = canvas.getContext('2d');
				ctx.drawImage(img, 0, 0);
				const dataURL = canvas.toDataURL('image/jpeg');
				resolve(dataURL);
			} catch (e) {
				reject(e);
			}
		};
		img.onerror = () => {
			reject(new Error('图片加载失败'));
		};
		img.src = url;
	});
}

/**
 * 生成劳动记录表格的HTML字符串用于导出
 * @param {Array} labors - 劳动记录数组
 * @param {Object} usersMap - 用户映射
 * @param {string} range - 导出范围 ('today', 'week', 或其他)
 * @returns {string} HTML表格字符串
 */
function generateLaborsTableHtml(labors, usersMap = {}, range = '') {
	const head = `<tr><th>开始时间</th><th>结束时间</th><th>成员昵称</th><th>劳动名称</th><th>劳动内容</th><th>工时(小时)</th><th>权重</th><th>工分</th></tr>`;

	const body = labors.map(l => {
		const startStr = l.start_at ? formatShort(l.start_at) : '';
		const endStr = l.end_at ? formatShort(l.end_at) : '进行中';

		let hoursVal = l.hours;
		if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && l.start_at && l.end_at) {
			const st = parseLocalDateTime(l.start_at);
			const ed = parseLocalDateTime(l.end_at);
			let hours = (ed - st) / 3600000;
			if (hours < 0) hours += 24;
			hoursVal = Math.round(hours * 100) / 100;
		}

		const weightVal = typeof l.weight === 'number' ? l.weight : (l.weight ? Number(l.weight) : 1);
		const pointsVal = typeof l.points === 'number' ? l.points : (hoursVal * weightVal);

		// prefer nickname on the labor record, then usersMap, then wechat id
		const workerNick = l.nickname || ((usersMap && usersMap[l.worker_wechat] && usersMap[l.worker_wechat].nickname) ? usersMap[l.worker_wechat].nickname : l.worker_wechat);
		const workerDisplay = workerNick || l.worker_wechat;

		return `<tr><td>${escapeHtml(startStr)}</td><td>${escapeHtml(endStr)}</td><td>${escapeHtml(workerDisplay)}</td><td>${escapeHtml(l.name || '')}</td><td>${escapeHtml(l.content || '')}</td><td>${escapeHtml(String(hoursVal || ''))}</td><td>${escapeHtml(String(weightVal))}</td><td>${escapeHtml(String(pointsVal || ''))}</td></tr>`;
	}).join('');

	return `<!doctype html><html><head><meta charset="utf-8" /></head><body><table border="1"><thead>${head}</thead><tbody>${body}</tbody></table></body></html>`;
}

/**
 * 生成新工分记录表格的HTML字符串用于导出
 * @param {Array} labors - 劳动记录数组
 * @param {Map} evalMap - 评价映射
 * @returns {string} HTML表格字符串
 */
function generateNewPointsTableHtml(labors, evalMap) {
	let xlsContent = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">';
	xlsContent += '<head>';
	xlsContent += '<meta http-equiv="Content-Type" content="text/html; charset=utf-8">';
	xlsContent += '<style>';
	xlsContent += 'table { border-collapse: collapse; }';
	xlsContent += 'td { border: 1px solid #000; padding: 5px; mso-number-format:"\@"; }';
	xlsContent += '.header { background-color: #4CAF50; color: white; font-weight: bold; }';
	xlsContent += '</style>';
	xlsContent += '</head>';
	xlsContent += '<body>';
	xlsContent += '<table>';

	// 添加表头
	xlsContent += '<tr>';
	xlsContent += '<th class="header">开始时间</th>';
	xlsContent += '<th class="header">结束时间</th>';
	xlsContent += '<th class="header">成员昵称</th>';
	xlsContent += '<th class="header">劳动名称</th>';
	xlsContent += '<th class="header">劳动内容</th>';
	xlsContent += '<th class="header">原工时</th>';
	xlsContent += '<th class="header">原权重</th>';
	xlsContent += '<th class="header">原工分</th>';
	xlsContent += '<th class="header">评价系数</th>';
	xlsContent += '<th class="header">新工分</th>';
	xlsContent += '<th class="header">劳动内容图片</th>';
	xlsContent += '</tr>';

	// 处理每条记录
	for (const labor of labors) {
		const laborEvals = evalMap.get(labor.id) || [];
		// 计算平均评价系数
		const evalCoeff = laborEvals.length > 0
			? laborEvals.reduce((sum, evalItem) => sum + evalItem.eval_coeff, 0) / laborEvals.length
			: 1;

		// 计算工时
		const isOvertime = labor.name && labor.name.includes('加班');
		let hoursVal = labor.hours;
		if ((hoursVal === undefined || hoursVal === null || hoursVal === '') && labor.start_at && labor.end_at) {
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

		// 计算原工分和新工分
		let originalPoints = 0;
		let newPoints = 0;
		if (isOvertime) {
			originalPoints = parseFloat(labor.points) || 0;
			newPoints = (originalPoints * parseFloat(evalCoeff)).toFixed(2);
		} else {
			originalPoints = Math.round(hours * weight * 100) / 100;
			newPoints = (hours * weight * parseFloat(evalCoeff)).toFixed(2);
		}

		// 处理劳动内容图片
		const laborImages = labor.images || [];
		const imageHtml = laborImages.map(img => {
			const fullUrl = window.location.origin + (img.image_path || '');
			return `<img src="${fullUrl}" width="25" height="25">`;
		}).join('<br>');

		// 添加数据行
		xlsContent += '<tr>';
		xlsContent += `<td>${formatShort(labor.start_at || '')}</td>`;
		xlsContent += `<td>${formatShort(labor.end_at || '进行中')}</td>`;
		xlsContent += `<td>${labor.nickname || labor.worker_wechat || ''}</td>`;
		xlsContent += `<td>${labor.name || ''}</td>`;
		xlsContent += `<td>${labor.content || ''}</td>`;
		xlsContent += `<td>${hours.toFixed(2)}</td>`;
		xlsContent += `<td>${weight.toFixed(2)}</td>`;
		xlsContent += `<td>${originalPoints.toFixed(2)}</td>`;
		xlsContent += `<td>${evalCoeff.toFixed(2)}</td>`;
		xlsContent += `<td>${newPoints}</td>`;
		xlsContent += `<td>${imageHtml}</td>`;
		xlsContent += '</tr>';
	}

	xlsContent += '</table>';
	xlsContent += '</body>';
	xlsContent += '</html>';

	return xlsContent;
}

/**
 * 生成指定评价和劳动的图片HTML字符串
 * @param {number} evaluationId - 评价记录ID
 * @param {number} laborId - 劳动记录ID
 * @returns {Promise<{evalImages: string, laborImages: string}>} 包含评价图片和劳动图片的HTML对象
 */
async function generateImagesHtml(evaluationId, laborId) {
	let evalImgHtml = '';
	let laborImgHtml = '';

	// 获取评价图片
	try {
		const res = await fetch(`/api/get_evaluation_images?evaluation_id=${evaluationId}`, {credentials: 'include'});
		if (res.ok) {
			const data = await res.json();
			const images = (data.ok && data.images) || [];
			if (images.length > 0) {
				evalImgHtml = images.map(url => {
					const fullUrl = url.startsWith('/') ? url : '/' + url;
					return `<img src="${fullUrl}" width="25" height="25">`;
				}).join('<br>');
			}
		}
	} catch (e) {
		console.warn('获取评价图片失败:', e);
	}

	// 获取劳动图片
	try {
		const res = await fetch(`/api/get_labor_images?labor_id=${laborId}`, {credentials: 'include'});
		if (res.ok) {
			const data = await res.json();
			const images = (data.ok && data.images) || [];
			if (images.length > 0) {
				laborImgHtml = images.map(url => {
					const fullUrl = url.startsWith('/') ? url : '/' + url;
					return `<img src="${fullUrl}" width="25" height="25">`;
				}).join('<br>');
			}
		}
	} catch (e) {
		console.warn('获取劳动图片失败:', e);
	}

	return { evalImages: evalImgHtml, laborImages: laborImgHtml };
}

/**
 * 生成评价记录表格的HTML字符串用于导出
 * @param {Array} evaluations - 评价记录数组
 * @param {Array} labors - 劳动记录数组（用于查找）
 * @returns {Promise<string>} HTML表格字符串
 */
async function generateEvalRecordsTableHtml(evaluations, labors) {
	const head = `<tr>${['评价人','成员昵称','劳动名称','劳动内容','原工分','新工分','评价系数','评价理由','事实依据','劳动图片','评价图片','创建时间','修改时间'].map(h => `<th>${h}</th>`).join('')}</tr>`;
	let body = '';

	for (const r of evaluations) {
		const labor = getLaborById(r.labor_id, labors);
		const created = r.created_at ? new Date(r.created_at).toLocaleString('zh-CN') : '';
		const updated = r.updated_at ? new Date(r.updated_at).toLocaleString('zh-CN') : '';
		const newP = labor.points && r.eval_coeff ? (labor.points * r.eval_coeff).toFixed(2) : '';

		// 获取图片
		const { evalImages: evalImgHtml, laborImages: laborImgHtml } = await generateImagesHtml(r.id, r.labor_id);

		body += `<tr>
			<td>${getNicknameById(r.evaluator_id) || r.evaluator_name || r.evaluator_id || ''}</td>
			<td>${labor.nickname || ''}</td>
			<td>${labor.name || ''}</td>
			<td>${labor.content || ''}</td>
			<td>${labor.points || ''}</td>
			<td>${newP}</td>
			<td>${r.eval_coeff || ''}</td>
			<td>${r.reason || ''}</td>
			<td>${r.evidence || ''}</td>
			<td>${laborImgHtml}</td>
			<td>${evalImgHtml}</td>
			<td>${created}</td>
			<td>${updated}</td>
		</tr>`;
	}

	return `<!doctype html><meta charset="utf-8"><table border="1">${head}${body}</table>`;
}

/**
 * HTML转义函数
 * @param {string} str - 要转义的字符串
 * @returns {string} 转义后的字符串
 */
function escapeHtml(str) {
	return str.replace(/[&<>"']/g, (match) => {
		const escapeMap = {
			'&': '&amp;',
			'<': '&lt;',
			'>': '&gt;',
			'"': '&quot;',
			"'": '&#39;'
		};
		return escapeMap[match];
	});
}

/**
 * 使用ExcelJS导出包含图片的Excel文件
 * @param {string} htmlContent - HTML表格内容（用于提取数据和图片）
 * @param {string} filename - 下载文件名（不含扩展名）
 * @param {boolean} processImages - 是否处理图片
 */
async function exportTableToExcel(htmlContent, filename, processImages = false) {
	// 设定权限封闭：实习成员或离开状态成员无权限导出
	const hasPermission = await checkExportPermission();
	if (!hasPermission) {
		alert('您没有相关权限，不能导出表格。请联系管理员。');
		return;
	}

	// 具体操作
	try {
		// 创建工作簿
		const workbook = new ExcelJS.Workbook();

		// 添加工作表
		const worksheet = workbook.addWorksheet('评价记录');

		// 解析HTML表格
		const tableData = parseHtmlTableWithImages(htmlContent);

		// 添加表头
		const headers = tableData.headers;
		worksheet.addRow(headers);

		// 设置列宽
		headers.forEach((header, index) => {
			let width = 15;
			let numFmt = 'General';
			if (header.includes('图片') || header.includes('内容')) {
				width = 25;
			} else if (header.includes('时间')) {
				width = 20;
				// 时间列设为日期格式
				numFmt = 'yyyy-mm-dd hh:mm:ss';
			} else if (header.includes('工时') || header.includes('权重') || header.includes('工分')) {
				width = 12;
				numFmt = '0.00';
			}
			const column = worksheet.getColumn(index + 1);
			column.width = width;
			column.numFmt = numFmt; // 设置单元格格式
		});

		// 动态拿到图片列号
		const laborCol = headers.indexOf('劳动图片'); // -1 表示无此列
		const evalCol  = headers.indexOf('评价图片');
		// 添加数据行和图片
		for (let rowIndex = 0; rowIndex < tableData.rows.length; rowIndex++) {
			const rowData = tableData.rows[rowIndex];
			const excelRow = worksheet.addRow(rowData);

			// 关键修改：手动转换日期值为Excel序列号，转换为本地时间
			rowData.forEach((cellValue, colIndex) => {
				const header = headers[colIndex];
				if (header && header.includes('时间') && cellValue) {
					try {
						// 尝试将日期字符串转换为本地时间Date对象
						const utcDate = new Date(cellValue);
						if (utcDate && !isNaN(utcDate)) {
							// 转换为Asia/Shanghai时区（UTC+8）
							const localMs = utcDate.getTime() + 8 * 3600 * 1000;
							const localDate = new Date(localMs);
							const cell = excelRow.getCell(colIndex + 1);
							cell.value = localDate; // 使用本地时间Date对象
							cell.numFmt = 'yyyy-mm-dd hh:mm:ss'; // 显式设置格式
						}
					} catch (e) {
						console.warn('日期转换失败:', e, cellValue);
					}
				}
			});

			// 如果有图片且需要处理
			if (processImages && tableData.images && tableData.images[rowIndex]) {
				const rowImages = tableData.images[rowIndex];

				// 处理劳动图片（第10列，索引9）
				if (laborCol >=0 && rowImages.laborImages && rowImages.laborImages.length > 0) {
					for (let imgIndex = 0; imgIndex < rowImages.laborImages.length; imgIndex++) {
						try {
							const imageBuffer = await urlToBuffer(rowImages.laborImages[imgIndex]);
							const imageId = workbook.addImage({
								buffer: imageBuffer,
								extension: 'png',
							});

							// 在单元格中添加图片
							worksheet.addImage(imageId, {
								tl: { col: laborCol, row: rowIndex + 1 }, // 劳动图片列
								ext: { width: 50, height: 50 }
							});
						} catch (error) {
							console.warn('添加劳动图片失败:', error);
						}
					}
				}

				// 处理评价图片（第11列，索引10）
				if (evalCol >=0 && rowImages.evalImages && rowImages.evalImages.length > 0) {
					for (let imgIndex = 0; imgIndex < rowImages.evalImages.length; imgIndex++) {
						try {
							const imageBuffer = await urlToBuffer(rowImages.evalImages[imgIndex]);
							const imageId = workbook.addImage({
								buffer: imageBuffer,
								extension: 'png',
							});

							// 在单元格中添加图片，稍微偏移避免重叠
							worksheet.addImage(imageId, {
								tl: { col: evalCol, row: rowIndex + 1 + (imgIndex * 0.5) },
								ext: { width: 50, height: 50 }
							});
						} catch (error) {
							console.warn('添加评价图片失败:', error);
						}
					}
				}
			}
		}

		// 生成Excel文件
		const buffer = await workbook.xlsx.writeBuffer();

		// 创建下载链接
		const blob = new Blob([buffer], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
		const link = document.createElement('a');
		link.href = URL.createObjectURL(blob);
		link.download = `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`;
		link.style.visibility = 'hidden';

		// 触发下载
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);

		// 清理URL
		URL.revokeObjectURL(link.href);

		console.log('Excel导出成功');
	} catch (error) {
		console.error('Excel导出失败:', error);
		alert('导出失败，请重试');
	}
}

/**
 * 将URL转换为ArrayBuffer
 * @param {string} url - 图片URL
 * @returns {Promise<ArrayBuffer>} 图片的ArrayBuffer
 */
async function urlToBuffer(url) {
	const response = await fetch(url, {credentials: 'include'});
	const blob = await response.blob();
	return await blob.arrayBuffer();
}

/**
 * 生成实况页面劳动记录导出HTML（用于Excel导出）
 * @param {Array} labors - 劳动记录数组
 * @param {Object} usersMap - 用户映射对象
 * @returns {Promise<string>} HTML表格字符串
 */
function generateLaborExportHtml(labors, usersMap) {
	function escapeHtml(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

	const tableRows = [];
	for (const l of labors) {
		// 获取用户昵称
		const workerNick = l.nickname || ((usersMap[l.worker_wechat] && usersMap[l.worker_wechat].nickname) ? usersMap[l.worker_wechat].nickname : l.worker_wechat);
		const workerDisplay = workerNick || l.worker_wechat;

		// 处理时间显示
		const startStr = l.start_at ? formatExcel(l.start_at) : '';
		const endStr = l.end_at ? formatExcel(l.end_at) : '';

		// 处理工时计算
		let hoursVal = l.hours;
		if (hoursVal == null || hoursVal === '' || isNaN(hoursVal)) {
			if (l.start_at && l.end_at) {
				const pdStart = parseLocalDateTime(l.start_at);
				const pdEnd = parseLocalDateTime(l.end_at);
				if (pdStart && pdEnd) {
					let hours = (pdEnd - pdStart) / 3600000;
					if (hours < 0) hours += 24;
					hoursVal = Math.round(hours * 100) / 100;
				} else {
					hoursVal = '';
				}
			} else {
				hoursVal = '';
			}
		}

		const weightVal = l.weight != null ? l.weight : '';
		const pointsVal = l.points != null ? l.points : '';

		// 获取劳动图片，从laborsData的images字段获取
		let imageHtml = '';
		try {
			let images = [];
			if (l.images && l.images !== 'null') {
				images = JSON.parse(l.images);
			}
			if (images.length > 0) {
				imageHtml = images.map(filename => {
					const url = `/static/images/${filename}`;
					return `<img src="${url}" width="25" height="25">`;
				}).join('<br>');
			}
		} catch (e) {
			console.warn('解析劳动图片失败:', e, 'images:', l.images);
		}

		const row = `<tr><td>${escapeHtml(startStr)}</td>`
			+ `<td>${escapeHtml(endStr)}</td>`
			+ `<td>${escapeHtml(workerDisplay)}</td>`
			+ `<td>${escapeHtml(l.name || '')}</td>`
			+ `<td>${escapeHtml(l.content || '')}</td>`
			+ `<td>${escapeHtml(hoursVal)}</td>`
			+ `<td>${escapeHtml(weightVal)}</td>`
			+ `<td>${escapeHtml(pointsVal)}</td>`
			+ `<td>${imageHtml}</td></tr>`;
		tableRows.push(row);
	}

	const tableHtml = tableRows.join('');
	return `<!doctype html><html><head><meta charset="utf-8" /></head><body><table border="1"><thead><tr><th>开始时间</th><th>结束时间</th><th>成员昵称</th><th>劳动名称</th><th>劳动内容</th><th>工时(小时)</th><th>权重</th><th>工分</th><th>劳动图片</th></tr></thead><tbody>${tableHtml}</tbody></table></body></html>`;
}

/**
 * 解析HTML表格并提取图片信息
 * @param {string} htmlContent - HTML表格字符串
 * @returns {Object} 包含headers, rows, images的对象
 */
function parseHtmlTableWithImages(htmlContent) {
	const parser = new DOMParser();
	const doc = parser.parseFromString(htmlContent, 'text/html');
	const rows = doc.querySelectorAll('tr');

	const result = {
		headers: [],
		rows: [],
		images: []
	};

	if (rows.length === 0) return result;          // 空表格直接返回

	/* ---------- 1. 处理表头 ---------- */
	const headerCells = rows[0].querySelectorAll('td, th');
		result.headers = Array.from(headerCells, cell =>
    	(cell.textContent || cell.innerText || '').trim()
	);

	/* ---------- 2. 查找图片列索引 ---------- */
	const laborImageIndex = result.headers.indexOf('劳动图片');
	const evalImageIndex  = result.headers.indexOf('评价图片');

	/* ---------- 3. 处理数据行 ---------- */
	for (let i = 1; i < rows.length; i++) {
		const row = rows[i];
		const cells = row.querySelectorAll('td, th');
		const rowData = [];
		const rowImages = { laborImages: [], evalImages: [] };

		for (let j = 0; j < cells.length; j++) {
			const cell = cells[j];
			const images = cell.querySelectorAll('img');

			// 提取文本内容
			let text = cell.textContent || cell.innerText || '';
			rowData.push(text.trim());

			// 提取图片URL
			if (images.length > 0) {
				const urls = Array.from(images).map(img => img.src);
				if (j === laborImageIndex) {
					rowImages.laborImages = urls;
				} else if (j === evalImageIndex) {
					rowImages.evalImages = urls;
				}
			}
		}

		result.rows.push(rowData);
		result.images.push(rowImages);
	}

	return result;
}

/**
 * 通过id获取劳动记录
 * @param {number|string} id - 劳动记录ID
 * @param {Array} labors - 劳动记录数组
 * @returns {Object|null} 找到的劳动记录或null
 */
function getLaborById(id, labors) {
	return labors.find(labor => labor.id === id);
}


/********************************************************************************
 *                             permission check
 *                             权限检查
 * *****************************************************************************/

/**
 * 检查用户是否有导出表格的权限
 * 只有正式成员和核心成员，且不是离开状态的成员才能导出
 * @returns {Promise<boolean>} 是否有权限
 */
async function checkExportPermission() {
	try {
		const sessionResponse = await fetch('/api/session', { credentials: 'include' });
		if (!sessionResponse.ok) {
			return false;
		}
		const sessionData = await sessionResponse.json();
		const currentUser = sessionData.session;
		if (!currentUser) {
			return false;
		}

		// 从全局用户列表获取完整角色和状态信息
		if (!window._allUsers || window._allUsers.length === 0) {
			return false;
		}
		const fullUser = window._allUsers.find(u => u.id == currentUser.id);
		if (!fullUser) {
			return false;
		}

		const userRole = fullUser.role || '';
		const userStatus = fullUser.status || '线上';

		// 检查角色：必须是正式成员或核心成员
		const hasCorrectRole = userRole === '正式成员' || userRole === '核心成员';

		// 检查状态：不能是离开状态
		const isNotLeaving = userStatus !== '离开';

		return hasCorrectRole && isNotLeaving;
	} catch (error) {
		console.error('检查导出权限失败:', error);
		return false;
	}
}

/**
 * 检查用户是否是离开状态
 * @returns {Promise<boolean>} 是否是离开状态
 */
async function checkLeavingStatus() {
	try {
		const sessionResponse = await fetch('/api/session', { credentials: 'include' });
		if (!sessionResponse.ok) {
			return false;
		}
		const sessionData = await sessionResponse.json();
		const currentUser = sessionData.session;
		if (!currentUser) {
			return false;
		}

		// 从全局用户列表获取完整角色和状态信息
		if (!window._allUsers || window._allUsers.length === 0) {
			return false;
		}
		const fullUser = window._allUsers.find(u => u.id == currentUser.id);
		if (!fullUser) {
			return false;
		}

		const userStatus = fullUser.status || '线上';
		return userStatus === '离开';
	} catch (error) {
		console.error('检查离开状态失败:', error);
		return false;
	}
}

/**
 * 检查用户是否有休假管理权限（申请和删除休假记录）
 * 实习成员、正式成员、核心成员都可以，但离开状态成员不行
 * @returns {Promise<boolean>} 是否有权限
 */
async function checkLeavePermission() {
	try {
		const sessionResponse = await fetch('/api/session', { credentials: 'include' });
		if (!sessionResponse.ok) {
			return false;
		}
		const sessionData = await sessionResponse.json();
		const currentUser = sessionData.session;
		if (!currentUser) {
			return false;
		}

		// 从全局用户列表获取完整角色和状态信息
		if (!window._allUsers || window._allUsers.length === 0) {
			return false;
		}
		const fullUser = window._allUsers.find(u => u.id == currentUser.id);
		if (!fullUser) {
			return false;
		}

		const userRole = fullUser.role || '';
		const userStatus = fullUser.status || '线上';

		// 检查角色：必须是实习成员、正式成员或核心成员
		const hasCorrectRole = userRole === '实习成员' || userRole === '正式成员' || userRole === '核心成员';

		// 检查状态：不能是离开状态
		const isNotLeaving = userStatus !== '离开';

		return hasCorrectRole && isNotLeaving;
	} catch (error) {
		console.error('检查休假权限失败:', error);
		return false;
	}
}