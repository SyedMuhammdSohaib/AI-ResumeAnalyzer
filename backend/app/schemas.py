from typing import Literal

from pydantic import BaseModel, Field


class SectionScores(BaseModel):
    skills: int = Field(ge=0, le=100)
    experience: int = Field(ge=0, le=100)
    education: int = Field(ge=0, le=100)
    formatting: int = Field(ge=0, le=100)


class JobMatch(BaseModel):
    match_percentage: int = Field(ge=0, le=100)
    missing_keywords: list[str]


class ResumeAnalysis(BaseModel):
    summary: str
    skills: list[str]
    strengths: list[str]
    weaknesses: list[str]
    ats_score: int = Field(ge=0, le=100)
    ats_reason: str
    section_scores: SectionScores
    suggestions: list[str]
    job_match: JobMatch | None = None


Language = Literal["English", "Roman Urdu", "Urdu", "Hindi"]


class RewriteRequest(BaseModel):
    text: str = Field(min_length=3, max_length=1000)
    job_description: str | None = Field(default=None, max_length=20000)


class RewriteResult(BaseModel):
    options: list[str]


class CoverLetter(BaseModel):
    cover_letter: str


class ImprovedLine(BaseModel):
    original: str
    improved: str
    reason: str


class ImproveResult(BaseModel):
    lines: list[ImprovedLine]


class SkillGap(BaseModel):
    skill: str
    priority: Literal["High", "Medium", "Low"]
    time_estimate: str
    why: str
    steps: list[str]
    resources: list[str]


class SkillRoadmap(BaseModel):
    target_role: str
    summary: str
    current_skills: list[str]
    gaps: list[SkillGap]
    total_time: str


CvFormat = Literal["docx", "pdf"]


class ImprovedCvText(BaseModel):
    markdown: str


class RenderCvRequest(BaseModel):
    markdown: str = Field(min_length=1, max_length=30000)
    format: CvFormat = "docx"


class InterviewQuestion(BaseModel):
    question: str
    category: Literal["Technical", "Behavioral", "Experience", "Situational"]
    why: str
    sample_answer: str
    tip: str


class InterviewPrep(BaseModel):
    target_role: str
    questions: list[InterviewQuestion]


class UsageToday(BaseModel):
    """Today's AI requests. limit None = no daily limit; used/remaining None = unknown."""

    limit: int | None
    used: int | None
    remaining: int | None
    guest: bool


# --- Feedback (supabase/feedback.sql) ---

Platform = Literal["web", "android"]
# The tools whose results can be voted on. Only the name is stored, never the result.
FeedbackTool = Literal[
    "analysis", "cover_letter", "interview", "roadmap", "bullet_rewriter", "auto_improve"
]
MAX_FEEDBACK_COMMENT = 500


class RatingRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=MAX_FEEDBACK_COMMENT)
    platform: Platform


class HelpfulRequest(BaseModel):
    tool: FeedbackTool
    helpful: bool
    platform: Platform


class FeedbackSaved(BaseModel):
    saved: bool


class FeedbackComment(BaseModel):
    rating: int
    comment: str
    platform: str
    created_at: str
    # Whether it came from an account or a guest. Who exactly is not shown.
    account: bool


class ToolFeedback(BaseModel):
    tool: str
    up: int
    down: int


class FeedbackSummary(BaseModel):
    """What the admin dashboard shows. set_up is False until feedback.sql has been run."""

    set_up: bool
    average_rating: float | None
    ratings: int
    people: int
    stars: dict[int, int]
    comments: list[FeedbackComment]
    tools: list[ToolFeedback]
