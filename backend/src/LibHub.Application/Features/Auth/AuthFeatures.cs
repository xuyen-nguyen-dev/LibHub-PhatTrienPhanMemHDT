using FluentValidation;
using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Common;
using MediatR;

namespace LibHub.Application.Features.Auth;

public sealed record LoginCommand(string Username, string Password) : IRequest<AuthResponseDto>;

public sealed class LoginCommandValidator : AbstractValidator<LoginCommand>
{
    public LoginCommandValidator()
    {
        RuleFor(x => x.Username).NotEmpty().MinimumLength(3);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(6);
    }
}

public sealed class LoginCommandHandler(IIdentityService identityService)
    : IRequestHandler<LoginCommand, AuthResponseDto>
{
    public Task<AuthResponseDto> Handle(LoginCommand request, CancellationToken cancellationToken) =>
        identityService.LoginAsync(request.Username, request.Password, cancellationToken);
}

public sealed record RegisterCommand(
    string Username,
    string FullName,
    string Email,
    string StudentCode,
    string ClassName,
    string Phone,
    string Password) : IRequest<AuthResponseDto>;

public sealed class RegisterCommandValidator : AbstractValidator<RegisterCommand>
{
    public RegisterCommandValidator()
    {
        RuleFor(x => x.Username).NotEmpty().MinimumLength(3).MaximumLength(50);
        RuleFor(x => x.FullName).NotEmpty().MinimumLength(2).MaximumLength(120);
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.StudentCode).NotEmpty().MinimumLength(3).MaximumLength(20);
        RuleFor(x => x.ClassName).NotEmpty().MinimumLength(2).MaximumLength(50);
        RuleFor(x => x.Phone).NotEmpty().MinimumLength(9).MaximumLength(15);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(6);
    }
}

public sealed class RegisterCommandHandler(IIdentityService identityService)
    : IRequestHandler<RegisterCommand, AuthResponseDto>
{
    public Task<AuthResponseDto> Handle(RegisterCommand request, CancellationToken cancellationToken) =>
        identityService.RegisterReaderAsync(
            new RegisterReaderUserRequest(
                request.Username,
                request.FullName,
                request.Email,
                request.StudentCode,
                request.ClassName,
                request.Phone,
                request.Password),
            cancellationToken);
}

public sealed record RefreshTokenCommand(string AccessToken, string RefreshToken) : IRequest<AuthResponseDto>;

public sealed class RefreshTokenCommandValidator : AbstractValidator<RefreshTokenCommand>
{
    public RefreshTokenCommandValidator()
    {
        RuleFor(x => x.RefreshToken).NotEmpty();
    }
}

public sealed class RefreshTokenCommandHandler(IIdentityService identityService)
    : IRequestHandler<RefreshTokenCommand, AuthResponseDto>
{
    public Task<AuthResponseDto> Handle(RefreshTokenCommand request, CancellationToken cancellationToken) =>
        identityService.RefreshTokenAsync(request.AccessToken ?? string.Empty, request.RefreshToken, cancellationToken);
}

public sealed record ChangePasswordCommand(string CurrentPassword, string NewPassword) : IRequest;

public sealed class ChangePasswordCommandValidator : AbstractValidator<ChangePasswordCommand>
{
    public ChangePasswordCommandValidator()
    {
        RuleFor(x => x.CurrentPassword).NotEmpty().MinimumLength(6);
        RuleFor(x => x.NewPassword).NotEmpty().MinimumLength(6);
    }
}

public sealed class ChangePasswordCommandHandler(
    IIdentityService identityService,
    ICurrentUserService currentUserService)
    : IRequestHandler<ChangePasswordCommand>
{
    public async Task Handle(ChangePasswordCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUserService.UserId ?? throw new ForbiddenAccessException();
        await identityService.ChangePasswordAsync(userId, request.CurrentPassword, request.NewPassword, cancellationToken);
    }
}
