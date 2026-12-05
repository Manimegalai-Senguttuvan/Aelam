using System;

namespace Backend.Models
{
    public class Transaction
    {
        public int Id { get; set; }
        public int AuctionId { get; set; }
        public Auction? Auction { get; set; }
        public int BuyerId { get; set; }
        public User? Buyer { get; set; }
        public int SellerId { get; set; }
        public User? Seller { get; set; }
        public decimal Amount { get; set; }
        public string PaymentMethod { get; set; } = string.Empty; // razorpay, upi, qr
        public string Status { get; set; } = "pending"; // pending, completed, failed, refunded
        public string? RazorpayOrderId { get; set; }
        public string? RazorpayPaymentId { get; set; }
        public string? ReceiptUrl { get; set; }
        public string? InvoiceUrl { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? CompletedAt { get; set; }
    }
}
