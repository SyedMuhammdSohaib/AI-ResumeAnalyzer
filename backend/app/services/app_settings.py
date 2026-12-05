"""Settings admins change from the dashboard, stored in Supabase (supabase/settings.sql).

Each server instance keeps a value for CACHE_SECONDS, so a change reaches every instance
within that time without a database call on every AI request.
"""
import logging
import time
from typing import Any

from . import supabase_admin

logger = logging.getLogger("resume-analyzer")
CACHE_SECONDS = 30
_cache: dict[str, tuple[float, Any]] = {}


async def get(key: str) -> Any:
    cached = _cache.get(key)
    if cached and time.monotonic() - cached[0] < CACHE_SECONDS:
        return cached[1]
    value = None
    if supabase_admin.configured():
        try:
            value = await supabase_admin.get_setting(key)
        except supabase_admin.SupabaseAdminError as exc:
            logger.warning("Could not read setting %s: %s", key, exc.message)
    _cache[key] = (time.monotonic(), value)
    return value


async def put(key: str, value: Any) -> None:
    await supabase_admin.put_setting(key, value)
    _cache[key] = (time.monotonic(), value)
