using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;
using Backend.Data;
using Backend.Hubs;
using Microsoft.Extensions.FileProviders;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();

// Configure MySQL DbContext
builder.Services.AddDbContext<AelamDbContext>(options =>
    options.UseMySql(builder.Configuration.GetConnectionString("DefaultConnection"),
    ServerVersion.AutoDetect(builder.Configuration.GetConnectionString("DefaultConnection"))));

// Register SMTP Mail Service
builder.Services.AddTransient<Backend.Services.SmtpService>();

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
            if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/chathub"))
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
    options.EnableDetailedErrors = true;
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
            ";
            context.Database.OpenConnection();
            command.ExecuteNonQuery();

            string[] columnQueries = new[]
            {
                "ALTER TABLE `UserProfiles` ADD COLUMN `IsPrivate` tinyint(1) NOT NULL DEFAULT 0;",
                "ALTER TABLE `UserProfiles` ADD COLUMN `EmailNotificationsEnabled` tinyint(1) NOT NULL DEFAULT 1;",
                "ALTER TABLE `UserProfiles` ADD COLUMN `UpiId` longtext CHARACTER SET utf8mb4 NULL;",
                "ALTER TABLE `UserProfiles` ADD COLUMN `QrCodeUrl` longtext CHARACTER SET utf8mb4 NULL;"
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

app.UseCors("AllowAll");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<ChatHub>("/chathub");
app.MapHub<LiveStreamHub>("/hubs/livestream");

app.Run();
