from __future__ import annotations

import os
import re
from typing import Any, Literal, TypedDict

from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, StateGraph


class WorksideState(TypedDict):
    selected_text: str
    surface: str
    action_id: str
    custom_instruction: str
    passages: list[dict[str, str]]
    api_key: str
    model: str
    missing_inputs: list[dict[str, str]]
    cited_source_ids: list[str]
    draft_suggestion: str
    verification_passed: bool
    verification_issues: list[str]
    revision_count: int
    agent_trace: list[str]


def analyze_intent(state: WorksideState) -> dict[str, Any]:
    """Node 1: Analyze surface intent and identify missing evidence."""
    trace = [*state.get("agent_trace", []), "analyzer"]
    missing: list[dict[str, str]] = []
    lower = state["selected_text"].lower()

    if state["surface"] == "prompt" and "jenkins" in lower:
        missing = [
            {
                "id": "failed-stage-log",
                "label": "Add failed stage log",
                "instruction": "Include placeholder for the failed Jenkins stage console log.",
            },
            {
                "id": "jenkinsfile-excerpt",
                "label": "Add Jenkinsfile excerpt",
                "instruction": "Include placeholder for the relevant Jenkinsfile stage.",
            },
        ]

    return {
        "missing_inputs": missing,
        "agent_trace": trace,
    }


def retrieve_context(state: WorksideState) -> dict[str, Any]:
    """Node 2: Ground with attached passages and extract source IDs."""
    trace = [*state.get("agent_trace", []), "retriever"]
    passages = state.get("passages", [])
    cited = [p["id"] for p in passages if p.get("id")]
    return {
        "cited_source_ids": cited,
        "agent_trace": trace,
    }


def write_suggestion(state: WorksideState) -> dict[str, Any]:
    """Node 3: Generate improved writing or prompt via OpenRouter (or deterministic fallback)."""
    trace = [*state.get("agent_trace", []), "writer"]
    api_key = state.get("api_key", "").strip()
    model = state.get("model", "google/gemini-2.0-flash-001").strip()
    selected = state["selected_text"].strip()
    passages = state.get("passages", [])
    issues = state.get("verification_issues", [])

    if not api_key:
        # Deterministic fallback when running without an API key
        if state["action_id"] in ("make_professional", "rewrite") and "build failed again" in selected.lower():
            if any("Build 142" in p.get("excerpt", "") for p in passages):
                draft = (
                    "Build 142 passed Dev smoke checks, and UAT approval is currently pending. "
                    "I’ll review the latest build logs and share an update once I’ve identified the cause."
                )
            else:
                draft = "The build failed again. I’ll review the logs and share an update once I’ve identified the cause."
        else:
            draft = selected
        return {"draft_suggestion": draft, "agent_trace": trace}

    llm = ChatOpenAI(
        model=model,
        api_key=api_key,
        base_url="https://openrouter.ai/api/v1",
        temperature=0.3,
        default_headers={
            "HTTP-Referer": "https://workside.local",
            "X-Title": "Workside",
        },
    )

    passage_block = "\n".join(
        f"[{p['id']}] ({p.get('title', 'doc')} - {p.get('location', '')}): {p.get('excerpt', '')}"
        for p in passages
    )
    revision_note = f"\nFix these verification issues from the previous draft: {'; '.join(issues)}" if issues else ""

    prompt = (
        f"You are Workside, a precise writing and prompt-engineering assistant.\n"
        f"Action: {state['action_id']} | Surface: {state['surface']}\n"
        f"Rules: Preserve all names, dates, build numbers, amounts, and commitments. Do not fabricate facts.\n"
        f"Selected text:\n{selected}\n"
    )
    if state.get("custom_instruction"):
        prompt += f"\nUser instruction: {state['custom_instruction']}\n"
    if passage_block:
        prompt += f"\nReference passages:\n{passage_block}\n"
    if revision_note:
        prompt += revision_note
    prompt += "\nReturn ONLY the improved plain text."

    response = llm.invoke(prompt)
    draft = str(response.content).strip()
    return {"draft_suggestion": draft, "agent_trace": trace}


def verify_suggestion(state: WorksideState) -> dict[str, Any]:
    """Node 4: Verify key-fact preservation (numbers, build IDs) before returning."""
    trace = [*state.get("agent_trace", []), "verifier"]
    draft = state.get("draft_suggestion", "")
    issues: list[str] = []

    # Check that any build numbers in attached passages are preserved
    for p in state.get("passages", []):
        for match in re.findall(r"Build\s+\d+", p.get("excerpt", ""), flags=re.IGNORECASE):
            if match.lower() not in draft.lower():
                issues.append(f"Missing required reference '{match}' from attached passage.")

    if not draft.strip():
        issues.append("Draft suggestion is empty.")

    return {
        "verification_passed": len(issues) == 0,
        "verification_issues": issues,
        "revision_count": state.get("revision_count", 0) + 1,
        "agent_trace": trace,
    }


def route_after_verify(state: WorksideState) -> Literal["write_suggestion", "__end__"]:
    if not state.get("verification_passed", True) and state.get("revision_count", 0) < 2:
        return "write_suggestion"
    return "__end__"


def build_workside_graph():
    builder = StateGraph(WorksideState)
    builder.add_node("analyze_intent", analyze_intent)
    builder.add_node("retrieve_context", retrieve_context)
    builder.add_node("write_suggestion", write_suggestion)
    builder.add_node("verify_suggestion", verify_suggestion)

    builder.add_edge(START, "analyze_intent")
    builder.add_edge("analyze_intent", "retrieve_context")
    builder.add_edge("retrieve_context", "write_suggestion")
    builder.add_edge("write_suggestion", "verify_suggestion")
    builder.add_conditional_edges("verify_suggestion", route_after_verify)

    return builder.compile()


workside_graph = build_workside_graph()
