using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.AspNetCore.SignalR;
using Backend.Data;
using Backend.Hubs;
using Backend.Models;
using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace Backend.Services
{
    public class AuctionExpiryService : BackgroundService
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly IHubContext<ChatHub> _hubContext;
        private readonly ILogger<AuctionExpiryService> _logger;

        public AuctionExpiryService(
            IServiceScopeFactory scopeFactory,
            IHubContext<ChatHub> hubContext,
            ILogger<AuctionExpiryService> logger)
        {
            _scopeFactory = scopeFactory;
            _hubContext = hubContext;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await ProcessExpiredAuctionsAsync(stoppingToken);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error in AuctionExpiryService loop.");
                }

                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }

        private async Task ProcessExpiredAuctionsAsync(CancellationToken ct)
        {
            using var scope = _scopeFactory.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<AelamDbContext>();
            var smtpService = scope.ServiceProvider.GetRequiredService<SmtpService>();

            var now = DateTime.UtcNow;
            var expired = await context.Auctions
                .Where(a => a.Status == "live" && a.EndTime <= now)
                .Take(100)
                .ToListAsync(ct);

            if (!expired.Any()) return;

            foreach (var a in expired)
            {
                a.Status = "ended";
            }
            await context.SaveChangesAsync(ct);

            foreach (var a in expired)
            {
                await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = a.Id, status = "ended" }, ct);

                try
                {
                    var highestBid = await context.Bids
                        .Include(b => b.Bidder)
                        .Where(b => b.AuctionId == a.Id)
                        .OrderByDescending(b => b.Amount)
                        .ThenByDescending(b => b.CreatedAt)
                        .FirstOrDefaultAsync(ct);

                    var seller = await context.Users.FindAsync(new object[] { a.SellerId }, ct);
                    var sellerProfile = await context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == a.SellerId, ct);

                    if (highestBid != null && highestBid.Bidder != null && seller != null)
                    {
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
                        context.Notifications.AddRange(winNotif, soldNotif);
                        await context.SaveChangesAsync(ct);

                        await _hubContext.Clients.Group($"User_{highestBid.BidderId}").SendAsync("ReceiveNotification", new
                        {
                            id = winNotif.Id,
                            type = winNotif.Type,
                            title = winNotif.Title,
                            message = winNotif.Message,
                            actionUrl = winNotif.ActionUrl,
                            auctionId = a.Id,
                            createdAt = winNotif.CreatedAt
                        }, ct);
                        await _hubContext.Clients.Group($"User_{a.SellerId}").SendAsync("ReceiveNotification", new
                        {
                            id = soldNotif.Id,
                            type = soldNotif.Type,
                            title = soldNotif.Title,
                            message = soldNotif.Message,
                            actionUrl = soldNotif.ActionUrl,
                            auctionId = a.Id,
                            createdAt = soldNotif.CreatedAt
                        }, ct);

                        var bidderEmail = highestBid.Bidder.Email;
                        var bidderName = highestBid.Bidder.Name;
                        var bidderPhone = highestBid.Bidder.PhoneNumber;
                        var sellerEmail = seller.Email;
                        var sellerName = seller.Name;
                        var title = a.Title;
                        var winAmt = highestBid.Amount;
                        var contact = a.ContactDetails;
                        var upiId = sellerProfile?.UpiId;
                        var qrUrl = sellerProfile?.QrCodeUrl;

                        _ = Task.Run(async () =>
                        {
                            try
                            {
                                using var mailScope = _scopeFactory.CreateScope();
                                var mailer = mailScope.ServiceProvider.GetRequiredService<SmtpService>();
                                string bidderSubject = $"🎉 CELEBRATE! BIG NEWS: You won the AELAM auction for {title}! 🏆";
                                string bidderBody = $"Hello {bidderName}! 😍\n\n" +
                                    $"You placed the winning bid on '{title}'.\n\n" +
                                    $"💰 Winning Bid Amount: {winAmt} INR\n\n" +
                                    $"🤝 SELLER DETAILS:\nName: {sellerName}\nContact: {contact}\n\n" +
                                    $"💳 SECURE PAYMENTS CENTER:\n" +
                                    $"UPI ID: {(!string.IsNullOrEmpty(upiId) ? upiId : "Not Provided")}\n" +
                                    $"QR Code URL: {(!string.IsNullOrEmpty(qrUrl) ? qrUrl : "Not Provided")}\n\n" +
                                    $"Log in to AELAM Checkout & Pay to complete settlement.\n\nBest regards,\nAELAM Desk Team";
                                await mailer.SendEmailAsync(bidderEmail, bidderSubject, bidderBody);

                                string sellerSubject = $"AELAM Auction Concluded: {title}";
                                string sellerBody = $"Hello {sellerName},\n\nYour listing '{title}' has concluded.\n\nWinning Bidder: {bidderName} (Phone: {bidderPhone})\nWinning Bid: {winAmt} INR\n\nBest regards,\nAELAM Desk Team";
                                await mailer.SendEmailAsync(sellerEmail, sellerSubject, sellerBody);
                            }
                            catch { }
                        });
                    }
                    else if (seller != null)
                    {
                        var endNotif = new Notification
                        {
                            UserId = a.SellerId,
                            Type = "ended",
                            Title = $"Auction Ended: {a.Title} (No Bids)",
                            Message = $"Your listing '{a.Title}' ended with no bids registered.",
                            ActionUrl = "seller",
                            CreatedAt = DateTime.UtcNow
                        };
                        context.Notifications.Add(endNotif);
                        await context.SaveChangesAsync(ct);

                        await _hubContext.Clients.Group($"User_{a.SellerId}").SendAsync("ReceiveNotification", new
                        {
                            id = endNotif.Id,
                            type = endNotif.Type,
                            title = endNotif.Title,
                            message = endNotif.Message,
                            actionUrl = endNotif.ActionUrl,
                            auctionId = a.Id,
                            createdAt = endNotif.CreatedAt
                        }, ct);
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Notification error for expired auction {AuctionId}", a.Id);
                }
            }
        }
    }
}
