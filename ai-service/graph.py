import os
import re
from typing import Any, Dict, List, TypedDict

from dotenv import load_dotenv
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langgraph.graph import END, StateGraph
from langsmith import traceable

load_dotenv()


class AgentState(TypedDict):
    query: str
    language: str
    live_context: str
    fallback_reply: str
    intent: str
    action: str
    search_query: str
    reply: str
    powered_by: str
    trace_steps: List[str]


def is_langsmith_enabled() -> bool:
    return (
        os.getenv("LANGCHAIN_TRACING_V2", "").lower() == "true"
        and bool(os.getenv("LANGCHAIN_API_KEY", "").strip())
    )


def _get_llm():
    provider = os.getenv("LLM_PROVIDER", "ollama").strip().lower()
    model = os.getenv("LLM_MODEL", "").strip()

    if provider == "none":
        return None, "none"

    if provider == "openai":
        api_key = os.getenv("OPENAI_API_KEY", "").strip()
        if not api_key:
            return None, "openai-unconfigured"
        from langchain_openai import ChatOpenAI

        chosen = model or "gpt-4o-mini"
        return ChatOpenAI(model=chosen, temperature=0.3, timeout=15), f"langgraph+langchain:openai:{chosen}"

    if provider == "gemini":
        api_key = os.getenv("GOOGLE_API_KEY", "").strip()
        if not api_key:
            return None, "gemini-unconfigured"
        from langchain_google_genai import ChatGoogleGenerativeAI

        chosen = model or "gemini-2.0-flash"
        return ChatGoogleGenerativeAI(model=chosen, temperature=0.3), f"langgraph+langchain:gemini:{chosen}"

    if provider == "ollama":
        from langchain_ollama import ChatOllama

        base_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").strip()
        chosen = model or "llama3.2"
        return ChatOllama(model=chosen, base_url=base_url, temperature=0.3), f"langgraph+langchain:ollama:{chosen}"

    return None, "unknown-provider"


@traceable(name="classify_intent")
def classify_intent_node(state: AgentState) -> Dict[str, Any]:
    q = state["query"].lower().strip()
    intent = "general"
    action = ""
    search_query = ""

    if any(k in q for k in ("sell", "upload", "list item", "create auction")):
        intent, action = "sell", "seller"
    elif any(k in q for k in ("pay", "payment", "checkout", "upi", "qr", "settle")):
        intent, action = "checkout", "checkout"
    elif any(k in q for k in ("setting", "profile", "password", "deactivate", "delete account")):
        intent, action = "settings", "settings"
    elif any(k in q for k in ("message", "chat", "dm", "contact seller")):
        intent, action = "chat", "chat"
    elif any(k in q for k in ("live", "stream", "telecast", "camera")):
        intent, action = "live", "live"
    elif any(k in q for k in ("win", "winner", "won", "yesterday")):
        intent = "winner"
    elif any(k in q for k in ("stat", "total", "volume", "highest", "ledger", "category", "popular")):
        intent = "stats"
    elif any(k in q for k in ("find", "search", "look for", "show me")):
        intent, action = "search", "search"
        match = re.search(r"(?:find|search|look for|show me)\s+(?:a |an |the )?([a-zA-Z0-9\s]{2,40})", q)
        if match:
            search_query = match.group(1).strip()

    steps = list(state.get("trace_steps", []))
    steps.append(f"classify_intent -> {intent}")
    return {
        "intent": intent,
        "action": action,
        "search_query": search_query,
        "trace_steps": steps,
    }


@traceable(name="build_grounded_context")
def build_context_node(state: AgentState) -> Dict[str, Any]:
    intent = state.get("intent", "general")
    steps = list(state.get("trace_steps", []))
    steps.append(f"build_grounded_context -> intent={intent}")
    return {"trace_steps": steps}


@traceable(name="generate_llm_reply")
def generate_reply_node(state: AgentState) -> Dict[str, Any]:
    steps = list(state.get("trace_steps", []))
    llm, provider_label = _get_llm()

    if llm is not None:
        try:
            prompt = ChatPromptTemplate.from_messages([
                (
                    "system",
                    "You are AELAM AI, a concise, factual assistant for the AELAM Smart Auction System. "
                    "Only cite numbers, listings, prices, and statuses present in LIVE_CONTEXT. "
                    "Never invent fake users, bids, or prices. Reply in 2-4 concise sentences.\n\n"
                    "Detected intent: {intent}\n"
                    "Requested language code: {language}\n\n"
                    "LIVE_CONTEXT:\n{live_context}",
                ),
                ("human", "{query}"),
            ])
            chain = prompt | llm | StrOutputParser()
            text = chain.invoke({
                "intent": state.get("intent", "general"),
                "language": state.get("language", "en"),
                "live_context": state.get("live_context", "No live context provided."),
                "query": state["query"],
            }).strip()

            if text:
                steps.append(f"generate_reply -> {provider_label}")
                return {
                    "reply": text,
                    "powered_by": provider_label,
                    "trace_steps": steps,
                }
        except Exception as ex:
            steps.append(f"generate_reply_llm_error -> {type(ex).__name__}")

    fallback = state.get("fallback_reply", "").strip()
    if not fallback:
        fallback = (
            f"AELAM AI (LangGraph fallback, intent: {state.get('intent', 'general')}). "
            f"Configure LLM_PROVIDER + API key or start Ollama to enable full LLM answers."
        )
    steps.append("generate_reply -> langgraph:rule-fallback")
    return {
        "reply": fallback,
        "powered_by": "langgraph:rule-fallback",
        "trace_steps": steps,
    }


def _build_graph():
    workflow = StateGraph(AgentState)
    workflow.add_node("classify_intent", classify_intent_node)
    workflow.add_node("build_context", build_context_node)
    workflow.add_node("generate_reply", generate_reply_node)

    workflow.set_entry_point("classify_intent")
    workflow.add_edge("classify_intent", "build_context")
    workflow.add_edge("build_context", "generate_reply")
    workflow.add_edge("generate_reply", END)

    return workflow.compile()


agent_graph = _build_graph()
