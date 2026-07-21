using System;
using System.IO;
using System.Net;
using System.Net.Mail;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Backend.Services
{
    public class SmtpService
    {
        private readonly IConfiguration _config;
        private readonly ILogger<SmtpService> _logger;

        public SmtpService(IConfiguration config, ILogger<SmtpService> logger)
        {
            _config = config;
            _logger = logger;
        }

        public async Task<bool> SendOtpEmailAsync(string toEmail, string otpCode)
        {
            var host = _config["Smtp:Host"] ?? "smtp.gmail.com";
            var portString = _config["Smtp:Port"] ?? "587";
            int.TryParse(portString, out int port);
            var from = _config["Smtp:FromEmail"] ?? "manimegalaisenguttuvan1009@gmail.com";
            var username = _config["Smtp:Username"] ?? "manimegalaisenguttuvan1009@gmail.com";
            var password = _config["Smtp:Password"] ?? "";

            // Logger message for convenience
            var logMessage = $"[OTP EMAIL] Verification code for {toEmail} is: {otpCode} (Generated at {DateTime.UtcNow} UTC)\n";
            
            // Append to local dev mailbox file for backup and local developer testing
            try
            {
                var mailboxPath = Path.Combine(Directory.GetCurrentDirectory(), "dev-mailbox.txt");
                await File.AppendAllTextAsync(mailboxPath, logMessage);
                _logger.LogInformation($"OTP logged to dev-mailbox.txt: {otpCode}");
            }
            catch (Exception ex)
            {
                _logger.LogError($"Failed to write OTP to dev-mailbox.txt: {ex.Message}");
            }

            // Check if password has been configured. If it's the placeholder, fallback to dev logging only.
            if (string.IsNullOrEmpty(password) || password == "YOUR_GMAIL_APP_PASSWORD")
            {
                _logger.LogWarning("SMTP Password not configured. Falling back to local logging. Check dev-mailbox.txt in project root for your OTP code!");
                return false;
            }

            try
            {
                using var client = new SmtpClient(host, port)
                {
                    Credentials = new NetworkCredential(username, password),
                    EnableSsl = true,
                    Timeout = 15000 // 15 seconds
                };

                using var mail = new MailMessage(from, toEmail)
                {
                    Subject = "AELAM Real-Time Auctions - Email Verification",
                    Body = $@"Hello,

Welcome to AELAM Real-Time Auctions!

Your verification code is: {otpCode}

This OTP is valid for 10 minutes. If you did not register for an AELAM account, please ignore this email.

Happy bidding!
The AELAM Auction Floor",
                    IsBodyHtml = false
                };

                await client.SendMailAsync(mail);
                _logger.LogInformation($"Real-time OTP email successfully sent to {toEmail} via SMTP.");
                return true;
            }
            catch (Exception ex)
            {
                _logger.LogError($"SMTP Mail delivery failure to {toEmail}: {ex.Message}");
                // Log detailed inner exception if present
                if (ex.InnerException != null)
                {
                    _logger.LogError($"Inner Exception: {ex.InnerException.Message}");
                }
                return false;
            }
        }

        public async Task<bool> SendEmailAsync(string toEmail, string subject, string body)
        {
            var host = _config["Smtp:Host"] ?? "smtp.gmail.com";
            var portString = _config["Smtp:Port"] ?? "587";
            int.TryParse(portString, out int port);
            var from = _config["Smtp:FromEmail"] ?? "manimegalaisenguttuvan1009@gmail.com";
            var username = _config["Smtp:Username"] ?? "manimegalaisenguttuvan1009@gmail.com";
            var password = _config["Smtp:Password"] ?? "";

            // Logger message for convenience
            var logMessage = $"[EMAIL SENT] To: {toEmail}\nSubject: {subject}\nBody:\n{body}\n(Sent at {DateTime.UtcNow} UTC)\n----------------------------------------\n";
            
            // Append to local dev mailbox file for backup and local developer testing
            try
            {
                var mailboxPath = Path.Combine(Directory.GetCurrentDirectory(), "dev-mailbox.txt");
                await File.AppendAllTextAsync(mailboxPath, logMessage);
                _logger.LogInformation($"Email logged to dev-mailbox.txt: {subject}");
            }
            catch (Exception ex)
            {
                _logger.LogError($"Failed to write email to dev-mailbox.txt: {ex.Message}");
            }

            // Check if password has been configured
            if (string.IsNullOrEmpty(password) || password == "YOUR_GMAIL_APP_PASSWORD")
            {
                _logger.LogWarning("SMTP Password not configured. Falling back to local logging. Check dev-mailbox.txt in project root for email contents!");
                return false;
            }

            try
            {
                using var client = new SmtpClient(host, port)
                {
                    Credentials = new NetworkCredential(username, password),
                    EnableSsl = true,
                    Timeout = 15000 // 15 seconds
                };

                using var mail = new MailMessage(from, toEmail)
                {
                    Subject = subject,
                    Body = body,
                    IsBodyHtml = false
                };

                await client.SendMailAsync(mail);
                _logger.LogInformation($"Email successfully sent to {toEmail} via SMTP.");
                return true;
            }
            catch (Exception ex)
            {
                _logger.LogError($"SMTP Mail delivery failure to {toEmail}: {ex.Message}");
                if (ex.InnerException != null)
                {
                    _logger.LogError($"Inner Exception: {ex.InnerException.Message}");
                }
                return false;
            }
        }
    }
}
