using System;

namespace Backend.Models
{
    public class AutoBid
    {
        public int Id { get; set; }
        public int AuctionId { get; set; }
        public Auction? Auction { get; set; }
        public int BidderId { get; set; }
        public User? Bidder { get; set; }
        public decimal MaxAmount { get; set; }
        public decimal Increment { get; set; }
        public bool IsActive { get; set; } = true;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
