using Microsoft.AspNetCore.SignalR;
using System.Collections.Concurrent;
using System.Threading.Tasks;
using System;
using System.Collections.Generic;

namespace Backend.Hubs
{
    public class LiveStreamHub : Hub
    {
        // Maps auctionId -> streamerId connectionId
        private static readonly ConcurrentDictionary<string, string> _streamers = new();

        // Unique 1-like-per-user action for live telecasts
        public async Task AddLiveLike(string auctionId)
        {
            var userId = Context.User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? Context.ConnectionId;
            int totalLikes = LiveStreamStore.AddLike(auctionId, userId);

            await Clients.Group($"room_{auctionId}").SendAsync("LiveLikeCountUpdated", new { auctionId, likes = totalLikes });
            await Clients.Group($"room_{auctionId}").SendAsync("LikeCountUpdated", new { auctionId, likes = totalLikes });
        }

        // Viewer joins a room
        public async Task JoinRoom(string auctionId)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"room_{auctionId}");
            await Groups.AddToGroupAsync(Context.ConnectionId, $"Auction_{auctionId}");
            
            // Track viewer uniquely by ConnectionId
            int count = LiveStreamStore.AddViewer(auctionId, Context.ConnectionId);

            // Send initial counts & comments to joining caller
            int currentLikes = LiveStreamStore.GetLikes(auctionId);
            await Clients.Caller.SendAsync("LiveLikeCountUpdated", new { auctionId, likes = currentLikes });
            await Clients.Caller.SendAsync("LikeCountUpdated", new { auctionId, likes = currentLikes });

            List<object> history = LiveStreamStore.GetCommentHistory(auctionId);
            await Clients.Caller.SendAsync("CommentHistory", new { auctionId, comments = history });

            // Notify the streamer to send WebRTC offer to this new viewer if active
            if (_streamers.TryGetValue(auctionId, out var streamerId))
            {
                await Clients.Client(streamerId).SendAsync("ViewerJoined", Context.ConnectionId, auctionId);
            }

            // Broadcast updated viewer count to group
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
        }

        // Streamer starts broadcasting
        public async Task StartStream(string auctionId)
        {
            _streamers[auctionId] = Context.ConnectionId;
            await Groups.AddToGroupAsync(Context.ConnectionId, $"room_{auctionId}");
            await Groups.AddToGroupAsync(Context.ConnectionId, $"Auction_{auctionId}");
        }

        // Streamer sends WebRTC offer to a specific viewer
        public async Task SendOffer(string viewerConnectionId, string sdpOffer, string auctionId)
        {
            await Clients.Client(viewerConnectionId).SendAsync("ReceiveOffer", sdpOffer, Context.ConnectionId, auctionId);
        }

        // Viewer sends WebRTC answer back to the streamer
        public async Task SendAnswer(string streamerConnectionId, string sdpAnswer)
        {
            await Clients.Client(streamerConnectionId).SendAsync("ReceiveAnswer", sdpAnswer, Context.ConnectionId);
        }

        // Exchange ICE candidates
        public async Task SendIceCandidate(string targetConnectionId, string candidate, string sdpMid, int sdpMLineIndex)
        {
            await Clients.Client(targetConnectionId).SendAsync("ReceiveIceCandidate", candidate, sdpMid, sdpMLineIndex, Context.ConnectionId);
        }

        // SignalR video frame broadcast fallback
        public async Task BroadcastStreamFrame(string auctionId, string frameData)
        {
            var payload = new { auctionId, frameData };
            await Clients.Group($"room_{auctionId}").SendAsync("ReceiveStreamFrame", payload);
            await Clients.Group($"Auction_{auctionId}").SendAsync("ReceiveStreamFrame", payload);
        }

        // SignalR audio chunk broadcast fallback
        public async Task BroadcastAudioChunk(string auctionId, string audioData)
        {
            await Clients.OthersInGroup($"room_{auctionId}").SendAsync("ReceiveAudioChunk", new { auctionId, audioData });
            await Clients.OthersInGroup($"Auction_{auctionId}").SendAsync("ReceiveAudioChunk", new { auctionId, audioData });
        }

        // Handle disconnection
        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            // Remove from streamers if was streaming
            foreach (var kv in _streamers)
            {
                if (kv.Value == Context.ConnectionId)
                {
                    _streamers.TryRemove(kv.Key, out _);
                    await Clients.Group($"room_{kv.Key}").SendAsync("StreamEnded", kv.Key);
                }
            }

            // Remove from viewers
            var leftRooms = LiveStreamStore.RemoveConnectionFromAllRooms(Context.ConnectionId);
            foreach (var item in leftRooms)
            {
                await Clients.Group($"room_{item.Key}").SendAsync("ViewerCount", item.Value);
                await Clients.Group($"room_{item.Key}").SendAsync("ViewerCountUpdated", new { auctionId = item.Key, viewerCount = item.Value });
            }

            await base.OnDisconnectedAsync(exception);
        }
    }
}
