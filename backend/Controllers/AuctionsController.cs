using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Backend.Data;
using Backend.Models;
using Backend.Hubs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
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

        public AuctionsController(AelamDbContext context, IHubContext<ChatHub> hubContext, SmtpService smtpService)
        {
            _context = context;
            _hubContext = hubContext;
            _smtpService = smtpService;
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

                        if (highestBid != null && highestBid.Bidder != null && seller != null)
                        {
                            // Send congratulations to winning bidder
                            string bidderSubject = $"Congratulations! You won the AELAM auction: {a.Title}";
                            string bidderBody = $"Hello {highestBid.Bidder.Name},\n\nYou have placed the winning bid on the asset '{a.Title}'.\n\nWinning Bid: {highestBid.Amount} INR\nSeller Contact Details: {a.ContactDetails}\n\nYou can now message the seller directly in the AELAM Message Center to complete the exchange.\n\nBest regards,\nAELAM Desk Team";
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

        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] string? status)
        {
            await CheckExpiredAuctions();

            var query = _context.Auctions.AsQueryable();

            if (!string.IsNullOrEmpty(status))
            {
                query = query.Where(a => a.Status == status);
            }

            var auctions = await query
                .OrderByDescending(a => a.CreatedAt)
                .Select(a => new
                {
                    id = a.Id,
                    sellerId = a.SellerId,
                    seller = a.Seller != null ? a.Seller.Name : "Seller",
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
                    bidCount = _context.Bids.Count(b => b.AuctionId == a.Id)
                })
                .ToListAsync();

            return Ok(new { auctions });
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            await CheckExpiredAuctions();

            var a = await _context.Auctions
                .Include(x => x.Seller)
                .FirstOrDefaultAsync(x => x.Id == id);

            if (a == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            var bidCount = await _context.Bids.CountAsync(b => b.AuctionId == id);

            return Ok(new
            {
                id = a.Id,
                sellerId = a.SellerId,
                seller = a.Seller?.Name ?? "Seller",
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
                bidCount
            });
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

            // Broadcast to admin or clients that a listing was created with rich details
            await _hubContext.Clients.All.SendAsync("AuctionCreated", new 
            { 
                id = auction.Id, 
                title = auction.Title, 
                category = auction.Category, 
                seller = User.FindFirst(System.Security.Claims.ClaimTypes.Name)?.Value ?? "Seller" 
            });

            // Notify all verified users about the new listing in the background
            _ = Task.Run(async () =>
            {
                try
                {
                    using (var scope = HttpContext.RequestServices.CreateScope())
                    {
                        var dbContext = scope.ServiceProvider.GetRequiredService<AelamDbContext>();
                        var smtp = scope.ServiceProvider.GetRequiredService<SmtpService>();

                        var usersToNotify = await dbContext.Users
                            .Where(u => u.Id != userId && u.Role != "admin" && u.IsVerified)
                            .ToListAsync();

                        foreach (var u in usersToNotify)
                        {
                            string subject = $"New Asset Alert: {auction.Title} posted on AELAM!";
                            string body = $"Hello {u.Name},\n\nA new asset has been uploaded to the '{auction.Category}' catalog:\n\nTitle: {auction.Title}\nCategory: {auction.Category}\nStarting Bid: {auction.StartPrice} INR\nContact: {auction.ContactDetails}\n\nLog in now to view and bid on the floor once approved!\n\nBest regards,\nAELAM Trading Floor Admin";
                            await smtp.SendEmailAsync(u.Email, subject, body);
                        }
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Background alert email delivery failed: {ex.Message}");
                }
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
        [HttpPost("{id}/bid")]
        public async Task<IActionResult> PlaceBid(int id, [FromBody] BidRequest request)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            await CheckExpiredAuctions();

            var auction = await _context.Auctions.FindAsync(id);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            if (auction.Status != "live")
            {
                return BadRequest(new { error = $"This auction is not live. Current status: {auction.Status}" });
            }

            if (auction.EndTime <= DateTime.UtcNow)
            {
                auction.Status = "ended";
                await _context.SaveChangesAsync();
                await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = auction.Id, status = "ended" });
                return BadRequest(new { error = "Bidding time has ended for this item." });
            }

            if (auction.SellerId == userId)
            {
                return BadRequest(new { error = "You cannot place a bid on your own listing." });
            }

            // Calculate minimum allowed bid
            var bidsCount = await _context.Bids.CountAsync(b => b.AuctionId == id);
            decimal minBid = auction.StartPrice;
            if (bidsCount > 0)
            {
                minBid = auction.CurrentBid + auction.MinIncrement;
            }
            else
            {
                // First bid can be at least StartPrice
                minBid = auction.StartPrice;
            }

            if (request.Amount < minBid)
            {
                return BadRequest(new { error = $"Minimum bid allowed is {minBid} INR." });
            }

            var bidder = await _context.Users.FindAsync(userId);
            var bidderName = bidder?.Name ?? "Bidder";

            // Save the bid
            var bid = new Bid
            {
                AuctionId = id,
                BidderId = userId,
                Amount = request.Amount,
                CreatedAt = DateTime.UtcNow
            };

            auction.CurrentBid = request.Amount;
            _context.Bids.Add(bid);
            await _context.SaveChangesAsync();

            // Broadcast real-time bid event
            await _hubContext.Clients.All.SendAsync("ReceiveBid", new
            {
                auctionId = id,
                amount = request.Amount,
                bidder = bidderName
            });

            return Ok(new { message = "Bid placed successfully!", amount = request.Amount, bidder = bidderName });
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

            var queryLower = request.Query.ToLower().Trim();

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

            if (queryLower.Contains("win") || queryLower.Contains("winner") || queryLower.Contains("won"))
            {
                var endedQuery = _context.Auctions.Where(a => a.Status == "ended");
                if (queryLower.Contains("yesterday"))
                {
                    endedQuery = endedQuery.Where(a => a.EndTime >= yesterday && a.EndTime < today);
                }

                var endedList = await endedQuery.ToListAsync();

                // Simple keyword filter to locate category or title match
                if (queryLower.Contains("bike") || queryLower.Contains("vehicle") || queryLower.Contains("cycle"))
                {
                    endedList = endedList.Where(a => a.Title.ToLower().Contains("bike") || a.Title.ToLower().Contains("cycle") || a.Category.ToLower().Contains("vehicle")).ToList();
                }
                else if (queryLower.Contains("watch") || queryLower.Contains("luxury"))
                {
                    endedList = endedList.Where(a => a.Title.ToLower().Contains("watch") || a.Category.ToLower().Contains("luxury")).ToList();
                }
                else if (queryLower.Contains("electronics") || queryLower.Contains("phone") || queryLower.Contains("tv"))
                {
                    endedList = endedList.Where(a => a.Category.ToLower().Contains("electronics") || a.Title.ToLower().Contains("phone") || a.Title.ToLower().Contains("tv")).ToList();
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
                        reply = $"The winner of the '{auctionMatch.Title}' auction was user '{highestBid.Bidder.Name}' with a final bidding rate of {highestBid.Amount:N0} INR.";
                    }
                    else
                    {
                        reply = $"The auction for '{auctionMatch.Title}' ended, but no valid bids were received above the reserve price, so there was no winner.";
                    }
                }
                else
                {
                    // Fallback search to any resolved listing
                    var lastEnded = await _context.Auctions
                        .Include(a => a.Seller)
                        .Where(a => a.Status == "ended")
                        .OrderByDescending(a => a.EndTime)
                        .FirstOrDefaultAsync();

                    if (lastEnded != null)
                    {
                        var highestBid = await _context.Bids
                            .Include(b => b.Bidder)
                            .Where(b => b.AuctionId == lastEnded.Id)
                            .OrderByDescending(b => b.Amount)
                            .FirstOrDefaultAsync();

                        if (highestBid != null && highestBid.Bidder != null)
                        {
                            reply = $"I could not find matching ended items in that category yesterday. However, the last resolved auction on our ledger was '{lastEnded.Title}', won by user '{highestBid.Bidder.Name}' at a rate of {highestBid.Amount:N0} INR.";
                        }
                        else
                        {
                            reply = $"No resolved matching items were found. The last ended auction was '{lastEnded.Title}', which finished without bids.";
                        }
                    }
                    else
                    {
                        reply = "No auctions have ended on the AELAM desk yet. Once active live listings hit their countdown deadline, the winning bidder details will be tracked here.";
                    }
                }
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
                    // Fallback to highest overall if no bids yesterday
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
            else
            {
                // General smart assistant response about the app details
                reply = $"Hello! I'm the AELAM Bidding Agent. I analyzed the database: we have {liveAuctions.Count} live auctions, {totalAuctions} total uploaded listings, and {totalBidsCount} bids processed. The most active category is '{popularCategory}'. How else can I assist your trades?";
            }

            return Ok(new { reply });
        }
    }
}
