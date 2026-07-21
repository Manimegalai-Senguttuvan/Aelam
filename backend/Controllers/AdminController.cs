using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Backend.Data;
using Backend.Models;
using Backend.Hubs;

namespace Backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "admin")]
    public class AdminController : ControllerBase
    {
        private readonly AelamDbContext _context;
        private readonly IHubContext<ChatHub> _hubContext;

        public AdminController(AelamDbContext context, IHubContext<ChatHub> hubContext)
        {
            _context = context;
            _hubContext = hubContext;
        }

        [HttpPost("auctions/{id}/approve")]
        public async Task<IActionResult> Approve(int id)
        {
            var auction = await _context.Auctions.FindAsync(id);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            auction.Status = "live";
            _context.Entry(auction).State = EntityState.Modified;
            await _context.SaveChangesAsync();

            // Broadcast status change
            await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = id, status = "live" });

            return Ok(new { message = "Auction approved and is now live." });
        }

        [HttpPost("auctions/{id}/reject")]
        public async Task<IActionResult> Reject(int id)
        {
            var auction = await _context.Auctions.FindAsync(id);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            auction.Status = "rejected";
            _context.Entry(auction).State = EntityState.Modified;
            await _context.SaveChangesAsync();

            // Broadcast status change
            await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = id, status = "rejected" });

            return Ok(new { message = "Auction request rejected." });
        }

        [HttpPost("auctions/{id}/remove")]
        public async Task<IActionResult> Remove(int id)
        {
            var auction = await _context.Auctions.FindAsync(id);
            if (auction == null)
            {
                return NotFound(new { error = "Auction not found." });
            }

            auction.Status = "removed";
            _context.Entry(auction).State = EntityState.Modified;
            await _context.SaveChangesAsync();

            // Broadcast status change
            await _hubContext.Clients.All.SendAsync("AdminAction", new { auctionId = id, status = "removed" });

            return Ok(new { message = "Auction marked as removed/suspicious." });
        }
    }
}
