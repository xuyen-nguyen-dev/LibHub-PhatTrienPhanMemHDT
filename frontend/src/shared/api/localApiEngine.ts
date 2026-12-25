import { AxiosError, type AxiosRequestConfig, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { ROLE_DEFAULT_PERMISSIONS, type UserRole } from '@/shared/constants/permissions';
import type { AuthUser } from '@/shared/stores/useAuthStore';
import type { BookCopyDto } from '@/features/books/dtos/bookDto';

interface DbUser extends AuthUser {
  password: string;
  isActive: boolean;
}

interface DbBook {
  id: string;
  isbn: string;
  title: string;
  authorId: string;
  categoryId: string;
  publisher: string;
  publishYear: number;
  price: number;
  coverUrl?: string | null;
  description?: string | null;
  isDeleted: boolean;
}

interface DbReader {
  id: string;
  userId: string;
  studentCode: string;
  fullName: string;
  className: string;
  email: string;
  phone: string;
  overdueRate: number;
  card: {
    id: string;
    cardNumber: string;
    issuedDate: string;
    expiryDate: string;
    status: 'Active' | 'Locked' | 'Expired';
  };
}

interface DbLoan {
  id: string;
  readerId: string;
  librarianId: string;
  borrowDate: string;
  note?: string | null;
}

interface DbLoanItem {
  id: string;
  loanId: string;
  bookCopyId: string;
  dueDate: string;
  returnDate?: string | null;
  renewalCount: number;
  status: 'Borrowed' | 'Returned' | 'Overdue';
}

interface DbReservation {
  id: string;
  bookId: string;
  readerId: string;
  assignedCopyId?: string | null;
  createdAt: string;
  holdExpiresAt?: string | null;
  status: 'Pending' | 'ReadyForPickup' | 'Fulfilled' | 'Expired' | 'Cancelled';
}

interface DbFine {
  id: string;
  readerId: string;
  loanItemId: string;
  reason: 'Overdue' | 'Damaged' | 'Lost';
  amount: number;
  status: 'Unpaid' | 'Paid';
  createdAt: string;
  paidAt?: string | null;
  collectedById?: string | null;
}

interface DbNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'DueSoon' | 'Overdue' | 'ReservationReady' | 'CardExpiring' | 'System';
  isRead: boolean;
  createdAt: string;
}

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const daysFromNow = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

function signQr(cardNumber: string, ts: number, nonce: string): string {
  const input = `${cardNumber}.${ts}.${nonce}.LIBHUB_SECRET_KEY`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0') + 'f9a2c8e1b4d0';
}

const usedNonces = new Map<string, number>();

const db = {
  settings: {
    maxBooksPerReader: 5,
    defaultLoanDays: 14,
    maxRenewals: 2,
    finePerDay: 2000,
    lostFineFactor: 1.5,
    damagedFineFactor: 0.5,
    qrTtlSeconds: 60,
    reservationHoldHours: 48,
  },
  users: [
    {
      id: 'u-admin',
      username: 'admin',
      password: 'Admin@123',
      fullName: 'TS. Nguyễn Minh Quản',
      email: 'admin@dthu.edu.vn',
      role: 'Admin' as UserRole,
      permissions: ROLE_DEFAULT_PERMISSIONS.Admin,
      isActive: true,
    },
    {
      id: 'u-lib-1',
      username: 'librarian',
      password: 'Lib@12345',
      fullName: 'Lê Thị Thu Hà',
      email: 'ha.le@dthu.edu.vn',
      role: 'Librarian' as UserRole,
      permissions: ROLE_DEFAULT_PERMISSIONS.Librarian,
      isActive: true,
    },
    {
      id: 'u-reader-1',
      username: 'sv2026001',
      password: 'Reader@123',
      fullName: 'Trần Hoàng Phúc',
      email: '0024410001@student.dthu.edu.vn',
      role: 'Reader' as UserRole,
      permissions: ROLE_DEFAULT_PERMISSIONS.Reader,
      readerId: 'r-1',
      cardNumber: 'LIB20260001',
      isActive: true,
    },
    {
      id: 'u-reader-2',
      username: 'sv2026002',
      password: 'Reader@123',
      fullName: 'Nguyễn Ngọc Mai',
      email: '0024410002@student.dthu.edu.vn',
      role: 'Reader' as UserRole,
      permissions: ROLE_DEFAULT_PERMISSIONS.Reader,
      readerId: 'r-2',
      cardNumber: 'LIB20260002',
      isActive: true,
    },
  ] as DbUser[],
  authors: [
    { id: 'a-1', name: 'Robert C. Martin', description: 'Tác giả Clean Code, Clean Architecture' },
    { id: 'a-2', name: 'Martin Kleppmann', description: 'Chuyên gia Hệ thống Phân tán & CSDL' },
    { id: 'a-3', name: 'Eric Evans', description: 'Domain-Driven Design' },
    { id: 'a-4', name: 'Stuart Russell & Peter Norvig', description: 'Trí tuệ nhân tạo hiện đại' },
  ],
  categories: [
    { id: 'c-1', name: 'Kỹ thuật Phần mềm', description: 'Kiến trúc, OOP, Design Patterns' },
    { id: 'c-2', name: 'Cơ sở Dữ liệu', description: 'PostgreSQL, SQL, Hệ phân tán' },
    { id: 'c-3', name: 'Trí tuệ Nhân tạo', description: 'Machine Learning, AI, NLP' },
  ],
  books: [
    {
      id: 'b-1',
      isbn: '978-0134494166',
      title: 'Clean Architecture: A Craftsman Guide',
      authorId: 'a-1',
      categoryId: 'c-1',
      publisher: 'Prentice Hall',
      publishYear: 2022,
      price: 380000,
      description: 'Nguyên lý thiết kế phân tầng Clean Architecture, SOLID và tách biệt Domain.',
      isDeleted: false,
    },
    {
      id: 'b-2',
      isbn: '978-1449373320',
      title: 'Designing Data-Intensive Applications',
      authorId: 'a-2',
      categoryId: 'c-2',
      publisher: "O'Reilly Media",
      publishYear: 2023,
      price: 490000,
      description: 'Kiến trúc cơ sở dữ liệu PostgreSQL, Transaction ACID, Replication và Concurrency.',
      isDeleted: false,
    },
    {
      id: 'b-3',
      isbn: '978-0321125217',
      title: 'Domain-Driven Design',
      authorId: 'a-3',
      categoryId: 'c-1',
      publisher: 'Addison-Wesley',
      publishYear: 2021,
      price: 420000,
      description: 'Mô hình hóa thực thể miền, Aggregate Root và quy tắc nghiệp vụ hướng đối tượng.',
      isDeleted: false,
    },
    {
      id: 'b-4',
      isbn: '978-0134610993',
      title: 'Artificial Intelligence: A Modern Approach',
      authorId: 'a-4',
      categoryId: 'c-3',
      publisher: 'Pearson',
      publishYear: 2024,
      price: 550000,
      description: 'Giáo trình Trí tuệ nhân tạo, tìm kiếm, học máy và xử lý ngôn ngữ tự nhiên.',
      isDeleted: false,
    },
  ] as DbBook[],
  copies: [
    { id: 'cp-1', bookId: 'b-1', copyCode: 'BK001-C01', shelfLocation: 'Kệ A1 - Tầng 2', status: 'Borrowed' },
    { id: 'cp-2', bookId: 'b-1', copyCode: 'BK001-C02', shelfLocation: 'Kệ A1 - Tầng 2', status: 'Available' },
    { id: 'cp-3', bookId: 'b-1', copyCode: 'BK001-C03', shelfLocation: 'Kệ A1 - Tầng 2', status: 'Available' },
    { id: 'cp-4', bookId: 'b-2', copyCode: 'BK002-C01', shelfLocation: 'Kệ B2 - Tầng 2', status: 'Borrowed' },
    { id: 'cp-5', bookId: 'b-3', copyCode: 'BK003-C01', shelfLocation: 'Kệ A3 - Tầng 2', status: 'Borrowed' },
    { id: 'cp-6', bookId: 'b-3', copyCode: 'BK003-C02', shelfLocation: 'Kệ A3 - Tầng 2', status: 'Available' },
    { id: 'cp-7', bookId: 'b-4', copyCode: 'BK004-C01', shelfLocation: 'Kệ C1 - Tầng 3', status: 'Available' },
  ] as BookCopyDto[],
  readers: [
    {
      id: 'r-1',
      userId: 'u-reader-1',
      studentCode: '0024410001',
      fullName: 'Trần Hoàng Phúc',
      className: 'ĐHCNTT23A',
      email: '0024410001@student.dthu.edu.vn',
      phone: '0907112233',
      overdueRate: 0.05,
      card: {
        id: 'lc-1',
        cardNumber: 'LIB20260001',
        issuedDate: daysAgo(120),
        expiryDate: daysFromNow(240),
        status: 'Active',
      },
    },
    {
      id: 'r-2',
      userId: 'u-reader-2',
      studentCode: '0024410002',
      fullName: 'Nguyễn Ngọc Mai',
      className: 'ĐHCNTT23B',
      email: '0024410002@student.dthu.edu.vn',
      phone: '0908445566',
      overdueRate: 0.34,
      card: {
        id: 'lc-2',
        cardNumber: 'LIB20260002',
        issuedDate: daysAgo(200),
        expiryDate: daysFromNow(165),
        status: 'Active',
      },
    },
  ] as DbReader[],
  loans: [
    { id: 'l-1', readerId: 'r-1', librarianId: 'u-lib-1', borrowDate: daysAgo(5), note: 'Mượn học kỳ 1' },
    { id: 'l-2', readerId: 'r-2', librarianId: 'u-lib-1', borrowDate: daysAgo(19), note: null },
  ] as DbLoan[],
  loanItems: [
    {
      id: 'li-1',
      loanId: 'l-1',
      bookCopyId: 'cp-1',
      dueDate: daysFromNow(9),
      returnDate: null,
      renewalCount: 0,
      status: 'Borrowed',
    },
    {
      id: 'li-2',
      loanId: 'l-1',
      bookCopyId: 'cp-5',
      dueDate: daysFromNow(1),
      returnDate: null,
      renewalCount: 1,
      status: 'Borrowed',
    },
    {
      id: 'li-3',
      loanId: 'l-2',
      bookCopyId: 'cp-4',
      dueDate: daysAgo(5),
      returnDate: null,
      renewalCount: 0,
      status: 'Overdue',
    },
  ] as DbLoanItem[],
  reservations: [
    {
      id: 'res-1',
      bookId: 'b-2',
      readerId: 'r-1',
      assignedCopyId: null,
      createdAt: daysAgo(1),
      holdExpiresAt: null,
      status: 'Pending',
    },
  ] as DbReservation[],
  fines: [
    {
      id: 'f-1',
      readerId: 'r-2',
      loanItemId: 'li-3',
      reason: 'Overdue',
      amount: 10000,
      status: 'Unpaid',
      createdAt: daysAgo(1),
      paidAt: null,
      collectedById: null,
    },
  ] as DbFine[],
  notifications: [
    {
      id: 'n-1',
      userId: 'u-reader-1',
      title: 'Sách sắp đến hạn trả',
      message: 'Cuốn "Domain-Driven Design" (BK003-C01) sẽ đến hạn trả sau 1 ngày.',
      type: 'DueSoon',
      isRead: false,
      createdAt: daysAgo(0),
    },
    {
      id: 'n-2',
      userId: 'u-lib-1',
      title: 'Cảnh báo sách quá hạn 5 ngày',
      message: 'Bạn đọc Nguyễn Ngọc Mai (LIB20260002) đang giữ quá hạn BK002-C01.',
      type: 'Overdue',
      isRead: false,
      createdAt: daysAgo(0),
    },
  ] as DbNotification[],
};

function makeProblem(status: number, title: string, detail: string, errorCode?: string): AxiosError {
  const err = new AxiosError(detail, 'ERR_BAD_REQUEST');
  err.response = {
    status,
    statusText: title,
    headers: {},
    config: {} as InternalAxiosRequestConfig,
    data: { title, status, detail, errorCode },
  };
  return err;
}

function okResponse<T>(data: T, status = 200, config?: AxiosRequestConfig): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: 'OK',
    headers: {},
    config: (config ?? {}) as InternalAxiosRequestConfig,
  };
}

function getCurrentUser(config: AxiosRequestConfig): DbUser | null {
  const auth = (config.headers?.Authorization ?? config.headers?.authorization) as string | undefined;
  if (!auth?.startsWith('Bearer ')) return null;
  const token = auth.replace('Bearer ', '');
  const parts = token.split('.');
  const userId = parts[1];
  return db.users.find((u) => u.id === userId) ?? null;
}

function buildBookDto(book: DbBook) {
  const author = db.authors.find((a) => a.id === book.authorId);
  const category = db.categories.find((c) => c.id === book.categoryId);
  const copies = db.copies.filter((c) => c.bookId === book.id);
  return {
    id: book.id,
    isbn: book.isbn,
    title: book.title,
    authorId: book.authorId,
    authorName: author?.name ?? 'Không rõ',
    categoryId: book.categoryId,
    categoryName: category?.name ?? 'Khác',
    publisher: book.publisher,
    publishYear: book.publishYear,
    price: book.price,
    coverUrl: book.coverUrl ?? null,
    description: book.description ?? null,
    totalCopies: copies.length,
    availableCopies: copies.filter((c) => c.status === 'Available').length,
    copies,
  };
}

function buildReaderDto(reader: DbReader) {
  const activeLoansCount = db.loanItems.filter((li) => {
    const loan = db.loans.find((l) => l.id === li.loanId);
    return loan?.readerId === reader.id && li.status !== 'Returned';
  }).length;
  const unpaidFineAmount = db.fines
    .filter((f) => f.readerId === reader.id && f.status === 'Unpaid')
    .reduce((sum, f) => sum + f.amount, 0);
  return {
    id: reader.id,
    userId: reader.userId,
    studentCode: reader.studentCode,
    fullName: reader.fullName,
    className: reader.className,
    email: reader.email,
    phone: reader.phone,
    activeLoansCount,
    unpaidFineAmount,
    overdueRate: reader.overdueRate,
    card: reader.card,
  };
}

function buildLoanDto(loan: DbLoan) {
  const reader = db.readers.find((r) => r.id === loan.readerId)!;
  const librarian = db.users.find((u) => u.id === loan.librarianId);
  const items = db.loanItems
    .filter((li) => li.loanId === loan.id)
    .map((li) => {
      const copy = db.copies.find((c) => c.id === li.bookCopyId)!;
      const book = db.books.find((b) => b.id === copy.bookId)!;
      return {
        id: li.id,
        loanId: li.loanId,
        bookId: book.id,
        bookTitle: book.title,
        bookCopyId: copy.id,
        copyCode: copy.copyCode,
        dueDate: li.dueDate,
        returnDate: li.returnDate ?? null,
        renewalCount: li.renewalCount,
        status: li.status,
      };
    });

  return {
    id: loan.id,
    readerId: reader.id,
    readerName: reader.fullName,
    cardNumber: reader.card.cardNumber,
    librarianId: loan.librarianId,
    librarianName: librarian?.fullName ?? 'Thủ thư',
    borrowDate: loan.borrowDate,
    note: loan.note ?? null,
    items,
  };
}

function buildReservationDto(res: DbReservation) {
  const book = db.books.find((b) => b.id === res.bookId)!;
  const reader = db.readers.find((r) => r.id === res.readerId)!;
  const copy = res.assignedCopyId
    ? db.copies.find((c) => c.id === res.assignedCopyId)
    : null;
  const pendingForBook = db.reservations
    .filter((r) => r.bookId === res.bookId && r.status === 'Pending')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const pos = pendingForBook.findIndex((r) => r.id === res.id);
  return {
    id: res.id,
    bookId: res.bookId,
    bookTitle: book.title,
    bookIsbn: book.isbn,
    readerId: res.readerId,
    readerName: reader.fullName,
    cardNumber: reader.card.cardNumber,
    assignedCopyCode: copy?.copyCode ?? null,
    createdAt: res.createdAt,
    holdExpiresAt: res.holdExpiresAt ?? null,
    status: res.status,
    queuePosition: pos >= 0 ? pos + 1 : 0,
  };
}

function buildFineDto(fine: DbFine) {
  const reader = db.readers.find((r) => r.id === fine.readerId)!;
  const li = db.loanItems.find((i) => i.id === fine.loanItemId)!;
  const copy = db.copies.find((c) => c.id === li.bookCopyId)!;
  const book = db.books.find((b) => b.id === copy.bookId)!;
  const collector = fine.collectedById
    ? db.users.find((u) => u.id === fine.collectedById)
    : null;
  return {
    id: fine.id,
    readerId: fine.readerId,
    readerName: reader.fullName,
    cardNumber: reader.card.cardNumber,
    loanItemId: fine.loanItemId,
    bookTitle: book.title,
    copyCode: copy.copyCode,
    reason: fine.reason,
    amount: fine.amount,
    status: fine.status,
    createdAt: fine.createdAt,
    paidAt: fine.paidAt ?? null,
    collectedByName: collector?.fullName ?? null,
  };
}

export async function localApiAdapter(config: AxiosRequestConfig): Promise<AxiosResponse> {
  await new Promise((r) => setTimeout(r, 90));

  const method = (config.method ?? 'GET').toUpperCase();
  const rawUrl = (config.url ?? '/').replace(/^\/api\/v1/, '');
  const path = rawUrl.split('?')[0];
  const body =
    typeof config.data === 'string' && config.data.length > 0
      ? (JSON.parse(config.data) as Record<string, unknown>)
      : ((config.data ?? {}) as Record<string, unknown>);
  const params = (config.params ?? {}) as Record<string, unknown>;
  const currentUser = getCurrentUser(config);

  // AUTH
  if (method === 'POST' && path === '/auth/login') {
    const user = db.users.find(
      (u) => u.username === body.username && u.password === body.password
    );
    if (!user || !user.isActive) {
      throw makeProblem(401, 'Unauthorized', 'Tên đăng nhập hoặc mật khẩu không chính xác.');
    }
    const { password: _p, isActive: _a, ...publicUser } = user;
    return okResponse({
      accessToken: `local.${user.id}.${Date.now()}`,
      refreshToken: `refresh.${user.id}.${Date.now()}`,
      expiresIn: 900,
      user: publicUser,
    }, 200, config);
  }

  if (method === 'POST' && path === '/auth/refresh') {
    const refresh = String(body.refreshToken ?? '');
    const parts = refresh.split('.');
    const userId = parts[1];
    const user = db.users.find((u) => u.id === userId && u.isActive);
    if (!user) throw makeProblem(401, 'Unauthorized', 'Phiên đăng nhập đã hết hạn.');
    const { password: _p, isActive: _a, ...publicUser } = user;
    return okResponse({
      accessToken: `local.${user.id}.${Date.now()}`,
      refreshToken: `refresh.${user.id}.${Date.now()}`,
      expiresIn: 900,
      user: publicUser,
    }, 200, config);
  }

  if (method === 'POST' && path === '/auth/register') {
    const username = String(body.username);
    if (db.users.some((u) => u.username === username)) {
      throw makeProblem(409, 'Conflict', 'Tên đăng nhập đã tồn tại.');
    }
    const userId = `u-${Date.now()}`;
    const readerId = `r-${Date.now()}`;
    const cardNumber = `LIB2026${String(db.readers.length + 1).padStart(4, '0')}`;
    const newReader: DbReader = {
      id: readerId,
      userId,
      studentCode: String(body.studentCode),
      fullName: String(body.fullName),
      className: String(body.className),
      email: String(body.email),
      phone: String(body.phone),
      overdueRate: 0,
      card: {
        id: `lc-${Date.now()}`,
        cardNumber,
        issuedDate: new Date().toISOString(),
        expiryDate: daysFromNow(365),
        status: 'Active',
      },
    };
    const newUser: DbUser = {
      id: userId,
      username,
      password: String(body.password),
      fullName: newReader.fullName,
      email: newReader.email,
      role: 'Reader',
      permissions: ROLE_DEFAULT_PERMISSIONS.Reader,
      readerId,
      cardNumber,
      isActive: true,
    };
    db.readers.push(newReader);
    db.users.push(newUser);
    const { password: _p, isActive: _a, ...publicUser } = newUser;
    return okResponse({
      accessToken: `local.${newUser.id}.${Date.now()}`,
      refreshToken: `refresh.${newUser.id}.${Date.now()}`,
      expiresIn: 900,
      user: publicUser,
    }, 201, config);
  }

  if (!currentUser) {
    throw makeProblem(401, 'Unauthorized', 'Vui lòng đăng nhập.');
  }

  if (method === 'POST' && path === '/auth/change-password') {
    if (currentUser.password !== body.currentPassword) {
      throw makeProblem(400, 'Bad Request', 'Mật khẩu hiện tại không đúng.');
    }
    currentUser.password = String(body.newPassword);
    return okResponse({}, 200, config);
  }

  // BOOKS & METADATA
  if (method === 'GET' && path === '/authors') {
    return okResponse(db.authors, 200, config);
  }
  if (method === 'POST' && path === '/authors') {
    const a = { id: `a-${Date.now()}`, name: String(body.name), description: String(body.description ?? '') };
    db.authors.push(a);
    return okResponse(a, 201, config);
  }
  if (method === 'DELETE' && path.startsWith('/authors/')) {
    const id = path.split('/')[2];
    if (db.books.some((b) => !b.isDeleted && b.authorId === id)) {
      throw makeProblem(422, 'Unprocessable Entity', 'Không thể xóa tác giả đang có đầu sách liên kết.');
    }
    db.authors = db.authors.filter((a) => a.id !== id);
    return okResponse(null, 204, config);
  }

  if (method === 'GET' && path === '/categories') {
    return okResponse(db.categories, 200, config);
  }
  if (method === 'POST' && path === '/categories') {
    const c = { id: `c-${Date.now()}`, name: String(body.name), description: String(body.description ?? '') };
    db.categories.push(c);
    return okResponse(c, 201, config);
  }
  if (method === 'DELETE' && path.startsWith('/categories/')) {
    const id = path.split('/')[2];
    if (db.books.some((b) => !b.isDeleted && b.categoryId === id)) {
      throw makeProblem(422, 'Unprocessable Entity', 'Không thể xóa thể loại đang có đầu sách liên kết.');
    }
    db.categories = db.categories.filter((c) => c.id !== id);
    return okResponse(null, 204, config);
  }

  if (method === 'GET' && path === '/books') {
    const search = String(params.search ?? '').toLowerCase();
    const categoryId = String(params.categoryId ?? '');
    const authorId = String(params.authorId ?? '');
    const availability = String(params.availability ?? 'all');
    const page = Number(params.page ?? 1);
    const pageSize = Number(params.pageSize ?? 10);

    let list = db.books.filter((b) => !b.isDeleted).map(buildBookDto);
    if (search) {
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(search) ||
          b.isbn.toLowerCase().includes(search) ||
          b.authorName.toLowerCase().includes(search)
      );
    }
    if (categoryId) list = list.filter((b) => b.categoryId === categoryId);
    if (authorId) list = list.filter((b) => b.authorId === authorId);
    if (availability === 'available') list = list.filter((b) => b.availableCopies > 0);
    if (availability === 'unavailable') list = list.filter((b) => b.availableCopies === 0);

    const totalCount = list.length;
    const items = list.slice((page - 1) * pageSize, page * pageSize);
    return okResponse({ items, page, pageSize, totalCount }, 200, config);
  }

  if (method === 'GET' && path.startsWith('/books/')) {
    const id = path.split('/')[2];
    const book = db.books.find((b) => b.id === id && !b.isDeleted);
    if (!book) throw makeProblem(404, 'Not Found', 'Không tìm thấy đầu sách.');
    return okResponse(buildBookDto(book), 200, config);
  }

  if (method === 'POST' && path === '/books') {
    if (db.books.some((b) => !b.isDeleted && b.isbn === body.isbn)) {
      throw makeProblem(409, 'Conflict', 'Mã ISBN đã tồn tại.', 'ERR_ISBN_EXISTS');
    }
    const b: DbBook = {
      id: `b-${Date.now()}`,
      isbn: String(body.isbn),
      title: String(body.title),
      authorId: String(body.authorId),
      categoryId: String(body.categoryId),
      publisher: String(body.publisher),
      publishYear: Number(body.publishYear),
      price: Number(body.price),
      coverUrl: (body.coverUrl as string) || null,
      description: (body.description as string) || null,
      isDeleted: false,
    };
    db.books.push(b);
    return okResponse(buildBookDto(b), 201, config);
  }

  if (method === 'PUT' && path.startsWith('/books/')) {
    const id = path.split('/')[2];
    const book = db.books.find((b) => b.id === id && !b.isDeleted);
    if (!book) throw makeProblem(404, 'Not Found', 'Không tìm thấy đầu sách.');
    Object.assign(book, {
      isbn: String(body.isbn),
      title: String(body.title),
      authorId: String(body.authorId),
      categoryId: String(body.categoryId),
      publisher: String(body.publisher),
      publishYear: Number(body.publishYear),
      price: Number(body.price),
      coverUrl: (body.coverUrl as string) || null,
      description: (body.description as string) || null,
    });
    return okResponse(buildBookDto(book), 200, config);
  }

  if (method === 'DELETE' && path.startsWith('/books/')) {
    const id = path.split('/')[2];
    const hasActiveCopy = db.copies.some(
      (c) => c.bookId === id && (c.status === 'Borrowed' || c.status === 'Reserved')
    );
    if (hasActiveCopy) {
      throw makeProblem(422, 'Unprocessable Entity', 'Vi phạm QT10.', 'ERR_BOOK_IN_USE');
    }
    const book = db.books.find((b) => b.id === id);
    if (book) book.isDeleted = true;
    return okResponse(null, 204, config);
  }

  if (method === 'POST' && /^\/books\/[^/]+\/copies$/.test(path)) {
    const bookId = path.split('/')[2];
    const copyCode = String(body.copyCode).toUpperCase();
    if (db.copies.some((c) => c.copyCode === copyCode)) {
      throw makeProblem(409, 'Conflict', 'Trùng mã bản sao.', 'ERR_COPY_CODE_EXISTS');
    }
    const copy: BookCopyDto = {
      id: `cp-${Date.now()}`,
      bookId,
      copyCode,
      shelfLocation: String(body.shelfLocation),
      status: 'Available',
    };
    db.copies.push(copy);
    return okResponse(copy, 201, config);
  }

  if (method === 'PATCH' && path.startsWith('/book-copies/')) {
    const id = path.split('/')[2];
    const copy = db.copies.find((c) => c.id === id);
    if (!copy) throw makeProblem(404, 'Not Found', 'Không tìm thấy bản sao.');
    copy.status = body.status as BookCopyDto['status'];
    if (body.shelfLocation) copy.shelfLocation = String(body.shelfLocation);
    return okResponse(copy, 200, config);
  }

  // READERS & DYNAMIC QR
  if (method === 'GET' && path === '/readers/me/qr-code') {
    const reader = db.readers.find((r) => r.userId === currentUser.id);
    if (!reader) throw makeProblem(404, 'Not Found', 'Không tìm thấy hồ sơ bạn đọc.');
    const ts = Math.floor(Date.now() / 1000);
    const nonce = Math.random().toString(16).slice(2, 10);
    const sig = signQr(reader.card.cardNumber, ts, nonce);
    const ttl = db.settings.qrTtlSeconds;
    return okResponse({
      qrPayload: `${reader.card.cardNumber}.${ts}.${nonce}.${sig}`,
      cardNumber: reader.card.cardNumber,
      studentName: reader.fullName,
      studentCode: reader.studentCode,
      cardStatus: reader.card.status,
      expiryDate: reader.card.expiryDate,
      expiresAt: new Date((ts + ttl) * 1000).toISOString(),
      ttlSeconds: ttl,
    }, 200, config);
  }

  if (method === 'GET' && path === '/readers') {
    const search = String(params.search ?? '').toLowerCase();
    const status = String(params.status ?? '');
    let list = db.readers.map(buildReaderDto);
    if (search) {
      list = list.filter(
        (r) =>
          r.fullName.toLowerCase().includes(search) ||
          r.studentCode.toLowerCase().includes(search) ||
          r.card.cardNumber.toLowerCase().includes(search)
      );
    }
    if (status) list = list.filter((r) => r.card.status === status);
    return okResponse(list, 200, config);
  }

  if (method === 'POST' && path === '/readers') {
    const readerId = `r-${Date.now()}`;
    const userId = `u-${Date.now()}`;
    const cardNumber = `LIB2026${String(db.readers.length + 1).padStart(4, '0')}`;
    const r: DbReader = {
      id: readerId,
      userId,
      studentCode: String(body.studentCode),
      fullName: String(body.fullName),
      className: String(body.className),
      email: String(body.email),
      phone: String(body.phone),
      overdueRate: 0,
      card: {
        id: `lc-${Date.now()}`,
        cardNumber,
        issuedDate: new Date().toISOString(),
        expiryDate: daysFromNow(365),
        status: 'Active',
      },
    };
    db.readers.push(r);
    db.users.push({
      id: userId,
      username: String(body.username || body.studentCode),
      password: 'Reader@123',
      fullName: r.fullName,
      email: r.email,
      role: 'Reader',
      permissions: ROLE_DEFAULT_PERMISSIONS.Reader,
      readerId,
      cardNumber,
      isActive: true,
    });
    return okResponse(buildReaderDto(r), 201, config);
  }

  if (method === 'PUT' && path.startsWith('/readers/')) {
    const id = path.split('/')[2];
    const r = db.readers.find((x) => x.id === id);
    if (!r) throw makeProblem(404, 'Not Found', 'Không tìm thấy bạn đọc.');
    Object.assign(r, {
      studentCode: String(body.studentCode),
      fullName: String(body.fullName),
      className: String(body.className),
      email: String(body.email),
      phone: String(body.phone),
    });
    return okResponse(buildReaderDto(r), 200, config);
  }

  if (method === 'PATCH' && /^\/readers\/[^/]+\/card\/status$/.test(path)) {
    const id = path.split('/')[2];
    const r = db.readers.find((x) => x.id === id);
    if (!r) throw makeProblem(404, 'Not Found', 'Không tìm thấy bạn đọc.');
    if (body.action === 'Lock') r.card.status = 'Locked';
    if (body.action === 'Unlock') r.card.status = 'Active';
    if (body.action === 'Renew') {
      const months = Number(body.extendMonths ?? 12);
      const base = Math.max(Date.now(), new Date(r.card.expiryDate).getTime());
      r.card.expiryDate = new Date(base + months * 30 * 86_400_000).toISOString();
      r.card.status = 'Active';
    }
    return okResponse(r.card, 200, config);
  }

  // LOANS
  if (method === 'GET' && path === '/loans/me') {
    const reader = db.readers.find((r) => r.userId === currentUser.id);
    if (!reader) return okResponse([], 200, config);
    const list = db.loans
      .filter((l) => l.readerId === reader.id)
      .sort((a, b) => new Date(b.borrowDate).getTime() - new Date(a.borrowDate).getTime())
      .map(buildLoanDto);
    return okResponse(list, 200, config);
  }

  if (method === 'GET' && path === '/loans') {
    const search = String(params.search ?? '').toLowerCase();
    const status = String(params.status ?? '');
    let list = db.loans
      .slice()
      .sort((a, b) => new Date(b.borrowDate).getTime() - new Date(a.borrowDate).getTime())
      .map(buildLoanDto);
    if (search) {
      list = list.filter(
        (l) =>
          l.readerName.toLowerCase().includes(search) ||
          l.cardNumber.toLowerCase().includes(search) ||
          l.items.some(
            (i) =>
              i.copyCode.toLowerCase().includes(search) ||
              i.bookTitle.toLowerCase().includes(search)
          )
      );
    }
    if (status) {
      const now = Date.now();
      list = list.filter((l) =>
        l.items.some((i) => {
          const due = new Date(i.dueDate).getTime();
          if (status === 'Overdue') return i.status === 'Overdue' || (i.status === 'Borrowed' && due < now);
          if (status === 'Borrowed') return i.status === 'Borrowed' && due >= now;
          return i.status === status;
        })
      );
    }
    return okResponse(list, 200, config);
  }

  if (method === 'POST' && path === '/loans') {
    if (currentUser.role !== 'Librarian') {
      throw makeProblem(403, 'Forbidden', 'Chỉ Thủ thư mới có quyền lập phiếu mượn.');
    }
    let resolvedCardNumber = String(body.cardNumber ?? '').trim();
    const qrPayload = String(body.qrPayload ?? '').trim();

    if (qrPayload) {
      const parts = qrPayload.split('.');
      if (parts.length !== 4) {
        throw makeProblem(422, 'Unprocessable Entity', 'QR sai định dạng.', 'ERR_INVALID_QR');
      }
      const [cNum, tsStr, nonce, sig] = parts;
      const ts = Number(tsStr);
      if (signQr(cNum, ts, nonce) !== sig) {
        throw makeProblem(422, 'Unprocessable Entity', 'Chữ ký QR không hợp lệ.', 'ERR_INVALID_QR');
      }
      const nowSec = Math.floor(Date.now() / 1000);
      if (Math.abs(nowSec - ts) > db.settings.qrTtlSeconds) {
        throw makeProblem(422, 'Unprocessable Entity', 'QR hết hạn.', 'ERR_QR_EXPIRED');
      }
      if (usedNonces.has(nonce)) {
        throw makeProblem(422, 'Unprocessable Entity', 'QR đã sử dụng.', 'ERR_QR_ALREADY_USED');
      }
      usedNonces.set(nonce, nowSec);
      resolvedCardNumber = cNum;
    }

    const reader = db.readers.find((r) => r.card.cardNumber === resolvedCardNumber);
    if (!reader) {
      throw makeProblem(404, 'Not Found', 'Không tìm thấy thẻ bạn đọc.');
    }
    if (reader.card.status !== 'Active') {
      throw makeProblem(422, 'Unprocessable Entity', 'Thẻ không hoạt động.', 'ERR_CARD_INACTIVE');
    }
    if (new Date(reader.card.expiryDate).getTime() < Date.now()) {
      throw makeProblem(422, 'Unprocessable Entity', 'Thẻ hết hạn.', 'ERR_CARD_EXPIRED');
    }
    const hasUnpaid = db.fines.some((f) => f.readerId === reader.id && f.status === 'Unpaid');
    if (hasUnpaid) {
      throw makeProblem(422, 'Unprocessable Entity', 'Nợ phạt chưa thanh toán.', 'ERR_UNPAID_FINES');
    }

    const requestedCodes = (body.copyCodes as string[]).map((c) => c.trim().toUpperCase());
    const currentActiveCount = db.loanItems.filter((li) => {
      const l = db.loans.find((x) => x.id === li.loanId);
      return l?.readerId === reader.id && li.status !== 'Returned';
    }).length;
    if (currentActiveCount + requestedCodes.length > db.settings.maxBooksPerReader) {
      throw makeProblem(422, 'Unprocessable Entity', 'Vượt quá giới hạn mượn.', 'ERR_MAX_LOAN_EXCEEDED');
    }

    const copies = requestedCodes.map((code) => {
      const c = db.copies.find((x) => x.copyCode === code);
      if (!c) throw makeProblem(404, 'Not Found', `Không tìm thấy mã bản sao ${code}.`);
      const reservedForThisReader = db.reservations.find(
        (res) =>
          res.assignedCopyId === c.id &&
          res.readerId === reader.id &&
          res.status === 'ReadyForPickup'
      );
      if (c.status !== 'Available' && !reservedForThisReader) {
        throw makeProblem(422, 'Unprocessable Entity', `Bản ${code} không sẵn sàng.`, 'ERR_COPY_NOT_AVAILABLE');
      }
      return { copy: c, reservation: reservedForThisReader };
    });

    const loanId = `l-${Date.now()}`;
    const newLoan: DbLoan = {
      id: loanId,
      readerId: reader.id,
      librarianId: currentUser.id,
      borrowDate: new Date().toISOString(),
      note: (body.note as string) || null,
    };
    db.loans.push(newLoan);

    copies.forEach(({ copy, reservation }, idx) => {
      copy.status = 'Borrowed';
      if (reservation) reservation.status = 'Fulfilled';
      db.loanItems.push({
        id: `li-${Date.now()}-${idx}`,
        loanId,
        bookCopyId: copy.id,
        dueDate: daysFromNow(db.settings.defaultLoanDays),
        returnDate: null,
        renewalCount: 0,
        status: 'Borrowed',
      });
    });

    return okResponse(buildLoanDto(newLoan), 201, config);
  }

  if (method === 'POST' && path === '/loans/return') {
    if (currentUser.role !== 'Librarian') {
      throw makeProblem(403, 'Forbidden', 'Chỉ Thủ thư được xử lý trả sách.');
    }
    const copyCode = String(body.copyCode).trim().toUpperCase();
    const condition = String(body.condition) as 'Normal' | 'Damaged' | 'Lost';
    const copy = db.copies.find((c) => c.copyCode === copyCode);
    if (!copy) throw makeProblem(404, 'Not Found', `Không tìm thấy bản sao ${copyCode}.`);

    const openItem = db.loanItems.find(
      (li) => li.bookCopyId === copy.id && li.status !== 'Returned'
    );
    if (!openItem) {
      throw makeProblem(422, 'Unprocessable Entity', 'Bản sao đã trả trước đó.', 'ERR_ALREADY_RETURNED');
    }

    const loan = db.loans.find((l) => l.id === openItem.loanId)!;
    const book = db.books.find((b) => b.id === copy.bookId)!;
    const now = new Date();
    openItem.returnDate = now.toISOString();
    openItem.status = 'Returned';

    let generatedFine: { id: string; reason: 'Overdue' | 'Damaged' | 'Lost'; amount: number; status: 'Unpaid' | 'Paid' } | null = null;
    const overdueMs = now.getTime() - new Date(openItem.dueDate).getTime();
    if (overdueMs > 0) {
      const days = Math.ceil(overdueMs / 86_400_000);
      const amount = Math.min(days * db.settings.finePerDay, book.price);
      const fine: DbFine = {
        id: `f-${Date.now()}`,
        readerId: loan.readerId,
        loanItemId: openItem.id,
        reason: 'Overdue',
        amount,
        status: 'Unpaid',
        createdAt: now.toISOString(),
      };
      db.fines.push(fine);
      generatedFine = { id: fine.id, reason: 'Overdue', amount, status: 'Unpaid' };
    }

    let assignedReservation: { reservationId: string; readerName: string; cardNumber: string; holdExpiresAt: string } | null = null;

    if (condition === 'Damaged' || condition === 'Lost') {
      copy.status = condition;
      const factor = condition === 'Lost' ? db.settings.lostFineFactor : db.settings.damagedFineFactor;
      const amount = Math.round(book.price * factor);
      const fine: DbFine = {
        id: `f-${Date.now() + 1}`,
        readerId: loan.readerId,
        loanItemId: openItem.id,
        reason: condition,
        amount,
        status: 'Unpaid',
        createdAt: now.toISOString(),
      };
      db.fines.push(fine);
      generatedFine = { id: fine.id, reason: condition, amount, status: 'Unpaid' };
    } else {
      const nextRes = db.reservations
        .filter((r) => r.bookId === book.id && r.status === 'Pending')
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];

      if (nextRes) {
        copy.status = 'Reserved';
        nextRes.status = 'ReadyForPickup';
        nextRes.assignedCopyId = copy.id;
        nextRes.holdExpiresAt = new Date(
          now.getTime() + db.settings.reservationHoldHours * 3_600_000
        ).toISOString();
        const resReader = db.readers.find((r) => r.id === nextRes.readerId)!;
        assignedReservation = {
          reservationId: nextRes.id,
          readerName: resReader.fullName,
          cardNumber: resReader.card.cardNumber,
          holdExpiresAt: nextRes.holdExpiresAt,
        };
      } else {
        copy.status = 'Available';
      }
    }

    return okResponse({
      loanItem: {
        id: openItem.id,
        loanId: openItem.loanId,
        bookId: book.id,
        bookTitle: book.title,
        bookCopyId: copy.id,
        copyCode: copy.copyCode,
        dueDate: openItem.dueDate,
        returnDate: openItem.returnDate,
        renewalCount: openItem.renewalCount,
        status: openItem.status,
      },
      generatedFine,
      assignedReservation,
    }, 200, config);
  }

  if (method === 'POST' && /^\/loan-items\/[^/]+\/renew$/.test(path)) {
    const itemId = path.split('/')[2];
    const item = db.loanItems.find((li) => li.id === itemId);
    if (!item || item.status === 'Returned') {
      throw makeProblem(404, 'Not Found', 'Không tìm thấy mục mượn đang mở.');
    }
    const loan = db.loans.find((l) => l.id === item.loanId)!;
    const reader = db.readers.find((r) => r.id === loan.readerId)!;
    if (currentUser.role === 'Reader' && reader.userId !== currentUser.id) {
      throw makeProblem(403, 'Forbidden', 'Bạn không có quyền gia hạn phiếu của người khác.');
    }
    if (new Date(item.dueDate).getTime() < Date.now()) {
      throw makeProblem(422, 'Unprocessable Entity', 'Quá hạn.', 'ERR_LOAN_OVERDUE_RENEW');
    }
    if (item.renewalCount >= db.settings.maxRenewals) {
      throw makeProblem(422, 'Unprocessable Entity', 'Hết lượt.', 'ERR_RENEWAL_LIMIT_REACHED');
    }
    const copy = db.copies.find((c) => c.id === item.bookCopyId)!;
    if (db.reservations.some((r) => r.bookId === copy.bookId && r.status === 'Pending')) {
      throw makeProblem(422, 'Unprocessable Entity', 'Có người đặt trước.', 'ERR_BOOK_HAS_RESERVATION');
    }
    if (reader.card.status !== 'Active') {
      throw makeProblem(422, 'Unprocessable Entity', 'Thẻ bị khóa.', 'ERR_CARD_INACTIVE');
    }
    if (db.fines.some((f) => f.readerId === reader.id && f.status === 'Unpaid')) {
      throw makeProblem(422, 'Unprocessable Entity', 'Còn nợ phạt.', 'ERR_UNPAID_FINES');
    }

    item.renewalCount += 1;
    item.dueDate = new Date(
      new Date(item.dueDate).getTime() + db.settings.defaultLoanDays * 86_400_000
    ).toISOString();
    const book = db.books.find((b) => b.id === copy.bookId)!;
    return okResponse({
      id: item.id,
      loanId: item.loanId,
      bookId: book.id,
      bookTitle: book.title,
      bookCopyId: copy.id,
      copyCode: copy.copyCode,
      dueDate: item.dueDate,
      returnDate: null,
      renewalCount: item.renewalCount,
      status: item.status,
    }, 200, config);
  }

  // RESERVATIONS
  if (method === 'GET' && path === '/reservations/me') {
    const reader = db.readers.find((r) => r.userId === currentUser.id);
    if (!reader) return okResponse([], 200, config);
    return okResponse(
      db.reservations.filter((r) => r.readerId === reader.id).map(buildReservationDto),
      200,
      config
    );
  }

  if (method === 'GET' && path === '/reservations') {
    const status = String(params.status ?? '');
    const search = String(params.search ?? '').toLowerCase();
    let list = db.reservations.map(buildReservationDto);
    if (status) list = list.filter((r) => r.status === status);
    if (search) {
      list = list.filter(
        (r) =>
          r.readerName.toLowerCase().includes(search) ||
          r.bookTitle.toLowerCase().includes(search) ||
          r.cardNumber.toLowerCase().includes(search)
      );
    }
    return okResponse(list, 200, config);
  }

  if (method === 'POST' && path === '/reservations') {
    const reader = db.readers.find((r) => r.userId === currentUser.id);
    if (!reader) throw makeProblem(403, 'Forbidden', 'Chỉ bạn đọc mới có thể đặt trước.');
    const bookId = String(body.bookId);
    const availableCount = db.copies.filter(
      (c) => c.bookId === bookId && c.status === 'Available'
    ).length;
    if (availableCount > 0) {
      throw makeProblem(422, 'Unprocessable Entity', 'Còn bản sẵn sàng.', 'ERR_COPIES_STILL_AVAILABLE');
    }
    if (
      db.reservations.some(
        (r) =>
          r.bookId === bookId &&
          r.readerId === reader.id &&
          (r.status === 'Pending' || r.status === 'ReadyForPickup')
      )
    ) {
      throw makeProblem(422, 'Unprocessable Entity', 'Đã đặt trước rồi.', 'ERR_DUPLICATE_RESERVATION');
    }
    const res: DbReservation = {
      id: `res-${Date.now()}`,
      bookId,
      readerId: reader.id,
      assignedCopyId: null,
      createdAt: new Date().toISOString(),
      holdExpiresAt: null,
      status: 'Pending',
    };
    db.reservations.push(res);
    return okResponse(buildReservationDto(res), 201, config);
  }

  if (method === 'POST' && /^\/reservations\/[^/]+\/cancel$/.test(path)) {
    const id = path.split('/')[2];
    const res = db.reservations.find((r) => r.id === id);
    if (!res) throw makeProblem(404, 'Not Found', 'Không tìm thấy yêu cầu đặt trước.');
    if (res.assignedCopyId) {
      const copy = db.copies.find((c) => c.id === res.assignedCopyId);
      if (copy && copy.status === 'Reserved') copy.status = 'Available';
    }
    res.status = 'Cancelled';
    return okResponse({}, 200, config);
  }

  // FINES
  if (method === 'GET' && path === '/fines/me') {
    const reader = db.readers.find((r) => r.userId === currentUser.id);
    if (!reader) return okResponse([], 200, config);
    return okResponse(
      db.fines.filter((f) => f.readerId === reader.id).map(buildFineDto),
      200,
      config
    );
  }

  if (method === 'GET' && path === '/fines') {
    const status = String(params.status ?? '');
    const search = String(params.search ?? '').toLowerCase();
    let list = db.fines.map(buildFineDto);
    if (status) list = list.filter((f) => f.status === status);
    if (search) {
      list = list.filter(
        (f) =>
          f.readerName.toLowerCase().includes(search) ||
          f.bookTitle.toLowerCase().includes(search) ||
          f.cardNumber.toLowerCase().includes(search)
      );
    }
    return okResponse(list, 200, config);
  }

  if (method === 'POST' && /^\/fines\/[^/]+\/pay$/.test(path)) {
    if (currentUser.role !== 'Librarian') {
      throw makeProblem(403, 'Forbidden', 'Chỉ Thủ thư được phép xác nhận thu tiền phạt.');
    }
    const id = path.split('/')[2];
    const fine = db.fines.find((f) => f.id === id);
    if (!fine) throw makeProblem(404, 'Not Found', 'Không tìm thấy khoản phạt.');
    fine.status = 'Paid';
    fine.paidAt = new Date().toISOString();
    fine.collectedById = currentUser.id;
    return okResponse(buildFineDto(fine), 200, config);
  }

  // REPORTS
  if (method === 'GET' && path === '/reports/dashboard') {
    const activeItems = db.loanItems.filter((li) => li.status !== 'Returned');
    const overdueItems = activeItems
      .filter((li) => new Date(li.dueDate).getTime() < Date.now())
      .map((li) => {
        const loan = db.loans.find((l) => l.id === li.loanId)!;
        const reader = db.readers.find((r) => r.id === loan.readerId)!;
        const copy = db.copies.find((c) => c.id === li.bookCopyId)!;
        const book = db.books.find((b) => b.id === copy.bookId)!;
        const overdueDays = Math.max(
          1,
          Math.ceil((Date.now() - new Date(li.dueDate).getTime()) / 86_400_000)
        );
        return {
          loanItemId: li.id,
          bookTitle: book.title,
          copyCode: copy.copyCode,
          readerName: reader.fullName,
          phone: reader.phone,
          email: reader.email,
          dueDate: li.dueDate,
          overdueDays,
          estimatedFine: Math.min(overdueDays * db.settings.finePerDay, book.price),
        };
      });

    return okResponse({
      activeLoans: activeItems.length,
      overdueCount: overdueItems.length,
      totalFinesCollected: db.fines
        .filter((f) => f.status === 'Paid')
        .reduce((s, f) => s + f.amount, 0),
      totalFinesUnpaid: db.fines
        .filter((f) => f.status === 'Unpaid')
        .reduce((s, f) => s + f.amount, 0),
      totalBooks: db.books.filter((b) => !b.isDeleted).length,
      totalReaders: db.readers.length,
      topBooks: db.books
        .filter((b) => !b.isDeleted)
        .slice(0, 4)
        .map((b, i) => ({
          bookId: b.id,
          title: b.title,
          authorName: db.authors.find((a) => a.id === b.authorId)?.name ?? '',
          borrowCount: 28 - i * 5,
        })),
      topReaders: db.readers.map((r, i) => ({
        readerId: r.id,
        fullName: r.fullName,
        studentCode: r.studentCode,
        borrowCount: 14 - i * 4,
      })),
      overdueItems,
      monthlyTrend: [
        { month: 'T7', loans: 86, returns: 79 },
        { month: 'T8', loans: 112, returns: 104 },
        { month: 'T9', loans: 148, returns: 136 },
        { month: 'T10', loans: 164, returns: 158 },
        { month: 'T11', loans: 192, returns: 181 },
        { month: 'T12', loans: 135, returns: 120 },
      ],
      categoryForecast: db.categories.map((c, i) => {
        const avail = db.copies.filter((cp) => {
          const bk = db.books.find((b) => b.id === cp.bookId);
          return bk?.categoryId === c.id && cp.status === 'Available';
        }).length;
        const avg = 18 - i * 4;
        const predicted = Math.round(avg * 1.15);
        return {
          categoryName: c.name,
          avgMonthlyBorrows: avg,
          predictedNextMonth: predicted,
          currentAvailable: avail,
          recommendedPurchase: Math.max(0, Math.ceil((predicted - avail) / 5)),
        };
      }),
    }, 200, config);
  }

  // AI BOOK ADVISOR (EXT-02)
  if (method === 'POST' && path === '/advisor/recommend') {
    const prompt = String(body.prompt ?? '').toLowerCase();
    const keywords = prompt.split(/\s+/).filter((w) => w.length > 2);
    const allBooks = db.books.filter((b) => !b.isDeleted).map(buildBookDto);

    const scored = allBooks
      .map((b) => {
        const hay = `${b.title} ${b.authorName} ${b.categoryName} ${b.description ?? ''}`.toLowerCase();
        const hits = keywords.filter((kw) => hay.includes(kw)).length;
        return { book: b, hits };
      })
      .sort((a, b) => b.hits - a.hits);

    const picked = (scored.some((s) => s.hits > 0)
      ? scored.filter((s) => s.hits > 0)
      : scored
    ).slice(0, 3);

    return okResponse({
      isFallbackUsed: false,
      answer: `Dựa trên danh mục tài liệu hiện có tại Thư viện LibHub, tôi gợi ý ${picked.length} đầu sách phù hợp nhất với yêu cầu của bạn (kèm số bản sao sẵn sàng hiện tại):`,
      recommendedBooks: picked.map(({ book }) => ({
        id: book.id,
        title: book.title,
        authorName: book.authorName,
        categoryName: book.categoryName,
        availableCopies: book.availableCopies,
        totalCopies: book.totalCopies,
        reason: book.description || `Tài liệu chuyên ngành ${book.categoryName} của ${book.authorName}.`,
      })),
    }, 200, config);
  }

  // NOTIFICATIONS (EXT-04)
  if (method === 'GET' && path === '/notifications/me') {
    return okResponse(
      db.notifications.filter((n) => n.userId === currentUser.id),
      200,
      config
    );
  }
  if (method === 'PATCH' && /^\/notifications\/[^/]+\/read$/.test(path)) {
    const id = path.split('/')[2];
    const n = db.notifications.find((x) => x.id === id);
    if (n) n.isRead = true;
    return okResponse({}, 200, config);
  }
  if (method === 'POST' && path === '/notifications/me/read-all') {
    db.notifications.filter((n) => n.userId === currentUser.id).forEach((n) => {
      n.isRead = true;
    });
    return okResponse({}, 200, config);
  }

  // SETTINGS & STAFF
  if (method === 'GET' && path === '/settings') {
    return okResponse(db.settings, 200, config);
  }
  if (method === 'PUT' && path === '/settings') {
    if (currentUser.role !== 'Admin') {
      throw makeProblem(403, 'Forbidden', 'Chỉ Admin được phép cập nhật tham số hệ thống.');
    }
    Object.assign(db.settings, body);
    return okResponse(db.settings, 200, config);
  }

  if (method === 'GET' && path === '/users/staff') {
    if (currentUser.role !== 'Admin') {
      throw makeProblem(403, 'Forbidden', 'Chỉ Admin được quản lý nhân sự.');
    }
    return okResponse(
      db.users
        .filter((u) => u.role === 'Admin' || u.role === 'Librarian')
        .map((u) => ({
          id: u.id,
          username: u.username,
          fullName: u.fullName,
          email: u.email,
          role: u.role,
          isActive: u.isActive,
        })),
      200,
      config
    );
  }

  if (method === 'POST' && path === '/users/staff') {
    if (currentUser.role !== 'Admin') {
      throw makeProblem(403, 'Forbidden', 'Chỉ Admin được tạo tài khoản nhân sự.');
    }
    const username = String(body.username);
    if (db.users.some((u) => u.username === username)) {
      throw makeProblem(409, 'Conflict', 'Tên đăng nhập đã tồn tại.');
    }
    const role = body.role as 'Admin' | 'Librarian';
    const newStaff: DbUser = {
      id: `u-${Date.now()}`,
      username,
      password: String(body.password),
      fullName: String(body.fullName),
      email: String(body.email),
      role,
      permissions: ROLE_DEFAULT_PERMISSIONS[role],
      isActive: true,
    };
    db.users.push(newStaff);
    return okResponse({
      id: newStaff.id,
      username: newStaff.username,
      fullName: newStaff.fullName,
      email: newStaff.email,
      role: newStaff.role,
      isActive: newStaff.isActive,
    }, 201, config);
  }

  if (method === 'PATCH' && /^\/users\/staff\/[^/]+\/toggle-active$/.test(path)) {
    if (currentUser.role !== 'Admin') {
      throw makeProblem(403, 'Forbidden', 'Chỉ Admin được thay đổi trạng thái nhân sự.');
    }
    const id = path.split('/')[3];
    const staff = db.users.find((u) => u.id === id);
    if (!staff) throw makeProblem(404, 'Not Found', 'Không tìm thấy tài khoản.');
    staff.isActive = !staff.isActive;
    return okResponse({
      id: staff.id,
      username: staff.username,
      fullName: staff.fullName,
      email: staff.email,
      role: staff.role,
      isActive: staff.isActive,
    }, 200, config);
  }

  throw makeProblem(404, 'Not Found', `Endpoint ${method} ${path} chưa được đăng ký.`);
}
