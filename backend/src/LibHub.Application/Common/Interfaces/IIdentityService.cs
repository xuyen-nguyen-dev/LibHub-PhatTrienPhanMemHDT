namespace LibHub.Application.Common.Interfaces;

public sealed record AuthUserDto(
    string Id,
    string Username,
    string FullName,
    string Email,
    string Role,
    IReadOnlyList<string> Permissions,
    string? ReaderId = null,
    string? CardNumber = null);

public sealed record AuthResponseDto(
    string AccessToken,
    string RefreshToken,
    int ExpiresIn,
    AuthUserDto User);

public sealed record StaffUserDto(
    string Id,
    string Username,
    string FullName,
    string Email,
    string Role,
    bool IsActive);

public sealed record RegisterReaderUserRequest(
    string Username,
    string FullName,
    string Email,
    string StudentCode,
    string ClassName,
    string Phone,
    string Password);

public sealed record CreateStaffUserRequest(
    string Username,
    string FullName,
    string Email,
    string Role,
    string Password);

public sealed record CreatedReaderAccountResult(
    Guid UserId,
    string Username,
    string FullName,
    string Email);

public interface IIdentityService
{
    Task<AuthResponseDto> LoginAsync(string username, string password, CancellationToken cancellationToken = default);
    Task<AuthResponseDto> RegisterReaderAsync(RegisterReaderUserRequest request, CancellationToken cancellationToken = default);
    Task<AuthResponseDto> RefreshTokenAsync(string accessToken, string refreshToken, CancellationToken cancellationToken = default);
    Task ChangePasswordAsync(Guid userId, string currentPassword, string newPassword, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<StaffUserDto>> GetStaffUsersAsync(CancellationToken cancellationToken = default);
    Task<StaffUserDto> CreateStaffUserAsync(CreateStaffUserRequest request, CancellationToken cancellationToken = default);
    Task<StaffUserDto> ToggleStaffActiveAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<CreatedReaderAccountResult> CreateReaderAccountAsync(string? username, string fullName, string email, string? password = null, CancellationToken cancellationToken = default);
    Task UpdateUserBasicInfoAsync(Guid userId, string fullName, string email, CancellationToken cancellationToken = default);
    Task<IReadOnlyDictionary<Guid, string>> GetFullNamesByIdsAsync(IEnumerable<Guid> userIds, CancellationToken cancellationToken = default);
}
