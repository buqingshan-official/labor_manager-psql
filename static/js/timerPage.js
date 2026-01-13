/*****************************************************************************
 *                             global var 
 *                             全局变量
 ******************************************************************************/
// userCookie is now defined in main.js

// data
let usersMap = {};

// Timer page
const bigBtn = qs('bigBtn');
const userInfo = qs('userInfo');
// 结束任务弹出用户表单
const laborInfoModal = qs('laborInfoModal');

// attach editing handlers for newly created editable cells
const historyEl = qs('history');
const historyName = qs('history_name');
const historyTbody = qs('history_tbody');

/* ====== 历史记录区分页 ====== */
let historyPageSize = 10;   // 每页条数
let historyCurrentPage = 1; // 当前页码（1 起始）
let laborsCurrentPage = 1;  // 用于renderLaborsWithPagination
/********************************************************************************
 *                             frontend url route
 *                             前端路由
 * *****************************************************************************/
// create a new labor entry on server
async function createLabor(entry){
	const r = await fetch('/api/labors', {
		method: 'POST', credentials: 'include', headers: {'Content-Type':'application/json'},
		body: JSON.stringify(entry)
	});
	const txt = await r.text();
	try{
		const j = JSON.parse(txt);
		if (!r.ok) { console.error('createLabor error response:', j); return j; }
		return j;
	}catch(e){
		console.error('createLabor non-json response:', txt);
		throw new Error('createLabor: non-json response');
	}
}

// update labor by id
async function updateLabor(id, fields){
	const r = await fetch(`/api/labors/${id}`, {
		method: 'PUT', credentials: 'include', headers: {'Content-Type':'application/json'},
		body: JSON.stringify(fields)
	});
	const txt = await r.text();
	try{
		const j = JSON.parse(txt);
		if (!r.ok) { console.error('updateLabor error response:', j); return j; }
		return j;
	}catch(e){
		console.error('updateLabor non-json response:', txt);
		throw new Error('updateLabor: non-json response');
	}
}

// delete labor by id
async function deleteLabor(id){
	if (!id) return {ok:false};
	const r = await fetch(`/api/labors/${id}`, {
		method: 'DELETE', credentials: 'include'
	});
	const txt = await r.text();
	try{
		const j = JSON.parse(txt);
		if (!r.ok) { console.error('deleteLabor error response:', j); return j; }
		return j;
	}catch(e){
		console.error('deleteLabor non-json response:', txt);
		return {ok:false};
	}
}

/********************************************************************************
 *                             DOM UI
 *                             交互控件设计
 * *****************************************************************************/

// 删除劳动记录
function delete_labor_entry(entry) {

}

// 更改劳动记录
function update_labor_entry(entry) {

}

// 添加劳动记录
function insert_labor_entry(entry) {

}

// 查找劳动记录
function find_labor_entry_by() {

}

function showConfirm(message){
	return new Promise((resolve)=>{
		createConfirmModal();
		const modal = qs('confirmModal'); const msg = qs('confirmMsg'); const ok = qs('confirmOk'); const cancel = qs('confirmCancel');
		if (!modal || !msg || !ok || !cancel) return resolve(false);
		msg.textContent = message || '';
		modal.style.display = 'flex';
		// ensure focus
		ok.focus();
		function cleanup(){ modal.style.display='none'; ok.removeEventListener('click', onOk); cancel.removeEventListener('click', onCancel); }
		function onOk(){ cleanup(); resolve(true); }
		function onCancel(){ cleanup(); resolve(false); }
		ok.addEventListener('click', onOk);
		cancel.addEventListener('click', onCancel);
	});
}

function showDateTimeModal(initialFull, allowClear){
	return new Promise((resolve)=>{
		createDateTimeModal();
		const modal = qs('dateTimeModal'); if (!modal) return resolve({action:'cancel'});
		const dateInput = qs('dt_date'); const timeInput = qs('dt_time'); const btnOk = qs('dt_ok'); const btnCancel = qs('dt_cancel'); const btnClear = qs('dt_clear');
		// parse initial value (DB format 'YYYY-MM-DD HH:MM:SS' or ISO)
		let pd = parseLocalDateTime(initialFull) || new Date(initialFull || '');
		if (pd && !isNaN(pd)){
			// fill date/time as local fields
			const yy = pd.getFullYear(); const mm = pad(pd.getMonth()+1); const dd = pad(pd.getDate());
			const hh = pad(pd.getHours()); const min = pad(pd.getMinutes());
			dateInput.value = `${yy}-${mm}-${dd}`;
			timeInput.value = `${hh}:${min}`;
		}else{
			dateInput.value = '';
			timeInput.value = '';
		}
		// show/enable clear button depending on allowClear
		btnClear.style.display = allowClear ? '' : 'none';
		modal.style.display = 'flex';
		// focus
		setTimeout(()=>{ dateInput.focus(); }, 50);
		function cleanup(){ modal.style.display='none'; btnOk.removeEventListener('click', onOk); btnCancel.removeEventListener('click', onCancel); btnClear.removeEventListener('click', onClear); }
		function onOk(){
			const d = dateInput.value; const t = timeInput.value;
			if (!d){ alert('请选择日期'); return; }
			// default time to 00:00 if empty
			const tt = (t && t.length>=4) ? t : '00:00';
			// produce 'YYYY-MM-DD HH:MM:SS'
			const out = `${d} ${tt}:00`;
			cleanup(); resolve({action:'ok', value: out});
		}
		function onClear(){ cleanup(); resolve({action:'clear'}); }
		function onCancel(){ cleanup(); resolve({action:'cancel'}); }
		btnOk.addEventListener('click', onOk); btnCancel.addEventListener('click', onCancel); btnClear.addEventListener('click', onClear);
	});
}

function nowISO(){ return new Date().toISOString(); }
function nowLocal(){ return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' }).replace(' ', 'T') + '+08:00'; }

async function renderUser(){
	const s = await getSession();
	if (s) userInfo.innerText = `当前用户：${s.nickname} (${s.wechat})`;
	else userInfo.innerText = '未登录（请先登录）';
}

/** 结束任务显示输入表单 **/
// Create a reusable modal for entering labor information (name, content, weight)
// showLaborInfoModal(initialName, autoConfirm, initialWeight) -> Promise<{action:'ok'|'cancel', name?: string, content?: string, weight?: number}>
function laborInfoModalEventBind(){
	const modal = qs('laborInfoModal');
	// click outside to cancel
	laborInfoModal.addEventListener('click', (e)=>{ if (e.target === modal) modal.style.display='none'; });
	// escape to cancel
	document.addEventListener('keydown', (e)=>{ if (e.key === 'Escape'){ const m = qs('laborInfoModal'); if (m) m.style.display='none'; } });
}

function showLaborInfoModal(initialName = '', autoConfirm = false, initialWeight = '', initialContent = ''){
	return new Promise((resolve)=>{
	const modal = qs('laborInfoModal');
	const nameInput = qs('laborInfoName');
	const contentInput = qs('laborInfoContent');
	const weightInput = qs('laborInfoWeight');
	const okBtn = qs('laborInfoOk');
	const cancelBtn = qs('laborInfoCancel');
	
	if (!modal || !nameInput || !contentInput || !weightInput || !okBtn || !cancelBtn) return resolve({action: 'cancel'});
	
	// Set initial values
	nameInput.value = initialName || '';
	contentInput.value = initialContent || '';
	weightInput.value = initialWeight || '';

	modal.style.display = 'block';

	// add modal event listeners
	const onModalClick = (e) => { if (e.target === modal) modal.style.display='none'; };
	const onEscape = (e) => { if (e.key === 'Escape') modal.style.display='none'; };
	modal.addEventListener('click', onModalClick);
	document.addEventListener('keydown', onEscape);
	
	// 添加权重输入框的实时自动调整功能
	function autoAdjustWeight() {
		const inputValue = weightInput.value.trim();
		if (inputValue === '' || inputValue.endsWith('.')) {
		// 保持空值或以小数点结尾的不变
		return;
		}

		let value = parseFloat(inputValue);
		if (!isNaN(value)) {
		// 自动调整数值到0-3之间
		value = Math.max(0, Math.min(3, value));
		// 保持一位或两位小数的显示格式
		weightInput.value = value;
		}
		// 非数字输入时保持不变，让用户继续输入
	}
	
	// 添加输入过滤功能，确保只能输入数字和小数点
	function filterWeightInput(e) {
		const char = e.key;
		const currentValue = weightInput.value;
		
		// 允许特殊按键（删除、退格、方向键等）
		if (e.ctrlKey || e.altKey || e.metaKey) {
		return;
		}
		
		// 允许数字
		if (char >= '0' && char <= '9') {
		return;
		}
		
		// 允许单个小数点
		if (char === '.' && !currentValue.includes('.')) {
		return;
		}
		
		// 其他字符阻止输入
		e.preventDefault();
	}
	
	// 绑定实时调整事件
	weightInput.addEventListener('input', autoAdjustWeight);
	weightInput.addEventListener('change', autoAdjustWeight);
	weightInput.addEventListener('blur', autoAdjustWeight);
	// 绑定输入过滤事件
	weightInput.addEventListener('keypress', filterWeightInput);
	
	modal.style.display = 'flex';
	
	// Ensure focus
	if (initialName) {
		contentInput.focus();
	} else {
		nameInput.focus();
	}
	
	// 如果设置了自动确认，延迟一小段时间后自动点击确认按钮
	if (autoConfirm) {
		setTimeout(() => {
		okBtn.click();
		}, 100);
	}
	
	function cleanup(){
		modal.style.display = 'none';
		okBtn.removeEventListener('click', onOk);
		cancelBtn.removeEventListener('click', onCancel);
		nameInput.removeEventListener('keydown', onKeydown);
		contentInput.removeEventListener('keydown', onKeydown);
		weightInput.removeEventListener('keydown', onKeydown);
		// 移除权重输入框的实时调整事件监听器
		weightInput.removeEventListener('input', autoAdjustWeight);
		weightInput.removeEventListener('change', autoAdjustWeight);
		weightInput.removeEventListener('blur', autoAdjustWeight);
		// 移除输入过滤事件监听器
		weightInput.removeEventListener('keypress', filterWeightInput);
	}
	
	function onKeydown(e){
		if (e.key === 'Enter' && e.ctrlKey) {
		onOk();
		}
	}
	
	function onOk(){
		let name = nameInput.value.trim();
		const content = contentInput.value.trim();
		let weight = parseFloat(weightInput.value.trim());
		if (isNaN(weight)) weight = 1.0;

		// 劳动名称非必填，没有填写时自动填入"未命名"
		if (!name) {
		name = '未命名';
		}

		// 自动调整权重值到0-3之间
		weight = Math.max(0, Math.min(3, weight));

		cleanup();
		resolve({action: 'ok', name, content, weight});
	}
	
	function onCancel(){
		cleanup();
		resolve({action: 'cancel'});
	}
	
	okBtn.addEventListener('click', onOk);
	cancelBtn.addEventListener('click', onCancel);
	nameInput.addEventListener('keydown', onKeydown);
	contentInput.addEventListener('keydown', onKeydown);
	weightInput.addEventListener('keydown', onKeydown);
	});
}


/********************************************************************************
 *                             history DOM UI
 *                             历史劳动记录
 * *****************************************************************************/
const TheadOrder = [
	'operator',
	'start_at', 
	'end_at',
	'user', 
	'name',
	'content',
	'hours',
	'weight',
	'points'
]
// helper: start editing given editable span (shared so td dblclick can reuse)
function startEdit(span){
	return (async function(){
		const id = span.dataset.id; const field = span.dataset.field;
		// create input
		const origFull = span.dataset.full || span.textContent || '';
		const input = document.createElement('input'); input.className='inline-edit';
		// if editing datetime, show modal picker (works across browsers). For other fields use inline input.
		if (field==='start_at' || field==='end_at'){
			// show modal picker with initial value from data-full (DB format) and allow clearing for end_at
			const allowClear = (field==='end_at');
			const res = await showDateTimeModal(origFull, allowClear);
			if (!res || res.action === 'cancel') return;
			// prepare payload based on action
			const payload = {};
			if (res.action === 'clear'){
				if (field === 'end_at') payload[field] = null;
			}else if (res.action === 'ok'){
				// res.value is 'YYYY-MM-DD HH:MM:SS'
				payload[field] = res.value;
			}
			// now reuse same update logic as below: compute hours/points and send update
			try{
				// determine effective start/end/weight after edit
				const row = span.closest('tr');
				const startCell = row.querySelector('[data-field="start_at"]');
				const endCell = row.querySelector('[data-field="end_at"]');
				const weightCell = row.querySelector('[data-field="weight"]');
				let startVal = (field==='start_at') ? (payload['start_at'] || null) : (startCell ? (startCell.dataset.full || startCell.textContent) : null);
				let endVal = (field==='end_at') ? (payload['end_at'] || null) : (endCell ? (endCell.dataset.full || endCell.textContent) : null);
				let weightVal = (field==='weight') ? payload['weight'] : (weightCell? parseFloat(weightCell.textContent) : 1);
				const pdStart = startVal ? parseLocalDateTime(startVal) : null;
				const pdEnd = endVal ? parseLocalDateTime(endVal) : null;
				if (pdStart && pdEnd){
					let hours = (pdEnd - pdStart)/3600000; if (hours < 0) hours += 24; hours = Math.round(hours*100)/100; payload['hours'] = hours; payload['points'] = Math.round(hours * (weightVal||1) * 100)/100;
				}else{
					if (payload.hasOwnProperty('start_at') || payload.hasOwnProperty('end_at')){ payload['hours'] = null; payload['points'] = null; }
				}
				const resUp = await updateLabor(id, payload);
				if (!resUp || !resUp.ok){ alert('更新失败'); return; }
				// on success, update DOM cells: update span text and data-full
				if (payload[field] !== undefined){
					if (field==='start_at' || field==='end_at'){
						const target = row.querySelector(`[data-field="${field}"]`);
						const full = payload[field]===null? '' : payload[field];
						target.dataset.full = full;
						target.textContent = full? formatShort(full) : (field==='end_at'? '进行中' : '');
					}else{
						const target = row.querySelector(`[data-field="${field}"]`);
						target.textContent = payload[field];
					}
				}
				if (payload.hasOwnProperty('hours')){ const hoursTd = row.children[TheadOrder.indexOf('hours')]; hoursTd.textContent = payload.hours? (payload.hours.toFixed? payload.hours.toFixed(2): payload.hours): ''; }
				if (payload.hasOwnProperty('points')){ const pointsTd = row.children[TheadOrder.indexOf('points')]; pointsTd.textContent = payload.points? (payload.points.toFixed? payload.points.toFixed(2): payload.points): ''; }
			}catch(err){ console.error(err); alert('更新出错'); }
			return;
		}else{
			input.type = 'text'; input.value = origFull;
		}
		// replace span content
		span.style.display='none'; span.parentNode.insertBefore(input, span);
		input.focus(); if (typeof input.select === 'function') input.select();
		// ensure input is visible above mobile keyboard: add class and scroll into view
		document.body.classList.add('keyboard-open');
		setTimeout(()=>{ try{ input.scrollIntoView({behavior:'smooth', block:'center'}); }catch(e){} }, 250);
		async function finish(save){
			const newVal = input.value.trim();
			input.remove(); span.style.display='';
			if (!save) return;
			// prepare payload
			const payload = {};
			try{
				if (field==='start_at' || field==='end_at'){
					// allow clearing end_at by empty value
					if (newVal === '' && field==='end_at'){
						payload[field] = null;
					}else{
						// if using datetime-local input, value looks like YYYY-MM-DDTHH:MM
						let pd = null;
						if (input.type === 'datetime-local'){
							// append :00 seconds
							const v = newVal.indexOf('T')!==-1 ? newVal : (newVal.replace(' ', 'T'));
							pd = parseLocalDateTime(v) || new Date(v);
						}else{
							pd = parseLocalDateTime(newVal) || parseLocalDateTime(span.dataset.full);
						}
						if (!pd) { alert('无法解析日期时间，请使用 YYYY-MM-DD HH:MM 或 YYYY-MM-DD HH:MM:SS'); return; }
						const f = pd.getFullYear() + '-' + pad(pd.getMonth()+1) + '-' + pad(pd.getDate()) + ' ' + pad(pd.getHours()) + ':' + pad(pd.getMinutes()) + ':' + pad(pd.getSeconds());
						payload[field] = f;
					}
				}else if (field==='weight'){
					let num = parseFloat(newVal);
					if (isNaN(num)){ alert('权重必须为数字'); return; }
					num = Math.max(0, Math.min(3, num));
					payload[field] = num;
				}else if (field==='name'){
					payload[field] = newVal || '';
				}else if (field==='content'){
					payload[field] = newVal || '';
				}

				// if updating start/end or weight, we should recompute hours/points
				// fetch current row values from DOM
				const needRecompute = ['start_at','end_at','weight'].includes(field);
				const row = span.closest('tr');
				if (needRecompute) {
					const startCell = row.querySelector('[data-field="start_at"]');
					const endCell = row.querySelector('[data-field="end_at"]');
					const weightCell = row.querySelector('[data-field="weight"]');
					// determine effective start/end/weight after edit
					let startVal = (field==='start_at') ? (payload['start_at'] || null) : (startCell ? (startCell.dataset.full || startCell.textContent) : null);
					let endVal = (field==='end_at') ? (payload['end_at'] || null) : (endCell ? (endCell.dataset.full || endCell.textContent) : null);
					let weightVal = (field==='weight') ? payload['weight'] : (weightCell? parseFloat(weightCell.textContent) : 1);
					if (isNaN(weightVal)) weightVal = 1;
					// parse into Dates
					const pdStart = startVal ? parseLocalDateTime(startVal) : null;
					const pdEnd = endVal ? parseLocalDateTime(endVal) : null;
					if (pdStart && pdEnd){
						let hours = (pdEnd - pdStart)/3600000; if (hours < 0) hours += 24; hours = Math.round(hours*100)/100; payload['hours'] = hours; payload['points'] = Math.round(hours * weightVal * 100)/100;
					}else{
						// if end missing, clear hours/points
						if (payload.hasOwnProperty('start_at') || payload.hasOwnProperty('end_at')){ payload['hours'] = null; payload['points'] = null; }
					}
				}
				
				// send update
				const res = await updateLabor(id, payload);
				if (!res || !res.ok){ alert('更新失败'); return; }
				// on success, update DOM cells: update span text and data-full
				if (payload[field] !== undefined){
					if (field==='start_at' || field==='end_at'){
						const target = row.querySelector(`[data-field="${field}"]`);
						const full = payload[field]===null? '' : payload[field];
						target.dataset.full = full;
						target.textContent = full? formatShort(full) : (field==='end_at'? '进行中' : '');
					}else{
						const target = row.querySelector(`[data-field="${field}"]`);
						target.textContent = payload[field];
					}
				}
				// update hours and points cells
				if (payload.hasOwnProperty('hours')){
					const hoursTd = row.children[TheadOrder.indexOf('hours')]; hoursTd.textContent = payload.hours? (payload.hours.toFixed? payload.hours.toFixed(2): payload.hours): '';
				}
				if (payload.hasOwnProperty('points')){
					const pointsTd = row.children[TheadOrder.indexOf('points')]; pointsTd.textContent = payload.points? (payload.points.toFixed? payload.points.toFixed(2): payload.points): '';
				}
			}catch(err){ console.error(err); alert('更新出错'); }
		}
		input.addEventListener('blur', ()=>{ document.body.classList.remove('keyboard-open'); finish(true); });
		input.addEventListener('change', ()=>{ if (input.type==='datetime-local') finish(true); });
		input.addEventListener('keydown', (ev)=>{ if (ev.key==='Enter'){ ev.preventDefault(); finish(true); } if (ev.key==='Escape'){ finish(false); } });
	})();
}

async function refreshHistory(){
	
	const s = await getSession();
	if (!s){ location.href = 'auth.html'; return; }

	// 1. 取当前用户全部记录
	const my = await getFiltedLabors(null,null,userCookie.wechat);
	// sort by start_at descending (newest first)
	my.sort((a,b)=>{ const da = parseLocalDateTime(a.start_at) || 0; const db = parseLocalDateTime(b.start_at) || 0; return db - da; });
	
	// 2. 分页
	const pg = calcPagination(my.length, historyPageSize, historyCurrentPage);
	historyCurrentPage = pg.currentPage; // 可能被矫正
	const pageData = my.slice(pg.startIndex, pg.endIndex);
	// 3. 画 tbody
	// 生成和显示劳动记录条目
	let rows = '';
	pageData.forEach(h=>{
		rows += generateLaborTrByData(h);
	});
	historyTbody.innerHTML = rows;
	// 4. 画分页控件
	let oldPg = document.getElementById('historyPagination');
	if (oldPg) oldPg.remove();
	const paginationHtml = renderPagination(pg.currentPage, pg.totalPages, pg.totalRecords);
	if (paginationHtml) {
		const wrapper = document.createElement('div');
		wrapper.id = 'historyPagination';
		wrapper.innerHTML = paginationHtml;
		historyEl.appendChild(wrapper); // 放在表格下方
		bindPaginationEvents(
			() => { historyCurrentPage--; refreshHistory(); },
			() => { historyCurrentPage++; refreshHistory(); }
		);
	}
	// 5. 绑定交互逻辑
	bindHistoryRowEvents();


	/*
	// 2. 调用renderLaborsWithPagination
	laborsCurrentPage = historyCurrentPage;
	renderLaborsWithPagination(my, historyTbody, historyCurrentPage, historyPageSize);
	historyCurrentPage = laborsCurrentPage;

	// 3. 绑定交互逻辑
	bindHistoryRowEvents();
	*/
}

// 绑定交互逻辑
function bindHistoryRowEvents() {
  // 双击编辑
  historyEl.querySelectorAll('.editable').forEach(el => {
    el.addEventListener('dblclick', e => { e.stopPropagation(); startEdit(e.currentTarget); });
  });
  historyEl.querySelectorAll('tbody tr td').forEach(td => {
    td.addEventListener('dblclick', e => {
      const span = td.querySelector('.editable');
      if (span) startEdit(span);
    });
  });

  // 查看详情
  historyEl.querySelectorAll('.view-labor').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.preventDefault();
      const labor = await fetchLaborById(btn.dataset.id);
      labor ? showLaborDetail(labor) : alert('未找到该记录');
    });
  });

  // 右键/长按删除
  historyEl.querySelectorAll('tbody tr').forEach(tr => {
    const idSpan = tr.querySelector('.editable[data-id]');
    const id = idSpan ? idSpan.dataset.id : null;
    if (!id) return;

    tr.addEventListener('contextmenu', async e => {
      e.preventDefault();
      const ok = await showConfirm('确定要删除这条记录吗？此操作不可撤销');
      if (!ok) return;
      const res = await deleteLabor(Number(id));
      if (!res || !res.ok) { alert('删除失败'); return; }
      tr.remove();
    });

    let touchTimer = null, touchMoved = false;
    tr.addEventListener('touchstart', e => {
      touchMoved = false;
      touchTimer = setTimeout(async () => {
        const ok = await showConfirm('确定要删除这条记录吗？此操作不可撤销');
        if (!ok) return;
        const res = await deleteLabor(Number(id));
        if (!res || !res.ok) { alert('删除失败'); return; }
        tr.remove();
      }, 600);
    });
    tr.addEventListener('touchmove', () => { touchMoved = true; clearTimeout(touchTimer); });
    tr.addEventListener('touchend', () => clearTimeout(touchTimer));
  });
}

/********************************************************************************
 *                             taskBtn DOM UI
 *                             任务计时按钮
 * *****************************************************************************/
async function startTask(){
	const s = await getSession();
	// if (!s){ alert('请先登录'); location.href='auth.html'; return; } ！！！
	const entry = {name:'', worker_wechat: s.wechat, start_at: nowLocal(), end_at: null, weight:1, points:0};
	await createLabor(entry);
	bigBtn.innerText = '结束'; bigBtn.dataset.state='running';
	bigBtn.classList.add('running'); bigBtn.setAttribute('aria-pressed','true');
	await refreshHistory();
}

async function endTask(){
	const s = await getSession();
	if (!s) return;
	const labors = await getFiltedLabors(null, null, userCookie.wechat);
	// sort labors by start_at descending so newest are shown first
	labors.sort((a,b)=>{ const da = parseLocalDateTime(a.start_at) || 0; const db = parseLocalDateTime(b.start_at) || 0; return db - da; });
	// find last running task for this worker
	for (let i=labors.length-1;i>=0;i--){
		const e = labors[i];
		if (e.worker_wechat === s.wechat && !e.end_at){
			// preserve any existing name (user may have edited it in the recent list)
			const existingName = e.name || '';
			let nameToSave = existingName && String(existingName).trim() !== '' ? existingName : null;
			let contentToSave = e.content || '';
			let weightToSave = e.weight || 1.0;
			
			// show labor info modal to get details
			const result = await showLaborInfoModal(existingName, false, e.weight || 1.0, e.content || '');

			if (result.action === 'ok') {
				nameToSave = result.name;
            	contentToSave = result.content;
            	weightToSave = result.weight;
			} else {
				// If user cancelled, don't end the task
            	return;
			}
			
			const end_at = nowLocal();
			// compute hours; account for crossing midnight
			const st = parseLocalDateTime(e.start_at); const ed = parseLocalDateTime(end_at);
			let hours = (ed - st)/3600000;
			if (hours < 0) hours += 24; // simple midnight fix
			hours = Math.round(hours*100)/100;
			const points = Math.round(hours * weightToSave * 100)/100;
			await updateLabor(e.id, {name: nameToSave, content: contentToSave, end_at, hours, points, weight: weightToSave});
			break;
		}
	}

	bigBtn.innerText = '开始'; bigBtn.dataset.state='stopped';
	bigBtn.classList.remove('running'); bigBtn.setAttribute('aria-pressed','false');
	await refreshHistory();
}

/********************************************************************************
 *                             webpage trigger function
 *                             页面加载时执行函数
 * *****************************************************************************/
// initialize button state: if there's running task
(async function timer_main(params) {
	// load data
	usersMap = await loadUsersMap();
	laborsData = await loadLabors();
	await renderUser();
	await refreshHistory();
	// bind dom event
	laborInfoModalEventBind();
	// 初始化任务状态
	const running = (await getFiltedLabors(null, null, userCookie.wechat)).some(l=>userCookie && l.worker_wechat===userCookie.wechat && !l.end_at);
	if (running){ bigBtn.innerText='结束'; bigBtn.dataset.state='running'; }
	else { bigBtn.innerText='开始'; bigBtn.dataset.state='stopped'; }

	// ensure visual ARIA state
	if (bigBtn.dataset.state === 'running'){ bigBtn.classList.add('running'); bigBtn.setAttribute('aria-pressed','true'); }
	else { bigBtn.classList.remove('running'); bigBtn.setAttribute('aria-pressed','false'); }

	// logout is handled in the navbar
	bigBtn.addEventListener('click', async ()=>{
		if (bigBtn.dataset.state === 'stopped') await startTask(); else await endTask();
	});
})();



