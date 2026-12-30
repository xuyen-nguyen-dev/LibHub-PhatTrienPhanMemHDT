import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save, Lock, Sliders, Sparkles } from 'lucide-react';
import {
  systemSettingsSchema,
  useSystemSettings,
  useUpdateSystemSettings,
  type SystemSettingsModel,
} from '@/features/settings/settingsModule';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useUiStore } from '@/shared/stores/useUiStore';
import { PERMISSIONS } from '@/shared/constants/permissions';
import { Input } from '@/shared/components/ui/Input';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { SegmentedControl } from '@/shared/components/ui/SegmentedControl';
import { Switch, Skeleton } from '@/shared/components/ui/Controls';
import { ErrorFallback } from '@/shared/components/common/ErrorFallback';

export function SystemSettingsPage() {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canEdit = hasPermission(PERMISSIONS.SETTINGS_MANAGE);
  const {
    theme,
    setTheme,
    sidebarMode,
    setSidebarMode,
    reduceMotion,
    setReduceMotion,
  } = useUiStore();

  const { data, isLoading, isError, error, refetch } = useSystemSettings();
  const updateMutation = useUpdateSystemSettings();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<SystemSettingsModel>({
    resolver: zodResolver(systemSettingsSchema) as never,
  });

  React.useEffect(() => {
    if (data) reset(data);
  }, [data, reset]);

  if (isError) return <ErrorFallback error={error} onRetry={refetch} />;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Appearance & Motion Glass Cards (inspired by Screenshot 10) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="swift-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-[var(--sys-blue)]" />
            <div>
              <h2 className="text-[15.5px] font-semibold">Giao diện Giáo dục &amp; Kính mờ</h2>
              <p className="text-[12px] text-[var(--sys-label-secondary)]">
                Thay đổi trực tiếp theo thời gian thực
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div>
              <div className="text-[13.5px] font-medium">Chế độ màu</div>
              <div className="text-[12px] text-[var(--sys-label-tertiary)]">
                Tông xanh học thuật Sáng / Tối
              </div>
            </div>
            <SegmentedControl
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'light', label: 'Sáng' },
                { value: 'dark', label: 'Tối' },
                { value: 'system', label: 'Tự động' },
              ]}
            />
          </div>
        </div>

        <div className="swift-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-4.5 w-4.5 text-[var(--sys-blue)]" />
            <div>
              <h2 className="text-[15.5px] font-semibold">Chuyển động &amp; Thanh điều hướng</h2>
              <p className="text-[12px] text-[var(--sys-label-secondary)]">
                Hiệu ứng chuyển trang mượt mà và chế độ Dock
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[13.5px] font-medium">Giảm chuyển động (Reduce Motion)</div>
              <div className="text-[12px] text-[var(--sys-label-tertiary)]">
                Tắt hiệu ứng chuyển trang khi cần
              </div>
            </div>
            <Switch checked={reduceMotion} onChange={setReduceMotion} label="Giảm chuyển động" />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[13.5px] font-medium">Kiểu Sidebar (phím [)</div>
              <div className="text-[12px] text-[var(--sys-label-tertiary)]">
                Mở rộng kèm nhãn hoặc thu gọn Dock
              </div>
            </div>
            <SegmentedControl
              value={sidebarMode}
              onChange={setSidebarMode}
              options={[
                { value: 'open', label: 'Open' },
                { value: 'dock', label: 'Dock' },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Business Rules Form */}
      {isLoading ? (
        <Skeleton className="h-80 w-full rounded-[22px]" />
      ) : (
        <form
          onSubmit={handleSubmit((vals) => updateMutation.mutate(vals))}
          className="swift-card p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold">Tham số Quy tắc Nghiệp vụ (QT01–QT11)</h2>
              <p className="text-[12.5px] text-[var(--sys-label-secondary)]">
                Đồng bộ bảng <code>system_settings</code> trong PostgreSQL.
              </p>
            </div>
            {!canEdit && (
              <Badge tone="orange">
                <Lock className="h-3 w-3" />
                Chỉ Admin được sửa tham số nghiệp vụ
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Số sách mượn tối đa / bạn đọc (QT01)"
              type="number"
              disabled={!canEdit}
              error={errors.maxBooksPerReader?.message}
              {...register('maxBooksPerReader')}
            />
            <Input
              label="Số ngày mượn mặc định (QT03)"
              type="number"
              disabled={!canEdit}
              error={errors.defaultLoanDays?.message}
              {...register('defaultLoanDays')}
            />
            <Input
              label="Số lần gia hạn tối đa (QT03)"
              type="number"
              disabled={!canEdit}
              error={errors.maxRenewals?.message}
              {...register('maxRenewals')}
            />
            <Input
              label="Đơn giá phạt trễ hạn / ngày (VNĐ - QT04)"
              type="number"
              disabled={!canEdit}
              error={errors.finePerDay?.message}
              {...register('finePerDay')}
            />
            <Input
              label="Hệ số phạt mất sách (QT07)"
              type="number"
              step="0.1"
              disabled={!canEdit}
              error={errors.lostFineFactor?.message}
              {...register('lostFineFactor')}
            />
            <Input
              label="Hệ số phạt hư hỏng sách (QT07)"
              type="number"
              step="0.1"
              disabled={!canEdit}
              error={errors.damagedFineFactor?.message}
              {...register('damagedFineFactor')}
            />
            <Input
              label="Thời hạn hiệu lực mã QR động (giây - QT09)"
              type="number"
              disabled={!canEdit}
              error={errors.qrTtlSeconds?.message}
              {...register('qrTtlSeconds')}
            />
            <Input
              label="Thời gian giữ sách đặt trước (giờ - QT08)"
              type="number"
              disabled={!canEdit}
              error={errors.reservationHoldHours?.message}
              {...register('reservationHoldHours')}
            />
          </div>

          {canEdit && (
            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                variant="filled"
                loading={updateMutation.isPending}
                disabled={!isDirty}
              >
                <Save className="h-4 w-4" />
                Lưu cấu hình quy tắc
              </Button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
