import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus, ShieldCheck } from 'lucide-react';
import {
  createStaffFormSchema,
  useCreateStaff,
  useStaffList,
  useToggleStaffActive,
  type CreateStaffFormValues,
} from '@/features/settings/settingsModule';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Sheet } from '@/shared/components/ui/Sheet';
import { Switch } from '@/shared/components/ui/Controls';
import { ErrorFallback } from '@/shared/components/common/ErrorFallback';
import { usePageHeader } from '@/shared/hooks/usePageHeader';

export function StaffManagementPage() {
  const [openCreate, setOpenCreate] = React.useState(false);
  const { data: staff = [], isLoading, isError, error, refetch } = useStaffList();
  const createStaff = useCreateStaff();
  const toggleActive = useToggleStaffActive();

  usePageHeader(
    'Quản lý Nhân sự & Phân quyền',
    'Cấp phát và kiểm soát trạng thái hoạt động của tài khoản Thủ thư và Quản trị viên.'
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateStaffFormValues>({
    resolver: zodResolver(createStaffFormSchema),
    defaultValues: { role: 'Librarian' },
  });

  const onSubmit = async (values: CreateStaffFormValues) => {
    await createStaff.mutateAsync(values);
    reset({ role: 'Librarian', username: '', fullName: '', email: '', password: '' });
    setOpenCreate(false);
  };

  return (
    <div className="h-[calc(100vh-7.5rem)] flex flex-col gap-3">
      <div className="swift-card px-3 py-2 flex items-center justify-between gap-3 shrink-0">
        <span className="text-[13px] text-[var(--sys-label-secondary)]">
          Tổng số tài khoản nhân sự:{' '}
          <strong className="text-[var(--sys-label)] tabular-nums">{staff.length}</strong>
        </span>
        <Button variant="filled" size="sm" onClick={() => setOpenCreate(true)}>
          <UserPlus className="h-4 w-4" />
          Thêm nhân sự
        </Button>
      </div>

      {isError ? (
        <ErrorFallback error={error} onRetry={refetch} />
      ) : (
        <div className="swift-card overflow-hidden flex-1 flex flex-col min-h-0">
          <div className="overflow-auto flex-1 min-h-0">
            <table className="table-sticky-head w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--sys-separator)] text-[12px] font-semibold uppercase tracking-wider text-[var(--sys-label-tertiary)] bg-[var(--sys-bg-tertiary)]/60">
                  <th className="px-3.5 py-2.5">Nhân sự</th>
                  <th className="px-3.5 py-2.5">Tài khoản</th>
                  <th className="px-3.5 py-2.5">Vai trò (RBAC)</th>
                  <th className="px-3.5 py-2.5 text-right">Trạng thái kích hoạt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sys-separator)] text-[13.5px]">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="px-3.5 py-10 text-center text-[var(--sys-label-tertiary)]">
                      Đang tải danh sách nhân sự...
                    </td>
                  </tr>
                ) : (
                  staff.map((member) => (
                    <tr key={member.id} className="hover:bg-[var(--sys-fill-tertiary)]/70">
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold">{member.fullName}</div>
                        <div className="text-[12px] text-[var(--sys-label-secondary)]">
                          {member.email}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[13px]">{member.username}</td>
                      <td className="px-3.5 py-2.5">
                        <Badge tone={member.role === 'Admin' ? 'indigo' : 'blue'}>
                          <ShieldCheck className="h-3 w-3" />
                          {member.role === 'Admin' ? 'Quản trị viên' : 'Thủ thư'}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <div className="inline-flex items-center gap-2.5">
                          <span className="text-[12.5px] text-[var(--sys-label-secondary)]">
                            {member.isActive ? 'Đang hoạt động' : 'Đã vô hiệu'}
                          </span>
                          <Switch
                            checked={member.isActive}
                            onChange={() => toggleActive.mutate(member.id)}
                            label={`Bật/tắt tài khoản ${member.username}`}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Sheet
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Tạo tài khoản Nhân sự mới"
        subtitle="Phân quyền Thủ thư hoặc Quản trị viên theo mô hình RBAC."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="gray" onClick={() => setOpenCreate(false)}>
              Hủy
            </Button>
            <Button type="submit" form="create-staff-form" loading={createStaff.isPending}>
              Tạo tài khoản
            </Button>
          </>
        }
      >
        <form id="create-staff-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Tên đăng nhập"
            placeholder="librarian02"
            error={errors.username?.message}
            {...register('username')}
          />
          <Input
            label="Họ và tên"
            placeholder="Nguyễn Thị Lan"
            error={errors.fullName?.message}
            {...register('fullName')}
          />
          <Input
            label="Email công vụ"
            type="email"
            placeholder="lan.nguyen@dthu.edu.vn"
            error={errors.email?.message}
            {...register('email')}
          />
          <Select label="Vai trò" error={errors.role?.message} {...register('role')}>
            <option value="Librarian">Thủ thư (Librarian)</option>
            <option value="Admin">Quản trị viên (Admin)</option>
          </Select>
          <Input
            label="Mật khẩu khởi tạo"
            type="password"
            placeholder="Tối thiểu 6 ký tự"
            error={errors.password?.message}
            {...register('password')}
          />
        </form>
      </Sheet>
    </div>
  );
}
