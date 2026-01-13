/*****************************************************************************
 *                             global var 
 *                             全局变量
 ******************************************************************************/
// set user data object
var userCookie = {
	id: null,
	nickname: null,
	wechat: null
}

// Timer page
const bigBtn = qs('bigBtn');
const userInfo = qs('userInfo');

// attach editing handlers for newly created editable cells
const historyEl = qs('history');
const historyName = qs('history_name');
const historyTbody = qs('history_tbody');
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
		body: JSON.stringify(payload)
	});
	const txt = await r.text();
	try{
		// 非加班劳动项更新
		if (fields.hours > 0) {
			compute_overtime(id);
		}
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
 *                             overtime day entry
 *                             日加班计算
 * *****************************************************************************/

// compute overtime points
// 获取劳动项日期
function get_labor_date(laborEntryId) {
	span_this_labor_startAt = historyTbody.querySelector('span[data-id="'+laborEntryId+'"]');
	thisday_str = span_this_labor_startAt.dataset.full.slice(0,10);
	console.log(thisday_str);
	return thisday_str;
}
// 获取当天所有劳动记录
function get_thisday_labors(thisday_str) {
	return historyTbody.querySelectorAll('span[data-full^="'+thisday_str+'"][data-field="start_at"]');
}
// 计算当天工时
function sum_day_hours(thisday_str) {
	// 获取当天所有劳动记录
	thisday_labors = get_thisday_labors(thisday_str);
	// 计算当天总工时（不包括加班记录）
	let thisday_totalHours = 0;
	thisday_labors.forEach(labor_startAt => {
		thislabor_hours = Number(labor_startAt.parentNode.parentNode.children[4].innerText);
		thisday_totalHours+= thislabor_hours;
	});
	console.log(thisday_totalHours);
	return thisday_totalHours;
}
// 计算当天加班工时的函数
function compute_day_overtime(thisday_str) {
	// 计算当天工时
	thisday_totalHours = sum_day_hours(thisday_str);
	// 计算加班工时
	let overtimeHours = 0;
	if (thisday_totalHours > 7) {
		overtimeHours = thisday_totalHours - 7;
		overtimeHours = Math.round(overtimeHours * 100) / 100;
	}
	console.log("overtimeHours=",overtimeHours);

	return overtimeHours;
}

// 独立的加班工分计算函数
function calculateOvertimePoints(hours, weight) {
	if (hours == null || hours === '' || isNaN(hours)) { return null; }
	// 根据需求，加班工分为加班工时乘以0.5
	return Math.round(hours * 0.5 * 100) / 100;
}

// 查找日加班记录
function find_day_overtime_entry(thisday_str) {
	// 检查是否已经存在当天的加班记录
	var thisday_labors = get_thisday_labors(thisday_str);
	let existingOvertimeEntry = null;
	thisday_labors.forEach(labor => {
		labor_hours = parseFloat(labor.parentNode.parentNode.children[4].innerText);
		labor_name  = labor.parentNode.parentNode.children[3].innerText;
		if ( labor_hours == 0 && labor_name.includes("加班") ) {
			existingOvertimeEntry = labor;
		}
	});
	console.log(existingOvertimeEntry);
	return existingOvertimeEntry;
}

// 设置日加班记录的函数
async function set_day_overtime_entry(thisday_str) {
	// 获取会话数据
	const s = await getSession();
	// 获取当天所有劳动记录
	var thisday_labors = get_thisday_labors(thisday_str);
	// 获取当天加班补偿工分
	overtimeHours = compute_day_overtime(thisday_str);
	// 检查是否已经存在当天的加班记录
	let existingOvertimeEntry = null;
	thisday_labors.forEach(labor => {
		labor_hours = parseFloat(labor.parentNode.parentNode.children[4].innerText);
		labor_name  = labor.parentNode.parentNode.children[3].innerText;
		if ( labor_hours == 0 && labor_name.includes("加班") ) {
			existingOvertimeEntry = labor;
		}
	});
	console.log(existingOvertimeEntry);

	// 计算工分 = 加班工时 * 0.5
	const points = overtimeHours > 0 ? Math.round(overtimeHours * 0.5 * 100) / 100 : 0;

	// 更新加班补偿条目
	if (existingOvertimeEntry) {
		if (overtimeHours > 0) {
			// 更新现有加班记录，工时强制为0，权重为0.5，工分根据超出部分计算
			// 传入skipOvertimeRecalc=true防止无限递归
			await updateLabor(existingOvertimeEntry.dataset.id, {
				hours: 0,
				weight: 0.5,
				points: points
			}, true);
		} else {
			// 删除现有加班记录
			await deleteLabor(existingOvertimeEntry.dataset.id);
		}
	} else {
		if (overtimeHours > 0) {
			// 创建新的加班记录，工时强制为0，权重为0.5，工分根据超出部分计算
			const thisday_time_str = thisday_str + "T00:00:00+08:00";
			const newOvertimeEntry = {
				worker_wechat: s.wechat,
				nickname: s.nickname,
				name: '加班',
				weight: 0.5,
				hours: 0,
				points: points,
				start_at: thisday_time_str,
				end_at: thisday_time_str
			};
			await createLabor(newOvertimeEntry);
		} else console.log("overtimeHours is zero");
	}
}

// 设置周加班记录的函数
async function set_week_overtime_entry(mondayStr, overtimePoints) {
	const {days, compPoints, dates} = calcWeekComp(mondayStr);
	const startAt = mondayStr + 'T00:00:00+08:00';
	const endAt   = startAt;
	const name    = '周加班补偿';

	// 先查是否已存在
	const all = await getFiltedLabors(null, null, userCookie.wechat);
	const exist = all.find(l =>
		l.worker_wechat === userCookie.wechat &&
		l.name === name &&
		l.start_at === startAt
	);

	if (days === 0) {
		// 不需要补偿，若存在则删掉
		if (exist) await deleteLabor(exist.id);
		return;
	}

	const payload = {
		name,
		weight: 2,
		hours: 0,
		points: Math.round(compPoints * 100) / 100,
		start_at: startAt,
		end_at: endAt
	};

	if (exist) {
		await updateLabor(exist.id, payload);
	} else {
		await createLabor({...payload, worker_wechat:userCookie.wechat, nickname:userCookie.nickname});
	}
}

// 删除日加班记录
async function delete_if_exist_day_overtime(thisday_str) {
	existingOvertimeEntry = find_day_overtime_entry(thisday_str);
	if (existingOvertimeEntry) delete_labor_entry(existingOvertimeEntry);
}

/********************************************************************************
 *                             overtime week entry
 *                             周加班补偿：核心计算
 * *****************************************************************************/

/* 返回 YYYY-MM-DD 所在周周一的本地日期字符串 */
function mondayOfWeek(dateStr) {
	const d = parseLocalDateTime(dateStr);
	const day = d.getDay() || 7;          // 周日=7
	const mon = new Date(d);
	mon.setDate(d.getDate() - day + 1);   // 周一
	return mon.toLocaleDateString('sv-SE', {timeZone:'Asia/Shanghai'});
}

/* 返回某周所有劳动记录（仅正班，不含任何“加班”字样记录） */
function getWeekNormalLabors(mondayStr) {
	// 确定周日
	const sun = parseLocalDateTime(mondayStr + ' 00:00:00');
	sun.setDate(sun.getDate() + 6);
	const sunStr = sun.toLocaleDateString('sv-SE', {timeZone:'Asia/Shanghai'});
	// 取 monday~sunday 闭区间
	return Array.from(historyTbody.querySelectorAll('span[data-field="start_at"]'))
		.filter(sp => {
		const ds = sp.dataset.full?.slice(0,10);
		return ds >= mondayStr && ds <= sunStr
			&& sp.closest('tr').children[3].innerText.includes('加班') === false
			&& sp.closest('tr').dataset.wechat === userCookie.wechat;
		})
		.map(sp => sp.closest('tr'));
}

/* 计算某周应得周加班补偿工分，返回 {days, compPoints} */
function calcWeekComp(mondayStr) {
	const rows = getWeekNormalLabors(mondayStr);
	const dayMap = {};        // 日期 -> {normalPoints, overtimePoints}
	// 计算本周每日工分总和
	rows.forEach(tr => {
		const ds   = tr.querySelector('[data-field="start_at"]').dataset.full.slice(0,10);
		const pts  = parseFloat(tr.children[6].innerText) || 0;
		const name = tr.children[3].innerText;
		if (!dayMap[ds]) dayMap[ds] = {normalPoints:0, overtimePoints:0};
		if (name.includes('加班'))
		dayMap[ds].overtimePoints += pts;
		else
		dayMap[ds].normalPoints += pts;
	});
	// 判断劳动天数
	const workDays = Object.keys(dayMap).length;
	if (workDays <= 5) return {week_overtime_days:0, week_overtime_points:0, week_overtime_dates:[]};
	// 计算加班补偿天数
	const week_overtime_days = workDays - 5;
	// 按「normalPoints」升序排序并截取补偿天数个元素
	const sorted = Object.entries(dayMap)
						.sort((a,b)=>a[1].normalPoints - b[1].normalPoints)
						.slice(0, week_overtime_days);
	// 总补偿 = 补偿天的 normalPoints 之和
	const week_overtime_points = sorted.reduce((sum, [,v])=> sum + v.normalPoints, 0);
	const week_overtime_dates  = sorted.map(([d])=> d);
	return {week_overtime_days:week_overtime_days, week_overtime_points, week_overtime_dates};
}

function compute_overtime(id){
	thisday_str = get_labor_date(id);
	thisweek_monday_str = mondayOfWeek(thisday_str);
	const {week_overtime_days, week_overtime_points, week_overtime_dates} = calcWeekComp(thisweek_monday_str);
	console.log(week_overtime_days);
	// 删除日加班
	week_overtime_dates.forEach( day => { delete_if_exist_day_overtime(day); } );
	// 计算日加班 若 不在周加班名单
	if ( !week_overtime_dates.includes(thisday_str) ) set_day_overtime_entry(thisday_str);
	// 添加周加班
	if ( week_overtime_points > 0 ) set_week_overtime_entry(thisweek_monday_str, week_overtime_points);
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

/********************************************************************************
 *                             history DOM UI
 *                             历史劳动记录
 * *****************************************************************************/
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
	// new column order: start, end, nickname, name, hours, weight, points
	const nick = labor_data.nickname || labor_data.worker_wechat;
	const startCell = `<span class="editable editable-datetime" data-id="${labor_data.id}" data-field="start_at" data-full="${formatLocal(labor_data.start_at)}">${startStr}</span>`;
	const endCell = `<span class="editable editable-datetime" data-id="${labor_data.id}" data-field="end_at" data-full="${formatLocal(labor_data.end_at)}">${endStr||'进行中'}</span>`;
	const nameCell = `<span class="editable editable-text" data-id="${labor_data.id}" data-field="name">${labor_data.name||''}</span>`;
	const weightCell = `<span class="editable editable-number" data-id="${labor_data.id}" data-field="weight">${(weightVal||1)}</span>`;
	let tr = '';
	tr+= `<tr data-id="${labor_data.id}" data-start="${formatLocal(labor_data.start_at)}">`;
	tr+= `<td>${startCell}</td><td>${endCell}</td><td>${nick}</td><td>${nameCell}</td>`;
	tr+= `<td>${hoursVal!=null? (typeof hoursVal==='number'?hoursVal.toFixed(2):hoursVal):''}</td>`;
	tr+= `<td>${weightCell}</td><td>${(typeof pointsVal==='number')?pointsVal.toFixed(2):pointsVal}</td>`;
	tr+= `</tr>`;
	return tr;
}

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
				if (payload.hasOwnProperty('hours')){ const hoursTd = row.children[4]; hoursTd.textContent = payload.hours? (payload.hours.toFixed? payload.hours.toFixed(2): payload.hours): ''; }
				if (payload.hasOwnProperty('points')){ const pointsTd = row.children[6]; pointsTd.textContent = payload.points? (payload.points.toFixed? payload.points.toFixed(2): payload.points): ''; }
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
					const num = parseFloat(newVal);
					if (isNaN(num)){ alert('权重必须为数字'); return; }
					payload[field] = num;
				}else if (field==='name'){
					payload[field] = newVal || '';
				}

				// if updating start/end or weight, we should recompute hours/points
				// fetch current row values from DOM
				const row = span.closest('tr');
				const startCell = row.querySelector('[data-field="start_at"]');
				const endCell = row.querySelector('[data-field="end_at"]');
				const weightCell = row.querySelector('[data-field="weight"]');
				// determine effective start/end/weight after edit
				let startVal = (field==='start_at') ? (payload['start_at'] || null) : (startCell ? (startCell.dataset.full || startCell.textContent) : null);
				let endVal = (field==='end_at') ? (payload['end_at'] || null) : (endCell ? (endCell.dataset.full || endCell.textContent) : null);
				let weightVal = (field==='weight') ? payload['weight'] : (weightCell? parseFloat(weightCell.textContent) : 1);
				// parse into Dates
				const pdStart = startVal ? parseLocalDateTime(startVal) : null;
				const pdEnd = endVal ? parseLocalDateTime(endVal) : null;
				if (pdStart && pdEnd){
					let hours = (pdEnd - pdStart)/3600000; if (hours < 0) hours += 24; hours = Math.round(hours*100)/100; payload['hours'] = hours; payload['points'] = Math.round(hours * (weightVal||1) * 100)/100;
				}else{
					// if end missing, clear hours/points
					if (payload.hasOwnProperty('start_at') || payload.hasOwnProperty('end_at')){ payload['hours'] = null; payload['points'] = null; }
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
					const hoursTd = row.children[4]; hoursTd.textContent = payload.hours? (payload.hours.toFixed? payload.hours.toFixed(2): payload.hours): '';
				}
				if (payload.hasOwnProperty('points')){
					const pointsTd = row.children[6]; pointsTd.textContent = payload.points? (payload.points.toFixed? payload.points.toFixed(2): payload.points): '';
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
	const my = await getFiltedLabors(null,null,userCookie.wechat,20);
	// sort by start_at descending (newest first)
	my.sort((a,b)=>{ const da = parseLocalDateTime(a.start_at) || 0; const db = parseLocalDateTime(b.start_at) || 0; return db - da; });
	const hist = my;
	// 生成和显示劳动记录条目
	let rows = '';
	hist.forEach(h=>{
		rows += generateLaborTrByData(h);
	});
	historyTbody.innerHTML = rows;

	// attach dblclick on spans and on their cells so double-clicking anywhere in the td starts edit
	historyEl.querySelectorAll('.editable').forEach(el=>{
		el.addEventListener('dblclick', (e)=>{ e.stopPropagation(); startEdit(e.currentTarget); });
	});
	// attach to td: if user dblclicks other parts of the cell, find editable child and start edit
	historyEl.querySelectorAll('tbody tr td').forEach(td=>{
		td.addEventListener('dblclick', (e)=>{
			// if a nested editable span handled it, it would have stopped propagation; otherwise handle here
			const span = td.querySelector('.editable');
			if (span) { startEdit(span); }
		});
	});
	// attach contextmenu (right-click) and long-press for touch to each table row for delete
	historyEl.querySelectorAll('tbody tr').forEach(tr=>{
		// find id from editable span
		const idSpan = tr.querySelector('.editable[data-id]');
		const id = idSpan ? idSpan.dataset.id : null;
		if (!id) return;

		// right-click handler
		tr.addEventListener('contextmenu', async (e)=>{
			e.preventDefault();
			const ok = await showConfirm('确定要删除这条记录吗？此操作不可撤销');
			if (!ok) return;
			const res = await deleteLabor(Number(id));
			if (!res || !res.ok){ alert('删除失败'); return; }
			// remove row from DOM
			tr.remove();
		});

		// touch long-press detection (mobile): trigger after 600ms press
		let touchTimer = null; let touchMoved = false;
		tr.addEventListener('touchstart', (e)=>{ touchMoved = false; touchTimer = setTimeout(async ()=>{ const ok = await showConfirm('确定要删除这条记录吗？此操作不可撤销'); if (!ok) return; const res = await deleteLabor(Number(id)); if (!res || !res.ok){ alert('删除失败'); return; } tr.remove(); }, 600); });
		tr.addEventListener('touchmove', ()=>{ touchMoved = true; if (touchTimer){ clearTimeout(touchTimer); touchTimer = null; }});
		tr.addEventListener('touchend', ()=>{ if (touchTimer){ clearTimeout(touchTimer); touchTimer = null; } });
	})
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
			if (!nameToSave){
				const prompted = prompt('请输入劳动名称：','');
				nameToSave = (prompted && prompted.trim()) ? prompted.trim() : '未命名';
			}
			const end_at = nowLocal();
			// compute hours; account for crossing midnight
			const st = parseLocalDateTime(e.start_at); const ed = parseLocalDateTime(end_at);
			let hours = (ed - st)/3600000;
			if (hours < 0) hours += 24; // simple midnight fix
			hours = Math.round(hours*100)/100;
			const points = Math.round(hours * (e.weight||1) * 100)/100;
			await updateLabor(e.id, {name: nameToSave, end_at, hours, points});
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
	userCookie = await getSession();
	await renderUser();
	await refreshHistory();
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



