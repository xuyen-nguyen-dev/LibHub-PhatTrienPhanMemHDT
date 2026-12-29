import { z } from 'zod';

export const loanItemDtoSchema = z.object({
  id: z.string(),
  loanId: z.string(),
  bookId: z.string(),
  bookTitle: z.string(),
  bookCopyId: z.string(),
  copyCode: z.string(),
  dueDate: z.string(),
  returnDate: z.string().nullable().optional(),
  renewalCount: z.number(),
  status: z.enum(['Borrowed', 'Returned', 'Overdue']),
});

export const loanDetailDtoSchema = z.object({
  id: z.string(),
  readerId: z.string(),
  readerName: z.string(),
  cardNumber: z.string(),
  librarianId: z.string(),
  librarianName: z.string(),
  borrowDate: z.string(),
  note: z.string().nullable().optional(),
  items: z.array(loanItemDtoSchema),
});

export const returnResultDtoSchema = z.object({
  loanItem: loanItemDtoSchema,
  generatedFine: z
    .object({
      id: z.string(),
      reason: z.enum(['Overdue', 'Damaged', 'Lost']),
      amount: z.number(),
      status: z.enum(['Unpaid', 'Paid']),
    })
    .nullable()
    .optional(),
  assignedReservation: z
    .object({
      reservationId: z.string(),
      readerName: z.string(),
      cardNumber: z.string(),
      holdExpiresAt: z.string(),
    })
    .nullable()
    .optional(),
});

export const createLoanFormSchema = z.object({
  qrPayload: z.string().optional(),
  cardNumber: z.string().optional(),
  copyCodes: z
    .array(z.string().min(1))
    .min(1, 'Cần ít nhất 1 mã bản sao sách')
    .max(5, 'Mỗi lần mượn tối đa 5 cuốn (QT01)'),
  note: z.string().max(500).optional(),
}).refine((d) => Boolean(d.qrPayload?.trim() || d.cardNumber?.trim()), {
  message: 'Vui lòng quét mã QR động hoặc nhập Số thẻ bạn đọc',
  path: ['cardNumber'],
});

export const returnBookFormSchema = z.object({
  copyCode: z.string().min(2, 'Nhập hoặc quét mã bản sao sách'),
  condition: z.enum(['Normal', 'Damaged', 'Lost']),
});

export type LoanItemDto = z.infer<typeof loanItemDtoSchema>;
export type LoanDetailDto = z.infer<typeof loanDetailDtoSchema>;
export type ReturnResultDto = z.infer<typeof returnResultDtoSchema>;
export type CreateLoanFormValues = z.infer<typeof createLoanFormSchema>;
export type ReturnBookFormValues = z.infer<typeof returnBookFormSchema>;
