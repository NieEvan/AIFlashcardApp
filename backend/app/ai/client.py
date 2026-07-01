"""Deepseek API async HTTP client."""

import json
from typing import AsyncIterator
import httpx
from app.config import settings


class DeepseekClient:
    """Async client for Deepseek chat completions API."""

    def __init__(self):
        self._client: httpx.AsyncClient | None = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(
                base_url=settings.deepseek_base_url,
                headers={
                    "Authorization": f"Bearer {settings.deepseek_api_key}",
                    "Content-Type": "application/json",
                },
                timeout=httpx.Timeout(60.0, connect=10.0),
            )
        return self._client

    async def close(self):
        if self._client:
            await self._client.aclose()
            self._client = None

    async def chat_stream(
        self,
        messages: list[dict],
        model: str | None = None,
        temperature: float = 0.7,
    ) -> AsyncIterator[str]:
        """Stream chat completion tokens.

        Yields content chunks as they arrive. The caller should handle SSE framing.
        """
        client = await self._get_client()
        async with client.stream(
            "POST",
            "/chat/completions",
            json={
                "model": model or settings.deepseek_model,
                "messages": messages,
                "temperature": temperature,
                "stream": True,
            },
        ) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if line.startswith("data: "):
                    data_str = line[6:]
                    if data_str.strip() == "[DONE]":
                        break
                    try:
                        data = json.loads(data_str)
                        delta = data.get("choices", [{}])[0].get("delta", {})
                        content = delta.get("content", "")
                        if content:
                            yield content
                    except (json.JSONDecodeError, KeyError, IndexError):
                        continue

    async def chat_complete(
        self,
        messages: list[dict],
        model: str | None = None,
        temperature: float = 0.7,
        response_format: dict | None = None,
    ) -> str:
        """Non-streaming chat completion. Returns the full response text.

        Pass response_format={"type": "json_object"} for structured JSON output.
        """
        client = await self._get_client()
        payload: dict = {
            "model": model or settings.deepseek_model,
            "messages": messages,
            "temperature": temperature,
            "stream": False,
        }
        if response_format:
            payload["response_format"] = response_format

        response = await client.post("/chat/completions", json=payload)
        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"]

    async def chat_complete_json(
        self,
        messages: list[dict],
        model: str | None = None,
        temperature: float = 0.3,
    ) -> dict:
        """Non-streaming completion that returns parsed JSON."""
        text = await self.chat_complete(
            messages=messages,
            model=model,
            temperature=temperature,
            response_format={"type": "json_object"},
        )
        return json.loads(text)


# Global client instance
deepseek = DeepseekClient()
