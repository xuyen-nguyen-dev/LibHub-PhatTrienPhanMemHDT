import * as React from 'react';
import { Trash2, Plus } from 'lucide-react';
import { Sheet } from '@/shared/components/ui/Sheet';
import { SegmentedControl } from '@/shared/components/ui/SegmentedControl';
import { Input } from '@/shared/components/ui/Input';
import { Button } from '@/shared/components/ui/Button';
import { InsetGroup, InsetRow } from '@/shared/components/ui/Card';
import {
  useAuthorCategoryMutations,
  useAuthors,
  useCategories,
} from '@/features/books/hooks/useBooks';

export function AuthorCategoryDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = React.useState<'authors' | 'categories'>('categories');
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');

  const { data: authors = [] } = useAuthors();
  const { data: categories = [] } = useCategories();
  const { createAuthor, deleteAuthor, createCategory, deleteCategory } =
    useAuthorCategoryMutations();

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (tab === 'authors') {
      await createAuthor.mutateAsync({ name: name.trim(), description: description.trim() });
    } else {
      await createCategory.mutateAsync({ name: name.trim(), description: description.trim() });
    }
    setName('');
    setDescription('');
  };

  const list = tab === 'authors' ? authors : categories;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Danh mục Tác giả & Thể loại"
      subtitle="Chuẩn hóa dữ liệu phân loại đầu sách (FR-02.1)"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'categories', label: 'Thể loại', count: categories.length },
            { value: 'authors', label: 'Tác giả', count: authors.length },
          ]}
        />

        <form onSubmit={handleAdd} className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder={tab === 'authors' ? 'Tên tác giả mới...' : 'Tên thể loại mới...'}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              placeholder={
                tab === 'authors'
                  ? 'Dòng phụ, VD: Chuyên gia Hệ phân tán...'
                  : 'Dòng phụ, VD: Kiến trúc, OOP, Design Patterns...'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={!name.trim()}
              loading={createAuthor.isPending || createCategory.isPending}
            >
              <Plus className="h-4 w-4" />
              Thêm
            </Button>
          </div>
        </form>

        <InsetGroup>
          {list.map((item) => (
            <InsetRow
              key={item.id}
              label={item.name}
              description={item.description || undefined}
              trailing={
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() =>
                    tab === 'authors'
                      ? deleteAuthor.mutate(item.id)
                      : deleteCategory.mutate(item.id)
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              }
            />
          ))}
        </InsetGroup>
      </div>
    </Sheet>
  );
}
