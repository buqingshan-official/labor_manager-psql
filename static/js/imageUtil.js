/**
 * 图片相关功能
 * 1. 填充缩放图片
 * 2. 显示放大图片
 * 3. 上传图片
 * 4. 加载图片
 * 5. Labor图片处理 (loadLaborImages, appendLaborImage, uploadLaborImages)
 * 6. Evaluation图片处理 (loadEvaluationImages, appendEvaluationImage, uploadEvaluationImages)
 * 7. 评价模态框图片预览 (renderEvaluationModalImages)
 */
// Show labor record details in modal
// 创建图片放大模态框
function createImageZoomModal() {
	// 检查模态框是否已存在
	if (document.getElementById('imageZoomModal')) return;
	
	const modalHtml = `
	<div id="imageZoomModal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.9); z-index: 2000000; display: none; justify-content: center; align-items: center;">
		<div style="position: relative; max-width: 90%; max-height: 90%;">
		<img id="zoomImage" style="max-width: 100%; max-height: 80vh; object-fit: contain;" />
		<button id="closeZoomModal" style="position: absolute; top: 10px; right: 10px; background: rgba(0, 0, 0, 0.5); border: none; color: white; font-size: 24px; cursor: pointer; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center;">×</button>
		</div>
	</div>
	`;
	
	// 将模态框添加到文档中
	document.body.insertAdjacentHTML('beforeend', modalHtml);
	
	// 添加关闭事件
	const modal = document.getElementById('imageZoomModal');
	const closeBtn = document.getElementById('closeZoomModal');
	
	if (closeBtn) {
	closeBtn.addEventListener('click', () => {
		modal.style.display = 'none';
	});
	}
	
	// 点击模态框背景关闭
	modal.addEventListener('click', (e) => {
	if (e.target === modal) {
		modal.style.display = 'none';
	}
	});
}

// 显示放大图片
function showZoomImage(imageSrc) {
	createImageZoomModal();
	const modal = document.getElementById('imageZoomModal');
	const zoomImage = document.getElementById('zoomImage');
	
	if (modal && zoomImage) {
	zoomImage.src = imageSrc;
	modal.style.display = 'flex';
	}
}


// 加载并显示劳动记录的图片
async function loadLaborImages(laborId, container) {
  container.innerHTML = '';
  try {
    const r = await fetch(`/api/get_labor_images?labor_id=${laborId}`, {credentials:'include'});
    const {ok, images} = await r.json();
    if (!ok || !images) return;
    images.forEach(url => appendLaborImage(url, container, laborId));
  } catch (e) { console.error('加载图片失败', e); }
}

function appendLaborImage(url, container, laborId) {
  const wrap = document.createElement('div');
  wrap.className = 'image-preview-item';
  wrap.style.cssText = 'position:relative;width:120px;height:120px;border:1px solid #ccc;border-radius:4px;overflow:hidden;';

  const img = new Image();
  img.src = url;
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;cursor:zoom-in';
  img.addEventListener('dblclick', () => window.showZoomImage?.(url));

  const del = document.createElement('button');
  del.innerHTML = '×';
  del.style.cssText = 'position:absolute;top:5px;right:5px;background:rgba(0,0,0,.5);color:#fff;border:none;border-radius:50%;width:20px;height:20px;font-size:16px;cursor:pointer;';
  del.onclick = async () => {
    const name = url.split('/').pop();
    const r = await fetch(`/api/images?image_name=${name}`, {method:'DELETE', credentials:'include'});
    if ((await r.json()).ok) wrap.remove();
  };
  wrap.append(img, del);
  container.appendChild(wrap);
}

async function uploadLaborImages(laborId, fileList, container) {
	const arr = Array.from(fileList).filter(f => f.type.startsWith('image/'));
	if (!arr.length) return;

	const promises = arr.map(file => {
		const fd = new FormData();
		fd.append('file', file);
		fd.append('service_object', `labor_${laborId}`);
		return fetch('/api/images', {method:'POST', credentials:'include', body: fd})
			.then(r => r.json());
	});

	const res = await Promise.all(promises);
	const fails = res.filter(r => !r.ok);
	if (fails.length) alert(`部分图片上传失败\n${fails.map(r => r.error).join('\n')}`);
	else              alert('图片上传成功');

	// 重新加载最新列表
	await loadLaborImages(laborId, container);
}

// 内部辅助 ------------------------------------------------
function appendImagePreview(src, container, laborId) {
	const wrap = document.createElement('div');
	wrap.className = 'image-preview-item';
	wrap.style.cssText = 'position:relative;width:120px;height:120px;border:1px solid #ccc;border-radius:4px;overflow:hidden;';

	const img = new Image();
	img.src = src;
	img.style.cssText = 'width:100%;height:100%;object-fit:cover;cursor:zoom-in';
	img.addEventListener('dblclick', () => showZoomImage(src));

	const del = document.createElement('button');
	del.innerHTML = '×';
	del.style.cssText = 'position:absolute;top:5px;right:5px;background:rgba(0,0,0,.5);color:#fff;border:none;border-radius:50%;width:20px;height:20px;font-size:16px;cursor:pointer;';
	del.onclick = async () => {
		const name = src.split('/').pop();              // labor_5_1_2025-12-30_143000.jpg
		const r = await fetch(`/api/images?image_name=${name}`, {method:'DELETE', credentials:'include'});
		const {ok} = await r.json();
		if (ok) wrap.remove();
		else    alert('删除失败');
	};

	wrap.append(img, del);
	container.appendChild(wrap);
}

// ========== Evaluation 图片处理函数 ==========

// 加载并显示evaluation的图片
async function loadEvaluationImages(evaluationId, container) {
	container.innerHTML = '';
	try {
		const r = await fetch(`/api/get_evaluation_images?evaluation_id=${evaluationId}`, {credentials:'include'});
		const {ok, images} = await r.json();
		if (!ok || !images || !Array.isArray(images)) return;
		images.forEach(url => {
			if (url && typeof url === 'string') {
				appendEvaluationImage(url, container, evaluationId);
			}
		});
	} catch (e) {
		console.error('加载评价图片失败', e);
	}
}

// 添加evaluation图片到容器
function appendEvaluationImage(url, container, evaluationId) {
	const wrap = document.createElement('div');
	wrap.className = 'image-preview-item';
	wrap.style.cssText = 'position:relative;width:120px;height:120px;border:1px solid #ccc;border-radius:4px;overflow:hidden;margin:5px;display:inline-block;';

	const img = new Image();
	img.src = url;
	img.style.cssText = 'width:100%;height:100%;object-fit:cover;cursor:zoom-in';
	img.addEventListener('dblclick', () => showZoomImage(url));

	const del = document.createElement('button');
	del.innerHTML = '×';
	del.style.cssText = 'position:absolute;top:5px;right:5px;background:rgba(0,0,0,.5);color:#fff;border:none;border-radius:50%;width:20px;height:20px;font-size:16px;cursor:pointer;';
	del.onclick = async () => {
		const name = url.split('/').pop();
		const r = await fetch(`/api/images?image_name=${name}`, {method:'DELETE', credentials:'include'});
		if ((await r.json()).ok) wrap.remove();
	};
	wrap.append(img, del);
	container.appendChild(wrap);
}

// 上传evaluation图片
async function uploadEvaluationImages(evaluationId, fileList, container) {
	const arr = Array.from(fileList).filter(f => f.type.startsWith('image/'));
	if (!arr.length) return;

	const promises = arr.map(file => {
		const fd = new FormData();
		fd.append('file', file);
		fd.append('service_object', `evaluation_${evaluationId}`);
		return fetch('/api/images', {method:'POST', credentials:'include', body: fd})
			.then(r => r.json());
	});

	const res = await Promise.all(promises);
	const fails = res.filter(r => !r.ok);
	if (fails.length) alert(`部分图片上传失败\n${fails.map(r => r.error).join('\n')}`);
	else              alert('图片上传成功');

	// 重新加载最新列表
	await loadEvaluationImages(evaluationId, container);
}

// 渲染评价模态框中的图片预览（包括旧图片和新上传的图片）
async function renderEvaluationModalImages(evaluationId, previewContainer, uploadedImages) {
	if (!previewContainer) return;

	previewContainer.innerHTML = ''; // 清空预览容器
	uploadedImages.length = 0; // 清空已上传图片数组

	try {
		const r = await fetch(`/api/get_evaluation_images?evaluation_id=${evaluationId}`, {credentials: 'include'});
		if (r.ok) {
			const data = await r.json();
			const oldImagesSrc = data.images || [];

			// 显示旧图片预览
			oldImagesSrc.forEach(imgUrl => {
				// get_evaluation_images API返回的是字符串数组，所以imgUrl是字符串
				if (typeof imgUrl === 'string') {
					// 创建预览元素
					const previewItem = document.createElement('div');
					previewItem.className = 'image-preview-item';
					previewItem.style.cssText = 'position: relative; width: 120px; height: 120px; border: 1px solid #ccc; border-radius: 4px; overflow: hidden; margin: 5px; display: inline-block;';

					// 创建图片元素
					const imgElement = document.createElement('img');
					imgElement.src = imgUrl;
					imgElement.style.cssText = 'width: 100%; height: 100%; object-fit: cover; cursor: zoom-in;';
					imgElement.addEventListener('dblclick', () => showZoomImage(imgUrl));

					// 创建删除按钮
					const deleteBtn = document.createElement('button');
					deleteBtn.innerHTML = '×';
					deleteBtn.className = 'image-preview-delete';
					deleteBtn.style.cssText = 'position: absolute; top: 5px; right: 5px; background-color: rgba(255, 0, 0, 0.7); color: white; border: none; border-radius: 50%; width: 20px; height: 20px; cursor: pointer; font-size: 12px; display: flex; align-items: center; justify-content: center;';

					// 绑定删除事件
					deleteBtn.addEventListener('click', async () => {
						previewContainer.removeChild(previewItem);
						// 从已上传图片数组中移除
						const index = uploadedImages.findIndex(item => item.image_path === imgUrl);
						if (index > -1) {
							uploadedImages.splice(index, 1);
						}
						// 调用API删除图片
						const name = imgUrl.split('/').pop();
						try {
							const deleteResponse = await fetch(`/api/images?image_name=${name}`, {method:'DELETE', credentials:'include'});
							if (!(await deleteResponse.json()).ok) {
								console.error('删除图片失败');
							}
						} catch (error) {
							console.error('删除图片失败:', error);
						}
					});

					// 添加到预览容器
					previewItem.appendChild(imgElement);
					previewItem.appendChild(deleteBtn);
					previewContainer.appendChild(previewItem);

					// 添加到已上传图片数组（标记为旧图片）
					uploadedImages.push({
						image_path: imgUrl,
						is_old: true,
						id: null // 没有id，因为API返回的是字符串数组
					});
				}
			});
		}
	} catch (error) {
		console.error('加载旧图片失败:', error);
	}
}