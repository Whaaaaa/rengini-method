// app/parts/NewConsultationLauncher.tsx
"use client";

import { useState } from "react";
import { NewConsultationModal } from "./NewConsultationModal";

export function NewConsultationLauncher() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="inline-flex items-center rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
        onClick={() => setOpen(true)}
      >
        + New consultation
      </button>

      <NewConsultationModal
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
