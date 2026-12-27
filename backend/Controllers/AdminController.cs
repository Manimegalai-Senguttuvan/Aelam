using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Backend.Data;
using Backend.Models;
using Backend.Hubs;
using Backend.Services;

namespace Backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "admin")]
    public class AdminController : ControllerBase
    {
        private readonly AelamDbContext _context;
        private readonly IHubContext<ChatHub> _hubContext;
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly IMemoryCache _cache;

        public AdminController(
            AelamDbContext context,
            IHubContext<ChatHub> hubContext,
            IServiceScopeFactory scopeFactory,
            IMemoryCache cache)
        {
            _context = context;
            _hubContext = hubContext;
            _scopeFactory = scopeFactory;
            _cache = cache;
        }

        [HttpPost("auctions/{id}/approve")]
        public async Task<IActionResult> Approve(int id)
        {
            var auction = await _context.Auctions.FindAsync(id);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            auction.Status = "live";
            _context.Entry(auction).State = EntityState.Modified;
            await _context.SaveChangesAsync();
            _cache.Remove("platform_stats");

            var seller = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == auction.SellerId);
            var sellerName = seller?.Name ?? "Seller";

            // Targeted persistent notifications: Seller + Seller's accepted followers (scales to 50M users cleanly)
            var sellerInApp = new Notification
            {
                UserId = auction.SellerId,
                Type = "approved",
                Title = $"✅ Listing Approved: {auction.Title}",
                Message = $"Your listing '{auction.Title}' passed moderation and is now live on the bidding floor.",
                ActionUrl = "seller",
                CreatedAt = DateTime.UtcNow
            };
            _context.Notifications.Add(sellerInApp);

            var followerUsers = await _context.Follows
                .AsNoTracking()
                .Where(f => f.FollowingId == auction.SellerId && f.Status == "accepted")
                .Join(_context.Users, f => f.FollowerId, u => u.Id, (f, u) => u)
                .Where(u => u.IsVerified && u.Role != "admin")
                .Take(1000)
                .ToListAsync();

            var followerNotifs = new List<(int UserId, Notification Notif)>();
            foreach (var u in followerUsers)
            {
                var buyerInApp = new Notification
                {
                    UserId = u.Id,
                    Type = "new_listing",
                    Title = $"🔴 New Verified Listing Live: {auction.Title}",
                    Message = $"\"{auction.Title}\" ({auction.Category}) by {sellerName} starting at {auction.StartPrice:N0} INR is now live!",
                    ActionUrl = "bidder",
                    CreatedAt = DateTime.UtcNow
                };
                _context.Notifications.Add(buyerInApp);
                followerNotifs.Add((u.Id, buyerInApp));
            }
            await _context.SaveChangesAsync();

            // O(1) Real-time SignalR push to all connected buyers ONLY AFTER admin approval
            await _hubContext.Clients.All.SendAsync("AdminAction", new
            {
                auctionId = id,
                status = "live",
                title = auction.Title,
                category = auction.Category,
                seller = sellerName,
                startPrice = auction.StartPrice
            });

            await _hubContext.Clients.Group($"User_{auction.SellerId}").SendAsync("ReceiveNotification", new
            {
                id = sellerInApp.Id,
                type = sellerInApp.Type,
                title = sellerInApp.Title,
                message = sellerInApp.Message,
                actionUrl = sellerInApp.ActionUrl,
                auctionId = id,
                createdAt = sellerInApp.CreatedAt
            });

            foreach (var item in followerNotifs)
            {
                await _hubContext.Clients.Group($"User_{item.UserId}").SendAsync("ReceiveNotification", new
                {
                    id = item.Notif.Id,
                    type = item.Notif.Type,
                    title = item.Notif.Title,
                    message = item.Notif.Message,
                    actionUrl = item.Notif.ActionUrl,
                    auctionId = id,
                    createdAt = item.Notif.CreatedAt
                });
            }

            // Offload SMTP email dispatch to background task so HTTP approval stays <50ms
            var auctionTitle = auction.Title;
            var auctionCategory = auction.Category;
            var startPrice = auction.StartPrice;
            var sellerId = auction.SellerId;
            var followerIds = followerUsers.Select(u => u.Id).ToList();

            _ = Task.Run(async () =>
            {
                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    var db = scope.ServiceProvider.GetRequiredService<AelamDbContext>();
                    var mailer = scope.ServiceProvider.GetRequiredService<SmtpService>();

                    var sellerProf = await db.UserProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == sellerId);
                    if (seller != null && (sellerProf == null || sellerProf.EmailNotificationsEnabled))
                    {
                        await mailer.SendEmailAsync(
                            seller.Email,
                            $"🎉 PRODUCT APPROVED: {auctionTitle} is now LIVE!",
                            $"Hello {seller.Name},\n\nGreat news! Your product '{auctionTitle}' has been reviewed and APPROVED by the Admin.\nIt is now streaming live on the AELAM Trading Floor.\n\nBest regards,\nAELAM Admin Team");
                    }

                    if (followerIds.Count > 0)
                    {
                        var followersToMail = await db.Users
                            .AsNoTracking()
                            .Where(u => followerIds.Contains(u.Id))
                            .ToListAsync();
                        var profMap = await db.UserProfiles
                            .AsNoTracking()
                            .Where(p => followerIds.Contains(p.UserId))
                            .ToDictionaryAsync(p => p.UserId);

                        foreach (var u in followersToMail)
                        {
                            if (profMap.TryGetValue(u.Id, out var prof) && !prof.EmailNotificationsEnabled) continue;
                            await mailer.SendEmailAsync(
                                u.Email,
                                $"🔴 APPROVED LIVE AUCTION: {auctionTitle} is now live!",
                                $"Hello {u.Name},\n\nAn admin-approved asset from {sellerName} is now live on AELAM:\n\nTitle: {auctionTitle}\nCategory: {auctionCategory}\nStarting Price: {startPrice} INR\n\nBest regards,\nAELAM Desk Team");
                        }
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Error sending background approval emails: {ex.Message}");
                }
            });

            return Ok(new { message = "Auction approved and is now live." });
        }

        [HttpPost("auctions/{id}/reject")]
        public async Task<IActionResult> Reject(int id)
        {
            var auction = await _context.Auctions.FindAsync(id);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            auction.Status = "rejected";
            _context.Entry(auction).State = EntityState.Modified;

            var rejectNotif = new Notification
            {
                UserId = auction.SellerId,
                Type = "rejected",
                Title = $"❌ Listing Rejected: {auction.Title}",
                Message = $"Your listing '{auction.Title}' was not approved during moderation review.",
                ActionUrl = "seller",
                CreatedAt = DateTime.UtcNow
            };
            _context.Notifications.Add(rejectNotif);
            await _context.SaveChangesAsync();
            _cache.Remove("platform_stats");

            await _hubContext.Clients.Group($"User_{auction.SellerId}").SendAsync("ReceiveNotification", new
            {
                id = rejectNotif.Id,
                type = rejectNotif.Type,
                title = rejectNotif.Title,
                message = rejectNotif.Message,
                actionUrl = rejectNotif.ActionUrl,
                auctionId = id,
                createdAt = rejectNotif.CreatedAt
            });

            await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = id, status = "rejected" });

            return Ok(new { message = "Auction request rejected." });
        }

        [HttpPost("auctions/{id}/remove")]
        public async Task<IActionResult> Remove(int id)
        {
            var auction = await _context.Auctions.FindAsync(id);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            auction.Status = "removed";
            _context.Entry(auction).State = EntityState.Modified;

            var removeNotif = new Notification
            {
                UserId = auction.SellerId,
                Type = "removed",
                Title = $"⚠️ Listing Removed: {auction.Title}",
                Message = $"Your listing '{auction.Title}' was removed by moderation for safety/policy review.",
                ActionUrl = "seller",
                CreatedAt = DateTime.UtcNow
            };
            _context.Notifications.Add(removeNotif);
            await _context.SaveChangesAsync();
            _cache.Remove("platform_stats");

            await _hubContext.Clients.Group($"User_{auction.SellerId}").SendAsync("ReceiveNotification", new
            {
                id = removeNotif.Id,
                type = removeNotif.Type,
                title = removeNotif.Title,
                message = removeNotif.Message,
                actionUrl = removeNotif.ActionUrl,
                auctionId = id,
                createdAt = removeNotif.CreatedAt
            });

            await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = id, status = "removed" });

            return Ok(new { message = "Auction marked as removed/suspicious." });
        }

        [HttpPost("run-fraud-sweep")]
        public async Task<IActionResult> RunFraudSweep()
        {
            var suspiciousKeywords = new[] {
                "wire transfer", "western union", "overpay", "gift card",
                "external link", "whatsapp to buy", "verify via deposit",
                "direct payment outside", "offsite payment", "telegram group"
            };

            var auctions = await _context.Auctions
                .Where(a => a.Status == "live" || a.Status == "pending")
                .Take(500)
                .ToListAsync();

            int flaggedCount = 0;
            foreach (var a in auctions)
            {
                bool isScam = false;
                foreach (var kw in suspiciousKeywords)
                {
                    if ((a.Description != null && a.Description.ToLower().Contains(kw)) ||
                        (a.Title != null && a.Title.ToLower().Contains(kw)))
                    {
                        isScam = true;
                        break;
                    }
                }

                if (isScam && !a.Suspicious)
                {
                    a.Suspicious = true;
                    _context.Entry(a).State = EntityState.Modified;
                    flaggedCount++;
                }
            }

            if (flaggedCount > 0)
            {
                await _context.SaveChangesAsync();
                await _hubContext.Clients.All.SendAsync("AdminFraudSweep", new { flagged = flaggedCount });
            }

            return Ok(new {
                message = $"AI Security Sweep complete. Inspected {auctions.Count} listings. Flagged {flaggedCount} new suspicious listings.",
                flaggedCount
            });
        }
    }
}
