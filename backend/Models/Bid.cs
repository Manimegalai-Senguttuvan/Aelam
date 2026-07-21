using System;
using System.Text.Json.Serialization;

namespace Backend.Models
{
    public class Bid
    {
        public int Id { get; set; }
        public int AuctionId { get; set; }
        
        [JsonIgnore]
        public Auction? Auction { get; set; }
        
        public int BidderId { get; set; }
        
        [JsonIgnore]
        public User? Bidder { get; set; }
        
        public decimal Amount { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
