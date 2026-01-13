/********************************************************************************
 *                             API Helper Functions
 *                             API 辅助函数 - 共享函数
 * *****************************************************************************/

// Session is managed server-side; this returns {wechat,nickname} or null
async function getSession(){
	const r = await fetch('/api/session', {credentials: 'include'});
	if (!r.ok) return null;
	const j = await r.json();
	return j.session || null;
}

// 获取微信号到昵称的用户键值对 map { wechat -> nickname } 
async function loadUsersMap(){
	const r = await fetch('/api/users', {credentials: 'include'});
	if (!r.ok) return {};
	const j = await r.json();
	// return object keyed by wechat id for compatibility with existing code
	const obj = {};
	(j.users||[]).forEach(u=> obj[u.wechat_id] = {nickname: u.nickname});
	return obj;
}

// Storage helpers now use server-side MySQL via api
async function loadLabors(){
	const r = await fetch('/api/labors', {credentials: 'include'});
	if (!r.ok) return [];
	const j = await r.json();
	return j.labors || [];
}

// 根据主键拉单条 labor
async function fetchLaborById(id) {
  const r = await fetch(`/api/labors?id=${id}`, { credentials: 'include' });
  if (!r.ok) return null;
  const j = await r.json();
  return j.labors[0] || null;
}

// 获取筛选后的 labors
async function getFiltedLabors(start, end, wechat = '', limit = 0, isOvertime = '') {
	const params = new URLSearchParams();
	if (start) params.append('start', start);
	if (end) params.append('end', end);
	if (wechat) params.append('wechat', wechat);
	if (limit > 0) params.append('limit', limit);
	if (isOvertime) params.append('is_overtime', isOvertime);
	const r = await fetch('/api/labors?' + params, {credentials: 'include'});
	if (!r.ok) return [];
	const j = await r.json();
	return j.labors || [];
}

// 加载并显示劳动记录的图片
async function loadLaborImages(laborId, container) {
	container.innerHTML = '';
	const r = await fetch(`/api/labors/${laborId}/images`, {credentials: 'include'});
	if (!r.ok) return;
	const images = await r.json();
	images.forEach(img => {
		const imgEl = document.createElement('img');
		imgEl.src = img.url;
		imgEl.style.cssText = 'max-width:100px;max-height:100px;margin:5px;cursor:pointer;';
		imgEl.onclick = () => showZoomImage(img.url);
		container.appendChild(imgEl);
	});
}

// 上传图片
async function uploadLaborImages(laborId, fileList, container) {
	const arr = Array.from(fileList).filter(f => f.type.startsWith('image/'));
	for (const file of arr) {
		const formData = new FormData();
		formData.append('image', file);
		const r = await fetch(`/api/labors/${laborId}/images`, {
			method: 'POST', credentials: 'include', body: formData
		});
		if (r.ok) {
			await loadLaborImages(laborId, container);
		} else {
			alert('上传失败');
		}
	}
}

// 将图片URL转换为base64数据URI
async function imageToBase64(url) {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => {
			const canvas = document.createElement('canvas');
			const ctx = canvas.getContext('2d');
			canvas.width = img.width;
			canvas.height = img.height;
			ctx.drawImage(img, 0, 0);
			resolve(canvas.toDataURL('image/jpeg'));
		};
		img.onerror = reject;
		img.src = url;
	});
}

// 导出 CSV (by date range or all)
async function exportCSV(range){
	const labors = await loadLabors();
	if (!labors.length) return;
	let arr = labors;
	if (range){
		const start = new Date(range.start), end = new Date(range.end);
		arr = labors.filter(l => {
			const d = new Date(l.start_time);
			return d >= start && d <= end;
		});
	}
	const csv = ['开始时间,结束时间,微信号,昵称,劳动名称,内容,工时,权重,工分'].concat(
		arr.map(l => `${l.start_time},${l.end_time},${l.wechat},${l.nickname},${l.name},${l.content},${l.hours},${l.weight},${l.points}`)
	).join('\n');
	const blob = new Blob([csv], {type: 'text/csv'});
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = 'labors.csv';
	a.click();
	URL.revokeObjectURL(url);
}

// export by explicit datetime range (DB-format strings 'YYYY-MM-DD HH:MM:SS' assumed local)
async function exportCSVRange(start_dt_str, end_dt_str){
	// ask server to return only labors that fall in or overlap the requested range
	const params = new URLSearchParams();
	if (start_dt_str) params.append('start', start_dt_str);
	if (end_dt_str) params.append('end', end_dt_str);
	const r = await fetch('/api/export/csv?' + params, {credentials:'include'});
	if (!r.ok) { alert('导出失败'); return; }
	const blob = await r.blob();
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `labors_${start_dt_str || 'start'}_${end_dt_str || 'end'}.csv`;
	a.click();
	URL.revokeObjectURL(url);
}

/********************************************************************************
 *                             Generic HTTP API Functions
 *                             通用HTTP API函数
 * *****************************************************************************/

// Generic GET request
async function apiGet(url, options = {}) {
	const defaultOptions = {
		credentials: 'include',
		headers: {
			'Content-Type': 'application/json'
		}
	};

	const finalOptions = { ...defaultOptions, ...options };

	try {
		const response = await fetch(url, finalOptions);
		const data = await response.json();
		return {
			ok: response.ok,
			status: response.status,
			data: data,
			...data
		};
	} catch (error) {
		console.error('API GET error:', error);
		return {
			ok: false,
			error: error.message
		};
	}
}

// Generic POST request
async function apiPost(url, data = null, options = {}) {
	const defaultOptions = {
		method: 'POST',
		credentials: 'include',
		headers: {
			'Content-Type': 'application/json'
		}
	};

	if (data) {
		defaultOptions.body = JSON.stringify(data);
	}

	const finalOptions = { ...defaultOptions, ...options };

	try {
		const response = await fetch(url, finalOptions);
		const result = await response.json();
		return {
			ok: response.ok,
			status: response.status,
			data: result,
			...result
		};
	} catch (error) {
		console.error('API POST error:', error);
		return {
			ok: false,
			error: error.message
		};
	}
}

// Generic PUT request
async function apiPut(url, data = null, options = {}) {
	const defaultOptions = {
		method: 'PUT',
		credentials: 'include',
		headers: {
			'Content-Type': 'application/json'
		}
	};

	if (data) {
		defaultOptions.body = JSON.stringify(data);
	}

	const finalOptions = { ...defaultOptions, ...options };

	try {
		const response = await fetch(url, finalOptions);
		const result = await response.json();
		return {
			ok: response.ok,
			status: response.status,
			data: result,
			...result
		};
	} catch (error) {
		console.error('API PUT error:', error);
		return {
			ok: false,
			error: error.message
		};
	}
}

// Generic DELETE request
async function apiDelete(url, options = {}) {
	const defaultOptions = {
		method: 'DELETE',
		credentials: 'include',
		headers: {
			'Content-Type': 'application/json'
		}
	};

	const finalOptions = { ...defaultOptions, ...options };

	try {
		const response = await fetch(url, finalOptions);
		let result = null;
		try {
			result = await response.json();
		} catch (e) {
			// DELETE requests might not have a body
			result = {};
		}
		return {
			ok: response.ok,
			status: response.status,
			data: result,
			...result
		};
	} catch (error) {
		console.error('API DELETE error:', error);
		return {
			ok: false,
			error: error.message
		};
	}
}