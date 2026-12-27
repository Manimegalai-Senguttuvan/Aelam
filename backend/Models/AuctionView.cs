using System;
using System.Text.Json.Serialization;

namespace Backend.Models
{
    public class AuctionView
    {
        public int Id { get; set; }
        public int AuctionId { get; set; }

        [JsonIgnore]
        public Auction? Auction { get; set; }

        public int? UserId { get; set; }

        [JsonIgnore]
        public User? User { get; set; }

        public string ViewerKey { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
