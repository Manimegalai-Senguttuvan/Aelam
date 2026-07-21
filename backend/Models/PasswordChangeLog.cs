using System;

namespace Backend.Models
{
    public class PasswordChangeLog
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public User? User { get; set; }
        public DateTime ChangedAt { get; set; }
        public string ActionType { get; set; } = "Password Updated via Settings";
        public string IpAddress { get; set; } = "127.0.0.1";
    }
}
