using Microsoft.EntityFrameworkCore;
using Backend.Models;
using Microsoft.AspNetCore.Identity;

namespace Backend.Data
{
    public class AelamDbContext : DbContext
    {
        public AelamDbContext(DbContextOptions<AelamDbContext> options) : base(options)
        {
        }

        public DbSet<User> Users { get; set; } = null!;
        public DbSet<Auction> Auctions { get; set; } = null!;
        public DbSet<Bid> Bids { get; set; } = null!;
        public DbSet<ChatMessage> ChatMessages { get; set; } = null!;
        public DbSet<OtpCode> OtpCodes { get; set; } = null!;
        public DbSet<PasswordChangeLog> PasswordChangeLogs { get; set; } = null!;
        public DbSet<UserProfile> UserProfiles { get; set; } = null!;
        public DbSet<Follow> Follows { get; set; } = null!;
        public DbSet<Notification> Notifications { get; set; } = null!;
        public DbSet<Transaction> Transactions { get; set; } = null!;
        public DbSet<WatchlistItem> WatchlistItems { get; set; } = null!;
        public DbSet<Review> Reviews { get; set; } = null!;
        public DbSet<ProductImage> ProductImages { get; set; } = null!;
        public DbSet<AutoBid> AutoBids { get; set; } = null!;
        public DbSet<AuctionLike> AuctionLikes { get; set; } = null!;
        public DbSet<AuctionView> AuctionViews { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Configure unique index on Email
            modelBuilder.Entity<User>()
                .HasIndex(u => u.Email)
                .IsUnique();

            // Configure relationships
            modelBuilder.Entity<Auction>()
                .HasOne(a => a.Seller)
                .WithMany()
                .HasForeignKey(a => a.SellerId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Bid>()
                .HasOne(b => b.Auction)
                .WithMany()
                .HasForeignKey(b => b.AuctionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Bid>()
                .HasOne(b => b.Bidder)
                .WithMany()
                .HasForeignKey(b => b.BidderId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<ChatMessage>()
                .HasOne(m => m.Auction)
                .WithMany()
                .HasForeignKey(m => m.AuctionId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<ChatMessage>()
                .HasOne(m => m.Sender)
                .WithMany()
                .HasForeignKey(m => m.SenderId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<ChatMessage>()
                .HasOne(m => m.Receiver)
                .WithMany()
                .HasForeignKey(m => m.ReceiverId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<PasswordChangeLog>()
                .HasOne(l => l.User)
                .WithMany()
                .HasForeignKey(l => l.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // UserProfile -> User
            modelBuilder.Entity<UserProfile>()
                .HasOne(p => p.User)
                .WithMany()
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<UserProfile>()
                .HasIndex(p => p.UserId)
                .IsUnique();

            // Follow relationships
            modelBuilder.Entity<Follow>()
                .HasOne(f => f.Follower)
                .WithMany()
                .HasForeignKey(f => f.FollowerId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Follow>()
                .HasOne(f => f.Following)
                .WithMany()
                .HasForeignKey(f => f.FollowingId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Follow>()
                .HasIndex(f => new { f.FollowerId, f.FollowingId })
                .IsUnique();

            // Notification -> User
            modelBuilder.Entity<Notification>()
                .HasOne(n => n.User)
                .WithMany()
                .HasForeignKey(n => n.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // Transaction relationships
            modelBuilder.Entity<Transaction>()
                .HasOne(t => t.Auction)
                .WithMany()
                .HasForeignKey(t => t.AuctionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Transaction>()
                .HasOne(t => t.Buyer)
                .WithMany()
                .HasForeignKey(t => t.BuyerId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<Transaction>()
                .HasOne(t => t.Seller)
                .WithMany()
                .HasForeignKey(t => t.SellerId)
                .OnDelete(DeleteBehavior.Restrict);

            // WatchlistItem
            modelBuilder.Entity<WatchlistItem>()
                .HasOne(w => w.User)
                .WithMany()
                .HasForeignKey(w => w.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<WatchlistItem>()
                .HasOne(w => w.Auction)
                .WithMany()
                .HasForeignKey(w => w.AuctionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<WatchlistItem>()
                .HasIndex(w => new { w.UserId, w.AuctionId })
                .IsUnique();

            // Review
            modelBuilder.Entity<Review>()
                .HasOne(r => r.Reviewer)
                .WithMany()
                .HasForeignKey(r => r.ReviewerId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<Review>()
                .HasOne(r => r.Seller)
                .WithMany()
                .HasForeignKey(r => r.SellerId)
                .OnDelete(DeleteBehavior.Cascade);

            // ProductImage
            modelBuilder.Entity<ProductImage>()
                .HasOne(pi => pi.Auction)
                .WithMany()
                .HasForeignKey(pi => pi.AuctionId)
                .OnDelete(DeleteBehavior.Cascade);

            // AutoBid
            modelBuilder.Entity<AutoBid>()
                .HasOne(ab => ab.Auction)
                .WithMany()
                .HasForeignKey(ab => ab.AuctionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<AutoBid>()
                .HasOne(ab => ab.Bidder)
                .WithMany()
                .HasForeignKey(ab => ab.BidderId)
                .OnDelete(DeleteBehavior.Cascade);

            // AuctionLike
            modelBuilder.Entity<AuctionLike>()
                .HasOne(l => l.Auction)
                .WithMany()
                .HasForeignKey(l => l.AuctionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<AuctionLike>()
                .HasOne(l => l.User)
                .WithMany()
                .HasForeignKey(l => l.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<AuctionLike>()
                .HasIndex(l => new { l.AuctionId, l.UserId })
                .IsUnique();

            // AuctionView
            modelBuilder.Entity<AuctionView>()
                .HasOne(v => v.Auction)
                .WithMany()
                .HasForeignKey(v => v.AuctionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<AuctionView>()
                .HasOne(v => v.User)
                .WithMany()
                .HasForeignKey(v => v.UserId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<AuctionView>()
                .HasIndex(v => new { v.AuctionId, v.ViewerKey })
                .IsUnique();

            // Seed default Admin User (which is verified by default)
            var adminUser = new User
            {
                Id = 1,
                Name = "AELAM Admin",
                Email = "aelamapplication@gmail.com",
                PhoneNumber = "1234567890",
                Role = "admin",
                CreatedAt = new System.DateTime(2026, 1, 1, 0, 0, 0, System.DateTimeKind.Utc),
                IsVerified = true
            };

            var hasher = new PasswordHasher<User>();
            adminUser.PasswordHash = hasher.HashPassword(adminUser, "admin123");

            modelBuilder.Entity<User>().HasData(adminUser);

            // Seed admin profile
            modelBuilder.Entity<UserProfile>().HasData(new UserProfile
            {
                Id = 1,
                UserId = 1,
                Bio = "Official AELAM Administrator",
                IsVerified = true,
                CreatedAt = new System.DateTime(2026, 1, 1, 0, 0, 0, System.DateTimeKind.Utc)
            });
        }
    }
}
