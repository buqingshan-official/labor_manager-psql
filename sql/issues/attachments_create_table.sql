-- 意见系统 - 附件表
-- 创建日期: 2026-01-06
-- 描述: 存储议题相关的附件文件信息

CREATE TABLE IF NOT EXISTS attachments (
    id SERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL,
    file_path VARCHAR(512) NOT NULL, -- 文件存储路径
    file_type VARCHAR(64) NOT NULL, -- 文件类型：docx、ppt、xls、jpg、png等
    original_name VARCHAR(255), -- 原始文件名
    file_size BIGINT, -- 文件大小（字节）
    uploaded_by INTEGER, -- 上传者ID
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

-- 添加索引
CREATE INDEX IF NOT EXISTS idx_attachments_issue_id ON attachments(issue_id);
CREATE INDEX IF NOT EXISTS idx_attachments_uploaded_by ON attachments(uploaded_by);