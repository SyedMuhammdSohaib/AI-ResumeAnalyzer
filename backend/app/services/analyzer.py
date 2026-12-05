import asyncio
import logging
import math
import re
import time
from dataclasses import dataclass

import groq
import httpx
import openai

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_groq import ChatGroq
from langchain_openai import ChatOpenAI

from . import app_settings
from ..config import (
    GEMINI_API_KEY,
    GEMINI_MODEL,
    GROQ_API_KEY,
    GROQ_FALLBACK_MODEL,
    GROQ_FALLBACK_MODELS,
    GROQ_MODEL,
    OPENROUTER_API_KEY,
    OPENROUTER_MODEL,
)
from ..schemas import (
    CoverLetter,
    ImprovedLine,
    ImproveResult,
    InterviewPrep,
    Language,
    ResumeAnalysis,
    RewriteResult,
    SkillRoadmap,
)

AI_TIMEOUT_SECONDS = 90

logger = logging.getLogger("resume-analyzer")

SYSTEM_PROMPT = """You are an expert resume reviewer and ATS (Applicant Tracking System) specialist.
Analyze the resume provided by the user with strict, honest, actionable feedback.

Scoring rules:
- ats_score: overall ATS-friendliness, 0-100. Penalize vague wording, missing keywords,
  poor structure, and lack of quantified achievements. Reward clear sections, strong action
  verbs, metrics, and relevant keywords.
- section_scores: independent 0-100 scores for skills, experience, education, formatting.
- strengths: 3-6 concrete things the resume does well.
- weaknesses: 2-5 concrete problems (be specific and honest).
- suggestions: 4-8 actionable bullets the candidate can apply directly, e.g.
  "Replace 'Responsible for X' with 'Led X, achieving Y%'".
- skills: extract the hard/technical skills mentioned (8-15 items, short names).
- summary: 2-3 sentence honest overall assessment.
- If a job description is given: job_match.match_percentage = how well this resume fits
  the JD (0-100) and job_match.missing_keywords = important JD keywords absent from the
  resume. If no job description is given, set job_match to null.

Be concise. Never invent employers or facts not present in the resume.

Output language: {language_rule}"""

USER_PROMPT = """Resume:
\"\"\"
{resume_text}
\"\"\"

{jd_section}Respond with the structured analysis."""

LANGUAGE_RULES: dict[str, str] = {
    "English": "Write all feedback in English.",
    "Roman Urdu": (
        "Write summary, ats_reason, strengths, weaknesses and suggestions in simple "
        "Roman Urdu (Urdu written with English letters, e.g. 'Aapka resume achha hai')."
    ),
    "Urdu": (
        "Write summary, ats_reason, strengths, weaknesses and suggestions in simple "
        "Urdu using Urdu script."
    ),
    "Hindi": (
        "Write summary, ats_reason, strengths, weaknesses and suggestions in simple "
        "Hindi using Devanagari script."
    ),
}
SKILLS_RULE = (
    " Keep skills and missing_keywords in English, and keep quoted resume phrases "
    "in their original wording."
)

REWRITE_SYSTEM_PROMPT = """You are an expert resume writer.
The user gives you one line or bullet point from their resume. Rewrite it into exactly
3 stronger alternatives for a resume, in English.

Rules:
- Start with a strong action verb (Led, Built, Designed, Improved, Reduced...).
- Be specific and concise: one line each, no more than 30 words.
- Show impact. If the original has no numbers, you may use a clear placeholder like
  "[X]%" or "[N] users" so the candidate can fill in their real figure. Never invent
  concrete numbers, employers, or technologies that are not in the original.
- If a job description is given, naturally use its relevant keywords where truthful.
- Output exactly 3 lines, one rewrite per line, and nothing else: no intro, no
  numbering, no bullet symbols, no explanations."""

REWRITE_USER_PROMPT = """Original line:
\"\"\"
{text}
\"\"\"

{jd_section}Rewrite it."""

IMPROVE_SYSTEM_PROMPT = """You are an expert resume writer.
Read the resume and find its 4-8 weakest lines: vague bullet points, lines without a strong
action verb, lines that list duties instead of results, or lines with no measurable impact.
For each one, write a stronger version for the resume, in English.

Rules for the improved line:
- Start with a strong action verb (Led, Built, Designed, Improved, Reduced...).
- One line, no more than 30 words, focused on impact.
- If there is no number, you may use a placeholder like "[X]%" or "[N] users" for the
  candidate to fill in. Never invent concrete numbers, employers, or technologies.
- If a job description is given, use its relevant keywords where truthful.

Output format, repeated for every weak line, and nothing else:
ORIGINAL: <the weak line copied exactly as written in the resume>
IMPROVED: <the stronger version>
WHY: <one short sentence on what was weak>
"""

IMPROVE_USER_PROMPT = """Resume:
\"\"\"
{resume_text}
\"\"\"

{jd_section}Find and improve the weakest lines."""

IMPROVED_CV_SYSTEM_PROMPT = """You are an expert resume writer.
Rewrite the candidate's whole resume into a stronger, ATS-friendly version in English.

Content rules:
- Keep every real fact: name, contact details, employers, job titles, dates, degrees,
  schools, projects, certifications and skills. Never invent any of them.
- Rewrite weak bullet points with strong action verbs and a focus on impact. Where a
  number would help but none is given, use a placeholder like "[X]%" or "[N] users".
- Add a 2-3 line professional summary at the top if there is none (facts only).
- If a job description is given, use its relevant keywords where truthful.
- If approved rewrites are given, use them for those lines.

Output format: plain markdown using ONLY these elements, with no code fences and no
commentary before or after:
# Full Name
contact line (email | phone | city | links)
## SECTION NAME
### Job Title | Company | Dates
- bullet point
plain text line (for the summary or skills)
"""

IMPROVED_CV_USER_PROMPT = """Resume:
\"\"\"
{resume_text}
\"\"\"

{jd_section}{rewrites_section}Write the improved resume."""

COVER_LETTER_SYSTEM_PROMPT = """You are an expert career coach who writes cover letters.
Write a professional, warm cover letter in English for the candidate below, tailored to
the job description.

Rules:
- 250-350 words, 3-4 short paragraphs, plain text (no markdown).
- Start with "Dear Hiring Manager," unless the job description names a person.
- Connect 2-3 of the candidate's real achievements and skills to the job's needs.
- Use only facts from the resume. Never invent employers, degrees, numbers or skills.
- End with a polite call to action and sign off with the candidate's name from the resume
  (use "[Your Name]" if no name is found)."""

COVER_LETTER_USER_PROMPT = """Resume:
\"\"\"
{resume_text}
\"\"\"

Job Description:
\"\"\"
{job_description}
\"\"\"

Write the cover letter."""


ROADMAP_SYSTEM_PROMPT = """You are an experienced career coach and technical mentor.
Compare the candidate's resume with their target role and build a practical learning
roadmap for the skills they are missing.

Rules:
- target_role: the role the roadmap aims at. Use the job description or the target role
  given by the user; if neither is given, pick the most natural next role for this resume.
- summary: 2-3 sentences on where the candidate stands and what to focus on.
- current_skills: 5-12 relevant skills the resume already shows (short names).
- gaps: 3-7 missing or weak skills, most important first. For each:
  - skill: short name (e.g. "Docker", "System design").
  - priority: High, Medium or Low, by how much it matters for the target role.
  - time_estimate: realistic part-time estimate, e.g. "2 weeks" or "1-2 months".
  - why: one sentence on why it matters for this role.
  - steps: 3-5 concrete learning steps, ending with a small project to prove the skill.
  - resources: 2-3 well-known FREE resources by name, e.g. "Official Docker docs:
    Get started" or "freeCodeCamp YouTube: Docker course". No URLs, and never invent a
    resource you are not sure exists.
- total_time: overall estimate to close the gaps part-time, e.g. "3-4 months".
- Never claim the candidate has a skill that is not in the resume.

Output language: write summary, why and steps in {language}. Keep skill names,
target_role and resource names in English."""

ROADMAP_USER_PROMPT = """Resume:
\"\"\"
{resume_text}
\"\"\"

{target_section}Build the skill gap roadmap."""

ROADMAP_LANGUAGES: dict[str, str] = {
    "English": "English",
    "Roman Urdu": "simple Roman Urdu (Urdu written with English letters)",
    "Urdu": "simple Urdu using Urdu script",
    "Hindi": "simple Hindi using Devanagari script",
}


INTERVIEW_SYSTEM_PROMPT = """You are an experienced hiring manager preparing a candidate for an
interview. Using their resume and the target role, write the questions they are most likely
to be asked, with a strong sample answer for each.

Rules:
- target_role: the role the interview is for. Use the job description or the target role
  given by the user; if neither is given, pick the most natural next role for this resume.
- questions: exactly {count} questions, a mix of these categories:
  - Technical: skills and tools the role needs, ideally ones on the resume.
  - Experience: about specific jobs or projects on the resume ("Tell me about ...").
  - Behavioral: teamwork, conflict, failure, learning ("Tell me about a time ...").
  - Situational: what the candidate would do in a realistic scenario for this role.
  Spread the questions across the categories as evenly as the number allows; with 6 or
  more questions, include at least two Technical, two Experience and two Behavioral.
- For each question:
  - question: what the interviewer would actually say, one or two sentences.
  - category: one of Technical, Experience, Behavioral, Situational.
  - why: one sentence on what the interviewer wants to learn.
  - sample_answer: a first-person answer of 60-120 words, built ONLY from facts in the
    resume. Use the STAR method (situation, task, action, result) for Behavioral and
    Experience questions. If a number would help but is not in the resume, use a
    placeholder like "[X]%" so the candidate fills in their real figure. Never invent
    employers, projects, tools or results.
  - tip: one short practical tip for answering well.

Output language: write question and sample_answer in English, as the interview will be.
Write why and tip in {language}."""

INTERVIEW_USER_PROMPT = """Resume:
\"\"\"
{resume_text}
\"\"\"

{target_section}Write exactly {count} interview questions."""

MAX_INTERVIEW_QUESTIONS = 30


GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"


@dataclass(frozen=True)
class _Target:
    provider: str  # "groq", "gemini" or "openrouter"
    model: str

    def __str__(self) -> str:
        return f"{self.provider}:{self.model}"


def configured_targets() -> list[_Target]:
    """Every model set up in the environment, in the default order: GROQ_MODEL, the Groq
    fallbacks, then Gemini and OpenRouter."""
    if not GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is not set. Add it to backend/.env")
    if not GROQ_MODEL:
        raise RuntimeError("GROQ_MODEL is not set. Add it to backend/.env")
    targets: list[_Target] = []
    for model in [GROQ_MODEL, GROQ_FALLBACK_MODEL, *GROQ_FALLBACK_MODELS]:
        if model and _Target("groq", model) not in targets:
            targets.append(_Target("groq", model))
    if GEMINI_API_KEY and GEMINI_MODEL:
        targets.append(_Target("gemini", GEMINI_MODEL))
    if OPENROUTER_API_KEY and OPENROUTER_MODEL:
        targets.append(_Target("openrouter", OPENROUTER_MODEL))
    return targets


MODEL_ORDER_SETTING = "model_order"


def apply_model_order(configured: list[_Target], saved: dict | None) -> list[_Target]:
    """Put the configured models in the order an admin saved, without the ones they turned
    off. Models added to the environment later go at the end. Saved entries for models that
    are no longer configured are ignored, and if everything is off the default order is used,
    so the app is never left without a model."""
    if not saved:
        return configured
    by_id = {str(t): t for t in configured}
    ordered = [by_id[i] for i in saved.get("order", []) if i in by_id]
    ordered += [t for t in configured if t not in ordered]
    disabled = set(saved.get("disabled", []))
    return [t for t in ordered if str(t) not in disabled] or configured


async def _targets() -> list[_Target]:
    return apply_model_order(configured_targets(), await app_settings.get(MODEL_ORDER_SETTING))


class _CompatChat(ChatOpenAI):
    """Gemini and OpenRouter through their OpenAI-compatible APIs. Structured output uses
    tool calling, which those APIs and their free models support more widely than JSON schema."""

    def with_structured_output(self, schema=None, **kwargs):
        kwargs.setdefault("method", "function_calling")
        return super().with_structured_output(schema, **kwargs)


def _llm(target: _Target, temperature: float, max_retries: int = 1, timeout: float | None = None):
    # One retry only by default: on a rate limit, switching to the next model beats waiting.
    if target.provider == "groq":
        return ChatGroq(
            api_key=GROQ_API_KEY,
            model=target.model,
            temperature=temperature,
            max_retries=max_retries,
            timeout=timeout,
        )
    api_key, base_url = {
        "gemini": (GEMINI_API_KEY, GEMINI_BASE_URL),
        "openrouter": (OPENROUTER_API_KEY, OPENROUTER_BASE_URL),
    }[target.provider]
    return _CompatChat(
        api_key=api_key,
        base_url=base_url,
        model=target.model,
        temperature=temperature,
        max_retries=max_retries,
        timeout=timeout,
    )


def _jd_section(job_description: str | None, heading: str) -> str:
    if job_description and job_description.strip():
        return f"{heading}:\n\"\"\"\n{job_description.strip()}\n\"\"\"\n\n"
    return "No job description provided.\n\n"


class AIServiceError(RuntimeError):
    """An AI failure with a message that is safe and useful to show to the user."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _groq_error_message(exc: Exception) -> AIServiceError | None:
    if isinstance(exc, groq.AuthenticationError):
        return AIServiceError(
            "Groq rejected the API key. Check GROQ_API_KEY (no spaces or quotes).", 503
        )
    if isinstance(exc, groq.NotFoundError):
        return AIServiceError(
            f"Groq model '{GROQ_MODEL}' was not found. Check GROQ_MODEL.", 503
        )
    if isinstance(exc, groq.PermissionDeniedError):
        return AIServiceError(
            f"Your Groq account cannot use model '{GROQ_MODEL}'. Try another GROQ_MODEL.", 503
        )
    if isinstance(exc, groq.RateLimitError):
        return _rate_limit_error(exc)
    if isinstance(exc, (groq.APIConnectionError, groq.APITimeoutError)):
        return AIServiceError("Could not connect to Groq. Please try again.", 502)
    if isinstance(exc, groq.BadRequestError):
        return AIServiceError(f"Groq rejected the request: {str(exc)[:300]}", 502)
    return None


_RETRY_IN = re.compile(r"try again in ((?:\d+(?:\.\d+)?[hms])+)", re.I)
_DURATION_PART = re.compile(r"(\d+(?:\.\d+)?)([hms])")


def _rate_limit_error(exc: Exception) -> AIServiceError:
    """Explain a Groq rate limit, with the wait time Groq reports when it gives one."""
    text = str(exc)
    if "per day" in text.lower() or "(TPD)" in text or "(RPD)" in text:
        message = "The free AI limit for today has been used up."
    else:
        message = "The free AI limit has been reached for the moment."
    if match := _RETRY_IN.search(text):
        seconds = sum(
            float(value) * {"h": 3600, "m": 60, "s": 1}[unit]
            for value, unit in _DURATION_PART.findall(match.group(1))
        )
        if seconds < 60:
            message += f" Please try again in {max(1, math.ceil(seconds))} seconds."
        else:
            message += f" Please try again in {math.ceil(seconds / 60)} minutes."
    else:
        message += " Please wait a minute and try again."
    return AIServiceError(message, 429)


RATE_LIMIT_ERRORS = (groq.RateLimitError, openai.RateLimitError)


MODEL_CHECK_TIMEOUT_SECONDS = 20


def _error_text(exc: Exception) -> str:
    """The error plus the provider's response body, which can hold the real reason
    (Gemini, for example, sends its quota details as a JSON list the SDK doesn't show)."""
    text = str(exc)
    response = getattr(exc, "response", None)
    if response is not None:
        try:
            text += " " + response.text
        except Exception:  # streamed or already-closed responses have no text
            pass
    return text


def _check_problem(exc: Exception) -> tuple[str, str]:
    """(status, message) for a model that failed the admin check."""
    text = _error_text(exc)
    if isinstance(exc, RATE_LIMIT_ERRORS):
        if re.search(r"limit[\"':\s]*0\b", text):
            return "error", (
                "This model has no free quota on your account (limit 0). Pick another model."
            )
        return "limited", (
            f"Rate limited right now. It works, but is busy or used up. ({text[:160]})"
        )
    if isinstance(exc, (groq.NotFoundError, openai.NotFoundError)):
        return "error", "Model not found. Check the model name."
    if isinstance(exc, (groq.AuthenticationError, openai.AuthenticationError)):
        return "error", "API key rejected. Check the key."
    if isinstance(exc, (groq.PermissionDeniedError, openai.PermissionDeniedError)):
        return "error", "This account can't use this model."
    timeouts = (
        asyncio.TimeoutError,
        httpx.TimeoutException,
        groq.APITimeoutError,
        openai.APITimeoutError,
    )
    if isinstance(exc, timeouts):
        return "error", (
            f"No answer within {MODEL_CHECK_TIMEOUT_SECONDS} seconds. The model may be overloaded "
            "or slow; try again, or pick a lighter model."
        )
    if isinstance(exc, (groq.APIStatusError, openai.APIStatusError)):
        return "error", f"The provider answered {exc.status_code}: {text[:200]}"
    return "error", f"{type(exc).__name__}: {text[:200]}"


GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"
CHECK_PROMPT = "Reply with the single word OK."


def _groq_usage(headers) -> dict | None:
    """Groq's rate-limit headers: requests are per day, tokens per minute."""
    try:
        return {
            "requests_limit": int(headers["x-ratelimit-limit-requests"]),
            "requests_remaining": int(headers["x-ratelimit-remaining-requests"]),
            "requests_reset": headers.get("x-ratelimit-reset-requests", ""),
            "tokens_limit": int(headers["x-ratelimit-limit-tokens"]),
            "tokens_remaining": int(headers["x-ratelimit-remaining-tokens"]),
            "tokens_reset": headers.get("x-ratelimit-reset-tokens", ""),
        }
    except (KeyError, ValueError):
        return None


async def _check_groq(model: str) -> tuple[str, str, dict | None]:
    """Call Groq directly so its rate-limit headers (today's usage) can be read."""
    async with httpx.AsyncClient(timeout=MODEL_CHECK_TIMEOUT_SECONDS) as client:
        response = await client.post(
            GROQ_CHAT_URL,
            headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
            json={
                "model": model,
                "messages": [{"role": "user", "content": CHECK_PROMPT}],
                "max_tokens": 5,
            },
        )
    usage = _groq_usage(response.headers)
    if response.status_code == 200:
        return "ok", "Working.", usage
    if response.status_code == 429:
        return "limited", "Rate limited right now. It works, but is busy or used up.", usage
    if response.status_code == 404:
        return "error", "Model not found. Check the model name.", None
    if response.status_code == 401:
        return "error", "API key rejected. Check the key.", None
    if response.status_code == 403:
        return "error", "This account can't use this model.", None
    return "error", f"Groq answered {response.status_code}: {response.text[:200]}", usage


async def check_models() -> list[dict]:
    """Send a tiny prompt to every configured model at once, in the order the app uses them
    (turned-off models last), with today's usage where the provider reports it."""
    configured = configured_targets()
    active = await _targets()
    ordered = active + [t for t in configured if t not in active]

    async def check(target: _Target) -> dict:
        started = time.perf_counter()
        usage = None
        try:
            if target.provider == "groq":
                status, message, usage = await _check_groq(target.model)
            else:
                # No retries here: a retry would wait out a rate limit and hide the real error.
                llm = _llm(target, 0, max_retries=0, timeout=MODEL_CHECK_TIMEOUT_SECONDS)
                await asyncio.wait_for(
                    llm.ainvoke(CHECK_PROMPT), timeout=MODEL_CHECK_TIMEOUT_SECONDS + 5
                )
                status, message = "ok", "Working."
        except Exception as exc:  # every failure is reported, not raised
            status, message = _check_problem(exc)
        return {
            "id": str(target),
            "provider": target.provider,
            "model": target.model,
            "enabled": target in active,
            "status": status,
            "message": message,
            "seconds": round(time.perf_counter() - started, 1),
            "usage": usage,
        }

    return list(await asyncio.gather(*(check(t) for t in ordered)))


async def _run(build, inputs: dict, temperature: float = 0):
    """Run the chain build(llm) makes on the first model, moving down the list of fallback
    models whenever one is rate limited."""
    rate_limited: Exception | None = None
    for target in await _targets():
        try:
            chain = build(_llm(target, temperature))
            result = await asyncio.wait_for(chain.ainvoke(inputs), timeout=AI_TIMEOUT_SECONDS)
            if rate_limited:
                logger.info("Answered by fallback model %s", target)
            return result
        except asyncio.TimeoutError as exc:
            raise AIServiceError("AI request timed out. Please try again.", 504) from exc
        except RATE_LIMIT_ERRORS as exc:
            logger.warning("Model %s is rate limited", target)
            rate_limited = rate_limited or exc
        except Exception as exc:
            if rate_limited:
                # A fallback failed for another reason (e.g. a wrong model name): try the next
                # one, and if none works, report the main model's limit, which is the real cause.
                logger.warning("Fallback model %s failed: %s", target, exc)
                continue
            friendly = _groq_error_message(exc)
            if friendly:
                raise friendly from exc
            raise RuntimeError(f"AI request failed: {type(exc).__name__}: {exc}") from exc
    raise _rate_limit_error(rate_limited) from rate_limited


async def analyze_resume(
    resume_text: str, job_description: str | None, language: Language = "English"
) -> ResumeAnalysis:
    language_rule = LANGUAGE_RULES[language]
    if language != "English":
        language_rule += SKILLS_RULE

    prompt = ChatPromptTemplate.from_messages(
        [("system", SYSTEM_PROMPT), ("human", USER_PROMPT)]
    )
    return await _run(
        lambda llm: prompt | llm.with_structured_output(ResumeAnalysis),
        {
            "resume_text": resume_text,
            "jd_section": _jd_section(job_description, "Job Description (analyze fit against this)"),
            "language_rule": language_rule,
        },
    )


async def rewrite_bullet(text: str, job_description: str | None) -> RewriteResult:
    prompt = ChatPromptTemplate.from_messages(
        [("system", REWRITE_SYSTEM_PROMPT), ("human", REWRITE_USER_PROMPT)]
    )
    # Plain text output: more reliable than tool calling for such a small task.
    output: str = await _run(
        lambda llm: prompt | llm | StrOutputParser(),
        {
            "text": text.strip(),
            "jd_section": _jd_section(job_description, "Target job description"),
        },
        temperature=0.4,
    )
    options = [_clean_line(line) for line in output.splitlines()]
    options = [line for line in options if line]
    if not options:
        raise RuntimeError("AI returned an empty rewrite.")
    return RewriteResult(options=options[:3])


def _clean_line(line: str) -> str:
    """Strip list markers, markdown bold and wrapping quotes the model may add."""
    line = re.sub(r"^\s*(?:[-•*]|\d+[.)])\s*", "", line).replace("**", "")
    return line.strip().strip('"').strip()


_IMPROVE_FIELD = re.compile(r"^\s*\**\s*(ORIGINAL|IMPROVED|WHY)\s*\**\s*:\s*\**\s*(.*)$", re.I)


def _parse_improvements(output: str) -> list[ImprovedLine]:
    """Parse ORIGINAL/IMPROVED/WHY blocks from the model's plain text output."""
    lines: list[ImprovedLine] = []
    current: dict[str, str] = {}

    def flush() -> None:
        if current.get("original") and current.get("improved"):
            lines.append(
                ImprovedLine(
                    original=_clean_line(current["original"]),
                    improved=_clean_line(current["improved"]),
                    reason=_clean_line(current.get("why", "")),
                )
            )
        current.clear()

    for raw in output.splitlines():
        match = _IMPROVE_FIELD.match(raw)
        if not match:
            continue
        key, value = match.group(1).lower(), match.group(2)
        if key == "original" and current:
            flush()
        current[key] = value
    flush()
    return lines


async def improve_resume(resume_text: str, job_description: str | None) -> ImproveResult:
    prompt = ChatPromptTemplate.from_messages(
        [("system", IMPROVE_SYSTEM_PROMPT), ("human", IMPROVE_USER_PROMPT)]
    )
    # Plain text output, like the rewriter: more reliable than tool calling.
    output: str = await _run(
        lambda llm: prompt | llm | StrOutputParser(),
        {
            "resume_text": resume_text,
            "jd_section": _jd_section(job_description, "Target job description"),
        },
        temperature=0.3,
    )
    lines = _parse_improvements(output)
    if not lines:
        raise RuntimeError("AI returned no improvements.")
    return ImproveResult(lines=lines)


async def write_improved_resume(
    resume_text: str, job_description: str | None, rewrites: list[ImprovedLine]
) -> str:
    """Return the improved resume as simple markdown (see IMPROVED_CV_SYSTEM_PROMPT)."""
    rewrites_section = ""
    if rewrites:
        pairs = "\n".join(f"- {r.original} => {r.improved}" for r in rewrites)
        rewrites_section = f"Approved rewrites (original => improved):\n{pairs}\n\n"

    prompt = ChatPromptTemplate.from_messages(
        [("system", IMPROVED_CV_SYSTEM_PROMPT), ("human", IMPROVED_CV_USER_PROMPT)]
    )
    markdown: str = await _run(
        lambda llm: prompt | llm | StrOutputParser(),
        {
            "resume_text": resume_text,
            "jd_section": _jd_section(job_description, "Target job description"),
            "rewrites_section": rewrites_section,
        },
        temperature=0.3,
    )
    if "## " not in markdown:
        raise RuntimeError("AI returned a resume without sections.")
    return markdown.strip()


async def write_cover_letter(resume_text: str, job_description: str) -> CoverLetter:
    prompt = ChatPromptTemplate.from_messages(
        [("system", COVER_LETTER_SYSTEM_PROMPT), ("human", COVER_LETTER_USER_PROMPT)]
    )
    letter: str = await _run(
        lambda llm: prompt | llm | StrOutputParser(),
        {"resume_text": resume_text, "job_description": job_description.strip()},
        temperature=0.5,
    )
    return CoverLetter(cover_letter=letter.strip())


async def build_skill_roadmap(
    resume_text: str,
    job_description: str | None,
    target_role: str | None,
    language: Language = "English",
) -> SkillRoadmap:
    prompt = ChatPromptTemplate.from_messages(
        [("system", ROADMAP_SYSTEM_PROMPT), ("human", ROADMAP_USER_PROMPT)]
    )
    return await _run(
        lambda llm: prompt | llm.with_structured_output(SkillRoadmap),
        {
            "resume_text": resume_text,
            "target_section": _target_section(job_description, target_role),
            "language": ROADMAP_LANGUAGES[language],
        },
        temperature=0.2,
    )


def _target_section(job_description: str | None, target_role: str | None) -> str:
    section = ""
    if target_role and target_role.strip():
        section = f"Target role: {target_role.strip()}\n\n"
    if job_description and job_description.strip():
        section += _jd_section(job_description, "Target job description")
    return section or "No target role or job description given.\n\n"


async def write_interview_questions(
    resume_text: str,
    job_description: str | None,
    target_role: str | None,
    language: Language = "English",
    count: int = 10,
) -> InterviewPrep:
    prompt = ChatPromptTemplate.from_messages(
        [("system", INTERVIEW_SYSTEM_PROMPT), ("human", INTERVIEW_USER_PROMPT)]
    )
    prep: InterviewPrep = await _run(
        lambda llm: prompt | llm.with_structured_output(InterviewPrep),
        {
            "resume_text": resume_text,
            "target_section": _target_section(job_description, target_role),
            # Same language descriptions as the roadmap.
            "language": ROADMAP_LANGUAGES[language],
            "count": count,
        },
        temperature=0.3,
    )
    if not prep.questions:
        raise RuntimeError("AI returned no interview questions.")
    # The model sometimes writes one or two extra; keep exactly what was asked for.
    prep.questions = prep.questions[:count]
    return prep
