import { z } from 'zod';
import { axiosClient } from '@/shared/api/axiosClient';
import {
  loanDetailDtoSchema,
  loanItemDtoSchema,
  returnResultDtoSchema,
  type CreateLoanFormValues,
  type ReturnBookFormValues,
  type ReturnResultDto,
} from '@/features/loans/schemas/loanSchema';
import { mapLoanDtoToModel, mapLoanItemDto, type LoanItemModel, type LoanModel } from '@/features/loans/mappers/loanMapper';

export const loanApi = {
  async getLoans(params?: { search?: string; status?: string }): Promise<LoanModel[]> {
    const res = await axiosClient.get('/loans', { params });
    return z.array(loanDetailDtoSchema).parse(res.data).map(mapLoanDtoToModel);
  },

  async getMyLoans(): Promise<LoanModel[]> {
    const res = await axiosClient.get('/loans/me');
    return z.array(loanDetailDtoSchema).parse(res.data).map(mapLoanDtoToModel);
  },

  async createLoan(payload: CreateLoanFormValues): Promise<LoanModel> {
    const res = await axiosClient.post('/loans', payload);
    return mapLoanDtoToModel(loanDetailDtoSchema.parse(res.data));
  },

  async returnBook(payload: ReturnBookFormValues): Promise<ReturnResultDto> {
    const res = await axiosClient.post('/loans/return', payload);
    return returnResultDtoSchema.parse(res.data);
  },

  async renewLoanItem(loanItemId: string): Promise<LoanItemModel> {
    const res = await axiosClient.post(`/loan-items/${loanItemId}/renew`);
    return mapLoanItemDto(loanItemDtoSchema.parse(res.data));
  },
};
