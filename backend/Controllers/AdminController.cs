using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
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
        private readonly SmtpService _smtpService;

        public AdminController(AelamDbContext context, IHubContext<ChatHub> hubContext, SmtpService smtpService)
        {
            _context = context;
            _hubContext = hubContext;
            _smtpService = smtpService;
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

            // Broadcast status change
            await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = id, status = "live" });

            // Notify seller & users with EmailNotificationsEnabled == true
            try
            {
                var seller = await _context.Users.FindAsync(auction.SellerId);
                var sellerProf = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == auction.SellerId);
                if (seller != null && (sellerProf == null || sellerProf.EmailNotificationsEnabled))
                {
                    string sellerSubject = $"🎉 PRODUCT APPROVED: {auction.Title} is now LIVE!";
                    string sellerBody = $"Hello {seller.Name},\n\nGreat news! Your product '{auction.Title}' has been reviewed and APPROVED by the Admin.\nIt is now streaming live on the AELAM Trading Floor for active bidding.\n\nBest regards,\nAELAM Admin Team";
                    await _smtpService.SendEmailAsync(seller.Email, sellerSubject, sellerBody);
                }

                var users = await _context.Users.Where(u => u.Id != auction.SellerId).ToListAsync();
                foreach (var u in users)
                {
                    var userProf = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == u.Id);
                    if (userProf != null && !userProf.EmailNotificationsEnabled) continue;

                    string subject = $"🔴 APPROVED LIVE AUCTION: {auction.Title} is now live!";
                    string body = $"Hello {u.Name},\n\nAn admin-approved asset is now live on the AELAM Trading Floor:\n\n" +
                        $"Title: {auction.Title}\n" +
                        $"Category: {auction.Category}\n" +
                        $"Starting Price: {auction.StartPrice} INR\n\n" +
                        $"Log in now to view and bid!\n\n" +
                        $"Best regards,\nAELAM Desk Team";
                    await _smtpService.SendEmailAsync(u.Email, subject, body);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error sending approval emails: {ex.Message}");
            }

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
            await _context.SaveChangesAsync();

            // Broadcast status change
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
            await _context.SaveChangesAsync();

            // Broadcast status change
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
                flaggedCount = flaggedCount
            });
        }
    }
}
