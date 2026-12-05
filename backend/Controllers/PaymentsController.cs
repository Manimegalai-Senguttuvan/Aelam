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
    [Authorize]
    public class PaymentsController : ControllerBase
    {
        private readonly AelamDbContext _context;

        public PaymentsController(AelamDbContext context)
        {
            _context = context;
        }

        public class CreatePaymentRequest
        {
            public int AuctionId { get; set; }
            public string PaymentMethod { get; set; } = "razorpay";
        }

        [HttpPost("create-order")]
        public async Task<IActionResult> CreateOrder([FromBody] CreatePaymentRequest request)
        {
            try
            {
                var userId = GetCurrentUserId();
                if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

                var auction = await _context.Auctions.FindAsync(request.AuctionId);
                if (auction == null) return NotFound(new { error = "Auction not found." });
                
                if (auction.Status != "ended")
                {
                    auction.Status = "ended";
                    await _context.SaveChangesAsync();
                }

                var highestBid = await _context.Bids
                    .Where(b => b.AuctionId == request.AuctionId)
                    .OrderByDescending(b => b.Amount)
                    .FirstOrDefaultAsync();

                decimal orderAmount = highestBid != null ? highestBid.Amount : (auction.CurrentBid > 0 ? auction.CurrentBid : auction.StartPrice);

                var sellerProfile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == auction.SellerId);

                // Check if transaction already exists
                var existingTxn = await _context.Transactions
                    .FirstOrDefaultAsync(t => t.AuctionId == request.AuctionId && t.BuyerId == userId.Value);

                if (existingTxn == null)
                {
                    existingTxn = new Transaction
                    {
                        AuctionId = request.AuctionId,
                        BuyerId = userId.Value,
                        SellerId = auction.SellerId,
                        Amount = orderAmount,
                        PaymentMethod = request.PaymentMethod ?? "razorpay",
                        Status = "pending",
                        RazorpayOrderId = $"order_aelam_{request.AuctionId}_{userId.Value}"
                    };
                    _context.Transactions.Add(existingTxn);
                    await _context.SaveChangesAsync();
                }

                return Ok(new
                {
                    orderId = existingTxn.RazorpayOrderId,
                    amount = existingTxn.Amount,
                    currency = "INR",
                    sellerUpi = sellerProfile?.UpiId,
                    sellerQrCode = sellerProfile?.QrCodeUrl,
                    message = "Payment order created. Complete payment via Razorpay or direct UPI.",
                    paymentMode = "upi"
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Failed to create payment order.", details = ex.Message });
            }
        }

        // COD completion endpoint
        [HttpPost("cod-complete")]
        public async Task<IActionResult> CompleteCod([FromBody] CreatePaymentRequest request)
        {
            try
            {
                var userId = GetCurrentUserId();
                if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

                var auction = await _context.Auctions.FindAsync(request.AuctionId);
                if (auction == null) return NotFound(new { error = "Auction not found." });
                
                if (auction.Status != "ended" && auction.EndTime > DateTime.UtcNow) 
                    return BadRequest(new { error = "Auction has not ended yet." });

                if (auction.Status != "ended")
                {
                    auction.Status = "ended";
                    await _context.SaveChangesAsync();
                }

                var highestBid = await _context.Bids
                    .Where(b => b.AuctionId == request.AuctionId)
                    .OrderByDescending(b => b.Amount)
                    .FirstOrDefaultAsync();

                if (highestBid == null || highestBid.BidderId != userId.Value)
                    return BadRequest(new { error = "You are not the winning bidder." });

                var existingTxn = await _context.Transactions
                    .FirstOrDefaultAsync(t => t.AuctionId == request.AuctionId && t.BuyerId == userId.Value);

                if (existingTxn == null)
                {
                    existingTxn = new Transaction
                    {
                        AuctionId = request.AuctionId,
                        BuyerId = userId.Value,
                        SellerId = auction.SellerId,
                        Amount = highestBid.Amount,
                        PaymentMethod = "cod",
                        Status = "completed",
                        RazorpayOrderId = $"cod_{request.AuctionId}_{userId.Value}",
                        CompletedAt = DateTime.UtcNow
                    };
                    _context.Transactions.Add(existingTxn);
                }
                else
                {
                    existingTxn.PaymentMethod = "cod";
                    existingTxn.Status = "completed";
                    existingTxn.CompletedAt = DateTime.UtcNow;
                }

                await _context.SaveChangesAsync();

                return Ok(new { message = "COD payment recorded successfully.", orderId = existingTxn.RazorpayOrderId, status = existingTxn.Status });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Failed to complete COD payment.", details = ex.Message });
            }
        }


        [HttpPost("verify")]
        public async Task<IActionResult> VerifyPayment([FromBody] VerifyPaymentRequest request)
        {
            try
            {
                var userId = GetCurrentUserId();
                if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

                var transaction = await _context.Transactions
                    .FirstOrDefaultAsync(t => t.RazorpayOrderId == request.OrderId && t.BuyerId == userId.Value);

                if (transaction == null) return NotFound(new { error = "Transaction not found." });

                // Mock verification - in production, verify with Razorpay SDK
                transaction.Status = "completed";
                transaction.RazorpayPaymentId = request.PaymentId;
                transaction.CompletedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();

                // Notify seller
                var notif = new Notification
                {
                    UserId = transaction.SellerId,
                    Type = "payment_received",
                    Title = "Payment Received",
                    Message = $"You received {transaction.Amount} INR for auction #{transaction.AuctionId}.",
                    CreatedAt = DateTime.UtcNow
                };
                _context.Notifications.Add(notif);
                await _context.SaveChangesAsync();

                return Ok(new { message = "Payment verified successfully.", transaction });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Failed to verify payment.", details = ex.Message });
            }
        }

        [HttpGet("my-transactions")]
        public async Task<IActionResult> GetMyTransactions()
        {
            try
            {
                var userId = GetCurrentUserId();
                if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

                var buyerTxns = await _context.Transactions
                    .Where(t => t.BuyerId == userId.Value)
                    .Include(t => t.Auction)
                    .Include(t => t.Seller)
                    .OrderByDescending(t => t.CreatedAt)
                    .ToListAsync();

                var sellerIds = buyerTxns.Select(t => t.SellerId).Distinct().ToList();
                var profiles = sellerIds.Any()
                    ? await _context.UserProfiles
                        .Where(p => sellerIds.Contains(p.UserId))
                        .ToDictionaryAsync(p => p.UserId, p => p)
                    : new Dictionary<int, UserProfile>();

                var asBuyer = buyerTxns.Select(t => new
                {
                    id = t.Id,
                    auctionId = t.AuctionId,
                    auctionTitle = t.Auction != null ? t.Auction.Title : "",
                    amount = t.Amount,
                    status = t.Status,
                    paymentMethod = t.PaymentMethod,
                    sellerUpi = profiles.TryGetValue(t.SellerId, out var prof) ? prof.UpiId : null,
                    sellerQrCode = profiles.TryGetValue(t.SellerId, out prof) ? prof.QrCodeUrl : null,
                    completedAt = t.CompletedAt,
                    role = "buyer",
                    otherParty = t.Seller != null ? t.Seller.Name : ""
                }).ToList();

                var asSeller = await _context.Transactions
                    .Where(t => t.SellerId == userId.Value)
                    .Include(t => t.Auction)
                    .Include(t => t.Buyer)
                    .OrderByDescending(t => t.CreatedAt)
                    .Select(t => new
                    {
                        id = t.Id,
                        auctionId = t.AuctionId,
                        auctionTitle = t.Auction != null ? t.Auction.Title : "",
                        amount = t.Amount,
                        status = t.Status,
                        paymentMethod = t.PaymentMethod,
                        paymentMode = "upi",
                        createdAt = t.CreatedAt,
                        completedAt = t.CompletedAt,
                        role = "seller",
                        otherParty = t.Buyer != null ? t.Buyer.Name : ""
                    })
                    .ToListAsync();

                return Ok(new { asBuyer, asSeller });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Failed to fetch transactions.", details = ex.Message });
            }
        }

        [HttpGet("seller-earnings")]
        public async Task<IActionResult> GetSellerEarnings()
        {
            try
            {
                var userId = GetCurrentUserId();
                if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

                var totalEarnings = await _context.Transactions
                    .Where(t => t.SellerId == userId.Value && t.Status == "completed")
                    .SumAsync(t => t.Amount);

                var pending = await _context.Transactions
                    .Where(t => t.SellerId == userId.Value && t.Status == "pending")
                    .SumAsync(t => t.Amount);

                var totalSales = await _context.Transactions
                    .CountAsync(t => t.SellerId == userId.Value && t.Status == "completed");

                return Ok(new { totalEarnings, pending, totalSales });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Failed to fetch seller earnings.", details = ex.Message });
            }
        }

        [HttpGet("won-items")]
        public async Task<IActionResult> GetWonItems()
        {
            try
            {
                var userId = GetCurrentUserId();
                if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

                var endedAuctions = await _context.Auctions
                    .Where(a => a.Status == "ended" || a.EndTime <= DateTime.UtcNow)
                    .Include(a => a.Seller)
                    .ToListAsync();

                var wonItems = new List<object>();

                foreach (var auction in endedAuctions)
                {
                    var highestBid = await _context.Bids
                        .Where(b => b.AuctionId == auction.Id)
                        .OrderByDescending(b => b.Amount)
                        .FirstOrDefaultAsync();

                    if (highestBid != null && highestBid.BidderId == userId.Value)
                    {
                        UserProfile? sellerProfile = null;
                        try
                        {
                            sellerProfile = await _context.UserProfiles
                                .FirstOrDefaultAsync(p => p.UserId == auction.SellerId);
                        }
                        catch { }

                        Transaction? existingTxn = null;
                        try
                        {
                            existingTxn = await _context.Transactions
                                .FirstOrDefaultAsync(t => t.AuctionId == auction.Id && t.BuyerId == userId.Value);
                        }
                        catch { }

                        wonItems.Add(new
                        {
                            id = auction.Id,
                            auctionId = auction.Id,
                            auctionTitle = auction.Title ?? "Auction Listing",
                            imageUrl = auction.ImageUrl,
                            category = auction.Category ?? "General",
                            amount = highestBid.Amount,
                            otherParty = auction.Seller != null ? auction.Seller.Name : "Seller",
                            sellerId = auction.SellerId,
                            sellerName = auction.Seller != null ? auction.Seller.Name : "Seller",
                            sellerUpi = sellerProfile?.UpiId,
                            sellerQrCode = sellerProfile?.QrCodeUrl,
                            status = existingTxn != null ? existingTxn.Status : "pending",
                            paymentMethod = existingTxn != null ? existingTxn.PaymentMethod : "upi",
                            orderId = existingTxn != null ? existingTxn.RazorpayOrderId : $"order_aelam_{auction.Id}_{userId.Value}",
                            transactionId = existingTxn != null ? existingTxn.RazorpayPaymentId : null,
                            completedAt = existingTxn?.CompletedAt
                        });
                    }
                }

                return Ok(wonItems);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Failed to fetch won items.", details = ex.Message });
            }
        }

        public class VerifyProofRequest
        {
            public int AuctionId { get; set; }
            public string TxnId { get; set; } = string.Empty;
        }

        [HttpPost("verify-proof")]
        public async Task<IActionResult> VerifyProof([FromBody] VerifyProofRequest request)
        {
            try
            {
                var userId = GetCurrentUserId();
                if (!userId.HasValue) return Unauthorized(new { error = "Not authorized." });

                var auction = await _context.Auctions.FindAsync(request.AuctionId);
                if (auction == null) return NotFound(new { error = "Auction not found." });

                var highestBid = await _context.Bids
                    .Where(b => b.AuctionId == request.AuctionId)
                    .OrderByDescending(b => b.Amount)
                    .FirstOrDefaultAsync();

                if (highestBid == null || highestBid.BidderId != userId.Value)
                    return BadRequest(new { error = "You are not the winning bidder." });

                var existingTxn = await _context.Transactions
                    .FirstOrDefaultAsync(t => t.AuctionId == request.AuctionId && t.BuyerId == userId.Value);

                if (existingTxn == null)
                {
                    existingTxn = new Transaction
                    {
                        AuctionId = request.AuctionId,
                        BuyerId = userId.Value,
                        SellerId = auction.SellerId,
                        Amount = highestBid.Amount,
                        PaymentMethod = "upi",
                        RazorpayOrderId = $"order_aelam_{request.AuctionId}_{userId.Value}",
                        RazorpayPaymentId = request.TxnId,
                        Status = "completed",
                        CompletedAt = DateTime.UtcNow
                    };
                    _context.Transactions.Add(existingTxn);
                }
                else
                {
                    existingTxn.RazorpayPaymentId = request.TxnId;
                    existingTxn.Status = "completed";
                    existingTxn.CompletedAt = DateTime.UtcNow;
                }

                await _context.SaveChangesAsync();

                return Ok(new { message = "Payment verified successfully!", transaction = existingTxn });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = "Failed to verify payment proof.", details = ex.Message });
            }
        }



        public class VerifyPaymentRequest
        {
            public string OrderId { get; set; } = string.Empty;
            public string PaymentId { get; set; } = string.Empty;
            public string Signature { get; set; } = string.Empty;
        }

        private int? GetCurrentUserId()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (int.TryParse(userIdString, out int userId)) return userId;
            return null;
        }
    }
}
