export const STATUS_LABEL: Record<string, string> = {
  active: 'ใช้งาน',
  repairing: 'ส่งซ่อม',
  broken: 'ชำรุด',
  pending_disposal: 'รอจำหน่าย',
  disposed: 'จำหน่ายแล้ว',
  lost: 'สูญไป',
  transferred_out: 'โอนออก',
};

export const STATUS_STYLE: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  repairing: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  broken: 'bg-red-50 text-red-700 ring-red-600/20',
  pending_disposal: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  disposed: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  lost: 'bg-red-50 text-red-700 ring-red-600/20',
  transferred_out: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export const ROLE_LABEL: Record<string, string> = {
  pending: 'รออนุมัติ',
  viewer: 'ผู้ดูข้อมูล',
  inspector: 'กรรมการตรวจสอบ',
  officer: 'เจ้าหน้าที่พัสดุ',
  admin: 'ผู้ดูแลระบบ',
};

const baht = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = new Intl.NumberFormat('th-TH');

export const fmtMoney = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === '' ? '-' : baht.format(Number(v));
export const fmtInt = (v: number | string | null | undefined) => (v == null ? '-' : int.format(Number(v)));
export const fmtMillion = (v: number | string) => `${(Number(v) / 1_000_000).toLocaleString('th-TH', { maximumFractionDigits: 2 })} ล้าน`;

/** วันที่แบบไทย: 13 ธ.ค. 2569 */
export function fmtDate(v: string | null | undefined) {
  if (!v) return '-';
  const d = new Date(`${v.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const MAINT_KIND: Record<string, string> = { repair: 'ซ่อม', preventive: 'บำรุงรักษาเชิงป้องกัน', calibration: 'สอบเทียบ' };
export const MAINT_STATUS: Record<string, string> = {
  reported: 'แจ้งซ่อม',
  assessing: 'ตรวจประเมิน',
  in_progress: 'กำลังซ่อม',
  sent_out: 'ส่งซ่อมภายนอก',
  done: 'เสร็จ',
  cannot_repair: 'ซ่อมไม่ได้',
};
export const LOAN_STATUS: Record<string, string> = {
  requested: 'ขอยืม',
  approved: 'อนุมัติ',
  rejected: 'ไม่อนุมัติ',
  on_loan: 'กำลังยืม',
  returned: 'คืนแล้ว',
  overdue: 'เกินกำหนด',
};
export const LOAN_TYPE: Record<string, string> = {
  internal: 'ยืมใช้ภายในหน่วยงาน',
  external_use: 'ยืมไปใช้นอกสถานที่',
  other_agency: 'หน่วยงานอื่นยืม',
};
export const DISPOSAL_METHOD: Record<string, string> = {
  sale_auction: 'ขายทอดตลาด/ขายโดยวิธีประมูล',
  sale_specific: 'ขายโดยวิธีเฉพาะเจาะจง',
  exchange: 'แลกเปลี่ยน',
  transfer: 'โอน',
  destroy: 'แปรสภาพหรือทำลาย',
  write_off: 'จำหน่ายเป็นสูญ',
};
export const INSPECT_RESULT: Record<string, string> = {
  normal: 'ใช้งานได้ปกติ',
  broken: 'ชำรุด',
  deteriorated: 'เสื่อมสภาพ',
  unneeded: 'ไม่จำเป็นต้องใช้',
  lost: 'สูญไป',
  not_found: 'ไม่พบ',
};
export const INSPECT_STYLE: Record<string, string> = {
  normal: 'bg-emerald-50 text-emerald-700',
  broken: 'bg-red-50 text-red-700',
  deteriorated: 'bg-amber-50 text-amber-700',
  unneeded: 'bg-slate-100 text-slate-600',
  lost: 'bg-red-100 text-red-800',
  not_found: 'bg-orange-50 text-orange-700',
};
export const opts = (m: Record<string, string>) => Object.entries(m).map(([value, label]) => ({ value, label }));
