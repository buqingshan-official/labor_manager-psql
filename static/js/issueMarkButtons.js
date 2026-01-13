// 议题标记按钮组件
class IssueMarkButtons {
    constructor(container, issueId) {
        this.container = container;
        this.issueId = issueId;
        this.marks = {
            talk_worthy: null,
            vote_worthy: null
        };
        this.loading = false;

        this.loadCSS();
        this.init();
    }

    loadCSS() {
        // 动态加载CSS文件
        if (!document.querySelector('link[href="/static/css/issue-marks.css"]')) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = '/static/css/issue-marks.css';
            document.head.appendChild(link);
        }
    }

    async init() {
        await this.loadUserMarks();
        this.render();
        this.bindEvents();
    }

    async loadUserMarks() {
        try {
            const response = await apiGet(`/api/issues/${this.issueId}/marks`);
            if (response.ok && response.data.marks) {
                this.marks = response.data.marks;
            }
        } catch (error) {
            console.error('加载用户标记失败:', error);
        }
    }

    render() {
        // 确保状态正确
        //const talkWorthyValue = this.marks.talk_worthy;
        //const voteWorthyValue = this.marks.vote_worthy;
        
        // 更新现有按钮的状态
        const buttons = this.container.querySelectorAll('.btn[data-mark]');
        buttons.forEach(button => {
            const mark = button.dataset.mark;
            const value = parseInt(button.dataset.value);
            const isActive = this.marks[mark] === value;
            button.classList.toggle('active', isActive);
            button.disabled = this.loading;
        });
        

        // 渲染统计组件
        this.statsContainer = this.container.querySelector('.mark-stats');
        if (!this.statsComponent) {
            this.statsComponent = new IssueMarkStats(this.statsContainer, this.issueId);
        } else {
            this.statsComponent.render();
        }
    }

    bindEvents() {
        this.container.addEventListener('click', (e) => {
            if (e.target.classList.contains('btn') && !e.target.disabled) {
                const mark = e.target.dataset.mark;
                const value = parseInt(e.target.dataset.value);
                this.setMark(mark, value, e.target);
            }
        });
    }

    async setMark(markName, value, button) {
        if (this.loading) return;

        // 立即更新本地状态和UI
        const previousValue = this.marks[markName];
        this.marks[markName] = value;
        this.render();

        // 显示加载状态在按钮上
        const originalText = button.innerHTML;
        button.innerHTML = '<i class="icon-loading"></i> 设置中...';
        button.disabled = true;

        try {
            const response = await apiPost(`/api/issues/${this.issueId}/marks`, {
                name: markName,
                value: value
            });

            if (response.ok) {
                console.log('Updated marks:', this.marks); // 调试

                // 显示成功消息
                showSuccess('标记设置成功');

                // 通知统计组件更新
                if (this.statsComponent) {
                    await this.statsComponent.loadStats();
                    this.statsComponent.render();
                }
            } else {
                // 恢复到之前的状态
                this.marks[markName] = previousValue;
                this.render();
                showError(response.data?.message || '设置标记失败');
            }
        } catch (error) {
            console.error('设置标记失败:', error);
            // 恢复到之前的状态
            this.marks[markName] = previousValue;
            this.render();
            showError('网络错误，请稍后重试');
        } finally {
            // 恢复按钮状态
            button.innerHTML = originalText;
            button.disabled = false;
        }
    }

    // 获取当前标记状态
    getMarks() {
        return { ...this.marks };
    }

    // 销毁组件
    destroy() {
        if (this.statsComponent) {
            this.statsComponent.destroy();
        }
        this.container.innerHTML = '';
    }
}

// 议题标记统计组件
class IssueMarkStats {
    constructor(container, issueId) {
        this.container = container;
        this.issueId = issueId;
        this.stats = {
            talk_worthy: { worthy: 0, not_worthy: 0, total: 0 },
            vote_worthy: { worthy: 0, not_worthy: 0, total: 0 }
        };
        this.loading = false;

        this.init();
    }

    async init() {
        await this.loadStats();
        this.render();
    }

    async loadStats() {
        try {
            const response = await apiGet(`/api/issues/${this.issueId}/marks/stats`);
            if (response.ok && response.data.stats) {
                this.stats = response.data.stats;
            }
        } catch (error) {
            console.error('加载统计数据失败:', error);
        }
    }

    render() {
        if (this.stats.talk_worthy.total === 0 && this.stats.vote_worthy.total === 0) {
            this.container.innerHTML = '<p class="no-stats">暂无标记统计</p>';
            return;
        }

        const html = `
            <div class="stats-section">
                <h5>标记统计</h5>
                <div class="stats-grid">
                    <div class="stat-item">
                        <div class="stat-label">值得讨论 vs 不值得讨论</div>
                        <div class="stat-bar">
                            <div class="stat-fill worthy" style="width: ${this.calculatePercentage(this.stats.talk_worthy.worthy, this.stats.talk_worthy.total)}%"></div>
                            <div class="stat-fill not-worthy" style="width: ${this.calculatePercentage(this.stats.talk_worthy.not_worthy, this.stats.talk_worthy.total)}%"></div>
                        </div>
                        <div class="stat-numbers">
                            <span class="worthy-count">${this.stats.talk_worthy.worthy}</span> vs
                            <span class="not-worthy-count">${this.stats.talk_worthy.not_worthy}</span>
                        </div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">可以投票 vs 不可以投票</div>
                        <div class="stat-bar">
                            <div class="stat-fill worthy" style="width: ${this.calculatePercentage(this.stats.vote_worthy.worthy, this.stats.vote_worthy.total)}%"></div>
                            <div class="stat-fill not-worthy" style="width: ${this.calculatePercentage(this.stats.vote_worthy.not_worthy, this.stats.vote_worthy.total)}%"></div>
                        </div>
                        <div class="stat-numbers">
                            <span class="worthy-count">${this.stats.vote_worthy.worthy}</span> vs
                            <span class="not-worthy-count">${this.stats.vote_worthy.not_worthy}</span>
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.container.innerHTML = html;
    }

    calculatePercentage(count, total) {
        if (total === 0) return 0;
        return Math.round((count / total) * 100);
    }

    // 获取统计数据
    getStats() {
        return { ...this.stats };
    }

    // 销毁组件
    destroy() {
        this.container.innerHTML = '';
    }
}

// 全局函数用于创建标记组件
function createIssueMarkButtons(container, issueId) {
    return new IssueMarkButtons(container, issueId);
}

function createIssueMarkStats(container, issueId) {
    return new IssueMarkStats(container, issueId);
}