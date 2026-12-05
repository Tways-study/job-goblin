"""Thin wrapper around the Anthropic SDK: prompt caching, forced-tool structured JSON, cost log.

Works against Claude or Meta's Anthropic-compatible Messages API (see config.PROVIDERS)."""
from __future__ import annotations

import json
import logging
from typing import Any

from . import config
from .db import session
from .models import UsageLog

log = logging.getLogger(__name__)

# USD per million tokens: (input, output, cache read, cache write). Edit if pricing differs.
# Meta lists no cache-write price, so writes are billed as input.
PRICES = {
    "anthropic": (3.0, 15.0, 0.30, 3.75),
    "muse-spark-1.3": (1.25, 4.25, 0.15, 1.25),
    "muse-spark-1.3-contributor": (0.10, 0.20, 0.002, 0.10),
}

# Meta's models always reason, and reasoning tokens count against max_tokens.
META_EFFORT = "low"
META_REASONING_HEADROOM = 4000

_client = None


def get_client():
    global _client
    if _client is None:
        import anthropic
        key = config.require_api_key()
        # Passing api_key explicitly stops the SDK reading Anthropic credentials from the
        # environment, so they are never sent to another provider.
        _client = anthropic.Anthropic(api_key=key, base_url=config.provider_info()["base_url"])
    return _client


def compute_cost(inp: int, out: int, cache_read: int, cache_write: int) -> float:
    fallback = PRICES["anthropic" if config.provider() == "anthropic" else "muse-spark-1.3"]
    p_in, p_out, p_read, p_write = PRICES.get(config.model_name(), fallback)
    return (inp * p_in + out * p_out + cache_read * p_read + cache_write * p_write) / 1_000_000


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


def _create(purpose: str, system: str, user: str, cached_context: str | None,
            max_tokens: int, **extra: Any) -> Any:
    """One request: provider-specific settings, usage log, and a clear error if cut short."""
    client = get_client()
    if config.provider() == "meta":
        extra["output_config"] = {**extra.get("output_config", {}), "effort": META_EFFORT}
        max_tokens += META_REASONING_HEADROOM
    resp = client.messages.create(
        model=config.model_name(),
        max_tokens=max_tokens,
        system=_system_blocks(system, cached_context),
        messages=[{"role": "user", "content": user}],
        **extra,
    )
    _log_usage(purpose, resp.usage)
    reason = getattr(resp, "stop_reason", None)
    if reason in ("max_tokens", "refusal"):
        raise RuntimeError(f"The model did not finish the {purpose} request (stop_reason: {reason}).")
    return resp


def _strict(node: Any) -> Any:
    """Copy of a schema where every object lists all its properties as required and allows no others."""
    if isinstance(node, list):
        return [_strict(v) for v in node]
    if not isinstance(node, dict):
        return node
    out = {k: _strict(v) for k, v in node.items()}
    if out.get("type") == "object" and "properties" in out:
        out.update(required=list(out["properties"]), additionalProperties=False)
    return out


def call_json(purpose: str, system: str, user: str, schema: dict, *,
              cached_context: str | None = None, max_tokens: int = 2000) -> dict:
    """Structured output. Returns a dict matching the schema.

    Claude: forced tool use. Meta only supports tool_choice "auto", which may skip the tool,
    so it gets JSON-schema structured output instead."""
    meta = config.provider() == "meta"
    if meta:
        extra: dict = {"output_config": {"format": {"type": "json_schema", "schema": _strict(schema)}}}
    else:
        extra = {"tools": [{"name": "record", "description": "Record the structured result.",
                            "input_schema": schema}],
                 "tool_choice": {"type": "any"}}  # one tool, so this forces it
    resp = _create(purpose, system, user, cached_context, max_tokens, **extra)
    if meta:
        try:
            data = json.loads("".join(b.text for b in resp.content if getattr(b, "type", "") == "text"))
        except json.JSONDecodeError:
            data = None
        if isinstance(data, dict) and set(schema.get("required", [])) <= set(data):
            return data
    else:
        for block in resp.content:
            if getattr(block, "type", "") == "tool_use":
                return dict(block.input)
    raise RuntimeError("The model returned no structured result")


def call_text(purpose: str, system: str, user: str, *, cached_context: str | None = None,
              max_tokens: int = 1500) -> str:
    resp = _create(purpose, system, user, cached_context, max_tokens)
    return "".join(b.text for b in resp.content if getattr(b, "type", "") == "text").strip()
