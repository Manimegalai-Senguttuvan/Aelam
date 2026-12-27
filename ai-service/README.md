# AELAM AI Service (LangChain + LangGraph + LangSmith)

Stateful AI agent microservice for the AELAM Smart Auction System.

## Setup

```powershell
cd ai-service
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Edit `.env` to pick your LLM (`ollama`, `openai`, or `gemini`) and optionally enable LangSmith tracing:

```env
LANGCHAIN_TRACING_V2=true
LANGCHAIN_API_KEY=your_langsmith_api_key
LANGCHAIN_PROJECT=aelam-smart-auction
```

## Run

```powershell
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

- Health check: `GET http://localhost:8000/health`
- Agent query: `POST http://localhost:8000/ai/query`

## Graph Flow (`graph.py`)

`classify_intent` → `build_context` → `generate_reply` → `END`

The ASP.NET Core backend (`backend/Controllers/AuctionsController.cs`) calls this service first when `AiService:Enabled` is `true` in `backend/appsettings.json`, and falls back cleanly to its built-in rule engine if this service is stopped.
