using System.Diagnostics;
using LibHub.Application.Common.Interfaces;
using MediatR;
using Microsoft.Extensions.Logging;

namespace LibHub.Application.Common.Behaviors;

public sealed class LoggingBehavior<TRequest, TResponse>(
    ILogger<LoggingBehavior<TRequest, TResponse>> logger,
    ICurrentUserService currentUserService)
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : notnull
{
    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        var requestName = typeof(TRequest).Name;
        var userId = currentUserService.UserId?.ToString() ?? "Anonymous";
        var sw = Stopwatch.StartNew();

        logger.LogInformation("Handling {RequestName} for User {UserId}", requestName, userId);

        var response = await next(cancellationToken);

        sw.Stop();
        logger.LogInformation("Handled {RequestName} in {ElapsedMs}ms", requestName, sw.ElapsedMilliseconds);

        return response;
    }
}
