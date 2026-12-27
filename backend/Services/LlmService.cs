using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace Backend.Services
{
    public class LlmReply
    {
        public string Text { get; set; } = string.Empty;
        public string PoweredBy { get; set; } = string.Empty;
        public string? Intent { get; set; }
        public string? Action { get; set; }
        public string? SearchQuery { get; set; }
        public List<string>? TraceSteps { get; set; }
        public bool LangSmithTracing { get; set; }
    }

    /// <summary>
    /// Configurable LLM client supporting Ollama (local), OpenAI-compatible APIs, and Google Gemini.
    /// Returns null cleanly when disabled, unconfigured, or unreachable so callers can use rule-based fallback.
    /// </summary>
    public class LlmService
    {
        private readonly HttpClient _httpClient;
        private readonly IConfiguration _configuration;
        private readonly ILogger<LlmService> _logger;

        public LlmService(HttpClient httpClient, IConfiguration configuration, ILogger<LlmService> logger)
        {
            _httpClient = httpClient;
            _configuration = configuration;
            _logger = logger;
        }

        public bool IsEnabled => _configuration.GetValue<bool>("Llm:Enabled", false);
        public bool IsAiServiceEnabled => _configuration.GetValue<bool>("AiService:Enabled", false);

        public async Task<LlmReply?> GenerateViaLangGraphServiceAsync(
            string userQuery,
            string language,
            string liveAuctionContext,
            string fallbackReply,
            CancellationToken ct = default)
        {
            if (!IsAiServiceEnabled) return null;

            var url = (_configuration["AiService:Url"] ?? "http://localhost:8000/ai/query").Trim();
            var payload = new
            {
                query = userQuery,
                language = string.IsNullOrWhiteSpace(language) ? "en" : language,
                live_context = liveAuctionContext,
                fallback_reply = fallbackReply
            };

            try
            {
                using var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
                using var res = await _httpClient.PostAsync(url, content, ct);
                if (!res.IsSuccessStatusCode) return null;

                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                var root = doc.RootElement;
                var text = root.TryGetProperty("reply", out var replyEl) ? replyEl.GetString()?.Trim() : null;
                if (string.IsNullOrWhiteSpace(text)) return null;

                var steps = new List<string>();
                if (root.TryGetProperty("traceSteps", out var stepsEl) && stepsEl.ValueKind == JsonValueKind.Array)
                {
                    foreach (var s in stepsEl.EnumerateArray())
                    {
                        var val = s.GetString();
                        if (!string.IsNullOrWhiteSpace(val)) steps.Add(val);
                    }
                }

                return new LlmReply
                {
                    Text = text,
                    PoweredBy = root.TryGetProperty("poweredBy", out var pbEl) ? (pbEl.GetString() ?? "langgraph") : "langgraph",
                    Intent = root.TryGetProperty("intent", out var intentEl) ? intentEl.GetString() : null,
                    Action = root.TryGetProperty("action", out var actionEl) ? actionEl.GetString() : null,
                    SearchQuery = root.TryGetProperty("searchQuery", out var sqEl) ? sqEl.GetString() : null,
                    TraceSteps = steps,
                    LangSmithTracing = root.TryGetProperty("langsmithTracing", out var lsEl) && lsEl.GetBoolean()
                };
            }
            catch (Exception ex)
            {
                _logger.LogInformation("LangGraph AI service unavailable at {Url} ({Msg}); falling back.", url, ex.Message);
                return null;
            }
        }

        public async Task<LlmReply?> GenerateAsync(string userQuery, string liveAuctionContext, CancellationToken ct = default)
        {
            if (!IsEnabled) return null;

            var provider = (_configuration["Llm:Provider"] ?? "ollama").Trim().ToLowerInvariant();
            var model = (_configuration["Llm:Model"] ?? (provider == "gemini" ? "gemini-2.0-flash" : provider == "openai" ? "gpt-4o-mini" : "llama3.2")).Trim();
            var endpoint = (_configuration["Llm:Endpoint"] ?? "").Trim();
            var apiKey = Environment.GetEnvironmentVariable("AELAM_LLM_API_KEY")
                         ?? _configuration["Llm:ApiKey"]
                         ?? string.Empty;

            var systemPrompt =
                "You are AELAM AI, a helpful, concise, factual assistant for the AELAM Smart Auction System. " +
                "Only cite numbers, listings, prices, and statuses present in the LIVE_CONTEXT below. Never invent fake users, bids, or prices. " +
                "Respond in 2-5 concise sentences.\n\nLIVE_CONTEXT:\n" + liveAuctionContext;

            try
            {
                return provider switch
                {
                    "ollama" => await CallOllamaAsync(endpoint, model, systemPrompt, userQuery, ct),
                    "openai" or "openai-compatible" or "groq" => await CallOpenAiCompatibleAsync(endpoint, apiKey, model, systemPrompt, userQuery, ct),
                    "gemini" => await CallGeminiAsync(endpoint, apiKey, model, systemPrompt, userQuery, ct),
                    _ => null
                };
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "LLM provider '{Provider}' unavailable, falling back to rule engine.", provider);
                return null;
            }
        }

        private async Task<LlmReply?> CallOllamaAsync(string endpoint, string model, string systemPrompt, string userQuery, CancellationToken ct)
        {
            var url = string.IsNullOrWhiteSpace(endpoint) ? "http://localhost:11434/api/chat" : endpoint;
            var payload = new
            {
                model,
                stream = false,
                messages = new[]
                {
                    new { role = "system", content = systemPrompt },
                    new { role = "user", content = userQuery }
                }
            };

            using var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            using var res = await _httpClient.PostAsync(url, content, ct);
            if (!res.IsSuccessStatusCode) return null;

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
            if (doc.RootElement.TryGetProperty("message", out var msg) && msg.TryGetProperty("content", out var textEl))
            {
                var text = textEl.GetString()?.Trim();
                if (!string.IsNullOrWhiteSpace(text))
                {
                    return new LlmReply { Text = text, PoweredBy = $"llm:ollama:{model}" };
                }
            }
            return null;
        }

        private async Task<LlmReply?> CallOpenAiCompatibleAsync(string endpoint, string apiKey, string model, string systemPrompt, string userQuery, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(apiKey)) return null;
            var url = string.IsNullOrWhiteSpace(endpoint) ? "https://api.openai.com/v1/chat/completions" : endpoint;

            var payload = new
            {
                model,
                temperature = 0.3,
                max_tokens = 300,
                messages = new[]
                {
                    new { role = "system", content = systemPrompt },
                    new { role = "user", content = userQuery }
                }
            };

            using var req = new HttpRequestMessage(HttpMethod.Post, url);
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
            req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            using var res = await _httpClient.SendAsync(req, ct);
            if (!res.IsSuccessStatusCode) return null;

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
            var text = doc.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString()?.Trim();

            return string.IsNullOrWhiteSpace(text)
                ? null
                : new LlmReply { Text = text, PoweredBy = $"llm:openai:{model}" };
        }

        private async Task<LlmReply?> CallGeminiAsync(string endpoint, string apiKey, string model, string systemPrompt, string userQuery, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(apiKey)) return null;
            var url = string.IsNullOrWhiteSpace(endpoint)
                ? $"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={apiKey}"
                : endpoint;

            var payload = new
            {
                contents = new[]
                {
                    new
                    {
                        parts = new[] { new { text = $"{systemPrompt}\n\nUSER_QUERY: {userQuery}" } }
                    }
                }
            };

            using var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            using var res = await _httpClient.PostAsync(url, content, ct);
            if (!res.IsSuccessStatusCode) return null;

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
            var text = doc.RootElement
                .GetProperty("candidates")[0]
                .GetProperty("content")
                .GetProperty("parts")[0]
                .GetProperty("text")
                .GetString()?.Trim();

            return string.IsNullOrWhiteSpace(text)
                ? null
                : new LlmReply { Text = text, PoweredBy = $"llm:gemini:{model}" };
        }
    }
}
