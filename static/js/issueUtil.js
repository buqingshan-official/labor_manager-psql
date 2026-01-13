// 意见系统通用工具函数

/**
 * 获取议题列表
 * @param {Object} filters - 筛选条件
 * @returns {Promise} 返回议题列表
 */
function loadIssues(filters = {}) {
    const params = new URLSearchParams();

    if (filters.status) params.append('status', filters.status);
    if (filters.user_issues) params.append('user_issues', filters.user_issues);
    if (filters.type) params.append('type', filters.type);

    const url = `/api/issues?${params.toString()}`;

    return apiGet(url).then(response => {
        if (response.ok) {
            return response.issues || [];
        }
        throw new Error(response.error || '获取议题列表失败');
    }).catch(error => {
        console.error('加载议题失败:', error);
        return [];
    });
}

/**
 * 创建议题
 * @param {Object} issueData - 议题数据
 * @returns {Promise} 返回议题ID
 */
function createIssue(issueData) {
    // 验证必填字段
    if (!issueData.title || !issueData.type || !issueData.content) {
        throw new Error('请填写完整的议题信息');
    }

    return apiPost('/api/issues', issueData).then(response => {
        if (response.ok) {
            return response.id;
        }
        throw new Error(response.error || '创建议题失败');
    });
}

/**
 * 获取议题详情
 * @param {number} issueId - 议题ID
 * @returns {Promise} 返回议题详情
 */
function loadIssueDetail(issueId) {
    return apiGet(`/api/issues/${issueId}`).then(response => {
        if (response.ok) {
            return {
                issue: response.issue,
                opinions: response.opinions || [],
                userVote: response.user_vote
            };
        }
        throw new Error(response.error || '获取议题详情失败');
    });
}

/**
 * 提交意见
 * @param {number} issueId - 议题ID
 * @param {Object} opinionData - 意见数据
 * @returns {Promise}
 */
function submitOpinion(issueId, opinionData) {
    if (!opinionData.content) {
        throw new Error('意见内容不能为空');
    }

    return apiPost(`/api/issues/${issueId}/opinions`, opinionData).then(response => {
        if (response.ok) {
            return true;
        }
        throw new Error(response.error || '提交意见失败');
    });
}

/**
 * 更新意见
 * @param {number} issueId - 议题ID
 * @param {number} opinionId - 意见ID
 * @param {Object} opinionData - 意见数据
 * @returns {Promise}
 */
function updateOpinion(issueId, opinionId, opinionData) {
    if (!opinionData.content) {
        throw new Error('意见内容不能为空');
    }

    return apiPut(`/api/issues/${issueId}/opinions/${opinionId}`, opinionData).then(response => {
        if (response.ok) {
            return true;
        }
        throw new Error(response.error || '更新意见失败');
    });
}

/**
 * 删除意见
 * @param {number} issueId - 议题ID
 * @param {number} opinionId - 意见ID
 * @returns {Promise}
 */
function deleteOpinion(issueId, opinionId) {
    return apiDelete(`/api/issues/${issueId}/opinions/${opinionId}`).then(response => {
        if (response.ok) {
            return true;
        }
        throw new Error(response.error || '删除意见失败');
    });
}

/**
 * 创建投票事项
 * @param {number} issueId - 议题ID
 * @param {Object} voteItemData - 投票事项数据
 * @returns {Promise}
 */
function createVoteItem(issueId, voteItemData) {
    return apiPost(`/api/issues/${issueId}/vote-items`, voteItemData).then(response => {
        if (response.ok) {
            return response.id;
        }
        throw new Error(response.error || '创建投票事项失败');
    });
}

/**
 * 获取投票事项列表
 * @param {number} issueId - 议题ID
 * @returns {Promise}
 */
function getVoteItems(issueId) {
    return apiGet(`/api/issues/${issueId}/vote-items`).then(response => {
        if (response.ok) {
            return response.vote_items || [];
        }
        throw new Error(response.error || '获取投票事项失败');
    });
}

/**
 * 创建投票选项
 * @param {number} issueId - 议题ID
 * @param {number} itemId - 投票事项ID
 * @param {Object} optionData - 选项数据
 * @returns {Promise}
 */
function createVoteOption(issueId, itemId, optionData) {
    return apiPost(`/api/issues/${issueId}/vote-items/${itemId}/options`, optionData).then(response => {
        if (response.ok) {
            return response.id;
        }
        throw new Error(response.error || '创建选项失败');
    });
}

/**
 * 配置投票
 * @param {number} issueId - 议题ID
 * @param {number} itemId - 投票事项ID
 * @param {Object} configData - 配置数据
 * @returns {Promise}
 */
function configureVote(issueId, itemId, configData) {
    return apiPost(`/api/issues/${issueId}/vote-items/${itemId}/config`, configData).then(response => {
        if (response.ok) {
            return true;
        }
        throw new Error(response.error || '配置失败');
    });
}

/**
 * 提交投票
 * @param {number} issueId - 议题ID
 * @param {number} itemId - 投票事项ID
 * @param {Object} voteData - 投票数据
 * @returns {Promise}
 */
function submitVote(issueId, itemId, voteData) {
    if (!voteData.option_id || !voteData.value) {
        throw new Error('请填写完整的投票信息');
    }

    return apiPost(`/api/issues/${issueId}/vote-items/${itemId}/vote`, voteData).then(response => {
        if (response.ok) {
            return true;
        }
        throw new Error(response.error || '投票失败');
    });
}

/**
 * 获取投票结果
 * @param {number} issueId - 议题ID
 * @param {number} itemId - 投票事项ID
 * @returns {Promise}
 */
function getVoteResults(issueId, itemId) {
    return apiGet(`/api/issues/${issueId}/vote-items/${itemId}/results`).then(response => {
        if (response.ok) {
            return response.results || [];
        }
        throw new Error(response.error || '获取结果失败');
    });
}

/**
 * 旧投票函数（保留兼容性）
 * @param {number} issueId - 议题ID
 * @param {string} voteType - 投票类型 ('支持' 或 '反对')
 * @returns {Promise}
 */
function vote(issueId, voteType) {
    if (!['支持', '反对'].includes(voteType)) {
        throw new Error('无效的投票类型');
    }

    return apiPost(`/api/issues/${issueId}/vote`, { vote: voteType }).then(response => {
        if (response.ok) {
            return true;
        }
        throw new Error(response.error || '投票失败');
    });
}

/**
 * 收藏/取消收藏议题
 * @param {number} issueId - 议题ID
 * @param {boolean} isFavorite - 是否收藏
 * @returns {Promise}
 */
function toggleFavorite(issueId, isFavorite) {
    return apiPost(`/api/issues/${issueId}/favorite`, { favorite: isFavorite }).then(response => {
        if (response.ok) {
            return true;
        }
        throw new Error(response.error || '操作失败');
    });
}

/**
 * 获取用户信息
 * @returns {Promise} 返回用户信息
 */
function getCurrentUser() {
    return apiGet('/api/session').then(response => {
        if (response.ok && response.session) {
            return response.session;
        }
        throw new Error('未登录');
    });
}

/**
 * 获取用户列表
 * @returns {Promise} 返回用户列表
 */
function getUsers() {
    return apiGet('/api/users').then(response => {
        if (response.ok) {
            return response.users;
        }
        throw new Error('获取用户列表失败');
    });
}

/**
 * 显示错误消息
 * @param {string} message - 错误消息
 */
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    errorDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #dc3545;
        color: white;
        padding: 12px 16px;
        border-radius: 4px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
        z-index: 10000;
        max-width: 300px;
    `;

    document.body.appendChild(errorDiv);

    setTimeout(() => {
        errorDiv.remove();
    }, 5000);
}

/**
 * 显示成功消息
 * @param {string} message - 成功消息
 */
function showSuccess(message) {
    const successDiv = document.createElement('div');
    successDiv.className = 'success-message';
    successDiv.textContent = message;
    successDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #28a745;
        color: white;
        padding: 12px 16px;
        border-radius: 4px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
        z-index: 10000;
        max-width: 300px;
    `;

    document.body.appendChild(successDiv);

    setTimeout(() => {
        successDiv.remove();
    }, 3000);
}

/**
 * 格式化日期时间
 * @param {string} dateString - ISO日期字符串
 * @returns {string} 格式化的日期时间
 */
function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

/**
 * 格式化相对时间
 * @param {string} dateString - ISO日期字符串
 * @returns {string} 相对时间
 */
function formatRelativeTime(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return '刚刚';
    if (diffMinutes < 60) return `${diffMinutes}分钟前`;
    if (diffHours < 24) return `${diffHours}小时前`;
    if (diffDays < 30) return `${diffDays}天前`;

    return formatDateTime(dateString);
}

/**
 * 渲染议题卡片
 * @param {Object} issue - 议题对象
 * @returns {HTMLElement} 议题卡片元素
 */
function renderIssueCard(issue) {
    const card = document.createElement('div');
    card.className = 'card issue-card';
    card.dataset.id = issue.id;

    const emergencyBadge = issue.is_emergency ? '<span class="badge emergency">紧急</span>' : '';
    const statusBadge = getStatusBadge(issue.status);
    const unreadIndicator = !issue.is_read ?
        '<span style="color:#dc3545;font-size:12px;font-weight:bold;margin-left:8px;">● 未读</span>' :
        '<span style="color:#28a745;font-size:12px;margin-left:8px;">✓ 已读</span>';

    card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
            <h3 style="margin:0;flex:1">
                <a href="/static/issue-detail.html?id=${issue.id}" style="color:inherit;text-decoration:none">${issue.title}</a>
                ${unreadIndicator}
            </h3>
            <div style="display:flex;gap:4px;margin-left:12px">
                ${emergencyBadge}
                ${statusBadge}
            </div>
        </div>
        <div style="color:#666;margin-bottom:8px">
            <span>类型: ${issue.type}</span> |
            <span>提议人: ${issue.proposer_name}</span> |
            <span>期望表决日期: ${issue.voting_date.slice(0,10)}</span>
        </div>
        <div style="color:#666;margin-bottom:12px">
            ${formatRelativeTime(issue.created_at)}
        </div>
        <div style="display:flex;gap:8px">
            <button class="btn small favorite-btn" data-issue-id="${issue.id}">⭐</button>
            <a href="/static/issue-detail.html?id=${issue.id}" class="btn primary small">查看详情</a>
        </div>
    `;

    return card;
}

/**
 * 获取状态徽章
 * @param {string} status - 状态
 * @returns {string} 状态徽章HTML
 */
function getStatusBadge(status) {
    const statusMap = {
        '征求意见中': '<span class="badge collecting">征求意见中</span>',
        '待表决': '<span class="badge voting">待表决</span>',
        '已表决通过': '<span class="badge passed">已通过</span>',
        '已表决未通过': '<span class="badge rejected">未通过</span>',
        '已表决暂缓': '<span class="badge pending">暂缓</span>'
    };
    return statusMap[status] || `<span class="badge">${status}</span>`;
}

/**
 * 防抖函数
 * @param {Function} func - 要防抖的函数
 * @param {number} wait - 等待时间(ms)
 * @returns {Function} 防抖后的函数
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * 节流函数
 * @param {Function} func - 要节流的函数
 * @param {number} limit - 时间限制(ms)
 * @returns {Function} 节流后的函数
 */
function throttle(func, limit) {
    let inThrottle;
    return function executedFunction(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}