# 加班计算模块

## 概述
实现自动加班计算系统，包括日加班、周加班和节假日加班。采用数据库触发器自动计算，无需前端干预。

## 部署步骤
1. **数据库表结构升级**（一次性执行）
   - `overtime_alter_table.sql`

2. **加班计算函数**
   - `overtime_function.sql`：定义所有加班计算函数
   - **重要变更**：日加班逻辑已更新为按时间顺序累积计算，超过7小时部分工分×1.5倍

3. **触发器**
   - `overtime_trg.sql`：监听labors表的INSERT/UPDATE/DELETE操作，自动重建加班记录
   - 支持跨日期重算（当labor记录移动到另一天时）

4. **视图**
   - `overtime_view.sql`：创建v_labors视图，整合普通劳动和各种加班记录

5. **数据初始化**
   - `overtime_data_init.sql`：从现有数据初始化加班记录

6. **测试**
   - `test_overtime.sql`：测试脚本

## 文件说明
- `deploy_overtime_changes.sql`：从旧的日加班补偿逻辑更新部署脚本
- `*_deprecated.sql`：已弃用的旧版本文件

## 使用方法
前端通过视图获取完整数据：
```sql
SELECT * FROM v_labors WHERE worker_wechat = ? ORDER BY start_at DESC LIMIT 50;
```

视图自动整合：
- 普通劳动记录
- 日加班补偿记录（补偿工分额外0.5倍）
- 周加班补偿记录（补偿工分额外1.0倍）
- 节假日加班记录（补偿工分额外2.0倍）

## 业务逻辑变更
- **日加班**：超过7小时部分按最后部分1.5倍计算，精确到具体工分
- **跨日期处理**：自动重算受影响的日期
- **内容格式**：详细显示计算过程和各部分贡献