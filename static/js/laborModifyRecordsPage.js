// labor_modify_records页面逻辑

// 获取被修改过的劳动记录
async function fetchModifiedRecords() {
  try {
    const response = await fetch('/api/labors/modified', {
      method: 'GET',
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error('Failed to fetch modified records');
    }

    const data = await response.json();
    return data.labors || [];
  } catch (error) {
    console.error('Error fetching modified records:', error);
    return [];
  }
}

// 渲染修改记录表格
async function renderModifyRecords() {
  const tbody = qs('modifyRecords_tbody');
  if (!tbody) return;

  const labors = await fetchModifiedRecords();

  let rows = '';
  labors.forEach(labor => {
    // 使用generateLaborTrByData生成行，但添加修改时间列
    const baseRow = generateLaborTrByData(labor);
    // 在工分列后添加修改时间列，使用formatShort格式化
    const formattedUpdateTime = labor.update_time ? formatShort(labor.update_time) : '';
    const modifiedRow = baseRow.replace('</tr>', `<td>${formattedUpdateTime}</td></tr>`);
    rows += modifiedRow;
  });

  tbody.innerHTML = rows;
}

// 页面初始化
async function init() {
  await renderModifyRecords();
}

// 页面加载时执行
document.addEventListener('DOMContentLoaded', init);