/**
 * 文件名: issue-detail.js
 * 功能: 议题详情页面逻辑
 * 依赖: 需与对应的HTML模板配合使用
 * 
 * 代码结构:
 * 1. IssueDetailPage 类 - 主控制器
 *   1.1 构造函数与初始化
 *   1.2 数据加载模块
 *   1.3 渲染模块
 *   1.4 事件处理模块
 *   1.5 业务逻辑模块
 * 2. 页面初始化
 */

// ====================================================
// 模块1: IssueDetailPage 类 - 主控制器
// ====================================================
class IssueDetailPage {
    constructor() {
        this.currentUser = null;
        this.issueId = null;
        this.issue = null;
        this.opinions = []; // 确保始终是数组
        this.userVote = null;
        this.readUsers = []; // 已读人员列表
        this.markButtonsComponent = null; // 标记按钮组件
        this.opinionUsers = []; // 已确定意见的人员列表
        this.voteUtil = null; // 投票工具实例
        this.opinionUtil = null; // 意见工具实例
        this.init();
    }

    // ====================================================
    // 1.1 初始化模块
    // ====================================================
    async init() {
        try {
            // 步骤1: 获取议题ID
            const urlParams = new URLSearchParams(window.location.search);
            this.issueId = parseInt(urlParams.get('id'));

            if (!this.issueId) {
                showError('无效的议题ID');
                window.location.href = 'issues.html';
                return;
            }

            // 步骤2: 检查登录状态
            this.currentUser = await getCurrentUser();

            // 步骤3: 初始化投票工具
            this.voteUtil = createVoteUtil(this.issueId, this.currentUser);

            // 步骤4: 初始化意见工具
            this.opinionUtil = createOpinionUtil(this.issueId, this.currentUser, this.issue, () => this.loadIssueDetail());

            // 步骤5: 绑定事件处理器
            this.bindEvents();

            // 步骤4: 加载议题详情
            await this.loadIssueDetail();

        } catch (error) {
            if (error.message === '未登录') {
                window.location.href = '/static/auth.html';
            } else {
                showError('初始化失败：' + error.message);
            }
        }
    }

    // ====================================================
    // 1.2 事件绑定模块
    // ====================================================
    bindEvents() {
        // 导航按钮事件
        this.bindNavigationEvents();

        // 意见表单事件
        this.opinionUtil.bindOpinionFormEvents();

        // 投票按钮事件
        this.bindVotingEvents();

        // 语音播报事件
        this.bindVoiceEvent();

        // 动态生成元素的事件委托
        this.bindEventDelegation();

        // 编辑意见相关事件
        this.opinionUtil.bindOpinionEditEvents();


    }
    
    bindNavigationEvents() {
        // 返回按钮
        document.getElementById('backBtn').addEventListener('click', () => {
            window.location.href = '/static/issues.html';
        });

        // 编辑按钮
        document.getElementById('editBtn').addEventListener('click', () => {
            window.location.href = `/static/issue-edit.html?id=${this.issueId}`;
        });

        // 收藏按钮
        document.getElementById('favoriteBtn').addEventListener('click', () => {
            this.toggleFavorite();
        });



        // 删除按钮
        document.getElementById('deleteBtn').addEventListener('click', () => {
            this.deleteIssue();
        });
    }
    

    
    bindVotingEvents() {
        // 使用voteUtil绑定投票事件
        this.voteUtil.bindVotingEvents({
            vote: (voteType) => this.vote(voteType)
        });
    }
    
    bindVoiceEvent() {
        // 语音播报按钮
        document.getElementById('voiceBtn').addEventListener('click', () => {
            this.playVoice();
        });
    }
    
    bindEventDelegation() {
        // 表决相关事件委托（处理动态生成的元素）
        document.addEventListener('click', (e) => {
            this.voteUtil.handleVotingItemEvents(e);
            this.voteUtil.handleProposalEvents(e);
            this.handleReadButtonEvent(e);
        });

        // 投票表单事件
        this.bindVoteFormEvents();
    }

    bindVoteFormEvents() {
        // 设置voteUtil的渲染回调
        this.voteUtil.setRenderCallback(() => this.renderIssueDetail());

        // 使用voteUtil绑定投票表单事件
        this.voteUtil.bindVoteFormEvents({
            handleVoteSubmit: (form) => this.voteUtil.handleVoteSubmit(form, {
                loadVotingItems: () => this.voteUtil.loadVotingItems(),
                renderIssueDetail: () => this.renderIssueDetail()
            })
        });
    }




    

    
    handleReadButtonEvent(e) {
        const target = e.target;

        if (target.id === 'markReadBtn') {
            this.markAsRead();
        }
    }

    // ====================================================
    // 1.3 数据加载模块
    // ====================================================
    async loadIssueDetail() {
        try {
            const data = await loadIssueDetail(this.issueId);
            this.issue = data.issue;
            this.opinions = Array.isArray(data.opinions) ? data.opinions : [];
            this.userVote = data.userVote;
            this.isRead = data.issue.is_read || false;

            // 设置意见数据到opinionUtil
            this.opinionUtil.setOpinions(this.opinions);
            this.opinionUtil.setIssue(this.issue);

            // 加载表决项
            await this.voteUtil.loadVotingItems();

            // 加载进程数据
            await this.loadProgressData();

            // 渲染所有组件
            this.renderAllComponents();

        } catch (error) {
            // 即使加载失败，也要确保opinions是一个数组
            this.opinions = this.opinions || [];
            showError('加载议题详情失败：' + error.message);
        }
    }



    async loadProgressData() {
        try {
            // 加载已读人员
            const readResponse = await apiGet(`/api/issues/${this.issueId}/read-users`);
            if (readResponse.ok) {
                this.readUsers = Array.isArray(readResponse.users) ? readResponse.users : [];
            } else {
                this.readUsers = [];
            }

            // 从意见中提取已确定意见的人员
            const opinionUserMap = new Map();
            this.opinions.forEach(opinion => {
                if (!opinionUserMap.has(opinion.user_id)) {
                    opinionUserMap.set(opinion.user_id, opinion.author);
                }
            });
            this.opinionUsers = Array.from(opinionUserMap, ([id, name]) => ({ id, name }));

            // 加载新的人员列表
            await this.loadNewUserLists();

        } catch (error) {
            console.error('加载进程数据失败:', error);
            this.readUsers = [];
            this.opinionUsers = [];
        }
    }

    async loadNewUserLists() {
        // 标记功能已完全迁移至新的IssueMarkButtons组件
        // 不需要手动管理标记相关的用户列表
    }

    // ====================================================
    // 1.4 渲染模块
    // ====================================================
    renderAllComponents() {
        this.renderIssueDetail();
        this.renderIssueProgress();
        this.renderIssueMarks();
        this.opinionUtil.renderOpinions();
        this.updateVoteButtons();
        this.updateFavoriteButton();
        this.updateDeleteButton();
    }

    /**
     * 渲染议题标记组件
     */
    renderIssueMarks() {
        const marksContainer = document.getElementById('issueMarksContainer');
        if (!marksContainer) return;

        // 如果组件不存在，创建它
        if (!this.markButtonsComponent) {
            this.markButtonsComponent = createIssueMarkButtons(marksContainer, this.issueId);
        }
    }

    /**
     * 渲染议题详细信息
     * 包括：标题、状态、基本信息、内容、表决流程等
     */
    renderIssueDetail() {
        const issueCard = document.getElementById('issueCard');
        const emergencyBadge = this.issue.is_emergency ? '<span class="badge emergency">紧急</span>' : '';
        const statusBadge = getStatusBadge(this.issue.status);

        issueCard.innerHTML = `
            <!-- 标题和状态区域 -->
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px">
                <h2 style="margin:0;flex:1">${this.issue.title}</h2>
                <div style="display:flex;gap:4px;margin-left:12px">
                    ${emergencyBadge}
                    ${statusBadge}
                </div>
            </div>

            <!-- 已读按钮 -->
            <div style="margin-bottom:16px">
                <button id="markReadBtn" class="btn primary small" ${this.isRead ? 'disabled' : ''}>
                    ${this.isRead ? '已读' : '标记已读'}
                </button>
            </div>

            <!-- 基本信息网格 -->
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:16px">
                <div><strong>议题类型:</strong> ${this.issue.type}</div>
                <div><strong>提议人:</strong> ${this.issue.proposer_name}</div>
                <div><strong>提交人:</strong> ${this.issue.submitter_name}</div>
                <div><strong>期望表决日期:</strong> ${this.issue.voting_date.slice(0,10)}</div>
                <div><strong>创建时间:</strong> ${formatDateTime(this.issue.created_at)}</div>
            </div>

            <!-- 提交对象 -->
            <div style="margin-bottom:16px">
                <strong>提交对象:</strong> ${this.getSubmissionTargetsText()}
            </div>

            <!-- 议题详情内容 -->
            <div style="border-top:1px solid #eee;padding-top:16px">
                ${this.renderIssueContent()}
                ${this.voteUtil.renderVotingProposals(this.canEditIssue())}
            </div>
        `;
    }

    /**
     * 渲染议题进程显示区域
     */
    renderIssueProgress() {
        const progressCard = document.getElementById('issueProgressCard');

        let readUsersHtml = '<em>暂无</em>';
        if (this.readUsers.length > 0) {
            readUsersHtml = this.readUsers.map(user => `<span class="badge">${user.name}</span>`).join(' ');
        }

        let opinionUsersHtml = '<em>暂无</em>';
        if (this.opinionUsers.length > 0) {
            opinionUsersHtml = this.opinionUsers.map(user => `<span class="badge">${user.name}</span>`).join(' ');
        }

        progressCard.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                <h3 style="margin:0">议题进程</h3>
                <button id="manageProgressBtn" class="btn small">管理</button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;">
                <div>
                    <strong>已读人员 (${this.readUsers.length}):</strong><br>
                    <div style="margin-top:8px">${readUsersHtml}</div>
                </div>
                <div>
                    <strong>已确定意见人员 (${this.opinionUsers.length}):</strong><br>
                    <div style="margin-top:8px">${opinionUsersHtml}</div>
                </div>
            </div>
        `;

        // 绑定管理按钮事件
        document.getElementById('manageProgressBtn').addEventListener('click', () => {
            this.showProgressManager();
        });
    }

    // 渲染议题内容
    renderIssueContent() {
        let content = ``;
        // 议题简介（如果有）
        if (this.issue.content) {
            content += `
                <h4 style="margin-top:24px">议题简介</h4>
                <div style="margin-top: 8px; padding: 12px; border: 1px solid #ddd; border-radius: 4px; white-space: pre-wrap; background: #f8f9fa;">${this.issue.content}</div>
            `;
        }

        // 事实材料（如果有）
        if (this.issue.facts_materials) {
            content += `
                <h4 style="margin-top:24px">提出问题</h4>
                <div style="margin-top: 8px; padding: 12px; border: 1px solid #ddd; border-radius: 4px; white-space: pre-wrap; background: #f8f9fa;">${this.issue.facts_materials}</div>
            `;
        }

        // 观点分析（如果有）
        if (this.issue.opinion_analysis) {
            content += `
                <h4 style="margin-top:24px">分析问题</h4>
                <div style="margin-top: 8px; padding: 12px; border: 1px solid #ddd; border-radius: 4px; white-space: pre-wrap; background: #f8f9fa;">${this.issue.opinion_analysis}</div>
            `;
        }

        // 表决流程（如果有）
        if (this.issue.voting_proposal) {
            content += `
                <h4 style="margin-top:24px">解决问题</h4>
                <div style="margin-top: 8px; padding: 12px; border: 1px solid #ddd; border-radius: 4px; white-space: pre-wrap; background: #f8f9fa;">${this.issue.voting_proposal}</div>
            `;
        }

        return content;
    }

    // ====================================================
    // 1.5 业务逻辑模块
    // ====================================================

    // ------------------ 投票管理 ------------------
    updateVoteButtons() {
        this.voteUtil.updateVoteButtons(this.userVote);
    }

    async vote(voteType) {
        try {
            await vote(this.issueId, voteType);
            showSuccess('投票成功');
            this.userVote = voteType;
            this.updateVoteButtons();
        } catch (error) {
            showError('投票失败：' + error.message);
        }
    }

    // ------------------ 编辑与删除 ------------------
    updateDeleteButton() {
        const deleteBtn = document.getElementById('deleteBtn');
        const editBtn = document.getElementById('editBtn');

        // 删除按钮：只有提议人且议题状态为"征求意见中"时显示
        deleteBtn.style.display = this.canDeleteIssue() ? 'inline-block' : 'none';
        
        // 编辑按钮：只有提交人且议题状态为"征求意见中"时显示
        editBtn.style.display = this.canEditIssue() ? 'inline-block' : 'none';
    }
    
    canDeleteIssue() {
        return this.currentUser && 
               this.issue && 
               this.currentUser.id === this.issue.proposer_id && 
               this.issue.status === '征求意见中';
    }
    
    canEditIssue() {
        return this.currentUser && 
               this.issue && 
               this.currentUser.id === this.issue.submitter_id && 
               this.issue.status === '征求意见中';
    }
    


    // ------------------ 其他功能 ------------------
    updateFavoriteButton() {
        const favoriteBtn = document.getElementById('favoriteBtn');
        favoriteBtn.textContent = '⭐ 关注'; // 可以根据实际状态调整
    }

    async toggleFavorite() {
        const favoriteBtn = document.getElementById('favoriteBtn');
        const isFavorite = favoriteBtn.textContent.includes('★');

        try {
            await toggleFavorite(this.issueId, !isFavorite);
            favoriteBtn.textContent = isFavorite ? '⭐ 关注' : '★ 已关注';
            showSuccess(isFavorite ? '已取消关注' : '已关注');
        } catch (error) {
            showError('操作失败：' + error.message);
        }
    }

    async markAsRead() {
        try {
            const response = await apiPost(`/api/issues/${this.issueId}/read`);
            if (response.ok) {
                this.isRead = true;
                const markReadBtn = document.getElementById('markReadBtn');
                markReadBtn.disabled = true;
                markReadBtn.textContent = '已读';
                showSuccess('已标记为已读');

                // 重新加载进程数据并更新UI
                await this.loadProgressData();
                this.renderIssueProgress();
            } else {
                showError(response.error || '标记已读失败');
            }
        } catch (error) {
            showError('标记已读失败：' + error.message);
        }
    }

    playVoice() {
        const text = `${this.issue.title}。${this.issue.content}`;

        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'zh-CN';
            
            // 获取中文语音
            const voices = speechSynthesis.getVoices();
            const chineseVoice = voices.find(voice => voice.lang.startsWith('zh'));
            if (chineseVoice) utterance.voice = chineseVoice;

            speechSynthesis.speak(utterance);
        } else {
            showError('您的浏览器不支持语音播报功能');
        }
    }

    // ====================================================
    // 工具方法
    // ====================================================
    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }



    getSubmissionTargetsText() {
        // 这里可能需要解析JSON格式的提交对象
        return this.issue.submission_targets;
    }

    async showProgressManager() {
        const modal = document.getElementById('progressManagerModal');
        modal.style.display = 'block';

        // 加载用户列表
        try {
            const users = await loadUsersMap();
            const userSelects = [
                'readUserSelect', 'opinionUserSelect'
            ];

            userSelects.forEach(selectId => {
                const select = document.getElementById(selectId);
                select.innerHTML = '<option value="">选择人员...</option>';

                Object.keys(users).forEach(wechatId => {
                    const option = document.createElement('option');
                    option.value = users[wechatId].nickname;
                    option.textContent = users[wechatId].nickname;
                    select.appendChild(option);
                });
            });

            // 绑定事件
            document.getElementById('addReadUserBtn').addEventListener('click', () => {
                this.addManualReadUser();
            });

            document.getElementById('addOpinionUserBtn').addEventListener('click', () => {
                this.addManualOpinionUser();
            });

            document.getElementById('closeProgressManagerBtn').addEventListener('click', () => {
                modal.style.display = 'none';
            });

        } catch (error) {
            showError('加载用户列表失败：' + error.message);
        }
    }

    async addManualReadUser() {
        const select = document.getElementById('readUserSelect');
        const userName = select.value;

        if (!userName) {
            showError('请选择要添加的人员');
            return;
        }

        try {
            const response = await apiPost(`/api/issues/${this.issueId}/manual-read`, { user_name: userName });
            if (response.ok) {
                showSuccess('已读人员添加成功');
                select.value = '';
                await this.loadProgressData();
                this.renderIssueProgress();
            } else {
                showError(response.error || '添加失败');
            }
        } catch (error) {
            showError('添加已读人员失败：' + error.message);
        }
    }

    async addManualOpinionUser() {
        const select = document.getElementById('opinionUserSelect');
        const userName = select.value;

        if (!userName) {
            showError('请选择要添加的人员');
            return;
        }

        try {
            const response = await apiPost(`/api/issues/${this.issueId}/manual-opinion`, { user_name: userName });
            if (response.ok) {
                showSuccess('意见确定人员添加成功');
                select.value = '';
                // 重新加载完整议题详情以刷新意见列表
                await this.loadIssueDetail();
            } else {
                showError(response.error || '添加失败');
            }
        } catch (error) {
            showError('添加意见确定人员失败：' + error.message);
        }
    }

    // 旧的标记系统函数已被新的issue_marks API替代

    // ------------------ 删除议题 ------------------
    async deleteIssue() {
        if (!confirm('确定要删除这个议题吗？删除后将无法恢复，包括所有相关的意见、投票和收藏记录。')) {
            return;
        }

        try {
            const response = await apiDelete(`/api/issues/${this.issueId}`);
            if (response.ok) {
                showSuccess('议题删除成功');
                window.location.href = '/static/issues.html';
            } else {
                showError(response.error || '删除失败');
            }
        } catch (error) {
            showError('删除议题失败：' + error.message);
        }
    }




}

// ====================================================
// 模块2: 页面初始化
// ====================================================
document.addEventListener('DOMContentLoaded', () => {
    window.IssueDetailPage = new IssueDetailPage();
});