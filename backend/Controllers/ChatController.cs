using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Backend.Data;
using Backend.Models;
using Backend.Hubs;
using System.Security.Claims;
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

        public ChatController(AelamDbContext context, IHubContext<ChatHub> hubContext)
        {
            _context = context;
            _hubContext = hubContext;
        }

        public class SendMessageRequest
        {
            public int AuctionId { get; set; }
            public string? Text { get; set; }
            public string? PhotoData { get; set; } // Base64
            public string? AudioData { get; set; } // Base64
            public string? VideoData { get; set; } // Base64
        }

        [HttpGet("sessions")]
        public async Task<IActionResult> GetChatSessions()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            // Fetch all auctions where the current user is the seller
            // OR where the current user has sent/received any message
            var sellerAuctionIds = await _context.Auctions
                .Where(a => a.SellerId == userId)
                .Select(a => a.Id)
                .ToListAsync();

            var messagedAuctionIds = await _context.ChatMessages
                .Where(m => m.SenderId == userId || m.ReceiverId == userId)
                .Select(m => m.AuctionId)
                .Distinct()
                .ToListAsync();

            var allAuctionIds = sellerAuctionIds.Union(messagedAuctionIds).Distinct().ToList();

            var chatAuctions = await _context.Auctions
                .Include(a => a.Seller)
                .Where(a => allAuctionIds.Contains(a.Id))
                .ToListAsync();

            var sessions = new List<object>();

            foreach (var a in chatAuctions)
            {
                bool isSeller = a.SellerId == userId;

                // For sellers, there can be multiple chat threads (one for each bidder who messaged them).
                // Let's identify the bidders who have exchanged messages with the seller for this auction.
                if (isSeller)
                {
                    var activeBidders = await _context.ChatMessages
                        .Where(m => m.AuctionId == a.Id && m.SenderId != userId)
                        .Select(m => m.SenderId)
                        .Union(
                            _context.ChatMessages
                            .Where(m => m.AuctionId == a.Id && m.ReceiverId != userId)
                            .Select(m => m.ReceiverId)
                        )
                        .Distinct()
                        .ToListAsync();

                    // If no one has messaged yet, there is no active chat session display for the seller
                    foreach (var bidderId in activeBidders)
                    {
                        var bidder = await _context.Users.FindAsync(bidderId);
                        if (bidder == null) continue;

                        var lastMsg = await _context.ChatMessages
                            .Where(m => m.AuctionId == a.Id && ((m.SenderId == userId && m.ReceiverId == bidderId) || (m.SenderId == bidderId && m.ReceiverId == userId)))
                            .OrderByDescending(m => m.CreatedAt)
                            .FirstOrDefaultAsync();

                        var unreadCount = await _context.ChatMessages
                            .CountAsync(m => m.AuctionId == a.Id && m.SenderId == bidderId && m.ReceiverId == userId && !m.IsRead);

                        sessions.Add(new
                        {
                            auctionId = a.Id,
                            auctionTitle = a.Title,
                            auctionImageUrl = a.ImageUrl,
                            otherPartyId = bidderId,
                            otherPartyName = bidder.Name,
                            otherPartyPhone = bidder.PhoneNumber,
                            lastMessageText = lastMsg?.Text ?? (lastMsg?.FileUrl != null ? "[Photo]" : (lastMsg?.AudioUrl != null ? "[Voice Message]" : (lastMsg?.VideoUrl != null ? "[Video Message]" : "No messages yet"))),
                            lastMessageTime = lastMsg?.CreatedAt ?? a.CreatedAt,
                            unreadCount = unreadCount,
                            isSeller = true
                        });
                    }
                }
                else
                {
                    // For bidders, they only chat with the seller
                    var lastMsg = await _context.ChatMessages
                        .Where(m => m.AuctionId == a.Id && (m.SenderId == userId || m.ReceiverId == userId))
                        .OrderByDescending(m => m.CreatedAt)
                        .FirstOrDefaultAsync();

                    var unreadCount = await _context.ChatMessages
                        .CountAsync(m => m.AuctionId == a.Id && m.SenderId == a.SellerId && m.ReceiverId == userId && !m.IsRead);

                    sessions.Add(new
                    {
                        auctionId = a.Id,
                        auctionTitle = a.Title,
                        auctionImageUrl = a.ImageUrl,
                        otherPartyId = a.SellerId,
                        otherPartyName = a.Seller?.Name ?? "Seller",
                        otherPartyPhone = a.Seller?.PhoneNumber ?? string.Empty,
                        lastMessageText = lastMsg?.Text ?? (lastMsg?.FileUrl != null ? "[Photo]" : (lastMsg?.AudioUrl != null ? "[Voice Message]" : (lastMsg?.VideoUrl != null ? "[Video Message]" : "No messages yet"))),
                        lastMessageTime = lastMsg?.CreatedAt ?? a.CreatedAt,
                        unreadCount = unreadCount,
                        isSeller = false
                    });
                }
            }

            return Ok(new { sessions = sessions.OrderByDescending(s => ((dynamic)s).lastMessageTime) });
        }

        [HttpGet("messages/{auctionId}")]
        public async Task<IActionResult> GetChatHistory(int auctionId, [FromQuery] int? otherPartyId)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var auction = await _context.Auctions.FindAsync(auctionId);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            bool isSeller = auction.SellerId == userId;
            int targetOtherPartyId = 0;

            if (isSeller)
            {
                if (otherPartyId == null || otherPartyId.Value <= 0)
                {
                    return BadRequest(new { error = "Sellers must specify otherPartyId to fetch a specific bidder chat thread." });
                }
                targetOtherPartyId = otherPartyId.Value;
            }
            else
            {
                targetOtherPartyId = auction.SellerId;
            }

            // Mark incoming messages as read from this specific sender
            var unreadMessages = await _context.ChatMessages
                .Where(m => m.AuctionId == auctionId && m.SenderId == targetOtherPartyId && m.ReceiverId == userId && !m.IsRead)
                .ToListAsync();

            if (unreadMessages.Any())
            {
                foreach (var msg in unreadMessages)
                {
                    msg.IsRead = true;
                }
                await _context.SaveChangesAsync();
            }

            // Fetch messages in this specific channel
            var messages = await _context.ChatMessages
                .Where(m => m.AuctionId == auctionId &&
                           ((m.SenderId == userId && m.ReceiverId == targetOtherPartyId) ||
                            (m.SenderId == targetOtherPartyId && m.ReceiverId == userId)))
                .OrderBy(m => m.CreatedAt)
                .Select(m => new
                {
                    id = m.Id,
                    auctionId = m.AuctionId,
                    senderId = m.SenderId,
                    receiverId = m.ReceiverId,
                    text = m.Text,
                    fileUrl = m.FileUrl,
                    audioUrl = m.AudioUrl,
                    videoUrl = m.VideoUrl,
                    createdAt = m.CreatedAt,
                    isRead = m.IsRead
                })
                .ToListAsync();

            return Ok(new { messages });
        }

        [HttpPost("send")]
        public async Task<IActionResult> SendMessage([FromBody] SendMessageRequest request)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var auction = await _context.Auctions.FindAsync(request.AuctionId);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            bool isSeller = auction.SellerId == userId;
            int receiverId = 0;

            if (isSeller)
            {
                // When seller sends, we need to know which bidder thread they are in.
                // We determine this by finding the most recent message receiver, or checking recent thread logs.
                // Actually, let's find the active messages. If not found, look at the database.
                // To keep it simple, we require that the seller can only reply to a thread.
                // Let's fetch the last message receiver in this auction from this seller.
                // But a cleaner way is mapping receiverId from active threads.
                // Let's look up who the seller is chatting with. We will fetch it from the database ChatMessages for this seller:
                var lastBidderChat = await _context.ChatMessages
                    .Where(m => m.AuctionId == request.AuctionId && (m.SenderId == userId || m.ReceiverId == userId))
                    .OrderByDescending(m => m.CreatedAt)
                    .Select(m => m.SenderId == userId ? m.ReceiverId : m.SenderId)
                    .FirstOrDefaultAsync();

                if (lastBidderChat == 0)
                {
                    return BadRequest(new { error = "Seller cannot start a chat. Bidders must initiate the message." });
                }
                receiverId = lastBidderChat;
            }
            else
            {
                receiverId = auction.SellerId;
            }

            string? fileUrl = null;
            if (!string.IsNullOrEmpty(request.PhotoData))
            {
                fileUrl = await SaveBase64File(request.PhotoData, "image");
            }

            string? audioUrl = null;
            if (!string.IsNullOrEmpty(request.AudioData))
            {
                audioUrl = await SaveBase64File(request.AudioData, "audio");
            }

            string? videoUrl = null;
            if (!string.IsNullOrEmpty(request.VideoData))
            {
                videoUrl = await SaveBase64File(request.VideoData, "video");
            }

            var chatMessage = new ChatMessage
            {
                AuctionId = request.AuctionId,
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
            await _context.SaveChangesAsync();

            var messageDto = new
            {
                id = chatMessage.Id,
                auctionId = chatMessage.AuctionId,
                senderId = chatMessage.SenderId,
                receiverId = chatMessage.ReceiverId,
                text = chatMessage.Text,
                fileUrl = chatMessage.FileUrl,
                audioUrl = chatMessage.AudioUrl,
                videoUrl = chatMessage.VideoUrl,
                createdAt = chatMessage.CreatedAt,
                isRead = chatMessage.IsRead,
                senderName = User.FindFirst(ClaimTypes.Name)?.Value ?? "User"
            };

            // Broadcast message via SignalR to both recipient and sender User Groups
            await _hubContext.Clients.Group($"User_{receiverId}").SendAsync("ReceiveMessage", messageDto);
            await _hubContext.Clients.Group($"User_{userId}").SendAsync("ReceiveMessage", messageDto);

            return Ok(messageDto);
        }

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

            var ext = match.Groups["ext"].Value;
            if (ext == "jpeg") ext = "jpg";
            var data = match.Groups["data"].Value;
            var bytes = Convert.FromBase64String(data);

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

        [HttpDelete("session/{auctionId}")]
        public async Task<IActionResult> DeleteWholeChat(int auctionId, [FromQuery] int? otherPartyId)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var auction = await _context.Auctions.FindAsync(auctionId);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            int targetOtherPartyId = 0;
            if (auction.SellerId == userId)
            {
                if (otherPartyId == null || otherPartyId.Value <= 0)
                {
                    return BadRequest(new { error = "Sellers must specify otherPartyId to clear a specific chat session." });
                }
                targetOtherPartyId = otherPartyId.Value;
            }
            else
            {
                targetOtherPartyId = auction.SellerId;
            }

            var sessionMessages = await _context.ChatMessages
                .Where(m => m.AuctionId == auctionId &&
                           ((m.SenderId == userId && m.ReceiverId == targetOtherPartyId) ||
                            (m.SenderId == targetOtherPartyId && m.ReceiverId == userId)))
                .ToListAsync();

            if (sessionMessages.Any())
            {
                _context.ChatMessages.RemoveRange(sessionMessages);
                await _context.SaveChangesAsync();
            }

            var clearDto = new { auctionId = auctionId, otherPartyId = targetOtherPartyId };
            await _hubContext.Clients.Group($"User_{targetOtherPartyId}").SendAsync("SessionCleared", new { auctionId = auctionId, otherPartyId = userId });
            await _hubContext.Clients.Group($"User_{userId}").SendAsync("SessionCleared", clearDto);

            return Ok(new { message = "Entire chat history cleared successfully." });
        }
    }
}
