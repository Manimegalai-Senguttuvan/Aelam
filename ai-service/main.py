import os
from fastapi import FastAPI
from pydantic import BaseModel, Field

from graph import agent_graph, is_langsmith_enabled

app = FastAPI(title="AELAM AI Service (LangChain + LangGraph + LangSmith)", version="1.0.0")


class AiQueryPayload(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    language: str = "en"
    live_context: str = ""
    fallback_reply: str = ""


@app.get("/health")
def health():
    return {
        "status": "ok",
        "framework": "langchain+langgraph+langsmith",
        "llmProvider": os.getenv("LLM_PROVIDER", "ollama"),
        "llmModel": os.getenv("LLM_MODEL", "llama3.2"),
        "langsmithTracing": is_langsmith_enabled(),
        "langsmithProject": os.getenv("LANGCHAIN_PROJECT", "aelam-smart-auction"),
    }


@app.post("/ai/query")
def run_ai_query(payload: AiQueryPayload):
    initial_state = {
        "query": payload.query,
        "language": payload.language or "en",
        "live_context": payload.live_context or "",
        "fallback_reply": payload.fallback_reply or "",
        "intent": "general",
        "action": "",
        "search_query": "",
        "reply": "",
        "powered_by": "",
        "trace_steps": [],
    }

    result = agent_graph.invoke(initial_state)
    return {
        "reply": result.get("reply", ""),
        "intent": result.get("intent", "general"),
        "action": result.get("action", ""),
        "searchQuery": result.get("search_query", ""),
        "poweredBy": result.get("powered_by", "langgraph:rule-fallback"),
        "traceSteps": result.get("trace_steps", []),
        "langsmithTracing": is_langsmith_enabled(),
    }
