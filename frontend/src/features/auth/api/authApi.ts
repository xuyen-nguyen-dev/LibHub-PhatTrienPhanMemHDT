import { axiosClient } from '@/shared/api/axiosClient';
import {
  authResponseSchema,
  type AuthResponseDto,
  type ChangePasswordFormValues,
  type LoginFormValues,
  type RegisterFormValues,
} from '@/features/auth/schemas/authSchema';

export const authApi = {
  async login(payload: LoginFormValues): Promise<AuthResponseDto> {
    const res = await axiosClient.post('/auth/login', payload);
    return authResponseSchema.parse(res.data);
  },

  async register(payload: Omit<RegisterFormValues, 'confirmPassword'>): Promise<AuthResponseDto> {
    const res = await axiosClient.post('/auth/register', payload);
    return authResponseSchema.parse(res.data);
  },

  async changePassword(payload: Omit<ChangePasswordFormValues, 'confirmNewPassword'>): Promise<void> {
    await axiosClient.post('/auth/change-password', payload);
  },
};
