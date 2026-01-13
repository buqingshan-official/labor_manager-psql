package models

import (
	"time"
)

type User struct {
	ID           int     `json:"id"`
	Nickname     string  `json:"nickname"`
	WechatID     string  `json:"wechat"`
	Password     string  `json:"password"`
	Role         string  `json:"role"`
	Status       *string `json:"status,omitempty"`
	Department   *string `json:"department,omitempty"`
	OrgPosition  *string `json:"org_position,omitempty"`
	WorkPosition *string `json:"work_position,omitempty"`
	Introduction *string `json:"introduction,omitempty"`
	CreatedAt    *string `json:"created_at,omitempty"`
}

type Labor struct {
	ID           int64   `json:"id"`
	Name         string  `json:"name"`
	WorkerWechat string  `json:"worker_wechat"`
	StartAt      string  `json:"start_at"`
	EndAt        *string `json:"end_at,omitempty"`
	Weight       float64 `json:"weight"`
	Points       float64 `json:"points"`
	IsOvertime   bool    `json:"is_overtime"`
	Content      *string `json:"content,omitempty"`
	Images       *string `json:"images,omitempty"`   // 图片文件名列表
	Nickname     *string `json:"nickname,omitempty"` // 联表 users
}

// —— 新增 Evaluation 模型 ——
type Evaluation struct {
	ID          int64     `json:"id"`
	LaborID     int64     `json:"labor_id"`
	EvaluatorID int       `json:"evaluator_id"`
	EvalCoeff   float64   `json:"eval_coeff"`
	Reason      string    `json:"reason"`
	Evidence    string    `json:"evidence"`
	Images      *string   `json:"images,omitempty"` // 图片文件名列表
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
	/*
		// 联表冗余字段，仅查询时用
		EvaluatorName  string            `json:"evaluator_name,omitempty"`
		LaborName      string            `json:"labor_name,omitempty"`
		MemberNickname string            `json:"member_nickname,omitempty"`
		OriginalPoints float64           `json:"original_points,omitempty"`
		Images         []EvaluationImage `json:"images,omitempty"`
	*/
}

type EvaluationImage struct {
	ID           int64  `json:"id"`
	EvaluationID int64  `json:"evaluation_id"`
	ImagePath    string `json:"image_path"`
}

// —— 意见系统模型 ——

// Issue 议题表
type Issue struct {
	ID                      int64     `json:"id"`
	Title                   string    `json:"title"`
	IsEmergency             bool      `json:"is_emergency"`
	Type                    string    `json:"type"` // 周报、公开周报、财务汇报等
	Content                 string    `json:"content"`
	VotingProposal          string    `json:"voting_proposal"` // 表决内容概述
	ProposerID              int       `json:"proposer_id"`
	DeputyID                *int      `json:"deputy_id,omitempty"`
	SubmissionTargets       string    `json:"submission_targets"` // 全体成员、东莞成员、自选成员列表 (JSON)
	VotingDate              string    `json:"voting_date"`
	Status                  string    `json:"status"`           // 征求意见中、待表决、已表决通过等
	DecisionHistory         string    `json:"decision_history"` // JSON 数组
	ReadPercentage          float64   `json:"read_percentage"`
	ExecutorID              *int      `json:"executor_id,omitempty"`
	PublicDiscussionWorthy  []int     `json:"public_discussion_worthy"`
	NoPublicDiscussionValue []int     `json:"no_public_discussion_value"`
	ApproveConventionVote   []int     `json:"approve_convention_vote"`
	OpposeConventionVote    []int     `json:"oppose_convention_vote"`
	CreatedAt               time.Time `json:"created_at"`
	UpdatedAt               time.Time `json:"updated_at"`
}

// Opinion 意见表
type Opinion struct {
	ID        int64     `json:"id"`
	IssueID   int64     `json:"issue_id"`
	UserID    int       `json:"user_id"`
	Content   string    `json:"content"`
	Category  string    `json:"category"` // 补充事实材料等
	ParentID  *int64    `json:"parent_id,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

// Vote 投票表
type Vote struct {
	ID        int64     `json:"id"`
	IssueID   int64     `json:"issue_id"`
	UserID    int       `json:"user_id"`
	Vote      string    `json:"vote"` // 支持、反对
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// Decision 表决表
type Decision struct {
	ID                int64     `json:"id"`
	IssueID           int64     `json:"issue_id"`
	Deadline          time.Time `json:"deadline"`
	JudgmentType      string    `json:"judgment_type"` // 50%通过等
	Executors         string    `json:"executors"`     // JSON 数组
	ExecutionDeadline time.Time `json:"execution_deadline"`
	Result            string    `json:"result"` // 通过、未通过、暂缓
	CreatedAt         time.Time `json:"created_at"`
}

// Attachment 附件表
type Attachment struct {
	ID        int64     `json:"id"`
	IssueID   int64     `json:"issue_id"`
	FilePath  string    `json:"file_path"`
	FileType  string    `json:"file_type"` // 文档、图片等
	CreatedAt time.Time `json:"created_at"`
}

// VoteItem 投票事项表
type VoteItem struct {
	ID           int       `json:"id"`
	Title        string    `json:"title"`
	Content      string    `json:"content"`
	IssueID      int       `json:"issue_id"`
	RolesIDs     []int     `json:"roles_ids,omitempty"` // 票权人ID数组
	Type         string    `json:"type"`                // single, multi_single, multi_fixed, multi_unlimited
	Status       string    `json:"status"`              // draft, valid, passed, failed, deferred, cancelled
	CriteriaType string    `json:"criteria_type"`
	Result       string    `json:"result"`
	CreatedBy    int       `json:"created_by"`
	UpdatedBy    int       `json:"updated_by"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

// VoteOption 投票选项表
type VoteOption struct {
	ID        int    `json:"id"`
	ItemID    int    `json:"item_id"` // 关联 vote_items.id
	OptionSeq int    `json:"option_seq"`
	Title     string `json:"title"`
	Content   string `json:"content"`
}

// VoteConfig 投票配置表
type VoteConfig struct {
	ItemID            int       `json:"item_id"`
	CountsVisibleTime string    `json:"counts_visible_time"` // always, after_vote, after_deadline, never
	DetailVisibleTime string    `json:"detail_visible_time"`
	CreatedAt         time.Time `json:"created_at"`
	CreatedBy         int       `json:"created_by"`
	DeadlineAt        time.Time `json:"deadline_at"`
	ModifyLimit       int       `json:"modify_limit"`
	AllowAbstain      bool      `json:"allow_abstain"`
	RequireReason     bool      `json:"require_reason"`
	PassCondition     string    `json:"pass_condition"` // JSONB
	TargetCount       int       `json:"target_count"`
	MinChoices        int       `json:"min_choices"`
	MaxChoices        int       `json:"max_choices"`
	RolesDefine       string    `json:"roles_define"` // 票权范围的设定，默认 '已成为正式成员&&线下已7天'
}

// VoteRecord 投票记录表
type VoteRecord struct {
	ID        int       `json:"id"`
	ItemID    int       `json:"item_id"`
	RoleID    int       `json:"role_id"`
	OptionSeq int       `json:"option_seq"`
	Value     string    `json:"value"` // for, against, abstain
	Retime    int       `json:"retime"`
	Reason    string    `json:"reason"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// Favorite 收藏表
type Favorite struct {
	ID      int64 `json:"id"`
	UserID  int   `json:"user_id"`
	IssueID int64 `json:"issue_id"`
}

// ReadStatus 已读状态表
type ReadStatus struct {
	ID      int64     `json:"id"`
	UserID  int       `json:"user_id"`
	IssueID int64     `json:"issue_id"`
	ReadAt  time.Time `json:"read_at"`
}
