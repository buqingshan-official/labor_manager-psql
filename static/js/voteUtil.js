/**
 * 文件名: voteUtil.js
 * 功能: 投票相关工具函数和类
 * 依赖: 需与对应的HTML模板配合使用
 *
 * 代码结构:
 * 1. VoteUtil 类 - 投票相关工具类
 * 2. 辅助函数
 */

// ====================================================
// 模块1: VoteUtil 类 - 投票相关工具类
// ====================================================
class VoteUtil {
    constructor(issueId, currentUser) {
        this.issueId = issueId;
        this.currentUser = currentUser;
        this.votingItems = [];
        this.renderIssueDetailCallback = null;
    }

    setRenderCallback(callback) {
        this.renderIssueDetailCallback = callback;
    }

    // ====================================================
    // 1.1 数据加载模块
    // ====================================================
    async loadVotingItems() {
        try {
            const data = await getVoteItems(this.issueId);
            this.votingItems = data;

            // 为需要显示投票统计的项获取配置和用户投票状态
            for (const item of this.votingItems) {
                if (['valid', 'judge', 'passed', 'failed', 'deferred'].includes(item.status)) {
                    try {
                        // 获取配置
                        const configResponse = await apiGet(`/api/issues/${this.issueId}/vote-items/${item.id}/config`);
                        if (configResponse.ok) {
                            item.config = configResponse.config;
                        }

                        // 检查用户是否已投票
                        item.userVoted = false;
                        item.userVote = null;
                        if (this.currentUser) {
                            try {
                                const userVoteResponse = await apiGet(`/api/issues/${this.issueId}/vote-items/${item.id}/user-vote`);
                                if (userVoteResponse.ok && userVoteResponse.voted) {
                                    item.userVoted = true;
                                    item.userVote = userVoteResponse.vote;
                                }
                            } catch (error) {
                                console.error('获取用户投票失败:', error);
                            }
                        }

                        // 获取投票结果（valid状态总是需要总票权人数，judge及以后状态需要详细结果）
                        if (item.status === 'valid' || this.canShowVoteResults(item)) {
                            try {
                                const resultsResponse = await apiGet(`/api/issues/${this.issueId}/vote-items/${item.id}/results`);
                                if (resultsResponse.ok) {
                                    item.results = resultsResponse.results;
                                    item.total_votes = resultsResponse.results ? resultsResponse.results.reduce((sum, r) => sum + r.votes, 0) : 0;
                                    item.participation_rate = resultsResponse.participation_rate || 0;
                                    item.max_votes = resultsResponse.max_votes || 0;
                                    // 先使用后端提供的eligible_users作为基础
                                    item.eligible_users = resultsResponse.eligible_users || [];
                                    item.total_eligible = resultsResponse.total_eligible || 0;
                                }
                            } catch (error) {
                                console.error('获取投票结果失败:', error);
                            }
                        }

                        // 对于valid状态，在前端重新计算票权人列表（覆盖后端结果）
                        if (item.status === 'valid' && item.config && item.config.roles_define) {
                            try {
                                // 获取所有用户
                                const usersResponse = await apiGet('/api/users');
                                if (usersResponse.ok && usersResponse.users) {
                                    // 使用前端逻辑过滤用户
                                    const rolesDefine = item.config.roles_define;
                                    const allUsers = usersResponse.users.map(u => ({
                                        id: u.id,
                                        name: u.nickname, // 假设nickname是显示名称
                                        role: u.role,
                                        status: u.status
                                    }));

                                    // 前端计算符合条件的用户
                                    item.eligible_users = allUsers.filter(user => {
                                        const conditions = rolesDefine.split('&&').map(cond => cond.trim());
                                        const containsCoreMember = conditions.includes('核心成员');

                                        if (containsCoreMember) {
                                            // 条件：成员权限是核心成员 或 成员权限是正式成员且成员状态是线下
                                            return user.role === '核心成员' ||
                                                   (user.role === '正式成员' && user.status === '线下');
                                        } else {
                                            // 条件：成员权限是核心成员或正式成员 且 成员状态是线下
                                            const hasFormalMember = conditions.includes('成为正式成员');
                                            const hasOffline = conditions.includes('线下已7天');

                                            if (hasFormalMember && hasOffline) {
                                                return (user.role === '核心成员' || user.role === '正式成员') &&
                                                       user.status === '线下';
                                            } else if (hasFormalMember) {
                                                return user.role === '核心成员' || user.role === '正式成员';
                                            } else if (hasOffline) {
                                                return user.status === '线下';
                                            } else {
                                                return true;
                                            }
                                        }
                                    });

                                    // 更新总票权人数
                                    item.total_eligible = item.eligible_users.length;
                                }
                            } catch (error) {
                                console.error('前端计算票权人失败:', error);
                                // 如果前端计算失败，使用后端的结果
                            }
                        }
                    } catch (error) {
                        console.error('获取配置失败:', error);
                    }
                }
            }
        } catch (error) {
            console.error('加载投票事项失败:', error);
            this.votingItems = [];
        }
        return this.votingItems;
    }

    // ====================================================
    // 1.2 事件处理模块
    // ====================================================
    bindVotingEvents(callbacks) {
        // 投票按钮
        document.getElementById('voteSupportBtn').addEventListener('click', () => {
            callbacks.vote('支持');
        });
        document.getElementById('voteOpposeBtn').addEventListener('click', () => {
            callbacks.vote('反对');
        });
        document.getElementById('cancelConfigVotingItemBtn').onclick = this.hideConfigureVotingItemForm;
    }

    bindVoteFormEvents(callbacks) {
        // 使用事件委托绑定投票表单提交事件
        document.addEventListener('submit', (e) => {
            if (e.target.classList.contains('vote-form')) {
                e.preventDefault();
                callbacks.handleVoteSubmit(e.target);
            }
        });
    }

    handleVotingItemEvents(e) {
        const target = e.target;

        console.log('Voting item event:', target.className, target.id, target.dataset);

        if (target.id === 'addVotingItemBtn') {
            this.showAddVotingItemForm();
        } else if (target.classList.contains('edit-voting-item-btn')) {
            const itemId = parseInt(target.dataset.id);
            const item = this.votingItems.find(i => i.id === itemId);
            if (item && item.status === 'draft') {
                this.showEditVotingItemForm(itemId);
            } else {
                this.revertToDraft(itemId);
            }
        } else if (target.classList.contains('config-voting-item-btn')) {
            const itemId = parseInt(target.dataset.id);
            console.log('Config button clicked for item:', itemId);
            this.showConfigureVotingItemForm(itemId);
        } else if (target.classList.contains('delete-item-btn')) {
            const itemId = parseInt(target.dataset.id);
            this.deleteVotingItem(itemId);
        } else if (target.classList.contains('close-vote-btn')) {
            const itemId = parseInt(target.dataset.id);
            this.closeVoteManually(itemId);
        } else if (target.classList.contains('complete-judgment-btn')) {
            const itemId = parseInt(target.dataset.itemId);
            const judgment = target.dataset.judgment;
            this.completeJudgment(itemId, judgment);
        } else if (target.classList.contains('passed-judgment-btn')) {
            const itemId = parseInt(target.dataset.itemId);
            this.showPassedResultForm(itemId);
        } else if (target.classList.contains('confirm-passed-btn')) {
            const itemId = parseInt(target.dataset.itemId);
            this.confirmPassedJudgment(itemId);
        } else if (target.classList.contains('cancel-passed-btn')) {
            const itemId = parseInt(target.dataset.itemId);
            this.hidePassedResultForm(itemId);
        } else if (target.classList.contains('eligible-voters-btn')) {
            const itemId = parseInt(target.dataset.itemId);
            this.showEligibleVotersModal(itemId);
        }
    }

    handleProposalEvents(e) {
        const target = e.target;

        if (target.classList.contains('add-option-btn')) {
            const itemId = parseInt(target.dataset.itemId);
            this.showAddOptionForm(itemId);
        } else if (target.classList.contains('edit-option-btn')) {
            const optionId = parseInt(target.dataset.id);
            const itemId = parseInt(target.dataset.itemId);
            this.showEditOptionForm(optionId, itemId);
        } else if (target.classList.contains('delete-option-btn')) {
            const optionId = parseInt(target.dataset.id);
            const itemId = parseInt(target.dataset.itemId);
            this.deleteVoteOption(optionId, itemId);
        } else if (target.classList.contains('edit-proposal-btn')) {
            const proposalId = parseInt(target.dataset.id);
            const itemId = parseInt(target.dataset.itemId);
            this.showEditProposalForm(proposalId, itemId);
        } else if (target.classList.contains('delete-proposal-btn')) {
            const proposalId = parseInt(target.dataset.id);
            const itemId = parseInt(target.dataset.itemId);
            this.deleteVotingProposal(proposalId, itemId);
        }
    }

    // ====================================================
    // 1.3 渲染模块
    // ====================================================
    renderVotingProposals(canEditIssue) {
        // HTML转义函数
        const escapeHtml = this.escapeHtml;

        // 检查议题编辑权限
        const canEdit = canEditIssue;

        let html = '<div style="border-top:1px solid #eee;padding-top:16px;margin-top:24px"><h4>投票事项</h4>';

        // 如果没有投票事项
        if (!this.votingItems || this.votingItems.length === 0) {
            html += this.renderNoVotingItems(canEdit);
            return html;
        }

        // 渲染每个投票事项
        this.votingItems.forEach((item, itemIndex) => {
            html += this.renderVotingItem(item, itemIndex, canEdit);
        });

        // 添加投票事项按钮
        if (canEdit) {
            html += `<button id="addVotingItemBtn" class="btn" style="margin-top:16px">+ 添加投票事项</button>`;
        }

        html += '</div>';
        return html;
    }

    renderNoVotingItems(canEditIssue) {
        let html = '<div style="text-align:center;padding:24px;color:#666">暂无表决项</div>';

        if (canEditIssue) {
            html += `<button id="addVotingItemBtn" class="btn" style="margin-top:16px">+ 添加表决事项</button>`;
        }

        html += '</div>';
        return html;
    }

    renderVotingItem(item, itemIndex, canEditIssue) {
        const editButtonText = item.status === 'draft' ? '编辑投票' : '回退起草';
        const editButton = canEditIssue ?
            `<button class="btn small edit-voting-item-btn" data-id="${item.id}"
                    style="float:right;margin-bottom:12px;margin-right:8px">${editButtonText}</button>` : '';
        const configButton = canEditIssue ?
            `<button class="btn small config-voting-item-btn" data-id="${item.id}"
                    style="float:right;margin-bottom:12px;margin-right:8px">配置投票</button>` : '';
        const closeButton = (canEditIssue && item.status === 'valid') ?
            `<button class="btn small warning close-vote-btn" data-id="${item.id}"
                    style="float:right;margin-bottom:12px;margin-right:8px">截至投票</button>` : '';
        const deleteButton = canEditIssue ?
            `<button class="btn small danger delete-item-btn" data-id="${item.id}"
                    style="float:right;margin-bottom:12px">删除事项</button>` : '';

        let html = `
            <div class="voting-item" style="margin-bottom:24px;padding:20px;border:1px solid #e0e0e0;border-radius:8px;background:#fafafa">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                    <h5 style="margin:0;color:#333">${itemIndex + 1}. ${this.escapeHtml(item.title)}</h5>
                    <div style="display:flex;gap:8px">
                        ${editButton}
                        ${configButton}
                        ${closeButton}
                        ${deleteButton}
                    </div>
                </div>
        `;

        // 描述
        if (item.content) {
            html += `<div style="margin-bottom:16px;color:#666;font-style:italic">${this.escapeHtml(item.content)}</div>`;
        }

        // 投票类型和状态
        html += `<div style="margin-bottom:16px;color:#666">类型: ${item.type}, 状态: ${item.status}</div>`;

        // 渲染投票UI（如果状态为valid或judge）
        if (item.status === 'valid') {
            html += this.renderVotingUI(item);
        } else if (item.status === 'judge') {
            html += this.renderJudgmentUI(item, canEditIssue);
        } else if (['passed', 'failed', 'deferred'].includes(item.status)) {
            html += this.renderCompletedVotingUI(item);
        } else {
            html += '<div style="color:#999;font-style:italic;margin-bottom:16px">投票尚未开始</div>';
        }

        // 渲染选项
        if (item.options && item.options.length > 0) {
            html += '<div style="margin-left:16px">';
            item.options.forEach((option, optionIndex) => {
                html += this.renderVoteOption(option, optionIndex, item.id, canEditIssue, item.status);
            });
            html += '</div>';
        } else {
            html += '<div style="margin-left:16px;color:#999;font-style:italic">暂无选项</div>';
        }

        // 添加选项按钮 - 只有draft状态才显示
        if (canEditIssue && item.status === 'draft') {
            html += `
                <button class="btn small add-option-btn" data-item-id="${item.id}"
                        style="margin-top:8px;margin-left:16px">
                    + 为此事项添加选项
                </button>
            `;
        }

        html += '</div>';
        return html;
    }

    renderProposal(proposal, proposalIndex, itemId, canEditIssue) {
        // 检查提案编辑权限
        const canEditProposal = this.currentUser &&
                              (this.currentUser.id === proposal.created_by || canEditIssue);

        // 编辑按钮 - 悬停时显示
        const editButtons = canEditProposal ? `
            <div class="proposal-actions" style="position:absolute;top:12px;right:12px;opacity:0;transition:opacity 0.2s;">
                <button class="btn small edit-proposal-btn" data-id="${proposal.id}"
                        data-item-id="${itemId}" style="margin-right:4px;">编辑</button>
                <button class="btn small danger delete-proposal-btn" data-id="${proposal.id}"
                        data-item-id="${itemId}">删除</button>
            </div>
        ` : '';

        return `
            <div class="voting-proposal-item" style="position:relative;margin-bottom:12px;padding:12px;border:1px solid #ddd;border-radius:6px;background:white;padding-right:120px;">
                <div style="display:flex;align-items:center;margin-bottom:8px;">
                    <span style="font-weight:bold;font-size:14px;color:#333;background:#f0f0f0;padding:2px 8px;border-radius:4px;margin-right:8px;">
                        ${String.fromCharCode(65 + proposalIndex)}
                    </span>
                    <div style="font-weight:bold;color:#333;">${this.escapeHtml(proposal.title)}</div>
                </div>
                <div style="white-space:pre-wrap;line-height:1.5;color:#555;">${this.escapeHtml(proposal.content)}</div>
                ${editButtons}
            </div>
        `;
    }

    renderVotingUI(item) {
        // 检查用户是否可以投票
        const canVote = this.canUserVote(item);
        const userHasVoted = this.hasUserVoted(item.id);
        const hasVotingRights = this.checkVotingRights(item);

        let html = '<div class="voting-ui" style="margin-bottom:16px;padding:16px;background:white;border-radius:6px;border:1px solid #ddd">';

        // 显示投票状态和配置信息
        html += '<div style="margin-bottom:12px">';
        if (item.config) {
            const deadline = item.config.deadline_at ? new Date(item.config.deadline_at) : null;
            const now = new Date();
            const isExpired = deadline && now > deadline;

            html += `<div style="color:#666;font-size:14px">`;
            if (deadline) {
                html += `截止时间: ${formatDateTime(deadline)} `;
                if (isExpired) {
                    html += '<span style="color:red">(已过期)</span>';
                } else {
                    html += '<span style="color:green">(进行中)</span>';
                }
            }
            html += `</div>`;
        }
        html += '</div>';

        // 显示我的投票状态
        html += '<div style="margin-bottom:12px;padding:8px;background:#f8f9fa;border-radius:4px">';
        html += '<strong>我的投票：</strong>';
        if (!hasVotingRights) {
            html += '<span style="color:#dc3545">无票权</span>';
        } else if (item.type === 'multi_unlimited' && userHasVoted && item.userVote && item.userVote.length > 0) {
            // multi_unlimited: 显示对每个选项的投票
            html += '<span style="color:#28a745">已投票</span>';
            html += '<div style="margin-top:8px">';
            item.userVote.forEach(vote => {
                const voteText = vote.value === 'abstain' ? '弃权' : (vote.value === 'for' ? '赞成' : '反对');
                html += `<div style="font-size:12px;color:#666;margin-bottom:2px">`;
                html += `${this.escapeHtml(vote.option_title)}: ${voteText}`;
                html += `</div>`;
            });
            if (item.userVote[0] && item.userVote[0].reason) {
                html += `<br><small style="color:#666">理由：${this.escapeHtml(item.userVote[0].reason)}</small>`;
            }
            html += '</div>';
        } else if (userHasVoted && item.userVote) {
            const voteText = item.userVote.value === 'abstain' ? '弃权' : item.userVote.option_title;
            html += `<span style="color:#28a745">已投票 (${this.escapeHtml(voteText)})</span>`;
            if (item.userVote.reason) {
                html += `<br><small style="color:#666">理由：${this.escapeHtml(item.userVote.reason)}</small>`;
            }
        } else if (!userHasVoted) {
            html += '<span style="color:#dc3545">未投票</span>';
        }
        html += '</div>';

        // 投票表单（如果具有票权且未投票）
        if (canVote && !userHasVoted) {
            html += this.renderVoteForm(item);
        } else if (!hasVotingRights) {
            html += '<div style="color:#dc3545;margin-bottom:12px;padding:8px;background:#f8d7da;border:1px solid #f5c6cb;border-radius:4px">您没有投票权限</div>';
        } else if (!canVote && userHasVoted) {
            html += '<div style="color:#17a2b8;margin-bottom:12px;padding:8px;background:#d1ecf1;border:1px solid #bee5eb;border-radius:4px">投票已截止</div>';
        }
        
        // 显示详细投票结果（根据设定选择显示）
        if (this.canShowVoteResults(item)) {
            html += this.renderVoteResults(item);
        }

        html += '</div>';
        return html;
    }

    renderVoteForm(item) {
        const itemId = item.id;
        const type = item.type;
        const allowAbstain = item.config ? item.config.allow_abstain : true;
        const requireReason = item.config ? item.config.require_reason : false;

        let html = '<form class="vote-form" data-item-id="' + itemId + '" style="margin-bottom:12px">';

        // 根据类型渲染不同的选择界面
        if (type === 'single') {
            html += '<div style="margin-bottom:12px"><strong>请选择一个选项：</strong></div>';
            html += '<div class="vote-options" style="margin-bottom:12px">';
            item.options.forEach((option, index) => {
                html += `
                    <label style="display:block;margin-bottom:8px;cursor:pointer">
                        <input type="radio" name="option_${itemId}" value="${option.id}" style="margin-right:8px">
                        <span style="font-weight:bold">${String.fromCharCode(65 + index)}.</span>
                        ${this.escapeHtml(option.title)}
                        ${option.content ? '<br><span style="color:#666;font-size:12px;margin-left:20px">' + this.escapeHtml(option.content) + '</span>' : ''}
                    </label>
                `;
            });
            html += '</div>';
        } else if (type.startsWith('multi')) {
            if (type === 'multi_unlimited') {
                // multi_unlimited: 每人对每个选项都可以投票赞成、反对和弃权
                html += '<div style="margin-bottom:12px"><strong>请对每个选项选择您的立场：</strong></div>';
                html += '<div class="vote-options" style="margin-bottom:12px">';
                item.options.forEach((option, index) => {
                    html += `
                        <div style="margin-bottom:16px;padding:12px;border:1px solid #e0e0e0;border-radius:6px;background:#f9f9f9">
                            <div style="margin-bottom:8px;font-weight:bold">${String.fromCharCode(65 + index)}. ${this.escapeHtml(option.title)}</div>
                            ${option.content ? '<div style="margin-bottom:8px;color:#666;font-size:12px">' + this.escapeHtml(option.content) + '</div>' : ''}
                            <div style="display:flex;gap:12px">
                                <label style="cursor:pointer">
                                    <input type="radio" name="option_${option.id}" value="for" style="margin-right:4px">
                                    赞成
                                </label>
                                <label style="cursor:pointer">
                                    <input type="radio" name="option_${option.id}" value="against" style="margin-right:4px">
                                    反对
                                </label>
                                <label style="cursor:pointer">
                                    <input type="radio" name="option_${option.id}" value="abstain" style="margin-right:4px">
                                    弃权
                                </label>
                            </div>
                        </div>
                    `;
                });
                html += '</div>';
            } else {
                // 其他multi类型：选择多个选项
                const minChoices = item.config ? item.config.min_choices || 1 : 1;
                const maxChoices = item.config ? item.config.max_choices || item.options.length : item.options.length;

                html += `<div style="margin-bottom:12px"><strong>请选择 ${minChoices}-${maxChoices} 个选项：</strong></div>`;
                html += '<div class="vote-options" style="margin-bottom:12px">';
                item.options.forEach((option, index) => {
                    html += `
                        <label style="display:block;margin-bottom:8px;cursor:pointer">
                            <input type="checkbox" name="option_${itemId}" value="${option.id}" style="margin-right:8px">
                            <span style="font-weight:bold">${String.fromCharCode(65 + index)}.</span>
                            ${this.escapeHtml(option.title)}
                            ${option.content ? '<br><span style="color:#666;font-size:12px;margin-left:20px">' + this.escapeHtml(option.content) + '</span>' : ''}
                        </label>
                    `;
                });
                html += '</div>';
            }
        }

        // 弃权选项
        if (allowAbstain) {
            html += `
                <label style="display:block;margin-bottom:12px;cursor:pointer">
                    <input type="radio" name="option_${itemId}" value="abstain" style="margin-right:8px">
                    <strong>弃权</strong>
                </label>
            `;
        }

        // 投票理由
        if (requireReason) {
            html += `
                <div style="margin-bottom:12px">
                    <label style="display:block;margin-bottom:4px"><strong>投票理由：</strong></label>
                    <textarea name="reason" rows="3" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px" placeholder="请说明您的投票理由..."></textarea>
                </div>
            `;
        }

        // 按钮
        html += `
            <div style="display:flex;gap:8px">
                <button type="submit" class="btn primary submit-vote-btn" data-item-id="${itemId}">提交投票</button>
            </div>
        `;

        html += '</form>';
        return html;
    }

    // 渲染投票统计
    renderVoteResults(item) {
        let html = '<div class="vote-results" style="border-top:1px solid #eee;padding-top:12px;margin-top:12px">';
        html += '<div style="margin-bottom:8px"><strong>投票统计：</strong></div>';

        // 获取投票结果数据
        if (item.results && item.results.length > 0) {
            // 显示总体统计
            const participationRate = item.participation_rate ? Math.round(item.participation_rate * 100) : 0;
            html += `<div style="margin-bottom:16px;padding:12px;background:#f8f9fa;border-radius:6px">`;
            html += `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px;font-size:14px">`;
            // 显示总票权人数以及点击显示票权人名称列表
            html += `<div><strong>总票权人数:</strong> ${item.total_eligible || 0} <button class="btn small eligible-voters-btn" data-item-id="${item.id}" style="margin-left:8px">查看</button></div>`;
            html += `<div><strong>实际投票数:</strong> ${item.total_votes || 0}</div>`;
            html += `<div><strong>参与率:</strong> ${participationRate}%</div>`;
            html += `<div><strong>最高得票:</strong> ${item.max_votes || 0} 票</div>`;
            html += `</div></div>`;

            // 显示各选项结果
            html += '<div style="margin-bottom:12px">';
            item.results.forEach(result => {
                const percentage = item.total_votes > 0 ? Math.round((result.votes / item.total_votes) * 100) : 0;
                const isWinner = result.votes === item.max_votes && item.max_votes > 0;
                const winnerBadge = isWinner ? ' <span style="color:#28a745;font-size:12px">(领先)</span>' : '';

                html += `
                    <div style="margin-bottom:12px;padding:8px;border:1px solid #e9ecef;border-radius:6px;background:white">
                        <div style="display:flex;justify-content:space-between;margin-bottom:6px">
                            <span><strong>${this.escapeHtml(result.title)}</strong>${winnerBadge}</span>
                            <span style="color:#666">${result.votes} 票 (${percentage}%)</span>
                        </div>
                        <div style="background:#f0f0f0;border-radius:4px;height:10px;overflow:hidden">
                            <div style="background:${isWinner ? '#28a745' : '#007bff'};border-radius:4px;height:10px;width:${percentage}%;transition:width 0.3s ease"></div>
                        </div>
                    </div>
                `;
            });
            html += '</div>';
        } else {
            html += '<div style="color:#666;padding:20px;text-align:center">暂无投票结果</div>';
        }

        html += '</div>';
        return html;
    }

    renderJudgmentUI(item, canEditIssue) {
        let html = '<div class="judgment-ui" style="margin-bottom:16px;padding:16px;background:#fff3cd;border:1px solid #ffeaa7;border-radius:6px">';

        // 显示状态信息
        html += '<div style="margin-bottom:12px;color:#856404;font-weight:bold">🕐 投票已截止，正在判断结果</div>';

        // 显示投票结果统计（如果可见）
        if (this.canShowVoteResults(item)) {
            html += this.renderVoteResults(item);
        }

        // 判断按钮（只有创建者可以操作）
        if (canEditIssue) {
            html += `<div id="judgment-section-${item.id}" style="margin-top:16px;border-top:1px solid #ffeaa7;padding-top:12px">`;
            html += '<div style="margin-bottom:8px;font-weight:bold">请选择判断结果：</div>';
            html += '<div style="display:flex;gap:8px">';
            html += `<button class="btn primary passed-judgment-btn" data-item-id="${item.id}">通过</button>`;
            html += `<button class="btn danger complete-judgment-btn" data-item-id="${item.id}" data-judgment="failed">未通过</button>`;
            html += `<button class="btn warning complete-judgment-btn" data-item-id="${item.id}" data-judgment="deferred">暂缓</button>`;
            html += '</div>';

            // 表决结果输入区域（初始隐藏）
            html += `
                <div id="passed-result-section-${item.id}" style="display:none;margin-top:12px;">
                    <div style="margin-bottom:8px;font-weight:bold">请输入表决结果：</div>
                    <textarea id="passed-result-text-${item.id}" rows="4" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;margin-bottom:8px" placeholder="在此输入详细的表决结果..."></textarea>
                    <div style="display:flex;gap:8px">
                        <button class="btn primary confirm-passed-btn" data-item-id="${item.id}">已确认表决结果</button>
                        <button class="btn secondary cancel-passed-btn" data-item-id="${item.id}">取消</button>
                    </div>
                </div>
            `;

            html += '</div>';
        }

        html += '</div>';
        return html;
    }

    renderCompletedVotingUI(item) {
        const statusText = {
            'passed': '通过',
            'failed': '未通过',
            'deferred': '暂缓'
        };

        let html = '<div class="completed-voting-ui" style="margin-bottom:16px;padding:16px;background:#d4edda;border:1px solid #c3e6cb;border-radius:6px">';

        // 显示最终结果状态
        html += `<div style="margin-bottom:12px;color:#155724;font-weight:bold">✅ 投票结果已确认：${statusText[item.status]}</div>`;

        // 显示我的投票
        if (item.userVoted && item.userVote) {
            html += `<div style="margin-bottom:12px;padding:8px;background:#f8f9fa;border-radius:4px">`;
            html += `<strong>我的投票：</strong>`;
            if (item.type === 'multi_unlimited' && item.userVote.length > 0) {
                // multi_unlimited: 显示对每个选项的投票
                html += '<div style="margin-top:8px">';
                item.userVote.forEach(vote => {
                    const voteText = vote.value === 'abstain' ? '弃权' : (vote.value === 'for' ? '赞成' : '反对');
                    html += `<div style="font-size:12px;color:#666;margin-bottom:2px">`;
                    html += `${this.escapeHtml(vote.option_title)}: ${voteText}`;
                    html += `</div>`;
                });
                if (item.userVote[0] && item.userVote[0].reason) {
                    html += `<br><small style="color:#666">理由：${this.escapeHtml(item.userVote[0].reason)}</small>`;
                }
                html += '</div>';
            } else {
                const voteText = item.userVote.value === 'abstain' ? '弃权' : item.userVote.option_title;
                html += this.escapeHtml(voteText);
                if (item.userVote.reason) {
                    html += `<br><small style="color:#666">理由：${this.escapeHtml(item.userVote.reason)}</small>`;
                }
            }
            html += `</div>`;
        }

        // 显示投票结果统计（如果可见）
        if (this.canShowVoteResults(item)) {
            html += this.renderVoteResults(item);
        }

        // 显示表决结果（如果有详细结果文本）
        if (item.status == 'passed' && item.result && typeof item.result === 'string' && item.result.trim()) {
            html += `<div style="margin-top:12px;padding:12px;background:#fff3cd;border:1px solid #ffeaa7;border-radius:4px">`;
            html += `<strong>表决结果：</strong><br>`;
            html += `<div style="margin-top:8px;white-space:pre-wrap;">${this.escapeHtml(item.result)}</div>`;
            html += `</div>`;
        }

        html += '</div>';
        return html;
    }

    renderVoteOption(option, optionIndex, itemId, canEditIssue, itemStatus) {
        // 检查选项编辑权限 - 只有draft状态才允许编辑
        const canEditOption = canEditIssue && itemStatus === 'draft';

        // 编辑按钮 - 直接显示
        const editButtons = canEditOption ? `
            <div class="option-actions" style="position:absolute;top:12px;right:12px;">
                <button class="btn small edit-option-btn" data-id="${option.id}"
                        data-item-id="${itemId}" style="margin-right:4px;">编辑</button>
                <button class="btn small danger delete-option-btn" data-id="${option.id}"
                        data-item-id="${itemId}">删除</button>
            </div>
        ` : '';

        return `
            <div class="vote-option-item" style="position:relative;margin-bottom:12px;padding:12px;border:1px solid #ddd;border-radius:6px;background:white;padding-right:120px;">
                <div style="display:flex;align-items:center;margin-bottom:8px;">
                    <span style="font-weight:bold;font-size:14px;color:#333;background:#f0f0f0;padding:2px 8px;border-radius:4px;margin-right:8px;">
                        ${String.fromCharCode(65 + optionIndex)}
                    </span>
                    <div style="font-weight:bold;color:#333;">${this.escapeHtml(option.title)}</div>
                </div>
                <div style="white-space:pre-wrap;line-height:1.5;color:#555;">${this.escapeHtml(option.content)}</div>
                ${editButtons}
            </div>
        `;
    }

    // ====================================================
    // 1.4 业务逻辑模块
    // ====================================================
    updateVoteButtons(userVote) {
        const voteSection = document.getElementById('voteSection');
        const supportBtn = document.getElementById('voteSupportBtn');
        const opposeBtn = document.getElementById('voteOpposeBtn');

        // 这里需要检查议题状态，暂时保持原逻辑
        voteSection.style.display = 'flex';
        supportBtn.classList.toggle('active', userVote === '支持');
        opposeBtn.classList.toggle('active', userVote === '反对');
    }

    async handleVoteSubmit(form, callbacks) {
        const itemId = parseInt(form.dataset.itemId);
        const item = this.votingItems.find(i => i.id === itemId);
        if (!item) return;

        const formData = new FormData(form);
        const selectedOptions = formData.getAll(`option_${itemId}`);
        const reason = formData.get('reason') || '';

        // 验证选择
        if (selectedOptions.length === 0) {
            showError('请选择一个选项');
            return;
        }

        // 根据投票类型处理
        let voteData;
        if (item.type === 'single') {
            // 单选
            if (selectedOptions[0] === 'abstain') {
                // 弃权：需要选择第一个选项作为option_id，但value为'abstain'
                const firstOption = item.options[0];
                if (!firstOption) {
                    showError('投票选项不存在');
                    return;
                }
                voteData = {
                    option_id: firstOption.id,
                    value: 'abstain',
                    reason: reason
                };
            } else {
                const optionId = parseInt(selectedOptions[0]);
                voteData = {
                    option_id: optionId,
                    value: 'for',
                    reason: reason
                };
            }
        } else if (item.type === 'multi_unlimited') {
            // multi_unlimited: 收集每个选项的选择
            const votes = [];
            const formData = new FormData(form);

            item.options.forEach(option => {
                const selectedValue = formData.get(`option_${option.id}`);
                if (selectedValue) {
                    votes.push({
                        option_id: option.id,
                        value: selectedValue,
                        reason: reason
                    });
                }
            });

            if (votes.length === 0) {
                showError('请至少选择一个选项的立场');
                return;
            }

            voteData = {
                votes: votes,
                reason: reason
            };
        } else if (item.type.startsWith('multi')) {
            // 其他multi类型：选择多个选项
            const selectedIds = selectedOptions.filter(opt => opt !== 'abstain').map(id => parseInt(id));
            if (selectedIds.length === 0) {
                showError('请选择至少一个选项');
                return;
            }

            voteData = {
                option_ids: selectedIds,
                value: 'for',
                reason: reason
            };
        }

        try {
            // 调用后端API提交投票
            const response = await apiPost(`/api/issues/${this.issueId}/vote-items/${itemId}/vote`, voteData);

            if (response.ok) {
                showSuccess('投票提交成功');

                // 重新加载投票数据
                await callbacks.loadVotingItems();
                callbacks.renderIssueDetail();
            } else {
                showError(response.error || '投票失败');
            }
        } catch (error) {
            showError('投票失败：' + error.message);
        }
    }

    // ====================================================
    // 1.5 表决项管理模块
    // ====================================================
    async addVotingItem(title, content) {
        try {
            const data = await createVoteItem(this.issueId, {
                title: title,
                content: content,
                type: 'single' // 默认投票类型
            });
            showSuccess('投票事项添加成功');
            await this.loadVotingItems();
            this.renderIssueDetailCallback && this.renderIssueDetailCallback();
        } catch (error) {
            showError('添加投票事项失败：' + error.message);
        }
    }

    async updateVotingItem(itemId, title, content) {
        try {
            // 假设有一个 updateVoteItem 函数，暂时使用直接 API
            const response = await apiPut(`/api/issues/${this.issueId}/vote-items/${itemId}`, {
                title: title,
                content: content,
                type: 'single'
            });

            if (response.ok) {
                showSuccess('投票事项更新成功');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '更新投票事项失败');
            }
        } catch (error) {
            showError('更新投票事项失败：' + error.message);
        }
    }

    async revertToDraft(itemId) {
        if (!confirm('确定要将这个投票事项回退到起草状态吗？这将清除所有投票记录。')) return;

        try {
            const response = await apiPut(`/api/issues/${this.issueId}/vote-items/${itemId}`, {
                status: 'draft'
            });

            if (response.ok) {
                showSuccess('投票事项已回退到起草状态');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '回退失败');
            }
        } catch (error) {
            showError('回退失败：' + error.message);
        }
    }

    async addVoteOption(itemId, title, content) {
        try {
            const data = await createVoteOption(this.issueId, itemId, {
                title: title,
                content: content
            });
            showSuccess('投票选项添加成功');
            await this.loadVotingItems();
            this.renderIssueDetailCallback && this.renderIssueDetailCallback();
        } catch (error) {
            showError('添加投票选项失败：' + error.message);
        }
    }

    async updateVoteOption(itemId, optionId, title, content) {
        try {
            // 假设有 updateVoteOption API
            const response = await apiPut(`/api/issues/${this.issueId}/vote-items/${itemId}/options/${optionId}`, {
                title: title,
                content: content
            });

            if (response.ok) {
                showSuccess('投票选项更新成功');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '更新选项失败');
            }
        } catch (error) {
            showError('更新投票选项失败：' + error.message);
        }
    }

    async deleteVoteOption(optionId, itemId) {
        if (!confirm('确定要删除这个投票选项吗？')) return;

        try {
            const response = await apiDelete(`/api/issues/${this.issueId}/vote-items/${itemId}/options/${optionId}`);

            if (response.ok) {
                showSuccess('投票选项删除成功');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '删除选项失败');
            }
        } catch (error) {
            showError('删除投票选项失败：' + error.message);
        }
    }

    async deleteVotingProposal(proposalId, itemId) {
        if (!confirm('确定要删除这个表决方案吗？')) return;

        try {
            const response = await apiDelete(`/api/issues/${this.issueId}/vote-items/${itemId}/proposals/${proposalId}`);

            if (response.ok) {
                showSuccess('表决方案删除成功');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '删除方案失败');
            }
        } catch (error) {
            showError('删除表决方案失败：' + error.message);
        }
    }

    async saveVotingItemConfig(itemId) {
        const form = document.getElementById('configVotingItemFormData');
        const formData = new FormData(form);

        const configData = {
            counts_visible_time: formData.get('counts_visible_time'),
            detail_visible_time: formData.get('detail_visible_time'),
            deadline_at: formData.get('deadline_at') ? new Date(formData.get('deadline_at')) : null,
            modify_limit: parseInt(formData.get('modify_limit')) || 0,
            allow_abstain: form.allow_abstain.checked,
            require_reason: form.require_reason.checked,
            pass_condition: formData.get('pass_condition') || '{}',
            target_count: parseInt(formData.get('target_count')) || null,
            min_choices: parseInt(formData.get('min_choices')) || null,
            max_choices: parseInt(formData.get('max_choices')) || null,
            roles_define: formData.get('roles_define') || '成为正式成员&&线下已7天'
        };

        try {
            await configureVote(this.issueId, itemId, configData);
            showSuccess('投票配置保存成功');

            // 隐藏表单
            this.hideConfigureVotingItemForm();

            // 重新加载数据
            await this.loadVotingItems();
            this.renderIssueDetailCallback && this.renderIssueDetailCallback();
        } catch (error) {
            showError('保存配置失败：' + error.message);
        }
    }

    async deleteVotingItem(itemId) {
        if (!confirm('确定要删除这个投票事项吗？删除后将无法恢复，包括所有相关的选项。')) return;

        try {
            // 假设有一个 deleteVoteItem 函数，暂时使用直接 API
            const response = await apiDelete(`/api/issues/${this.issueId}/vote-items/${itemId}`);

            if (response.ok) {
                showSuccess('投票事项删除成功');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '删除投票事项失败');
            }
        } catch (error) {
            showError('删除投票事项失败：' + error.message);
        }
    }

    async closeVoteManually(itemId) {
        if (!confirm('确定要手动截至这个投票吗？截至后将进入判断结果阶段，且无法继续投票。')) return;

        try {
            const response = await apiPost(`/api/issues/${this.issueId}/vote-items/${itemId}/close`);

            if (response.ok) {
                showSuccess('投票已手动截至，进入判断结果阶段');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '截至投票失败');
            }
        } catch (error) {
            showError('截至投票失败：' + error.message);
        }
    }

    async completeJudgment(itemId, judgment) {
        const judgmentText = {
            'passed': '通过',
            'failed': '未通过',
            'deferred': '暂缓'
        }[judgment];

        if (!confirm(`确定要将这个投票事项判断为"${judgmentText}"吗？此操作不可撤销。`)) return;

        try {
            const response = await apiPost(`/api/issues/${this.issueId}/vote-items/${itemId}/judge`, {
                judgment: judgment
            });

            if (response.ok) {
                showSuccess('判断结果已确认');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '判断失败');
            }
        } catch (error) {
            showError('判断失败：' + error.message);
        }
    }

    showPassedResultForm(itemId) {
        const section = document.getElementById(`passed-result-section-${itemId}`);
        if (section) {
            section.style.display = 'block';
        }
    }

    hidePassedResultForm(itemId) {
        const section = document.getElementById(`passed-result-section-${itemId}`);
        if (section) {
            section.style.display = 'none';
        }
    }

    async confirmPassedJudgment(itemId) {
        const textArea = document.getElementById(`passed-result-text-${itemId}`);
        const resultText = textArea ? textArea.value.trim() : '';

        if (!resultText) {
            showError('请输入表决结果');
            return;
        }

        if (!confirm('确定要确认这个表决结果吗？此操作不可撤销。')) return;

        try {
            const response = await apiPost(`/api/issues/${this.issueId}/vote-items/${itemId}/judge`, {
                judgment: 'passed',
                result_text: resultText
            });

            if (response.ok) {
                showSuccess('表决结果已确认');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '确认表决结果失败');
            }
        } catch (error) {
            showError('确认表决结果失败：' + error.message);
        }
    }

    async updateVotingProposal(itemId, proposalId, title, content) {
        try {
            const response = await apiPut(`/api/issues/${this.issueId}/vote-items/${itemId}/proposals/${proposalId}`, {
                title: title,
                content: content
            });

            if (response.ok) {
                showSuccess('表决方案更新成功');
                await this.loadVotingItems();
                this.renderIssueDetailCallback && this.renderIssueDetailCallback();
            } else {
                showError(response.error || '更新方案失败');
            }
        } catch (error) {
            showError('更新表决方案失败：' + error.message);
        }
    }

    showAddVotingItemForm() {
        const modal = document.getElementById('addVotingItemModal');
        const titleInput = document.getElementById('votingItemTitle');
        const contentInput = document.getElementById('votingItemContent');
        const cancelBtn = document.getElementById('cancelAddVotingItem');
        const confirmBtn = document.getElementById('confirmAddVotingItem');

        // 清空输入
        titleInput.value = '';
        contentInput.value = '';

        // 显示模态框
        modal.style.display = 'flex';

        // 绑定取消按钮
        cancelBtn.onclick = () => {
            modal.style.display = 'none';
        };

        // 绑定确认按钮
        confirmBtn.onclick = () => {
            const title = titleInput.value.trim();
            const content = contentInput.value.trim();

            this.addVotingItem(title, content);
            modal.style.display = 'none';
        };
    }

    showEditVotingItemForm(itemId) {
        const item = this.votingItems.find(i => i.id === itemId);
        if (!item) return;

        const modal = document.getElementById('editVotingItemModal');
        const titleInput = document.getElementById('editVotingItemTitle');
        const contentInput = document.getElementById('editVotingItemContent');
        const cancelBtn = document.getElementById('cancelEditVotingItem');
        const confirmBtn = document.getElementById('confirmEditVotingItem');

        // 设置当前值
        titleInput.value = item.title || '';
        contentInput.value = item.content || '';

        // 显示模态框
        modal.style.display = 'flex';

        // 绑定取消按钮
        cancelBtn.onclick = () => {
            modal.style.display = 'none';
        };

        // 绑定确认按钮
        confirmBtn.onclick = () => {
            const title = titleInput.value.trim();
            const content = contentInput.value.trim();

            this.updateVotingItem(itemId, title, content);
            modal.style.display = 'none';
        };
    }

    showConfigureVotingItemForm(itemId) {
        const item = this.votingItems.find(i => i.id === itemId);
        if (!item) return;

        // 创建配置表单
        const configForm = document.getElementById('configVotingItemForm');
        configForm.style.display = 'block';

        // 设置默认值
        const defaults = {
            counts_visible_time: 'after_vote',
            detail_visible_time: 'after_deadline',
            deadline_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16), // 一周后
            modify_limit: 0,
            allow_abstain: true,
            require_reason: true,
            pass_condition: '{}',
            target_count: 1,
            min_choices: 1,
            max_choices: 1
        };

        // 设置当前值
        const form = configForm.querySelector('#configVotingItemFormData');
        form.counts_visible_time.value = item.counts_visible_time || defaults.counts_visible_time;
        form.detail_visible_time.value = item.detail_visible_time || defaults.detail_visible_time;
        form.deadline_at.value = item.deadline_at ? new Date(item.deadline_at).toISOString().slice(0, 16) : defaults.deadline_at;
        form.modify_limit.value = item.modify_limit !== undefined ? item.modify_limit : defaults.modify_limit;
        form.allow_abstain.checked = item.allow_abstain !== undefined ? item.allow_abstain : defaults.allow_abstain;
        form.require_reason.checked = item.require_reason !== undefined ? item.require_reason : defaults.require_reason;
        form.pass_condition.value = item.pass_condition || defaults.pass_condition;
        form.target_count.value = item.target_count !== undefined ? item.target_count : defaults.target_count;
        form.min_choices.value = item.min_choices !== undefined ? item.min_choices : defaults.min_choices;
        form.max_choices.value = item.max_choices !== undefined ? item.max_choices : defaults.max_choices;
        // 设置票权范围定义
        form.roles_define_display.value = item.roles_define || '成为正式成员&&线下已7天';

        // 根据当前值设置复选框状态
        const currentRoles = item.roles_define || '成为正式成员&&线下已7天';
        const includeCoreMembers = currentRoles.includes('核心成员');
        form.include_core_members.checked = includeCoreMembers;

        // 添加复选框变化事件监听器
        form.include_core_members.addEventListener('change', (e) => {
            this.updateRolesDefineDisplay(form);
        });

        // 绑定事件
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveVotingItemConfig(itemId);
        });

        document.getElementById('cancelConfigVotingItemBtn').addEventListener('click', () => {
            this.hideConfigureVotingItemForm();
        });

        // 插入表单
        const issueCard = document.getElementById('issueCard');
        issueCard.parentNode.insertBefore(configForm, issueCard.nextSibling);

        // 滚动到表单
        configForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    hideConfigureVotingItemForm(){
        const configForm = document.getElementById('configVotingItemForm');
        configForm.style.display = 'none';
    }

    updateRolesDefineDisplay(form) {
        // 基础条件：线下且正式成员以上
        let rolesDefine = '成为正式成员&&线下已7天';

        // 如果勾选了"以及其余的核心成员"
        if (form.include_core_members.checked) {
            rolesDefine += '&&核心成员';
        }

        // 更新显示
        form.roles_define_display.value = rolesDefine;
    }

    showAddOptionForm(itemId) {
        this.currentItemId = itemId; // 保存当前itemId

        const modal = document.getElementById('addOptionModal');
        const titleInput = document.getElementById('optionTitle');
        const contentInput = document.getElementById('optionContent');
        const cancelBtn = document.getElementById('cancelAddOption');
        const confirmBtn = document.getElementById('confirmAddOption');

        // 清空输入
        titleInput.value = '';
        contentInput.value = '';

        // 显示模态框
        modal.style.display = 'flex';

        // 绑定取消按钮
        cancelBtn.onclick = () => {
            modal.style.display = 'none';
        };

        // 绑定确认按钮
        confirmBtn.onclick = () => {
            const title = titleInput.value.trim();
            const content = contentInput.value.trim();

            this.addVoteOption(this.currentItemId, title, content);
            modal.style.display = 'none';
        };
    }

    showEditOptionForm(optionId, itemId) {
        // 找到对应的选项
        const item = this.votingItems.find(i => i.id === itemId);
        if (!item || !item.options) return;

        const option = item.options.find(o => o.id === optionId);
        if (!option) return;

        this.currentOptionId = optionId;
        this.currentItemId = itemId;

        const modal = document.getElementById('editOptionModal');
        const titleInput = document.getElementById('editOptionTitle');
        const contentInput = document.getElementById('editOptionContent');
        const cancelBtn = document.getElementById('cancelEditOption');
        const confirmBtn = document.getElementById('confirmEditOption');

        // 设置当前值
        titleInput.value = option.title || '';
        contentInput.value = option.content || '';

        // 显示模态框
        modal.style.display = 'flex';

        // 绑定取消按钮
        cancelBtn.onclick = () => {
            modal.style.display = 'none';
        };

        // 绑定确认按钮
        confirmBtn.onclick = () => {
            const title = titleInput.value.trim();
            const content = contentInput.value.trim();

            this.updateVoteOption(this.currentItemId, this.currentOptionId, title, content);
            modal.style.display = 'none';
        };
    }

    showEditProposalForm(proposalId, itemId) {
        // 找到对应的方案
        const item = this.votingItems.find(i => i.id === itemId);
        if (!item || !item.proposals) return;

        const proposal = item.proposals.find(p => p.id === proposalId);
        if (!proposal) return;

        const newTitle = prompt('编辑方案标题：', proposal.title);
        if (!newTitle || newTitle.trim() === '') return;

        const newContent = prompt('编辑方案内容（可选）：', proposal.content) || '';

        this.updateVotingProposal(itemId, proposalId, newTitle.trim(), newContent.trim());
    }

    // ====================================================
    // 1.6 工具方法
    // ====================================================
    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    canUserVote(item) {
        // 检查用户是否有投票权限
        if (!this.currentUser) return false;

        // 检查票权范围
        if (!this.checkVotingRights(item)) return false;

        // 检查是否在投票时间范围内
        if (item.config && item.config.deadline_at) {
            const deadline = new Date(item.config.deadline_at);
            const now = new Date();
            if (now > deadline) return false;
        }

        return true;
    }

    checkVotingRights(item) {
        // 检查用户的票权范围
        if (!item.config || !item.config.roles_define) {
            return true; // 如果没有定义票权范围，默认允许
        }

        const rolesDefine = item.config.roles_define.trim();
        if (!rolesDefine) {
            return true; // 空字符串也默认允许
        }

        // 解析票权条件
        const conditions = rolesDefine.split('&&').map(cond => cond.trim());
        const containsCoreMember = conditions.includes('核心成员');

        if (containsCoreMember) {
            // 条件：成员权限是核心成员 或 成员权限是正式成员且成员状态是线下
            return this.currentUser.role === '核心成员' ||
                   (this.currentUser.role === '正式成员' && this.currentUser.status === '线下');
        } else {
            // 条件：成员权限是核心成员或正式成员 且 成员状态是线下
            const hasFormalMember = conditions.includes('成为正式成员');
            const hasOffline = conditions.includes('线下已7天');

            if (hasFormalMember && hasOffline) {
                return (this.currentUser.role === '核心成员' || this.currentUser.role === '正式成员') &&
                       this.currentUser.status === '线下';
            } else if (hasFormalMember) {
                return this.currentUser.role === '核心成员' || this.currentUser.role === '正式成员';
            } else if (hasOffline) {
                return this.currentUser.status === '线下';
            } else {
                return true;
            }
        }
    }

    checkCondition(condition) {
        // 检查单个条件
        switch (condition) {
            case '成为正式成员':
                // 成员权限需要是'正式成员'或'核心成员'
                return this.currentUser.role === '正式成员' || this.currentUser.role === '核心成员';

            case '线下已7天':
                // 成员状态需要是'线下'
                // 这里需要检查成员状态，暂时假设用户对象有status字段
                return this.currentUser.status === '线下';

            case '核心成员':
                // 成员权限需要是'核心成员'
                return this.currentUser.role === '核心成员';

            default:
                // 未知条件，默认通过
                console.warn('未知的票权条件:', condition);
                return true;
        }
    }

    // 前端版本的calculateEligibleVoters - 需要用户列表参数
    // 注意：前端无法直接访问所有用户数据，这个函数用于演示或特殊场景
    calculateEligibleVotersFrontend(rolesDefine, allUsers) {
        if (!rolesDefine || rolesDefine.trim() === '') {
            // 如果没有定义票权范围，默认所有用户都有票权
            return allUsers ? allUsers.length : 0;
        }

        // 解析票权条件
        const conditions = rolesDefine.split('&&').map(cond => cond.trim());
        const containsCoreMember = conditions.includes('核心成员');

        let eligibleCount = 0;
        for (const user of allUsers) {
            let userEligible = false;

            if (containsCoreMember) {
                // 条件：成员权限是核心成员 或 成员权限是正式成员且成员状态是线下
                userEligible = user.role === '核心成员' ||
                               (user.role === '正式成员' && user.status === '线下');
            } else {
                // 条件：成员权限是核心成员或正式成员 且 成员状态是线下
                const hasFormalMember = conditions.includes('成为正式成员');
                const hasOffline = conditions.includes('线下已7天');

                if (hasFormalMember && hasOffline) {
                    userEligible = (user.role === '核心成员' || user.role === '正式成员') &&
                                   user.status === '线下';
                } else if (hasFormalMember) {
                    userEligible = user.role === '核心成员' || user.role === '正式成员';
                } else if (hasOffline) {
                    userEligible = user.status === '线下';
                } else {
                    userEligible = true;
                }
            }

            if (userEligible) {
                eligibleCount++;
            }
        }

        return eligibleCount;
    }

    checkConditionForUser(condition, user) {
        // 检查单个条件（用于任意用户）
        switch (condition) {
            case '成为正式成员':
                return user.role === '正式成员' || user.role === '核心成员';

            case '线下已7天':
                return user.status === '线下';

            default:
                console.warn('未知的票权条件:', condition);
                return true;
        }
    }

    hasUserVoted(itemId) {
        const item = this.votingItems.find(i => i.id === itemId);
        if (!item) return false;

        // 对于multi_unlimited类型，如果用户有任何投票记录就算已投票
        if (item.type === 'multi_unlimited') {
            return item.userVoted && item.userVote && item.userVote.length > 0;
        }

        return item.userVoted || false;
    }

    canShowVoteResults(item) {
        // 检查是否可以显示投票结果
        if (!item.config) return false;

        const visibility = item.config.counts_visible_time;
        const now = new Date();

        switch (visibility) {
            case 'always':
                return true;
            case 'after_vote':
                // 如果用户已投票或投票已完成，则显示
                return this.hasUserVoted(item.id) || ['judge', 'passed', 'failed', 'deferred'].includes(item.status);
            case 'after_deadline':
                // 如果已过截止时间或投票已完成，则显示
                if (item.config.deadline_at) {
                    const deadline = new Date(item.config.deadline_at);
                    return now > deadline || ['judge', 'passed', 'failed', 'deferred'].includes(item.status);
                }
                return ['judge', 'passed', 'failed', 'deferred'].includes(item.status);
            case 'never':
            default:
                return false;
        }
    }

    showEligibleVotersModal(itemId) {
        const item = this.votingItems.find(i => i.id === itemId);
        if (!item || !item.eligible_users) return;

        const modal = document.getElementById('eligibleVotersModal');
        const listContainer = document.getElementById('eligibleVotersList');
        const closeBtn = document.getElementById('closeEligibleVotersBtn');

        // 清空现有内容
        listContainer.innerHTML = '';

        // 填充票权人列表
        item.eligible_users.forEach(user => {
            const name = user.nickname || user.name || user.username || '未知用户';
            const role = user.role || '';
            const status = user.status || '';
            let displayText = name;
            if (role || (status && status !== 'null')) {
                displayText += ' (';
                if (role) displayText += role;
                if (status && status !== 'null') displayText += role ? `, ${status}` : status;
                displayText += ')';
            }

            const userDiv = document.createElement('div');
            userDiv.style.cssText = 'padding: 8px 12px; margin: 4px 0; border: 1px solid #ddd; border-radius: 4px; background: #f9f9f9;';
            userDiv.textContent = this.escapeHtml(displayText);
            listContainer.appendChild(userDiv);
        });

        // 绑定关闭按钮事件
        closeBtn.onclick = () => {
            modal.style.display = 'none';
        };

        // 显示模态框
        modal.style.display = 'flex';

        // 点击模态框背景关闭
        modal.onclick = (e) => {
            if (e.target === modal) {
                modal.style.display = 'none';
            }
        };
    }
}

// ====================================================
// 辅助函数
// ====================================================

// 全局函数用于创建VoteUtil实例
function createVoteUtil(issueId, currentUser) {
    return new VoteUtil(issueId, currentUser);
}