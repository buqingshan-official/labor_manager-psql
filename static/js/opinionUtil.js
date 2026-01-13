/**
 * 文件名: opinionUtil.js
 * 功能: 议题意见管理工具
 * 依赖: 需与对应的HTML模板配合使用
 */

/**
 * 意见管理工具类
 */
class OpinionUtil {
    constructor(issueId, currentUser, issue, loadIssueDetailCallback) {
        this.issueId = issueId;
        this.currentUser = currentUser;
        this.issue = issue;
        this.opinions = [];
        this.loadIssueDetailCallback = loadIssueDetailCallback;
    }

    /**
     * 设置意见数据
     */
    setOpinions(opinions) {
        this.opinions = Array.isArray(opinions) ? opinions : [];
    }

    /**
     * 设置议题数据
     */
    setIssue(issue) {
        this.issue = issue;
    }

    /**
     * 绑定意见表单事件
     */
    bindOpinionFormEvents() {
        const submitOpinionBtn = document.getElementById('submitOpinionBtn');
        const cancelOpinionBtn = document.getElementById('cancelOpinionBtn');
        const opinionForm = document.getElementById('opinionFormData');
        const submitTextarea = opinionForm?.querySelector('textarea[name="content"]');

        // 显示/隐藏意见表单
        submitOpinionBtn?.addEventListener('click', () => this.toggleOpinionForm());
        cancelOpinionBtn?.addEventListener('click', () => this.toggleOpinionForm(false));

        // 表单提交
        opinionForm?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.submitOpinion();
        });

        // 自动调整textarea高度
        submitTextarea?.addEventListener('input', function() {
            this.style.height = 'auto';
            this.style.height = this.scrollHeight + 'px';
        });
    }

    /**
     * 绑定意见编辑事件
     */
    bindOpinionEditEvents() {
        // 编辑意见相关事件委托
        document.addEventListener('click', (e) => {
            this.handleOpinionEditEvents(e);
        });
    }

    /**
     * 处理意见编辑事件
     */
    handleOpinionEditEvents(e) {
        const target = e.target;

        if (target.classList.contains('edit-opinion-btn')) {
            const opinionId = parseInt(target.dataset.opinionId);
            this.showEditOpinionForm(opinionId);
        } else if (target.classList.contains('delete-opinion-btn')) {
            const opinionId = parseInt(target.dataset.opinionId);
            this.deleteOpinion(opinionId);
        } else if (target.id === 'cancelEditOpinionBtn') {
            this.cancelEditOpinion();
        }
    }

    /**
     * 渲染意见列表
     */
    renderOpinions() {
        const opinionsList = document.getElementById('opinionsList');
        const opinionCount = document.getElementById('opinionCount');
        const loadingDiv = document.getElementById('loadingOpinions');
        const noOpinionsDiv = document.getElementById('noOpinions');

        loadingDiv.style.display = 'none';

        if (!this.opinions || this.opinions.length === 0) {
            opinionsList.innerHTML = '';
            noOpinionsDiv.style.display = 'block';
            opinionCount.textContent = '0';
            return;
        }

        noOpinionsDiv.style.display = 'none';
        opinionCount.textContent = this.opinions.length;

        // 构建意见树结构
        const opinionTree = this.buildOpinionTree();
        opinionsList.innerHTML = '';

        opinionTree.forEach(rootOpinion => {
            const opinionElement = this.createOpinionElement(rootOpinion);
            opinionsList.appendChild(opinionElement);
        });

        // 填充parent_id选择框
        this.populateParentIdOptions();
    }

    /**
     * 填充parent_id选择框的选项
     */
    populateParentIdOptions() {
        const parentSelect = document.querySelector('select[name="parent_id"]');
        if (!parentSelect) return;

        // 清空现有选项，只保留默认选项
        parentSelect.innerHTML = '<option value="">作为新意见</option>';

        // 递归添加所有意见作为选项
        const addOpinionOption = (opinion, depth = 0) => {
            const indent = '  '.repeat(depth);
            const contentPreview = opinion.content.length > 50
                ? opinion.content.substring(0, 50) + '...'
                : opinion.content;
            const optionText = `${indent}${opinion.author}: ${contentPreview}`;
            const option = document.createElement('option');
            option.value = opinion.id;
            option.textContent = optionText;
            parentSelect.appendChild(option);

            // 递归添加回复
            if (opinion.replies && opinion.replies.length > 0) {
                opinion.replies.forEach(reply => addOpinionOption(reply, depth + 1));
            }
        };

        // 构建意见树并添加选项
        const opinionTree = this.buildOpinionTree();
        opinionTree.forEach(rootOpinion => {
            addOpinionOption(rootOpinion);
        });
    }

    /**
     * 将扁平的意见数组转换为树形结构
     */
    buildOpinionTree() {
        const opinionMap = new Map();
        const roots = [];

        // 创建意见映射
        this.opinions.forEach(opinion => {
            opinion.replies = [];
            opinionMap.set(opinion.id, opinion);
        });

        // 构建树结构
        this.opinions.forEach(opinion => {
            if (opinion.parent_id) {
                const parent = opinionMap.get(opinion.parent_id);
                if (parent) {
                    parent.replies.push(opinion);
                }
            } else {
                roots.push(opinion);
            }
        });

        return roots;
    }

    /**
     * 创建单个意见元素的DOM结构
     */
    createOpinionElement(opinion, level = 0) {
        const div = document.createElement('div');
        div.className = 'opinion-item';
        div.style.marginLeft = `${level * 20}px`;

        const categoryBadge = opinion.category && opinion.category !== '其他' ?
            `<span class="badge category">${opinion.category}</span>` : '';

        // 检查是否可以编辑/删除
        const canEdit = this.checkOpinionEditPermission(opinion);
        const editButton = canEdit ?
            `<button class="btn small edit-opinion-btn" data-opinion-id="${opinion.id}" style="margin-right:4px;">编辑</button>` : '';
        const deleteButton = canEdit ?
            `<button class="btn small danger delete-opinion-btn" data-opinion-id="${opinion.id}" style="margin-right:4px;">删除</button>` : '';

        div.innerHTML = this.createOpinionHTML(opinion, categoryBadge, editButton, deleteButton);

        // 绑定事件
        this.bindOpinionElementEvents(div, opinion, level, canEdit);

        // 添加回复
        if (opinion.replies && opinion.replies.length > 0) {
            div.appendChild(this.createRepliesElement(opinion.replies, level));
        }

        return div;
    }

    /**
     * 创建意见HTML
     */
    createOpinionHTML(opinion, categoryBadge, editButton, deleteButton) {
        const updatedTimeText = opinion.updated_at && opinion.updated_at !== opinion.created_at ?
            `<span style="color:#666;font-size:12px">(已编辑 ${formatDateTime(opinion.updated_at)})</span>` : '';

        return `
            <div class="opinion-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <div style="display:flex;gap:8px;align-items:center">
                    <strong>${opinion.author}</strong>
                    ${categoryBadge}
                    <span style="color:#666;font-size:14px">${formatDateTime(opinion.created_at)}</span>
                    ${updatedTimeText}
                </div>
                <div style="display:flex;gap:4px;">
                    ${editButton}
                    ${deleteButton}
                    <button class="btn small reply-btn" data-opinion-id="${opinion.id}">回复</button>
                </div>
            </div>
            <textarea class="opinion-content" readonly style="width:100%;border:1px solid #e9ecef;background-color:#f8f9fa;resize:none;font-family:inherit;font-size:14px;line-height:1.5;padding:6px 8px;margin-bottom:12px;outline:none;color:#333;overflow:hidden;border-radius:4px;">${opinion.content.trim()}</textarea>
        `;
    }

    /**
     * 绑定意见元素事件
     */
    bindOpinionElementEvents(div, opinion, level, canEdit) {
        // 绑定回复按钮事件
        const replyBtn = div.querySelector('.reply-btn');
        replyBtn.addEventListener('click', () => {
            this.showReplyForm(opinion.id);
        });

        // 绑定编辑按钮事件
        if (canEdit) {
            const editBtn = div.querySelector('.edit-opinion-btn');
            editBtn.addEventListener('click', () => {
                this.showEditOpinionForm(opinion.id);
            });
        }

        // 自动调整textarea高度
        const textarea = div.querySelector('.opinion-content');
        if (textarea) {
            this.adjustTextareaHeight(textarea);
        }
    }

    /**
     * 创建回复元素
     */
    createRepliesElement(replies, level) {
        const repliesDiv = document.createElement('div');
        repliesDiv.className = 'opinion-replies';
        repliesDiv.style.marginTop = '12px';
        repliesDiv.style.paddingLeft = '20px';
        repliesDiv.style.borderLeft = '2px solid #eee';

        replies.forEach(reply => {
            const replyElement = this.createOpinionElement(reply, level + 1);
            repliesDiv.appendChild(replyElement);
        });

        return repliesDiv;
    }

    /**
     * 显示回复表单
     */
    showReplyForm(parentId) {
        this.toggleOpinionForm(true);
        const form = document.getElementById('opinionFormData');
        const parentSelect = form.querySelector('select[name="parent_id"]');

        // 等待select选项填充后再设置值
        setTimeout(() => {
            parentSelect.value = parentId;
        }, 0);

        document.getElementById('opinionForm').scrollIntoView({ behavior: 'smooth' });
    }

    /**
     * 切换意见表单显示
     */
    toggleOpinionForm(show = null) {
        const form = document.getElementById('opinionForm');
        const isVisible = form.style.display !== 'none';

        if (show === null) show = !isVisible;
        form.style.display = show ? 'block' : 'none';

        if (show) {
            document.getElementById('opinionFormData').reset();
            document.querySelector('select[name="parent_id"]').value = '';
        }
    }

    /**
     * 提交意见
     */
    async submitOpinion() {
        const form = document.getElementById('opinionFormData');
        const formData = new FormData(form);

        const parentIdStr = formData.get('parent_id');
        const parentId = parentIdStr && parentIdStr.trim() !== '' ? parseInt(parentIdStr) : null;

        const opinionData = {
            content: formData.get('content').trim(),
            category: formData.get('category'),
            parent_id: parentId
        };

        if (!opinionData.content) {
            showError('意见内容不能为空');
            return;
        }

        try {
            await submitOpinion(this.issueId, opinionData);
            showSuccess('意见提交成功');
            this.toggleOpinionForm(false);
            await this.loadIssueDetailCallback();
        } catch (error) {
            showError('提交意见失败：' + error.message);
        }
    }

    /**
     * 显示编辑意见表单
     */
    showEditOpinionForm(opinionId) {
        // 移除现有的编辑表单
        const existingForm = document.getElementById('editOpinionCard');
        if (existingForm) {
            existingForm.remove();
        }

        // 找到对应的意见
        const findOpinion = (opinions) => {
            for (const opinion of opinions) {
                if (opinion.id === opinionId) {
                    return opinion;
                }
                if (opinion.replies) {
                    const found = findOpinion(opinion.replies);
                    if (found) return found;
                }
            }
            return null;
        };

        const opinion = findOpinion(this.opinions);
        if (!opinion) return;

        // 创建专门的编辑卡片
        const editCard = document.createElement('div');
        editCard.id = 'editOpinionCard';
        editCard.className = 'card';
        editCard.style.marginBottom = '16px';
        editCard.innerHTML = `
            <h4>编辑意见</h4>
            <form id="editOpinionFormData">
                <div style="margin-bottom:12px">
                    <label style="display:block;margin-bottom:4px">意见类别</label>
                    <select name="category" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px">
                        <option value="其他">其他</option>
                        <option value="补充事实材料">补充事实材料</option>
                        <option value="补充观点分析">补充观点分析</option>
                        <option value="补充方案">补充方案</option>
                    </select>
                </div>
                <div style="margin-bottom:12px">
                    <label style="display:block;margin-bottom:4px">意见内容</label>
                    <textarea name="content" rows="4" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px" placeholder="请输入您的意见...">${opinion.content.trim()}</textarea>
                </div>
                <div style="display:flex;gap:8px">
                    <button type="submit" class="btn primary">更新意见</button>
                    <button type="button" id="cancelEditOpinionBtn" class="btn">取消</button>
                </div>
            </form>
        `;

        // 将编辑卡片插入到意见列表之前
        const opinionsList = document.getElementById('opinionsList');
        opinionsList.parentNode.insertBefore(editCard, opinionsList);

        // 设置类别
        const categorySelect = editCard.querySelector('select[name="category"]');
        categorySelect.value = opinion.category || '其他';

        // 绑定表单提交事件
        const form = editCard.querySelector('#editOpinionFormData');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.editOpinion(opinionId);
        });

        // 自动调整编辑textarea高度
        const editTextarea = editCard.querySelector('textarea[name="content"]');
        if (editTextarea) {
            this.adjustTextareaHeight(editTextarea);
        }

        // 滚动到编辑卡片
        editCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    /**
     * 取消编辑意见
     */
    cancelEditOpinion() {
        // 移除编辑卡片
        const editCard = document.getElementById('editOpinionCard');
        if (editCard) {
            editCard.remove();
        }
    }

    /**
     * 编辑意见
     */
    async editOpinion(opinionId) {
        const form = document.getElementById('editOpinionFormData');
        const formData = new FormData(form);

        // 清理内容：去除首尾空白，并规范化换行符
        const rawContent = formData.get('content');
        const cleanedContent = rawContent
            .trim() // 去除首尾空白
            .replace(/^\s+/gm, '') // 去除每行开头的空白
            .replace(/\n\s+/g, '\n'); // 去除换行后的空白

        const opinionData = {
            content: cleanedContent,
            category: formData.get('category')
        };

        if (!opinionData.content) {
            showError('意见内容不能为空');
            return;
        }

        try {
            await updateOpinion(this.issueId, opinionId, opinionData);
            showSuccess('意见更新成功');

            // 移除编辑卡片并重新加载意见
            this.cancelEditOpinion();
            await this.loadIssueDetailCallback();

        } catch (error) {
            showError('更新意见失败：' + error.message);
        }
    }

    /**
     * 删除意见
     */
    async deleteOpinion(opinionId) {
        if (!confirm('确定要删除这条意见吗？删除后无法恢复。')) {
            return;
        }

        try {
            await deleteOpinion(this.issueId, opinionId);
            showSuccess('意见删除成功');

            // 重新加载意见
            await this.loadIssueDetailCallback();

        } catch (error) {
            showError('删除意见失败：' + error.message);
        }
    }

    /**
     * 检查意见编辑权限
     */
    checkOpinionEditPermission(opinion) {
        return this.currentUser &&
               this.issue &&
               this.issue.status === '征求意见中';
    }

    /**
     * 调整textarea高度
     */
    adjustTextareaHeight(textarea) {
        setTimeout(() => {
            textarea.style.height = 'auto';
            textarea.style.height = textarea.scrollHeight + 'px';
        }, 0);

        textarea.addEventListener('input', function() {
            this.style.height = 'auto';
            this.style.height = this.scrollHeight + 'px';
        });
    }
}

// 创建OpinionUtil实例的工厂函数
function createOpinionUtil(issueId, currentUser, issue, loadIssueDetailCallback) {
    return new OpinionUtil(issueId, currentUser, issue, loadIssueDetailCallback);
}