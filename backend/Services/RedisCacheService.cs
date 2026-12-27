using System.Collections.Concurrent;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using StackExchange.Redis;

namespace Backend.Services
{
    /// <summary>
    /// Redis-backed cache and frequency tracker for hot auction items.
    /// Automatically falls back to IMemoryCache when Redis is disabled or unreachable.
    /// </summary>
    public class RedisCacheService : IDisposable
    {
        private const string FrequentSetKey = "aelam:frequent_auctions";

        private readonly IMemoryCache _memoryCache;
        private readonly IConfiguration _configuration;
        private readonly ILogger<RedisCacheService> _logger;
        private readonly bool _redisEnabled;
        private readonly string _connectionString;
        private readonly ConcurrentDictionary<int, long> _memoryAccessCounts = new();
        private readonly SemaphoreSlim _connectLock = new(1, 1);

        private ConnectionMultiplexer? _redis;
        private DateTime _nextReconnectAttemptUtc = DateTime.MinValue;

        public RedisCacheService(IMemoryCache memoryCache, IConfiguration configuration, ILogger<RedisCacheService> logger)
        {
            _memoryCache = memoryCache;
            _configuration = configuration;
            _logger = logger;
            _redisEnabled = configuration.GetValue<bool>("Redis:Enabled", true);
            _connectionString = configuration["Redis:ConnectionString"] ?? "localhost:6379";
        }

        public bool IsRedisConnected => _redis?.IsConnected == true;
        public string ProviderName => IsRedisConnected ? "redis" : "memory-fallback";

        private async Task<IDatabase?> TryGetDatabaseAsync()
        {
            if (!_redisEnabled) return null;
            if (_redis?.IsConnected == true) return _redis.GetDatabase();
            if (DateTime.UtcNow < _nextReconnectAttemptUtc) return null;

            if (!await _connectLock.WaitAsync(0)) return null;
            try
            {
                if (_redis?.IsConnected == true) return _redis.GetDatabase();
                if (DateTime.UtcNow < _nextReconnectAttemptUtc) return null;

                var options = ConfigurationOptions.Parse(_connectionString);
                options.AbortOnConnectFail = false;
                options.ConnectTimeout = 1000;
                options.SyncTimeout = 1000;
                options.AsyncTimeout = 1000;
                options.ConnectRetry = 1;

                var mux = await ConnectionMultiplexer.ConnectAsync(options);
                if (mux.IsConnected)
                {
                    _redis?.Dispose();
                    _redis = mux;
                    _logger.LogInformation("Connected to Redis at {Endpoint}", _connectionString);
                    return _redis.GetDatabase();
                }

                mux.Dispose();
                _nextReconnectAttemptUtc = DateTime.UtcNow.AddSeconds(30);
                return null;
            }
            catch
            {
                _nextReconnectAttemptUtc = DateTime.UtcNow.AddSeconds(30);
                return null;
            }
            finally
            {
                _connectLock.Release();
            }
        }

        public async Task<T?> GetAsync<T>(string key)
        {
            var db = await TryGetDatabaseAsync();
            if (db != null)
            {
                try
                {
                    var val = await db.StringGetAsync(key);
                    if (val.HasValue)
                    {
                        return JsonSerializer.Deserialize<T>(val!);
                    }
                    return default;
                }
                catch
                {
                    // Fall through to memory cache
                }
            }

            return _memoryCache.TryGetValue(key, out T? cached) ? cached : default;
        }

        public async Task SetAsync<T>(string key, T value, TimeSpan ttl)
        {
            _memoryCache.Set(key, value, ttl);

            var db = await TryGetDatabaseAsync();
            if (db != null)
            {
                try
                {
                    var json = JsonSerializer.Serialize(value);
                    await db.StringSetAsync(key, json, ttl);
                }
                catch
                {
                    // Memory cache already populated
                }
            }
        }

        public async Task RemoveAsync(string key)
        {
            _memoryCache.Remove(key);

            var db = await TryGetDatabaseAsync();
            if (db != null)
            {
                try
                {
                    await db.KeyDeleteAsync(key);
                }
                catch { }
            }
        }

        public async Task RecordItemAccessAsync(int auctionId)
        {
            if (auctionId <= 0) return;
            _memoryAccessCounts.AddOrUpdate(auctionId, 1, (_, count) => count + 1);

            var db = await TryGetDatabaseAsync();
            if (db != null)
            {
                try
                {
                    await db.SortedSetIncrementAsync(FrequentSetKey, auctionId.ToString(), 1);
                }
                catch { }
            }
        }

        public async Task<List<(int AuctionId, double AccessCount)>> GetTopFrequentAuctionIdsAsync(int count = 10)
        {
            count = Math.Clamp(count, 1, 50);

            var db = await TryGetDatabaseAsync();
            if (db != null)
            {
                try
                {
                    var entries = await db.SortedSetRangeByRankWithScoresAsync(FrequentSetKey, 0, count - 1, Order.Descending);
                    var results = new List<(int, double)>(entries.Length);
                    foreach (var entry in entries)
                    {
                        if (int.TryParse(entry.Element.ToString(), out int id))
                        {
                            results.Add((id, entry.Score));
                        }
                    }
                    if (results.Count > 0) return results;
                }
                catch { }
            }

            return _memoryAccessCounts
                .OrderByDescending(kv => kv.Value)
                .Take(count)
                .Select(kv => (kv.Key, (double)kv.Value))
                .ToList();
        }

        public void Dispose()
        {
            _redis?.Dispose();
            _connectLock.Dispose();
        }
    }
}
