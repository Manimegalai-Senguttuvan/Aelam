using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Backend.Data;
using Backend.Models;
using System.Security.Claims;
using System.Threading.Tasks;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System;
using System.Threading;

namespace Backend.Hubs
{
    public class ChatHub : Hub
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private static readonly ConcurrentDictionary<string, ConcurrentDictionary<string, byte>> _onlineUsers = new();
        private static int _onlineUserCount = 0;

        public ChatHub(IServiceScopeFactory scopeFactory)
        {
            _scopeFactory = scopeFactory;
        }

        public static int GetOnlineUserCount() => Volatile.Read(ref _onlineUserCount);

        public override async Task OnConnectedAsync()
        {
            var userId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!string.IsNullOrEmpty(userId))
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, $"User_{userId}");
                if (Context.User?.IsInRole("admin") == true)
                {
                    await Groups.AddToGroupAsync(Context.ConnectionId, "Role_admin");
                }
                var conns = _onlineUsers.GetOrAdd(userId, _ => new ConcurrentDictionary<string, byte>());
                bool firstConnForUser = conns.IsEmpty;
                if (conns.TryAdd(Context.ConnectionId, 0) && firstConnForUser)
                {
                    Interlocked.Increment(ref _onlineUserCount);
                }
            }
            await base.OnConnectedAsync();
        }

        public override async Task OnDisconnectedAsync(System.Exception? exception)
        {
            var userId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!string.IsNullOrEmpty(userId))
            {
                await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"User_{userId}");
                if (Context.User?.IsInRole("admin") == true)
                {
                    await Groups.RemoveFromGroupAsync(Context.ConnectionId, "Role_admin");
                }
                if (_onlineUsers.TryGetValue(userId, out var conns))
                {
                    conns.TryRemove(Context.ConnectionId, out _);
                    if (conns.IsEmpty && _onlineUsers.TryRemove(userId, out _))
                    {
                        Interlocked.Decrement(ref _onlineUserCount);
                    }
                }
            }

            var leftRooms = LiveStreamStore.RemoveConnectionFromAllRooms(Context.ConnectionId);
            foreach (var item in leftRooms)
            {
                if (int.TryParse(item.Key, out var aId))
                {
                    await Clients.Group($"Auction_{aId}").SendAsync("ViewerCountUpdated", new { auctionId = aId, viewerCount = item.Value });
                    await Clients.Group($"Auction_{aId}").SendAsync("ViewerCount", item.Value);
                    await Clients.All.SendAsync("AuctionEngagementUpdated", new { auctionId = aId, viewerCount = item.Value });
                }
            }

            await base.OnDisconnectedAsync(exception);
        }

        public async Task JoinAuctionChat(int auctionId)
        {
            string sId = auctionId.ToString();
            await Groups.AddToGroupAsync(Context.ConnectionId, $"Auction_{auctionId}");
            await Groups.AddToGroupAsync(Context.ConnectionId, $"room_{auctionId}");

            int viewers = LiveStreamStore.AddViewer(sId, Context.ConnectionId);

            await Clients.Group($"Auction_{auctionId}").SendAsync("ViewerCountUpdated", new { auctionId, viewerCount = viewers });
            await Clients.Group($"Auction_{auctionId}").SendAsync("ViewerCount", viewers);

            int currentLikes = 0;
            int totalViews = 0;

            try
            {
                using var scope = _scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AelamDbContext>();
                var userIdStr = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                int? parsedUserId = int.TryParse(userIdStr, out var uid) ? uid : null;
                string viewerKey = parsedUserId.HasValue
                    ? $"user:{parsedUserId.Value}"
                    : $"conn:{Context.ConnectionId}";

                int inserted = await db.Database.ExecuteSqlInterpolatedAsync(
                    $"INSERT IGNORE INTO AuctionViews (AuctionId, UserId, ViewerKey, CreatedAt) VALUES ({auctionId}, {parsedUserId}, {viewerKey}, {DateTime.UtcNow})");
                if (inserted > 0)
                {
                    await db.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE Auctions SET ViewCount = ViewCount + 1 WHERE Id = {auctionId}");
                }

                var counts = await db.Auctions
                    .AsNoTracking()
                    .Where(a => a.Id == auctionId)
                    .Select(a => new { a.ViewCount, a.LikeCount })
                    .FirstOrDefaultAsync();

                if (counts != null)
                {
                    totalViews = counts.ViewCount;
                    currentLikes = counts.LikeCount;
                }
            }
            catch
            {
                currentLikes = LiveStreamStore.GetLikes(sId);
            }

            await Clients.Caller.SendAsync("LikeCountUpdated", new { auctionId, likes = currentLikes });
            await Clients.Caller.SendAsync("LiveLikeCountUpdated", new { auctionId, likes = currentLikes });
            await Clients.All.SendAsync("AuctionEngagementUpdated", new { auctionId, viewerCount = viewers, viewCount = totalViews, likeCount = currentLikes });

            List<object> history = LiveStreamStore.GetCommentHistory(sId);
            await Clients.Caller.SendAsync("CommentHistory", new { auctionId, comments = history });
        }

        public async Task LeaveAuctionChat(int auctionId)
        {
            string sId = auctionId.ToString();
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"Auction_{auctionId}");
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"room_{auctionId}");

            int viewers = LiveStreamStore.RemoveViewer(sId, Context.ConnectionId);
            await Clients.Group($"Auction_{auctionId}").SendAsync("ViewerCountUpdated", new { auctionId, viewerCount = viewers });
            await Clients.Group($"Auction_{auctionId}").SendAsync("ViewerCount", viewers);
            await Clients.All.SendAsync("AuctionEngagementUpdated", new { auctionId, viewerCount = viewers });
        }

        public async Task SendComment(int auctionId, string sender, string text)
        {
            string sId = auctionId.ToString();
            var commentObj = new
            {
                id = Guid.NewGuid().ToString(),
                auctionId,
                sender,
                text,
                timestamp = DateTime.UtcNow.ToString("o")
            };

            LiveStreamStore.AddComment(sId, commentObj);

            await Clients.Group($"Auction_{auctionId}").SendAsync("ReceiveComment", commentObj);
            await Clients.Group($"room_{auctionId}").SendAsync("ReceiveComment", commentObj);
        }

        public async Task DeleteComment(int auctionId, string commentId)
        {
            string sId = auctionId.ToString();
            LiveStreamStore.DeleteComment(sId, commentId);
            await Clients.Group($"Auction_{auctionId}").SendAsync("CommentDeleted", new { auctionId, commentId });
            await Clients.Group($"room_{auctionId}").SendAsync("CommentDeleted", new { auctionId, commentId });
        }

        public async Task AddLike(int auctionId)
        {
            string sId = auctionId.ToString();
            var userIdStr = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            int totalLikes = 0;
            int totalViews = 0;

            if (int.TryParse(userIdStr, out int uid))
            {
                using var scope = _scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AelamDbContext>();
                int inserted = await db.Database.ExecuteSqlInterpolatedAsync(
                    $"INSERT IGNORE INTO AuctionLikes (AuctionId, UserId, CreatedAt) VALUES ({auctionId}, {uid}, {DateTime.UtcNow})");
                if (inserted > 0)
                {
                    await db.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE Auctions SET LikeCount = LikeCount + 1 WHERE Id = {auctionId}");
                }
                var counts = await db.Auctions
                    .AsNoTracking()
                    .Where(a => a.Id == auctionId)
                    .Select(a => new { a.LikeCount, a.ViewCount })
                    .FirstOrDefaultAsync();
                if (counts != null)
                {
                    totalLikes = counts.LikeCount;
                    totalViews = counts.ViewCount;
                }
            }
            else
            {
                totalLikes = LiveStreamStore.AddLike(sId, Context.ConnectionId);
            }

            await Clients.Group($"Auction_{auctionId}").SendAsync("LikeCountUpdated", new { auctionId, likes = totalLikes });
            await Clients.Group($"Auction_{auctionId}").SendAsync("LiveLikeCountUpdated", new { auctionId, likes = totalLikes });
            await Clients.All.SendAsync("AuctionEngagementUpdated", new { auctionId, likeCount = totalLikes, viewCount = totalViews });
        }

        public async Task BroadcastStreamFrame(int auctionId, string frameData)
        {
            var payload = new { auctionId = auctionId.ToString(), frameData };
            await Clients.Group($"Auction_{auctionId}").SendAsync("ReceiveStreamFrame", payload);
            await Clients.Group($"room_{auctionId}").SendAsync("ReceiveStreamFrame", payload);
        }

        public async Task BroadcastAudioChunk(int auctionId, string audioData)
        {
            await Clients.OthersInGroup($"Auction_{auctionId}").SendAsync("ReceiveAudioChunk", new { auctionId, audioData });
            await Clients.OthersInGroup($"room_{auctionId}").SendAsync("ReceiveAudioChunk", new { auctionId, audioData });
        }

        public async Task SendReaction(int auctionId, string emoji)
        {
            var userId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "anonymous";
            var reactionObj = new
            {
                id = Guid.NewGuid().ToString(),
                auctionId,
                emoji,
                sender = userId,
                timestamp = DateTime.UtcNow.ToString("o")
            };
            await Clients.Group($"Auction_{auctionId}").SendAsync("ReceiveReaction", reactionObj);
            await Clients.Group($"room_{auctionId}").SendAsync("ReceiveReaction", reactionObj);
        }
    }
}
