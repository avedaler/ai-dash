"""
LLM Abstraction Layer — supports OpenAI and Anthropic APIs.
Provides unified interface for chat completions and embeddings.
"""

from typing import Optional

from app.config import settings

# Lazy-loaded clients
_openai_client = None
_anthropic_client = None


def _get_openai():
    global _openai_client
    if _openai_client is None:
        from openai import AsyncOpenAI
        _openai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    return _openai_client


def _get_anthropic():
    global _anthropic_client
    if _anthropic_client is None:
        from anthropic import AsyncAnthropic
        _anthropic_client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
    return _anthropic_client


async def chat_completion(
    messages: list[dict],
    system: Optional[str] = None,
    model: Optional[str] = None,
    temperature: float = 0.7,
    max_tokens: int = 1024,
) -> str:
    """Send messages to LLM and return the response text."""
    model = model or settings.LLM_MODEL
    provider = settings.LLM_PROVIDER

    if provider == "anthropic":
        client = _get_anthropic()
        response = await client.messages.create(
            model=model if model != settings.LLM_MODEL else "claude-sonnet-4-20250514",
            system=system or "You are a helpful AI assistant.",
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return response.content[0].text

    # Default: OpenAI
    client = _get_openai()
    full_messages = []
    if system:
        full_messages.append({"role": "system", "content": system})
    full_messages.extend(messages)

    response = await client.chat.completions.create(
        model=model,
        messages=full_messages,
        temperature=temperature,
        max_tokens=max_tokens,
    )
    return response.choices[0].message.content


async def generate_embedding(text: str) -> list[float]:
    """Generate an embedding vector for the given text."""
    client = _get_openai()
    response = await client.embeddings.create(
        model=settings.EMBEDDING_MODEL,
        input=text,
    )
    return response.data[0].embedding


async def generate_embeddings(texts: list[str]) -> list[list[float]]:
    """Generate embedding vectors for multiple texts."""
    if not texts:
        return []
    client = _get_openai()
    response = await client.embeddings.create(
        model=settings.EMBEDDING_MODEL,
        input=texts,
    )
    return [item.embedding for item in response.data]


async def transcribe_audio(file_path: str) -> str:
    """Transcribe audio file using OpenAI Whisper API."""
    client = _get_openai()
    with open(file_path, "rb") as audio_file:
        response = await client.audio.transcriptions.create(
            model="whisper-1",
            file=audio_file,
        )
    return response.text
