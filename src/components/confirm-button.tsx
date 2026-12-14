'use client';

/** ปุ่ม submit ที่ถามยืนยันก่อน (ใช้กับการลบ/การกระทำที่ย้อนกลับยาก) */
export default function ConfirmButton({
  message,
  className,
  children,
}: {
  message: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      className={className}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
