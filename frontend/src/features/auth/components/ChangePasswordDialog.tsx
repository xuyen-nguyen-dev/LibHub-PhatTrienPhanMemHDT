import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sheet } from '@/shared/components/ui/Sheet';
import { Input } from '@/shared/components/ui/Input';
import { Button } from '@/shared/components/ui/Button';
import {
  changePasswordFormSchema,
  type ChangePasswordFormValues,
} from '@/features/auth/schemas/authSchema';
import { useChangePasswordMutation } from '@/features/auth/hooks/useAuthMutations';

export function ChangePasswordDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const mutation = useChangePasswordMutation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    await mutation.mutateAsync({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    });
    reset();
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Đổi mật khẩu tài khoản"
      subtitle="Xác minh mật khẩu hiện tại để cập nhật mật khẩu mới."
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button variant="gray" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="submit"
            form="change-pwd-form"
            loading={mutation.isPending}
          >
            Cập nhật mật khẩu
          </Button>
        </>
      }
    >
      <form id="change-pwd-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Mật khẩu hiện tại"
          type="password"
          placeholder="••••••••"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <Input
          label="Mật khẩu mới"
          type="password"
          placeholder="Tối thiểu 6 ký tự"
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <Input
          label="Xác nhận mật khẩu mới"
          type="password"
          placeholder="Nhập lại mật khẩu mới"
          error={errors.confirmNewPassword?.message}
          {...register('confirmNewPassword')}
        />
      </form>
    </Sheet>
  );
}
