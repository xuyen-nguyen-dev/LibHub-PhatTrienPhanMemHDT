import type { LoanDetailDto, LoanItemDto } from '@/features/loans/schemas/loanSchema';
import { getDaysRemaining } from '@/shared/utils/formatDate';

export interface LoanItemModel extends LoanItemDto {
  isOverdue: boolean;
  daysRemaining: number;
  canRenew: boolean;
}

export interface LoanModel extends Omit<LoanDetailDto, 'items'> {
  items: LoanItemModel[];
  activeCount: number;
}

export function mapLoanItemDto(dto: LoanItemDto): LoanItemModel {
  const daysRemaining = getDaysRemaining(dto.dueDate);
  const isOverdue =
    dto.status === 'Overdue' || (dto.status === 'Borrowed' && daysRemaining < 0);
  const canRenew = dto.status === 'Borrowed' && !isOverdue && dto.renewalCount < 2;

  return {
    ...dto,
    status: isOverdue && dto.status === 'Borrowed' ? 'Overdue' : dto.status,
    isOverdue,
    daysRemaining,
    canRenew,
  };
}

export function mapLoanDtoToModel(dto: LoanDetailDto): LoanModel {
  const items = dto.items.map(mapLoanItemDto);
  return {
    ...dto,
    items,
    activeCount: items.filter((i) => i.status !== 'Returned').length,
  };
}
