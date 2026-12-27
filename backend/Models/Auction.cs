using System;
using System.Text.Json.Serialization;

namespace Backend.Models
{
    public class Auction
    {
        public int Id { get; set; }
        public int SellerId { get; set; }
        
        [JsonIgnore]
        public User? Seller { get; set; }
        
        public string Title { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public decimal StartPrice { get; set; }
        public decimal ReservePrice { get; set; }
        public decimal MinIncrement { get; set; }
        public decimal CurrentBid { get; set; }
        public string Status { get; set; } = "pending"; // pending, live, ended, rejected, removed
        public string ContactDetails { get; set; } = string.Empty;
        public string? Location { get; set; } // GPS Coordinates (Lat, Lng) or City name
        public string? ProofId { get; set; } // Certificate ID, serial number, or invoice receipt verification
        public DateTime EndTime { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public bool Suspicious { get; set; } = false;
        public int BidCount { get; set; } = 0;
        public int ViewCount { get; set; } = 0;
        public int LikeCount { get; set; } = 0;
        [System.ComponentModel.DataAnnotations.Schema.NotMapped]
        public string PaymentMode { get; set; } = "upi"; // 'upi', 'qr', 'both'

        [System.ComponentModel.DataAnnotations.Schema.NotMapped]
        public string? SellerUpi { get; set; }

        [System.ComponentModel.DataAnnotations.Schema.NotMapped]
        public string? SellerQrCode { get; set; }
    }
}
