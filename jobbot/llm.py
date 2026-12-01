"""Thin wrapper around the Anthropic SDK: prompt caching, forced-tool structured JSON, cost log."""
from __future__ import annotations

import logging
from typing import Any

from . import config
from .db import session
from .models import UsageLog

log = logging.getLogger(__name__)

# USD per million tokens (approximate; edit if pricing differs). cache read ~0.1x, write ~1.25x input.
PRICE_IN = 3.0
PRICE_OUT = 15.0

_client = None


def get_client():
    global _client
    if _client is None:
        import anthropic
        _client = anthropic.Anthropic(api_key=config.require_anthropic_key())
    return _client


def compute_cost(inp: int, out: int, cache_read: int, cache_write: int) -> float:
    return (inp * PRICE_IN + out * PRICE_OUT + cache_read * PRICE_IN * 0.1
            + cache_write * PRICE_IN * 1.25) / 1_000_000


def _log_usage(purpose: str, usage: Any) -> None:
    inp = getattr(usage, "input_tokens", 0) or 0
    out = getattr(usage, "output_tokens", 0) or 0
    cr = getattr(usage, "cache_read_input_tokens", 0) or 0
    cw = getattr(usage, "cache_creation_input_tokens", 0) or 0
    try:
        with session() as s:
            s.add(UsageLog(purpose=purpose, model=config.model_name(), input_tokens=inp,
                           output_tokens=out, cache_read_tokens=cr, cache_write_tokens=cw,
                           cost_usd=compute_cost(inp, out, cr, cw)))
            s.commit()
    except Exception as e:  # logging must never break a call
        log.warning("could not write usage log: %s", e)


def _system_blocks(system: str, cached_context: str | None) -> list[dict]:
    """System prompt + (optional) profile, each marked as a prompt-caching breakpoint."""
    blocks = [{"type": "text", "text": system}]
    if cached_context:
        blocks.append({"type": "text", "text": cached_context})
    blocks[-1]["cache_control"] = {"type": "ephemeral"}
    return blocks


def call_json(purpose: str, system: str, user: str, schema: dict, *,
              cached_context: str | None = None, max_tokens: int = 2000) -> dict:
    """Structured output via forced tool use. Returns the tool input dict."""
    resp = get_client().messages.create(
        model=config.model_name(),
        max_tokens=max_tokens,
        system=_system_blocks(system, cached_context),
        tools=[{"name": "record", "description": "Record the structured result.",
                "input_schema": schema}],
        tool_choice={"type": "tool", "name": "record"},
        messages=[{"role": "user", "content": user}],
    )
    _log_usage(purpose, resp.usage)
    for block in resp.content:
        if getattr(block, "type", "") == "tool_use":
            return dict(block.input)
    raise RuntimeError("Claude returned no structured result")


def call_text(purpose: str, system: str, user: str, *, cached_context: str | None = None,
              max_tokens: int = 1500) -> str:
    resp = get_client().messages.create(
        model=config.model_name(),
        max_tokens=max_tokens,
        system=_system_blocks(system, cached_context),
        messages=[{"role": "user", "content": user}],
    )
    _log_usage(purpose, resp.usage)
    return "".join(b.text for b in resp.content if getattr(b, "type", "") == "text").strip()
