import axios from 'axios';

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  errorCode?: string;
  errors?: Record<string, string[]>;
}

const DOMAIN_ERROR_MESSAGES: Record<string, string> = {
  ERR_MAX_LOAN_EXCEEDED: 'Vượt quá giới hạn tối đa 5 cuốn sách đang mượn cùng lúc (QT01).',
  ERR_CARD_INACTIVE: 'Thẻ thư viện đang bị khóa hoặc chưa kích hoạt (QT02).',
  ERR_CARD_EXPIRED: 'Thẻ thư viện đã hết hạn sử dụng. Vui lòng liên hệ thủ thư để gia hạn (QT02).',
  ERR_UNPAID_FINES: 'Bạn đọc còn khoản phạt chưa thanh toán. Vui lòng hoàn tất nộp phạt trước khi mượn (QT05).',
  ERR_COPY_NOT_AVAILABLE: 'Bản sao sách không ở trạng thái sẵn sàng cho mượn (QT06).',
  ERR_RENEWAL_LIMIT_REACHED: 'Đã đạt giới hạn tối đa 2 lần gia hạn cho cuốn sách này (QT03).',
  ERR_LOAN_OVERDUE_RENEW: 'Không thể gia hạn sách đã quá hạn trả (QT03).',
  ERR_BOOK_HAS_RESERVATION: 'Sách đang có bạn đọc khác đặt trước trong hàng chờ nên không thể gia hạn (QT03).',
  ERR_INVALID_QR: 'Mã QR không hợp lệ hoặc sai chữ ký xác thực HMAC (QT09).',
  ERR_QR_EXPIRED: 'Mã QR động đã hết hiệu lực (quá 60 giây). Vui lòng làm mới mã QR trên thiết bị (QT09).',
  ERR_QR_ALREADY_USED: 'Mã QR này đã được sử dụng. Vui lòng chờ mã QR mới (QT09).',
  ERR_BOOK_IN_USE: 'Không thể xóa đầu sách khi vẫn còn bản sao đang được mượn hoặc đặt trước (QT10).',
  ERR_ALREADY_RETURNED: 'Mục mượn này đã được ghi nhận trả sách trước đó (QT11).',
  ERR_COPIES_STILL_AVAILABLE: 'Đầu sách vẫn còn bản sao sẵn sàng trên kệ, bạn có thể đến mượn trực tiếp.',
  ERR_DUPLICATE_RESERVATION: 'Bạn đã đặt trước đầu sách này trong hàng chờ rồi.',
  ERR_ISBN_EXISTS: 'Mã ISBN đã tồn tại trong danh mục thư viện.',
  ERR_COPY_CODE_EXISTS: 'Mã bản sao (CopyCode) đã tồn tại trong hệ thống.',
};

export interface ParsedApiError {
  status?: number;
  errorCode?: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

export function parseApiError(error: unknown): ParsedApiError {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ProblemDetails | undefined;
    const status = error.response?.status;
    if (data?.errorCode && DOMAIN_ERROR_MESSAGES[data.errorCode]) {
      return {
        status,
        errorCode: data.errorCode,
        message: DOMAIN_ERROR_MESSAGES[data.errorCode],
        fieldErrors: data.errors,
      };
    }
    if (data?.detail) {
      return {
        status,
        errorCode: data.errorCode,
        message: data.detail,
        fieldErrors: data.errors,
      };
    }
    if (data?.title) {
      return {
        status,
        errorCode: data.errorCode,
        message: data.title,
        fieldErrors: data.errors,
      };
    }
    if (error.code === 'ERR_NETWORK') {
      return {
        message: 'Không thể kết nối tới máy chủ API (/api/v1). Kiểm tra Docker/Backend hoặc bật Chế độ Máy chủ Cục bộ.',
      };
    }
    return {
      status,
      message: error.message || 'Đã xảy ra lỗi không xác định.',
    };
  }

  if (error instanceof Error) {
    return { message: error.message };
  }

  return { message: 'Đã xảy ra lỗi không xác định.' };
}
