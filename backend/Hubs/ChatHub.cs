using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;
using System.Threading.Tasks;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System;

namespace Backend.Hubs
{
    public class ChatHub : Hub
    {
        public override async Task OnConnectedAsync()
        {
            var userId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!string.IsNullOrEmpty(userId))
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, $"User_{userId}");
            }
            await base.OnConnectedAsync();
        }

        public override async Task OnDisconnectedAsync(System.Exception? exception)
        {
            var userId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!string.IsNullOrEmpty(userId))
            {
                await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"User_{userId}");
            }

            var leftRooms = LiveStreamStore.RemoveConnectionFromAllRooms(Context.ConnectionId);
            foreach (var item in leftRooms)
            {
                if (int.TryParse(item.Key, out var aId))
                {
                    await Clients.Group($"Auction_{aId}").SendAsync("ViewerCountUpdated", new { auctionId = aId, viewerCount = item.Value });
                    await Clients.Group($"Auction_{aId}").SendAsync("ViewerCount", item.Value);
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

            int currentLikes = LiveStreamStore.GetLikes(sId);
            await Clients.Caller.SendAsync("LikeCountUpdated", new { auctionId, likes = currentLikes });
            await Clients.Caller.SendAsync("LiveLikeCountUpdated", new { auctionId, likes = currentLikes });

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
            var userId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? Context.ConnectionId;
            int totalLikes = LiveStreamStore.AddLike(sId, userId);

            await Clients.Group($"Auction_{auctionId}").SendAsync("LikeCountUpdated", new { auctionId, likes = totalLikes });
            await Clients.Group($"Auction_{auctionId}").SendAsync("LiveLikeCountUpdated", new { auctionId, likes = totalLikes });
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
