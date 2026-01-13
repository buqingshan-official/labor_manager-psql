/*****************************************************************************
 *                             global var 
 *                             全局变量
 ******************************************************************************/
let laborsData= [];

const compareContent = qs('compareContent');
const backBtn = document.getElementById('backBtn');

/*****************************************************************************
 *                             functions
 *                             函数
 ******************************************************************************/

async function loadMemberCompareData() {
	// 调用API获取所有评价记录
	fetch('/api/evaluations', {credentials: 'include'})
		.then(response => {
			if (!response.ok) {
				throw new Error('网络错误');
			}
			return response.json();
		})
		.then(data => {
			if (data.evaluations) {
				renderMemberCompare(data.evaluations);
			} else {
				compareContent.innerHTML = '<p>加载成员评分对比失败: ' + (data.error || '未知错误') + '</p>';
			}
		})
		.catch(error => {
			console.error('获取评价记录失败:', error);
			compareContent.innerHTML = '<p>加载成员评分对比失败: 网络错误</p>';
		});
}

function renderMemberCompare(evaluations) {
	if (!evaluations || evaluations.length === 0) {
		compareContent.innerHTML = '<p>暂无评价记录</p>';
		return;
	}
	
	// 按成员分组统计评价数据
	const memberStats = {};
	
	evaluations.forEach(this_eval => {
		let labor = getLaborById(this_eval.labor_id, laborsData);
		const memberName = labor.nickname || '未知成员';
		const memberId = labor.worker_wechat;
		const key = `${memberId}_${memberName}`;
		
		if (!memberStats[key]) {
			memberStats[key] = {
				memberId: memberId,
				memberName: memberName,
				totalEvaluations: 0,
				avgCoeff: 0,
				totalCoeff: 0,
				totalOriginalPoints: 0,
				totalNewPoints: 0,
				evaluations: []
			};
		}
		
		memberStats[key].totalEvaluations++;
		memberStats[key].evaluations.push(this_eval);

		const coeff = parseFloat(this_eval.eval_coeff) || 1;
		memberStats[key].totalCoeff += coeff;

		const originalPoints = parseFloat(labor.points) || 0;
		memberStats[key].totalOriginalPoints += originalPoints;

		const newPoints = originalPoints * coeff;
		memberStats[key].totalNewPoints += newPoints;
	});
	
	// 计算平均系数
	Object.keys(memberStats).forEach(key => {
		const stats = memberStats[key];
		stats.avgCoeff = stats.totalCoeff / stats.totalEvaluations;
	});
	
	// 转换为数组并排序（按平均系数降序）
	const sortedMembers = Object.values(memberStats).sort((a, b) => b.avgCoeff - a.avgCoeff);
	
	// 先构建图表容器
	const chartHTML = `
		<div id="chartContainer" style="margin-bottom: 20px; padding: 20px; background-color: var(--bg-card); border-radius: 8px; border: 1px solid var(--border);">
			<h3 style="margin-bottom: 15px; text-align: center;">成员评分对比图表</h3>
			<canvas id="compareChart" style="width: 100%; height: 500px;"></canvas>
		</div>
	`;
	
	// 构建HTML表格
	let html = `
		<table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
			<thead>
				<tr style="background-color: var(--bg-card-hover);">
					<th style="padding: 12px; text-align: left; border: 1px solid var(--border);">排名</th>
					<th style="padding: 12px; text-align: left; border: 1px solid var(--border);">成员昵称</th>
					<th style="padding: 12px; text-align: right; border: 1px solid var(--border);">评价次数</th>
					<th style="padding: 12px; text-align: right; border: 1px solid var(--border);">平均评价系数</th>
					<th style="padding: 12px; text-align: right; border: 1px solid var(--border);">原工分总计</th>
					<th style="padding: 12px; text-align: right; border: 1px solid var(--border);">新工分总计</th>
					<th style="padding: 12px; text-align: right; border: 1px solid var(--border);">工分变化</th>
				</tr>
			</thead>
			<tbody>
	`;
	
	sortedMembers.forEach((member, index) => {
		const rank = index + 1;
		const avgCoeff = member.avgCoeff.toFixed(2);
		const totalOriginalPoints = member.totalOriginalPoints.toFixed(2);
		const totalNewPoints = member.totalNewPoints.toFixed(2);
		const pointsChange = (member.totalNewPoints - member.totalOriginalPoints).toFixed(2);
		const pointsChangePercent = member.totalOriginalPoints > 0 ? 
			((member.totalNewPoints - member.totalOriginalPoints) / member.totalOriginalPoints * 100).toFixed(1) : 0;
		
		// 根据排名设置样式
		let rankStyle = '';
		if (rank === 1) {
			rankStyle = 'background-color: #ffd700; color: #000;'; // 金色
		} else if (rank === 2) {
			rankStyle = 'background-color: #c0c0c0; color: #000;'; // 银色
		} else if (rank === 3) {
			rankStyle = 'background-color: #cd7f32; color: #000;'; // 铜色
		}
		
		// 根据工分变化设置颜色
		let changeColor = '#555';
		if (parseFloat(pointsChange) > 0) {
			changeColor = 'green';
		} else if (parseFloat(pointsChange) < 0) {
			changeColor = 'red';
		}
		
		html += `
			<tr style="border-bottom: 1px solid var(--border);">
				<td style="padding: 10px; text-align: center; border: 1px solid var(--border); ${rankStyle}">${rank}</td>
				<td style="padding: 10px; border: 1px solid var(--border);">${member.memberName}</td>
				<td style="padding: 10px; text-align: right; border: 1px solid var(--border);">${member.totalEvaluations}</td>
				<td style="padding: 10px; text-align: right; border: 1px solid var(--border); color: ${parseFloat(avgCoeff) > 1 ? 'green' : parseFloat(avgCoeff) < 1 ? 'red' : '#555'};">${avgCoeff}</td>
				<td style="padding: 10px; text-align: right; border: 1px solid var(--border);">${totalOriginalPoints}</td>
				<td style="padding: 10px; text-align: right; border: 1px solid var(--border);">${totalNewPoints}</td>
				<td style="padding: 10px; text-align: right; border: 1px solid var(--border); color: ${changeColor};">${pointsChange} (${pointsChangePercent}%)</td>
			</tr>
		`;
	});
	
	html += `
			</tbody>
		</table>
		<p style="margin-top: 20px; color: #666; font-size: 14px;">
			* 平均评价系数 > 1 表示该成员表现优秀，< 1 表示需要改进<br>
			* 工分变化百分比表示评价后的工分相对于原工分的增减比例
		</p>
	`;
	
	// 将图表和表格一起显示
	compareContent.innerHTML = chartHTML + html;
	
	// 绘制图表
	setTimeout(() => {
		drawChart(sortedMembers);
	}, 100);
}

function drawChart(members) {
	const canvas = document.getElementById('compareChart');
	if (!canvas) return;
	
	const ctx = canvas.getContext('2d');
	
	const dpr = window.devicePixelRatio || 1;
	const rect = canvas.getBoundingClientRect();
	canvas.width = rect.width * dpr;
	canvas.height = rect.height * dpr;
	ctx.scale(dpr, dpr);
	
	const width = rect.width;
	const height = rect.height;
	const padding = { top: 60, right: 60, bottom: 100, left: 80 };
	const chartWidth = width - padding.left - padding.right;
	const chartHeight = height - padding.top - padding.bottom;
	
	ctx.clearRect(0, 0, width, height);
	
	const memberNames = members.map(m => m.memberName);
	const originalPoints = members.map(m => m.totalOriginalPoints);
	const newPoints = members.map(m => m.totalNewPoints);
	const avgCoeffs = members.map(m => m.avgCoeff);
	
	const maxOriginalPoints = Math.max(...originalPoints, 0);
	const maxNewPoints = Math.max(...newPoints, 0);
	const maxPoints = Math.max(maxOriginalPoints, maxNewPoints) * 1.2;
	const maxAvgCoeff = Math.max(...avgCoeffs, 0);
	const minAvgCoeff = Math.min(...avgCoeffs, 0);
	
	const barWidth = Math.min(30, chartWidth / members.length / 3);
	const barGap = 5;
	const groupGap = chartWidth / members.length;
	
	function getY(value, maxValue) {
		if (maxValue === 0) return padding.top + chartHeight;
		return padding.top + chartHeight - (value / maxValue) * chartHeight;
	}
	
	function getX(index, barIndex) {
		return padding.left + index * groupGap + groupGap / 2 - barWidth + barIndex * (barWidth + barGap);
	}
	
	ctx.font = '12px Arial';
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	
	memberNames.forEach((name, i) => {
		const x = padding.left + i * groupGap + groupGap / 2;
		ctx.save();
		ctx.translate(x, height - padding.bottom + 20);
		ctx.rotate(-Math.PI / 4);
		ctx.fillStyle = '#333';
		ctx.fillText(name, 0, 0);
		ctx.restore();
	});
	
	ctx.fillStyle = '#666';
	ctx.textAlign = 'right';
	ctx.textBaseline = 'middle';
	
	for (let i = 0; i <= 5; i++) {
		const value = (maxPoints / 5) * i;
		const y = getY(value, maxPoints);
		ctx.fillText(value.toFixed(0), padding.left - 10, y);
		
		ctx.strokeStyle = '#ddd';
		ctx.beginPath();
		ctx.moveTo(padding.left, y);
		ctx.lineTo(width - padding.right, y);
		ctx.stroke();
	}
	
	ctx.fillStyle = '#4CAF50';
	originalPoints.forEach((value, i) => {
		const x = getX(i, 0);
		const y = getY(value, maxPoints);
		const barHeight = padding.top + chartHeight - y;
		
		ctx.fillStyle = '#4CAF50';
		ctx.fillRect(x, y, barWidth, barHeight);
		
		ctx.fillStyle = '#333';
		ctx.textAlign = 'center';
		ctx.font = '11px Arial';
		ctx.fillText(value.toFixed(1), x + barWidth / 2, y - 8);
	});
	
	ctx.fillStyle = '#2196F3';
	newPoints.forEach((value, i) => {
		const x = getX(i, 1);
		const y = getY(value, maxPoints);
		const barHeight = padding.top + chartHeight - y;
		
		ctx.fillStyle = '#2196F3';
		ctx.fillRect(x, y, barWidth, barHeight);
		
		ctx.fillStyle = '#333';
		ctx.textAlign = 'center';
		ctx.font = '11px Arial';
		ctx.fillText(value.toFixed(1), x + barWidth / 2, y - 8);
	});
	
	const legendY = 30;
	const legendX = width - padding.right - 200;
	
	ctx.fillStyle = '#4CAF50';
	ctx.fillRect(legendX, legendY, 20, 20);
	ctx.fillStyle = '#333';
	ctx.textAlign = 'left';
	ctx.fillText('总原工分', legendX + 30, legendY + 10);
	
	ctx.fillStyle = '#2196F3';
	ctx.fillRect(legendX + 100, legendY, 20, 20);
	ctx.fillStyle = '#333';
	ctx.fillText('总新工分', legendX + 130, legendY + 10);
	
	ctx.fillStyle = '#FF9800';
	ctx.fillRect(legendX - 100, legendY, 20, 20);
	ctx.fillStyle = '#333';
	ctx.fillText('平均评价系数', legendX - 70, legendY + 10);
	
	ctx.strokeStyle = '#FF9800';
	ctx.lineWidth = 3;
	ctx.beginPath();
	
	avgCoeffs.forEach((coeff, i) => {
		const x = padding.left + i * groupGap + groupGap / 2;
		const normalizedCoeff = coeff - minAvgCoeff;
		const maxCoeffRange = maxAvgCoeff - minAvgCoeff || 1;
		const curveTop = padding.top + chartHeight * 0.3;
		const curveBottom = padding.top + chartHeight * 0.9;
		const curveHeight = curveBottom - curveTop;
		const y = curveTop + curveHeight - (normalizedCoeff / maxCoeffRange) * curveHeight;
		
		if (i === 0) {
			ctx.moveTo(x, y);
		} else {
			ctx.lineTo(x, y);
		}
	});
	
	ctx.stroke();
	
	ctx.fillStyle = '#FF9800';
	avgCoeffs.forEach((coeff, i) => {
		const x = padding.left + i * groupGap + groupGap / 2;
		const normalizedCoeff = coeff - minAvgCoeff;
		const maxCoeffRange = maxAvgCoeff - minAvgCoeff || 1;
		const curveTop = padding.top + chartHeight * 0.3;
		const curveBottom = padding.top + chartHeight * 0.9;
		const curveHeight = curveBottom - curveTop;
		const y = curveTop + curveHeight - (normalizedCoeff / maxCoeffRange) * curveHeight;
		
		ctx.beginPath();
		ctx.arc(x, y, 6, 0, Math.PI * 2);
		ctx.fill();
		
		ctx.beginPath();
		ctx.strokeStyle = '#fff';
		ctx.lineWidth = 2;
		ctx.arc(x, y, 6, 0, Math.PI * 2);
		ctx.stroke();
		
		ctx.fillStyle = '#333';
		ctx.textAlign = 'center';
		ctx.font = 'bold 12px Arial';
		ctx.fillText(coeff.toFixed(2), x, y - 25);
		ctx.fillStyle = '#FF9800';
		ctx.font = '12px Arial';
	});
}

/********************************************************************************
 *                             webpage trigger function
 *                             页面加载时执行函数
 * *****************************************************************************/

(async function memberComparePage_init(params) {
	// 数据加载
	laborsData = await loadLabors();
	// 过滤非权限数据
	laborsData = laborsData.filter(labor => validWechatIds.has(labor.worker_wechat));
	// 返回按钮事件
	if (backBtn) {
		backBtn.addEventListener('click', function() {
			window.location.href = 'evaluation.html';
		});
	}

	// 加载成员评分对比数据
	await loadMemberCompareData();
})()