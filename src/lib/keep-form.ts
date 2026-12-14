import { startTransition, type FormEvent } from 'react';

/**
 * ส่งฟอร์มไปยัง Server Action โดยไม่ล้างค่าที่กรอกไว้
 * (React 19 ล้างช่องในฟอร์มอัตโนมัติเมื่อใช้ <form action>
 * ทำให้ผู้ใช้ต้องกรอกใหม่ทั้งหมดเมื่อบันทึกไม่สำเร็จ)
 * before: คืนค่า false เพื่อยกเลิก เช่น เมื่อผู้ใช้ไม่ยืนยัน
 */
export function keepForm(formAction: (fd: FormData) => void, before?: (form: HTMLFormElement) => boolean) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (before && !before(form)) return;
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(form, submitter);
    startTransition(() => formAction(fd));
  };
}
