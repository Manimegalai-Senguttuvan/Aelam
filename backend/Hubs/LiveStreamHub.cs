using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Backend.Data;
using System.Collections.Concurrent;
using System.Threading.Tasks;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;

namespace Backend.Hubs
{
    public class LiveStreamHub : Hub
    {
        private static readonly ConcurrentDictionary<string, string> _streamers = new();
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly IHubContext<ChatHub> _chatHub;

        public LiveStreamHub(IServiceScopeFactory scopeFactory, IHubContext<ChatHub> chatHub)
        {
            _scopeFactory = scopeFactory;
            _chatHub = chatHub;
        }

        // Atomic 1-like-per-user action for live telecasts
        public async Task AddLiveLike(string auctionId)
        {
            var userIdStr = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            int totalLikes = 0;

            if (int.TryParse(auctionId, out int aId) && int.TryParse(userIdStr, out int uid))
            {
                using var scope = _scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AelamDbContext>();
                int inserted = await db.Database.ExecuteSqlInterpolatedAsync(
                    $"INSERT IGNORE INTO AuctionLikes (AuctionId, UserId, CreatedAt) VALUES ({aId}, {uid}, {DateTime.UtcNow})");
                if (inserted > 0)
                {
                    await db.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE Auctions SET LikeCount = LikeCount + 1 WHERE Id = {aId}");
                }
                var counts = await db.Auctions
                    .AsNoTracking()
                    .Where(a => a.Id == aId)
                    .Select(a => new { a.LikeCount, a.ViewCount })
                    .FirstOrDefaultAsync();
                if (counts != null)
                {
                    totalLikes = counts.LikeCount;
                    await _chatHub.Clients.All.SendAsync("AuctionEngagementUpdated", new { auctionId = aId, likeCount = totalLikes, viewCount = counts.ViewCount });
                }
            }
            else
            {
                totalLikes = LiveStreamStore.AddLike(auctionId, Context.ConnectionId);
            }

            await Clients.Group($"room_{auctionId}").SendAsync("LiveLikeCountUpdated", new { auctionId, likes = totalLikes });
            await Clients.Group($"room_{auctionId}").SendAsync("LikeCountUpdated", new { auctionId, likes = totalLikes });
        }

        // Viewer joins a room with atomic unique view increment
        public async Task JoinRoom(string auctionId)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"room_{auctionId}");
            await Groups.AddToGroupAsync(Context.ConnectionId, $"Auction_{auctionId}");

            int count = LiveStreamStore.AddViewer(auctionId, Context.ConnectionId);
            int currentLikes = 0;
            int totalViews = 0;

            if (int.TryParse(auctionId, out int aId))
            {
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
                        $"INSERT IGNORE INTO AuctionViews (AuctionId, UserId, ViewerKey, CreatedAt) VALUES ({aId}, {parsedUserId}, {viewerKey}, {DateTime.UtcNow})");
                    if (inserted > 0)
                    {
                        await db.Database.ExecuteSqlInterpolatedAsync(
                            $"UPDATE Auctions SET ViewCount = ViewCount + 1 WHERE Id = {aId}");
                    }

                    var counts = await db.Auctions
                        .AsNoTracking()
                        .Where(a => a.Id == aId)
                        .Select(a => new { a.ViewCount, a.LikeCount })
                        .FirstOrDefaultAsync();
                    if (counts != null)
                    {
                        totalViews = counts.ViewCount;
                        currentLikes = counts.LikeCount;
                        await _chatHub.Clients.All.SendAsync("AuctionEngagementUpdated", new { auctionId = aId, viewerCount = count, viewCount = totalViews, likeCount = currentLikes });
                    }
                }
                catch
                {
                    currentLikes = LiveStreamStore.GetLikes(auctionId);
                }
            }

            await Clients.Caller.SendAsync("LiveLikeCountUpdated", new { auctionId, likes = currentLikes });
            await Clients.Caller.SendAsync("LikeCountUpdated", new { auctionId, likes = currentLikes });

            List<object> history = LiveStreamStore.GetCommentHistory(auctionId);
            await Clients.Caller.SendAsync("CommentHistory", new { auctionId, comments = history });

            if (_streamers.TryGetValue(auctionId, out var streamerId))
            {
                await Clients.Client(streamerId).SendAsync("ViewerJoined", Context.ConnectionId, auctionId);
            }

            await Clients.Group($"room_{auctionId}").SendAsync("ViewerCount", count);
            await Clients.Group($"room_{auctionId}").SendAsync("ViewerCountUpdated", new { auctionId, viewerCount = count });
        }

        public async Task LeaveRoom(string auctionId)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"room_{auctionId}");
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"Auction_{auctionId}");
            int count = LiveStreamStore.RemoveViewer(auctionId, Context.ConnectionId);
            await Clients.Group($"room_{auctionId}").SendAsync("ViewerCount", count);
            await Clients.Group($"room_{auctionId}").SendAsync("ViewerCountUpdated", new { auctionId, viewerCount = count });
            if (int.TryParse(auctionId, out int aId))
            {
                await _chatHub.Clients.All.SendAsync("AuctionEngagementUpdated", new { auctionId = aId, viewerCount = count });
            }
        }

        public async Task StartStream(string auctionId)
        {
            _streamers[auctionId] = Context.ConnectionId;
            await Groups.AddToGroupAsync(Context.ConnectionId, $"room_{auctionId}");
            await Groups.AddToGroupAsync(Context.ConnectionId, $"Auction_{auctionId}");
        }

        public async Task SendOffer(string viewerConnectionId, string sdpOffer, string auctionId)
        {
            await Clients.Client(viewerConnectionId).SendAsync("ReceiveOffer", sdpOffer, Context.ConnectionId, auctionId);
        }

        public async Task SendAnswer(string streamerConnectionId, string sdpAnswer)
        {
            await Clients.Client(streamerConnectionId).SendAsync("ReceiveAnswer", sdpAnswer, Context.ConnectionId);
        }

        public async Task SendIceCandidate(string targetConnectionId, string candidate, string sdpMid, int sdpMLineIndex)
        {
            await Clients.Client(targetConnectionId).SendAsync("ReceiveIceCandidate", candidate, sdpMid, sdpMLineIndex, Context.ConnectionId);
        }

        public async Task BroadcastStreamFrame(string auctionId, string frameData)
        {
            var payload = new { auctionId, frameData };
            await Clients.Group($"room_{auctionId}").SendAsync("ReceiveStreamFrame", payload);
            await Clients.Group($"Auction_{auctionId}").SendAsync("ReceiveStreamFrame", payload);
        }

        public async Task BroadcastAudioChunk(string auctionId, string audioData)
        {
            await Clients.OthersInGroup($"room_{auctionId}").SendAsync("ReceiveAudioChunk", new { auctionId, audioData });
            await Clients.OthersInGroup($"Auction_{auctionId}").SendAsync("ReceiveAudioChunk", new { auctionId, audioData });
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            foreach (var kv in _streamers)
            {
                if (kv.Value == Context.ConnectionId)
                {
                    _streamers.TryRemove(kv.Key, out _);
                    await Clients.Group($"room_{kv.Key}").SendAsync("StreamEnded", kv.Key);
                }
            }

            var leftRooms = LiveStreamStore.RemoveConnectionFromAllRooms(Context.ConnectionId);
            foreach (var item in leftRooms)
            {
                await Clients.Group($"room_{item.Key}").SendAsync("ViewerCount", item.Value);
                await Clients.Group($"room_{item.Key}").SendAsync("ViewerCountUpdated", new { auctionId = item.Key, viewerCount = item.Value });
                if (int.TryParse(item.Key, out int aId))
                {
                    await _chatHub.Clients.All.SendAsync("AuctionEngagementUpdated", new { auctionId = aId, viewerCount = item.Value });
                }
            }

            await base.OnDisconnectedAsync(exception);
        }
    }
}
