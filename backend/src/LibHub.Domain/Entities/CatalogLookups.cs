using LibHub.Domain.Common;

namespace LibHub.Domain.Entities;

public class Author : BaseEntity
{
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }

    public ICollection<Book> Books { get; private set; } = new List<Book>();

    private Author() { }

    public Author(string name, string? description = null)
    {
        Update(name, description);
    }

    public Author(Guid id, string name, string? description = null)
    {
        Id = id;
        Update(name, description);
    }

    public void Update(string name, string? description)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, "Tên tác giả không được để trống.", 400);
        }

        Name = name.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
    }
}

public class Category : BaseEntity
{
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }

    public ICollection<Book> Books { get; private set; } = new List<Book>();

    private Category() { }

    public Category(string name, string? description = null)
    {
        Update(name, description);
    }

    public Category(Guid id, string name, string? description = null)
    {
        Id = id;
        Update(name, description);
    }

    public void Update(string name, string? description)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, "Tên thể loại không được để trống.", 400);
        }

        Name = name.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
    }
}
