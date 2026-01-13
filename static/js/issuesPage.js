// 议题列表页面逻辑

class IssuesPage {
    constructor() {
        this.currentUser = null;
        this.issues = [];
        this.filters = {
            status: null,
            user_issues: null,
            type: null
        };
        this.currentPage = 0;
        this.hasMore = true;
        this.isLoading = false;

        this.init();
    }

    async init() {
        try {
            // 检查登录状态
            this.currentUser = await getCurrentUser();
            //this.renderUserInfo();

            // 绑定事件
            this.bindEvents();

            // 加载初始数据
            await this.loadIssues();

        } catch (error) {
            if (error.message === '未登录') {
                window.location.href = '/auth.html';
            } else {
                showError('初始化失败：' + error.message);
            }
        }
    }

    bindEvents() {
        // 搜索
        const searchBtn = document.getElementById('searchBtn');
        const searchInput = document.getElementById('searchInput');
        const debouncedSearch = debounce(() => {
            this.filters.search = searchInput.value.trim();
            this.resetAndLoadIssues();
        }, 300);

        searchBtn.addEventListener('click', debouncedSearch);
        searchInput.addEventListener('input', debouncedSearch);

        // 创建议题按钮
        const createBtn = document.getElementById('createIssueBtn');
        const createFirstBtn = document.getElementById('createFirstIssueBtn');
        [createBtn, createFirstBtn].forEach(btn => {
            if (btn) {
                btn.addEventListener('click', () => {
                    window.location.href = '/static/issue-edit.html';
                });
            }
        });

        // 标签页切换
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });

        // 筛选面板切换
        const filterToggle = document.createElement('button');
        filterToggle.className = 'btn';
        filterToggle.textContent = '筛选';
        filterToggle.style.marginLeft = '8px';

        const searchContainer = document.querySelector('.card');
        searchContainer.querySelector('div').appendChild(filterToggle);

        const filterPanel = document.getElementById('filterPanel');
        filterToggle.addEventListener('click', () => {
            const isVisible = filterPanel.style.display !== 'none';
            filterPanel.style.display = isVisible ? 'none' : 'block';
            filterToggle.textContent = isVisible ? '筛选' : '隐藏筛选';
        });

        // 筛选按钮
        const applyFiltersBtn = document.getElementById('applyFilters');
        const clearFiltersBtn = document.getElementById('clearFilters');

        applyFiltersBtn.addEventListener('click', () => {
            this.applyFilters();
        });

        clearFiltersBtn.addEventListener('click', () => {
            this.clearFilters();
        });

        // 加载更多
        const loadMoreBtn = document.getElementById('loadMoreBtn');
        loadMoreBtn.addEventListener('click', () => {
            this.loadMoreIssues();
        });

        // 收藏按钮委托
        document.getElementById('issuesList').addEventListener('click', (e) => {
            if (e.target.classList.contains('favorite-btn')) {
                e.preventDefault();
                const issueId = parseInt(e.target.dataset.issueId);
                this.toggleFavorite(issueId, e.target);
            }
        });
    }

    switchTab(tab) {
        // 更新按钮状态
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });

        // 更新筛选条件
        switch (tab) {
            case 'all':
                this.filters.user_issues = null;
                break;
            case 'collecting':
                this.filters.status = '征求意见中';
                this.filters.user_issues = null;
                break;
            case 'voting':
                this.filters.status = '待表决';
                this.filters.user_issues = null;
                break;
            case 'submitted':
                this.filters.user_issues = 'submitted';
                this.filters.status = null;
                break;
            case 'favorite':
                this.filters.user_issues = 'favorite';
                this.filters.status = null;
                break;
        }

        this.resetAndLoadIssues();
    }

    applyFilters() {
        this.filters.type = document.getElementById('typeFilter').value || null;
        this.filters.status = document.getElementById('statusFilter').value || null;
        this.filters.emergency = document.getElementById('emergencyFilter').value || null;

        this.resetAndLoadIssues();
    }

    clearFilters() {
        document.getElementById('typeFilter').value = '';
        document.getElementById('statusFilter').value = '';
        document.getElementById('emergencyFilter').value = '';

        this.filters.type = null;
        this.filters.status = null;
        this.filters.emergency = null;

        this.resetAndLoadIssues();
    }

    async loadIssues() {
        if (this.isLoading) return;

        this.isLoading = true;
        const issuesList = document.getElementById('issuesList');
        const loadingDiv = document.createElement('div');
        loadingDiv.style.textAlign = 'center';
        loadingDiv.style.padding = '20px';
        loadingDiv.textContent = '加载中...';
        issuesList.appendChild(loadingDiv);

        try {
            const newIssues = await loadIssues(this.filters) || [];
            loadingDiv.remove();

            if (this.currentPage === 0) {
                this.issues = newIssues;
            } else {
                this.issues = [...this.issues, ...newIssues];
            }

            this.renderIssues();
            this.updateStats();
            this.updateLoadMoreButton(newIssues.length);

        } catch (error) {
            loadingDiv.remove();
            showError('加载议题失败：' + error.message);
        } finally {
            this.isLoading = false;
        }
    }

    async loadMoreIssues() {
        this.currentPage++;
        await this.loadIssues();
    }

    resetAndLoadIssues() {
        this.currentPage = 0;
        this.hasMore = true;
        this.issues = [];
        this.loadIssues();
    }

    renderIssues() {
        const issuesList = document.getElementById('issuesList');
        const emptyState = document.getElementById('emptyState');

        // 清空现有内容
        issuesList.innerHTML = '';

        if (this.issues.length === 0) {
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';

        // 渲染议题卡片
        this.issues.forEach(issue => {
            const card = renderIssueCard(issue);
            issuesList.appendChild(card);
        });
    }

    updateStats() {
        // 这里可以调用统计API，暂时使用模拟数据
        document.getElementById('totalIssues').textContent = this.issues.length;
        document.getElementById('totalOpinions').textContent = '0'; // 需要API支持
        document.getElementById('pendingIssues').textContent = this.issues.filter(i => i.status === '待表决').length;
    }

    updateLoadMoreButton(newItemsCount) {
        const loadMoreBtn = document.getElementById('loadMoreBtn');
        if (newItemsCount < 20) { // 假设每页20条
            this.hasMore = false;
            loadMoreBtn.style.display = 'none';
        } else {
            loadMoreBtn.style.display = 'block';
        }
    }

    async toggleFavorite(issueId, button) {
        const isFavorite = button.textContent.includes('★');
        try {
            await toggleFavorite(issueId, !isFavorite);
            button.textContent = isFavorite ? '⭐' : '★';
            showSuccess(isFavorite ? '已取消收藏' : '已收藏');
        } catch (error) {
            showError('操作失败：' + error.message);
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
    new IssuesPage();
});