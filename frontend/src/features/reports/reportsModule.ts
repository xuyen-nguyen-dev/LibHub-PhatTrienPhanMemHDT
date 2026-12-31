import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { axiosClient } from '@/shared/api/axiosClient';
import { queryKeys } from '@/shared/api/queryKeys';

export const dashboardDtoSchema = z.object({
  activeLoans: z.number(),
  overdueCount: z.number(),
  totalFinesCollected: z.number(),
  totalFinesUnpaid: z.number(),
  totalBooks: z.number(),
  totalReaders: z.number(),
  topBooks: z.array(
    z.object({
      bookId: z.string(),
      title: z.string(),
      authorName: z.string(),
      borrowCount: z.number(),
    })
  ),
  topReaders: z.array(
    z.object({
      readerId: z.string(),
      fullName: z.string(),
      studentCode: z.string(),
      borrowCount: z.number(),
    })
  ),
  overdueItems: z.array(
    z.object({
      loanItemId: z.string(),
      bookTitle: z.string(),
      copyCode: z.string(),
      readerName: z.string(),
      phone: z.string(),
      email: z.string(),
      dueDate: z.string(),
      overdueDays: z.number(),
      estimatedFine: z.number(),
    })
  ),
  monthlyTrend: z.array(
    z.object({
      month: z.string(),
      loans: z.number(),
      returns: z.number(),
    })
  ),
  categoryForecast: z.array(
    z.object({
      categoryName: z.string(),
      avgMonthlyBorrows: z.number(),
      predictedNextMonth: z.number(),
      currentAvailable: z.number(),
      recommendedPurchase: z.number(),
    })
  ),
});

export type DashboardModel = z.infer<typeof dashboardDtoSchema>;

export const reportApi = {
  async getDashboard(range: '7d' | '30d' | '12m' = '30d'): Promise<DashboardModel> {
    const res = await axiosClient.get('/reports/dashboard', { params: { range } });
    return dashboardDtoSchema.parse(res.data);
  },
};

export function useDashboardStats(range: '7d' | '30d' | '12m' = '30d') {
  return useQuery({
    queryKey: queryKeys.reports.dashboard({ range }),
    queryFn: () => reportApi.getDashboard(range),
  });
}
