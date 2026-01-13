/********************************************************************************
 *                             time convert function
 *                             时间处理函数
 * *****************************************************************************/

// Short display format for UI: if the timestamp is today, show only HH:MM;
// otherwise show MM-DD HH:MM. This keeps table columns compact on mobile.
function formatShort(iso){
	if (!iso) return '';
	const d = parseLocalDateTime(iso) || new Date(iso);
	if (!d || isNaN(d)) return '';
	const hh = pad(d.getHours()); const mm = pad(d.getMinutes());
	const datePart = `${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
	const timePart = `${hh}:${mm}`;
	// return single-line compact format: MM-DD HH:MM (no year)
	return `${datePart} ${timePart}`;
}
// format an ISO datetime string into the browser's local timezone (YYYY-MM-DD HH:MM:SS)
function pad(n){ return n<10? '0'+n : String(n); }
// format an ISO datetime string into Beijing time (Asia/Shanghai) YYYY-MM-DD HH:MM:SS
function formatLocal(iso){
	if (!iso) return '';
	// If the timestamp string has no timezone marker (common for MySQL DATETIME
	// that already represents local/Beijing time), just normalize and return it
	// so DB and display match exactly. If it includes a timezone (Z or +HH:MM),
	// parse and convert to Asia/Shanghai for display.
	let s = String(iso).trim();
	const hasTZ = /[zZ]|[+\-]\d{2}(:?\d{2})?$/.test(s);
	if (!hasTZ){
		// normalize format: replace T with space and strip fractional seconds
		s = s.replace('T',' ').split('.')[0];
		return s;
	}
	// has timezone info: parse and convert to Beijing time for display
	let d = new Date(s);
	if (isNaN(d)) return iso;
	try{
		const df = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false });
		if (typeof df.formatToParts === 'function'){
			const parts = df.formatToParts(d);
			const map = {};
			parts.forEach(p=> map[p.type] = p.value);
			return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second}`;
		}
		const out = df.format(d);
		return out.replace(/\//g,'-').replace(/\u200E/g,'');
	}catch(e){
		const ms = d.getTime();
		const beijing = new Date(ms + 8*3600*1000);
		return beijing.getFullYear() + '-' + pad(beijing.getMonth()+1) + '-' + pad(beijing.getDate()) + ' ' + pad(beijing.getHours()) + ':' + pad(beijing.getMinutes()) + ':' + pad(beijing.getSeconds());
	}
}

// format time for Excel
function formatExcel(iso){
	if (!iso) return '';
	// If the timestamp string has no timezone marker (common for MySQL DATETIME
	// that already represents local/Beijing time), just normalize and return it
	// so DB and display match exactly. If it includes a timezone (Z or +HH:MM),
	// parse and convert to Asia/Shanghai for display.
	let s = String(iso).trim();
	const hasTZ = /[zZ]|[+\-]\d{2}(:?\d{2})?$/.test(s);
	if (!hasTZ){
		// normalize format: replace T with space and strip fractional seconds
		s = s.replace('T',' ').split('.')[0];
		return s;
	}
	// has timezone info: parse and convert to Beijing time for display
	let d = new Date(s);
	if (isNaN(d)) return iso;
	try{
		const df = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false });
		if (typeof df.formatToParts === 'function'){
			const parts = df.formatToParts(d);
			const map = {};
			parts.forEach(p=> map[p.type] = p.value);
			return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second}`;
		}
		const out = df.format(d);
		return out.replace(/\//g,'-').replace(/\u200E/g,'');
	}catch(e){
		const ms = d.getTime();
		const beijing = new Date(ms + 8*3600*1000);
		return beijing.getFullYear() + '-' + pad(beijing.getMonth()+1) + '-' + pad(beijing.getDate()) + ' ' + pad(beijing.getHours()) + ':' + pad(beijing.getMinutes()) + ':' +pad(beijing.getSeconds);
	}
}


// Parse a datetime string coming from the DB. If the string contains a timezone
// marker (Z or +HH:MM) parse normally. If it lacks timezone (typical MySQL DATETIME),
// interpret it as a local date/time by constructing a Date from components so
// comparisons (today/week) behave consistently.
function parseLocalDateTime(str){
	if (!str) return null;
	const s0 = String(str).trim();
	// has timezone marker?
	const hasTZ = /[zZ]|[+\-]\d{2}(:?\d{2})?$/.test(s0);
	if (hasTZ) return new Date(s0);
	// normalize and strip fractional seconds
	const s = s0.split('.')[0].replace('T',' ');
	// accept HH:MM or HH:MM:SS
	const m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
	if (m){
		const sec = m[6] ? Number(m[6]) : 0;
		// Interpret bare DB datetime as Beijing local time (UTC+8). Convert to a JS Date
		// representing the correct absolute instant by subtracting 8 hours from UTC timestamp.
		const utcMs = Date.UTC(Number(m[1]), Number(m[2])-1, Number(m[3]), Number(m[4]), Number(m[5]), sec);
		const beijingUtcMs = utcMs - 8*3600*1000;
		return new Date(beijingUtcMs);
	}
	const d = new Date(s);
	return isNaN(d)? null : d;
}

// Helpers to compute a Beijing date key (YYYYMMDD) from a millisecond timestamp or Date
function beijingKeyFromMs(ms){
	if (ms == null) return null;
	// shift UTC ms by +8h so UTC fields represent Beijing local fields
	const b = new Date(ms + 8*3600*1000);
	const y = b.getUTCFullYear(); const m = b.getUTCMonth()+1; const d = b.getUTCDate();
	return y*10000 + m*100 + d;
}
function beijingKeyFromDate(d){ return d ? beijingKeyFromMs(d.getTime()) : null; }
function getTodayKey(){ return beijingKeyFromMs(Date.now()); }
function getWeekStartKey(){
	// compute Beijing local date, then find Monday and return its key
	const nowB = new Date(Date.now() + 8*3600*1000);
	const day = nowB.getUTCDay(); // 0..6 (Sunday)
	const diff = (day === 0 ? -6 : 1) - day; // offset to Monday
	const mondayB = new Date(Date.UTC(nowB.getUTCFullYear(), nowB.getUTCMonth(), nowB.getUTCDate() + diff));
	// mondayB currently in UTC representing Beijing Monday 00:00; convert to key
	// mondayB.getTime() is already the UTC ms for that day at 00:00 Beijing
	return beijingKeyFromMs(mondayB.getTime());
}
// helper: get Beijing YYYYMMDD key from a datetime string (DB value)
function beijingKeyFromString(str){
	const d = parseLocalDateTime(str);
	return d ? beijingKeyFromDate(d) : null;
}



function formatHours(h){ return (Math.round((h||0)*100)/100).toFixed(2); }
// compute Beijing start-of-day and week-start (Monday) as Date objects representing the UTC instant
function getTodayRange(){
	// now in UTC ms
	const nowMs = Date.now();
	// get Beijing local date by adding +8h
	const beijingMs = nowMs + 8*3600*1000;
	const bd = new Date(beijingMs);
	const startUtcMs = Date.UTC(bd.getFullYear(), bd.getMonth(), bd.getDate()) - 8*3600*1000;
	return new Date(startUtcMs);
}

function getWeekStart(){
	const nowMs = Date.now();
	const beijingMs = nowMs + 8*3600*1000;
	const bd = new Date(beijingMs);
	const day = bd.getDay();
	// compute Monday of this Beijing week
	const diff = bd.getDate() - day + (day===0?-6:1);
	const monday = new Date(bd);
	monday.setDate(diff);
	const startUtcMs = Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()) - 8*3600*1000;
	return new Date(startUtcMs);
}

// 当日字符串todayStr()  ->  'YYYY-MM-DD'
const todayStr = (d = new Date()) => {
  const pad = n => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// 日期+时刻字符串 -> 'YYYY-MM-DD HH:MM:SS'
const toLocalTimeStr = (d = new Date()) => {
    let LocalTimeStr = d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false });
    return LocalTimeStr.replaceAll("/","-");
};

// 本周周一字符串（周一为一周起点）mondayStr() -> 'YYYY-MM-DD'
const mondayStr = (d = new Date()) => {
  const mon = new Date(d);
  mon.setDate(d.getDate() - (d.getDay() + 6) % 7); // 0=周日→-6天，1=周一→0天…
  return todayStr(mon);   // 复用上面的格式化
};

// 昨日字符串yesterdayStr() -> 'YYYY-MM-DD'
const yesterdayStr = (d = new Date()) => {
  const yesterday = new Date(d);
  yesterday.setDate(d.getDate() - 1);
  return todayStr(yesterday);
};

// 上周周一字符串lastMondayStr() -> 'YYYY-MM-DD'
const lastMondayStr = (d = new Date()) => {
  const lastWeek = new Date(d);
  lastWeek.setDate(d.getDate() - 7);
  return mondayStr(lastWeek);
};

// Add this function to get the current week's date range
function getCurrentWeekDateRange() {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
    
    // Calculate start of week (Monday)
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    startOfWeek.setHours(0, 0, 0, 0);
    
    // Calculate end of week (Sunday)
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

	console.log("current week monday -> ",startOfWeek, "sunday -> ", endOfWeek);
    
    return {
        startDate: startOfWeek.toISOString(),
        endDate: endOfWeek.toISOString()
    };
}

// 获取当月时段（当月1号 00:00:00 至当月最后一天 23:59:59）
function getCurrentMonthDateRange() {
    const today = new Date();

    // 当月第一天
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    startOfMonth.setHours(0, 0, 0, 0);

    // 当月最后一天
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    endOfMonth.setHours(23, 59, 59, 999);

    return {
        startDate: startOfMonth,
        endDate: endOfMonth
    };
}