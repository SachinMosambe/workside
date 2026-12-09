from __future__ import annotations

import time
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from graph import workside_graph

app = FastAPI(title="Workside LangGraph Backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class PassageIn(BaseModel):
    id: str
    title: str = ""
    location: str = ""
    excerpt: str


class GenerateIn(BaseModel):
    requestId: str
    selectionId: str
    selectedText: str
    surface: str = "general"
    actionId: str = "rewrite"
    customInstruction: Optional[str] = None
    passages: list[PassageIn] = []
    apiKey: str = ""
    model: str = "google/gemini-2.0-flash-001"


@app.get("/health")
def health():
    return {"status": "ok", "engine": "langgraph"}


@app.post("/api/generate")
def generate(req: GenerateIn):
    start = time.perf_counter()
    final_state = workside_graph.invoke(
        {
            "selected_text": req.selectedText,
            "surface": req.surface,
            "action_id": req.actionId,
            "custom_instruction": req.customInstruction or "",
            "passages": [p.model_dump() for p in req.passages],
            "api_key": req.apiKey,
            "model": req.model,
            "missing_inputs": [],
            "cited_source_ids": [],
            "draft_suggestion": "",
            "verification_passed": True,
            "verification_issues": [],
            "revision_count": 0,
            "agent_trace": [],
        }
    )
    latency_ms = int((time.perf_counter() - start) * 1000)

    return {
        "requestId": req.requestId,
        "selectionId": req.selectionId,
        "suggestion": final_state["draft_suggestion"],
        "missingInputs": final_state["missing_inputs"],
        "citedSourceIds": final_state["cited_source_ids"],
        "provider": "openrouter" if req.apiKey.strip() else "demo",
        "model": f"langgraph:{req.model}" if req.apiKey.strip() else "langgraph:demo",
        "latencyMs": latency_ms,
        "agentTrace": final_state["agent_trace"],
        "verificationPassed": final_state["verification_passed"],
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8787)
