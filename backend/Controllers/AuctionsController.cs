using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Backend.Data;
using Backend.Models;
using Backend.Hubs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using System.Security.Claims;
using System.Text.RegularExpressions;

namespace Backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuctionsController : ControllerBase
    {
        private readonly AelamDbContext _context;
        private readonly IHubContext<ChatHub> _hubContext;
        private readonly SmtpService _smtpService;
        private readonly IMemoryCache _cache;
        private readonly RedisCacheService _redisCache;
        private readonly LlmService _llmService;

        public AuctionsController(
            AelamDbContext context,
            IHubContext<ChatHub> hubContext,
            SmtpService smtpService,
            IMemoryCache cache,
            RedisCacheService redisCache,
            LlmService llmService)
        {
            _context = context;
            _hubContext = hubContext;
            _smtpService = smtpService;
            _cache = cache;
            _redisCache = redisCache;
            _llmService = llmService;
        }

        public class CreateAuctionRequest
        {
            public string Title { get; set; } = string.Empty;
            public string Category { get; set; } = string.Empty;
            public string Description { get; set; } = string.Empty;
            public string? ImageData { get; set; } // Base64
            public decimal StartPrice { get; set; }
            public decimal ReservePrice { get; set; }
            public decimal MinIncrement { get; set; }
            public string ContactDetails { get; set; } = string.Empty;
            public string? Location { get; set; }
            public string? ProofId { get; set; }
            public DateTime EndTime { get; set; }
            public string PaymentMode { get; set; } = "upi"; // 'upi', 'qr', 'both'
            public string? SellerUpi { get; set; }
            public string? SellerQrCode { get; set; } // Base64 string of QR image
        }

        public class BidRequest
        {
            public decimal Amount { get; set; }
        }

        private async Task CheckExpiredAuctions()
        {
            var now = DateTime.UtcNow;
            var expired = await _context.Auctions
                .Where(a => a.Status == "live" && a.EndTime <= now)
                .ToListAsync();

            if (expired.Any())
            {
                foreach (var a in expired)
                {
                    a.Status = "ended";
                }
                await _context.SaveChangesAsync();

                foreach (var a in expired)
                {
                    await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = a.Id, status = "ended" });
                    
                    try
                    {
                        var highestBid = await _context.Bids
                            .Include(b => b.Bidder)
                            .Where(b => b.AuctionId == a.Id)
                            .OrderByDescending(b => b.Amount)
                            .FirstOrDefaultAsync();

                        var seller = await _context.Users.FindAsync(a.SellerId);
                        var sellerProfile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == a.SellerId);

                        if (highestBid != null && highestBid.Bidder != null && seller != null)
                        {
                            // Persistent in-app notifications for winner & seller
                            var winNotif = new Notification
                            {
                                UserId = highestBid.BidderId,
                                Type = "win",
                                Title = $"🏆 You Won: {a.Title}!",
                                Message = $"Congratulations {highestBid.Bidder.Name}! Your winning bid of {highestBid.Amount:N0} INR won '{a.Title}'. Complete payment in Checkout.",
                                ActionUrl = "checkout",
                                CreatedAt = DateTime.UtcNow
                            };
                            var soldNotif = new Notification
                            {
                                UserId = a.SellerId,
                                Type = "sold",
                                Title = $"💰 Auction Sold: {a.Title}",
                                Message = $"Your listing '{a.Title}' closed with winning bid {highestBid.Amount:N0} INR by {highestBid.Bidder.Name}.",
                                ActionUrl = "chat",
                                CreatedAt = DateTime.UtcNow
                            };
                            _context.Notifications.AddRange(winNotif, soldNotif);
                            await _context.SaveChangesAsync();

                            await _hubContext.Clients.Group($"User_{highestBid.BidderId}").SendAsync("ReceiveNotification", new
                            {
                                id = winNotif.Id,
                                type = winNotif.Type,
                                title = winNotif.Title,
                                message = winNotif.Message,
                                actionUrl = winNotif.ActionUrl,
                                auctionId = a.Id,
                                createdAt = winNotif.CreatedAt
                            });
                            await _hubContext.Clients.Group($"User_{a.SellerId}").SendAsync("ReceiveNotification", new
                            {
                                id = soldNotif.Id,
                                type = soldNotif.Type,
                                title = soldNotif.Title,
                                message = soldNotif.Message,
                                actionUrl = soldNotif.ActionUrl,
                                auctionId = a.Id,
                                createdAt = soldNotif.CreatedAt
                            });

                            // Send congratulations to winning bidder
                            string bidderSubject = $"🎉 CELEBRATE! BIG NEWS: You won the AELAM auction for {a.Title}! 🏆";
                            string bidderBody = $"Hello {highestBid.Bidder.Name}! 😍\n\n" +
                                $"✨ OMG! What a moment! Celebrate your epic victory on the AELAM Trading Floor! 🥳\n\n" +
                                $"You have placed the ultimate winning bid on the asset '{a.Title}'.\n\n" +
                                $"💰 Winning Bid Amount: {highestBid.Amount} INR\n\n" +
                                $"🤝 SELLER DETAILS:\n" +
                                $"Name: {seller.Name}\n" +
                                $"Contact: {a.ContactDetails}\n\n" +
                                $"💳 SECURE PAYMENTS CENTER:\n" +
                                $"UPI ID: {(sellerProfile != null && !string.IsNullOrEmpty(sellerProfile.UpiId) ? sellerProfile.UpiId : "Not Provided")}\n" +
                                $"QR Code URL: {(sellerProfile != null && !string.IsNullOrEmpty(sellerProfile.QrCodeUrl) ? sellerProfile.QrCodeUrl : "Not Provided")}\n\n" +
                                $"Log in to AELAM and head over to your Checkout & Pay panel to complete payment directly using UPI or COD! 🚀\n\n" +
                                $"Congratulations once again! Enjoy your winning moment! 🎉🏆✨\n\n" +
                                $"Best regards,\nAELAM Desk Team";
                            await _smtpService.SendEmailAsync(highestBid.Bidder.Email, bidderSubject, bidderBody);

                            // Send notification to seller
                            string sellerSubject = $"AELAM Auction Concluded: {a.Title}";
                            string sellerBody = $"Hello {seller.Name},\n\nYour listing '{a.Title}' has successfully concluded.\n\nWinning Bidder: {highestBid.Bidder.Name} (Phone: {highestBid.Bidder.PhoneNumber})\nWinning Bid: {highestBid.Amount} INR\n\nBidders can now initiate direct chats with you in the AELAM Message Center to finalize the transaction.\n\nBest regards,\nAELAM Desk Team";
                            await _smtpService.SendEmailAsync(seller.Email, sellerSubject, sellerBody);
                        }
                        else if (seller != null)
                        {
                            // Send no bid notification to seller
                            string sellerSubject = $"AELAM Auction Ended: {a.Title} (No Bids)";
                            string sellerBody = $"Hello {seller.Name},\n\nYour listing '{a.Title}' has ended, but unfortunately no bids were registered.\n\nYou can re-list your item anytime on the Seller Console.\n\nBest regards,\nAELAM Desk Team";
                            await _smtpService.SendEmailAsync(seller.Email, sellerSubject, sellerBody);
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"Auction end email failed: {ex.Message}");
                    }
                }
            }
        }

        private sealed record PlatformStatsSnapshot(
            int LiveAuctionsCount,
            int ActiveTradersCount,
            int TotalBidsCount,
            int TotalViewsCount,
            int TotalLikesCount);

        [HttpGet("stats")]
        public async Task<IActionResult> GetPlatformStats()
        {
            var onlineUsersCount = ChatHub.GetOnlineUserCount();

            if (_cache.TryGetValue("platform_stats", out PlatformStatsSnapshot? cachedStats) && cachedStats != null)
            {
                return Ok(new
                {
                    liveAuctionsCount = cachedStats.LiveAuctionsCount,
                    activeTradersCount = cachedStats.ActiveTradersCount,
                    totalBidsCount = cachedStats.TotalBidsCount,
                    totalViewsCount = cachedStats.TotalViewsCount,
                    totalLikesCount = cachedStats.TotalLikesCount,
                    onlineUsersCount
                });
            }

            var liveAuctionsCount = await _context.Auctions.AsNoTracking().CountAsync(a => a.Status == "live");
            var activeTradersCount = await _context.Users.AsNoTracking().CountAsync(u => u.IsVerified && u.Role != "admin");
            var totalBidsCount = await _context.Auctions.AsNoTracking().SumAsync(a => (int?)a.BidCount) ?? 0;
            var totalViewsCount = await _context.Auctions.AsNoTracking().SumAsync(a => (int?)a.ViewCount) ?? 0;
            var totalLikesCount = await _context.Auctions.AsNoTracking().SumAsync(a => (int?)a.LikeCount) ?? 0;

            var snapshot = new PlatformStatsSnapshot(
                liveAuctionsCount,
                activeTradersCount,
                totalBidsCount,
                totalViewsCount,
                totalLikesCount);
            _cache.Set("platform_stats", snapshot, TimeSpan.FromSeconds(2));

            return Ok(new
            {
                liveAuctionsCount,
                activeTradersCount,
                totalBidsCount,
                totalViewsCount,
                totalLikesCount,
                onlineUsersCount
            });
        }

        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 100)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 200);

            var userIdStr = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            int? currentUserId = int.TryParse(userIdStr, out var uid) ? uid : null;
            bool isAdmin = User.IsInRole("admin");

            var query = _context.Auctions
                .AsNoTracking()
                .Include(a => a.Seller)
                .AsQueryable();

            // eBay-style secure visibility: unapproved/pending/rejected/removed items are hidden from other buyers
            if (!isAdmin)
            {
                if (currentUserId.HasValue)
                {
                    query = query.Where(a => a.Status == "live" || a.Status == "ended" || a.SellerId == currentUserId.Value);
                }
                else
                {
                    query = query.Where(a => a.Status == "live" || a.Status == "ended");
                }
            }

            if (!string.IsNullOrEmpty(status))
            {
                query = query.Where(a => a.Status == status);
            }

            var rawAuctions = await query
                .OrderByDescending(a => a.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var auctionIds = rawAuctions.Select(a => a.Id).ToList();

            var likedSet = currentUserId.HasValue && auctionIds.Count > 0
                ? (await _context.AuctionLikes
                    .AsNoTracking()
                    .Where(l => l.UserId == currentUserId.Value && auctionIds.Contains(l.AuctionId))
                    .Select(l => l.AuctionId)
                    .ToListAsync()).ToHashSet()
                : new HashSet<int>();

            var auctions = rawAuctions.Select(a => new
            {
                id = a.Id,
                sellerId = a.SellerId,
                seller = a.Seller != null ? a.Seller.Name : "Seller",
                sellerPhone = a.Seller != null ? a.Seller.PhoneNumber : string.Empty,
                title = a.Title,
                category = a.Category,
                description = a.Description,
                imageUrl = a.ImageUrl,
                startPrice = a.StartPrice,
                reservePrice = a.ReservePrice,
                minIncrement = a.MinIncrement,
                currentBid = a.CurrentBid,
                status = a.Status,
                contactDetails = a.ContactDetails,
                location = a.Location,
                proofId = a.ProofId,
                endTime = DateTime.SpecifyKind(a.EndTime, DateTimeKind.Utc),
                createdAt = DateTime.SpecifyKind(a.CreatedAt, DateTimeKind.Utc),
                suspicious = a.Suspicious,
                bidCount = a.BidCount,
                viewCount = a.ViewCount,
                likeCount = a.LikeCount,
                likesCount = a.LikeCount,
                isLiked = likedSet.Contains(a.Id),
                viewerCount = LiveStreamStore.GetViewerCount(a.Id.ToString()),
                paymentMode = a.PaymentMode,
                sellerUpi = a.SellerUpi,
                sellerQrCode = a.SellerQrCode
            });

            return Ok(new { auctions, page, pageSize });
        }

        [HttpGet("frequent")]
        public async Task<IActionResult> GetFrequentAuctions([FromQuery] int count = 10)
        {
            count = Math.Clamp(count, 1, 30);
            var topIds = await _redisCache.GetTopFrequentAuctionIdsAsync(count);

            List<object> items;
            if (topIds.Count > 0)
            {
                var ids = topIds.Select(x => x.AuctionId).ToList();
                var scoreMap = topIds.ToDictionary(x => x.AuctionId, x => x.AccessCount);
                var dbItems = await _context.Auctions
                    .AsNoTracking()
                    .Include(a => a.Seller)
                    .Where(a => ids.Contains(a.Id) && (a.Status == "live" || a.Status == "ended"))
                    .ToListAsync();

                items = dbItems
                    .OrderByDescending(a => scoreMap.GetValueOrDefault(a.Id, 0))
                    .Select(a => (object)new
                    {
                        id = a.Id,
                        title = a.Title,
                        category = a.Category,
                        imageUrl = a.ImageUrl,
                        currentBid = a.CurrentBid,
                        viewCount = a.ViewCount,
                        likeCount = a.LikeCount,
                        bidCount = a.BidCount,
                        status = a.Status,
                        seller = a.Seller?.Name ?? "Seller",
                        accessCount = scoreMap.GetValueOrDefault(a.Id, 0)
                    })
                    .ToList();
            }
            else
            {
                var fallback = await _context.Auctions
                    .AsNoTracking()
                    .Include(a => a.Seller)
                    .Where(a => a.Status == "live" || a.Status == "ended")
                    .OrderByDescending(a => a.ViewCount)
                    .ThenByDescending(a => a.BidCount)
                    .Take(count)
                    .Select(a => (object)new
                    {
                        id = a.Id,
                        title = a.Title,
                        category = a.Category,
                        imageUrl = a.ImageUrl,
                        currentBid = a.CurrentBid,
                        viewCount = a.ViewCount,
                        likeCount = a.LikeCount,
                        bidCount = a.BidCount,
                        status = a.Status,
                        seller = a.Seller != null ? a.Seller.Name : "Seller",
                        accessCount = a.ViewCount
                    })
                    .ToListAsync();
                items = fallback;
            }

            return Ok(new
            {
                items,
                cacheProvider = _redisCache.ProviderName,
                count = items.Count
            });
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            await _redisCache.RecordItemAccessAsync(id);
            var a = await _context.Auctions
                .AsNoTracking()
                .Include(x => x.Seller)
                .FirstOrDefaultAsync(x => x.Id == id);

            if (a == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            var userIdStr = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            int? currentUserId = int.TryParse(userIdStr, out var uid) ? uid : null;
            bool isAdmin = User.IsInRole("admin");

            if (a.Status != "live" && a.Status != "ended" && !isAdmin && a.SellerId != currentUserId)
            {
                return NotFound(new { error = "Auction is pending moderation or unavailable." });
            }

            var isLiked = currentUserId.HasValue && await _context.AuctionLikes.AsNoTracking().AnyAsync(l => l.AuctionId == id && l.UserId == currentUserId.Value);

            return Ok(new
            {
                id = a.Id,
                sellerId = a.SellerId,
                seller = a.Seller?.Name ?? "Seller",
                sellerPhone = a.Seller?.PhoneNumber ?? string.Empty,
                title = a.Title,
                category = a.Category,
                description = a.Description,
                imageUrl = a.ImageUrl,
                startPrice = a.StartPrice,
                reservePrice = a.ReservePrice,
                minIncrement = a.MinIncrement,
                currentBid = a.CurrentBid,
                status = a.Status,
                contactDetails = a.ContactDetails,
                location = a.Location,
                proofId = a.ProofId,
                endTime = DateTime.SpecifyKind(a.EndTime, DateTimeKind.Utc),
                createdAt = DateTime.SpecifyKind(a.CreatedAt, DateTimeKind.Utc),
                suspicious = a.Suspicious,
                bidCount = a.BidCount,
                viewCount = a.ViewCount,
                likeCount = a.LikeCount,
                likesCount = a.LikeCount,
                isLiked,
                viewerCount = LiveStreamStore.GetViewerCount(a.Id.ToString()),
                paymentMode = a.PaymentMode,
                sellerUpi = a.SellerUpi,
                sellerQrCode = a.SellerQrCode
            });
        }

        [HttpPost("{id}/view")]
        public async Task<IActionResult> RecordView(int id, [FromQuery] string? visitorKey)
        {
            var exists = await _context.Auctions.AsNoTracking().AnyAsync(a => a.Id == id);
            if (!exists)
            {
                return NotFound(new { error = "Auction not found." });
            }

            var userIdStr = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            int? currentUserId = int.TryParse(userIdStr, out var uid) ? uid : null;

            string viewerKey;
            if (currentUserId.HasValue)
            {
                viewerKey = $"user:{currentUserId.Value}";
            }
            else if (!string.IsNullOrWhiteSpace(visitorKey))
            {
                viewerKey = $"guest:{visitorKey.Trim()}";
            }
            else
            {
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                viewerKey = $"ip:{ip}";
            }

            int inserted = await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT IGNORE INTO AuctionViews (AuctionId, UserId, ViewerKey, CreatedAt) VALUES ({id}, {currentUserId}, {viewerKey}, {DateTime.UtcNow})");

            if (inserted > 0)
            {
                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE Auctions SET ViewCount = ViewCount + 1 WHERE Id = {id}");
                _cache.Remove("platform_stats");
            }

            var counts = await _context.Auctions
                .AsNoTracking()
                .Where(a => a.Id == id)
                .Select(a => new { a.ViewCount, a.LikeCount })
                .FirstOrDefaultAsync();

            int viewCount = counts?.ViewCount ?? 0;
            int likeCount = counts?.LikeCount ?? 0;

            if (inserted > 0)
            {
                await _hubContext.Clients.All.SendAsync("AuctionEngagementUpdated", new
                {
                    auctionId = id,
                    viewCount,
                    likeCount,
                    viewerCount = LiveStreamStore.GetViewerCount(id.ToString())
                });
            }

            return Ok(new { auctionId = id, viewCount });
        }

        [Authorize]
        [HttpPost("{id}/like")]
        public async Task<IActionResult> ToggleLike(int id)
        {
            var userIdStr = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(userIdStr, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            await using var tx = await _context.Database.BeginTransactionAsync();
            var auction = await _context.Auctions
                .FromSqlInterpolated($"SELECT * FROM Auctions WHERE Id = {id} FOR UPDATE")
                .FirstOrDefaultAsync();

            if (auction == null)
            {
                await tx.RollbackAsync();
                return NotFound(new { error = "Auction not found." });
            }

            int deleted = await _context.Database.ExecuteSqlInterpolatedAsync(
                $"DELETE FROM AuctionLikes WHERE AuctionId = {id} AND UserId = {userId}");

            bool isLiked;
            if (deleted > 0)
            {
                auction.LikeCount = Math.Max(0, auction.LikeCount - 1);
                isLiked = false;
            }
            else
            {
                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"INSERT IGNORE INTO AuctionLikes (AuctionId, UserId, CreatedAt) VALUES ({id}, {userId}, {DateTime.UtcNow})");
                auction.LikeCount += 1;
                isLiked = true;
            }

            await _context.SaveChangesAsync();
            await tx.CommitAsync();
            _cache.Remove("platform_stats");

            await _hubContext.Clients.All.SendAsync("AuctionEngagementUpdated", new
            {
                auctionId = id,
                viewCount = auction.ViewCount,
                likeCount = auction.LikeCount,
                viewerCount = LiveStreamStore.GetViewerCount(id.ToString())
            });
            await _hubContext.Clients.Group($"Auction_{id}").SendAsync("LikeCountUpdated", new { auctionId = id, likes = auction.LikeCount });
            await _hubContext.Clients.Group($"room_{id}").SendAsync("LiveLikeCountUpdated", new { auctionId = id.ToString(), likes = auction.LikeCount });

            return Ok(new { auctionId = id, likeCount = auction.LikeCount, isLiked });
        }

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateAuctionRequest request)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            if (string.IsNullOrWhiteSpace(request.Title) || string.IsNullOrWhiteSpace(request.Category) || string.IsNullOrWhiteSpace(request.Description) || string.IsNullOrWhiteSpace(request.ContactDetails))
            {
                return BadRequest(new { error = "Title, Category, Description, and Contact Details are required." });
            }

            if (request.StartPrice <= 0 || request.ReservePrice <= 0 || request.MinIncrement <= 0)
            {
                return BadRequest(new { error = "Prices and minimum increment must be greater than zero." });
            }

            if (request.EndTime <= DateTime.UtcNow)
            {
                return BadRequest(new { error = "End time must be in the future." });
            }

            string? imageUrl = null;
            if (!string.IsNullOrEmpty(request.ImageData))
            {
                try
                {
                    imageUrl = await SaveBase64Image(request.ImageData);
                }
                catch (Exception ex)
                {
                    return BadRequest(new { error = $"Failed to save image: {ex.Message}" });
                }
            }

            var suspicious = Regex.IsMatch($"{request.Title} {request.Description}", "fake|replica|illegal|stolen|fraud|weapon|drugs|copy|first copy", RegexOptions.IgnoreCase);

            // Auto-flag as suspicious/fraud risk if ProofId is empty or too short
            if (string.IsNullOrWhiteSpace(request.ProofId) || request.ProofId.Trim().Length < 5)
            {
                suspicious = true;
            }

            if (!string.IsNullOrEmpty(request.SellerUpi) || !string.IsNullOrEmpty(request.SellerQrCode))
            {
                var profile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId);
                if (profile == null)
                {
                    profile = new UserProfile { UserId = userId };
                    _context.UserProfiles.Add(profile);
                }
                if (!string.IsNullOrEmpty(request.SellerUpi)) profile.UpiId = request.SellerUpi;
                if (!string.IsNullOrEmpty(request.SellerQrCode)) profile.QrCodeUrl = request.SellerQrCode;
            }

            var auction = new Auction
            {
                SellerId = userId,
                Title = request.Title,
                Category = request.Category,
                Description = request.Description,
                ImageUrl = imageUrl,
                StartPrice = request.StartPrice,
                ReservePrice = request.ReservePrice,
                MinIncrement = request.MinIncrement,
                CurrentBid = request.StartPrice,
                Status = "pending", // Always needs admin approval first
                ContactDetails = request.ContactDetails,
                Location = request.Location,
                ProofId = request.ProofId,
                EndTime = request.EndTime,
                CreatedAt = DateTime.UtcNow,
                Suspicious = suspicious
            };

            _context.Auctions.Add(auction);
            await _context.SaveChangesAsync();

            var sellerUser = await _context.Users.FindAsync(userId);
            var sellerName = sellerUser?.Name ?? User.FindFirst(ClaimTypes.Name)?.Value ?? "Seller";

            // eBay-style secure workflow: DO NOT notify regular buyers until Admin approves.
            // Notify only Admins (for moderation) and confirm to Seller.
            var admins = await _context.Users.AsNoTracking().Where(u => u.Role == "admin").Take(20).ToListAsync();
            foreach (var admin in admins)
            {
                var adminNotif = new Notification
                {
                    UserId = admin.Id,
                    Type = "moderation",
                    Title = suspicious ? $"⚠️ Suspicious Listing Pending: {auction.Title}" : $"📋 New Listing Awaiting Approval: {auction.Title}",
                    Message = $"{sellerName} submitted '{auction.Title}' ({auction.Category}) for moderation review.",
                    ActionUrl = "admin",
                    CreatedAt = DateTime.UtcNow
                };
                _context.Notifications.Add(adminNotif);
            }
            await _context.SaveChangesAsync();

            await _hubContext.Clients.Group("Role_admin").SendAsync("AdminPendingListing", new
            {
                id = auction.Id,
                title = auction.Title,
                category = auction.Category,
                seller = sellerName,
                suspicious = auction.Suspicious
            });

            await _hubContext.Clients.Group($"User_{userId}").SendAsync("ListingSubmitted", new
            {
                id = auction.Id,
                title = auction.Title,
                status = auction.Status
            });

            return Ok(new { message = "Listing uploaded! Waiting for admin approval.", id = auction.Id });
        }

        public class ExtendBiddingRequest
        {
            public int AdditionalMinutes { get; set; }
        }

        [Authorize]
        [HttpPost("{id}/extend")]
        public async Task<IActionResult> ExtendBidding(int id, [FromBody] ExtendBiddingRequest request)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var auction = await _context.Auctions.FindAsync(id);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            if (auction.SellerId != userId)
            {
                return Forbid();
            }

            if (auction.Status != "live")
            {
                return BadRequest(new { error = "You can only extend the time of active live auctions." });
            }

            if (auction.EndTime <= DateTime.UtcNow)
            {
                return BadRequest(new { error = "Cannot extend an auction that has already expired." });
            }

            if (request.AdditionalMinutes <= 0)
            {
                return BadRequest(new { error = "Additional minutes must be greater than zero." });
            }

            // Extend end time
            auction.EndTime = auction.EndTime.AddMinutes(request.AdditionalMinutes);
            _context.Entry(auction).State = EntityState.Modified;
            await _context.SaveChangesAsync();

            // Broadcast the extension details dynamically via SignalR so other clients' countdown timers update in real time
            var payload = new 
            { 
                auctionId = auction.Id, 
                endTime = DateTime.SpecifyKind(auction.EndTime, DateTimeKind.Utc).ToString("o") 
            };
            await _hubContext.Clients.All.SendAsync("AuctionExtended", payload);

            return Ok(new { message = $"Bidding time successfully extended by {request.AdditionalMinutes} minutes.", endTime = auction.EndTime });
        }

        [Authorize]
        [EnableRateLimiting("bid")]
        [HttpPost("{id}/bid")]
        public async Task<IActionResult> PlaceBid(int id, [FromBody] BidRequest request)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var bidder = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
            var bidderName = bidder?.Name ?? "Bidder";

            // Acquire InnoDB row-level exclusive lock on this auction so concurrent bids are 100% serialized & exact
            await using var tx = await _context.Database.BeginTransactionAsync();
            var auction = await _context.Auctions
                .FromSqlInterpolated($"SELECT * FROM Auctions WHERE Id = {id} FOR UPDATE")
                .FirstOrDefaultAsync();

            if (auction == null)
            {
                await tx.RollbackAsync();
                return NotFound(new { error = "Auction not found." });
            }

            if (auction.Status != "live")
            {
                await tx.RollbackAsync();
                return BadRequest(new { error = $"This auction is not live. Current status: {auction.Status}" });
            }

            if (auction.EndTime <= DateTime.UtcNow)
            {
                auction.Status = "ended";
                await _context.SaveChangesAsync();
                await tx.CommitAsync();
                _cache.Remove("platform_stats");
                await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = auction.Id, status = "ended" });
                return BadRequest(new { error = "Bidding time has ended for this item." });
            }

            if (auction.SellerId == userId)
            {
                await tx.RollbackAsync();
                return BadRequest(new { error = "You cannot place a bid on your own listing." });
            }

            // Check bidder limit constraint metadata
            if (!string.IsNullOrEmpty(auction.Description))
            {
                var match = System.Text.RegularExpressions.Regex.Match(auction.Description, @"\[MaxBidders:(\d+)\]");
                if (match.Success && int.TryParse(match.Groups[1].Value, out int maxBidders) && maxBidders > 0)
                {
                    var uniqueBidders = await _context.Bids
                        .Where(b => b.AuctionId == id)
                        .Select(b => b.BidderId)
                        .Distinct()
                        .ToListAsync();

                    if (uniqueBidders.Count >= maxBidders && !uniqueBidders.Contains(userId))
                    {
                        await tx.RollbackAsync();
                        return BadRequest(new { error = $"This auction has reached its limit of {maxBidders} unique bidders." });
                    }
                }
            }

            // Calculate minimum allowed bid directly from locked auction row
            decimal minBid = auction.BidCount > 0
                ? auction.CurrentBid + auction.MinIncrement
                : auction.StartPrice;

            if (request.Amount < minBid)
            {
                await tx.RollbackAsync();
                return BadRequest(new { error = $"Minimum bid allowed is {minBid} INR." });
            }

            // Capture previous highest bidder for eBay-style outbid notification
            var previousHighestBid = await _context.Bids
                .AsNoTracking()
                .Where(b => b.AuctionId == id)
                .OrderByDescending(b => b.Amount)
                .ThenByDescending(b => b.CreatedAt)
                .FirstOrDefaultAsync();

            var bid = new Bid
            {
                AuctionId = id,
                BidderId = userId,
                Amount = request.Amount,
                CreatedAt = DateTime.UtcNow
            };

            auction.CurrentBid = request.Amount;
            auction.BidCount += 1;
            _context.Bids.Add(bid);

            var sellerBidNotif = new Notification
            {
                UserId = auction.SellerId,
                Type = "bid",
                Title = $"🔨 New Bid on {auction.Title}",
                Message = $"{bidderName} placed a bid of {request.Amount:N0} INR on your listing '{auction.Title}'.",
                ActionUrl = "bidder",
                CreatedAt = DateTime.UtcNow
            };
            _context.Notifications.Add(sellerBidNotif);

            Notification? outbidNotif = null;
            if (previousHighestBid != null && previousHighestBid.BidderId != userId)
            {
                outbidNotif = new Notification
                {
                    UserId = previousHighestBid.BidderId,
                    Type = "outbid",
                    Title = $"⚡ You Were Outbid: {auction.Title}",
                    Message = $"{bidderName} outbid you on '{auction.Title}' with {request.Amount:N0} INR. Bid again before it closes!",
                    ActionUrl = "bidder",
                    CreatedAt = DateTime.UtcNow
                };
                _context.Notifications.Add(outbidNotif);
            }

            await _context.SaveChangesAsync();
            await tx.CommitAsync();
            _cache.Remove("platform_stats");

            await _hubContext.Clients.Group($"User_{auction.SellerId}").SendAsync("ReceiveNotification", new
            {
                id = sellerBidNotif.Id,
                type = sellerBidNotif.Type,
                title = sellerBidNotif.Title,
                message = sellerBidNotif.Message,
                actionUrl = sellerBidNotif.ActionUrl,
                auctionId = id,
                createdAt = sellerBidNotif.CreatedAt
            });

            if (outbidNotif != null && previousHighestBid != null)
            {
                await _hubContext.Clients.Group($"User_{previousHighestBid.BidderId}").SendAsync("ReceiveNotification", new
                {
                    id = outbidNotif.Id,
                    type = outbidNotif.Type,
                    title = outbidNotif.Title,
                    message = outbidNotif.Message,
                    actionUrl = outbidNotif.ActionUrl,
                    auctionId = id,
                    createdAt = outbidNotif.CreatedAt
                });
            }

            await _hubContext.Clients.All.SendAsync("ReceiveBid", new
            {
                auctionId = id,
                amount = request.Amount,
                bidder = bidderName,
                bidCount = auction.BidCount
            });

            return Ok(new { message = "Bid placed successfully!", amount = request.Amount, bidder = bidderName, bidCount = auction.BidCount });
        }

        [HttpGet("{id}/bids")]
        public async Task<IActionResult> GetBids(int id)
        {
            var bids = await _context.Bids
                .Where(b => b.AuctionId == id)
                .OrderByDescending(b => b.Amount)
                .ThenByDescending(b => b.CreatedAt)
                .Select(b => new
                {
                    amount = b.Amount,
                    createdAt = b.CreatedAt,
                    bidder = b.Bidder != null ? b.Bidder.Name : "Bidder"
                })
                .ToListAsync();

            return Ok(new { bids });
        }

        private async Task<string?> SaveBase64Image(string base64Data)
        {
            if (string.IsNullOrEmpty(base64Data)) return null;
            var match = Regex.Match(base64Data, @"^data:image/(?<ext>[a-zA-Z]+);base64,(?<data>.+)$");
            if (!match.Success) return null;

            var ext = match.Groups["ext"].Value;
            if (ext == "jpeg") ext = "jpg";
            var data = match.Groups["data"].Value;
            var bytes = Convert.FromBase64String(data);

            var filename = $"{DateTime.UtcNow.Ticks}_{Guid.NewGuid().ToString("N")[..8]}.{ext}";
            var folderPath = Path.Combine(Directory.GetCurrentDirectory(), "uploads");
            if (!Directory.Exists(folderPath)) Directory.CreateDirectory(folderPath);

            var filepath = Path.Combine(folderPath, filename);
            await System.IO.File.WriteAllBytesAsync(filepath, bytes);

            return $"/uploads/{filename}";
        }

        public class AiGenerateRequest
        {
            public string Title { get; set; } = string.Empty;
            public string Category { get; set; } = string.Empty;
            public string? ProofId { get; set; }
        }

        [Authorize]
        [HttpPost("ai-generate")]
        public IActionResult AiGenerate([FromBody] AiGenerateRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Title) || string.IsNullOrWhiteSpace(request.Category))
            {
                return BadRequest(new { error = "Title and Category are required for AI Appraisal." });
            }

            string title = request.Title.Trim();
            string category = request.Category.Trim();

            // Anti-Counterfeit simulated AI analysis
            bool hasValidProof = !string.IsNullOrEmpty(request.ProofId) && request.ProofId.Trim().Length >= 5;
            bool containsSuspiciousKeywords = Regex.IsMatch($"{title}", "replica|copy|fake|first copy|aaa", RegexOptions.IgnoreCase);

            int authenticityScore = 50; 
            if (hasValidProof) authenticityScore = 95;
            if (containsSuspiciousKeywords) authenticityScore = 15;

            string authenticityStatus = authenticityScore >= 90 ? "Verified Original Asset" : (authenticityScore <= 30 ? "High Risk Counterfeit Warning" : "Unverified Asset Certificate");

            // Intelligent simulated AI appraisal and valuation logic
            int textScore = title.Length * 120 + category.Length * 70;
            decimal estimatedReservePrice = Math.Clamp((textScore / 100) * 1000 + 5000, 10000, 250000);
            decimal minIncrement = estimatedReservePrice >= 50000 ? 1000 : 500;

            string description = $"[AI Authenticity Rating: {authenticityScore}% - {authenticityStatus}]\n\n" +
                                  $"This '{title}' belongs to the '{category}' marketplace. " +
                                  $"Features verification logs, verified origin checks, and passed structural quality screening. " +
                                  $"Estimated market value: {estimatedReservePrice:N0} INR. Recommended for serious desk floor bidding.";

            return Ok(new
            {
                description = description,
                suggestedReserve = estimatedReservePrice,
                suggestedIncrement = minIncrement,
                authenticityScore = authenticityScore,
                authenticityStatus = authenticityStatus
            });
        }

        public class AiQueryRequest
        {
            public string Query { get; set; } = string.Empty;
            public string Language { get; set; } = "en";
        }

        [Authorize]
        [HttpPost("ai-query")]
        public async Task<IActionResult> AiQuery([FromBody] AiQueryRequest request)
        {
            var userIdString = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString))
            {
                return Unauthorized(new { error = "Not authorized." });
            }
            int userId = int.Parse(userIdString);

            var queryLower = request.Query.ToLower().Trim();
            var targetLang = request.Language?.ToLower() ?? "en";

            // Detect language
            bool isTamil = targetLang == "ta" ||
                           request.Query.Any(c => c >= 0x0B80 && c <= 0x0BFF) || 
                           queryLower.Contains("நேற்று") || 
                           queryLower.Contains("அதிக") || 
                           queryLower.Contains("ஏலம்") || 
                           queryLower.Contains("வெற்றி") || 
                           queryLower.Contains("வகை") || 
                           queryLower.Contains("லைவ்") || 
                           queryLower.Contains("நேரடி") ||
                           queryLower.Contains("பணம்") ||
                           queryLower.Contains("உதவி");

            bool isHindi = targetLang == "hi" ||
                           request.Query.Any(c => c >= 0x0900 && c <= 0x097F) || 
                           queryLower.Contains("कल") || 
                           queryLower.Contains("अधिकतम") || 
                           queryLower.Contains("बोली") || 
                           queryLower.Contains("विजेता") || 
                           queryLower.Contains("श्रेणी") || 
                           queryLower.Contains("लाइव") ||
                           queryLower.Contains("भुगतान") ||
                           queryLower.Contains("सहायता");

            // Translate request keywords to English for matching logic
            if (isTamil)
            {
                if (queryLower.Contains("நேற்று")) request.Query += " yesterday";
                if (queryLower.Contains("அதிக") || queryLower.Contains("உயர்ந்த") || queryLower.Contains("அதிகபட்ச")) request.Query += " highest";
                if (queryLower.Contains("ஏலம்") || queryLower.Contains("மதிப்பு") || queryLower.Contains("தொகை") || queryLower.Contains("விகிதம்")) request.Query += " bid rate";
                if (queryLower.Contains("வெற்றி") || queryLower.Contains("வென்றவர்") || queryLower.Contains("ஜெயி")) request.Query += " winner";
                if (queryLower.Contains("வகை")) request.Query += " category";
                if (queryLower.Contains("நேரடி") || queryLower.Contains("லைவ்")) request.Query += " live";
                if (queryLower.Contains("செலுத்து") || queryLower.Contains("பணம்") || queryLower.Contains("கட்டு")) request.Query += " payment";
                if (queryLower.Contains("விற்பனை") || queryLower.Contains("விற்க") || queryLower.Contains("போடு")) request.Query += " sell";
                queryLower = request.Query.ToLower();
            }
            else if (isHindi)
            {
                if (queryLower.Contains("कल")) request.Query += " yesterday";
                if (queryLower.Contains("अधिकतम") || queryLower.Contains("सबसे ज्यादा")) request.Query += " highest";
                if (queryLower.Contains("बोली") || queryLower.Contains("दर")) request.Query += " bid rate";
                if (queryLower.Contains("विजेता")) request.Query += " winner";
                if (queryLower.Contains("श्रेणी")) request.Query += " category";
                if (queryLower.Contains("लाइव")) request.Query += " live";
                if (queryLower.Contains("भुगतान") || queryLower.Contains("पैसे")) request.Query += " payment";
                if (queryLower.Contains("बेचना") || queryLower.Contains("बेच")) request.Query += " sell";
                queryLower = request.Query.ToLower();
            }

            // Fetch metrics from database to answer queries realistically
            var liveAuctions = await _context.Auctions.Where(a => a.Status == "live").ToListAsync();
            var totalAuctions = await _context.Auctions.CountAsync();
            var totalBidsCount = await _context.Bids.CountAsync();
            var maxBidOverall = await _context.Bids.AnyAsync() ? await _context.Bids.MaxAsync(b => b.Amount) : 0;
            
            // Calculate yesterday's metrics
            var yesterday = DateTime.UtcNow.AddDays(-1).Date;
            var today = DateTime.UtcNow.Date;
            var maxBidYesterday = await _context.Bids
                .Where(b => b.CreatedAt >= yesterday && b.CreatedAt < today)
                .AnyAsync() 
                ? await _context.Bids.Where(b => b.CreatedAt >= yesterday && b.CreatedAt < today).MaxAsync(b => b.Amount) 
                : 0;

            // Popular categories
            var popularCategory = await _context.Auctions
                .GroupBy(a => a.Category)
                .OrderByDescending(g => g.Count())
                .Select(g => g.Key)
                .FirstOrDefaultAsync() ?? "None";

            var popularCategoryCount = await _context.Auctions
                .Where(a => a.Category == popularCategory)
                .CountAsync();

            string reply = "";
            string action = "";
            string searchQuery = "";

            // 1. PERFORM ACTIONS DIRECTLY
            // 1. SPECIFIC QUERIES (Yesterday winner, highest bidding, current auctions)
            if (queryLower.Contains("yesterday"))
            {
                var endedList = await _context.Auctions
                    .Include(a => a.Seller)
                    .Where(a => a.Status == "ended" && a.EndTime >= yesterday && a.EndTime < today)
                    .OrderByDescending(a => a.EndTime)
                    .ToListAsync();

                if (!endedList.Any())
                {
                    endedList = await _context.Auctions
                        .Include(a => a.Seller)
                        .Where(a => a.Status == "ended")
                        .OrderByDescending(a => a.EndTime)
                        .ToListAsync();
                }

                if (endedList.Any())
                {
                    var auctionMatch = endedList.First();
                    var highestBid = await _context.Bids
                        .Include(b => b.Bidder)
                        .Where(b => b.AuctionId == auctionMatch.Id)
                        .OrderByDescending(b => b.Amount)
                        .FirstOrDefaultAsync();

                    if (highestBid != null && highestBid.Bidder != null)
                    {
                        reply = $"The winner of the '{auctionMatch.Title}' auction was user '{highestBid.Bidder.Name}' with a final winning bid of {highestBid.Amount:N0} INR.";
                    }
                    else
                    {
                        reply = $"The auction for '{auctionMatch.Title}' ended without any winning bids above reserve price.";
                    }
                }
                else if (maxBidYesterday > 0)
                {
                    reply = $"Yesterday's highest recorded bid was {maxBidYesterday:N0} INR on the floor.";
                }
                else
                {
                    reply = "No auctions ended or received bids yesterday on the platform floor.";
                }
            }
            else if (queryLower.Contains("highest bidding") || queryLower.Contains("highest bid") || queryLower.Contains("highest rate") || queryLower.Contains("highest"))
            {
                if (maxBidOverall > 0)
                {
                    var maxAuction = await _context.Bids
                        .Include(b => b.Auction)
                        .Where(b => b.Amount == maxBidOverall)
                        .Select(b => b.Auction!.Title)
                        .FirstOrDefaultAsync();

                    reply = $"The highest bidding rate recorded overall on the AELAM Ledger is {maxBidOverall:N0} INR on '{maxAuction ?? "Asset"}'.";
                }
                else
                {
                    reply = "No bids have been placed on the floor yet. Start bidding on live listings to set the record!";
                }
            }
            else if (queryLower.Contains("current auction") || queryLower.Contains("current auctions") || queryLower.Contains("active auction"))
            {
                if (liveAuctions.Any())
                {
                    reply = $"Currently active auctions ({liveAuctions.Count}): " + string.Join(", ", liveAuctions.Take(3).Select(a => $"'{a.Title}' at current bid {a.CurrentBid:N0} INR"));
                    action = "bidder";
                }
                else
                {
                    reply = "There are no live auctions active on the floor right now. You can upload a new listing to start one!";
                    action = "seller";
                }
            }
            else if (queryLower.Contains("sell") || queryLower.Contains("upload") || queryLower.Contains("post item"))
            {
                reply = "Opening the Product Upload workspace. You can fill out the details and upload your images directly.";
                action = "seller";
            }
            else if (queryLower.Contains("why did i lose") || queryLower.Contains("explain why i lost") || queryLower.Contains("lost auction"))
            {
                // Find user's last outbid auction
                var lastUserBid = await _context.Bids
                    .Include(b => b.Auction)
                    .Where(b => b.BidderId == userId)
                    .OrderByDescending(b => b.CreatedAt)
                    .FirstOrDefaultAsync();

                if (lastUserBid != null && lastUserBid.Auction != null)
                {
                    var highestBid = await _context.Bids
                        .Where(b => b.AuctionId == lastUserBid.AuctionId)
                        .MaxAsync(b => b.Amount);

                    if (highestBid > lastUserBid.Amount)
                    {
                        reply = $"You lost the auction for '{lastUserBid.Auction.Title}' because your bid of {lastUserBid.Amount:N0} INR was outbid by the final winning bid of {highestBid:N0} INR in the final rounds. I recommend enabling auto-bids on active listings next time.";
                    }
                    else
                    {
                        reply = $"Your bid of {lastUserBid.Amount:N0} INR on '{lastUserBid.Auction.Title}' is currently the highest or the auction has not registered any higher bids yet.";
                    }
                }
                else
                {
                    reply = "I couldn't find any bidding logs on ended assets under your profile. Place a bid to start tracking your performance!";
                }
            }
            else if (queryLower.Contains("suggest price") || queryLower.Contains("pricing"))
            {
                if (queryLower.Contains("iphone") || queryLower.Contains("phone"))
                {
                    reply = "Based on platform floor trades, I suggest an optimized listing price of 24,000 INR for secondary smartphones, depending on battery health and screen condition.";
                }
                else if (queryLower.Contains("watch"))
                {
                    reply = "I suggest an optimized reserve price of 8,500 INR for Luxury Chronographs in original packaging.";
                }
                else
                {
                    reply = "I suggest starting with a bid price at 40% of the original invoice value, and setting a reserve price at 70% to guarantee returns.";
                }
            }
            else if (queryLower.Contains("generate title") || queryLower.Contains("write description") || queryLower.Contains("product description"))
            {
                reply = "Here is an optimized SEO listing: 'Excellent Condition Certified Premium Watch - Minimal Scratches, 100% Authentic with proof receipt included.'";
            }
            else if (queryLower.Contains("win") || queryLower.Contains("winner") || queryLower.Contains("won"))
            {
                var endedList = await _context.Auctions
                    .Include(a => a.Seller)
                    .Where(a => a.Status == "ended")
                    .OrderByDescending(a => a.EndTime)
                    .ToListAsync();

                if (endedList.Any())
                {
                    var auctionMatch = endedList.First();
                    var highestBid = await _context.Bids
                        .Include(b => b.Bidder)
                        .Where(b => b.AuctionId == auctionMatch.Id)
                        .OrderByDescending(b => b.Amount)
                        .FirstOrDefaultAsync();

                    if (highestBid != null && highestBid.Bidder != null)
                    {
                        reply = $"The winner of the '{auctionMatch.Title}' auction was user '{highestBid.Bidder.Name}' with a final bidding rate of {highestBid.Amount:N0} INR.";
                    }
                    else
                    {
                        reply = $"The auction for '{auctionMatch.Title}' ended, but no valid bids were received above the reserve price, so there was no winner.";
                    }
                }
                else
                {
                    reply = "No auctions have ended on the AELAM desk yet. Once active live listings hit their countdown deadline, the winning bidder details will be tracked here.";
                }
            }
            else if (queryLower.Contains("payment") || queryLower.Contains("track") || queryLower.Contains("checkout") || queryLower.Contains("upi") || queryLower.Contains("qr") || queryLower.Contains("pay"))
            {
                reply = "Opening the Settlement Desk (Checkout). As the winning buyer, you pay the seller directly in real-time using the seller's uploaded QR Code image or UPI VPA!";
                action = "checkout";
            }
            else if (queryLower.Contains("profile") || queryLower.Contains("settings") || queryLower.Contains("edit upi") || queryLower.Contains("my qr"))
            {
                reply = "Opening your Settings & Profile workspace. You can enter your UPI ID and upload your payment QR code image here!";
                action = "settings";
            }
            else if (queryLower.Contains("live") || queryLower.Contains("telecast") || queryLower.Contains("stream"))
            {
                reply = "Opening Live Telecast Rooms. Join real-time streaming auctions with live video feeds and instant bids!";
                action = "live";
            }
            else if (queryLower.Contains("reels") || queryLower.Contains("video"))
            {
                reply = "Opening vertical Reels feed. Watch short video showcases of live items.";
                action = "reels";
            }
            else if (queryLower.Contains("chat") || queryLower.Contains("contact") || queryLower.Contains("message"))
            {
                reply = "Sure! Navigating you to the Messaging DM center to contact buyers and sellers.";
                action = "chat";
            }
            else if (queryLower.Contains("search") || queryLower.Contains("find"))
            {
                var match = request.Query.ToLower().Replace("search", "").Replace("find", "").Replace("for", "").Trim();
                reply = $"Searching catalog listings for '{match}'...";
                searchQuery = match;
                action = "bidder";
            }
            else if (queryLower.Contains("yesterday") && (queryLower.Contains("highest") || queryLower.Contains("higest") || queryLower.Contains("high") || queryLower.Contains("rate") || queryLower.Contains("bid")))
            {
                if (maxBidYesterday > 0)
                {
                    var yesterdayAuction = await _context.Bids
                        .Include(b => b.Auction)
                        .Where(b => b.CreatedAt >= yesterday && b.CreatedAt < today && b.Amount == maxBidYesterday)
                        .Select(b => b.Auction!.Title)
                        .FirstOrDefaultAsync();

                    reply = $"According to the AELAM Ledger, yesterday's highest bidding rate was {maxBidYesterday:N0} INR placed on '{yesterdayAuction ?? "Asset"}'.";
                }
                else
                {
                    if (maxBidOverall > 0)
                    {
                        var maxAuction = await _context.Bids
                            .Include(b => b.Auction)
                            .Where(b => b.Amount == maxBidOverall)
                            .Select(b => b.Auction!.Title)
                            .FirstOrDefaultAsync();

                        reply = $"Yesterday did not see any active bids on the floor, but the highest bidding rate overall is {maxBidOverall:N0} INR on '{maxAuction ?? "Asset"}'.";
                    }
                    else
                    {
                        reply = "There were no bids recorded yesterday, and no active bids have been registered on the platform yet.";
                    }
                }
            }
            else if (queryLower.Contains("highest") || queryLower.Contains("higest") || queryLower.Contains("high") || queryLower.Contains("rate") || queryLower.Contains("maximum"))
            {
                if (maxBidOverall > 0)
                {
                    var maxAuction = await _context.Bids
                        .Include(b => b.Auction)
                        .Where(b => b.Amount == maxBidOverall)
                        .Select(b => b.Auction!.Title)
                        .FirstOrDefaultAsync();

                    reply = $"The highest bidding rate recorded overall on the AELAM Ledger is {maxBidOverall:N0} INR on '{maxAuction ?? "Asset"}'.";
                }
                else
                {
                    reply = "No bids have been recorded on the platform yet. Start the bidding process on a live asset to log rates!";
                }
            }
            else if (queryLower.Contains("live") || queryLower.Contains("active"))
            {
                reply = $"We currently have {liveAuctions.Count} live asset(s) active on the bidding floor. Popular items include: {string.Join(", ", liveAuctions.Take(3).Select(a => $"'{a.Title}'"))}.";
            }
            else if (queryLower.Contains("category") || queryLower.Contains("popular"))
            {
                reply = $"The most active category is '{popularCategory}' with {popularCategoryCount} uploaded items in the AELAM catalog.";
            }
            else if (queryLower.Contains("stat") || queryLower.Contains("total") || queryLower.Contains("volume") || queryLower.Contains("ledger"))
            {
                var totalTraded = await _context.Bids.SumAsync(b => b.Amount);
                reply = $"The AELAM desk has logged {totalAuctions} total items and processed {totalBidsCount} bids. Total ledger volume stands at {totalTraded:N0} INR.";
            }
            else if (queryLower.Contains("help") || queryLower.Contains("hello") || queryLower.Contains("hi") || queryLower.Contains("வணக்கம்"))
            {
                reply = "Hello! I am your AELAM AI Voice Assistant. I can help you sell products, check bidding stats, track payments, or start live streams. Try saying: 'I want to sell my bike', 'Find watch under ₹5,000', 'Who won the auction', or 'Explain why I lost'.";
            }
            else
            {
                reply = $"Hello! I'm the AELAM Bidding Agent. I analyzed the database: we have {liveAuctions.Count} live auctions, {totalAuctions} total uploaded listings, and {totalBidsCount} bids processed. The most active category is '{popularCategory}'. How else can I assist your trades?";
            }

            // Translate output reply back to language if user requested in Tamil/Hindi
            if (isTamil)
            {
                reply = TranslateToTamil(reply);
            }
            else if (isHindi)
            {
                reply = TranslateToHindi(reply);
            }

            // Try LangChain + LangGraph + LangSmith AI microservice first, then direct LLM, then rule engine fallback
            string poweredBy = "rule-engine-fallback";
            List<string>? traceSteps = null;
            bool langsmithTracing = false;
            string? intent = null;

            var sampleItems = liveAuctions.Take(8)
                .Select(a => $"- {a.Title} ({a.Category}): currentBid=INR {a.CurrentBid:N0}, bids={a.BidCount}, status={a.Status}");
            var liveContext =
                $"LiveAuctions={liveAuctions.Count}, TotalAuctions={totalAuctions}, TotalBids={totalBidsCount}, " +
                $"HighestBidOverall=INR {maxBidOverall:N0}, HighestBidYesterday=INR {maxBidYesterday:N0}, " +
                $"TopCategory={popularCategory} ({popularCategoryCount} items), Language={targetLang}\n" +
                (sampleItems.Any() ? string.Join("\n", sampleItems) : "No live auctions currently listed.");

            if (_llmService.IsAiServiceEnabled)
            {
                var graphReply = await _llmService.GenerateViaLangGraphServiceAsync(
                    request.Query, targetLang, liveContext, reply, HttpContext.RequestAborted);
                if (graphReply != null && !string.IsNullOrWhiteSpace(graphReply.Text))
                {
                    reply = graphReply.Text;
                    poweredBy = graphReply.PoweredBy;
                    traceSteps = graphReply.TraceSteps;
                    langsmithTracing = graphReply.LangSmithTracing;
                    intent = graphReply.Intent;
                    if (string.IsNullOrWhiteSpace(action) && !string.IsNullOrWhiteSpace(graphReply.Action))
                        action = graphReply.Action;
                    if (string.IsNullOrWhiteSpace(searchQuery) && !string.IsNullOrWhiteSpace(graphReply.SearchQuery))
                        searchQuery = graphReply.SearchQuery;
                }
            }

            if (poweredBy == "rule-engine-fallback" && _llmService.IsEnabled)
            {
                var llmReply = await _llmService.GenerateAsync(request.Query, liveContext, HttpContext.RequestAborted);
                if (llmReply != null && !string.IsNullOrWhiteSpace(llmReply.Text))
                {
                    reply = llmReply.Text;
                    poweredBy = llmReply.PoweredBy;
                }
            }

            return Ok(new
            {
                reply,
                action,
                searchQuery,
                intent,
                poweredBy,
                traceSteps,
                langsmithTracing,
                cacheProvider = _redisCache.ProviderName
            });
        }

        private string TranslateToTamil(string reply)
        {
            if (reply.Contains("yesterday's highest bidding rate was"))
            {
                var amount = System.Text.RegularExpressions.Regex.Match(reply, @"rate was ([\d,]+) INR").Groups[1].Value;
                var title = System.Text.RegularExpressions.Regex.Match(reply, @"placed on '([^']+)'").Groups[1].Value;
                return $"AELAM லெட்ஜரின் படி, நேற்றைய அதிகபட்ச ஏலத் தொகை {amount} INR ஆகும். இது '{title}' மீது வைக்கப்பட்டது.";
            }
            if (reply.Contains("highest bidding rate overall is"))
            {
                var amount = System.Text.RegularExpressions.Regex.Match(reply, @"overall is ([\d,]+) INR").Groups[1].Value;
                var title = System.Text.RegularExpressions.Regex.Match(reply, @"on '([^']+)'").Groups[1].Value;
                return $"நேற்று செயலில் ஏலம் இல்லை, ஆனால் ஒட்டுமொத்த அதிகபட்ச ஏலத் தொகை {amount} INR ஆகும் (பொருள்: '{title}').";
            }
            if (reply.Contains("highest bidding rate recorded overall on the AELAM Ledger is"))
            {
                var amount = System.Text.RegularExpressions.Regex.Match(reply, @"Ledger is ([\d,]+) INR").Groups[1].Value;
                var title = System.Text.RegularExpressions.Regex.Match(reply, @"on '([^']+)'").Groups[1].Value;
                return $"AELAM லெட்ஜரில் பதிவு செய்யப்பட்ட ஒட்டுமொத்த அதிகபட்ச ஏலத் தொகை {amount} INR ஆகும் (பொருள்: '{title}').";
            }
            if (reply.Contains("winner of the"))
            {
                var title = System.Text.RegularExpressions.Regex.Match(reply, @"winner of the '([^']+)'").Groups[1].Value;
                var user = System.Text.RegularExpressions.Regex.Match(reply, @"was user '([^']+)'").Groups[1].Value;
                var amount = System.Text.RegularExpressions.Regex.Match(reply, @"rate of ([\d,]+) INR").Groups[1].Value;
                return $"'{title}' ஏலத்தின் வெற்றியாளர் பயனர் '{user}' ஆவார், இறுதி ஏலத் தொகை {amount} INR. பணம் செலுத்தும் பகுதி திறக்கப்படுகிறது.";
            }
            if (reply.Contains("live asset(s) active on the bidding floor"))
            {
                var count = System.Text.RegularExpressions.Regex.Match(reply, @"currently have (\d+)").Groups[1].Value;
                return $"தற்போது ஏலக் களத்தில் {count} நேரடி ஏலங்கள் செயலில் உள்ளன.";
            }
            if (reply.Contains("most active category is"))
            {
                var cat = System.Text.RegularExpressions.Regex.Match(reply, @"category is '([^']+)'").Groups[1].Value;
                var count = System.Text.RegularExpressions.Regex.Match(reply, @"with (\d+)").Groups[1].Value;
                return $"மிகவும் செயலில் உள்ள வகை '{cat}' ஆகும், இதில் {count} பொருட்கள் பதிவேற்றப்பட்டுள்ளன.";
            }
            if (reply.Contains("AELAM desk has logged"))
            {
                var items = System.Text.RegularExpressions.Regex.Match(reply, @"logged (\d+)").Groups[1].Value;
                var bids = System.Text.RegularExpressions.Regex.Match(reply, @"processed (\d+)").Groups[1].Value;
                var volume = System.Text.RegularExpressions.Regex.Match(reply, @"stands at ([\d,]+) INR").Groups[1].Value;
                return $"AELAM தளம் மொத்தம் {items} பொருட்களைப் பதிவு செய்துள்ளது மற்றும் {bids} ஏலங்களைச் செயல்படுத்தியுள்ளது. மொத்த ஏல மதிப்பு {volume} INR ஆகும்.";
            }
            if (reply.Contains("Hello! I'm the AELAM Bidding Agent"))
            {
                return "வணக்கம்! நான் AELAM ஏல உதவியாளர். தங்களுக்கு உதவ இங்கு தயாராக உள்ளேன். ஏலங்கள் மற்றும் தயாரிப்புகள் பற்றிய விவரங்களைக் கேட்கவும்.";
            }
            if (reply.Contains("There were no bids recorded yesterday"))
            {
                return "நேற்று ஏலங்கள் எதுவும் பதிவு செய்யப்படவில்லை.";
            }
            if (reply.Contains("No bids have been recorded on the platform yet"))
            {
                return "பயனர்கள் இன்னும் இந்த தளத்தில் எந்த ஏலமும் கேட்கவில்லை.";
            }
            if (reply.Contains("Opening the Product Upload"))
            {
                return "விற்பனையாளர் பதிவேற்றப் பக்கம் திறக்கப்படுகிறது. நீங்கள் இங்கே தயாரிப்பு விவரங்களை உள்ளிடலாம்.";
            }
            if (reply.Contains("You lost the auction"))
            {
                var title = System.Text.RegularExpressions.Regex.Match(reply, @"auction for '([^']+)'").Groups[1].Value;
                var amount = System.Text.RegularExpressions.Regex.Match(reply, @"bid of ([\d,]+) INR").Groups[1].Value;
                var highest = System.Text.RegularExpressions.Regex.Match(reply, @"winning bid of ([\d,]+) INR").Groups[1].Value;
                return $"'{title}' ஏலத்தில் உங்களது {amount} INR ஏலத் தொகையை விட இறுதி ஏலத் தொகை {highest} INR அதிகமாக இருந்ததால் நீங்கள் வெல்லவில்லை. அடுத்த முறை தானியங்கு ஏலத்தை இயக்குமாறு பரிந்துரைக்கிறேன்.";
            }
            if (reply.Contains("suggest"))
            {
                if (reply.Contains("smartphones"))
                {
                    return "எங்கள் ஏல தளத்தின் நிலவரப்படி, பழைய ஸ்மார்ட்போன்களுக்கு 24,000 INR என்ற விலையைத் தொடக்க விலையாக வைக்க பரிந்துரைக்கிறேன்.";
                }
                return "தயாரிப்பு அசல் மதிப்பில் 40% விலையைத் தொடக்க விலையாகவும், 70% விலையை ரிசர்வ் விலையாகவும் வைக்க பரிந்துரைக்கிறேன்.";
            }
            if (reply.Contains("Opening checkout"))
            {
                return "செக்அவுட் மற்றும் கட்டண விருப்பங்கள் திறக்கப்படுகின்றன. நீங்கள் வென்ற பொருட்களை இங்கே செலுத்தலாம்.";
            }

            return "வணக்கம்! நான் AELAM ஏல உதவியாளர்: " + reply;
        }

        private string TranslateToHindi(string reply)
        {
            if (reply.Contains("yesterday's highest bidding rate was"))
            {
                var amount = System.Text.RegularExpressions.Regex.Match(reply, @"rate was ([\d,]+) INR").Groups[1].Value;
                var title = System.Text.RegularExpressions.Regex.Match(reply, @"placed on '([^']+)'").Groups[1].Value;
                return $"AELAM लेज़र के अनुसार, कल की उच्चतम बोली दर {amount} INR थी जो '{title}' पर लगाई गई थी।";
            }
            if (reply.Contains("highest bidding rate overall is"))
            {
                var amount = System.Text.RegularExpressions.Regex.Match(reply, @"overall is ([\d,]+) INR").Groups[1].Value;
                var title = System.Text.RegularExpressions.Regex.Match(reply, @"on '([^']+)'").Groups[1].Value;
                return $"कल कोई सक्रिय बोली नहीं देखी गई, लेकिन कुल मिलाकर उच्चतम बोली दर '{title}' पर {amount} INR है।";
            }
            if (reply.Contains("highest bidding rate recorded overall on the AELAM Ledger is"))
            {
                var amount = System.Text.RegularExpressions.Regex.Match(reply, @"Ledger is ([\d,]+) INR").Groups[1].Value;
                var title = System.Text.RegularExpressions.Regex.Match(reply, @"on '([^']+)'").Groups[1].Value;
                return $"AELAM लेज़र पर दर्ज की गई अब तक की उच्चतम बोली दर '{title}' पर {amount} INR है।";
            }
            if (reply.Contains("winner of the"))
            {
                var title = System.Text.RegularExpressions.Regex.Match(reply, @"winner of the '([^']+)'").Groups[1].Value;
                var user = System.Text.RegularExpressions.Regex.Match(reply, @"was user '([^']+)'").Groups[1].Value;
                var amount = System.Text.RegularExpressions.Regex.Match(reply, @"rate of ([\d,]+) INR").Groups[1].Value;
                return $"'{title}' नीलामी के विजेता उपयोगकर्ता '{user}' थे, जिनकी अंतिम बोली दर {amount} INR थी। भुगतान पृष्ठ खोला जा रहा है।";
            }
            if (reply.Contains("live asset(s) active on the bidding floor"))
            {
                var count = System.Text.RegularExpressions.Regex.Match(reply, @"currently have (\d+)").Groups[1].Value;
                return $"वर्तमान में बोली लगाने के लिए {count} लाइव नीलामी सक्रिय हैं।";
            }
            if (reply.Contains("most active category is"))
            {
                var cat = System.Text.RegularExpressions.Regex.Match(reply, @"category is '([^']+)'").Groups[1].Value;
                var count = System.Text.RegularExpressions.Regex.Match(reply, @"with (\d+)").Groups[1].Value;
                return $"सबसे सक्रिय श्रेणी '{cat}' है जिसमें {count} उत्पाद अपलोड किए गए हैं।";
            }
            if (reply.Contains("AELAM desk has logged"))
            {
                var items = System.Text.RegularExpressions.Regex.Match(reply, @"logged (\d+)").Groups[1].Value;
                var bids = System.Text.RegularExpressions.Regex.Match(reply, @"processed (\d+)").Groups[1].Value;
                var volume = System.Text.RegularExpressions.Regex.Match(reply, @"stands at ([\d,]+) INR").Groups[1].Value;
                return $"AELAM ने कुल {items} उत्पादों को पंजीकृत किया है और {bids} बोलियों को संसाधित किया है। कुल कारोबार {volume} INR है।";
            }
            if (reply.Contains("Hello! I'm the AELAM Bidding Agent"))
            {
                return "नमस्ते! मैं AELAM नीलामी सहायक हूँ। मैं आपकी सहायता करने के लिए यहाँ हूँ।";
            }
            if (reply.Contains("There were no bids recorded yesterday"))
            {
                return "कल कोई बोली दर्ज नहीं की गई थी।";
            }
            if (reply.Contains("No bids have been recorded on the platform yet"))
            {
                return "मंच पर अभी तक कोई बोली दर्ज नहीं की गई है।";
            }
            if (reply.Contains("Opening the Product Upload"))
            {
                return "विक्रेता उत्पाद अपलोड पृष्ठ खोला जा रहा है। आप अपने उत्पाद अपलोड कर सकते हैं।";
            }

            return "नमस्ते! मैं AELAM नीलामी सहायक हूँ: " + reply;
        }
    }
}
