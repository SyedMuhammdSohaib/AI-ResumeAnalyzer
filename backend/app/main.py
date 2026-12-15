import json
import logging
import os

from collections.abc import AsyncIterator

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException as StarletteHTTPException
from pydantic import TypeAdapter, ValidationError

from .admin import router as admin_router
from .feedback import router as feedback_router
from .config import ALLOWED_ORIGINS, MAX_FILE_SIZE
from .schemas import (
    CoverLetter,
    CvFormat,
    ImprovedCvText,
    ImprovedLine,
    InterviewPrep,
    ImproveResult,
    Language,
    RenderCvRequest,
    ResumeAnalysis,
    RewriteRequest,
    RewriteResult,
    SkillRoadmap,
    UsageToday,
)
from .services.analyzer import (
    MAX_INTERVIEW_QUESTIONS,
    AIServiceError,
    analyze_resume,
    build_skill_roadmap,
    improve_resume,
    write_improved_resume,
    rewrite_bullet,
    write_cover_letter,
    write_interview_questions,
)
from .services.docx_builder import build_docx
from .services.pdf_builder import build_pdf
from .services import usage
from .services.pdf import ResumeValidationError, extract_text
from .monitoring import init_sentry
from .vercel import VercelPathMiddleware

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("resume-analyzer")

# Error reports to Sentry, only when SENTRY_DSN is set. Started before the app is made.
init_sentry()

# The interactive API docs stay available locally but are off on Vercel (production).
ON_VERCEL = bool(os.getenv("VERCEL"))
app = FastAPI(
    title="AI Resume Analyzer API",
    version="1.1.0",
    docs_url=None if ON_VERCEL else "/docs",
    redoc_url=None if ON_VERCEL else "/redoc",
    openapi_url=None if ON_VERCEL else "/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    # Logins are sent as bearer tokens, never cookies, so credentials are not needed.
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(admin_router)
app.include_router(feedback_router)

# Vercel sets VERCEL=1; there, requests can arrive rewritten to the function path.
if ON_VERCEL:
    app.add_middleware(VercelPathMiddleware)


async def _read_resume(file: UploadFile) -> str:
    # File type is checked by extension and content in extract_text.
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File is too large. Maximum size is 5 MB.")

    try:
        return extract_text(file.filename or "", content)
    except ResumeValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


async def ai_quota(request: Request) -> AsyncIterator[None]:
    """Counts the request against the caller's daily AI limit, and gives it back if the
    request fails, so errors never use up the limit."""
    quota = await usage.reserve(request)
    try:
        yield
    except BaseException:
        await usage.refund(quota)
        raise


def _ai_error(exc: RuntimeError) -> HTTPException:
    message = str(exc)
    busy = isinstance(exc, AIServiceError) and exc.status_code == 429
    # logger.error is also an error report in Sentry (when on). Every model being busy
    # is expected on a heavy day, so it is only a warning, not a report.
    (logger.warning if busy else logger.error)("AI request failed: %s", message)
    if "is not set" in message:
        return HTTPException(status_code=503, detail=message)
    if isinstance(exc, AIServiceError):
        return HTTPException(status_code=exc.status_code, detail=exc.message)
    return HTTPException(
        status_code=502,
        detail=f"The AI service could not complete the request ({message[:200]}). Please try again.",
    )


@app.get("/")
async def root() -> dict:
    return {"message": "AI Resume Analyzer API is running.", "docs": "/docs"}


@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}


@app.get("/usage", response_model=UsageToday)
async def usage_today(request: Request) -> UsageToday:
    """How many AI requests the caller has left today. Reading it does not use one."""
    return UsageToday(**await usage.today(request))


@app.post("/analyze", response_model=ResumeAnalysis, dependencies=[Depends(ai_quota)])
async def analyze(
    file: UploadFile = File(..., description="Resume (PDF or DOCX)"),
    job_description: str | None = Form(default=None, max_length=20000),
    language: Language = Form(default="English"),
) -> ResumeAnalysis:
    resume_text = await _read_resume(file)
    logger.info(
        "Analyzing resume: %s (%d chars of text, %s)", file.filename, len(resume_text), language
    )
    try:
        return await analyze_resume(resume_text, job_description, language)
    except RuntimeError as exc:
        raise _ai_error(exc)


@app.post("/rewrite", response_model=RewriteResult, dependencies=[Depends(ai_quota)])
async def rewrite(request: RewriteRequest) -> RewriteResult:
    try:
        return await rewrite_bullet(request.text, request.job_description)
    except RuntimeError as exc:
        raise _ai_error(exc)


@app.post("/improve", response_model=ImproveResult, dependencies=[Depends(ai_quota)])
async def improve(
    file: UploadFile = File(..., description="Resume (PDF or DOCX)"),
    job_description: str | None = Form(default=None, max_length=20000),
) -> ImproveResult:
    resume_text = await _read_resume(file)
    logger.info("Improving weak lines for: %s", file.filename)
    try:
        return await improve_resume(resume_text, job_description)
    except RuntimeError as exc:
        raise _ai_error(exc)


DOCX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
CV_FORMATS = {
    "docx": (build_docx, DOCX_MEDIA_TYPE),
    "pdf": (build_pdf, "application/pdf"),
}
_rewrites_adapter = TypeAdapter(list[ImprovedLine])


def _parse_rewrites(rewrites: str | None) -> list[ImprovedLine]:
    if not rewrites:
        return []
    try:
        return _rewrites_adapter.validate_python(json.loads(rewrites))
    except (ValueError, ValidationError):
        raise HTTPException(status_code=422, detail="Invalid rewrites data.")


async def _improved_markdown(
    file: UploadFile, job_description: str | None, rewrites: str | None
) -> str:
    approved = _parse_rewrites(rewrites)
    resume_text = await _read_resume(file)
    logger.info("Writing improved CV for: %s", file.filename)
    try:
        return await write_improved_resume(resume_text, job_description, approved)
    except RuntimeError as exc:
        raise _ai_error(exc)


def _cv_file(markdown: str, format: CvFormat) -> Response:
    build, media_type = CV_FORMATS[format]
    return Response(
        content=build(markdown),
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="improved-resume.{format}"'},
    )


@app.post("/improved-cv", dependencies=[Depends(ai_quota)])
async def improved_cv(
    file: UploadFile = File(..., description="Resume (PDF or DOCX)"),
    job_description: str | None = Form(default=None, max_length=20000),
    rewrites: str | None = Form(default=None, max_length=50000),
    format: CvFormat = Form(default="docx"),
) -> Response:
    """Rewrite the whole resume with AI and return it as a Word (.docx) or PDF file."""
    return _cv_file(await _improved_markdown(file, job_description, rewrites), format)


@app.post("/improved-cv/markdown", response_model=ImprovedCvText, dependencies=[Depends(ai_quota)])
async def improved_cv_markdown(
    file: UploadFile = File(..., description="Resume (PDF or DOCX)"),
    job_description: str | None = Form(default=None, max_length=20000),
    rewrites: str | None = Form(default=None, max_length=50000),
) -> ImprovedCvText:
    """Rewrite the whole resume with AI and return the text, so it can be rendered
    as both .docx and PDF with /render-cv without calling the AI twice."""
    return ImprovedCvText(markdown=await _improved_markdown(file, job_description, rewrites))


@app.post("/render-cv")
async def render_cv(request: RenderCvRequest) -> Response:
    """Turn improved-CV markdown into a .docx or PDF file. No AI call."""
    return _cv_file(request.markdown, request.format)


@app.post("/cover-letter", response_model=CoverLetter, dependencies=[Depends(ai_quota)])
async def cover_letter(
    file: UploadFile = File(..., description="Resume (PDF or DOCX)"),
    job_description: str = Form(..., min_length=20, max_length=20000),
) -> CoverLetter:
    resume_text = await _read_resume(file)
    logger.info("Writing cover letter for: %s", file.filename)
    try:
        return await write_cover_letter(resume_text, job_description)
    except RuntimeError as exc:
        raise _ai_error(exc)


@app.post("/skill-roadmap", response_model=SkillRoadmap, dependencies=[Depends(ai_quota)])
async def skill_roadmap(
    file: UploadFile = File(..., description="Resume (PDF or DOCX)"),
    job_description: str | None = Form(default=None, max_length=20000),
    target_role: str | None = Form(default=None, max_length=200),
    language: Language = Form(default="English"),
) -> SkillRoadmap:
    resume_text = await _read_resume(file)
    logger.info("Building skill roadmap for: %s (%s)", file.filename, language)
    try:
        return await build_skill_roadmap(resume_text, job_description, target_role, language)
    except RuntimeError as exc:
        raise _ai_error(exc)


@app.post("/interview-questions", response_model=InterviewPrep, dependencies=[Depends(ai_quota)])
async def interview_questions(
    file: UploadFile = File(..., description="Resume (PDF or DOCX)"),
    job_description: str | None = Form(default=None, max_length=20000),
    target_role: str | None = Form(default=None, max_length=200),
    language: Language = Form(default="English"),
    count: int = Form(default=10, ge=1, le=MAX_INTERVIEW_QUESTIONS),
) -> InterviewPrep:
    resume_text = await _read_resume(file)
    logger.info("Writing %d interview questions for: %s (%s)", count, file.filename, language)
    try:
        return await write_interview_questions(
            resume_text, job_description, target_role, language, count
        )
    except RuntimeError as exc:
        raise _ai_error(exc)


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request, exc: StarletteHTTPException):
    content: dict = {"detail": exc.detail}
    if exc.status_code == 404:
        # Helps debug hosting/routing problems: shows the path the app actually saw.
        content["path"] = request.url.path
        content["query"] = request.url.query
    return JSONResponse(status_code=exc.status_code, content=content, headers=exc.headers)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request, exc: Exception):  # pragma: no cover
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})
