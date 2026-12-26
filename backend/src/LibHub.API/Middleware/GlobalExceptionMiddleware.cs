using System.Text.Json;
using FluentValidation;
using LibHub.Domain.Common;
using LibHub.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Serilog.Context;

namespace LibHub.API.Middleware;

public sealed class GlobalExceptionMiddleware(
    RequestDelegate next,
    ILogger<GlobalExceptionMiddleware> logger,
    IHostEnvironment environment)
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public async Task InvokeAsync(HttpContext context)
    {
        var correlationId = context.Request.Headers["X-Correlation-ID"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(correlationId))
        {
            correlationId = Guid.NewGuid().ToString("N");
        }

        context.Response.Headers["X-Correlation-ID"] = correlationId;
        context.Response.Headers["X-Content-Type-Options"] = "nosniff";
        context.Response.Headers["X-Frame-Options"] = "DENY";

        using (LogContext.PushProperty("CorrelationId", correlationId))
        {
            try
            {
                await next(context);
            }
            catch (Exception ex)
            {
                await HandleExceptionAsync(context, ex, correlationId);
            }
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception, string correlationId)
    {
        ProblemDetails problem;
        string? errorCode = null;
        IDictionary<string, string[]>? validationErrors = null;

        switch (exception)
        {
            case ValidationException valEx:
                validationErrors = valEx.Errors
                    .GroupBy(e => string.IsNullOrWhiteSpace(e.PropertyName) ? "general" : ToCamelCase(e.PropertyName))
                    .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).Distinct().ToArray());

                problem = new ProblemDetails
                {
                    Status = StatusCodes.Status400BadRequest,
                    Title = "Dữ liệu đầu vào không hợp lệ",
                    Detail = valEx.Errors.FirstOrDefault()?.ErrorMessage ?? "Vui lòng kiểm tra lại thông tin nhập."
                };
                logger.LogWarning("Validation failed ({CorrelationId}): {Message}", correlationId, problem.Detail);
                break;

            case DomainRuleException ruleEx:
                errorCode = ruleEx.ErrorCode;
                problem = new ProblemDetails
                {
                    Status = ruleEx.StatusCode,
                    Title = "Vi phạm quy tắc nghiệp vụ",
                    Detail = ruleEx.Message
                };
                logger.LogWarning("Domain rule violation {ErrorCode} ({CorrelationId}): {Message}", errorCode, correlationId, ruleEx.Message);
                break;

            case ConflictException conflictEx:
                errorCode = conflictEx.ErrorCode;
                problem = new ProblemDetails
                {
                    Status = StatusCodes.Status409Conflict,
                    Title = "Xung đột dữ liệu",
                    Detail = conflictEx.Message
                };
                logger.LogWarning("Conflict {ErrorCode} ({CorrelationId}): {Message}", errorCode, correlationId, conflictEx.Message);
                break;

            case NotFoundException notFoundEx:
                problem = new ProblemDetails
                {
                    Status = StatusCodes.Status404NotFound,
                    Title = "Không tìm thấy tài nguyên",
                    Detail = notFoundEx.Message
                };
                logger.LogInformation("Resource not found ({CorrelationId}): {Message}", correlationId, notFoundEx.Message);
                break;

            case ForbiddenAccessException forbiddenEx:
                problem = new ProblemDetails
                {
                    Status = StatusCodes.Status403Forbidden,
                    Title = "Không có quyền truy cập",
                    Detail = forbiddenEx.Message
                };
                logger.LogWarning("Forbidden access ({CorrelationId}): {Message}", correlationId, forbiddenEx.Message);
                break;

            case UnauthorizedException unauthEx:
                problem = new ProblemDetails
                {
                    Status = StatusCodes.Status401Unauthorized,
                    Title = "Xác thực thất bại",
                    Detail = unauthEx.Message
                };
                logger.LogWarning("Unauthorized access ({CorrelationId}): {Message}", correlationId, unauthEx.Message);
                break;

            case DbUpdateConcurrencyException:
                problem = new ProblemDetails
                {
                    Status = StatusCodes.Status409Conflict,
                    Title = "Xung đột cập nhật đồng thời",
                    Detail = "Dữ liệu vừa được thay đổi bởi giao dịch khác. Vui lòng tải lại và thử lại."
                };
                logger.LogWarning("Concurrency conflict ({CorrelationId})", correlationId);
                break;

            default:
                problem = new ProblemDetails
                {
                    Status = StatusCodes.Status500InternalServerError,
                    Title = "Lỗi hệ thống nội bộ",
                    Detail = environment.IsDevelopment()
                        ? exception.Message
                        : "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại sau."
                };
                logger.LogError(exception, "Unhandled exception ({CorrelationId})", correlationId);
                break;
        }

        if (errorCode is not null)
        {
            problem.Extensions["errorCode"] = errorCode;
        }

        if (validationErrors is not null)
        {
            problem.Extensions["errors"] = validationErrors;
        }

        problem.Extensions["correlationId"] = correlationId;

        context.Response.StatusCode = problem.Status ?? StatusCodes.Status500InternalServerError;
        context.Response.ContentType = "application/problem+json";
        await context.Response.WriteAsync(JsonSerializer.Serialize(problem, JsonOptions));
    }

    private static string ToCamelCase(string value)
    {
        if (string.IsNullOrEmpty(value) || char.IsLower(value[0]))
        {
            return value;
        }

        return char.ToLowerInvariant(value[0]) + value[1..];
    }
}
