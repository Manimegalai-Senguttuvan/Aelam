using System;

namespace Backend.Models
{
    public class ProductImage
    {
        public int Id { get; set; }
        public int AuctionId { get; set; }
        public Auction? Auction { get; set; }
        public string ImageUrl { get; set; } = string.Empty;
        public bool IsPrimary { get; set; } = false;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
