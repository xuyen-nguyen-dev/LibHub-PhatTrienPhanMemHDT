using LibHub.Application.Features.Loans;
using LibHub.Domain.Common;
using LibHub.Infrastructure.Identity;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace LibHub.API.Controllers;

[ApiController]
[Route("api/v1")]
public sealed class LoansController(ISender sender) : ControllerBase
{
    [HttpGet("loans")]
    [HasPermission(Permissions.LoansView)]
    public async Task<ActionResult<IReadOnlyList<LoanDetailDto>>> GetLoans(
        [FromQuery] string? search,
        [FromQuery] string? status,
        CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetLoansQuery(search, status), cancellationToken));

    [HttpGet("loans/me")]
    [HasPermission(Permissions.LoansMe)]
    public async Task<ActionResult<IReadOnlyList<LoanDetailDto>>> GetMyLoans(CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetMyLoansQuery(), cancellationToken));

    [HttpPost("loans")]
    [HasPermission(Permissions.LoansCreate)]
    [ProducesResponseType(typeof(LoanDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<LoanDetailDto>> CreateLoan([FromBody] CreateLoanCommand command, CancellationToken cancellationToken)
    {
        var created = await sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPost("loans/return")]
    [HasPermission(Permissions.LoansReturn)]
    [ProducesResponseType(typeof(ReturnResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ReturnResultDto>> ReturnBookCopy([FromBody] ReturnBookCopyCommand command, CancellationToken cancellationToken) =>
        Ok(await sender.Send(command, cancellationToken));

    [HttpPost("loan-items/{loanItemId:guid}/renew")]
    [HasPermission(Permissions.LoansRenew)]
    [ProducesResponseType(typeof(LoanItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<LoanItemDto>> RenewLoanItem(Guid loanItemId, CancellationToken cancellationToken) =>
        Ok(await sender.Send(new RenewLoanItemCommand(loanItemId), cancellationToken));
}
