using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Backend.Data;
using Backend.Models;
using Backend.Hubs;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace Backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ChatController : ControllerBase
    {
        private readonly AelamDbContext _context;
        private readonly IHubContext<ChatHub> _hubContext;
        private readonly IConfiguration _configuration;

        public ChatController(AelamDbContext context, IHubContext<ChatHub> hubContext, IConfiguration configuration)
        {
            _context = context;
            _hubContext = hubContext;
            _configuration = configuration;
        }

        [HttpGet("xmpp-config")]
        public IActionResult GetXmppConfig()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var enabled = _configuration.GetValue<bool>("Xmpp:Enabled");
            var domain = _configuration["Xmpp:Domain"] ?? "aelam.local";
            var wsUrl = _configuration["Xmpp:WsUrl"] ?? "ws://localhost:5280/ws";
            var sharedSecret = _configuration["Xmpp:SharedSecret"]
                ?? _configuration["Jwt:Key"]
                ?? "AELAM_XMPP_DEV_SECRET";

            var username = $"user_{userId}";
            var jid = $"{username}@{domain}";
            var expiresAt = DateTimeOffset.UtcNow.AddHours(6).ToUnixTimeSeconds();
            var payload = $"{username}:{expiresAt}";

            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(sharedSecret));
            var sig = Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(payload)));

            return Ok(new
            {
                enabled,
                domain,
                wsUrl,
                username,
                jid,
                expiresAt,
                token = $"{expiresAt}.{sig}"
            });
        }

        public class SendMessageRequest
        {
            public int? ReceiverId { get; set; }
            public int? AuctionId { get; set; }
            public string? Text { get; set; }
            public string? PhotoData { get; set; } // Base64
            public string? AudioData { get; set; } // Base64
            public string? VideoData { get; set; } // Base64
        }

        [HttpGet("directory")]
        public async Task<IActionResult> GetUserDirectory([FromQuery] string? q)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var query = _context.Users
                .Where(u => u.Id != userId && u.IsVerified && u.Role != "admin");

            if (!string.IsNullOrWhiteSpace(q))
            {
                var lowerQ = q.Trim().ToLower();
                query = query.Where(u => u.Name.ToLower().Contains(lowerQ) || u.Email.ToLower().Contains(lowerQ));
            }

            var matchedUsers = await query
                .OrderBy(u => u.Name)
                .Take(30)
                .ToListAsync();

            var userIds = matchedUsers.Select(u => u.Id).ToList();
            var profiles = await _context.UserProfiles
                .Where(p => userIds.Contains(p.UserId))
                .ToDictionaryAsync(p => p.UserId);

            var users = matchedUsers.Select(u =>
            {
                profiles.TryGetValue(u.Id, out var prof);
                return new
                {
                    id = u.Id,
                    name = u.Name,
                    role = u.Role,
                    avatarUrl = prof?.AvatarUrl,
                    isPrivate = prof?.IsPrivate ?? false,
                    isVerified = prof?.IsVerified ?? u.IsVerified
                };
            });

            return Ok(new { users });
        }

        [HttpGet("sessions")]
        public async Task<IActionResult> GetChatSessions()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var allUserMessages = await _context.ChatMessages
                .Include(m => m.Sender)
                .Include(m => m.Receiver)
                .Include(m => m.Auction)
                .Where(m => m.SenderId == userId || m.ReceiverId == userId)
                .OrderByDescending(m => m.CreatedAt)
                .ToListAsync();

            var peerIds = allUserMessages
                .Select(m => m.SenderId == userId ? m.ReceiverId : m.SenderId)
                .Distinct()
                .ToList();

            var profiles = await _context.UserProfiles
                .Where(p => peerIds.Contains(p.UserId))
                .ToDictionaryAsync(p => p.UserId);

            var sessions = new List<object>();

            foreach (var peerId in peerIds)
            {
                var threadMessages = allUserMessages
                    .Where(m => (m.SenderId == userId && m.ReceiverId == peerId) ||
                                (m.SenderId == peerId && m.ReceiverId == userId))
                    .ToList();

                var lastMsg = threadMessages.FirstOrDefault();
                if (lastMsg == null) continue;

                var otherUser = lastMsg.SenderId == userId ? lastMsg.Receiver : lastMsg.Sender;
                if (otherUser == null)
                {
                    otherUser = await _context.Users.FindAsync(peerId);
                }
                if (otherUser == null) continue;

                profiles.TryGetValue(peerId, out var prof);
                var unreadCount = threadMessages.Count(m => m.SenderId == peerId && m.ReceiverId == userId && !m.IsRead);

                var latestAuctionMsg = threadMessages.FirstOrDefault(m => m.Auction != null);
                var ctxAuction = latestAuctionMsg?.Auction;

                sessions.Add(new
                {
                    id = $"chat_user_{peerId}",
                    auctionId = ctxAuction?.Id,
                    auctionTitle = ctxAuction?.Title ?? "Direct User Message",
                    auctionImageUrl = ctxAuction?.ImageUrl ?? "",
                    otherPartyId = peerId,
                    otherPartyName = otherUser.Name,
                    otherPartyAvatar = prof?.AvatarUrl,
                    otherPartyPhone = (prof == null || !prof.IsPrivate) ? otherUser.PhoneNumber : string.Empty,
                    lastMessageText = !string.IsNullOrEmpty(lastMsg.Text)
                        ? lastMsg.Text
                        : (lastMsg.FileUrl != null ? "[Photo]" : (lastMsg.AudioUrl != null ? "[Voice Message]" : (lastMsg.VideoUrl != null ? "[Video Message]" : ""))),
                    lastMessageTime = lastMsg.CreatedAt,
                    unreadCount,
                    isSeller = ctxAuction != null && ctxAuction.SellerId == userId
                });
            }

            return Ok(new { sessions });
        }

        [HttpGet("direct/{otherPartyId}")]
        public async Task<IActionResult> GetDirectMessages(int otherPartyId, [FromQuery] int? beforeId = null, [FromQuery] int limit = 100)
        {
            limit = Math.Clamp(limit, 1, 100);
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var otherUser = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == otherPartyId);
            if (otherUser == null)
            {
                return NotFound(new { error = "User not found." });
            }

            var unreadMessages = await _context.ChatMessages
                .Where(m => m.SenderId == otherPartyId && m.ReceiverId == userId && !m.IsRead)
                .ToListAsync();

            if (unreadMessages.Any())
            {
                foreach (var msg in unreadMessages)
                {
                    msg.IsRead = true;
                }
                await _context.SaveChangesAsync();
            }

            var query = _context.ChatMessages
                .AsNoTracking()
                .Include(m => m.Sender)
                .Include(m => m.Receiver)
                .Include(m => m.Auction)
                .Where(m => (m.SenderId == userId && m.ReceiverId == otherPartyId) ||
                            (m.SenderId == otherPartyId && m.ReceiverId == userId));

            if (beforeId.HasValue && beforeId.Value > 0)
            {
                query = query.Where(m => m.Id < beforeId.Value);
            }

            var pageDesc = await query
                .OrderByDescending(m => m.Id)
                .Take(limit)
                .Select(m => new
                {
                    id = m.Id,
                    auctionId = m.AuctionId,
                    auctionTitle = m.Auction != null ? m.Auction.Title : null,
                    senderId = m.SenderId,
                    senderName = m.Sender != null ? m.Sender.Name : "User",
                    receiverId = m.ReceiverId,
                    receiverName = m.Receiver != null ? m.Receiver.Name : "User",
                    text = m.Text,
                    fileUrl = m.FileUrl,
                    audioUrl = m.AudioUrl,
                    videoUrl = m.VideoUrl,
                    createdAt = m.CreatedAt,
                    isRead = m.IsRead
                })
                .ToListAsync();

            pageDesc.Reverse();

            return Ok(new
            {
                messages = pageDesc,
                hasMore = pageDesc.Count == limit,
                otherParty = new
                {
                    id = otherUser.Id,
                    name = otherUser.Name
                }
            });
        }

        [HttpGet("messages/{auctionId}")]
        public async Task<IActionResult> GetChatHistory(int auctionId, [FromQuery] int? otherPartyId)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            int targetOtherPartyId = otherPartyId ?? 0;

            if (targetOtherPartyId <= 0)
            {
                var auction = await _context.Auctions.FindAsync(auctionId);
                if (auction == null)
                {
                    return NotFound(new { error = "Auction not found." });
                }

                if (auction.SellerId == userId)
                {
                    return BadRequest(new { error = "Sellers must specify otherPartyId to fetch a specific bidder chat thread." });
                }
                targetOtherPartyId = auction.SellerId;
            }

            return await GetDirectMessages(targetOtherPartyId);
        }

        [EnableRateLimiting("chat")]
        [HttpPost("send")]
        public async Task<IActionResult> SendMessage([FromBody] SendMessageRequest request)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            int receiverId = request.ReceiverId ?? 0;
            Auction? auction = null;

            if (request.AuctionId.HasValue && request.AuctionId.Value > 0)
            {
                auction = await _context.Auctions.FindAsync(request.AuctionId.Value);
            }

            if (receiverId <= 0)
            {
                if (auction == null)
                {
                    return BadRequest(new { error = "Recipient user (receiverId) is required." });
                }

                if (auction.SellerId == userId)
                {
                    var lastBidderChat = await _context.ChatMessages
                        .Where(m => m.AuctionId == auction.Id && (m.SenderId == userId || m.ReceiverId == userId))
                        .OrderByDescending(m => m.CreatedAt)
                        .Select(m => m.SenderId == userId ? m.ReceiverId : m.SenderId)
                        .FirstOrDefaultAsync();

                    if (lastBidderChat == 0)
                    {
                        return BadRequest(new { error = "Please select a specific user to message." });
                    }
                    receiverId = lastBidderChat;
                }
                else
                {
                    receiverId = auction.SellerId;
                }
            }

            if (receiverId == userId)
            {
                return BadRequest(new { error = "You cannot send a direct message to yourself." });
            }

            var sender = await _context.Users.FindAsync(userId);
            var receiver = await _context.Users.FindAsync(receiverId);
            if (sender == null || receiver == null)
            {
                return NotFound(new { error = "Recipient user not found." });
            }

            if (request.Text != null && request.Text.Length > 2000)
            {
                return BadRequest(new { error = "Message cannot exceed 2000 characters." });
            }

            string? fileUrl = !string.IsNullOrEmpty(request.PhotoData) ? await SaveBase64File(request.PhotoData, "image") : null;
            string? audioUrl = !string.IsNullOrEmpty(request.AudioData) ? await SaveBase64File(request.AudioData, "audio") : null;
            string? videoUrl = !string.IsNullOrEmpty(request.VideoData) ? await SaveBase64File(request.VideoData, "video") : null;

            if (string.IsNullOrWhiteSpace(request.Text) && fileUrl == null && audioUrl == null && videoUrl == null)
            {
                return BadRequest(new { error = "Message text or attachment is required." });
            }

            var chatMessage = new ChatMessage
            {
                AuctionId = auction?.Id,
                SenderId = userId,
                ReceiverId = receiverId,
                Text = request.Text,
                FileUrl = fileUrl,
                AudioUrl = audioUrl,
                VideoUrl = videoUrl,
                CreatedAt = DateTime.UtcNow,
                IsRead = false
            };

            _context.ChatMessages.Add(chatMessage);

            var previewText = !string.IsNullOrWhiteSpace(chatMessage.Text)
                ? chatMessage.Text
                : (chatMessage.FileUrl != null ? "Sent a photo" : (chatMessage.AudioUrl != null ? "Sent a voice message" : "Sent a video"));

            var msgNotif = new Notification
            {
                UserId = receiverId,
                Type = "message",
                Title = $"💬 Message from {sender.Name}",
                Message = previewText.Length > 100 ? previewText[..100] + "..." : previewText,
                ActionUrl = $"chat:{userId}",
                CreatedAt = DateTime.UtcNow
            };
            _context.Notifications.Add(msgNotif);

            await _context.SaveChangesAsync();

            var messageDto = new
            {
                id = chatMessage.Id,
                auctionId = chatMessage.AuctionId,
                auctionTitle = auction?.Title ?? "Direct User Message",
                senderId = chatMessage.SenderId,
                senderName = sender.Name,
                receiverId = chatMessage.ReceiverId,
                receiverName = receiver.Name,
                text = chatMessage.Text,
                fileUrl = chatMessage.FileUrl,
                audioUrl = chatMessage.AudioUrl,
                videoUrl = chatMessage.VideoUrl,
                createdAt = chatMessage.CreatedAt,
                isRead = chatMessage.IsRead
            };

            await _hubContext.Clients.Group($"User_{receiverId}").SendAsync("ReceiveMessage", messageDto);
            await _hubContext.Clients.Group($"User_{userId}").SendAsync("ReceiveMessage", messageDto);
            await _hubContext.Clients.Group($"User_{receiverId}").SendAsync("ReceiveNotification", new
            {
                id = msgNotif.Id,
                type = msgNotif.Type,
                title = msgNotif.Title,
                message = msgNotif.Message,
                actionUrl = msgNotif.ActionUrl,
                senderId = userId,
                senderName = sender.Name,
                auctionId = chatMessage.AuctionId,
                createdAt = msgNotif.CreatedAt
            });

            return Ok(messageDto);
        }

        private static readonly HashSet<string> AllowedImageExts = new(StringComparer.OrdinalIgnoreCase) { "jpg", "jpeg", "png", "webp", "gif" };
        private static readonly HashSet<string> AllowedAudioExts = new(StringComparer.OrdinalIgnoreCase) { "webm", "ogg", "mp3", "wav", "m4a" };
        private static readonly HashSet<string> AllowedVideoExts = new(StringComparer.OrdinalIgnoreCase) { "mp4", "webm", "mov" };

        private async Task<string?> SaveBase64File(string base64Data, string fileType)
        {
            if (string.IsNullOrEmpty(base64Data)) return null;

            var regex = fileType == "image"
                ? @"^data:image/(?<ext>[a-zA-Z0-9]+);base64,(?<data>.+)$"
                : fileType == "audio"
                ? @"^data:audio/(?<ext>[a-zA-Z0-9]+);base64,(?<data>.+)$"
                : @"^data:video/(?<ext>[a-zA-Z0-9]+);base64,(?<data>.+)$";

            var match = Regex.Match(base64Data, regex);
            if (!match.Success) return null;

            var ext = match.Groups["ext"].Value.ToLowerInvariant();
            var allowed = fileType == "image" ? AllowedImageExts : fileType == "audio" ? AllowedAudioExts : AllowedVideoExts;
            if (!allowed.Contains(ext)) return null;

            if (ext == "jpeg") ext = "jpg";
            var data = match.Groups["data"].Value;

            int maxBytes = fileType == "image" ? 5 * 1024 * 1024 : fileType == "audio" ? 10 * 1024 * 1024 : 25 * 1024 * 1024;
            byte[] bytes;
            try
            {
                bytes = Convert.FromBase64String(data);
            }
            catch
            {
                return null;
            }
            if (bytes.Length == 0 || bytes.Length > maxBytes) return null;

            var filename = $"{DateTime.UtcNow.Ticks}_{Guid.NewGuid().ToString("N")[..8]}.{ext}";
            var folderPath = Path.Combine(Directory.GetCurrentDirectory(), "uploads");
            if (!Directory.Exists(folderPath)) Directory.CreateDirectory(folderPath);

            var filepath = Path.Combine(folderPath, filename);
            await System.IO.File.WriteAllBytesAsync(filepath, bytes);

            return $"/uploads/{filename}";
        }

        public class EditMessageRequest
        {
            public string Text { get; set; } = string.Empty;
        }

        [HttpPut("message/{id}")]
        public async Task<IActionResult> EditMessage(int id, [FromBody] EditMessageRequest request)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var message = await _context.ChatMessages.FindAsync(id);
            if (message == null)
            {
                return NotFound(new { error = "Message not found." });
            }

            if (message.SenderId != userId)
            {
                return Forbid();
            }

            message.Text = request.Text;
            _context.Entry(message).State = EntityState.Modified;
            await _context.SaveChangesAsync();

            var updateDto = new { messageId = id, text = request.Text };
            await _hubContext.Clients.Group($"User_{message.ReceiverId}").SendAsync("MessageEdited", updateDto);
            await _hubContext.Clients.Group($"User_{message.SenderId}").SendAsync("MessageEdited", updateDto);

            return Ok(new { message = "Message updated successfully.", messageId = id, text = request.Text });
        }

        [HttpDelete("message/{id}")]
        public async Task<IActionResult> DeleteMessage(int id)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var message = await _context.ChatMessages.FindAsync(id);
            if (message == null)
            {
                return NotFound(new { error = "Message not found." });
            }

            if (message.SenderId != userId)
            {
                return Forbid();
            }

            _context.ChatMessages.Remove(message);
            await _context.SaveChangesAsync();

            var deleteDto = new { messageId = id };
            await _hubContext.Clients.Group($"User_{message.ReceiverId}").SendAsync("MessageDeleted", deleteDto);
            await _hubContext.Clients.Group($"User_{message.SenderId}").SendAsync("MessageDeleted", deleteDto);

            return Ok(new { message = "Message deleted successfully.", messageId = id });
        }

        [HttpDelete("direct/{otherPartyId}")]
        public async Task<IActionResult> DeleteDirectChat(int otherPartyId)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var sessionMessages = await _context.ChatMessages
                .Where(m => (m.SenderId == userId && m.ReceiverId == otherPartyId) ||
                            (m.SenderId == otherPartyId && m.ReceiverId == userId))
                .ToListAsync();

            if (sessionMessages.Any())
            {
                _context.ChatMessages.RemoveRange(sessionMessages);
                await _context.SaveChangesAsync();
            }

            await _hubContext.Clients.Group($"User_{otherPartyId}").SendAsync("SessionCleared", new { otherPartyId = userId });
            await _hubContext.Clients.Group($"User_{userId}").SendAsync("SessionCleared", new { otherPartyId });

            return Ok(new { message = "Entire chat history cleared successfully." });
        }

        [HttpDelete("session/{auctionId}")]
        public async Task<IActionResult> DeleteWholeChat(int auctionId, [FromQuery] int? otherPartyId)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            int targetOtherPartyId = otherPartyId ?? 0;
            if (targetOtherPartyId <= 0)
            {
                var auction = await _context.Auctions.FindAsync(auctionId);
                if (auction == null)
                {
                    return NotFound(new { error = "Auction not found." });
                }

                if (auction.SellerId == userId)
                {
                    return BadRequest(new { error = "Sellers must specify otherPartyId to clear a specific chat session." });
                }
                targetOtherPartyId = auction.SellerId;
            }

            return await DeleteDirectChat(targetOtherPartyId);
        }
    }
}
