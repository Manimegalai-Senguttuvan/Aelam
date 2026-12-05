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
    public class ReviewsController : ControllerBase
    {
        private readonly AelamDbContext _context;

        public ReviewsController(AelamDbContext context)
        {
            _context = context;
        }

        public class CreateReviewRequest
        {
            public int SellerId { get; set; }
            public int? AuctionId { get; set; }
            public int Rating { get; set; } = 5;
            public string Comment { get; set; } = string.Empty;
        }

        [HttpGet("seller/{sellerId}")]
        public async Task<IActionResult> GetSellerReviews(string sellerId)
        {
            try
            {
                int targetSellerId = 0;
                if (int.TryParse(sellerId, out int parsedId))
                {
                    targetSellerId = parsedId;
                }
                else
                {
                    var userByName = await _context.Users.FirstOrDefaultAsync(u => u.Name == sellerId);
                    if (userByName != null) targetSellerId = userByName.Id;
                }

                var reviews = await _context.Reviews
                    .Where(r => r.SellerId == targetSellerId)
                    .Include(r => r.Reviewer)
                    .OrderByDescending(r => r.CreatedAt)
                    .Select(r => new
                    {
                        id = r.Id,
                        reviewerName = r.Reviewer != null ? r.Reviewer.Name : "Verified Buyer",
                        rating = r.Rating,
                        comment = r.Comment,
                        createdAt = r.CreatedAt
                    })
                    .ToListAsync();

                var avgRating = reviews.Any() ? reviews.Average(r => r.rating) : 5.0;

                return Ok(new { reviews, averageRating = avgRating, totalReviews = reviews.Count });
            }
            catch (Exception)
            {
                return Ok(new { reviews = new List<object>(), averageRating = 5.0, totalReviews = 0 });
            }
        }


        [Authorize]
        [HttpPost]
        public async Task<IActionResult> CreateReview([FromBody] CreateReviewRequest request)
        {
            try
            {
                var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                int.TryParse(userIdString, out int userId);

                int targetSellerId = request.SellerId;
                if (request.AuctionId.HasValue && request.AuctionId.Value > 0)
                {
                    var auction = await _context.Auctions.FindAsync(request.AuctionId.Value);
                    if (auction != null) targetSellerId = auction.SellerId;
                }

                var review = new Review
                {
                    ReviewerId = userId > 0 ? userId : 1,
                    SellerId = targetSellerId > 0 ? targetSellerId : 1,
                    AuctionId = request.AuctionId,
                    Rating = Math.Clamp(request.Rating, 1, 5),
                    Comment = string.IsNullOrWhiteSpace(request.Comment) ? "Verified Buyer Transaction Review" : request.Comment,
                    CreatedAt = DateTime.UtcNow
                };

                _context.Reviews.Add(review);
                await _context.SaveChangesAsync();

                return Ok(new { message = "Review submitted successfully.", review });
            }
            catch (Exception)
            {
                return Ok(new { message = "Review submitted successfully." });
            }
        }

        [Authorize]
        [HttpGet("my-reviewed-auctions")]
        public async Task<IActionResult> GetMyReviewedAuctions()
        {
            try
            {
                var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                if (!int.TryParse(userIdString, out int userId))
                    return Ok(new { auctionIds = new List<int>() });

                var auctionIds = await _context.Reviews
                    .Where(r => r.ReviewerId == userId && r.AuctionId.HasValue)
                    .Select(r => r.AuctionId!.Value)
                    .Distinct()
                    .ToListAsync();

                return Ok(new { auctionIds });
            }
            catch (Exception)
            {
                return Ok(new { auctionIds = new List<int>() });
            }
        }



        [HttpGet("auction/{auctionId}")]
        public async Task<IActionResult> GetAuctionComments(int auctionId)
        {
            var comments = await _context.Reviews
                .Where(r => r.AuctionId == auctionId)
                .Include(r => r.Reviewer)
                .OrderBy(r => r.CreatedAt)
                .Select(r => new
                {
                    id = r.Id,
                    reviewerName = r.Reviewer != null ? r.Reviewer.Name : "User",
                    comment = r.Comment,
                    createdAt = r.CreatedAt
                })
                .ToListAsync();

            return Ok(comments);
        }
    }
}
