import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { axiosClient } from '@/shared/api/axiosClient';
import { toast } from '@/shared/components/ui/Toast';
import { parseApiError } from '@/shared/utils/handleApiError';

export const advisorResponseSchema = z.object({
  answer: z.string(),
  isFallbackUsed: z.boolean(),
  recommendedBooks: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      authorName: z.string(),
      categoryName: z.string(),
      availableCopies: z.number(),
      totalCopies: z.number(),
      reason: z.string(),
    })
  ),
});

export type AdvisorResponseDto = z.infer<typeof advisorResponseSchema>;

export const advisorApi = {
  async recommend(prompt: string): Promise<AdvisorResponseDto> {
    const res = await axiosClient.post('/advisor/recommend', { prompt });
    return advisorResponseSchema.parse(res.data);
  },
};

export function useBookAdvisorMutation() {
  return useMutation({
    mutationFn: advisorApi.recommend,
    onError: (err) => toast.error('Không thể kết nối Trợ lý AI', parseApiError(err).message),
  });
}
