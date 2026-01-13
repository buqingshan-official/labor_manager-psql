// 议题编辑页面逻辑

class IssueEditPage {
    constructor() {
        this.currentUser = null;
        this.users = [];
        this.selectedFiles = [];
        this.templates = {};
        this.votingProposals = [{ title: '', content: '' }]; // 至少一个方案
        this.issueId = null;
        this.isEditMode = false;

        this.init();
    }

    async init() {
        try {
            // 获取URL参数，检查是否为编辑模式
            const urlParams = new URLSearchParams(window.location.search);
            this.issueId = parseInt(urlParams.get('id'));
            this.isEditMode = !isNaN(this.issueId) && this.issueId > 0;

            // 检查登录状态
            this.currentUser = await getCurrentUser();
            //this.renderUserInfo();

            // 设置页面模式
            this.setupPageMode();

            // 加载用户列表
            await this.loadUsers();

            // 加载模板
            this.loadTemplates();

            // 绑定事件
            this.bindEvents();

            if (this.isEditMode) {
                // 编辑模式：加载现有数据
                await this.loadIssueData();
            } else {
                // 创建模式：设置默认值
                this.setDefaults();
                // 渲染表决方案列表
                this.renderVotingProposals();
            }

        } catch (error) {
            if (error.message === '未登录') {
                window.location.href = '/static/auth.html';
            } else {
                showError('初始化失败：' + error.message);
            }
        }
    }

    setupPageMode() {
        const pageTitle = document.getElementById('pageTitle');
        const submitBtn = document.getElementById('submitBtn');

        if (this.isEditMode) {
            pageTitle.textContent = '编辑议题';
            submitBtn.textContent = '保存修改';
        } else {
            pageTitle.textContent = '发布议题';
            submitBtn.textContent = '发布议题';
        }
    }

    bindEvents() {
        // 返回按钮
        const backBtn = document.getElementById('backBtn');
        backBtn.addEventListener('click', () => {
            if (confirm('确定要返回吗？未保存的内容将丢失。')) {
                window.location.href = '/static/issues.html';
            }
        });

        // 表单提交
        const issueForm = document.getElementById('issueForm');
        issueForm.addEventListener('submit', (e) => {
            e.preventDefault();
            if (this.isEditMode) {
                this.updateIssue();
            } else {
                this.submitIssue();
            }
        });

        // 取消按钮
        const cancelBtn = document.getElementById('cancelBtn');
        cancelBtn.addEventListener('click', () => {
            if (confirm('确定要取消吗？')) {
                if (this.isEditMode) {
                    window.location.href = '/static/issue-detail.html?id=' + this.issueId;
                } else {
                    window.location.href = '/static/issues.html';
                }
            }
        });

        // 预览按钮
        const previewBtn = document.getElementById('previewBtn');
        previewBtn.addEventListener('click', () => {
            this.previewIssue();
        });

        // 文件上传
        const fileInput = document.getElementById('fileInput');
        fileInput.addEventListener('change', (e) => {
            this.handleFileSelect(e.target.files);
        });

        // 提交对象选择
        document.querySelectorAll('input[name="submission_target_type"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                this.updateSubmissionTargetUI(e.target.value);
            });
        });

        // 模板按钮
        document.querySelectorAll('.template-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const templateType = e.target.dataset.template;
                this.applyTemplate(templateType);
            });
        });

        // 添加表决方案按钮
        /*
        const addProposalBtn = document.getElementById('addProposalBtn');
        addProposalBtn.addEventListener('click', () => {
            this.addVotingProposal();
        });
        */

        // 紧急会议复选框
        const emergencyCheckbox = document.querySelector('input[name="is_emergency"]');
        emergencyCheckbox.addEventListener('change', (e) => {
            this.updateEmergencyWarning(e.target.checked);
        });

        // 表决内容概述复选框
        const showVotingContentCheckbox = document.getElementById('showVotingContent');
        if (showVotingContentCheckbox) {
            showVotingContentCheckbox.addEventListener('change', (e) => {
                this.toggleVotingContentSection(e.target.checked);
            });
        }
    }

    async loadUsers() {
        try {
            this.users = await getUsers();
            this.renderUserSelectors();
        } catch (error) {
            showError('加载用户列表失败：' + error.message);
        }
    }

    async loadIssueData() {
        try {
            const response = await apiGet(`/api/issues/${this.issueId}`);
            if (!response.ok) {
                throw new Error(response.error || '加载议题失败');
            }

            const issue = response.issue;

            // 权限检查：只有提交人可以编辑
            if (issue.submitter_id !== this.currentUser.id) {
                showError('您没有权限编辑此议题');
                window.location.href = '/static/issue-detail.html?id=' + this.issueId;
                return;
            }

            // 状态检查：只有"征求意见中"的议题可以编辑
            if (issue.status !== '征求意见中') {
                showError('只有征求意见中的议题可以编辑');
                window.location.href = '/static/issue-detail.html?id=' + this.issueId;
                return;
            }

            // 填充表单数据
            this.fillFormData(issue);

            // 加载表决方案
            await this.loadVotingProposalsData();

            // 渲染表决方案列表
            this.renderVotingProposals();

        } catch (error) {
            showError('加载议题数据失败：' + error.message);
        }
    }

    fillFormData(issue) {
        document.querySelector('input[name="title"]').value = issue.title || '';
        document.querySelector('input[name="is_emergency"]').checked = issue.is_emergency || false;
        document.querySelector('select[name="type"]').value = issue.type || '';
        document.querySelector('textarea[name="content"]').value = issue.content || '';

        // 处理表决内容概述
        const votingProposal = issue.voting_proposal || '';
        if (votingProposal.trim()) {
            const showVotingContentCheckbox = document.getElementById('showVotingContent');
            const votingContentTextarea = document.querySelector('textarea[name="voting_proposal"]');
            if (showVotingContentCheckbox) {
                showVotingContentCheckbox.checked = true;
                this.toggleVotingContentSection(true);
            }
            if (votingContentTextarea) {
                votingContentTextarea.value = votingProposal;
            }
        }

        document.querySelector('textarea[name="opinion_analysis"]').value = issue.opinion_analysis || '';
        document.querySelector('textarea[name="facts_materials"]').value = issue.facts_materials || '';

        // 设置提议人选择
        const proposerSelect = document.querySelector('select[name="proposer_id"]');
        if (proposerSelect) {
            proposerSelect.value = issue.proposer_id || '';
        }

        // 设置代议人选择
        const deputySelect = document.querySelector('select[name="deputy_id"]');
        if (deputySelect) {
            deputySelect.value = issue.deputy_id || '';
        }

        // 设置期望表决日期
        document.querySelector('input[name="voting_date"]').value = issue.voting_date.slice(0,10) || '';

        // 设置提交对象
        this.setSubmissionTargets(issue.submission_targets);
    }

    setSubmissionTargets(submissionTargets) {
        try {
            const targets = JSON.parse(submissionTargets || '[]');

            if (targets.includes('全体成员')) {
                document.querySelector('input[name="submission_target_type"][value="all"]').checked = true;
            } else if (targets.includes('东莞成员')) {
                document.querySelector('input[name="submission_target_type"][value="dongguan"]').checked = true;
            } else {
                document.querySelector('input[name="submission_target_type"][value="custom"]').checked = true;
                // 设置选中的成员（这里需要根据实际的用户ID设置）
                const memberSelect = document.getElementById('memberSelect');
                if (memberSelect && Array.isArray(targets)) {
                    targets.forEach(targetId => {
                        const option = memberSelect.querySelector(`option[value="${targetId}"]`);
                        if (option) {
                            option.selected = true;
                        }
                    });
                }
            }
        } catch (error) {
            // 解析失败时默认为全体成员
            document.querySelector('input[name="submission_target_type"][value="all"]').checked = true;
        }

        // 更新UI
        const targetType = document.querySelector('input[name="submission_target_type"]:checked').value;
        this.updateSubmissionTargetUI(targetType);
    }

    async loadVotingProposalsData() {
        try {
            const response = await apiGet(`/api/issues/${this.issueId}/vote-items`);
            if (response.ok) {
                const proposals = response.proposals || [];
                if (proposals.length > 0) {
                    this.votingProposals = proposals.map(p => ({
                        title: p.title || '',
                        content: p.content || ''
                    }));
                } else {
                    this.votingProposals = [{ title: '', content: '' }];
                }
            } else {
                this.votingProposals = [{ title: '', content: '' }];
            }
        } catch (error) {
            console.error('加载表决方案失败:', error);
            this.votingProposals = [{ title: '', content: '' }];
        }
    }

    loadTemplates() {
        const templatesDiv = document.getElementById('templates');
        this.templates = {
            fact: templatesDiv.querySelector('#factTemplate').textContent,
            analysis: templatesDiv.querySelector('#analysisTemplate').textContent,
            solution: templatesDiv.querySelector('#solutionTemplate').textContent
        };
    }

    renderUserSelectors() {
        // 渲染提议人选择器
        const proposerSelect = document.querySelector('select[name="proposer_id"]');
        proposerSelect.innerHTML = '<option value="">请选择提议人</option>';

        this.users.forEach(user => {
            const option = document.createElement('option');
            option.value = user.id;
            option.textContent = user.nickname;
            // 默认选择当前用户（创建模式），或保持现有选择（编辑模式）
            if (!this.isEditMode && user.id === this.currentUser.id) {
                option.selected = true;
            }
            proposerSelect.appendChild(option);
        });

        // 渲染代议人选择器
        const deputySelect = document.querySelector('select[name="deputy_id"]');
        deputySelect.innerHTML = '<option value="">无</option>';

        this.users.forEach(user => {
            if (user.id !== this.currentUser.id) {
                const option = document.createElement('option');
                option.value = user.id;
                option.textContent = user.nickname;
                deputySelect.appendChild(option);
            }
        });

        // 渲染成员选择器
        const memberSelect = document.getElementById('memberSelect');
        memberSelect.innerHTML = '';

        this.users.forEach(user => {
            const option = document.createElement('option');
            option.value = user.id;
            option.textContent = user.nickname;
            memberSelect.appendChild(option);
        });
    }

    setDefaults() {
        // 设置期望表决日期默认为明天
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const dateStr = tomorrow.toISOString().split('T')[0];
        document.querySelector('input[name="voting_date"]').value = dateStr;

        // 默认提交对象为全体成员
        document.querySelector('input[name="submission_target_type"][value="all"]').checked = true;

        // 默认议题类型为重要事件
        document.querySelector('select[name="type"]').value = '重要事件';
    }

    updateSubmissionTargetUI(targetType) {
        const memberSelector = document.getElementById('memberSelector');

        if (targetType === 'custom') {
            memberSelector.style.display = 'block';
        } else {
            memberSelector.style.display = 'none';
        }
    }

    handleFileSelect(files) {
        this.selectedFiles = Array.from(files);
        this.renderFileList();
    }

    renderFileList() {
        const fileList = document.getElementById('fileList');
        fileList.innerHTML = '';

        if (this.selectedFiles.length === 0) {
            fileList.innerHTML = '<div style="color:#666">暂无选择的文件</div>';
            return;
        }

        this.selectedFiles.forEach((file, index) => {
            const fileDiv = document.createElement('div');
            fileDiv.style.cssText = `
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 8px;
                border: 1px solid #ddd;
                border-radius: 4px;
                margin-bottom: 4px;
            `;

            const fileIcon = this.getFileIcon(file.type);
            const fileSize = this.formatFileSize(file.size);

            fileDiv.innerHTML = `
                <span>${fileIcon}</span>
                <span style="flex:1">${file.name}</span>
                <span style="color:#666">${fileSize}</span>
                <button type="button" class="btn small remove-file" data-index="${index}">删除</button>
            `;

            fileList.appendChild(fileDiv);
        });

        // 绑定删除按钮事件
        document.querySelectorAll('.remove-file').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.dataset.index);
                this.removeFile(index);
            });
        });
    }

    getFileIcon(mimeType) {
        if (mimeType.startsWith('image/')) return '🖼️';
        if (mimeType.startsWith('video/')) return '🎥';
        if (mimeType.startsWith('audio/')) return '🎵';
        if (mimeType.includes('pdf')) return '📄';
        if (mimeType.includes('word') || mimeType.includes('document')) return '📝';
        if (mimeType.includes('sheet') || mimeType.includes('excel')) return '📊';
        if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) return '📋';
        return '📎';
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    removeFile(index) {
        this.selectedFiles.splice(index, 1);
        this.renderFileList();
    }

    applyTemplate(templateType) {
        const contentTextarea = document.querySelector('textarea[name="content"]');
        const currentContent = contentTextarea.value.trim();

        if (currentContent && !confirm('应用模板将覆盖当前内容，确定要继续吗？')) {
            return;
        }

        contentTextarea.value = this.templates[templateType];
    }

    updateEmergencyWarning(isEmergency) {
        // 可以添加紧急会议的额外提示
        if (isEmergency) {
            showSuccess('紧急会议将触发语音播报通知');
        }
    }

    toggleVotingContentSection(show) {
        const section = document.getElementById('votingContentSection');
        if (section) {
            section.style.display = show ? 'block' : 'none';
        }
    }

    previewIssue() {
        const form = document.getElementById('issueForm');
        const formData = new FormData(form);

        const proposerId = parseInt(formData.get('proposer_id'));
        const proposer = this.users.find(u => u.id === proposerId);

        const previewData = {
            title: formData.get('title'),
            is_emergency: form.querySelector('input[name="is_emergency"]').checked,
            type: formData.get('type'),
            proposer_name: proposer ? proposer.nickname : '未知',
            content: formData.get('content'),
            voting_proposal: formData.get('voting_proposal'),
            voting_proposals: this.votingProposals.filter(p => p.title.trim() && p.content.trim()),
            opinion_analysis: formData.get('opinion_analysis'),
            facts_materials: formData.get('facts_materials'),
            voting_date: formData.get('voting_date')
        };

        // 创建预览弹窗
        const previewModal = document.createElement('div');
        previewModal.style.cssText = `
            position: fixed;
            inset: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
        `;

        previewModal.innerHTML = `
            <div style="background: white; padding: 24px; border-radius: 8px; max-width: 600px; max-height: 80vh; overflow-y: auto;">
                <h3>议题预览</h3>
                <div style="margin: 16px 0;">
                    <strong>标题：</strong>${previewData.title}<br>
                    <strong>类型：</strong>${previewData.type}<br>
                    <strong>提议人：</strong>${previewData.proposer_name}<br>
                    <strong>紧急：</strong>${previewData.is_emergency ? '是' : '否'}<br>
                    <strong>期望表决日期：</strong>${previewData.voting_date.slice(0,10)}<br>
                    <strong>内容：</strong><br>
                    <div style="margin-top: 8px; padding: 12px; border: 1px solid #ddd; border-radius: 4px; white-space: pre-wrap;">${previewData.content}</div>

                    ${previewData.voting_proposal ? `
                    <strong style="margin-top: 16px; display: block;">表决方案：</strong><br>
                    <div style="margin-top: 8px; padding: 12px; border: 1px solid #ddd; border-radius: 4px; white-space: pre-wrap; background: #f8f9fa;">${previewData.voting_proposal}</div>
                    ` : ''}

                    ${previewData.opinion_analysis ? `
                    <strong style="margin-top: 16px; display: block;">观点分析：</strong><br>
                    <div style="margin-top: 8px; padding: 12px; border: 1px solid #ddd; border-radius: 4px; white-space: pre-wrap; background: #f8f9fa;">${previewData.opinion_analysis}</div>
                    ` : ''}

                    ${previewData.facts_materials ? `
                    <strong style="margin-top: 16px; display: block;">事实材料：</strong><br>
                    <div style="margin-top: 8px; padding: 12px; border: 1px solid #ddd; border-radius: 4px; white-space: pre-wrap; background: #f8f9fa;">${previewData.facts_materials}</div>
                    ` : ''}
                </div>
                <div style="text-align: right;">
                    <button id="closePreview" class="btn">关闭</button>
                </div>
            </div>
        `;

        document.body.appendChild(previewModal);

        document.getElementById('closePreview').addEventListener('click', () => {
            previewModal.remove();
        });
    }

    async submitIssue() {
        const form = document.getElementById('issueForm');
        const formData = new FormData(form);

        // 构建提交数据
        const issueData = {
            title: formData.get('title').trim(),
            is_emergency: form.querySelector('input[name="is_emergency"]').checked,
            type: formData.get('type'),
            content: formData.get('content').trim(),
            voting_proposal: formData.get('voting_proposal')?.trim() || '',
            proposer_id: parseInt(formData.get('proposer_id')),
            opinion_analysis: formData.get('opinion_analysis')?.trim() || '',
            facts_materials: formData.get('facts_materials')?.trim() || '',
            deputy_id: formData.get('deputy_id') || null,
            voting_date: formData.get('voting_date'),
            voting_proposals: this.votingProposals.filter(p => p.title.trim() && p.content.trim()) // 过滤掉空的方案
        };

        // 验证必填字段
        if (!issueData.title) {
            showError('请输入议题标题');
            return;
        }
        if (!issueData.type) {
            showError('请选择议题类型');
            return;
        }
        if (!issueData.proposer_id || isNaN(issueData.proposer_id)) {
            showError('请选择有效的提议人');
            return;
        }
        if (!issueData.content) {
            showError('请输入议题内容概述');
            return;
        }
        // 表决方案现在是可选的，不再验证必填
        if (!issueData.voting_date) {
            showError('请选择期望表决日期');
            return;
        }

        // 处理提交对象
        const targetType = form.querySelector('input[name="submission_target_type"]:checked').value;
        if (targetType === 'all') {
            issueData.submission_targets = JSON.stringify(['全体成员']);
        } else if (targetType === 'dongguan') {
            issueData.submission_targets = JSON.stringify(['东莞成员']);
        } else if (targetType === 'custom') {
            const selectedMembers = Array.from(document.getElementById('memberSelect').selectedOptions)
                .map(option => parseInt(option.value));
            if (selectedMembers.length === 0) {
                showError('请选择至少一个成员');
                return;
            }
            // 这里可以根据用户ID获取用户名，暂时使用ID数组
            issueData.submission_targets = JSON.stringify(selectedMembers);
        }

        try {
            const issueId = await createIssue(issueData);

            // 为每个表决方案调用API
            for (const proposal of issueData.voting_proposals) {
                await apiPost(`/api/issues/${issueId}/vote-items`, {
                    title: proposal.title,
                    content: proposal.content
                });
            }

            showSuccess('议题发布成功');

            // 跳转到议题详情页
            window.location.href = `/static/issue-detail.html?id=${issueId}`;

        } catch (error) {
            showError('发布议题失败：' + error.message);
        }
    }

    async updateIssue() {
        const form = document.getElementById('issueForm');
        const formData = new FormData(form);

        // 构建更新数据
        const issueData = {
            title: formData.get('title').trim(),
            type: formData.get('type'),
            content: formData.get('content').trim(),
            voting_date: formData.get('voting_date'),
            is_emergency: form.querySelector('input[name="is_emergency"]').checked,
            voting_proposal: formData.get('voting_proposal').trim() || '',
            proposer_id: parseInt(formData.get('proposer_id')),
            opinion_analysis: formData.get('opinion_analysis').trim() || null,
            facts_materials: formData.get('facts_materials').trim() || null,
            submission_targets: this.getSubmissionTargetsForUpdate(form)
        };

        // 验证必填字段
        if (!issueData.title) {
            showError('请输入议题标题');
            return;
        }
        if (!issueData.type) {
            showError('请选择议题类型');
            return;
        }
        if (!issueData.proposer_id || isNaN(issueData.proposer_id)) {
            showError('请选择有效的提议人');
            return;
        }
        if (!issueData.content) {
            showError('请输入议题内容概述');
            return;
        }
        if (!issueData.voting_date) {
            showError('请选择期望表决日期');
            return;
        }

        try {
            const response = await apiPut(`/api/issues/${this.issueId}`, issueData);
            if (response.ok) {
                // 更新表决方案
                await this.updateVotingProposals();

                showSuccess('议题更新成功');
                // 跳转回详情页
                setTimeout(() => {
                    window.location.href = '/static/issue-detail.html?id=' + this.issueId;
                }, 1000);
            } else {
                showError(response.error || '更新失败');
            }

        } catch (error) {
            showError('更新议题失败：' + error.message);
        }
    }

    getSubmissionTargetsForUpdate(form) {
        const targetType = form.querySelector('input[name="submission_target_type"]:checked').value;
        if (targetType === 'all') {
            return JSON.stringify(['全体成员']);
        } else if (targetType === 'dongguan') {
            return JSON.stringify(['东莞成员']);
        } else if (targetType === 'custom') {
            const selectedMembers = Array.from(document.getElementById('memberSelect').selectedOptions)
                .map(option => parseInt(option.value));
            return JSON.stringify(selectedMembers);
        }
        return JSON.stringify(['全体成员']);
    }

    async updateVotingProposals() {
        try {
            // 先删除现有的表决方案
            const existingResponse = await apiGet(`/api/issues/${this.issueId}/vote-items`);
            if (existingResponse.ok && existingResponse.proposals) {
                for (const proposal of existingResponse.proposals) {
                    await apiDelete(`/api/issues/${this.issueId}/vote-items/${proposal.id}`);
                }
            }

            // 添加新的表决方案
            const validProposals = this.votingProposals.filter(p => p.title.trim() && p.content.trim());
            for (const proposal of validProposals) {
                await apiPost(`/api/issues/${this.issueId}/vote-items`, {
                    title: proposal.title,
                    content: proposal.content
                });
            }
        } catch (error) {
            console.error('更新表决方案失败:', error);
            // 不阻止主流程，因为主要数据已经更新
        }
    }

    renderVotingProposals() {
        const proposalsList = document.getElementById('proposalsList');
        proposalsList.innerHTML = '';

        this.votingProposals.forEach((proposal, index) => {
            const proposalDiv = document.createElement('div');
            proposalDiv.className = 'proposal-item';
            proposalDiv.style.cssText = `
                border: 1px solid #ddd;
                border-radius: 8px;
                padding: 16px;
                margin-bottom: 12px;
                background: #f9f9f9;
            `;

            proposalDiv.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                    <h4 style="margin:0">表决方案 ${index + 1}</h4>
                    ${this.votingProposals.length > 1 ? `<button type="button" class="btn small danger remove-proposal" data-index="${index}">删除</button>` : ''}
                </div>
                <div style="margin-bottom:8px">
                    <input type="text" placeholder="方案标题" value="${proposal.title}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;margin-bottom:8px" data-index="${index}" data-field="title" />
                </div>
                <div>
                    <textarea placeholder="方案详细内容" rows="4" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px" data-index="${index}" data-field="content">${proposal.content}</textarea>
                </div>
            `;

            proposalsList.appendChild(proposalDiv);
        });

        // 绑定输入框变化事件
        proposalsList.addEventListener('input', (e) => {
            const index = parseInt(e.target.dataset.index);
            const field = e.target.dataset.field;
            if (index !== undefined && field) {
                this.votingProposals[index][field] = e.target.value;
            }
        });

        // 绑定删除按钮事件
        document.querySelectorAll('.remove-proposal').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.dataset.index);
                this.removeVotingProposal(index);
            });
        });
    }

    addVotingProposal() {
        this.votingProposals.push({ title: '', content: '' });
        this.renderVotingProposals();
    }

    removeVotingProposal(index) {
        if (this.votingProposals.length > 1) {
            this.votingProposals.splice(index, 1);
            this.renderVotingProposals();
        }
    }

    renderUserInfo() {
        const userInfoDiv = document.getElementById('userInfo');
        if (this.currentUser) {
            userInfoDiv.innerHTML = `<div>欢迎，${this.currentUser.nickname}</div>`;
        }
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    new IssueEditPage();
});