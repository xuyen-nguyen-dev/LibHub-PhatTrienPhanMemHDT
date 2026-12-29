using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Common;
using LibHub.Domain.Entities;
using LibHub.Domain.Enums;
using LibHub.Domain.Interfaces;
using LibHub.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace LibHub.Infrastructure.Identity;

public sealed class UnauthorizedException(string message) : Exception(message);

public sealed class IdentityService(
    UserManager<ApplicationUser> userManager,
    ApplicationDbContext db,
    JwtTokenGenerator jwtGenerator,
    IOptions<JwtOptions> jwtOptions,
    IDateTimeProvider clock) : IIdentityService
{
    private readonly JwtOptions _jwtOptions = jwtOptions.Value;

    public async Task<AuthResponseDto> LoginAsync(string username, string password, CancellationToken cancellationToken = default)
    {
        var user = await userManager.FindByNameAsync(username.Trim());
        if (user is null || !user.IsActive)
        {
            throw new UnauthorizedException("Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản đã bị khóa.");
        }

        var valid = await userManager.CheckPasswordAsync(user, password);
        if (!valid)
        {
            throw new UnauthorizedException("Tên đăng nhập hoặc mật khẩu không đúng.");
        }

        return await IssueTokenPairAsync(user, cancellationToken);
    }

    public async Task<AuthResponseDto> RegisterReaderAsync(
        RegisterReaderUserRequest request,
        CancellationToken cancellationToken = default)
    {
        var username = request.Username.Trim();
        var studentCode = request.StudentCode.Trim();
        var email = request.Email.Trim();

        if (await userManager.FindByNameAsync(username) is not null)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Tên đăng nhập '{username}' đã được sử dụng.");
        }

        if (await userManager.FindByEmailAsync(email) is not null)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Email '{email}' đã được sử dụng.");
        }

        if (await db.Readers.AnyAsync(r => r.StudentCode.ToLower() == studentCode.ToLower(), cancellationToken))
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Mã sinh viên '{studentCode}' đã tồn tại.");
        }

        var now = clock.UtcNow;
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = username,
            Email = email,
            FullName = request.FullName.Trim(),
            Role = UserRole.Reader.ToString(),
            IsActive = true,
            EmailConfirmed = true,
            CreatedAt = now
        };

        var createResult = await userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            var err = string.Join("; ", createResult.Errors.Select(e => e.Description));
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, err, 400);
        }

        await userManager.AddToRoleAsync(user, UserRole.Reader.ToString());

        var reader = new Reader(user.Id, studentCode, request.FullName, request.ClassName, email, request.Phone);
        var cardNumber = await GenerateUniqueCardNumberAsync(now, cancellationToken);
        var card = new LibraryCard(reader.Id, cardNumber, now, now.AddYears(1), CardStatus.Active);
        reader.AssignCard(card);

        db.Readers.Add(reader);
        db.LibraryCards.Add(card);
        await db.SaveChangesAsync(cancellationToken);

        return await IssueTokenPairAsync(user, cancellationToken);
    }

    public async Task<AuthResponseDto> RefreshTokenAsync(
        string accessToken,
        string refreshToken,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            throw new UnauthorizedException("Refresh token không hợp lệ.");
        }

        var tokenHash = JwtTokenGenerator.HashToken(refreshToken.Trim());
        var storedToken = await db.RefreshTokens
            .FirstOrDefaultAsync(t => t.TokenHash == tokenHash, cancellationToken);

        if (storedToken is null)
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
        }

        var now = clock.UtcNow;

        // Reuse Detection: Nếu một refresh token đã thu hồi bị dùng lại -> thu hồi toàn bộ chuỗi token của user
        if (storedToken.IsRevoked)
        {
            var activeTokens = await db.RefreshTokens
                .Where(t => t.UserId == storedToken.UserId && t.RevokedAt == null)
                .ToListAsync(cancellationToken);

            foreach (var active in activeTokens)
            {
                active.Revoke(now);
            }

            await db.SaveChangesAsync(cancellationToken);
            throw new UnauthorizedException("Phát hiện tái sử dụng Refresh Token. Toàn bộ phiên đã bị thu hồi để bảo mật.");
        }

        if (storedToken.IsExpired(now))
        {
            throw new UnauthorizedException("Refresh Token đã hết hạn.");
        }

        var user = await userManager.FindByIdAsync(storedToken.UserId.ToString());
        if (user is null || !user.IsActive)
        {
            throw new UnauthorizedException("Tài khoản không tồn tại hoặc đã bị khóa.");
        }

        var newRawRefresh = JwtTokenGenerator.GenerateSecureRefreshToken();
        var newHash = JwtTokenGenerator.HashToken(newRawRefresh);
        storedToken.Revoke(now, newHash);

        var nextToken = new RefreshToken(user.Id, newHash, now, now.AddDays(_jwtOptions.RefreshTokenDays));
        db.RefreshTokens.Add(nextToken);
        await db.SaveChangesAsync(cancellationToken);

        return await BuildAuthResponseAsync(user, newRawRefresh, now, cancellationToken);
    }

    public async Task ChangePasswordAsync(
        Guid userId,
        string currentPassword,
        string newPassword,
        CancellationToken cancellationToken = default)
    {
        var user = await userManager.FindByIdAsync(userId.ToString())
            ?? throw new NotFoundException("Người dùng", userId);

        var result = await userManager.ChangePasswordAsync(user, currentPassword, newPassword);
        if (!result.Succeeded)
        {
            var err = string.Join("; ", result.Errors.Select(e => e.Description));
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, err, 400);
        }
    }

    public async Task<IReadOnlyList<StaffUserDto>> GetStaffUsersAsync(CancellationToken cancellationToken = default)
    {
        return await db.Users
            .AsNoTracking()
            .Where(u => u.Role == "Admin" || u.Role == "Librarian")
            .OrderBy(u => u.Role)
            .ThenBy(u => u.FullName)
            .Select(u => new StaffUserDto(
                u.Id.ToString(),
                u.UserName ?? string.Empty,
                u.FullName,
                u.Email ?? string.Empty,
                u.Role,
                u.IsActive))
            .ToListAsync(cancellationToken);
    }

    public async Task<StaffUserDto> CreateStaffUserAsync(
        CreateStaffUserRequest request,
        CancellationToken cancellationToken = default)
    {
        var username = request.Username.Trim();
        var email = request.Email.Trim();

        if (await userManager.FindByNameAsync(username) is not null)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Tên đăng nhập '{username}' đã tồn tại.");
        }

        if (await userManager.FindByEmailAsync(email) is not null)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Email '{email}' đã tồn tại.");
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = username,
            Email = email,
            FullName = request.FullName.Trim(),
            Role = request.Role,
            IsActive = true,
            EmailConfirmed = true,
            CreatedAt = clock.UtcNow
        };

        var res = await userManager.CreateAsync(user, request.Password);
        if (!res.Succeeded)
        {
            var err = string.Join("; ", res.Errors.Select(e => e.Description));
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, err, 400);
        }

        await userManager.AddToRoleAsync(user, request.Role);

        return new StaffUserDto(
            user.Id.ToString(),
            user.UserName!,
            user.FullName,
            user.Email!,
            user.Role,
            user.IsActive);
    }

    public async Task<StaffUserDto> ToggleStaffActiveAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("Nhân sự", userId);

        user.IsActive = !user.IsActive;
        await db.SaveChangesAsync(cancellationToken);

        return new StaffUserDto(
            user.Id.ToString(),
            user.UserName ?? string.Empty,
            user.FullName,
            user.Email ?? string.Empty,
            user.Role,
            user.IsActive);
    }

    public async Task<CreatedReaderAccountResult> CreateReaderAccountAsync(
        string? username,
        string fullName,
        string email,
        string? password = null,
        CancellationToken cancellationToken = default)
    {
        var desiredUsername = string.IsNullOrWhiteSpace(username)
            ? $"reader{Random.Shared.Next(10000, 99999)}"
            : username.Trim();

        if (await userManager.FindByNameAsync(desiredUsername) is not null)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Tên đăng nhập '{desiredUsername}' đã tồn tại.");
        }

        if (await userManager.FindByEmailAsync(email.Trim()) is not null)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Email '{email}' đã tồn tại.");
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = desiredUsername,
            Email = email.Trim(),
            FullName = fullName.Trim(),
            Role = UserRole.Reader.ToString(),
            IsActive = true,
            EmailConfirmed = true,
            CreatedAt = clock.UtcNow
        };

        var res = await userManager.CreateAsync(user, password ?? "Reader@123");
        if (!res.Succeeded)
        {
            var err = string.Join("; ", res.Errors.Select(e => e.Description));
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, err, 400);
        }

        await userManager.AddToRoleAsync(user, UserRole.Reader.ToString());
        return new CreatedReaderAccountResult(user.Id, user.UserName!, user.FullName, user.Email!);
    }

    public async Task UpdateUserBasicInfoAsync(
        Guid userId,
        string fullName,
        string email,
        CancellationToken cancellationToken = default)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null)
        {
            return;
        }

        user.FullName = fullName.Trim();
        if (!string.Equals(user.Email, email.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            user.Email = email.Trim();
            user.NormalizedEmail = email.Trim().ToUpperInvariant();
        }
    }

    public async Task<IReadOnlyDictionary<Guid, string>> GetFullNamesByIdsAsync(
        IEnumerable<Guid> userIds,
        CancellationToken cancellationToken = default)
    {
        var idList = userIds.Distinct().ToList();
        if (idList.Count == 0)
        {
            return new Dictionary<Guid, string>();
        }

        return await db.Users
            .AsNoTracking()
            .Where(u => idList.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => u.FullName, cancellationToken);
    }

    private async Task<AuthResponseDto> IssueTokenPairAsync(ApplicationUser user, CancellationToken cancellationToken)
    {
        var now = clock.UtcNow;
        var rawRefresh = JwtTokenGenerator.GenerateSecureRefreshToken();
        var refreshHash = JwtTokenGenerator.HashToken(rawRefresh);

        db.RefreshTokens.Add(new RefreshToken(
            user.Id,
            refreshHash,
            now,
            now.AddDays(_jwtOptions.RefreshTokenDays)));

        await db.SaveChangesAsync(cancellationToken);
        return await BuildAuthResponseAsync(user, rawRefresh, now, cancellationToken);
    }

    private async Task<AuthResponseDto> BuildAuthResponseAsync(
        ApplicationUser user,
        string rawRefreshToken,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var permissions = Permissions.GetForRole(user.Role);
        var (accessToken, expiresIn) = jwtGenerator.GenerateAccessToken(user, permissions, now);

        string? readerId = null;
        string? cardNumber = null;
        if (string.Equals(user.Role, UserRole.Reader.ToString(), StringComparison.OrdinalIgnoreCase))
        {
            var readerInfo = await db.Readers
                .AsNoTracking()
                .Where(r => r.UserId == user.Id)
                .Select(r => new { r.Id, CardNumber = r.LibraryCard.CardNumber })
                .FirstOrDefaultAsync(cancellationToken);

            if (readerInfo is not null)
            {
                readerId = readerInfo.Id.ToString();
                cardNumber = readerInfo.CardNumber;
            }
        }

        return new AuthResponseDto(
            accessToken,
            rawRefreshToken,
            expiresIn,
            new AuthUserDto(
                user.Id.ToString(),
                user.UserName ?? string.Empty,
                user.FullName,
                user.Email ?? string.Empty,
                user.Role,
                permissions,
                readerId,
                cardNumber));
    }

    private async Task<string> GenerateUniqueCardNumberAsync(DateTime now, CancellationToken cancellationToken)
    {
        string candidate;
        do
        {
            candidate = $"LIB{now:yyyy}{Random.Shared.Next(1000, 9999)}";
        } while (await db.LibraryCards.AnyAsync(c => c.CardNumber == candidate, cancellationToken));

        return candidate;
    }
}
