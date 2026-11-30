"use client";

import { useActionState, useState } from "react";
import {
  submitAppReview,
  type AppReviewFormState,
} from "@/app/actions/app-reviews";
import { Alert, SubmitButton, inputClass, labelClass } from "./form";
import { StarIcon } from "./icons";

const initialState: AppReviewFormState = {};

export function AppReviewForm() {
  const [state, action] = useActionState(submitAppReview, initialState);
  const [rating, setRating] = useState(5);

  return (
    <form action={action} className="space-y-4">
      {state?.error ? <Alert>{state.error}</Alert> : null}
      {state?.success ? <Alert tone="success">{state.success}</Alert> : null}

      <input type="hidden" name="rating" value={rating} />

      <div>
        <span className={labelClass}>ให้คะแนนแอป FastHelp</span>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-label={`${value} ดาว`}
              className="rounded-md p-0.5 transition hover:scale-110"
            >
              <StarIcon
                className={`size-8 ${
                  value <= rating ? "text-amber-400" : "text-slate-200"
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="app-review-comment" className={labelClass}>
          ความคิดเห็นเกี่ยวกับการใช้งานแอป
        </label>
        <textarea
          id="app-review-comment"
          name="comment"
          rows={3}
          minLength={3}
          maxLength={1000}
          required
          placeholder="บอกให้หน่อยว่าการจอง แชท หรือติดตามงานเป็นยังไงบ้าง..."
          className={inputClass}
        />
        <p className="mt-1.5 text-[11px] text-slate-400">
          รีวิวของคุณจะแสดงบนหน้าแรกโดยไม่เปิดเผยชื่อจริง
          หากเคยให้รีวิวแล้ว จะเป็นการอัปเดตรีวิวเดิม
        </p>
      </div>

      <SubmitButton pendingText="กำลังส่งรีวิว...">ส่งรีวิวแอป</SubmitButton>
    </form>
  );
}
