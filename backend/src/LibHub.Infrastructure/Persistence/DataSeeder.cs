using LibHub.Domain.Entities;
using LibHub.Domain.Enums;
using LibHub.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace LibHub.Infrastructure.Persistence;

public static class DataSeeder
{
    private static class SeedIds
    {
        public static readonly Guid Author1 = Guid.Parse("11111111-1111-1111-1111-111111111101");
        public static readonly Guid Author2 = Guid.Parse("11111111-1111-1111-1111-111111111102");
        public static readonly Guid Author3 = Guid.Parse("11111111-1111-1111-1111-111111111103");
        public static readonly Guid Author4 = Guid.Parse("11111111-1111-1111-1111-111111111104");
        public static readonly Guid Author5 = Guid.Parse("11111111-1111-1111-1111-111111111105");
        public static readonly Guid Author6 = Guid.Parse("11111111-1111-1111-1111-111111111106");
        public static readonly Guid Author7 = Guid.Parse("11111111-1111-1111-1111-111111111107");
        public static readonly Guid Author8 = Guid.Parse("11111111-1111-1111-1111-111111111108");
        public static readonly Guid Author9 = Guid.Parse("11111111-1111-1111-1111-111111111109");
        public static readonly Guid Author10 = Guid.Parse("11111111-1111-1111-1111-111111111110");
        public static readonly Guid Author11 = Guid.Parse("11111111-1111-1111-1111-111111111111");
        public static readonly Guid Author12 = Guid.Parse("11111111-1111-1111-1111-111111111112");
        public static readonly Guid Author13 = Guid.Parse("11111111-1111-1111-1111-111111111113");
        public static readonly Guid Author14 = Guid.Parse("11111111-1111-1111-1111-111111111114");
        public static readonly Guid Author15 = Guid.Parse("11111111-1111-1111-1111-111111111115");

        public static readonly Guid Cat1 = Guid.Parse("22222222-2222-2222-2222-222222222201");
        public static readonly Guid Cat2 = Guid.Parse("22222222-2222-2222-2222-222222222202");
        public static readonly Guid Cat3 = Guid.Parse("22222222-2222-2222-2222-222222222203");
        public static readonly Guid Cat4 = Guid.Parse("22222222-2222-2222-2222-222222222204");
        public static readonly Guid Cat5 = Guid.Parse("22222222-2222-2222-2222-222222222205");
        public static readonly Guid Cat6 = Guid.Parse("22222222-2222-2222-2222-222222222206");
        public static readonly Guid Cat7 = Guid.Parse("22222222-2222-2222-2222-222222222207");
        public static readonly Guid Cat8 = Guid.Parse("22222222-2222-2222-2222-222222222208");

        public static Guid Book(int index) => Guid.Parse($"33333333-3333-3333-3333-3333333333{index:D2}");
        public static Guid Copy(int index) => Guid.Parse($"44444444-4444-4444-4444-4444444444{index:D2}");
        public static Guid Reader(int index) => Guid.Parse($"55555555-5555-5555-5555-5555555555{index:D2}");
        public static Guid Card(int index) => Guid.Parse($"66666666-6666-6666-6666-6666666666{index:D2}");
        public static Guid Loan(int index) => Guid.Parse($"77777777-7777-7777-7777-7777777777{index:D2}");
        public static Guid LoanItem(int index) => Guid.Parse($"88888888-8888-8888-8888-8888888888{index:D2}");
        public static Guid Reservation(int index) => Guid.Parse($"99999999-9999-9999-9999-9999999999{index:D2}");
        public static Guid Fine(int index) => index == 1
            ? Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
            : Guid.Parse($"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa{index:D2}");
        public static Guid Notification(int index) => Guid.Parse($"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb{index:D2}");
    }

    public static async Task SeedAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        if (db.Database.IsRelational())
        {
            await db.Database.MigrateAsync();
        }
        else
        {
            await db.Database.EnsureCreatedAsync();
        }

        // 1. Seed Roles
        foreach (var roleName in new[] { "Admin", "Librarian", "Reader" })
        {
            if (!await roleManager.RoleExistsAsync(roleName))
            {
                await roleManager.CreateAsync(new IdentityRole<Guid>(roleName));
            }
        }

        // 2. Seed System Settings
        var defaultSettings = new[]
        {
            new SystemSetting("MaxBooksPerReader", "5", "Số sách tối đa được mượn đồng thời (QT01)"),
            new SystemSetting("DefaultLoanDays", "14", "Số ngày mượn mặc định (QT03)"),
            new SystemSetting("MaxRenewals", "2", "Số lần gia hạn tối đa mỗi cuốn (QT03)"),
            new SystemSetting("FinePerDay", "2000", "Mức phạt trễ hạn mỗi ngày (VNĐ - QT04)"),
            new SystemSetting("LostFineFactor", "1.5", "Hệ số phạt mất sách (QT07)"),
            new SystemSetting("DamagedFineFactor", "0.5", "Hệ số phạt làm hỏng sách (QT07)"),
            new SystemSetting("QrTtlSeconds", "60", "Thời gian sống mã QR động (giây - QT09)"),
            new SystemSetting("ReservationHoldHours", "48", "Thời gian giữ chỗ đặt trước (giờ - QT08)")
        };
        var existingSettingKeys = await db.SystemSettings.Select(s => s.Key).ToHashSetAsync();
        var missingSettings = defaultSettings.Where(s => !existingSettingKeys.Contains(s.Key)).ToList();
        if (missingSettings.Count > 0)
        {
            db.SystemSettings.AddRange(missingSettings);
            await db.SaveChangesAsync();
        }

        // 3. Seed Users (Admin, Librarians, Readers)
        var adminUser = await EnsureUserAsync(userManager, "admin", "Admin@123", "TS. Nguyễn Minh Quản", "admin@dthu.edu.vn", "Admin");
        var librarian1 = await EnsureUserAsync(userManager, "librarian", "Lib@12345", "Lê Thị Thu Hà", "ha.le@dthu.edu.vn", "Librarian");
        var librarian2 = await EnsureUserAsync(userManager, "librarian2", "Lib@12345", "Phạm Quốc Bảo", "bao.pham@dthu.edu.vn", "Librarian");
        await EnsureUserAsync(userManager, "librarian3", "Lib@12345", "Võ Thị Minh Châu", "chau.vo@dthu.edu.vn", "Librarian");

        var readerUsers = new Dictionary<int, ApplicationUser>
        {
            [1] = await EnsureUserAsync(userManager, "sv2026001", "Reader@123", "Trần Hoàng Phúc", "0024410001@student.dthu.edu.vn", "Reader"),
            [2] = await EnsureUserAsync(userManager, "sv2026002", "Reader@123", "Nguyễn Ngọc Mai", "0024410002@student.dthu.edu.vn", "Reader"),
            [3] = await EnsureUserAsync(userManager, "sv2026003", "Reader@123", "Lê Minh Khôi", "0024410003@student.dthu.edu.vn", "Reader"),
            [4] = await EnsureUserAsync(userManager, "sv2026004", "Reader@123", "Phạm Thảo Vy", "0024410004@student.dthu.edu.vn", "Reader"),
            [5] = await EnsureUserAsync(userManager, "sv2026005", "Reader@123", "Huỳnh Tấn Phát", "0024410005@student.dthu.edu.vn", "Reader"),
            [6] = await EnsureUserAsync(userManager, "sv2026006", "Reader@123", "Võ Thị Bích Trâm", "0024410006@student.dthu.edu.vn", "Reader"),
            [7] = await EnsureUserAsync(userManager, "sv2026007", "Reader@123", "Đặng Quốc Huy", "0024410007@student.dthu.edu.vn", "Reader"),
            [8] = await EnsureUserAsync(userManager, "sv2026008", "Reader@123", "Bùi Khánh Linh", "0024410008@student.dthu.edu.vn", "Reader"),
            [9] = await EnsureUserAsync(userManager, "sv2026009", "Reader@123", "Ngô Gia Bảo", "0024410009@student.dthu.edu.vn", "Reader"),
            [10] = await EnsureUserAsync(userManager, "sv2026010", "Reader@123", "Trương Mỹ Duyên", "0024410010@student.dthu.edu.vn", "Reader"),
            [11] = await EnsureUserAsync(userManager, "sv2026011", "Reader@123", "Phan Anh Tuấn", "0024410011@student.dthu.edu.vn", "Reader"),
            [12] = await EnsureUserAsync(userManager, "sv2026012", "Reader@123", "Đỗ Thanh Ngân", "0024410012@student.dthu.edu.vn", "Reader")
        };

        var now = DateTime.UtcNow;

        // 4. Seed Authors & Categories
        await SeedAuthorsAsync(db);
        await SeedCategoriesAsync(db);

        // 5. Seed Books & BookCopies
        await SeedBooksAsync(db);
        await SeedBookCopiesAsync(db);

        // 6. Seed Readers & LibraryCards
        await SeedReadersAndCardsAsync(db, readerUsers, now);

        // 7. Seed Loans & LoanItems (6-month realistic circulation history + active/overdue loans)
        await SeedLoansAndItemsAsync(db, librarian1.Id, librarian2.Id, now);

        // 8. Seed Reservations
        await SeedReservationsAsync(db, now);

        // 9. Seed Fines (Paid history + active Unpaid fines)
        await SeedFinesAsync(db, librarian1.Id, librarian2.Id, now);

        // 10. Seed Notifications
        await SeedNotificationsAsync(db, adminUser.Id, librarian1.Id, librarian2.Id, readerUsers, now);
    }

    private static async Task SeedAuthorsAsync(ApplicationDbContext db)
    {
        var authors = new[]
        {
            new Author(SeedIds.Author1, "Robert C. Martin", "Tác giả Clean Code, Clean Architecture"),
            new Author(SeedIds.Author2, "Martin Kleppmann", "Chuyên gia Hệ thống Phân tán & CSDL"),
            new Author(SeedIds.Author3, "Eric Evans", "Domain-Driven Design"),
            new Author(SeedIds.Author4, "Stuart Russell & Peter Norvig", "Trí tuệ nhân tạo hiện đại"),
            new Author(SeedIds.Author5, "Thomas H. Cormen", "Đồng tác giả giáo trình kinh điển Introduction to Algorithms (CLRS)"),
            new Author(SeedIds.Author6, "Andrew S. Tanenbaum", "Giáo sư Khoa học Máy tính, chuyên gia Hệ điều hành & Mạng máy tính"),
            new Author(SeedIds.Author7, "Ian Goodfellow", "Tác giả sách chuyên khảo Deep Learning và cha đẻ kiến trúc GAN"),
            new Author(SeedIds.Author8, "TS. Lê Minh Hoàng", "Giảng viên chuyên ngành giải thuật và lập trình thi đấu"),
            new Author(SeedIds.Author9, "GS. Nguyễn Văn Hộ", "Tác giả giáo trình Xác suất Thống kê và Toán ứng dụng đại học"),
            new Author(SeedIds.Author10, "Daniel Kahneman", "Nhà tâm lý học nhận thức đoạt giải Nobel Kinh tế"),
            new Author(SeedIds.Author11, "Philip Kotler", "Giáo sư Marketing hiện đại và quản trị thương hiệu"),
            new Author(SeedIds.Author12, "Clayton M. Christensen", "Giáo sư Harvard Business School, tác giả Đổi mới sáng tạo đột phá"),
            new Author(SeedIds.Author13, "Raymond Murphy", "Tác giả bộ sách ngữ pháp tiếng Anh chuẩn Cambridge"),
            new Author(SeedIds.Author14, "Nguyễn Nhật Ánh", "Nhà văn Việt Nam đương đại với nhiều tác phẩm dành cho sinh viên"),
            new Author(SeedIds.Author15, "Abraham Silberschatz", "Tác giả Database System Concepts và Operating System Concepts")
        };

        var existingIds = await db.Authors.Select(a => a.Id).ToHashSetAsync();
        var existingNames = await db.Authors.Select(a => a.Name).ToHashSetAsync(StringComparer.OrdinalIgnoreCase);
        var toAdd = authors.Where(a => !existingIds.Contains(a.Id) && !existingNames.Contains(a.Name)).ToList();
        if (toAdd.Count > 0)
        {
            db.Authors.AddRange(toAdd);
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedCategoriesAsync(ApplicationDbContext db)
    {
        var categories = new[]
        {
            new Category(SeedIds.Cat1, "Kỹ thuật Phần mềm", "Kiến trúc, OOP, Design Patterns"),
            new Category(SeedIds.Cat2, "Cơ sở Dữ liệu", "PostgreSQL, SQL, Hệ phân tán"),
            new Category(SeedIds.Cat3, "Trí tuệ Nhân tạo", "Machine Learning, AI, NLP"),
            new Category(SeedIds.Cat4, "Mạng & An toàn Thông tin", "Mạng máy tính, Hệ điều hành, An ninh mạng"),
            new Category(SeedIds.Cat5, "Khoa học Dữ liệu & Toán học", "Thuật toán, Cấu trúc dữ liệu, Xác suất Thống kê"),
            new Category(SeedIds.Cat6, "Kinh tế & Quản trị", "Quản trị kinh doanh, Marketing, Đổi mới sáng tạo"),
            new Category(SeedIds.Cat7, "Kỹ năng & Tư duy", "Tâm lý học hành vi, Phương pháp nghiên cứu"),
            new Category(SeedIds.Cat8, "Ngoại ngữ & Văn học", "Tiếng Anh học thuật và Văn học Việt Nam")
        };

        var existingIds = await db.Categories.Select(c => c.Id).ToHashSetAsync();
        var existingNames = await db.Categories.Select(c => c.Name).ToHashSetAsync(StringComparer.OrdinalIgnoreCase);
        var toAdd = categories.Where(c => !existingIds.Contains(c.Id) && !existingNames.Contains(c.Name)).ToList();
        if (toAdd.Count > 0)
        {
            db.Categories.AddRange(toAdd);
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedBooksAsync(ApplicationDbContext db)
    {
        var books = new[]
        {
            new Book(SeedIds.Book(1), "978-0134494166", "Clean Architecture: A Craftsman Guide", SeedIds.Author1, SeedIds.Cat1, "Prentice Hall", 2022, 380000m, null, "Nguyên lý thiết kế phân tầng Clean Architecture, SOLID và tách biệt Domain."),
            new Book(SeedIds.Book(2), "978-1449373320", "Designing Data-Intensive Applications", SeedIds.Author2, SeedIds.Cat2, "O'Reilly Media", 2023, 490000m, null, "Kiến trúc cơ sở dữ liệu PostgreSQL, Transaction ACID, Replication và Concurrency."),
            new Book(SeedIds.Book(3), "978-0321125217", "Domain-Driven Design", SeedIds.Author3, SeedIds.Cat1, "Addison-Wesley", 2021, 420000m, null, "Mô hình hóa thực thể miền, Aggregate Root và quy tắc nghiệp vụ hướng đối tượng."),
            new Book(SeedIds.Book(4), "978-0134610993", "Artificial Intelligence: A Modern Approach", SeedIds.Author4, SeedIds.Cat3, "Pearson", 2024, 550000m, null, "Giáo trình Trí tuệ nhân tạo, tìm kiếm, học máy và xử lý ngôn ngữ tự nhiên."),
            new Book(SeedIds.Book(5), "978-0132350884", "Clean Code: Nghệ thuật viết mã sạch", SeedIds.Author1, SeedIds.Cat1, "Prentice Hall", 2022, 350000m, null, "Kỹ thuật đặt tên, tách hàm, refactoring và kiểm thử đơn vị trong phát triển phần mềm."),
            new Book(SeedIds.Book(6), "978-0262046305", "Introduction to Algorithms (4th Edition)", SeedIds.Author5, SeedIds.Cat5, "MIT Press", 2023, 620000m, null, "Giáo trình chuẩn quốc tế về cấu trúc dữ liệu, quy hoạch động, đồ thị và phân tích độ phức tạp."),
            new Book(SeedIds.Book(7), "978-0133591620", "Modern Operating Systems", SeedIds.Author6, SeedIds.Cat4, "Pearson", 2022, 460000m, null, "Quản lý tiến trình, luồng, deadlock, bộ nhớ ảo và hệ thống tệp tin hiện đại."),
            new Book(SeedIds.Book(8), "978-0132126953", "Computer Networks (5th Edition)", SeedIds.Author6, SeedIds.Cat4, "Pearson", 2021, 440000m, null, "Kiến trúc TCP/IP, định tuyến mạng, tầng truyền tải và an toàn truyền thông dữ liệu."),
            new Book(SeedIds.Book(9), "978-0262035613", "Deep Learning: Lý thuyết và Ứng dụng", SeedIds.Author7, SeedIds.Cat3, "MIT Press", 2023, 520000m, null, "Mạng nơ-ron sâu, CNN, RNN, tối ưu hóa gradient và mô hình sinh sâu."),
            new Book(SeedIds.Book(10), "978-6049912344", "Giải thuật và Lập trình", SeedIds.Author8, SeedIds.Cat5, "NXB Đại học Sư phạm", 2023, 185000m, null, "Tuyển tập bài toán thuật toán nâng cao: quay lui, nhánh cận, đồ thị và cây phân đoạn."),
            new Book(SeedIds.Book(11), "978-6043219876", "Giáo trình Xác suất Thống kê Ứng dụng", SeedIds.Author9, SeedIds.Cat5, "NXB Giáo dục Việt Nam", 2024, 145000m, null, "Biến ngẫu nhiên, phân phối xác suất, ước lượng tham số và kiểm định giả thuyết thống kê."),
            new Book(SeedIds.Book(12), "978-6041185521", "Tư duy Nhanh và Chậm", SeedIds.Author10, SeedIds.Cat7, "NXB Thế giới", 2022, 210000m, null, "Khám phá hai hệ thống tư duy con người, thiên kiến nhận thức và ra quyết định hợp lý."),
            new Book(SeedIds.Book(13), "978-0134165462", "Principles of Marketing (18th Edition)", SeedIds.Author11, SeedIds.Cat6, "Pearson", 2023, 480000m, null, "Chiến lược marketing số, hành vi khách hàng và định vị giá trị thương hiệu bền vững."),
            new Book(SeedIds.Book(14), "978-1633691797", "Thế Lưỡng Nan Của Nhà Quản Trị", SeedIds.Author12, SeedIds.Cat6, "NXB Trẻ", 2021, 240000m, null, "Phân tích lý do doanh nghiệp hàng đầu thất bại trước công nghệ đổi mới đột phá."),
            new Book(SeedIds.Book(15), "978-1108457651", "English Grammar in Use (5th Edition)", SeedIds.Author13, SeedIds.Cat8, "Cambridge University Press", 2023, 260000m, null, "Tài liệu tự học và thực hành ngữ pháp tiếng Anh học thuật trình độ trung cấp."),
            new Book(SeedIds.Book(16), "978-6041142107", "Mắt Biếc", SeedIds.Author14, SeedIds.Cat8, "NXB Trẻ", 2022, 110000m, null, "Tiểu thuyết văn học Việt Nam giàu cảm xúc về tuổi học trò và ký ức quê hương."),
            new Book(SeedIds.Book(17), "978-6041098459", "Cho Tôi Xin Một Vé Đi Tuổi Thơ", SeedIds.Author14, SeedIds.Cat8, "NXB Trẻ", 2021, 95000m, null, "Câu chuyện dí dỏm và sâu lắng nhìn thế giới người lớn qua lăng kính tuổi thơ."),
            new Book(SeedIds.Book(18), "978-1260084504", "Database System Concepts (7th Edition)", SeedIds.Author15, SeedIds.Cat2, "McGraw-Hill", 2024, 510000m, null, "Mô hình quan hệ, chuẩn hóa lược đồ, lập chỉ mục B+Tree và xử lý giao dịch phân tán.")
        };

        var existingIds = await db.Books.Select(b => b.Id).ToHashSetAsync();
        var existingIsbns = await db.Books.Select(b => b.Isbn).ToHashSetAsync(StringComparer.OrdinalIgnoreCase);
        var toAdd = books.Where(b => !existingIds.Contains(b.Id) && !existingIsbns.Contains(b.Isbn)).ToList();
        if (toAdd.Count > 0)
        {
            db.Books.AddRange(toAdd);
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedBookCopiesAsync(ApplicationDbContext db)
    {
        // Lưu ý cho IntegrationTests:
        // - Book 1: BK001-C01 Borrowed, BK001-C02 Available, BK001-C03 Available
        // - Book 2: chỉ có duy nhất BK002-C01 Borrowed (không thêm bản Available để test trả sách kích hoạt đặt trước)
        // - Book 3: BK003-C01 Borrowed, BK003-C02 Available
        // - Book 4: BK004-C01 Available
        var copies = new[]
        {
            new BookCopy(SeedIds.Copy(1), SeedIds.Book(1), "BK001-C01", "Kệ A1 - Tầng 2", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(2), SeedIds.Book(1), "BK001-C02", "Kệ A1 - Tầng 2", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(3), SeedIds.Book(1), "BK001-C03", "Kệ A1 - Tầng 2", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(4), SeedIds.Book(2), "BK002-C01", "Kệ B2 - Tầng 2", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(5), SeedIds.Book(3), "BK003-C01", "Kệ A3 - Tầng 2", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(6), SeedIds.Book(3), "BK003-C02", "Kệ A3 - Tầng 2", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(7), SeedIds.Book(4), "BK004-C01", "Kệ C1 - Tầng 3", BookCopyStatus.Available),

            new BookCopy(SeedIds.Copy(8), SeedIds.Book(4), "BK004-C02", "Kệ C1 - Tầng 3", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(9), SeedIds.Book(5), "BK005-C01", "Kệ A2 - Tầng 2", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(10), SeedIds.Book(5), "BK005-C02", "Kệ A2 - Tầng 2", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(11), SeedIds.Book(5), "BK005-C03", "Kệ A2 - Tầng 2", BookCopyStatus.Available),

            // Book 6: hết sách (cả 3 bản đang được mượn) -> phù hợp với đặt trước Pending
            new BookCopy(SeedIds.Copy(12), SeedIds.Book(6), "BK006-C01", "Kệ D1 - Tầng 3", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(13), SeedIds.Book(6), "BK006-C02", "Kệ D1 - Tầng 3", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(14), SeedIds.Book(6), "BK006-C03", "Kệ D1 - Tầng 3", BookCopyStatus.Borrowed),

            new BookCopy(SeedIds.Copy(15), SeedIds.Book(7), "BK007-C01", "Kệ B4 - Tầng 2", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(16), SeedIds.Book(7), "BK007-C02", "Kệ B4 - Tầng 2", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(17), SeedIds.Book(8), "BK008-C01", "Kệ B5 - Tầng 2", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(18), SeedIds.Book(8), "BK008-C02", "Kệ B5 - Tầng 2", BookCopyStatus.Available),

            // Book 9: 1 bản đang mượn, 1 bản Reserved (đã gán cho đặt trước ReadyForPickup)
            new BookCopy(SeedIds.Copy(19), SeedIds.Book(9), "BK009-C01", "Kệ C2 - Tầng 3", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(20), SeedIds.Book(9), "BK009-C02", "Quầy giữ chỗ - Tầng 1", BookCopyStatus.Reserved),

            new BookCopy(SeedIds.Copy(21), SeedIds.Book(10), "BK010-C01", "Kệ D2 - Tầng 3", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(22), SeedIds.Book(10), "BK010-C02", "Kệ D2 - Tầng 3", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(23), SeedIds.Book(10), "BK010-C03", "Kho bảo trì", BookCopyStatus.Damaged),

            new BookCopy(SeedIds.Copy(24), SeedIds.Book(11), "BK011-C01", "Kệ D3 - Tầng 3", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(25), SeedIds.Book(11), "BK011-C02", "Kệ D3 - Tầng 3", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(26), SeedIds.Book(11), "BK011-C03", "Kệ D3 - Tầng 3", BookCopyStatus.Available),

            new BookCopy(SeedIds.Copy(27), SeedIds.Book(12), "BK012-C01", "Kệ E1 - Tầng 4", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(28), SeedIds.Book(12), "BK012-C02", "Kệ E1 - Tầng 4", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(29), SeedIds.Book(12), "BK012-C03", "Kệ E1 - Tầng 4", BookCopyStatus.Lost),

            new BookCopy(SeedIds.Copy(30), SeedIds.Book(13), "BK013-C01", "Kệ F1 - Tầng 4", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(31), SeedIds.Book(13), "BK013-C02", "Kệ F1 - Tầng 4", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(32), SeedIds.Book(14), "BK014-C01", "Kệ F2 - Tầng 4", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(33), SeedIds.Book(14), "BK014-C02", "Kệ F2 - Tầng 4", BookCopyStatus.Available),

            new BookCopy(SeedIds.Copy(34), SeedIds.Book(15), "BK015-C01", "Kệ G1 - Tầng 1", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(35), SeedIds.Book(15), "BK015-C02", "Kệ G1 - Tầng 1", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(36), SeedIds.Book(15), "BK015-C03", "Kệ G1 - Tầng 1", BookCopyStatus.Available),

            new BookCopy(SeedIds.Copy(37), SeedIds.Book(16), "BK016-C01", "Kệ G2 - Tầng 1", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(38), SeedIds.Book(16), "BK016-C02", "Kệ G2 - Tầng 1", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(39), SeedIds.Book(17), "BK017-C01", "Kệ G3 - Tầng 1", BookCopyStatus.Available),
            new BookCopy(SeedIds.Copy(40), SeedIds.Book(17), "BK017-C02", "Kệ G3 - Tầng 1", BookCopyStatus.Available),

            new BookCopy(SeedIds.Copy(41), SeedIds.Book(18), "BK018-C01", "Kệ B3 - Tầng 2", BookCopyStatus.Borrowed),
            new BookCopy(SeedIds.Copy(42), SeedIds.Book(18), "BK018-C02", "Kệ B3 - Tầng 2", BookCopyStatus.Available)
        };

        var existingIds = await db.BookCopies.Select(c => c.Id).ToHashSetAsync();
        var existingCodes = await db.BookCopies.Select(c => c.CopyCode).ToHashSetAsync(StringComparer.OrdinalIgnoreCase);
        var toAdd = copies.Where(c => !existingIds.Contains(c.Id) && !existingCodes.Contains(c.CopyCode)).ToList();
        if (toAdd.Count > 0)
        {
            db.BookCopies.AddRange(toAdd);
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedReadersAndCardsAsync(
        ApplicationDbContext db,
        IReadOnlyDictionary<int, ApplicationUser> readerUsers,
        DateTime now)
    {
        var specs = new[]
        {
            (Index: 1, Code: "0024410001", Name: "Trần Hoàng Phúc", Class: "ĐHCNTT23A", Phone: "0907112233", Rate: 0.05, Card: "LIB20260001", IssuedDays: -120, ExpiryDays: 240, Status: CardStatus.Active),
            (Index: 2, Code: "0024410002", Name: "Nguyễn Ngọc Mai", Class: "ĐHCNTT23B", Phone: "0908445566", Rate: 0.34, Card: "LIB20260002", IssuedDays: -200, ExpiryDays: 165, Status: CardStatus.Active),
            (Index: 3, Code: "0024410003", Name: "Lê Minh Khôi", Class: "ĐHKTPM24A", Phone: "0912345678", Rate: 0.00, Card: "LIB20260003", IssuedDays: -180, ExpiryDays: 185, Status: CardStatus.Active),
            (Index: 4, Code: "0024410004", Name: "Phạm Thảo Vy", Class: "ĐHCNTT23A", Phone: "0938765432", Rate: 0.08, Card: "LIB20260004", IssuedDays: -150, ExpiryDays: 215, Status: CardStatus.Active),
            (Index: 5, Code: "0024410005", Name: "Huỳnh Tấn Phát", Class: "ĐHKHDL24A", Phone: "0977123456", Rate: 0.25, Card: "LIB20260005", IssuedDays: -210, ExpiryDays: 155, Status: CardStatus.Active),
            (Index: 6, Code: "0024410006", Name: "Võ Thị Bích Trâm", Class: "ĐHQTKD23A", Phone: "0909888777", Rate: 0.00, Card: "LIB20260006", IssuedDays: -95, ExpiryDays: 270, Status: CardStatus.Active),
            (Index: 7, Code: "0024410007", Name: "Đặng Quốc Huy", Class: "ĐHCNTT23B", Phone: "0918223344", Rate: 0.15, Card: "LIB20260007", IssuedDays: -240, ExpiryDays: 125, Status: CardStatus.Active),
            (Index: 8, Code: "0024410008", Name: "Bùi Khánh Linh", Class: "ĐHNN22B", Phone: "0389112244", Rate: 0.00, Card: "LIB20260008", IssuedDays: -355, ExpiryDays: 10, Status: CardStatus.Active),
            (Index: 9, Code: "0024410009", Name: "Ngô Gia Bảo", Class: "ĐHTOAN23A", Phone: "0945667788", Rate: 0.10, Card: "LIB20260009", IssuedDays: -130, ExpiryDays: 235, Status: CardStatus.Active),
            (Index: 10, Code: "0024410010", Name: "Trương Mỹ Duyên", Class: "ĐHQTKD23B", Phone: "0868334455", Rate: 0.04, Card: "LIB20260010", IssuedDays: -160, ExpiryDays: 205, Status: CardStatus.Active),
            (Index: 11, Code: "0024410011", Name: "Phan Anh Tuấn", Class: "ĐHKTPM22A", Phone: "0966554433", Rate: 0.45, Card: "LIB20260011", IssuedDays: -300, ExpiryDays: 65, Status: CardStatus.Locked),
            (Index: 12, Code: "0024410012", Name: "Đỗ Thanh Ngân", Class: "ĐHNN21A", Phone: "0903778899", Rate: 0.20, Card: "LIB20260012", IssuedDays: -390, ExpiryDays: -25, Status: CardStatus.Expired)
        };

        var existingReaderIds = await db.Readers.Select(r => r.Id).ToHashSetAsync();
        var existingCodes = await db.Readers.Select(r => r.StudentCode).ToHashSetAsync();
        var existingUserIds = await db.Readers.Select(r => r.UserId).ToHashSetAsync();
        var existingCards = await db.LibraryCards.Select(c => c.CardNumber).ToHashSetAsync();

        var newReaders = new List<Reader>();
        var newCards = new List<LibraryCard>();

        foreach (var s in specs)
        {
            var user = readerUsers[s.Index];
            var readerId = SeedIds.Reader(s.Index);
            if (existingReaderIds.Contains(readerId) ||
                existingCodes.Contains(s.Code) ||
                existingUserIds.Contains(user.Id) ||
                existingCards.Contains(s.Card))
            {
                continue;
            }

            newReaders.Add(new Reader(readerId, user.Id, s.Code, s.Name, s.Class, user.Email!, s.Phone, s.Rate));
            newCards.Add(new LibraryCard(SeedIds.Card(s.Index), readerId, s.Card, now.AddDays(s.IssuedDays), now.AddDays(s.ExpiryDays), s.Status));
        }

        if (newReaders.Count > 0)
        {
            db.Readers.AddRange(newReaders);
            db.LibraryCards.AddRange(newCards);
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedLoansAndItemsAsync(
        ApplicationDbContext db,
        Guid librarian1Id,
        Guid librarian2Id,
        DateTime now)
    {
        var loans = new[]
        {
            // Active / Overdue (giữ nguyên Loan 1 & Loan 2 cho IntegrationTests)
            new Loan(SeedIds.Loan(1), SeedIds.Reader(1), librarian1Id, now.AddDays(-5), "Mượn học kỳ 1"),
            new Loan(SeedIds.Loan(2), SeedIds.Reader(2), librarian1Id, now.AddDays(-19), null),

            // Lịch sử mượn-trả 6 tháng gần đây (tháng -5 đến tháng 0) giúp biểu đồ & Top Books/Readers chân thực
            new Loan(SeedIds.Loan(3), SeedIds.Reader(3), librarian1Id, now.AddDays(-148), "Tài liệu môn Cấu trúc dữ liệu"),
            new Loan(SeedIds.Loan(4), SeedIds.Reader(4), librarian2Id, now.AddDays(-140), null),
            new Loan(SeedIds.Loan(5), SeedIds.Reader(2), librarian1Id, now.AddDays(-124), null),
            new Loan(SeedIds.Loan(6), SeedIds.Reader(6), librarian2Id, now.AddDays(-115), "Tham khảo đồ án Marketing"),
            new Loan(SeedIds.Loan(7), SeedIds.Reader(12), librarian1Id, now.AddDays(-102), null),
            new Loan(SeedIds.Loan(8), SeedIds.Reader(10), librarian1Id, now.AddDays(-86), null),
            new Loan(SeedIds.Loan(9), SeedIds.Reader(1), librarian2Id, now.AddDays(-74), "Ôn tập kiến trúc phần mềm"),
            new Loan(SeedIds.Loan(10), SeedIds.Reader(7), librarian2Id, now.AddDays(-64), null),
            new Loan(SeedIds.Loan(11), SeedIds.Reader(9), librarian1Id, now.AddDays(-52), null),
            new Loan(SeedIds.Loan(12), SeedIds.Reader(5), librarian1Id, now.AddDays(-40), null),
            new Loan(SeedIds.Loan(13), SeedIds.Reader(3), librarian2Id, now.AddDays(-33), null),
            new Loan(SeedIds.Loan(14), SeedIds.Reader(6), librarian1Id, now.AddDays(-24), "Tài liệu tiếng Anh chuyên ngành"),
            new Loan(SeedIds.Loan(15), SeedIds.Reader(8), librarian2Id, now.AddDays(-20), null),

            // Các phiếu mượn đang lưu hành hiện tại (khớp với các BookCopy đang ở trạng thái Borrowed)
            new Loan(SeedIds.Loan(16), SeedIds.Reader(3), librarian1Id, now.AddDays(-7), "Mượn qua quầy QR"),
            new Loan(SeedIds.Loan(17), SeedIds.Reader(4), librarian2Id, now.AddDays(-10), "Tài liệu tham khảo đồ án"),
            new Loan(SeedIds.Loan(18), SeedIds.Reader(5), librarian1Id, now.AddDays(-18), null),
            new Loan(SeedIds.Loan(19), SeedIds.Reader(7), librarian2Id, now.AddDays(-23), null),
            new Loan(SeedIds.Loan(20), SeedIds.Reader(9), librarian1Id, now.AddDays(-4), null),
            new Loan(SeedIds.Loan(21), SeedIds.Reader(10), librarian2Id, now.AddDays(-6), null),
            new Loan(SeedIds.Loan(22), SeedIds.Reader(11), librarian1Id, now.AddDays(-28), "Làm hỏng sách khi trả trước đó")
        };

        var items = new[]
        {
            // Loan 1 (reader 1): 2 đang mượn
            new LoanItem(SeedIds.LoanItem(1), SeedIds.Loan(1), SeedIds.Copy(1), now.AddDays(9), null, 0, LoanItemStatus.Borrowed),
            new LoanItem(SeedIds.LoanItem(2), SeedIds.Loan(1), SeedIds.Copy(5), now.AddDays(1), null, 1, LoanItemStatus.Borrowed),

            // Loan 2 (reader 2): 1 quá hạn 5 ngày
            new LoanItem(SeedIds.LoanItem(3), SeedIds.Loan(2), SeedIds.Copy(4), now.AddDays(-5), null, 0, LoanItemStatus.Overdue),

            // Loan 3..15: Lịch sử đã trả (ReturnDate rải đều 5 tháng qua & tháng hiện tại)
            new LoanItem(SeedIds.LoanItem(4), SeedIds.Loan(3), SeedIds.Copy(12), now.AddDays(-134), now.AddDays(-136), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(5), SeedIds.Loan(3), SeedIds.Copy(21), now.AddDays(-134), now.AddDays(-135), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(6), SeedIds.Loan(4), SeedIds.Copy(9), now.AddDays(-126), now.AddDays(-128), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(7), SeedIds.Loan(5), SeedIds.Copy(16), now.AddDays(-110), now.AddDays(-107), 0, LoanItemStatus.Returned), // Trả trễ 3 ngày -> Fine 7 (Paid)
            new LoanItem(SeedIds.LoanItem(8), SeedIds.Loan(6), SeedIds.Copy(30), now.AddDays(-101), now.AddDays(-103), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(9), SeedIds.Loan(6), SeedIds.Copy(32), now.AddDays(-101), now.AddDays(-102), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(10), SeedIds.Loan(7), SeedIds.Copy(29), now.AddDays(-88), now.AddDays(-85), 0, LoanItemStatus.Returned), // Mất sách -> Fine 6 (Paid)
            new LoanItem(SeedIds.LoanItem(11), SeedIds.Loan(8), SeedIds.Copy(23), now.AddDays(-72), now.AddDays(-65), 0, LoanItemStatus.Returned), // Hỏng sách -> Fine 5 (Paid)
            new LoanItem(SeedIds.LoanItem(12), SeedIds.Loan(9), SeedIds.Copy(2), now.AddDays(-60), now.AddDays(-61), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(13), SeedIds.Loan(9), SeedIds.Copy(6), now.AddDays(-46), now.AddDays(-48), 1, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(14), SeedIds.Loan(10), SeedIds.Copy(19), now.AddDays(-50), now.AddDays(-46), 0, LoanItemStatus.Returned), // Trả trễ 4 ngày -> Fine 4 (Paid)
            new LoanItem(SeedIds.LoanItem(15), SeedIds.Loan(11), SeedIds.Copy(24), now.AddDays(-38), now.AddDays(-39), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(16), SeedIds.Loan(12), SeedIds.Copy(13), now.AddDays(-26), now.AddDays(-20), 0, LoanItemStatus.Returned), // Trả trễ 6 ngày -> Fine 3 (Paid)
            new LoanItem(SeedIds.LoanItem(17), SeedIds.Loan(13), SeedIds.Copy(10), now.AddDays(-19), now.AddDays(-18), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(18), SeedIds.Loan(13), SeedIds.Copy(41), now.AddDays(-19), now.AddDays(-20), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(19), SeedIds.Loan(14), SeedIds.Copy(35), now.AddDays(-10), now.AddDays(-11), 0, LoanItemStatus.Returned),
            new LoanItem(SeedIds.LoanItem(20), SeedIds.Loan(15), SeedIds.Copy(37), now.AddDays(-6), now.AddDays(-7), 0, LoanItemStatus.Returned),

            // Loan 16..21: Đang mượn / quá hạn hiện tại (1-1 với các BookCopy Status = Borrowed)
            new LoanItem(SeedIds.LoanItem(21), SeedIds.Loan(16), SeedIds.Copy(9), now.AddDays(7), null, 0, LoanItemStatus.Borrowed),   // BK005-C01
            new LoanItem(SeedIds.LoanItem(22), SeedIds.Loan(16), SeedIds.Copy(12), now.AddDays(7), null, 0, LoanItemStatus.Borrowed),  // BK006-C01
            new LoanItem(SeedIds.LoanItem(23), SeedIds.Loan(17), SeedIds.Copy(13), now.AddDays(4), null, 1, LoanItemStatus.Borrowed),  // BK006-C02
            new LoanItem(SeedIds.LoanItem(24), SeedIds.Loan(17), SeedIds.Copy(19), now.AddDays(4), null, 0, LoanItemStatus.Borrowed),  // BK009-C01
            new LoanItem(SeedIds.LoanItem(25), SeedIds.Loan(18), SeedIds.Copy(14), now.AddDays(-4), null, 0, LoanItemStatus.Overdue),  // BK006-C03 (quá hạn 4 ngày)
            new LoanItem(SeedIds.LoanItem(26), SeedIds.Loan(18), SeedIds.Copy(24), now.AddDays(-4), null, 0, LoanItemStatus.Overdue),  // BK011-C01 (quá hạn 4 ngày)
            new LoanItem(SeedIds.LoanItem(27), SeedIds.Loan(19), SeedIds.Copy(15), now.AddDays(-9), null, 0, LoanItemStatus.Overdue),  // BK007-C01 (quá hạn 9 ngày)
            new LoanItem(SeedIds.LoanItem(28), SeedIds.Loan(20), SeedIds.Copy(41), now.AddDays(10), null, 0, LoanItemStatus.Borrowed), // BK018-C01
            new LoanItem(SeedIds.LoanItem(29), SeedIds.Loan(20), SeedIds.Copy(34), now.AddDays(10), null, 0, LoanItemStatus.Borrowed), // BK015-C01
            new LoanItem(SeedIds.LoanItem(30), SeedIds.Loan(21), SeedIds.Copy(30), now.AddDays(8), null, 0, LoanItemStatus.Borrowed),  // BK013-C01

            // Loan 22 (reader 11): Đã trả nhưng làm hỏng sách -> Fine 2 (Unpaid), thẻ bị Locked
            new LoanItem(SeedIds.LoanItem(31), SeedIds.Loan(22), SeedIds.Copy(23), now.AddDays(-14), now.AddDays(-12), 0, LoanItemStatus.Returned)
        };

        var existingLoanIds = await db.Loans.Select(l => l.Id).ToHashSetAsync();
        var newLoans = loans.Where(l => !existingLoanIds.Contains(l.Id)).ToList();
        if (newLoans.Count > 0)
        {
            db.Loans.AddRange(newLoans);
            await db.SaveChangesAsync();
        }

        var existingItemIds = await db.LoanItems.Select(i => i.Id).ToHashSetAsync();
        var newItems = items.Where(i => !existingItemIds.Contains(i.Id)).ToList();
        if (newItems.Count > 0)
        {
            db.LoanItems.AddRange(newItems);
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedReservationsAsync(ApplicationDbContext db, DateTime now)
    {
        var reservations = new[]
        {
            new Reservation(SeedIds.Reservation(1), SeedIds.Book(2), SeedIds.Reader(1), null, now.AddDays(-1), null, ReservationStatus.Pending),
            new Reservation(SeedIds.Reservation(2), SeedIds.Book(6), SeedIds.Reader(4), null, now.AddHours(-18), null, ReservationStatus.Pending),
            new Reservation(SeedIds.Reservation(3), SeedIds.Book(6), SeedIds.Reader(9), null, now.AddHours(-6), null, ReservationStatus.Pending),
            new Reservation(SeedIds.Reservation(4), SeedIds.Book(9), SeedIds.Reader(3), SeedIds.Copy(20), now.AddDays(-2), now.AddHours(30), ReservationStatus.ReadyForPickup),
            new Reservation(SeedIds.Reservation(5), SeedIds.Book(5), SeedIds.Reader(6), SeedIds.Copy(10), now.AddDays(-22), now.AddDays(-20), ReservationStatus.Fulfilled),
            new Reservation(SeedIds.Reservation(6), SeedIds.Book(12), SeedIds.Reader(10), null, now.AddDays(-38), now.AddDays(-36), ReservationStatus.Expired)
        };

        var existingIds = await db.Reservations.Select(r => r.Id).ToHashSetAsync();
        var newReservations = reservations.Where(r => !existingIds.Contains(r.Id)).ToList();
        if (newReservations.Count > 0)
        {
            db.Reservations.AddRange(newReservations);
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedFinesAsync(ApplicationDbContext db, Guid librarian1Id, Guid librarian2Id, DateTime now)
    {
        var fines = new[]
        {
            new Fine(SeedIds.Fine(1), SeedIds.Reader(2), SeedIds.LoanItem(3), FineReason.Overdue, 10000m, FineStatus.Unpaid, now.AddDays(-1), null, null),
            new Fine(SeedIds.Fine(2), SeedIds.Reader(11), SeedIds.LoanItem(31), FineReason.Damaged, 92500m, FineStatus.Unpaid, now.AddDays(-12), null, null),
            new Fine(SeedIds.Fine(3), SeedIds.Reader(5), SeedIds.LoanItem(16), FineReason.Overdue, 12000m, FineStatus.Paid, now.AddDays(-20), now.AddDays(-19), librarian1Id),
            new Fine(SeedIds.Fine(4), SeedIds.Reader(7), SeedIds.LoanItem(14), FineReason.Overdue, 8000m, FineStatus.Paid, now.AddDays(-46), now.AddDays(-45), librarian2Id),
            new Fine(SeedIds.Fine(5), SeedIds.Reader(10), SeedIds.LoanItem(11), FineReason.Damaged, 92500m, FineStatus.Paid, now.AddDays(-65), now.AddDays(-63), librarian1Id),
            new Fine(SeedIds.Fine(6), SeedIds.Reader(12), SeedIds.LoanItem(10), FineReason.Lost, 315000m, FineStatus.Paid, now.AddDays(-85), now.AddDays(-80), librarian2Id),
            new Fine(SeedIds.Fine(7), SeedIds.Reader(2), SeedIds.LoanItem(7), FineReason.Overdue, 6000m, FineStatus.Paid, now.AddDays(-107), now.AddDays(-105), librarian1Id)
        };

        var existingIds = await db.Fines.Select(f => f.Id).ToHashSetAsync();
        var newFines = fines.Where(f => !existingIds.Contains(f.Id)).ToList();
        if (newFines.Count > 0)
        {
            db.Fines.AddRange(newFines);
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedNotificationsAsync(
        ApplicationDbContext db,
        Guid adminUserId,
        Guid librarian1Id,
        Guid librarian2Id,
        IReadOnlyDictionary<int, ApplicationUser> readerUsers,
        DateTime now)
    {
        var notifications = new[]
        {
            new Notification(SeedIds.Notification(1), readerUsers[1].Id, "Sách sắp đến hạn trả", "Cuốn \"Domain-Driven Design\" (BK003-C01) sẽ đến hạn trả sau 1 ngày.", NotificationType.DueSoon, false, now.AddHours(-3)),
            new Notification(SeedIds.Notification(2), librarian1Id, "Cảnh báo sách quá hạn 5 ngày", "Bạn đọc Nguyễn Ngọc Mai (LIB20260002) đang giữ quá hạn BK002-C01.", NotificationType.Overdue, false, now.AddHours(-5)),
            new Notification(SeedIds.Notification(3), adminUserId, "Hệ thống LibHub sẵn sàng", "Cơ sở dữ liệu PostgreSQL đã được khởi tạo và đồng bộ dữ liệu mẫu.", NotificationType.System, true, now.AddDays(-2)),
            new Notification(SeedIds.Notification(4), readerUsers[3].Id, "Sách đặt trước đã sẵn sàng nhận", "Bản sao BK009-C02 của cuốn \"Deep Learning: Lý thuyết và Ứng dụng\" đang giữ tại Quầy giữ chỗ trong 48 giờ.", NotificationType.ReservationReady, false, now.AddHours(-10)),
            new Notification(SeedIds.Notification(5), readerUsers[2].Id, "Thông báo sách quá hạn và tiền phạt", "Cuốn \"Designing Data-Intensive Applications\" (BK002-C01) đã quá hạn 5 ngày. Vui lòng hoàn trả và thanh toán phạt.", NotificationType.Overdue, false, now.AddDays(-1)),
            new Notification(SeedIds.Notification(6), readerUsers[5].Id, "Sách mượn đã quá hạn 4 ngày", "Hai đầu sách bạn đang mượn (BK006-C03, BK011-C01) đã quá hạn trả 4 ngày.", NotificationType.Overdue, false, now.AddHours(-14)),
            new Notification(SeedIds.Notification(7), readerUsers[7].Id, "Nhắc nhở quá hạn trả tài liệu", "Cuốn \"Modern Operating Systems\" (BK007-C01) đã quá hạn 9 ngày.", NotificationType.Overdue, false, now.AddDays(-2)),
            new Notification(SeedIds.Notification(8), readerUsers[8].Id, "Thẻ thư viện sắp hết hạn", "Thẻ thư viện LIB20260008 sẽ hết hạn sau 10 ngày. Vui lòng liên hệ quầy thủ thư để gia hạn.", NotificationType.CardExpiring, false, now.AddHours(-18)),
            new Notification(SeedIds.Notification(9), librarian2Id, "Hồ sơ đặt trước đang chờ nhận", "Bạn đọc Lê Minh Khôi (LIB20260003) có sách giữ chỗ BK009-C02 hết hạn sau 30 giờ.", NotificationType.ReservationReady, false, now.AddHours(-8)),
            new Notification(SeedIds.Notification(10), librarian1Id, "Báo cáo tổng hợp quá hạn tuần", "Hiện có 4 bản sao đang quá hạn lưu hành cần gửi nhắc nhở tới bạn đọc.", NotificationType.Overdue, true, now.AddDays(-1)),
            new Notification(SeedIds.Notification(11), adminUserId, "Cập nhật danh mục học kỳ mới", "Thư viện đã bổ sung 14 đầu sách mới thuộc 8 chuyên ngành và đồng bộ 42 bản sao.", NotificationType.System, false, now.AddMinutes(-30))
        };

        var existingIds = await db.Notifications.Select(n => n.Id).ToHashSetAsync();
        var existingPairs = (await db.Notifications
            .Select(n => new { n.UserId, n.Title })
            .ToListAsync())
            .Select(x => (x.UserId, x.Title))
            .ToHashSet();

        var toAdd = notifications
            .Where(n => !existingIds.Contains(n.Id) && !existingPairs.Contains((n.UserId, n.Title)))
            .ToList();

        if (toAdd.Count > 0)
        {
            db.Notifications.AddRange(toAdd);
            await db.SaveChangesAsync();
        }
    }

    private static async Task<ApplicationUser> EnsureUserAsync(
        UserManager<ApplicationUser> userManager,
        string username,
        string password,
        string fullName,
        string email,
        string role)
    {
        var existing = await userManager.FindByNameAsync(username);
        if (existing is not null)
        {
            return existing;
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = username,
            Email = email,
            FullName = fullName,
            Role = role,
            IsActive = true,
            EmailConfirmed = true,
            CreatedAt = DateTime.UtcNow
        };

        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException($"Failed to seed user {username}: {string.Join(", ", result.Errors.Select(e => e.Description))}");
        }

        await userManager.AddToRoleAsync(user, role);
        return user;
    }
}
