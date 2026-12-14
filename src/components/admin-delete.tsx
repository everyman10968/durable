import { adminDelete } from '@/app/(app)/workflow-actions';
import ConfirmButton from './confirm-button';

/** ปุ่มลบรายการที่บันทึกผิด (แสดงเฉพาะผู้ดูแลระบบ) */
export default function AdminDelete({ kind, id, back, label = 'ลบ', message = 'ลบรายการนี้? กู้คืนไม่ได้' }: { kind: string; id: number; back: string; label?: string; message?: string }) {
  return (
    <form action={adminDelete} className="inline">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <ConfirmButton className="text-xs text-red-600 hover:underline" message={message}>{label}</ConfirmButton>
    </form>
  );
}
