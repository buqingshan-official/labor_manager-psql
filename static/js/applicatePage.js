// Applicate page

const applicantsTbody = document.getElementById('applicantsTbody');
const applicantDetailsModal = document.getElementById('applicantDetailsModal');
const closeApplicantDetailsBtn = document.getElementById('closeApplicantDetailsBtn');

// Load and render applicants table
async function renderApplicantsTable() {
    console.log('开始加载申请成员数据...');

    // 检查权限：只有核心成员可以访问
    const currentUser = await getSession();
    if (!currentUser) {
        applicantsTbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #d00;">请先登录</td></tr>';
        return;
    }

    // 获取完整用户信息
    if (!window._allUsers || window._allUsers.length === 0) {
        try {
            const res = await fetch('/api/users', { credentials: 'include' });
            if (res.ok) {
                const { users = [] } = await res.json();
                window._allUsers = users;
            }
        } catch (e) {
            console.error('获取用户数据失败:', e);
        }
    }

    const fullUser = window._allUsers.find(u => u.id == currentUser.id);
    if (!fullUser || fullUser.role !== '核心成员') {
        applicantsTbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #d00;">无权限访问</td></tr>';
        return;
    }

    // 获取所有用户，过滤申请成员
    const applicants = window._allUsers.filter(u => u.role === '申请成员');

    if (!applicants || applicants.length === 0) {
        applicantsTbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">暂无申请成员</td></tr>';
        return;
    }

    let rows = '';
    applicants.forEach(applicant => {
        const nickname = applicant.nickname || applicant.username || '未知';
        const wechatId = applicant.wechat_id || '-';
        const joinDateDisplay = applicant.created_at && applicant.created_at !== 'null' && applicant.created_at !== '' ?
            new Date(applicant.created_at).toLocaleDateString('zh-CN') : '-';

        rows += `
            <tr data-applicant-id="${applicant.id}">
                <td><button class="btn-small view-applicant-details" data-applicant-id="${applicant.id}" data-nickname="${nickname}">查看</button></td>
                <td>${nickname}</td>
                <td>${wechatId}</td>
                <td>${joinDateDisplay}</td>
                <td><button class="btn-small approve-applicant" data-applicant-id="${applicant.id}">批准</button></td>
                <td><button class="btn-small delete-applicant" data-applicant-id="${applicant.id}" style="background-color: #d00;">删除</button></td>
            </tr>
        `;
    });

    applicantsTbody.innerHTML = rows;
    console.log('申请成员列表渲染完成，共', applicants.length, '个申请成员');

    // 绑定事件
    bindApplicantEvents();
}

// Bind events for applicants table
function bindApplicantEvents() {
    // 查看详情
    document.querySelectorAll('.view-applicant-details').forEach(button => {
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            const applicantId = button.dataset.applicantId;
            const nickname = button.dataset.nickname;
            await showApplicantDetails(applicantId, nickname);
        });
    });

    // 批准
    document.querySelectorAll('.approve-applicant').forEach(button => {
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            const applicantId = button.dataset.applicantId;
            if (confirm('确定批准该成员的注册申请吗？')) {
                await approveApplicant(applicantId);
            }
        });
    });

    // 删除
    document.querySelectorAll('.delete-applicant').forEach(button => {
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            const applicantId = button.dataset.applicantId;
            if (confirm('确定删除该申请成员吗？此操作不可撤销。')) {
                await deleteApplicant(applicantId);
            }
        });
    });
}

// Show applicant details modal
async function showApplicantDetails(applicantId, nickname) {
    try {
        const applicant = window._allUsers.find(u => u.id == applicantId);
        if (!applicant) {
            alert('申请成员信息未找到');
            return;
        }

        const joinDateDisplay = applicant.created_at && applicant.created_at !== 'null' && applicant.created_at !== '' ?
            new Date(applicant.created_at).toLocaleDateString('zh-CN') : '-';

        document.getElementById('applicantDetailsTitle').textContent = `${nickname} 的申请信息`;
        document.getElementById('applicantDetailsContent').innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 16px;">
                <div style="display: flex; justify-content: space-between;">
                    <strong>成员昵称：</strong>
                    <span>${applicant.nickname || applicant.username || '未知'}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <strong>手机号码：</strong>
                    <span>${applicant.wechat_id || '-'}</span>
                </div>
                <div style="display: flex; justify-content: space-between;">
                    <strong>申请时间：</strong>
                    <span>${joinDateDisplay}</span>
                </div>
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <strong>成员简介：</strong>
                    <div style="padding: 8px; border: 1px solid #eee; border-radius: 4px; min-height: 60px; background: #f5f5f5;">${applicant.introduction || '暂无简介'}</div>
                </div>
            </div>
        `;

        applicantDetailsModal.style.display = 'flex';

    } catch (error) {
        console.error('显示申请成员详情失败:', error);
        alert('显示详情失败');
    }
}

// Approve applicant
async function approveApplicant(applicantId) {
    try {
        const response = await fetch(`/api/users/${applicantId}`, {
            method: 'PUT',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ role: '实习成员' })
        });

        if (response.ok) {
            alert('批准成功');
            // 重新加载列表
            await renderApplicantsTable();
        } else {
            const error = await response.json();
            alert('批准失败: ' + (error.error || '未知错误'));
        }
    } catch (error) {
        console.error('批准失败:', error);
        alert('批准失败');
    }
}

// Delete applicant
async function deleteApplicant(applicantId) {
    try {
        const response = await fetch(`/api/users/${applicantId}`, {
            method: 'DELETE',
            credentials: 'include'
        });

        if (response.ok) {
            alert('删除成功');
            // 重新加载列表
            await renderApplicantsTable();
        } else {
            const error = await response.json();
            alert('删除失败: ' + (error.error || '未知错误'));
        }
    } catch (error) {
        console.error('删除失败:', error);
        alert('删除失败');
    }
}

// Initialize applicate page
async function initApplicatePage() {
    console.log('初始化申请成员管理页面...');

    // 加载用户列表到全局变量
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

    // 渲染申请成员列表
    renderApplicantsTable();

    // 绑定关闭详情模态窗口事件
    closeApplicantDetailsBtn.addEventListener('click', () => {
        applicantDetailsModal.style.display = 'none';
    });

    // 点击背景关闭
    applicantDetailsModal.addEventListener('click', (e) => {
        if (e.target === applicantDetailsModal) {
            applicantDetailsModal.style.display = 'none';
        }
    });

    console.log('申请成员管理页面初始化完成');
}

// Page load
(async function applicatePage_init() {
    console.log('准备初始化申请成员管理页面');
    initApplicatePage();
})();