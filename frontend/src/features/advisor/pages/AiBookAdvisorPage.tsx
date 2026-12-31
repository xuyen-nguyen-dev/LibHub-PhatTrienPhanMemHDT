import * as React from 'react';
import { Send, BookOpen, Cpu } from 'lucide-react';
import {
  useBookAdvisorMutation,
  type AdvisorResponseDto,
} from '@/features/advisor/advisorModule';
import { Input } from '@/shared/components/ui/Input';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { BookDetailSheet } from '@/features/books/components/BookDetailSheet';
import { usePageHeader } from '@/shared/hooks/usePageHeader';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  response?: AdvisorResponseDto;
}

const SUGGESTIONS = [
  'Tìm sách lập trình hướng đối tượng và Clean Architecture dễ hiểu',
  'Gợi ý tài liệu về cơ sở dữ liệu PostgreSQL và tối ưu truy vấn',
  'Sách nhập môn trí tuệ nhân tạo và học máy cho sinh viên năm 3',
];

export function AiBookAdvisorPage() {
  const [prompt, setPrompt] = React.useState('');
  const [selectedBookId, setSelectedBookId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Xin chào! Tôi là Trợ lý Gợi ý Sách LibHub (EXT-02). Hãy mô tả chủ đề hoặc môn học bạn đang quan tâm — tôi sẽ đối chiếu trực tiếp với danh mục sách và tình trạng bản sao thực tế trong thư viện.',
    },
  ]);

  const recommendMutation = useBookAdvisorMutation();

  usePageHeader(
    'Trợ lý AI Gợi ý Sách',
    'Context Grounding dựa trên dữ liệu kho sách thực tế kèm cơ chế Fallback nội bộ (EXT-02).'
  );

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: 'user', text: trimmed },
    ]);
    setPrompt('');

    const res = await recommendMutation.mutateAsync(trimmed);
    setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: res.answer,
        response: res,
      },
    ]);
  };

  return (
    <div className="space-y-3 max-w-4xl mx-auto">
      {/* Suggestion pills */}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => void sendPrompt(s)}
            className="rounded-full px-3 py-1 text-[12px] font-medium bg-[var(--sys-bg-secondary)] border border-[var(--sys-separator)] hover:border-[var(--sys-blue)] text-[var(--sys-label-secondary)] hover:text-[var(--sys-blue)] transition-colors cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Conversation thread */}
      <div className="swift-card p-3.5 space-y-3 min-h-[380px] max-h-[560px] overflow-y-auto">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            } space-y-2`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-gradient-to-r from-[#0B3B6E] to-[#1D63DC] text-white rounded-br-md shadow-md'
                  : 'bg-white/75 dark:bg-white/10 text-[var(--sys-label)] rounded-bl-md border border-white/60 dark:border-white/12 backdrop-blur-md'
              }`}
            >
              {msg.response?.isFallbackUsed && (
                <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--sys-orange)]/15 text-[var(--sys-orange)] px-2.5 py-0.5 text-[11px] font-semibold">
                  <Cpu className="h-3 w-3" />
                  Đang dùng Bộ lọc Từ khóa Nội bộ (Fallback)
                </div>
              )}
              <p className="whitespace-pre-line">{msg.text}</p>
            </div>

            {msg.response && msg.response.recommendedBooks.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-[92%]">
                {msg.response.recommendedBooks.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBookId(b.id)}
                    className="text-left rounded-2xl bg-[var(--sys-bg-secondary)] border border-[var(--sys-separator)] p-3 hover:border-[var(--sys-blue)] transition-colors cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <BookOpen className="h-4 w-4 text-[var(--sys-blue)] shrink-0" />
                        <span className="font-semibold text-[13.5px] truncate">{b.title}</span>
                      </div>
                      <Badge tone={b.availableCopies > 0 ? 'green' : 'orange'}>
                        {b.availableCopies > 0 ? `Còn ${b.availableCopies}` : 'Hết sách'}
                      </Badge>
                    </div>
                    <div className="text-[12px] text-[var(--sys-label-secondary)]">
                      {b.authorName} • {b.categoryName}
                    </div>
                    <div className="text-[12px] text-[var(--sys-label-tertiary)] line-clamp-2">
                      {b.reason}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {recommendMutation.isPending && (
          <div className="text-[13px] text-[var(--sys-label-tertiary)] animate-pulse">
            Đang phân tích danh mục sách thư viện...
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(prompt);
        }}
        className="swift-card p-2 flex items-center gap-2.5"
      >
        <div className="flex-1">
          <Input
            placeholder="Nhập câu hỏi tìm sách (VD: Sách thiết kế hướng đối tượng bằng C# hoặc Java)..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>
        <Button
          type="submit"
          variant="filled"
          loading={recommendMutation.isPending}
          disabled={!prompt.trim()}
        >
          <Send className="h-4 w-4" />
          Hỏi trợ lý
        </Button>
      </form>

      <BookDetailSheet
        bookId={selectedBookId}
        onClose={() => setSelectedBookId(null)}
      />
    </div>
  );
}
