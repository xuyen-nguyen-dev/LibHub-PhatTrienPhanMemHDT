import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, ArrowLeft } from 'lucide-react';
import { registerFormSchema, type RegisterFormValues } from '@/features/auth/schemas/authSchema';
import { useRegisterMutation } from '@/features/auth/hooks/useAuthMutations';
import { Input } from '@/shared/components/ui/Input';
import { Button } from '@/shared/components/ui/Button';
import { ROUTES } from '@/shared/constants/routes';

export function RegisterPage() {
  const navigate = useNavigate();
  const registerMutation = useRegisterMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    const { confirmPassword: _omit, ...payload } = values;
    await registerMutation.mutateAsync(payload);
    navigate(ROUTES.CATALOG, { replace: true });
  };

  return (
    <div className="min-h-screen edu-backdrop flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[520px] space-y-5 animate-page-enter">
        <div className="text-center space-y-2 text-white">
          <div className="mx-auto h-12 w-12 rounded-[16px] bg-white text-[#0B3B6E] flex items-center justify-center shadow-lg">
            <BookOpen className="h-6 w-6 stroke-[2.1]" />
          </div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em]">
            Đăng ký Tài khoản Bạn đọc
          </h1>
          <p className="text-[13.5px] text-white/80">
            Khởi tạo hồ sơ sinh viên &amp; kích hoạt thẻ thư viện QR động tự động
          </p>
        </div>

        <div className="swift-sheet p-6 sm:p-7">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Tên đăng nhập"
                placeholder="VD: sv2026099"
                error={errors.username?.message}
                {...register('username')}
              />
              <Input
                label="Mã SV / Giảng viên"
                placeholder="VD: 0024410099"
                error={errors.studentCode?.message}
                {...register('studentCode')}
              />
            </div>

            <Input
              label="Họ và tên"
              placeholder="Nguyễn Văn A"
              error={errors.fullName?.message}
              {...register('fullName')}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Email trường"
                type="email"
                placeholder="sv@dthu.edu.vn"
                error={errors.email?.message}
                {...register('email')}
              />
              <Input
                label="Số điện thoại"
                placeholder="0901234567"
                error={errors.phone?.message}
                {...register('phone')}
              />
            </div>

            <Input
              label="Lớp / Khoa / Đơn vị"
              placeholder="VD: ĐHCNTT23A - Khoa CN&KT"
              error={errors.className?.message}
              {...register('className')}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Mật khẩu"
                type="password"
                placeholder="Tối thiểu 6 ký tự"
                error={errors.password?.message}
                {...register('password')}
              />
              <Input
                label="Xác nhận mật khẩu"
                type="password"
                placeholder="Nhập lại mật khẩu"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />
            </div>

            <Button
              type="submit"
              variant="filled"
              size="lg"
              className="w-full"
              loading={registerMutation.isPending}
            >
              Hoàn tất đăng ký &amp; Cấp thẻ
            </Button>
          </form>
        </div>

        <div className="text-center">
          <Link
            to={ROUTES.LOGIN}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-white hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại trang đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
}
