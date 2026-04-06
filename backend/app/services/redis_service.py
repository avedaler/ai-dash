"""
Redis service for caching and event queuing.
Falls back gracefully if Redis is not available.
"""

import json
from typing import Any, Optional

from app.config import settings

_redis_client = None
_available = None


async def get_redis():
    """Get or create Redis connection. Returns None if unavailable."""
    global _redis_client, _available

    if _available is False:
        return None

    if _redis_client is None:
        try:
            import redis.asyncio as aioredis
            _redis_client = aioredis.from_url(
                settings.REDIS_URL,
                decode_responses=True,
                socket_connect_timeout=2,
            )
            await _redis_client.ping()
            _available = True
        except Exception:
            _available = False
            _redis_client = None
            return None

    return _redis_client


async def cache_get(key: str) -> Optional[str]:
    """Get a value from cache."""
    r = await get_redis()
    if r is None:
        return None
    return await r.get(key)


async def cache_set(key: str, value: str, ttl: int = 300):
    """Set a value in cache with TTL in seconds."""
    r = await get_redis()
    if r is None:
        return
    await r.set(key, value, ex=ttl)


async def publish_event(channel: str, data: dict):
    """Publish an event to a Redis channel for workflow triggers."""
    r = await get_redis()
    if r is None:
        return
    await r.publish(channel, json.dumps(data))


async def enqueue_task(queue: str, task_data: dict):
    """Push a task onto a Redis list queue."""
    r = await get_redis()
    if r is None:
        return
    await r.rpush(queue, json.dumps(task_data))


async def dequeue_task(queue: str) -> Optional[dict]:
    """Pop a task from a Redis list queue."""
    r = await get_redis()
    if r is None:
        return None
    data = await r.lpop(queue)
    if data:
        return json.loads(data)
    return None
