import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '@/shared/api/axiosClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { toast } from '@/shared/components/ui/Toast';
import { parseApiError } from '@/shared/utils/handleApiError';

export const systemSettingsSchema = z.object({
  maxBooksPerReader: z.coerce.number().int().min(1).max(20),
  defaultLoanDays: z.coerce.number().int().min(1).max(60),
  maxRenewals: z.coerce.number().int().min(0).max(5),
  finePerDay: z.coerce.number().min(0),
  lostFineFactor: z.coerce.number().min(0.5).max(3),
  damagedFineFactor: z.coerce.number().min(0.1).max(2),
  qrTtlSeconds: z.coerce.number().int().min(15).max(120),
  reservationHoldHours: z.coerce.number().int().min(6).max(168),
});

export const staffUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  fullName: z.string(),
  email: z.string().email(),
  role: z.enum(['Admin', 'Librarian']),
  isActive: z.boolean(),
});

export const createStaffFormSchema = z.object({
  username: z.string().min(3, 'Tên đăng nhập tối thiểu 3 ký tự'),
  fullName: z.string().min(2, 'Nhập họ và tên'),
  email: z.string().email('Email không hợp lệ'),
  role: z.enum(['Admin', 'Librarian']),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

export type SystemSettingsModel = z.infer<typeof systemSettingsSchema>;
export type StaffUserModel = z.infer<typeof staffUserSchema>;
export type CreateStaffFormValues = z.infer<typeof createStaffFormSchema>;

export const settingsApi = {
  async getSettings(): Promise<SystemSettingsModel> {
    const res = await axiosClient.get('/settings');
    return systemSettingsSchema.parse(res.data);
  },

  async updateSettings(payload: SystemSettingsModel): Promise<SystemSettingsModel> {
    const res = await axiosClient.put('/settings', payload);
    return systemSettingsSchema.parse(res.data);
  },

  async getStaff(): Promise<StaffUserModel[]> {
    const res = await axiosClient.get('/users/staff');
    return z.array(staffUserSchema).parse(res.data);
  },

  async createStaff(payload: CreateStaffFormValues): Promise<StaffUserModel> {
    const res = await axiosClient.post('/users/staff', payload);
    return staffUserSchema.parse(res.data);
  },

  async toggleStaffActive(id: string): Promise<StaffUserModel> {
    const res = await axiosClient.patch(`/users/staff/${id}/toggle-active`);
    return staffUserSchema.parse(res.data);
  },
};

export function useSystemSettings() {
  return useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: settingsApi.getSettings,
  });
}

export function useUpdateSystemSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: settingsApi.updateSettings,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.settings.all });
      toast.success('Đã lưu tham số cấu hình hệ thống');
    },
    onError: (err) => toast.error('Không thể lưu cấu hình', parseApiError(err).message),
  });
}

export function useStaffList() {
  return useQuery({
    queryKey: queryKeys.settings.staff,
    queryFn: settingsApi.getStaff,
  });
}

export function useCreateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: settingsApi.createStaff,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.settings.staff });
      toast.success('Đã tạo tài khoản nhân sự mới');
    },
    onError: (err) => toast.error('Không thể tạo tài khoản', parseApiError(err).message),
  });
}

export function useToggleStaffActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: settingsApi.toggleStaffActive,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.settings.staff });
      toast.success('Đã cập nhật trạng thái tài khoản');
    },
    onError: (err) => toast.error('Cập nhật thất bại', parseApiError(err).message),
  });
}
