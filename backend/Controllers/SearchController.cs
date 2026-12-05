using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Backend.Data;
using Backend.Models;
using System.Security.Claims;

namespace Backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class SearchController : ControllerBase
    {
        private readonly AelamDbContext _context;

        public SearchController(AelamDbContext context)
        {
            _context = context;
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
            var query = _context.Auctions.AsQueryable();

            if (!string.IsNullOrWhiteSpace(q))
            {
                var lowerQ = q.ToLower();
                query = query.Where(a =>
                    a.Title.ToLower().Contains(lowerQ) ||
                    a.Description.ToLower().Contains(lowerQ) ||
                    a.Category.ToLower().Contains(lowerQ));
            }

            if (!string.IsNullOrWhiteSpace(category))
                query = query.Where(a => a.Category == category);

            if (minPrice.HasValue)
                query = query.Where(a => a.CurrentBid >= minPrice.Value);

            if (maxPrice.HasValue)
                query = query.Where(a => a.CurrentBid <= maxPrice.Value);

            if (!string.IsNullOrWhiteSpace(status))
                query = query.Where(a => a.Status == status);

            query = sortBy?.ToLower() switch
            {
                "price_asc" => query.OrderBy(a => a.CurrentBid),
                "price_desc" => query.OrderByDescending(a => a.CurrentBid),
                "ending_soon" => query.OrderBy(a => a.EndTime),
                "newest" => query.OrderByDescending(a => a.CreatedAt),
                _ => query.OrderByDescending(a => a.CreatedAt)
            };

            var total = await query.CountAsync();
            var auctions = await query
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
                .ToListAsync();

            return Ok(new { auctions, total, page, pageSize, totalPages = (int)Math.Ceiling((double)total / pageSize) });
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
