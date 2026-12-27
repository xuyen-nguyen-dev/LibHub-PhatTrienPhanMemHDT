import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { toast } from '@/shared/components/ui/Toast';
import { parseApiError } from '@/shared/utils/handleApiError';

export function useLoginMutation() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        user: data.user,
      });
      toast.success(`Chào mừng ${data.user.fullName}`);
    },
    onError: (err) => {
      toast.error('Đăng nhập thất bại', parseApiError(err).message);
    },
  });
}

export function useRegisterMutation() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: authApi.register,
    onSuccess: (data) => {
      setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        user: data.user,
      });
      toast.success('Đăng ký thành công', 'Thẻ thư viện của bạn đã được kích hoạt.');
    },
    onError: (err) => {
      toast.error('Đăng ký thất bại', parseApiError(err).message);
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => {
      toast.success('Đã đổi mật khẩu thành công');
    },
    onError: (err) => {
      toast.error('Không thể đổi mật khẩu', parseApiError(err).message);
    },
  });
}
