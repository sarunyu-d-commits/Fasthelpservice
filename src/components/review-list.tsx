import type { ReviewWithNames } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { StarIcon } from "./icons";
import { EmptyState } from "./ui";

function Stars({ rating }: { rating: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`${rating} ดาว`}
    >
      {[1, 2, 3, 4, 5].map((value) => (
        <StarIcon
          key={value}
          className={`size-4 ${
            value <= rating ? "text-amber-400" : "text-slate-200"
          }`}
        />
      ))}
      <span className="ml-1 text-xs font-semibold text-slate-600">
        {rating}/5
      </span>
    </span>
  );
}

// ไม่เปิดเผยชื่อเต็มของลูกค้าบนหน้าสาธารณะ
function maskCustomer(name: string | null): string {
  if (!name) return "ลูกค้า";
  return `${name.slice(0, 1)}***`;
}

export function ReviewList({
  reviews,
  showProvider = false,
  showSummary = true,
}: {
  reviews: ReviewWithNames[];
  showProvider?: boolean;
  showSummary?: boolean;
}) {
  if (reviews.length === 0) {
    return (
      <EmptyState
        title="ยังไม่มีรีวิว"
        description="รีวิวจากลูกค้าจะแสดงที่นี่หลังงานเสร็จสิ้น"
      />
    );
  }

  const average =
    reviews.reduce((total, review) => total + review.rating, 0) / reviews.length;

  return (
    <div className="space-y-4">
      {showSummary ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-amber-50 px-4 py-3">
          <StarIcon className="size-5 text-amber-400" />
          <span className="font-display text-lg font-bold text-ink">
            {average.toFixed(1)}
          </span>
          <span className="text-xs text-slate-500">
            เฉลี่ยจาก {reviews.length} รีวิว
          </span>
        </div>
      ) : null}

      <div className="space-y-3">
        {reviews.map((review) => (
          <article
            key={review.id}
            className="rounded-2xl border border-slate-100 bg-white p-4 ring-1 ring-slate-100/70"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Stars rating={review.rating} />
              <time className="text-xs text-slate-400">
                {formatDate(review.created_at)}
              </time>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              รีวิวโดย {maskCustomer(review.customer_name)}
              {showProvider && review.provider_name
                ? ` · ให้บริการโดย ${review.provider_name}`
                : null}
            </p>
            {review.comment ? (
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {review.comment}
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-400">
                ไม่มีความคิดเห็นเพิ่มเติม
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
