using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Backend.Data;
using Backend.Models;
using System.Security.Claims;

namespace Backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class FollowsController : ControllerBase
    {
        private readonly AelamDbContext _context;

        public FollowsController(AelamDbContext context)
        {
            _context = context;
        }

        [HttpPost("{userId}")]
        public async Task<IActionResult> Follow(int userId)
        {
            var followerId = GetCurrentUserId();
            if (!followerId.HasValue) return Unauthorized(new { error = "Not authorized." });
            if (followerId.Value == userId) return BadRequest(new { error = "Cannot follow yourself." });

            var targetUser = await _context.Users.FindAsync(userId);
            if (targetUser == null) return NotFound(new { error = "User not found." });

            var existing = await _context.Follows
                .FirstOrDefaultAsync(f => f.FollowerId == followerId.Value && f.FollowingId == userId);

            if (existing != null)
            {
                if (existing.Status == "blocked") return BadRequest(new { error = "You cannot follow this user." });
                return BadRequest(new { error = "Already following or request pending." });
            }

            var targetProfile = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId);
            bool isPrivate = targetProfile?.IsPrivate ?? false;
            string status = isPrivate ? "pending" : "accepted";

            var follow = new Follow
            {
                FollowerId = followerId.Value,
                FollowingId = userId,
                Status = status
            };

            _context.Follows.Add(follow);
            await _context.SaveChangesAsync();

            // Create notification
            var notif = new Notification
            {
                UserId = userId,
                Type = "new_follower",
                Title = "New Follower",
                Message = $"User started following you.",
                CreatedAt = DateTime.UtcNow
            };
            _context.Notifications.Add(notif);
            await _context.SaveChangesAsync();

            return Ok(new { message = isPrivate ? "Follow request sent." : "Now following.", status });
        }

        [HttpDelete("{userId}")]
        public async Task<IActionResult> Unfollow(int userId)
        {
            var followerId = GetCurrentUserId();
            if (!followerId.HasValue) return Unauthorized(new { error = "Not authorized." });

            var follow = await _context.Follows
                .FirstOrDefaultAsync(f => f.FollowerId == followerId.Value && f.FollowingId == userId);

            if (follow == null) return NotFound(new { error = "Not following this user." });

            _context.Follows.Remove(follow);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Unfollowed successfully." });
        }

        [HttpPost("{userId}/accept")]
        public async Task<IActionResult> AcceptFollowRequest(int userId)
        {
            var currentUserId = GetCurrentUserId();
            if (!currentUserId.HasValue) return Unauthorized(new { error = "Not authorized." });

            var follow = await _context.Follows
                .FirstOrDefaultAsync(f => f.FollowerId == userId && f.FollowingId == currentUserId.Value && f.Status == "pending");

            if (follow == null) return NotFound(new { error = "No pending follow request found." });

            follow.Status = "accepted";
            await _context.SaveChangesAsync();

            return Ok(new { message = "Follow request accepted." });
        }

        [HttpPost("{userId}/reject")]
        public async Task<IActionResult> RejectFollowRequest(int userId)
        {
            var currentUserId = GetCurrentUserId();
            if (!currentUserId.HasValue) return Unauthorized(new { error = "Not authorized." });

            var follow = await _context.Follows
                .FirstOrDefaultAsync(f => f.FollowerId == userId && f.FollowingId == currentUserId.Value && f.Status == "pending");

            if (follow == null) return NotFound(new { error = "No pending follow request found." });

            _context.Follows.Remove(follow);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Follow request rejected." });
        }

        [HttpGet("requests")]
        public async Task<IActionResult> GetFollowRequests()
        {
            var currentUserId = GetCurrentUserId();
            if (!currentUserId.HasValue) return Unauthorized(new { error = "Not authorized." });

            var requests = await _context.Follows
                .Where(f => f.FollowingId == currentUserId.Value && f.Status == "pending")
                .Include(f => f.Follower)
                .Select(f => new
                {
                    id = f.Id,
                    followerId = f.FollowerId,
                    followerName = f.Follower != null ? f.Follower.Name : "User",
                    createdAt = f.CreatedAt
                })
                .ToListAsync();

            return Ok(new { requests });
        }

        [HttpGet("my-followers")]
        public async Task<IActionResult> GetMyFollowers()
        {
            var currentUserId = GetCurrentUserId();
            if (!currentUserId.HasValue) return Unauthorized(new { error = "Not authorized." });

            var followers = await _context.Follows
                .Where(f => f.FollowingId == currentUserId.Value && f.Status == "accepted")
                .Include(f => f.Follower)
                .Select(f => new
                {
                    id = f.FollowerId,
                    name = f.Follower != null ? f.Follower.Name : "User"
                })
                .ToListAsync();

            return Ok(new { followers });
        }

        [HttpGet("my-following")]
        public async Task<IActionResult> GetMyFollowing()
        {
            var currentUserId = GetCurrentUserId();
            if (!currentUserId.HasValue) return Unauthorized(new { error = "Not authorized." });

            var following = await _context.Follows
                .Where(f => f.FollowerId == currentUserId.Value && f.Status == "accepted")
                .Include(f => f.Following)
                .Select(f => new
                {
                    id = f.FollowingId,
                    name = f.Following != null ? f.Following.Name : "User"
                })
                .ToListAsync();

            return Ok(new { following });
        }

        [HttpGet("{userId}/followers")]
        public async Task<IActionResult> GetUserFollowers(int userId)
        {
            var currentUserId = GetCurrentUserId();
            var followers = await _context.Follows
                .Where(f => f.FollowingId == userId && f.Status == "accepted")
                .Include(f => f.Follower)
                .ToListAsync();

            var result = new List<object>();
            foreach (var f in followers)
            {
                if (f.Follower == null) continue;
                var prof = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == f.FollowerId);
                bool isFollowingCurrent = false;
                if (currentUserId.HasValue)
                {
                    isFollowingCurrent = await _context.Follows.AnyAsync(fl => fl.FollowerId == currentUserId.Value && fl.FollowingId == f.FollowerId && fl.Status == "accepted");
                }
                result.Add(new
                {
                    id = f.FollowerId,
                    name = f.Follower.Name,
                    email = f.Follower.Email,
                    avatarUrl = prof?.AvatarUrl,
                    isFollowing = isFollowingCurrent
                });
            }

            return Ok(new { followers = result });
        }

        [HttpGet("{userId}/following")]
        public async Task<IActionResult> GetUserFollowing(int userId)
        {
            var currentUserId = GetCurrentUserId();
            var following = await _context.Follows
                .Where(f => f.FollowerId == userId && f.Status == "accepted")
                .Include(f => f.Following)
                .ToListAsync();

            var result = new List<object>();
            foreach (var f in following)
            {
                if (f.Following == null) continue;
                var prof = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == f.FollowingId);
                bool isFollowingCurrent = false;
                if (currentUserId.HasValue)
                {
                    isFollowingCurrent = await _context.Follows.AnyAsync(fl => fl.FollowerId == currentUserId.Value && fl.FollowingId == f.FollowingId && fl.Status == "accepted");
                }
                result.Add(new
                {
                    id = f.FollowingId,
                    name = f.Following.Name,
                    email = f.Following.Email,
                    avatarUrl = prof?.AvatarUrl,
                    isFollowing = isFollowingCurrent
                });
            }

            return Ok(new { following = result });
        }

        private int? GetCurrentUserId()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (int.TryParse(userIdString, out int userId)) return userId;
            return null;
        }
    }
}
