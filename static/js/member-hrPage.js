// Member HR page

/*******************************************************************************
 *                             global var
 *                             全局变量
 ******************************************************************************/

const membersTbody = document.getElementById('membersTbody');
const leaveTbody = document.getElementById('leaveTbody');
const applyLeaveBtn = document.getElementById('applyLeaveBtn');
const applyLeaveModal = document.getElementById('applyLeaveModal');
const cancelLeaveBtn = document.getElementById('cancelLeaveBtn');
const confirmLeaveBtn = document.getElementById('confirmLeaveBtn');
const leaveDateInput = document.getElementById('leaveDate');

// Make cell editable on double click
function makeCellEditable(cell, type, memberId, currentValue) {
    const originalText = cell.textContent;
    let input;

    if (type === 'select') {
        // Create select for permission
        input = document.createElement('select');
        input.innerHTML = `
            <option value="实习成员">实习成员</option>
            <option value="正式成员">正式成员</option>
            <option value="核心成员">核心成员</option>
        `;
        input.value = currentValue || '实习成员';
    } else if (type === 'status') {
        // Create select for status
        input = document.createElement('select');
        input.innerHTML = `
            <option value="线上">线上</option>
            <option value="线下">线下</option>
            <option value="离开">离开</option>
        `;
        input.value = currentValue || '线上';
    } else if (type === 'text') {
        // Create text input for department
        input = document.createElement('input');
        input.type = 'text';
        input.value = currentValue || '';
    } else if (type === 'date') {
        // Create date input for join date
        input = document.createElement('input');
        input.type = 'date';
        input.value = currentValue || '';
    }

    input.style.width = '100%';
    input.style.boxSizing = 'border-box';

    // Replace cell content with input
    cell.innerHTML = '';
    cell.appendChild(input);
    input.focus();

    // Only call select() on input elements (not on select elements)
    if (type === 'date' && input.select) {
        input.select();
    }

    // Handle save on Enter or blur
    async function saveEdit() {
        const newValue = input.value;
        console.log('saveEdit called with value:', newValue, 'type:', type);

        // 如果值没有变化，不需要保存
        if (newValue === originalText) {
            cell.textContent = originalText; // 恢复显示
            return;
        }

        try {
            // Try to save to server first
            let updateData = {};
            if (type === 'select') {
                updateData.role = newValue;
            } else if (type === 'status') {
                updateData.status = newValue;
            } else if (type === 'text') {
                // Determine which text field based on cell class
                if (cell.classList.contains('department-cell')) {
                    updateData.department = newValue;
                } else if (cell.classList.contains('org-position-cell')) {
                    updateData.org_position = newValue;
                } else if (cell.classList.contains('work-position-cell')) {
                    updateData.work_position = newValue;
                }
            } else if (type === 'date') {
                updateData.created_at = newValue ? newValue + 'T00:00:00.000Z' : null;
                console.log('准备更新日期:', newValue, '->', updateData.created_at);
            }

            // 尝试保存到服务器

            const apiUrl = `/api/users/${memberId}`;
            console.log('API请求:', apiUrl, '数据:', JSON.stringify(updateData));

            const response = await fetch(apiUrl, {
                method: 'PUT',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(updateData)
            });

            console.log('API响应状态:', response.status, response.statusText);

            if (response.ok) {
                console.log('保存成员信息到数据库成功:', { memberId, type, newValue });

                // 更新本地数据
                const member = window._allUsers.find(u => u.id == memberId);
                if (member) {
                    if (type === 'select') {
                        member.role = newValue;
                    } else if (type === 'status') {
                        member.status = newValue;
                    } else if (type === 'text') {
                        if (cell.classList.contains('department-cell')) {
                            member.department = newValue;
                        } else if (cell.classList.contains('org-position-cell')) {
                            member.org_position = newValue;
                        } else if (cell.classList.contains('work-position-cell')) {
                            member.work_position = newValue;
                        }
                    } else if (type === 'date') {
                        member.created_at = updateData.created_at;
                    }
                }

                // 清除localStorage中的本地修改（因为数据库已有最新数据）
                const localData = JSON.parse(localStorage.getItem('memberUpdates') || '{}');
                delete localData[memberId];
                localStorage.setItem('memberUpdates', JSON.stringify(localData));

                // 重新渲染表格以确保显示最新数据
                await renderMembersTable();
                return; // 成功保存，直接返回
            } else {
                console.warn('后端API不可用，保存失败');
                throw new Error('API调用失败');
            }
        } catch (error) {
            console.error('保存到服务器失败:', error);
            // 不使用本地存储，保持页面显示数据库数据
            // 用户可以看到保存失败（页面没有变化）
        }

        // 注意：由于我们重新渲染了表格，这里不需要手动恢复文本显示
    }

    // For select elements, save immediately on change
    if (type === 'select') {
        input.addEventListener('change', () => {
            console.log('Select changed, saving...');
            saveEdit();
        });
    }

    // Save on Enter key
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            saveEdit();
        } else if (e.key === 'Escape') {
            cell.textContent = originalText;
        }
    });

    // Save on blur (lose focus) - for date inputs, text inputs, and status selects
    if (type === 'date' || type === 'text' || type === 'status') {
        input.addEventListener('blur', saveEdit);
    }
}

// Check if current user has permission to edit member info
async function checkEditPermission() {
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
        console.error('检查权限失败:', error);
        return false;
    }
}

// Bind double click events for editable cells
async function bindEditEvents() {
    const hasPermission = await checkEditPermission();

    if (!hasPermission) {
        return;
    }

    // Bind permission column double click
    document.querySelectorAll('#membersTbody td:nth-child(3)').forEach(cell => {
        const row = cell.closest('tr');
        const memberId = row.dataset.memberId;
        const member = window._allUsers.find(u => u.id == memberId);
        const currentValue = member ? member.role : '实习成员';

        cell.addEventListener('dblclick', () => {
            makeCellEditable(cell, 'select', memberId, currentValue);
        });
    });

    // Bind status column double click
    document.querySelectorAll('#membersTbody td:nth-child(4)').forEach(cell => {
        const row = cell.closest('tr');
        const memberId = row.dataset.memberId;
        const member = window._allUsers.find(u => u.id == memberId);
        const currentValue = member ? member.status : '线上';

        cell.addEventListener('dblclick', () => {
            makeCellEditable(cell, 'status', memberId, currentValue);
        });
    });

    // Bind department column double click
    document.querySelectorAll('#membersTbody td:nth-child(6)').forEach(cell => {
        const row = cell.closest('tr');
        const memberId = row.dataset.memberId;
        const member = window._allUsers.find(u => u.id == memberId);
        const currentValue = member ? member.department || '' : '';

        cell.addEventListener('dblclick', () => {
            makeCellEditable(cell, 'text', memberId, currentValue);
        });
    });

    // Bind org position column double click
    document.querySelectorAll('#membersTbody td:nth-child(7)').forEach(cell => {
        const row = cell.closest('tr');
        const memberId = row.dataset.memberId;
        const member = window._allUsers.find(u => u.id == memberId);
        const currentValue = member ? member.org_position || '' : '';

        cell.addEventListener('dblclick', () => {
            makeCellEditable(cell, 'text', memberId, currentValue);
        });
    });

    // Bind work position column double click
    document.querySelectorAll('#membersTbody td:nth-child(8)').forEach(cell => {
        const row = cell.closest('tr');
        const memberId = row.dataset.memberId;
        const member = window._allUsers.find(u => u.id == memberId);
        const currentValue = member ? member.work_position || '' : '';

        cell.addEventListener('dblclick', () => {
            makeCellEditable(cell, 'text', memberId, currentValue);
        });
    });

    // Bind join date column double click
    document.querySelectorAll('#membersTbody td:nth-child(9)').forEach(cell => {
        const row = cell.closest('tr');
        const memberId = row.dataset.memberId;
        const member = window._allUsers.find(u => u.id == memberId);
        // Get date value, empty string if no date or invalid
        const currentValue = member && member.created_at && member.created_at !== '-' ?
            member.created_at.split('T')[0] : '';

        cell.addEventListener('dblclick', () => {
            makeCellEditable(cell, 'date', memberId, currentValue);
        });
    });
}

/*******************************************************************************
 *                             webpage trigger function
 *                             页面加载时执行函数
 ******************************************************************************/

// Load and render members table
async function renderMembersTable() {
    console.log('开始加载成员数据...');

    // 等待全局用户数据加载完成
    let attempts = 0;
    const maxAttempts = 10;

    while ((!window._allUsers || window._allUsers.length === 0) && attempts < maxAttempts) {
        console.log(`等待用户数据加载... 尝试 ${attempts + 1}/${maxAttempts}`);
        await new Promise(resolve => setTimeout(resolve, 500)); // 等待500ms
        attempts++;
    }

    // 使用全局用户列表
    let members = window._allUsers || [];

    // 权限控制：实习成员只能看到实习成员，离开状态成员只能看到自己
    const currentUser = await getSession();
    const users = members; // 已经是用户列表
    const currentUserFull = users.find(u => u.id === currentUser.id);
    const userRole = currentUserFull ? currentUserFull.role : null;
    const userStatus = currentUserFull ? currentUserFull.status : '线上';
    const isAdmin = userRole === '正式成员' || userRole === '核心成员';
    const isLeaving = userStatus === '离开';
    const currentUserWechat = currentUserFull ? currentUserFull.wechat_id : null;

    if (isLeaving) {
        // 离开状态成员只能看到自己
        members = members.filter(member => member.wechat_id === currentUserWechat);
    } else if (!isAdmin) {
        // 实习成员只能看到实习成员
        const internMembers = users.filter(u => u.role !== '正式成员' && u.role !== '核心成员');
        members = internMembers;
    }

    if (!members || members.length === 0) {
        console.log('仍然没有成员数据，尝试直接从API获取...');
        try {
            const res = await fetch('/api/users', { credentials: 'include' });
            if (res.ok) {
                const { users = [] } = await res.json();
                window._allUsers = users;
                members = users;
            }
        } catch (e) {
            console.error('获取用户数据失败:', e);
        }
    }

    if (!members || members.length === 0) {
        console.log('最终仍然没有成员数据');
        membersTbody.innerHTML = '<tr><td colspan="9" style="text-align: center;">暂无成员数据</td></tr>';
        return;
    }

    // 清除localStorage中的本地修改，以数据库数据为准
    localStorage.removeItem('memberUpdates');

    let rows = '';
    members.forEach(member => {
        const nickname = member.nickname || member.username || '未知';
        const currentPermission = member.role || '实习成员'; // 默认实习成员
        const currentStatus = member.status || '线上'; // 默认线上
        const wechatId = member.wechat_id || member.worker_wechat || '-'; // 显示微信号作为手机号码
        const department = member.department || ''; // 所属分部
        const orgPosition = member.org_position || ''; // 组织职务
        const workPosition = member.work_position || ''; // 工作职务
        const joinDateDisplay = member.created_at && member.created_at !== 'null' && member.created_at !== '' ?
            new Date(member.created_at).toLocaleDateString('zh-CN') : '-'; // 格式化显示日期

        rows += `
            <tr data-member-id="${member.id}">
                <td><button class="btn-small view-member-details" data-member-id="${member.id}" data-nickname="${nickname}">查看</button></td>
                <td>${nickname}</td>
                <td class="editable-cell permission-cell">${currentPermission}</td>
                <td class="editable-cell status-cell">${currentStatus}</td>
                <td>${wechatId}</td>
                <td class="editable-cell department-cell">${department}</td>
                <td class="editable-cell org-position-cell">${orgPosition}</td>
                <td class="editable-cell work-position-cell">${workPosition}</td>
                <td class="editable-cell date-cell">${joinDateDisplay}</td>
            </tr>
        `;
    });

    membersTbody.innerHTML = rows;
    console.log('成员列表渲染完成，共', members.length, '个成员');

    // 绑定双击编辑事件
    await bindEditEvents();

    // 绑定查看详情事件
    bindMemberDetailEvents();
}

// Load and render leave table
async function renderLeaveTable() {
    console.log('开始加载休假数据...');

    try {
        // 获取所有用户
        const usersResponse = await fetch('/api/users', { credentials: 'include' });
        if (!usersResponse.ok) {
            console.error('获取用户列表失败:', usersResponse.status);
            leaveTbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: #d00;">加载用户数据失败</td></tr>';
            return;
        }

        const usersData = await usersResponse.json();
        const allUsers = usersData.users || [];
        console.log('获取到用户列表:', allUsers);

        // 获取休假记录
        const leavesResponse = await fetch('/api/leaves', { credentials: 'include' });
        if (!leavesResponse.ok) {
            console.error('获取休假数据失败:', leavesResponse.status);
            leaveTbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: #d00;">加载休假数据失败</td></tr>';
            return;
        }

        const leavesData = await leavesResponse.json();
        const leaveRecords = leavesData.leaves || [];
        console.log('休假记录数据:', leaveRecords);

        // 获取劳动记录，用于检查当天是否有劳动记录开始时间
        const laborsResponse = await fetch('/api/labors', { credentials: 'include' });
        if (!laborsResponse.ok) {
            console.error('获取劳动数据失败:', laborsResponse.status);
            leaveTbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: #d00;">加载劳动数据失败</td></tr>';
            return;
        }

        const laborsData = await laborsResponse.json();
        const laborRecords = laborsData.labors || [];
        console.log('劳动记录数据:', laborRecords);

        // 按用户ID索引劳动记录
        const laborRecordsByUser = {};
        laborRecords.forEach(record => {
            if (!laborRecordsByUser[record.worker_wechat]) {
                laborRecordsByUser[record.worker_wechat] = [];
            }
            laborRecordsByUser[record.worker_wechat].push(record);
        });

        // 按用户ID索引休假记录
        const leaveRecordsByUser = {};
        leaveRecords.forEach(record => {
            if (!leaveRecordsByUser[record.user_id]) {
                leaveRecordsByUser[record.user_id] = [];
            }
            leaveRecordsByUser[record.user_id].push(record);
        });

        // 权限控制：实习成员只能看到实习成员的休假，离开状态成员只能看到自己的休假
        const currentUser = await getSession();
        const usersList = allUsers;
        const currentUserFull = usersList.find(u => u.id === currentUser.id);
        const userRole = currentUserFull ? currentUserFull.role : null;
        const userStatus = currentUserFull ? currentUserFull.status : '线上';
        const isAdmin = userRole === '正式成员' || userRole === '核心成员';
        const isLeaving = userStatus === '离开';
        const currentUserWechat = currentUserFull ? currentUserFull.wechat_id : null;

        let visibleUsers = allUsers;
        if (isLeaving) {
            // 离开状态成员只能看到自己
            visibleUsers = allUsers.filter(u => u.wechat_id === currentUserWechat);
        } else if (!isAdmin) {
            // 实习成员只能看到实习成员
            visibleUsers = allUsers.filter(u => u.role !== '正式成员' && u.role !== '核心成员');
        }

        // 为所有用户计算休假统计信息
        const userStats = {};
        const today = new Date();
        today.setHours(0, 0, 0, 0); // 设置为当天开始时间

        visibleUsers.forEach(user => {
            const userId = user.id;
            const userWechat = user.wechat_id || user.worker_wechat; // 获取用户的微信号
            const userRecords = leaveRecordsByUser[userId] || [];
            const userLaborRecords = laborRecordsByUser[userWechat] || []; // 该用户的劳动记录

            userStats[userId] = {
                userID: userId,
                nickname: user.nickname || '未知',
                status: '无', // 默认无休假
                todayStatus: null,
                leaveDates: [],
                thisWeek: 0,
                lastWeek: 0,
                thisMonth: 0,
                lastMonth: 0,
                latestLeaveDate: null
            };

            // 检查当天是否有劳动记录开始时间
            const hasTodayLabor = userLaborRecords.some(labor => {
                if (labor.start_at) {
                    const laborStartDate = new Date(labor.start_at);
                    laborStartDate.setHours(0, 0, 0, 0);
                    return laborStartDate.getTime() === today.getTime();
                }
                return false;
            });

            // 处理该用户的休假记录
            userRecords.forEach(record => {
                console.log('处理用户', user.nickname, '的休假记录:', record);

                // 解析休假日期
                const leaveDate = new Date(record.leave_date);
                leaveDate.setHours(0, 0, 0, 0); // 设置为日期开始时间
                userStats[userId].leaveDates.push(leaveDate);

                // 检查是否是今天的休假
                if (leaveDate.getTime() === today.getTime()) {
                    // 基于当天的劳动记录确定状态
                    userStats[userId].todayStatus = hasTodayLabor ? '休假加班' : '休假空闲';
                    userStats[userId].status = userStats[userId].todayStatus;
                }

                // 计算时间段统计
                const now = new Date();
                const weekStart = new Date(now);
                weekStart.setDate(now.getDate() - now.getDay());
                const lastWeekStart = new Date(weekStart);
                lastWeekStart.setDate(weekStart.getDate() - 7);
                const lastWeekEnd = new Date(weekStart);
                lastWeekEnd.setDate(weekStart.getDate() - 1);

                const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
                const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

                if (leaveDate >= weekStart) {
                    userStats[userId].thisWeek++;
                } else if (leaveDate >= lastWeekStart && leaveDate <= lastWeekEnd) {
                    userStats[userId].lastWeek++;
                }

                if (leaveDate >= monthStart) {
                    userStats[userId].thisMonth++;
                } else if (leaveDate >= lastMonthStart && leaveDate <= lastMonthEnd) {
                    userStats[userId].lastMonth++;
                }

                // 更新最新休假日期
                if (!userStats[userId].latestLeaveDate || leaveDate > userStats[userId].latestLeaveDate) {
                    userStats[userId].latestLeaveDate = leaveDate;
                }
            });
        });

        // 生成表格行
        let rows = '';
        Object.values(userStats).forEach(stats => {
            console.log('生成表格行数据:', stats);
            console.log('nickname 类型:', typeof stats.nickname, '值:', stats.nickname);
            console.log('status 类型:', typeof stats.status, '值:', stats.status);

            // 休假日期列：当天有休假则显示当天的日期，否则显示-
            const todayDateStr = stats.todayStatus ? today.toLocaleDateString('zh-CN') : '-';

            // 确保状态显示正确
            let displayStatus = stats.status;
            if (displayStatus !== '无' && displayStatus !== '休假空闲' && displayStatus !== '休假加班') {
                displayStatus = '无'; // 如果状态值异常，显示无
            }

            // 确保昵称显示正确
            let displayNickname = stats.nickname;
            if (typeof displayNickname === 'object' || displayNickname instanceof Date) {
                displayNickname = '未知'; // 如果昵称是对象或日期，重置为未知
                console.error('昵称字段异常:', displayNickname);
            }

            rows += `
                <tr>
                    <td><button class="btn-small view-leave-details" data-user-id="${stats.userID}" data-nickname="${displayNickname || '未知'}">查看</button></td>
                    <td>${displayNickname || '未知'}</td>
                    <td style="${displayStatus === '休假加班' ? 'color: red;' : ''}">${displayStatus}</td>
                    <td>${stats.thisWeek || 0}</td>
                    <td>${stats.lastWeek || 0}</td>
                    <td>${stats.thisMonth || 0}</td>
                    <td>${stats.lastMonth || 0}</td>
                    <td>${todayDateStr}</td>
                </tr>
            `;
        });

        leaveTbody.innerHTML = rows;
        console.log('休假列表渲染完成，共显示', Object.keys(userStats).length, '个成员');

        // 绑定查看详情按钮事件
        bindLeaveDetailEvents();
    } catch (error) {
        console.error('加载休假数据出错:', error);
        leaveTbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: #d00;">加载休假数据失败</td></tr>';
    }
}

// Apply leave button event
function initLeaveEvents() {
    // 检查用户登录状态和权限，如果未登录或无权限则禁用按钮
    fetch('/api/session', { credentials: 'include' })
        .then(response => response.json())
        .then(async data => {
            if (!data.session) {
                // 用户未登录，禁用申请按钮
                applyLeaveBtn.disabled = true;
                applyLeaveBtn.textContent = '请先登录';
                applyLeaveBtn.style.backgroundColor = '#ccc';
                applyLeaveBtn.style.cursor = 'not-allowed';
                return;
            }

            // 检查用户是否有权限申请休假（实习成员、正式成员、核心成员且不是离开状态）
            const hasPermission = await checkLeavePermission();
            if (!hasPermission) {
                // 用户无权限，禁用申请按钮
                applyLeaveBtn.disabled = true;
                applyLeaveBtn.textContent = '无权限申请休假';
                applyLeaveBtn.style.backgroundColor = '#ccc';
                applyLeaveBtn.style.cursor = 'not-allowed';
                return;
            }

            // 用户有权限，启用按钮
            applyLeaveBtn.disabled = false;
            applyLeaveBtn.textContent = '申请休假';
            applyLeaveBtn.style.backgroundColor = '';
            applyLeaveBtn.style.cursor = '';

            // 申请休假按钮点击
            applyLeaveBtn.addEventListener('click', () => {
                applyLeaveModal.style.display = 'flex';
            });
        })
        .catch(error => {
            console.error('检查登录状态失败:', error);
            // 默认禁用按钮
            applyLeaveBtn.disabled = true;
            applyLeaveBtn.textContent = '请先登录';
            applyLeaveBtn.style.backgroundColor = '#ccc';
            applyLeaveBtn.style.cursor = 'not-allowed';
        });

    // 取消按钮点击
    cancelLeaveBtn.addEventListener('click', () => {
        applyLeaveModal.style.display = 'none';
        leaveDateInput.value = '';
    });

    // 确认按钮点击
    confirmLeaveBtn.addEventListener('click', async () => {
        const selectedDate = leaveDateInput.value;
        if (!selectedDate) {
            alert('请选择休假日期');
            return;
        }

        try {
            // 检查当前用户的状态（实时检查休假日期那天是否有劳动记录）
            const isBusy = await checkUserStatus(selectedDate);

            const leaveStatus = isBusy ? '休假加班' : '休假空闲';

            // 调用API保存休假记录
            console.log('正在发送休假申请请求...');
            const requestData = {
                leave_date: selectedDate,
                status: leaveStatus
            };
            console.log('请求数据:', requestData);

            const response = await fetch('/api/leaves', {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestData)
            });

            console.log('POST 响应状态:', response.status, response.statusText);

            let responseText = '';
            try {
                responseText = await response.text();
                console.log('响应内容:', responseText);
            } catch (e) {
                console.error('读取响应失败:', e);
            }

            if (!response.ok) {
                try {
                    const errorData = JSON.parse(responseText);
                    alert(`申请失败：${errorData.error || '未知错误'}`);
                } catch (e) {
                    alert(`申请失败：HTTP ${response.status} - ${responseText || '未知错误'}`);
                }
                return;
            }

            try {
                const result = JSON.parse(responseText);
                const statusText = isBusy ? '当天有劳动记录，状态：休假加班' : '当天无劳动记录，状态：休假空闲';
                alert(`申请成功！休假日期：${selectedDate}，${statusText}`);
            } catch (e) {
                alert('申请成功，但响应格式异常');
            }

            // 关闭模态窗口
            applyLeaveModal.style.display = 'none';
            leaveDateInput.value = '';

            // 重新渲染休假列表
            renderLeaveTable();
        } catch (error) {
            console.error('申请休假出错:', error);
            alert('申请休假失败，请重试');
        }
    });

    // 点击模态窗口外部关闭
    applyLeaveModal.addEventListener('click', (e) => {
        if (e.target === applyLeaveModal) {
            applyLeaveModal.style.display = 'none';
            leaveDateInput.value = '';
        }
    });
}

// Check user status for specific date from labors API - 检查指定日期是否有劳动记录，如有则算加班
async function checkUserStatus(leaveDate = null) {
    try {
        // 获取当前用户信息
        console.log('正在获取用户信息...');
        const sessionResponse = await fetch('/api/session', { credentials: 'include' });
        console.log('Session response status:', sessionResponse.status);

        if (!sessionResponse.ok) {
            console.error('无法获取当前用户信息，状态码:', sessionResponse.status);
            alert('请先登录后再申请休假');
            return false;
        }

        const sessionData = await sessionResponse.json();
        console.log('Session data:', sessionData);

        const currentUser = sessionData.session;
        if (!currentUser || !currentUser.wechat) {
            console.error('当前用户未登录或信息不完整，用户信息:', currentUser);
            alert('请先登录后再申请休假');
            return false;
        }

        console.log('当前用户:', currentUser.nickname, 'wechat:', currentUser.wechat);

        // 获取劳动记录判断指定日期是否有劳动记录
        const response = await fetch('/api/labors', { credentials: 'include' });
        console.log('Labors response status:', response.status);

        if (response.ok) {
            const { labors = [] } = await response.json();
            console.log('获取到劳动记录数量:', labors.length);

            // 使用指定的日期，如果没有指定则使用今天
            const checkDate = leaveDate ? new Date(leaveDate) : new Date();
            checkDate.setHours(0, 0, 0, 0);

            // 检查当前用户指定日期是否有任何劳动记录
            const hasLaborOnDate = labors.some(l => {
                if (l.worker_wechat !== currentUser.wechat) return false;
                // 检查劳动记录的开始日期是否是指定的日期
                if (l.start_at) {
                    const startDate = new Date(l.start_at);
                    startDate.setHours(0, 0, 0, 0);
                    return startDate.getTime() === checkDate.getTime();
                }
                return false;
            });

            console.log('用户指定日期是否有劳动记录:', hasLaborOnDate, '日期:', checkDate.toLocaleDateString('zh-CN'));
            return hasLaborOnDate;
        } else {
            console.error('获取劳动记录失败，状态码:', response.status);
        }
    } catch (error) {
        console.error('获取用户状态失败:', error);
    }
    return false; // 默认没有劳动记录
}

// Bind introduction edit event
function bindIntroductionEdit(memberId) {
    const container = document.getElementById('introductionContainer');
    if (!container) return;

    container.addEventListener('click', () => {
        // 检查是否已经处于编辑状态
        const existingTextarea = container.querySelector('textarea');
        if (existingTextarea) {
            // 已经处于编辑状态，不做任何操作
            return;
        }
        makeIntroductionEditable(container, memberId);
    });
}

// Make introduction editable
function makeIntroductionEditable(container, memberId) {
    const originalText = container.textContent;
    const textarea = document.createElement('textarea');
    textarea.value = originalText === '点击编辑成员简介...' ? '' : originalText;
    textarea.style.width = '100%';
    textarea.style.minHeight = '80px';
    textarea.style.padding = '8px';
    textarea.style.border = '1px solid #ddd';
    textarea.style.borderRadius = '4px';
    textarea.style.fontFamily = 'inherit';
    textarea.style.resize = 'vertical';

    container.innerHTML = '';
    container.appendChild(textarea);
    textarea.focus();
    textarea.select();

    // Handle save on blur or Enter
    async function saveIntroduction() {
        const newValue = textarea.value.trim();

        // 如果值没有变化，不需要保存
        if (newValue === originalText || (originalText === '点击编辑成员简介...' && newValue === '')) {
            container.textContent = originalText;
            return;
        }

        try {
            // Try to save to server first
            const updateData = { introduction: newValue };

            const apiUrl = `/api/users/${memberId}`;
            console.log('API请求:', apiUrl, '数据:', JSON.stringify(updateData));

            const response = await fetch(apiUrl, {
                method: 'PUT',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(updateData)
            });

            console.log('API响应状态:', response.status, response.statusText);

            if (response.ok) {
                console.log('保存成员简介成功:', { memberId, introduction: newValue });

                // 更新本地数据
                const member = window._allUsers.find(u => u.id == memberId);
                if (member) {
                    member.introduction = newValue;
                }

                // 显示新内容
                container.textContent = newValue || '点击编辑成员简介...';
                return;
            } else {
                console.warn('后端API不可用，保存失败');
                throw new Error('API调用失败');
            }
        } catch (error) {
            console.error('保存简介到服务器失败:', error);
            // 恢复显示原内容
            container.textContent = originalText;
        }
    }

    // 阻止双击全选
    textarea.addEventListener('dblclick', (e) => {
        e.preventDefault();
    });

    // Save on blur
    textarea.addEventListener('blur', saveIntroduction);

    // Save on Ctrl+Enter
    textarea.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'Enter') {
            saveIntroduction();
        } else if (e.key === 'Escape') {
            container.textContent = originalText;
        }
    });
}

// Bind member detail view events
function bindMemberDetailEvents() {
    // 为所有查看详情按钮添加事件监听器
    document.querySelectorAll('.view-member-details').forEach(button => {
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            const memberId = button.dataset.memberId;
            const nickname = button.dataset.nickname;
            await showMemberDetails(memberId, nickname);
        });
    });
}

// Show member details modal
async function showMemberDetails(memberId, nickname) {
    try {
        // 查找成员信息，从全局数据中
        const member = window._allUsers.find(u => u.id == memberId);
        if (!member) {
            alert('成员信息未找到');
            return;
        }

        // 创建或获取弹窗
        let modal = document.getElementById('memberDetailsModal');
        if (!modal) {
            modal = createMemberDetailsModal();
        }

        // 填充弹窗内容
        const modalTitle = modal.querySelector('.modal-header h2');
        const modalBody = modal.querySelector('.modal-body');

        modalTitle.textContent = `${nickname} 的成员详情`;

        const joinDateDisplay = member.created_at && member.created_at !== 'null' && member.created_at !== '' ?
            new Date(member.created_at).toLocaleDateString('zh-CN') : '-';

        // 检查是否是当前用户自己
        const currentUser = await getSession();
        const isOwnProfile = currentUser && currentUser.id == member.id;

        const introductionContent = member.introduction || (isOwnProfile ? '点击编辑成员简介...' : '暂无简介');
        const introductionStyle = isOwnProfile ?
            'padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 60px; background: #f9f9f9; cursor: pointer;' :
            'padding: 8px; border: 1px solid #eee; border-radius: 4px; min-height: 60px; background: #f5f5f5;';

        modalBody.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 16px;">
                <div style="display: flex; justify-content: space-between;">
                    <strong>成员昵称：</strong>
                    <span>${member.nickname || member.username || '未知'}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <strong>成员权限：</strong>
                    <span>${member.role || '实习成员'}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <strong>成员状态：</strong>
                    <span>${member.status || '线上'}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <strong>手机号码：</strong>
                    <span>${member.wechat_id || member.worker_wechat || '-'}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <strong>所属部分：</strong>
                    <span>${member.department || '-'}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <strong>组织职务：</strong>
                    <span>${member.org_position || '-'}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <strong>工作职务：</strong>
                    <span>${member.work_position || '-'}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <strong>加入日期：</strong>
                    <span>${joinDateDisplay}</span>
                </div>
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <strong>成员简介：</strong>
                    <div id="introductionContainer" style="${introductionStyle}" data-member-id="${member.id}" ${isOwnProfile ? '' : 'title="只能编辑自己的简介"'}">${introductionContent}</div>
                </div>
            </div>
        `;

        // 显示弹窗
        modal.style.display = 'flex';

        // 只有当前用户自己才能编辑简介
        if (isOwnProfile) {
            bindIntroductionEdit(member.id);
        }

    } catch (error) {
        console.error('显示成员详情失败:', error);
        alert('显示成员详情失败');
    }
}

// Create member details modal
function createMemberDetailsModal() {
    const modal = document.createElement('div');
    modal.id = 'memberDetailsModal';
    modal.className = 'modal';
    modal.style.cssText = `
        position: fixed;
        left: 0;
        top: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.4);
        display: none;
        align-items: center;
        justify-content: center;
        z-index: 10000;
    `;

    modal.innerHTML = `
        <div style="
            background: white;
            border-radius: 8px;
            width: 90%;
            max-width: 500px;
            max-height: 80vh;
            overflow: hidden;
            box-shadow: 0 8px 24px rgba(0,0,0,0.2);
        ">
            <div class="modal-header" style="
                padding: 16px 20px;
                border-bottom: 1px solid var(--border);
                display: flex;
                justify-content: space-between;
                align-items: center;
            ">
                <h2 style="margin: 0; color: var(--accent-2);">成员详情</h2>
                <span class="close" style="
                    cursor: pointer;
                    font-size: 24px;
                    color: var(--muted);
                    line-height: 1;
                ">&times;</span>
            </div>
            <div class="modal-body" style="
                padding: 20px;
                max-height: calc(80vh - 120px);
                overflow-y: auto;
            ">
                <!-- 内容将通过JavaScript动态填充 -->
            </div>
        </div>
    `;

    // 添加关闭事件
    const closeBtn = modal.querySelector('.close');
    closeBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });

    // 点击背景关闭
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });

    // 添加到页面
    document.body.appendChild(modal);
    return modal;
}

// Initialize HR page
async function initMemberHRPage() {
    console.log('初始化成员人事页面...');

    // 检查用户是否登录
    try {
        const sessionResponse = await fetch('/api/session', { credentials: 'include' });
        if (!sessionResponse.ok) {
            console.warn('用户未登录');
            // 仍然加载页面，但禁用某些功能
        } else {
            const sessionData = await sessionResponse.json();
            if (!sessionData.session) {
                console.warn('用户会话无效');
                // 仍然加载页面，但禁用某些功能
            }
        }
    } catch (error) {
        console.error('检查用户登录状态失败:', error);
    }

    // 加载成员列表
    renderMembersTable();

    // 加载休假列表
    renderLeaveTable();

    // 初始化休假事件
    initLeaveEvents();

    console.log('成员人事页面初始化完成');
}

// Bind leave detail view events
function bindLeaveDetailEvents() {
    // 为所有查看详情按钮添加事件监听器
    document.querySelectorAll('.view-leave-details').forEach(button => {
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            const userId = button.dataset.userId;
            const nickname = button.dataset.nickname;
            await showUserLeaveDetails(userId, nickname);
        });
    });
}

// Update leave details modal content
async function updateLeaveDetailsModal(userId, nickname, userLeaveRecords, userLaborRecords, currentUser) {
    // 创建或获取弹窗
    let modal = document.getElementById('leaveDetailsModal');
    if (!modal) {
        modal = createLeaveDetailsModal();
    }

    // 填充弹窗内容
    const modalTitle = modal.querySelector('.modal-header h2');
    const modalBody = modal.querySelector('.modal-body');

    modalTitle.textContent = `${nickname} 的休假记录`;

    if (userLeaveRecords.length === 0) {
        modalBody.innerHTML = '<p style="text-align: center; color: var(--muted);">暂无休假记录</p>';
    } else {
        // 按日期降序排序
        userLeaveRecords.sort((a, b) => new Date(b.leave_date) - new Date(a.leave_date));

        let html = `
            <table style="width: 100%; border-collapse: collapse;">
                <thead>
                    <tr style="background: var(--bg-secondary);">
                        <th style="padding: 8px; border: 1px solid var(--border); text-align: left;">休假日期</th>
                        <th style="padding: 8px; border: 1px solid var(--border); text-align: left;">休假状态</th>
                        <th style="padding: 8px; border: 1px solid var(--border); text-align: left;">申请时间</th>
                        <th style="padding: 8px; border: 1px solid var(--border); text-align: left;">操作</th>
                    </tr>
                </thead>
                <tbody>
        `;

        userLeaveRecords.forEach(record => {
            const leaveDate = new Date(record.leave_date).toLocaleDateString('zh-CN');
            const createdAt = new Date(record.created_at).toLocaleString('zh-CN');

            // 基于休假日期检查是否有劳动记录开始时间
            const leaveDateObj = new Date(record.leave_date);
            leaveDateObj.setHours(0, 0, 0, 0);
            const hasLaborOnDate = userLaborRecords.some(labor => {
                if (labor.start_at) {
                    const laborStartDate = new Date(labor.start_at);
                    laborStartDate.setHours(0, 0, 0, 0);
                    return laborStartDate.getTime() === leaveDateObj.getTime();
                }
                return false;
            });

            // 实时计算状态
            const realTimeStatus = hasLaborOnDate ? '休假加班' : '休假空闲';

            // 检查是否是当前用户的记录，且当前用户有权限删除（实习成员、正式成员、核心成员且不是离开状态）
            const isCurrentUserRecord = record.user_id == currentUser.id;
            const currentUserFull = window._allUsers.find(u => u.id == currentUser.id);
            const currentUserStatus = currentUserFull ? currentUserFull.status : '线上';
            const currentUserRole = currentUserFull ? currentUserFull.role : '';
            const canDelete = isCurrentUserRecord && currentUserRole !== '' && (currentUserRole === '实习成员' || currentUserRole === '正式成员' || currentUserRole === '核心成员') && currentUserStatus !== '离开';
            console.log('记录ID:', record.id, '记录用户ID:', record.user_id, '当前用户ID:', currentUser.id, '当前用户角色:', currentUserRole, '当前用户状态:', currentUserStatus, '可以删除:', canDelete);
            const deleteButton = canDelete ? `<button class="btn-small delete-leave" data-leave-id="${record.id}" title="删除休假记录">删除</button>` : '-';

            html += `
                <tr>
                    <td style="padding: 8px; border: 1px solid var(--border);">${leaveDate}</td>
                    <td style="padding: 8px; border: 1px solid var(--border); ${realTimeStatus === '休假加班' ? 'color: red;' : ''}">${realTimeStatus}</td>
                    <td style="padding: 8px; border: 1px solid var(--border);">${createdAt}</td>
                    <td style="padding: 8px; border: 1px solid var(--border);">${deleteButton}</td>
                </tr>
            `;
        });

        html += `
                </tbody>
            </table>
            <p style="margin-top: 16px; color: var(--muted); font-size: 14px;">
                共 ${userLeaveRecords.length} 条休假记录
            </p>
        `;

        modalBody.innerHTML = html;
    }

    // 显示弹窗
    modal.style.display = 'flex';

    // 重新绑定删除按钮事件
    const deleteButtons = modalBody.querySelectorAll('.delete-leave');
    console.log('重新绑定删除按钮数量:', deleteButtons.length);
    deleteButtons.forEach(btn => {
        btn.addEventListener('click', async () => {
            console.log('删除按钮被点击，btn.dataset.leaveId:', btn.dataset.leaveId);
            const leaveId = parseInt(btn.dataset.leaveId);
            console.log('解析后的leaveId:', leaveId, 'isNaN:', isNaN(leaveId));
            try {
                console.log('发送DELETE请求到:', `/api/leaves/${leaveId}`);
                const deleteResponse = await fetch(`/api/leaves/${leaveId}`, {
                    method: 'DELETE',
                    credentials: 'include'
                });

                console.log('DELETE响应状态:', deleteResponse.status, '响应ok:', deleteResponse.ok);
                if (deleteResponse.ok) {
                    alert('休假记录删除成功');

                    // 立即从本地数据中移除该记录
                    const updatedRecords = userLeaveRecords.filter(record => record.id != leaveId);

                    // 重新渲染弹窗内容
                    await updateLeaveDetailsModal(userId, nickname, updatedRecords, userLaborRecords, currentUser);

                    // 重新渲染主表格
                    await renderLeaveTable();
                } else {
                    const errorText = await deleteResponse.text();
                    console.error('删除失败，响应:', errorText);
                    alert('删除失败: ' + errorText);
                }
            } catch (error) {
                console.error('删除休假记录失败:', error);
                alert('删除失败: ' + error.message);
            }
        });
    });
}

// Show user leave details modal
async function showUserLeaveDetails(userId, nickname) {
    try {
        // 获取当前用户信息
        const sessionResponse = await fetch('/api/session', { credentials: 'include' });
        if (!sessionResponse.ok) {
            alert('获取用户信息失败');
            return;
        }
        const sessionData = await sessionResponse.json();
        const currentUser = sessionData.session;
        if (!currentUser) {
            alert('请先登录');
            return;
        }

        // 获取该用户的所有休假记录
        const leavesResponse = await fetch('/api/leaves', { credentials: 'include' });
        if (!leavesResponse.ok) {
            alert('获取休假记录失败');
            return;
        }

        const leavesData = await leavesResponse.json();
        const allLeaveRecords = leavesData.leaves || [];

        // 过滤出该用户的记录
        let userLeaveRecords = allLeaveRecords.filter(record => record.user_id == userId);
        console.log('用户ID:', userId, '当前用户ID:', currentUser.id, '所有休假记录:', allLeaveRecords, '过滤后记录:', userLeaveRecords);

        // 获取该用户的信息，找到wechat
        const usersResponse = await fetch('/api/users', { credentials: 'include' });
        if (!usersResponse.ok) {
            alert('获取用户信息失败');
            return;
        }

        const usersData = await usersResponse.json();
        const allUsers = usersData.users || [];
        const user = allUsers.find(u => u.id == userId);
        const userWechat = user ? (user.wechat_id || user.worker_wechat) : null;

        // 获取劳动记录
        const laborsResponse = await fetch('/api/labors', { credentials: 'include' });
        if (!laborsResponse.ok) {
            alert('获取劳动记录失败');
            return;
        }

        const laborsData = await laborsResponse.json();
        const allLaborRecords = laborsData.labors || [];

        // 过滤出该用户的劳动记录
        const userLaborRecords = allLaborRecords.filter(record => record.worker_wechat === userWechat);

        // 更新弹窗内容
        await updateLeaveDetailsModal(userId, nickname, userLeaveRecords, userLaborRecords, currentUser);

    } catch (error) {
        console.error('显示休假详情失败:', error);
        alert('显示休假详情失败');
    }
}

// Create leave details modal
function createLeaveDetailsModal() {
    const modal = document.createElement('div');
    modal.id = 'leaveDetailsModal';
    modal.className = 'modal';
    modal.style.cssText = `
        position: fixed;
        left: 0;
        top: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.4);
        display: none;
        align-items: center;
        justify-content: center;
        z-index: 10000;
    `;

    modal.innerHTML = `
        <div style="
            background: white;
            border-radius: 8px;
            width: 90%;
            max-width: 600px;
            max-height: 80vh;
            overflow: hidden;
            box-shadow: 0 8px 24px rgba(0,0,0,0.2);
        ">
            <div class="modal-header" style="
                padding: 16px 20px;
                border-bottom: 1px solid var(--border);
                display: flex;
                justify-content: space-between;
                align-items: center;
            ">
                <h2 style="margin: 0; color: var(--accent-2);">休假记录详情</h2>
                <span class="close" style="
                    cursor: pointer;
                    font-size: 24px;
                    color: var(--muted);
                    line-height: 1;
                ">&times;</span>
            </div>
            <div class="modal-body" style="
                padding: 20px;
                max-height: calc(80vh - 120px);
                overflow-y: auto;
            ">
                <!-- 内容将通过JavaScript动态填充 -->
            </div>
        </div>
    `;

    // 添加关闭事件
    const closeBtn = modal.querySelector('.close');
    closeBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });

    // 点击背景关闭
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });

    // 添加到页面
    document.body.appendChild(modal);
    return modal;
}

// Page load
(async function memberHRPage_init() {
    console.log('准备初始化成员人事页面');

    // 加载用户列表到全局变量，用于权限检查
    try {
        const res = await fetch('/api/users', { credentials: 'include' });
        if (res.ok) {
            const { users = [] } = await res.json();
            window._allUsers = users;
        } else {
            window._allUsers = [];
        }
    } catch (e) {
        console.error('加载用户列表失败:', e);
        window._allUsers = [];
    }

    initMemberHRPage();
})();