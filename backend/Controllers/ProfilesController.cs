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
    public class ProfilesController : ControllerBase
    {
        private readonly AelamDbContext _context;

        public ProfilesController(AelamDbContext context)
        {
            _context = context;
        }

        public class UpdateProfileRequest
        {
            public string? AvatarUrl { get; set; }
            public string? CoverUrl { get; set; }
            public string? Bio { get; set; }
            public string? Website { get; set; }
            public string? Location { get; set; }
            public bool? IsPrivate { get; set; }
            public bool? EmailNotificationsEnabled { get; set; }
            public string? UpiId { get; set; }
            public string? QrCodeUrl { get; set; }
        }

        [HttpGet("{userId}")]
        public async Task<IActionResult> GetProfile(int userId)
        {
            try
            {
                var user = await _context.Users.FindAsync(userId);
                if (user == null) return NotFound(new { error = "User not found." });

                var profile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId);
                if (profile == null)
                {
                    profile = new UserProfile { UserId = userId };
                    _context.UserProfiles.Add(profile);
                    await _context.SaveChangesAsync();
                }

                var followerCount = await _context.Follows.CountAsync(f => f.FollowingId == userId && f.Status == "accepted");
                var followingCount = await _context.Follows.CountAsync(f => f.FollowerId == userId && f.Status == "accepted");
                var totalProducts = await _context.Auctions.CountAsync(a => a.SellerId == userId);
                var soldProducts = await _context.Auctions.CountAsync(a => a.SellerId == userId && a.Status == "ended");
                var activeAuctions = await _context.Auctions.CountAsync(a => a.SellerId == userId && a.Status == "live");

                var currentUserId = GetCurrentUserId();
                string followStatus = "none";
                if (currentUserId.HasValue && currentUserId.Value != userId)
                {
                    var follow = await _context.Follows
                        .FirstOrDefaultAsync(f => f.FollowerId == currentUserId.Value && f.FollowingId == userId);
                    followStatus = follow?.Status ?? "none";
                }

                // Check privacy - if private and not following, hide some details
                bool canViewFull = !profile.IsPrivate || userId == currentUserId || followStatus == "accepted" || user.Role == "admin";

                return Ok(new
                {
                    user = new
                    {
                        id = user.Id,
                        name = user.Name,
                        email = canViewFull ? user.Email : null,
                        phoneNumber = canViewFull ? user.PhoneNumber : null,
                        role = user.Role,
                        createdAt = user.CreatedAt
                    },
                    profile = new
                    {
                        avatarUrl = profile.AvatarUrl,
                        coverUrl = profile.CoverUrl,
                        bio = profile.Bio,
                        website = canViewFull ? profile.Website : null,
                        location = profile.Location,
                        rating = profile.Rating,
                        reviewCount = profile.ReviewCount,
                        isVerified = profile.IsVerified,
                        isPrivate = profile.IsPrivate,
                        emailNotificationsEnabled = profile.EmailNotificationsEnabled,
                        upiId = canViewFull ? profile.UpiId : null,
                        qrCodeUrl = canViewFull ? profile.QrCodeUrl : null
                    },
                    stats = new
                    {
                        followers = followerCount,
                        following = followingCount,
                        totalProducts,
                        soldProducts,
                        activeAuctions
                    },
                    followStatus
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Failed to fetch profile.", details = ex.Message });
            }
        }

        [Authorize]
        [HttpPut("me")]
        public async Task<IActionResult> UpdateMyProfile([FromBody] UpdateProfileRequest request)
        {
            var userId = GetCurrentUserId();
            if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

            var profile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId.Value);
            if (profile == null)
            {
                profile = new UserProfile { UserId = userId.Value };
                _context.UserProfiles.Add(profile);
            }

            if (request.AvatarUrl != null) profile.AvatarUrl = request.AvatarUrl;
            if (request.CoverUrl != null) profile.CoverUrl = request.CoverUrl;
            if (request.Bio != null) profile.Bio = request.Bio;
            if (request.Website != null) profile.Website = request.Website;
            if (request.Location != null) profile.Location = request.Location;
            if (request.IsPrivate.HasValue) profile.IsPrivate = request.IsPrivate.Value;
            if (request.EmailNotificationsEnabled.HasValue) profile.EmailNotificationsEnabled = request.EmailNotificationsEnabled.Value;
            if (request.UpiId != null) profile.UpiId = request.UpiId;
            if (request.QrCodeUrl != null) profile.QrCodeUrl = request.QrCodeUrl;
            profile.UpdatedAt = DateTime.UtcNow;
            profile.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return Ok(new { message = "Profile updated successfully.", profile });
        }

        [Authorize]
        [HttpPost("upload-qr")]
        public async Task<IActionResult> UploadQrCode(IFormFile file)
        {
            var userId = GetCurrentUserId();
            if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

            if (file == null || file.Length == 0) return BadRequest(new { error = "No image file provided." });

            var uploadsFolder = Path.Combine(Directory.GetCurrentDirectory(), "uploads");
            if (!Directory.Exists(uploadsFolder)) Directory.CreateDirectory(uploadsFolder);

            var fileName = $"{DateTime.UtcNow.Ticks}_{Guid.NewGuid().ToString("N")[..8]}{Path.GetExtension(file.FileName)}";
            var filePath = Path.Combine(uploadsFolder, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var qrUrl = $"/uploads/{fileName}";

            var profile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId.Value);
            if (profile == null)
            {
                profile = new UserProfile { UserId = userId.Value };
                _context.UserProfiles.Add(profile);
            }
            profile.QrCodeUrl = qrUrl;
            profile.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            return Ok(new { message = "QR code uploaded successfully.", qrCodeUrl = qrUrl });
        }

        [HttpGet("{userId}/feed")]
        public async Task<IActionResult> GetProfileFeed(int userId, [FromQuery] string? type = "all", [FromQuery] int page = 1, [FromQuery] int pageSize = 12)
        {
            var user = await _context.Users.FindAsync(userId);
            if (user == null) return NotFound(new { error = "User not found." });

            var profile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId);
            var currentUserId = GetCurrentUserId();
            bool canView = profile == null || !profile.IsPrivate || userId == currentUserId ||
                await _context.Follows.AnyAsync(f => f.FollowerId == currentUserId && f.FollowingId == userId && f.Status == "accepted");

            if (!canView) return Ok(new { auctions = new List<object>(), message = "This profile is private. Send a follow request to view." });

            var query = _context.Auctions.Where(a => a.SellerId == userId);

            if (type == "live") query = query.Where(a => a.Status == "live");
            else if (type == "ended") query = query.Where(a => a.Status == "ended");
            else if (type == "pending") query = query.Where(a => a.Status == "pending");

            var auctions = await query
                .OrderByDescending(a => a.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(a => new
                {
                    id = a.Id,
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

            return Ok(new { auctions, page, pageSize });
        }

        [Authorize]
        [HttpPost("upload-avatar")]
        public async Task<IActionResult> UploadAvatar(IFormFile file)
        {
            var userId = GetCurrentUserId();
            if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

            if (file == null || file.Length == 0) return BadRequest(new { error = "No image file provided." });

            var uploadsFolder = Path.Combine(Directory.GetCurrentDirectory(), "uploads");
            if (!Directory.Exists(uploadsFolder)) Directory.CreateDirectory(uploadsFolder);

            var fileName = $"{DateTime.UtcNow.Ticks}_{Guid.NewGuid().ToString("N")[..8]}{Path.GetExtension(file.FileName)}";
            var filePath = Path.Combine(uploadsFolder, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var avatarUrl = $"/uploads/{fileName}";

            var profile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId.Value);
            if (profile == null)
            {
                profile = new UserProfile { UserId = userId.Value };
                _context.UserProfiles.Add(profile);
            }
            profile.AvatarUrl = avatarUrl;
            profile.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Avatar uploaded successfully.", avatarUrl = avatarUrl });
        }

        [Authorize]
        [HttpPost("upload-cover")]
        public async Task<IActionResult> UploadCover(IFormFile file)
        {
            var userId = GetCurrentUserId();
            if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

            if (file == null || file.Length == 0) return BadRequest(new { error = "No image file provided." });

            var uploadsFolder = Path.Combine(Directory.GetCurrentDirectory(), "uploads");
            if (!Directory.Exists(uploadsFolder)) Directory.CreateDirectory(uploadsFolder);

            var fileName = $"{DateTime.UtcNow.Ticks}_{Guid.NewGuid().ToString("N")[..8]}{Path.GetExtension(file.FileName)}";
            var filePath = Path.Combine(uploadsFolder, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var coverUrl = $"/uploads/{fileName}";

            var profile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId.Value);
            if (profile == null)
            {
                profile = new UserProfile { UserId = userId.Value };
                _context.UserProfiles.Add(profile);
            }
            profile.CoverUrl = coverUrl;
            profile.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Cover uploaded successfully.", coverUrl = coverUrl });
        }

        [HttpGet("{userId}/bought-items")]
        public async Task<IActionResult> GetBoughtItems(int userId)
        {
            try
            {
                var transactions = await _context.Transactions
                    .Include(t => t.Auction)
                    .Where(t => t.BuyerId == userId && t.Status == "completed" && t.Auction != null)
                    .Select(t => new
                    {
                        id = t.Auction!.Id,
                        title = t.Auction.Title,
                        category = t.Auction.Category,
                        description = t.Auction.Description,
                        imageUrl = t.Auction.ImageUrl,
                        startPrice = t.Auction.StartPrice,
                        currentBid = t.Auction.CurrentBid,
                        status = t.Auction.Status,
                        endTime = t.Auction.EndTime,
                        createdAt = t.Auction.CreatedAt,
                        transactionId = t.Id,
                        transactionAmount = t.Amount,
                        transactionDate = t.CreatedAt
                    })
                    .ToListAsync();

                return Ok(new { auctions = transactions });
            }
            catch
            {
                return Ok(new { auctions = new List<object>() });
            }
        }

        [HttpGet("{userId}/sold-items")]
        public async Task<IActionResult> GetSoldItems(int userId)
        {
            try
            {
                var transactions = await _context.Transactions
                    .Include(t => t.Auction)
                    .Where(t => t.SellerId == userId && t.Status == "completed" && t.Auction != null)
                    .Select(t => new
                    {
                        id = t.Auction!.Id,
                        title = t.Auction.Title,
                        category = t.Auction.Category,
                        description = t.Auction.Description,
                        imageUrl = t.Auction.ImageUrl,
                        startPrice = t.Auction.StartPrice,
                        currentBid = t.Auction.CurrentBid,
                        status = t.Auction.Status,
                        endTime = t.Auction.EndTime,
                        createdAt = t.Auction.CreatedAt,
                        transactionId = t.Id,
                        transactionAmount = t.Amount,
                        transactionDate = t.CreatedAt
                    })
                    .ToListAsync();

                return Ok(new { auctions = transactions });
            }
            catch
            {
                return Ok(new { auctions = new List<object>() });
            }
        }

        private int? GetCurrentUserId()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (int.TryParse(userIdString, out int userId)) return userId;
            return null;
        }
    }
}
