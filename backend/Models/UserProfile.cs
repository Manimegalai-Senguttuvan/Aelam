using System;

namespace Backend.Models
{
    public class UserProfile
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public User? User { get; set; }

        public string? AvatarUrl { get; set; }
        public string? CoverUrl { get; set; }
        public string Bio { get; set; } = string.Empty;
        public string? Website { get; set; }
        public string? Location { get; set; }
        public decimal Rating { get; set; } = 0;
        public int ReviewCount { get; set; } = 0;
        public bool IsVerified { get; set; } = false;
        public bool IsPrivate { get; set; } = false; // Public/Private profile
        public bool EmailNotificationsEnabled { get; set; } = true; // Email notifications acceptance
        public string? UpiId { get; set; }
        public string? QrCodeUrl { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
