## 10. API接口规范

### 10.1 投票事项管理
```
POST   /api/issues/:id/vote-items          # 创建投票事项
GET    /api/issues/:id/vote-items          # 获取投票事项列表
PUT    /api/issues/:id/vote-items/:itemId  # 更新投票事项
DELETE /api/issues/:id/vote-items/:itemId  # 删除投票事项
```

### 10.2 投票配置管理
```
POST   /api/issues/:id/vote-items/:itemId/config    # 配置投票
GET    /api/issues/:id/vote-items/:itemId/config    # 获取配置
```

### 10.3 投票执行管理
```
POST   /api/issues/:id/vote-items/:itemId/vote      # 提交投票
GET    /api/issues/:id/vote-items/:itemId/results   # 获取结果
POST   /api/issues/:id/vote-items/:itemId/close     # 手动截止
POST   /api/issues/:id/vote-items/:itemId/judge     # 判断结果
```

### 10.4 选项管理
```
POST   /api/issues/:id/vote-items/:itemId/options     # 添加选项
PUT    /api/issues/:id/vote-items/:itemId/options/:oid # 更新选项
DELETE /api/issues/:id/vote-items/:itemId/options/:oid # 删除选项