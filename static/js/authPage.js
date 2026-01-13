// front-end helper to perform login/register via API
async function apiLogin(wechat, password){
	const r = await fetch('/api/login', {method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({wechat, password})});
	return r.ok ? await r.json() : {ok:false};
}
async function apiRegister(wechat, nickname, password){
	const r = await fetch('/api/register', {method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({wechat, nickname, password})});
	return r.ok ? await r.json() : {ok:false};
}
// Auth page
/********************************************************************************
 *                             webpage trigger function
 *                             页面加载时执行函数
 * *****************************************************************************/

(async function auth_main(params) {
	const msg = qs('msg');
	// keep readConfig only for allowed_users check on registration
	readConfig(cfg=>{
		const allowed = cfg.allowed_users || {};
		
		function isAllowed(allowedList, id){
			if (!allowedList) return false;
			if (Array.isArray(allowedList)) return allowedList.indexOf(id) !== -1;
			if (typeof allowedList === 'object') return Boolean(allowedList[id]);
			return false;
		}
		qs('btn_login').addEventListener('click', async ()=>{
			const wechat = qs('login_wechat').value.trim();
			const pwd = qs('login_pwd').value;
			const res = await apiLogin(wechat, pwd);
			if (res.ok){ msg.innerText = '登录成功'; location.href = 'timer.html'; }
			else msg.innerText = '登录失败：用户不存在或密码错误';
		});

		qs('btn_reg').addEventListener('click', async ()=>{
			const wechat = qs('reg_wechat').value.trim();
			const nick = qs('reg_nick').value.trim();
			const pwd = qs('reg_pwd').value;
			// simple checks
			if (!wechat || !pwd){ msg.innerText='请输入账号和密码'; return; }
			const defaultNick = nick || wechat;
			const res = await apiRegister(wechat, defaultNick, pwd);
			if (res.ok) msg.innerText='注册成功，已创建申请成员账户，请等待核心成员批准'; else msg.innerText='注册失败';
		});
	});
})();