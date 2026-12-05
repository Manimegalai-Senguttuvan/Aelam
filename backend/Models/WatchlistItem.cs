using System;

namespace Backend.Models
{
    public class WatchlistItem
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public User? User { get; set; }
        public int AuctionId { get; set; }
        public Auction? Auction { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
