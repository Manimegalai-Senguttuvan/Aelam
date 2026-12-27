using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;
using Backend.Data;
using Backend.Hubs;
using Microsoft.Extensions.FileProviders;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

// Enforce sane request body size cap (30 MB) to mitigate upload DoS attacks
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 30 * 1024 * 1024;
});

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<Backend.Services.RedisCacheService>();
builder.Services.AddHttpClient<Backend.Services.LlmService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
});
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
});

// Built-in Rate Limiting to protect auth, bidding, and chat at high scale
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(httpContext =>
    {
        var key = httpContext.User.Identity?.Name
            ?? httpContext.Connection.RemoteIpAddress?.ToString()
            ?? "anonymous";
        return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 180,
            Window = TimeSpan.FromMinutes(1),
            QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
            QueueLimit = 20
        });
    });

    options.AddFixedWindowLimiter("auth", opt =>
    {
        opt.PermitLimit = 15;
        opt.Window = TimeSpan.FromMinutes(1);
        opt.QueueLimit = 0;
    });

    options.AddFixedWindowLimiter("chat", opt =>
    {
        opt.PermitLimit = 60;
        opt.Window = TimeSpan.FromMinutes(1);
        opt.QueueLimit = 5;
    });

    options.AddFixedWindowLimiter("bid", opt =>
    {
        opt.PermitLimit = 30;
        opt.Window = TimeSpan.FromSeconds(10);
        opt.QueueLimit = 10;
    });
});

// Configure pooled MySQL DbContext for high-concurrency throughput
var connString = builder.Configuration.GetConnectionString("DefaultConnection");
builder.Services.AddDbContextPool<AelamDbContext>(options =>
    options.UseMySql(connString, ServerVersion.AutoDetect(connString)), poolSize: 256);

// Register SMTP Mail Service & Background Auction Expiry Worker
builder.Services.AddTransient<Backend.Services.SmtpService>();
builder.Services.AddHostedService<Backend.Services.AuctionExpiryService>();

// Configure JWT Authentication
var jwtKey = builder.Configuration["Jwt:Key"] ?? "AELAM_SUPER_SECRET_KEY_FOR_JWT_AUTHENTICATION_2026";
var keyBytes = Encoding.UTF8.GetBytes(jwtKey);
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "AelamApi",
        ValidAudience = builder.Configuration["Jwt:Audience"] ?? "AelamClient",
        IssuerSigningKey = new SymmetricSecurityKey(keyBytes)
    };

    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var accessToken = context.Request.Query["access_token"];
            var path = context.HttpContext.Request.Path;
            if (!string.IsNullOrEmpty(accessToken) &&
                (path.StartsWithSegments("/chathub") || path.StartsWithSegments("/hubs/livestream")))
            {
                context.Token = accessToken;
            }
            return Task.CompletedTask;
        }
    };
});

// Configure CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.SetIsOriginAllowed(_ => true)
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials();
    });
});

// Configure SignalR
builder.Services.AddSignalR(options =>
{
    options.EnableDetailedErrors = builder.Environment.IsDevelopment();
    options.MaximumReceiveMessageSize = 10 * 1024 * 1024; // 10 MB limit for live video stream frames
});

// Configure Swagger
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "AELAM API", Version = "v1" });

    var securityScheme = new OpenApiSecurityScheme
    {
        Name = "JWT Authentication",
        Description = "Enter your JWT token in the text box below (do not prefix with 'Bearer ')",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Reference = new OpenApiReference
        {
            Id = JwtBearerDefaults.AuthenticationScheme,
            Type = ReferenceType.SecurityScheme
        }
    };

    c.AddSecurityDefinition(securityScheme.Reference.Id, securityScheme);
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        { securityScheme, Array.Empty<string>() }
    });
});

var app = builder.Build();

// Configure HTTP request pipeline
if (app.Environment.IsDevelopment() || true)
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "AELAM API v1");
    });
}

// Create uploads folder if it doesn't exist
var uploadsPath = Path.Combine(app.Environment.ContentRootPath, "uploads");
if (!Directory.Exists(uploadsPath))
{
    Directory.CreateDirectory(uploadsPath);
}

// Dynamically create Transactions table if it doesn't exist
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<AelamDbContext>();
    try
    {
        context.Database.EnsureCreated();
        using (var command = context.Database.GetDbConnection().CreateCommand())
        {
            command.CommandText = @"
                CREATE TABLE IF NOT EXISTS `UserProfiles` (
                    `Id` int NOT NULL AUTO_INCREMENT,
                    `UserId` int NOT NULL,
                    `Bio` longtext CHARACTER SET utf8mb4 NULL,
                    `AvatarUrl` longtext CHARACTER SET utf8mb4 NULL,
                    `CoverUrl` longtext CHARACTER SET utf8mb4 NULL,
                    `Location` longtext CHARACTER SET utf8mb4 NULL,
                    `Website` longtext CHARACTER SET utf8mb4 NULL,
                    `Rating` double NOT NULL DEFAULT 5.0,
                    `ReviewCount` int NOT NULL DEFAULT 0,
                    `IsVerified` tinyint(1) NOT NULL DEFAULT 0,
                    `IsPrivate` tinyint(1) NOT NULL DEFAULT 0,
                    `UpiId` longtext CHARACTER SET utf8mb4 NULL,
                    `QrCodeUrl` longtext CHARACTER SET utf8mb4 NULL,
                    `CreatedAt` datetime(6) NOT NULL,
                    `UpdatedAt` datetime(6) NULL,
                    CONSTRAINT `PK_UserProfiles` PRIMARY KEY (`Id`),
                    CONSTRAINT `FK_UserProfiles_Users_UserId` FOREIGN KEY (`UserId`) REFERENCES `Users` (`Id`) ON DELETE CASCADE
                ) CHARACTER SET=utf8mb4;

                CREATE TABLE IF NOT EXISTS `Transactions` (
                    `Id` int NOT NULL AUTO_INCREMENT,
                    `AuctionId` int NOT NULL,
                    `BuyerId` int NOT NULL,
                    `SellerId` int NOT NULL,
                    `Amount` decimal(65,30) NOT NULL,
                    `PaymentMethod` longtext CHARACTER SET utf8mb4 NOT NULL,
                    `Status` longtext CHARACTER SET utf8mb4 NOT NULL,
                    `RazorpayOrderId` longtext CHARACTER SET utf8mb4 NULL,
                    `RazorpayPaymentId` longtext CHARACTER SET utf8mb4 NULL,
                    `ReceiptUrl` longtext CHARACTER SET utf8mb4 NULL,
                    `InvoiceUrl` longtext CHARACTER SET utf8mb4 NULL,
                    `CreatedAt` datetime(6) NOT NULL,
                    `CompletedAt` datetime(6) NULL,
                    CONSTRAINT `PK_Transactions` PRIMARY KEY (`Id`),
                    CONSTRAINT `FK_Transactions_Auctions_AuctionId` FOREIGN KEY (`AuctionId`) REFERENCES `Auctions` (`Id`) ON DELETE CASCADE,
                    CONSTRAINT `FK_Transactions_Users_BuyerId` FOREIGN KEY (`BuyerId`) REFERENCES `Users` (`Id`) ON DELETE CASCADE,
                    CONSTRAINT `FK_Transactions_Users_SellerId` FOREIGN KEY (`SellerId`) REFERENCES `Users` (`Id`) ON DELETE CASCADE
                ) CHARACTER SET=utf8mb4;

                CREATE TABLE IF NOT EXISTS `AuctionLikes` (
                    `Id` int NOT NULL AUTO_INCREMENT,
                    `AuctionId` int NOT NULL,
                    `UserId` int NOT NULL,
                    `CreatedAt` datetime(6) NOT NULL,
                    CONSTRAINT `PK_AuctionLikes` PRIMARY KEY (`Id`),
                    UNIQUE KEY `IX_AuctionLikes_AuctionId_UserId` (`AuctionId`, `UserId`),
                    CONSTRAINT `FK_AuctionLikes_Auctions_AuctionId` FOREIGN KEY (`AuctionId`) REFERENCES `Auctions` (`Id`) ON DELETE CASCADE,
                    CONSTRAINT `FK_AuctionLikes_Users_UserId` FOREIGN KEY (`UserId`) REFERENCES `Users` (`Id`) ON DELETE CASCADE
                ) CHARACTER SET=utf8mb4;

                CREATE TABLE IF NOT EXISTS `AuctionViews` (
                    `Id` int NOT NULL AUTO_INCREMENT,
                    `AuctionId` int NOT NULL,
                    `UserId` int NULL,
                    `ViewerKey` varchar(255) CHARACTER SET utf8mb4 NOT NULL,
                    `CreatedAt` datetime(6) NOT NULL,
                    CONSTRAINT `PK_AuctionViews` PRIMARY KEY (`Id`),
                    UNIQUE KEY `IX_AuctionViews_AuctionId_ViewerKey` (`AuctionId`, `ViewerKey`),
                    CONSTRAINT `FK_AuctionViews_Auctions_AuctionId` FOREIGN KEY (`AuctionId`) REFERENCES `Auctions` (`Id`) ON DELETE CASCADE,
                    CONSTRAINT `FK_AuctionViews_Users_UserId` FOREIGN KEY (`UserId`) REFERENCES `Users` (`Id`) ON DELETE SET NULL
                ) CHARACTER SET=utf8mb4;
            ";
            context.Database.OpenConnection();
            command.ExecuteNonQuery();

            string[] columnQueries = new[]
            {
                "ALTER TABLE `UserProfiles` ADD COLUMN `IsPrivate` tinyint(1) NOT NULL DEFAULT 0;",
                "ALTER TABLE `UserProfiles` ADD COLUMN `EmailNotificationsEnabled` tinyint(1) NOT NULL DEFAULT 1;",
                "ALTER TABLE `UserProfiles` ADD COLUMN `UpiId` longtext CHARACTER SET utf8mb4 NULL;",
                "ALTER TABLE `UserProfiles` ADD COLUMN `QrCodeUrl` longtext CHARACTER SET utf8mb4 NULL;",
                "ALTER TABLE `Auctions` ADD COLUMN `BidCount` int NOT NULL DEFAULT 0;",
                "ALTER TABLE `Auctions` ADD COLUMN `ViewCount` int NOT NULL DEFAULT 0;",
                "ALTER TABLE `Auctions` ADD COLUMN `LikeCount` int NOT NULL DEFAULT 0;",
                "ALTER TABLE `ChatMessages` MODIFY COLUMN `AuctionId` int NULL;",
                "ALTER TABLE `Notifications` ADD COLUMN `ActionUrl` longtext CHARACTER SET utf8mb4 NULL;",
                "ALTER TABLE `Reviews` CHANGE COLUMN `TargetUserId` `SellerId` int NOT NULL;",
                "ALTER TABLE `Reviews` CHANGE COLUMN `AuthorUserId` `ReviewerId` int NOT NULL;",
                "ALTER TABLE `Reviews` ADD COLUMN `AuctionId` int NULL;",
                "CREATE INDEX `IX_Auctions_Status_CreatedAt` ON `Auctions` (`Status`(32), `CreatedAt`);",
                "CREATE INDEX `IX_Auctions_Status_EndTime` ON `Auctions` (`Status`(32), `EndTime`);",
                "CREATE INDEX `IX_Auctions_SellerId_Status` ON `Auctions` (`SellerId`, `Status`(32));",
                "CREATE INDEX `IX_Bids_AuctionId_Amount` ON `Bids` (`AuctionId`, `Amount`);",
                "CREATE INDEX `IX_Bids_AuctionId_CreatedAt` ON `Bids` (`AuctionId`, `CreatedAt`);",
                "CREATE INDEX `IX_ChatMessages_Sender_Receiver_Created` ON `ChatMessages` (`SenderId`, `ReceiverId`, `CreatedAt`);",
                "CREATE INDEX `IX_ChatMessages_Receiver_IsRead` ON `ChatMessages` (`ReceiverId`, `IsRead`);",
                "CREATE INDEX `IX_Notifications_UserId_IsRead_Created` ON `Notifications` (`UserId`, `IsRead`, `CreatedAt`);",
                "CREATE INDEX `IX_Users_IsVerified_Role` ON `Users` (`IsVerified`, `Role`(32));"
            };

            foreach (var q in columnQueries)
            {
                try
                {
                    command.CommandText = q;
                    command.ExecuteNonQuery();
                }
                catch { }
            }
        }
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Error verifying/creating database tables: {ex.Message}");
    }

}

// Serve uploads folder as static files
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploadsPath),
    RequestPath = "/uploads"
});

// Security headers middleware
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    context.Response.Headers["Permissions-Policy"] = "geolocation=(self), camera=(self), microphone=(self)";
    if (context.Request.IsHttps)
    {
        context.Response.Headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
    }
    await next();
});

app.UseResponseCompression();
app.UseCors("AllowAll");
app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<ChatHub>("/chathub");
app.MapHub<LiveStreamHub>("/hubs/livestream");

app.Run();
