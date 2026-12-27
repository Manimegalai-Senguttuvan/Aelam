using System;
using System.Text.Json.Serialization;

namespace Backend.Models
{
    public class ChatMessage
    {
        public int Id { get; set; }
        public int? AuctionId { get; set; }
        
        [JsonIgnore]
        public Auction? Auction { get; set; }
        
        public int SenderId { get; set; }
        
        [JsonIgnore]
        public User? Sender { get; set; }
        
        public int ReceiverId { get; set; }
        
        [JsonIgnore]
        public User? Receiver { get; set; }
        
        public string? Text { get; set; }
        public string? FileUrl { get; set; }   // Photo
        public string? AudioUrl { get; set; }  // Voice note
        public string? VideoUrl { get; set; }  // Video
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public bool IsRead { get; set; } = false;
    }
}
