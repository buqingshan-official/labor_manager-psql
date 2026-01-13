function viewCachedScripts(){
	const resources = performance.getEntriesByType("resource");
	const cachedScripts = resources.filter(entry => 
		entry.initiatorType === "script" || entry.name.endsWith(".js")
	).map(entry => ({
		name: entry.name,
		// 2025年現代瀏覽器可用 responseStatus
		// 如果 responseStatus 為 304 或 transferSize 為 0，則視為快取命中
		isCached: entry.responseStatus === 304 || entry.transferSize === 0
	}));
	console.table(cachedScripts);
}

async function isJsInCache(url) {
    try {
        await fetch(url, {
            method: 'HEAD',
            cache: 'only-if-cached',
            mode: 'same-origin'
        });
        return "檔案已在快取中";
    } catch (e) {
        return "檔案不在快取中 (或發生網路請求)";
    }
}

/**
 * 
 * @param {*} url '/static/js/xxx.js'
 */
async function forceUpdateJsCache(url) {
    try {
        // cache: 'reload' 會強迫瀏覽器去伺服器抓新的，並更新本地快取
        await fetch(url, { 
            method: 'GET', 
            cache: 'reload',
            mode: 'same-origin' 
        });
        
        console.log(`快取已更新: ${url}`);
        
        // 如果你想讓頁面立刻套用新的 JS，通常需要刷新頁面
        if (confirm("腳本已更新，是否重新整理頁面以套用？")) {
            location.reload();
        }
    } catch (err) {
        console.error("更新失敗:", err);
    }
}

