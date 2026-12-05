using System;

namespace Backend.Models
{
    public class Review
    {
        public int Id { get; set; }
        public int ReviewerId { get; set; }
        public User? Reviewer { get; set; }
        public int SellerId { get; set; }
        public User? Seller { get; set; }
        public int? AuctionId { get; set; }
        public Auction? Auction { get; set; }
        public int Rating { get; set; } = 5; // 1-5
        public string Comment { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
