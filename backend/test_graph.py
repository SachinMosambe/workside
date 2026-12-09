from graph import workside_graph


def test_langgraph_email_with_passage_preserves_build_number():
    result = workside_graph.invoke(
        {
            "selected_text": "Build failed again. I’ll check it and update you.",
            "surface": "email",
            "action_id": "make_professional",
            "custom_instruction": "",
            "passages": [
                {
                    "id": "rel-142",
                    "title": "release-notes.md",
                    "location": "Line 14",
                    "excerpt": "Build 142 passed Dev smoke checks. UAT approval is pending.",
                }
            ],
            "api_key": "",
            "model": "google/gemini-2.0-flash-001",
            "missing_inputs": [],
            "cited_source_ids": [],
            "draft_suggestion": "",
            "verification_passed": True,
            "verification_issues": [],
            "revision_count": 0,
            "agent_trace": [],
        }
    )

    assert "Build 142" in result["draft_suggestion"]
    assert result["cited_source_ids"] == ["rel-142"]
    assert result["verification_passed"] is True
    assert result["agent_trace"] == ["analyzer", "retriever", "writer", "verifier"]


def test_langgraph_prompt_identifies_missing_inputs():
    result = workside_graph.invoke(
        {
            "selected_text": "Fix my Jenkins pipeline.",
            "surface": "prompt",
            "action_id": "improve_prompt",
            "custom_instruction": "",
            "passages": [],
            "api_key": "",
            "model": "google/gemini-2.0-flash-001",
            "missing_inputs": [],
            "cited_source_ids": [],
            "draft_suggestion": "",
            "verification_passed": True,
            "verification_issues": [],
            "revision_count": 0,
            "agent_trace": [],
        }
    )

    assert len(result["missing_inputs"]) == 2
    assert result["agent_trace"] == ["analyzer", "retriever", "writer", "verifier"]
