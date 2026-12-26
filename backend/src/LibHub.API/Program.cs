using System.Text.Json.Serialization;
using LibHub.API.Extensions;
using LibHub.API.Middleware;
using LibHub.API.Services;
using LibHub.Application;
using LibHub.Application.Common.Interfaces;
using LibHub.Infrastructure;
using LibHub.Infrastructure.Persistence;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

DotEnvLoader.LoadGeminiApiKey(builder.Environment.ContentRootPath);
builder.Configuration.AddEnvironmentVariables();

builder.Host.UseSerilog((context, services, configuration) =>
{
    configuration
        .ReadFrom.Configuration(context.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext()
        .WriteTo.Console(outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] {CorrelationId} {Message:lj}{NewLine}{Exception}");
});

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

builder.Services.AddSwaggerDocumentation();
builder.Services.AddLibHubRateLimiting();
builder.Services.AddLibHubCors(builder.Configuration);

var app = builder.Build();

app.UseMiddleware<GlobalExceptionMiddleware>();
app.UseMiddleware<SecurityHeadersMiddleware>();

if (app.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("Swagger:Enabled"))
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "LibHub API v1");
        c.RoutePrefix = "swagger";
    });
}

app.UseCors("LibHubCors");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "Healthy", service = "LibHub.API", utcNow = DateTime.UtcNow }));

if (!app.Environment.IsEnvironment("Testing"))
{
    await DataSeeder.SeedAsync(app.Services);
}

app.Run();

public partial class Program { }
