import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loanApi } from '@/features/loans/api/loanApi';
import { queryKeys } from '@/shared/api/queryKeys';
import { toast } from '@/shared/components/ui/Toast';
import { parseApiError } from '@/shared/utils/handleApiError';
import { formatCurrency } from '@/shared/utils/formatCurrency';

export function useAllLoans(params?: { search?: string; status?: string }) {
  return useQuery({
    queryKey: queryKeys.loans.list(params ?? {}),
    queryFn: () => loanApi.getLoans(params),
  });
}

export function useMyLoans() {
  return useQuery({
    queryKey: queryKeys.loans.myLoans({}),
    queryFn: loanApi.getMyLoans,
  });
}

export function useCreateLoanMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: loanApi.createLoan,
    onSuccess: (loan) => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.all });
      qc.invalidateQueries({ queryKey: queryKeys.books.all });
      qc.invalidateQueries({ queryKey: queryKeys.readers.all });
      qc.invalidateQueries({ queryKey: queryKeys.reservations.all });
      qc.invalidateQueries({ queryKey: queryKeys.reports.dashboard() });
      toast.success(
        'Lập phiếu mượn thành công',
        `${loan.readerName} đã mượn ${loan.items.length} cuốn.`
      );
    },
    onError: (err) => toast.error('Không thể lập phiếu mượn', parseApiError(err).message),
  });
}

export function useReturnBookMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: loanApi.returnBook,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.all });
      qc.invalidateQueries({ queryKey: queryKeys.books.all });
      qc.invalidateQueries({ queryKey: queryKeys.readers.all });
      qc.invalidateQueries({ queryKey: queryKeys.fines.all });
      qc.invalidateQueries({ queryKey: queryKeys.reservations.all });
      qc.invalidateQueries({ queryKey: queryKeys.reports.dashboard() });

      if (res.generatedFine) {
        toast.info(
          'Đã trả sách — Phát sinh khoản phạt',
          `Số tiền phạt: ${formatCurrency(res.generatedFine.amount)}`
        );
      } else if (res.assignedReservation) {
        toast.info(
          'Đã trả sách & Gán hàng chờ 48h (QT08)',
          `Giữ cho ${res.assignedReservation.readerName} (${res.assignedReservation.cardNumber})`
        );
      } else {
        toast.success('Đã ghi nhận trả sách thành công');
      }
    },
    onError: (err) => toast.error('Trả sách thất bại', parseApiError(err).message),
  });
}

export function useRenewLoanItemMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: loanApi.renewLoanItem,
    onSuccess: (item) => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.all });
      toast.success(
        'Gia hạn thành công (QT03)',
        `Đã gia hạn lần ${item.renewalCount}/2 cho cuốn "${item.bookTitle}".`
      );
    },
    onError: (err) => toast.error('Không thể gia hạn', parseApiError(err).message),
  });
}
