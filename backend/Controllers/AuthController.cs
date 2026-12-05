using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Backend.Data;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;

namespace Backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly AelamDbContext _context;
        private readonly IConfiguration _configuration;
        private readonly PasswordHasher<User> _passwordHasher;
        private readonly SmtpService _smtpService;

        public AuthController(AelamDbContext context, IConfiguration configuration, SmtpService smtpService)
        {
            _context = context;
            _configuration = configuration;
            _passwordHasher = new PasswordHasher<User>();
            _smtpService = smtpService;
        }

        public class RegisterRequest
        {
            public string Name { get; set; } = string.Empty;
            public string Email { get; set; } = string.Empty;
            public string PhoneNumber { get; set; } = string.Empty;
            public string Password { get; set; } = string.Empty;
            public bool AllowEmailNotifications { get; set; } = true;
        }

        public class LoginRequest
        {
            public string Email { get; set; } = string.Empty;
            public string Password { get; set; } = string.Empty;
        }

        public class ForgotPasswordRequest
        {
            public string Email { get; set; } = string.Empty;
        }

        public class ChangePasswordRequest
        {
            public string CurrentPassword { get; set; } = string.Empty;
            public string NewPassword { get; set; } = string.Empty;
        }

        public class VerifyOtpRequest
        {
            public string Email { get; set; } = string.Empty;
            public string Code { get; set; } = string.Empty;
        }

        public class ResendOtpRequest
        {
            public string Email { get; set; } = string.Empty;
        }

        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password) || string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.PhoneNumber))
            {
                return BadRequest(new { error = "All fields (Name, Email, Phone Number, Password) are required." });
            }

            if (request.Password.Length < 6)
            {
                return BadRequest(new { error = "Password must be at least 6 characters long." });
            }

            var emailLower = request.Email.Trim().ToLower();
            if (await _context.Users.AnyAsync(u => u.Email == emailLower))
            {
                return Conflict(new { error = "Email is already registered." });
            }

            var user = new User
            {
                Name = request.Name.Trim(),
                Email = emailLower,
                PhoneNumber = request.PhoneNumber.Trim(),
                Role = "user", // Standard registered users can act as both Seller and Bidder
                IsVerified = false // Needs verification
            };

            user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            var profile = new UserProfile
            {
                UserId = user.Id,
                EmailNotificationsEnabled = request.AllowEmailNotifications
            };
            _context.UserProfiles.Add(profile);

            // Generate 6-digit OTP
            var otpCode = new Random().Next(100000, 999999).ToString();
            var otpRecord = new OtpCode
            {
                Email = emailLower,
                Code = otpCode,
                Expiry = DateTime.UtcNow.AddMinutes(10),
                IsUsed = false
            };
            _context.OtpCodes.Add(otpRecord);

            await _context.SaveChangesAsync();

            // Send SMTP mail in background or await it
            var emailSent = await _smtpService.SendOtpEmailAsync(emailLower, otpCode);

            return Ok(new
            {
                message = "Registration successful! An OTP code has been sent to your email. Please verify to activate your account.",
                email = emailLower,
                emailSentViaSmtp = emailSent
            });
        }

        [HttpPost("verify-otp")]
        public async Task<IActionResult> VerifyOtp([FromBody] VerifyOtpRequest request)
        {
            var emailLower = request.Email.Trim().ToLower();
            var code = request.Code.Trim();

            var otp = await _context.OtpCodes
                .Where(o => o.Email == emailLower && o.Code == code && !o.IsUsed && o.Expiry > DateTime.UtcNow)
                .OrderByDescending(o => o.Expiry)
                .FirstOrDefaultAsync();

            if (otp == null)
            {
                return BadRequest(new { error = "Invalid or expired OTP code." });
            }

            otp.IsUsed = true;
            _context.Entry(otp).State = EntityState.Modified;

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == emailLower);
            if (user != null)
            {
                user.IsVerified = true;
                _context.Entry(user).State = EntityState.Modified;
            }

            await _context.SaveChangesAsync();

            return Ok(new { message = "Email verified successfully! You can now log in." });
        }

        [HttpPost("resend-otp")]
        public async Task<IActionResult> ResendOtp([FromBody] ResendOtpRequest request)
        {
            var emailLower = request.Email.Trim().ToLower();
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == emailLower);
            if (user == null)
            {
                return NotFound(new { error = "User not found." });
            }

            if (user.IsVerified)
            {
                return BadRequest(new { error = "This email is already verified." });
            }

            // Invalidate older OTPs for this email
            var oldOtps = await _context.OtpCodes.Where(o => o.Email == emailLower && !o.IsUsed).ToListAsync();
            foreach (var old in oldOtps)
            {
                old.IsUsed = true;
            }

            // Generate new OTP
            var otpCode = new Random().Next(100000, 999999).ToString();
            var otpRecord = new OtpCode
            {
                Email = emailLower,
                Code = otpCode,
                Expiry = DateTime.UtcNow.AddMinutes(10),
                IsUsed = false
            };
            _context.OtpCodes.Add(otpRecord);
            await _context.SaveChangesAsync();

            var emailSent = await _smtpService.SendOtpEmailAsync(emailLower, otpCode);

            return Ok(new
            {
                message = "A new verification OTP has been sent.",
                email = emailLower,
                emailSentViaSmtp = emailSent
            });
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            var emailLower = request.Email.Trim().ToLower();
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == emailLower);
            if (user == null)
            {
                return Unauthorized(new { error = "Invalid email or password." });
            }

            var verificationResult = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
            if (verificationResult == PasswordVerificationResult.Failed)
            {
                return Unauthorized(new { error = "Invalid email or password." });
            }

            // Enforce email verification check!
            if (!user.IsVerified)
            {
                // Auto resend OTP so they get a fresh one if they try to login unverified
                var otpCode = new Random().Next(100000, 999999).ToString();
                var otpRecord = new OtpCode
                {
                    Email = emailLower,
                    Code = otpCode,
                    Expiry = DateTime.UtcNow.AddMinutes(10),
                    IsUsed = false
                };
                _context.OtpCodes.Add(otpRecord);
                await _context.SaveChangesAsync();
                await _smtpService.SendOtpEmailAsync(emailLower, otpCode);

                return BadRequest(new { error = "Your account is not verified yet. A new verification OTP has been sent to your email.", unverified = true });
            }

            var token = GenerateJwtToken(user);

            return Ok(new
            {
                token,
                user = new
                {
                    id = user.Id,
                    name = user.Name,
                    email = user.Email,
                    phoneNumber = user.PhoneNumber,
                    role = user.Role
                }
            });
        }

        [HttpPost("forgot-password")]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request)
        {
            var emailLower = request.Email.Trim().ToLower();
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == emailLower);
            if (user == null)
            {
                return NotFound(new { error = "User with this email was not found." });
            }

            // Generate a secure, unique password
            var newPassword = GenerateRandomPassword();
            user.PasswordHash = _passwordHasher.HashPassword(user, newPassword);

            _context.Entry(user).State = EntityState.Modified;
            
            var log = new PasswordChangeLog
            {
                UserId = user.Id,
                ChangedAt = DateTime.UtcNow,
                ActionType = "Password Recovered via Email Reset",
                IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1"
            };
            _context.PasswordChangeLogs.Add(log);

            await _context.SaveChangesAsync();

            // Send password to registered email
            string subject = "AELAM - Password Recovery Service";
            string body = $"Hello {user.Name},\n\nA password reset request was initiated for your operator account.\n\nYour new unique password is: {newPassword}\n\nPlease use this temporary password to sign in and immediately update your credentials in your dashboard settings.\n\nBest regards,\nAELAM Trading Floor Team";
            
            await _smtpService.SendEmailAsync(user.Email, subject, body);

            return Ok(new
            {
                message = "A new unique password has been dispatched to your registered email address."
            });
        }

        [Authorize]
        [HttpPost("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "User identity not found." });
            }

            var user = await _context.Users.FindAsync(userId);
            if (user == null)
            {
                return NotFound(new { error = "User not found." });
            }

            var verificationResult = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword);
            if (verificationResult == PasswordVerificationResult.Failed)
            {
                return BadRequest(new { error = "Current password is incorrect." });
            }

            if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 6)
            {
                return BadRequest(new { error = "New password must be at least 6 characters long." });
            }

            user.PasswordHash = _passwordHasher.HashPassword(user, request.NewPassword);
            _context.Entry(user).State = EntityState.Modified;

            var log = new PasswordChangeLog
            {
                UserId = user.Id,
                ChangedAt = DateTime.UtcNow,
                ActionType = "Password Updated via Settings",
                IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1"
            };
            _context.PasswordChangeLogs.Add(log);

            await _context.SaveChangesAsync();

            return Ok(new { message = "Password updated successfully." });
        }

        [Authorize]
        [HttpGet("password-history")]
        public async Task<IActionResult> GetPasswordHistory()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not logged in." });
            }

            var history = await _context.PasswordChangeLogs
                .Where(l => l.UserId == userId)
                .OrderByDescending(l => l.ChangedAt)
                .Select(l => new {
                    id = l.Id,
                    changedAt = l.ChangedAt,
                    actionType = l.ActionType,
                    ipAddress = l.IpAddress
                })
                .ToListAsync();

            return Ok(new { history });
        }

        [Authorize]
        [HttpGet("me")]
        public async Task<IActionResult> Me()
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not logged in." });
            }

            var user = await _context.Users.FindAsync(userId);
            if (user == null)
            {
                return NotFound(new { error = "User not found." });
            }

            return Ok(new
            {
                user = new
                {
                    id = user.Id,
                    name = user.Name,
                    email = user.Email,
                    phoneNumber = user.PhoneNumber,
                    role = user.Role
                }
            });
        }

        private string GenerateJwtToken(User user)
        {
            var jwtKey = _configuration["Jwt:Key"] ?? "AELAM_SUPER_SECRET_KEY_FOR_JWT_AUTHENTICATION_2026";
            var keyBytes = Encoding.UTF8.GetBytes(jwtKey);
            var tokenHandler = new JwtSecurityTokenHandler();

            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Email, user.Email),
                new Claim(ClaimTypes.Name, user.Name),
                new Claim(ClaimTypes.Role, user.Role)
            };

            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(claims),
                Expires = DateTime.UtcNow.AddDays(7),
                Issuer = _configuration["Jwt:Issuer"] ?? "AelamApi",
                Audience = _configuration["Jwt:Audience"] ?? "AelamClient",
                SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(keyBytes), SecurityAlgorithms.HmacSha256Signature)
            };

            var token = tokenHandler.CreateToken(tokenDescriptor);
            return tokenHandler.WriteToken(token);
        }

        private string GenerateRandomPassword()
        {
            const string chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890!@#$";
            var random = new Random();
            var result = new StringBuilder();
            // Generate 10 random characters
            for (int i = 0; i < 10; i++)
            {
                result.Append(chars[random.Next(chars.Length)]);
            }
            return result.ToString();
        }

        public class EditProfileRequest
        {
            public string Name { get; set; } = string.Empty;
            public string PhoneNumber { get; set; } = string.Empty;
            public string Password { get; set; } = string.Empty;
        }

        [Authorize]
        [HttpPost("edit-profile")]
        public async Task<IActionResult> EditProfile([FromBody] EditProfileRequest request)
        {
            var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdString) || !int.TryParse(userIdString, out int userId))
            {
                return Unauthorized(new { error = "Not authorized." });
            }

            var user = await _context.Users.FindAsync(userId);
            if (user == null)
            {
                return NotFound(new { error = "User not found." });
            }

            var verificationResult = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
            if (verificationResult == PasswordVerificationResult.Failed)
            {
                return BadRequest(new { error = "Password verification failed. Incorrect password." });
            }

            if (string.IsNullOrWhiteSpace(request.Name))
            {
                return BadRequest(new { error = "Name cannot be empty." });
            }

            user.Name = request.Name.Trim();
            user.PhoneNumber = request.PhoneNumber.Trim();

            _context.Entry(user).State = EntityState.Modified;
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Profile updated successfully.",
                user = new
                {
                    id = user.Id,
                    name = user.Name,
                    email = user.Email,
                    phoneNumber = user.PhoneNumber,
                    role = user.Role
                }
            });
        }
    }
}
