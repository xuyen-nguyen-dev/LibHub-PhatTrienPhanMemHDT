using FluentValidation;
using LibHub.Application.Common.Interfaces;
using MediatR;

namespace LibHub.Application.Features.Settings;

public sealed record GetSettingsQuery : IRequest<SystemSettingsDto>;

public sealed class GetSettingsQueryHandler(ISystemSettingsProvider settingsProvider)
    : IRequestHandler<GetSettingsQuery, SystemSettingsDto>
{
    public Task<SystemSettingsDto> Handle(GetSettingsQuery request, CancellationToken cancellationToken) =>
        settingsProvider.GetSettingsAsync(cancellationToken);
}

public sealed record UpdateSettingsCommand(
    int MaxBooksPerReader,
    int DefaultLoanDays,
    int MaxRenewals,
    decimal FinePerDay,
    double LostFineFactor,
    double DamagedFineFactor,
    int QrTtlSeconds,
    int ReservationHoldHours) : IRequest<SystemSettingsDto>;

public sealed class UpdateSettingsCommandValidator : AbstractValidator<UpdateSettingsCommand>
{
    public UpdateSettingsCommandValidator()
    {
        RuleFor(x => x.MaxBooksPerReader).InclusiveBetween(1, 20);
        RuleFor(x => x.DefaultLoanDays).InclusiveBetween(1, 60);
        RuleFor(x => x.MaxRenewals).InclusiveBetween(0, 5);
        RuleFor(x => x.FinePerDay).GreaterThanOrEqualTo(0);
        RuleFor(x => x.LostFineFactor).InclusiveBetween(0.5, 3.0);
        RuleFor(x => x.DamagedFineFactor).InclusiveBetween(0.1, 2.0);
        RuleFor(x => x.QrTtlSeconds).InclusiveBetween(15, 120);
        RuleFor(x => x.ReservationHoldHours).InclusiveBetween(6, 168);
    }
}

public sealed class UpdateSettingsCommandHandler(ISystemSettingsProvider settingsProvider)
    : IRequestHandler<UpdateSettingsCommand, SystemSettingsDto>
{
    public Task<SystemSettingsDto> Handle(UpdateSettingsCommand request, CancellationToken cancellationToken) =>
        settingsProvider.UpdateSettingsAsync(
            new SystemSettingsDto(
                request.MaxBooksPerReader,
                request.DefaultLoanDays,
                request.MaxRenewals,
                request.FinePerDay,
                request.LostFineFactor,
                request.DamagedFineFactor,
                request.QrTtlSeconds,
                request.ReservationHoldHours),
            cancellationToken);
}

public sealed record GetStaffUsersQuery : IRequest<IReadOnlyList<StaffUserDto>>;

public sealed class GetStaffUsersQueryHandler(IIdentityService identityService)
    : IRequestHandler<GetStaffUsersQuery, IReadOnlyList<StaffUserDto>>
{
    public Task<IReadOnlyList<StaffUserDto>> Handle(GetStaffUsersQuery request, CancellationToken cancellationToken) =>
        identityService.GetStaffUsersAsync(cancellationToken);
}

public sealed record CreateStaffUserCommand(
    string Username,
    string FullName,
    string Email,
    string Role,
    string Password) : IRequest<StaffUserDto>;

public sealed class CreateStaffUserCommandValidator : AbstractValidator<CreateStaffUserCommand>
{
    public CreateStaffUserCommandValidator()
    {
        RuleFor(x => x.Username).NotEmpty().MinimumLength(3).MaximumLength(50);
        RuleFor(x => x.FullName).NotEmpty().MinimumLength(2).MaximumLength(120);
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Role).NotEmpty().Must(r => r is "Admin" or "Librarian")
            .WithMessage("Vai trò nhân sự phải là Admin hoặc Librarian.");
        RuleFor(x => x.Password).NotEmpty().MinimumLength(6);
    }
}

public sealed class CreateStaffUserCommandHandler(IIdentityService identityService)
    : IRequestHandler<CreateStaffUserCommand, StaffUserDto>
{
    public Task<StaffUserDto> Handle(CreateStaffUserCommand request, CancellationToken cancellationToken) =>
        identityService.CreateStaffUserAsync(
            new CreateStaffUserRequest(
                request.Username,
                request.FullName,
                request.Email,
                request.Role,
                request.Password),
            cancellationToken);
}

public sealed record ToggleStaffActiveCommand(Guid UserId) : IRequest<StaffUserDto>;

public sealed class ToggleStaffActiveCommandHandler(IIdentityService identityService)
    : IRequestHandler<ToggleStaffActiveCommand, StaffUserDto>
{
    public Task<StaffUserDto> Handle(ToggleStaffActiveCommand request, CancellationToken cancellationToken) =>
        identityService.ToggleStaffActiveAsync(request.UserId, cancellationToken);
}
