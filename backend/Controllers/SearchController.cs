using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Backend.Data;
using Backend.Models;
using Backend.Services;
using System.Diagnostics;
using System.Security.Claims;

namespace Backend.Controllers
{
    public class SearchIndexItem
    {
        public int Id { get; set; }
        public int SellerId { get; set; }
        public string Title { get; set; } = string.Empty;
        public string TitleLower { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string ImageUrl { get; set; } = string.Empty;
        public decimal StartPrice { get; set; }
        public decimal CurrentBid { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime EndTime { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class SortedAuctionIndex
    {
        public List<SearchIndexItem> ByTitle { get; set; } = new();
        public List<SearchIndexItem> ByPrice { get; set; } = new();
    }

    [ApiController]
    [Route("api/[controller]")]
    public class SearchController : ControllerBase
    {
        private const string SearchIndexCacheKey = "aelam:search_index_v1";
        private readonly AelamDbContext _context;
        private readonly RedisCacheService _cacheService;

        public SearchController(AelamDbContext context, RedisCacheService cacheService)
        {
            _context = context;
            _cacheService = cacheService;
        }

        private async Task<SortedAuctionIndex> GetSortedIndexAsync()
        {
            var cached = await _cacheService.GetAsync<SortedAuctionIndex>(SearchIndexCacheKey);
            if (cached != null) return cached;

            var items = await _context.Auctions
                .AsNoTracking()
                .Select(a => new SearchIndexItem
                {
                    Id = a.Id,
                    SellerId = a.SellerId,
                    Title = a.Title,
                    TitleLower = (a.Title ?? string.Empty).ToLower(),
                    Category = a.Category,
                    Description = a.Description,
                    ImageUrl = a.ImageUrl,
                    StartPrice = a.StartPrice,
                    CurrentBid = a.CurrentBid,
                    Status = a.Status,
                    EndTime = a.EndTime,
                    CreatedAt = a.CreatedAt
                })
                .ToListAsync();

            var index = new SortedAuctionIndex
            {
                ByTitle = items.OrderBy(i => i.TitleLower, StringComparer.Ordinal).ToList(),
                ByPrice = items.OrderBy(i => i.CurrentBid).ToList()
            };

            await _cacheService.SetAsync(SearchIndexCacheKey, index, TimeSpan.FromSeconds(30));
            return index;
        }

        // O(log n) lower bound for title prefix binary search
        private static int LowerBoundTitle(List<SearchIndexItem> sorted, string prefix, ref int comparisons)
        {
            int low = 0, high = sorted.Count;
            while (low < high)
            {
                comparisons++;
                int mid = low + ((high - low) / 2);
                if (string.Compare(sorted[mid].TitleLower, prefix, StringComparison.Ordinal) < 0)
                    low = mid + 1;
                else
                    high = mid;
            }
            return low;
        }

        // O(log n) lower bound for price binary search
        private static int LowerBoundPrice(List<SearchIndexItem> sorted, decimal minPrice, ref int comparisons)
        {
            int low = 0, high = sorted.Count;
            while (low < high)
            {
                comparisons++;
                int mid = low + ((high - low) / 2);
                if (sorted[mid].CurrentBid < minPrice)
                    low = mid + 1;
                else
                    high = mid;
            }
            return low;
        }

        // O(log n) upper bound for price binary search (first element > maxPrice)
        private static int UpperBoundPrice(List<SearchIndexItem> sorted, decimal maxPrice, ref int comparisons)
        {
            int low = 0, high = sorted.Count;
            while (low < high)
            {
                comparisons++;
                int mid = low + ((high - low) / 2);
                if (sorted[mid].CurrentBid <= maxPrice)
                    low = mid + 1;
                else
                    high = mid;
            }
            return low;
        }

        [HttpGet("auctions")]
        public async Task<IActionResult> SearchAuctions(
            [FromQuery] string? q,
            [FromQuery] string? category,
            [FromQuery] decimal? minPrice,
            [FromQuery] decimal? maxPrice,
            [FromQuery] string? status,
            [FromQuery] string? sortBy,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var sw = Stopwatch.StartNew();
            var index = await GetSortedIndexAsync();
            int comparisons = 0;
            string algorithm = "binary_search_index";

            IEnumerable<SearchIndexItem> candidates;

            if (!string.IsNullOrWhiteSpace(q))
            {
                var lowerQ = q.Trim().ToLowerInvariant();
                var startIdx = LowerBoundTitle(index.ByTitle, lowerQ, ref comparisons);
                var prefixMatches = new List<SearchIndexItem>();

                for (int i = startIdx; i < index.ByTitle.Count; i++)
                {
                    comparisons++;
                    if (index.ByTitle[i].TitleLower.StartsWith(lowerQ, StringComparison.Ordinal))
                        prefixMatches.Add(index.ByTitle[i]);
                    else
                        break;
                }

                if (prefixMatches.Count > 0)
                {
                    candidates = prefixMatches;
                    algorithm = "binary_search_prefix";
                }
                else
                {
                    // Fallback to substring scan across title/description/category if no exact prefix match
                    candidates = index.ByTitle.Where(a =>
                        a.TitleLower.Contains(lowerQ, StringComparison.Ordinal) ||
                        (a.Description ?? string.Empty).Contains(lowerQ, StringComparison.OrdinalIgnoreCase) ||
                        (a.Category ?? string.Empty).Contains(lowerQ, StringComparison.OrdinalIgnoreCase));
                    algorithm = "binary_search_then_substring_fallback";
                }
            }
            else if (minPrice.HasValue || maxPrice.HasValue)
            {
                int lowIdx = minPrice.HasValue ? LowerBoundPrice(index.ByPrice, minPrice.Value, ref comparisons) : 0;
                int highIdx = maxPrice.HasValue ? UpperBoundPrice(index.ByPrice, maxPrice.Value, ref comparisons) : index.ByPrice.Count;
                int count = Math.Max(0, highIdx - lowIdx);
                candidates = index.ByPrice.Skip(lowIdx).Take(count);
                algorithm = "binary_search_price_range";
            }
            else
            {
                candidates = index.ByTitle;
            }

            if (!string.IsNullOrWhiteSpace(category))
                candidates = candidates.Where(a => string.Equals(a.Category, category, StringComparison.OrdinalIgnoreCase));

            if (minPrice.HasValue)
                candidates = candidates.Where(a => a.CurrentBid >= minPrice.Value);

            if (maxPrice.HasValue)
                candidates = candidates.Where(a => a.CurrentBid <= maxPrice.Value);

            if (!string.IsNullOrWhiteSpace(status))
                candidates = candidates.Where(a => string.Equals(a.Status, status, StringComparison.OrdinalIgnoreCase));

            var ordered = sortBy?.ToLowerInvariant() switch
            {
                "price_asc" => candidates.OrderBy(a => a.CurrentBid),
                "price_desc" => candidates.OrderByDescending(a => a.CurrentBid),
                "ending_soon" => candidates.OrderBy(a => a.EndTime),
                "newest" => candidates.OrderByDescending(a => a.CreatedAt),
                _ => candidates.OrderByDescending(a => a.CreatedAt)
            };

            var allMatches = ordered.ToList();
            var total = allMatches.Count;
            var auctions = allMatches
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(a => new
                {
                    id = a.Id,
                    sellerId = a.SellerId,
                    title = a.Title,
                    category = a.Category,
                    description = a.Description,
                    imageUrl = a.ImageUrl,
                    startPrice = a.StartPrice,
                    currentBid = a.CurrentBid,
                    status = a.Status,
                    endTime = a.EndTime,
                    createdAt = a.CreatedAt
                })
                .ToList();

            sw.Stop();
            return Ok(new
            {
                auctions,
                total,
                page,
                pageSize,
                totalPages = (int)Math.Ceiling((double)total / pageSize),
                searchAlgorithm = algorithm,
                comparisons,
                cacheProvider = _cacheService.ProviderName,
                elapsedMs = Math.Round(sw.Elapsed.TotalMilliseconds, 3)
            });
        }

        [Authorize]
        [HttpGet("recommendations")]
        public async Task<IActionResult> GetRecommendations()
        {
            try
            {
                var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                int.TryParse(userIdString, out int userId);

                var recommendations = await _context.Auctions
                    .Where(a => a.Status == "live")
                    .OrderByDescending(a => a.CreatedAt)
                    .Take(12)
                    .Select(a => new
                    {
                        id = a.Id,
                        title = a.Title,
                        category = a.Category,
                        imageUrl = a.ImageUrl,
                        currentBid = a.CurrentBid,
                        endTime = a.EndTime
                    })
                    .ToListAsync();

                return Ok(new { recommendations, basedOn = new List<string>() });
            }
            catch
            {
                return Ok(new { recommendations = new List<object>(), basedOn = new List<string>() });
            }
        }


        [Authorize]
        [HttpPost("watchlist/{auctionId}")]
        public async Task<IActionResult> AddToWatchlist(int auctionId)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(userIdString, out int userId))
                return Unauthorized(new { error = "Not authorized." });

            var exists = await _context.WatchlistItems
                .AnyAsync(w => w.UserId == userId && w.AuctionId == auctionId);

            if (exists)
                return BadRequest(new { error = "Already in watchlist." });

            _context.WatchlistItems.Add(new WatchlistItem
            {
                UserId = userId,
                AuctionId = auctionId
            });
            await _context.SaveChangesAsync();

            return Ok(new { message = "Added to watchlist." });
        }

        [Authorize]
        [HttpDelete("watchlist/{auctionId}")]
        public async Task<IActionResult> RemoveFromWatchlist(int auctionId)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(userIdString, out int userId))
                return Unauthorized(new { error = "Not authorized." });

            var item = await _context.WatchlistItems
                .FirstOrDefaultAsync(w => w.UserId == userId && w.AuctionId == auctionId);

            if (item == null) return NotFound(new { error = "Not in watchlist." });

            _context.WatchlistItems.Remove(item);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Removed from watchlist." });
        }

        [Authorize]
        [HttpGet("watchlist")]
        public async Task<IActionResult> GetWatchlist()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(userIdString, out int userId))
                return Unauthorized(new { error = "Not authorized." });

            var items = await _context.WatchlistItems
                .Where(w => w.UserId == userId)
                .Include(w => w.Auction)
                .Select(w => new
                {
                    id = w.Id,
                    auction = w.Auction != null ? new
                    {
                        id = w.Auction.Id,
                        title = w.Auction.Title,
                        imageUrl = w.Auction.ImageUrl,
                        currentBid = w.Auction.CurrentBid,
                        status = w.Auction.Status,
                        endTime = w.Auction.EndTime
                    } : null
                })
                .ToListAsync();

            return Ok(new { watchlist = items });
        }

        [HttpGet("users")]
        public async Task<IActionResult> SearchUsers([FromQuery] string? q)
        {
            var query = _context.Users.AsQueryable();
            if (!string.IsNullOrWhiteSpace(q))
            {
                var lowerQ = q.ToLower().Trim();
                query = query.Where(u => u.Name.ToLower().Contains(lowerQ) || u.Email.ToLower().Contains(lowerQ));
            }

            var matchedUsers = await query
                .Take(25)
                .Select(u => new { id = u.Id, name = u.Name, email = u.Email, role = u.Role })
                .ToListAsync();

            var searchResults = new List<object>();
            foreach (var u in matchedUsers)
            {
                var prof = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == u.id);
                searchResults.Add(new
                {
                    id = u.id,
                    name = u.name,
                    email = u.email,
                    role = u.role,
                    avatarUrl = prof?.AvatarUrl,
                    isPrivate = prof?.IsPrivate ?? false
                });
            }

            return Ok(new { users = searchResults });
        }
    }
}
