/** หัวข้อของเมนูตรวจสอบความถูกต้องข้อมูล (ตรงกับ art_audit ใน migration 0600) */
export const AUDIT_GROUPS = [
  { key: 'code', label: 'เลขแปลก' },
  { key: 'dup', label: 'เลขซ้ำ' },
  { key: 'typo', label: 'พิมพ์ผิด / ไม่สอดคล้อง' },
  { key: 'date', label: 'วันที่แปลก' },
  { key: 'price', label: 'ราคาแปลก' },
] as const;

export type AuditGroup = (typeof AUDIT_GROUPS)[number]['key'];

export const AUDIT_CHECKS: Record<string, { label: string; help: string }> = {
  code_missing: { label: 'ไม่มีหมายเลข', help: 'ยังไม่ได้ออกหมายเลขครุภัณฑ์' },
  code_format: { label: 'รูปแบบผิด', help: 'ไม่ใช่รูปแบบ xxxx-xxx-xxxx/ลำดับ' },
  code_type: { label: 'รหัสไม่ตรงชื่อ', help: 'รหัสหน้าเลขไม่ตรงกับรหัสของชื่อครุภัณฑ์ที่เลือก' },
  code_seq: { label: 'เลขท้ายไม่ตรง', help: 'เลขหลัง / ไม่ตรงกับลำดับที่บันทึก ทำให้ระบบนับเลขถัดไปผิด' },
  type_missing: { label: 'ไม่ระบุชื่อครุภัณฑ์', help: 'ไม่ได้เลือกชื่อครุภัณฑ์ จึงสร้างหมายเลขไม่ได้' },
  dup_code: { label: 'หมายเลขซ้ำ', help: 'หมายเลขครุภัณฑ์เดียวกันมีมากกว่า 1 รายการ' },
  dup_serial: { label: 'S/N ซ้ำ', help: 'หมายเลขเครื่อง (S/N) เดียวกันมีมากกว่า 1 รายการ' },
  dup_plate: { label: 'ทะเบียนรถซ้ำ', help: 'ทะเบียนรถเดียวกันมีมากกว่า 1 รายการ' },
  type_similar: { label: 'ชื่อคล้ายกัน', help: 'ชื่อครุภัณฑ์เหมือน/คล้ายกันแต่ใช้คนละรหัส อาจพิมพ์ผิดหรือสร้างซ้ำ' },
  thai_typo: { label: 'พิมพ์ผิดภาษาไทย', help: 'สระอำพิมพ์แยก วรรณยุกต์ซ้ำ หรือช่องว่างเกิน' },
  cat_mismatch: { label: 'หมวดไม่ตรง', help: 'หมวดของครุภัณฑ์ไม่ตรงกับหมวดของชื่อครุภัณฑ์ (มีผลต่อค่าเสื่อมราคา)' },
  date_missing: { label: 'ไม่มีวันที่', help: 'ไม่มีวันที่ได้มา คิดค่าเสื่อมราคาไม่ได้' },
  date_range: { label: 'วันที่ผิดช่วง', help: 'วันที่ได้มาอยู่ในอนาคต หรือเก่ากว่า พ.ศ. 2518' },
  date_bulk: { label: 'วันที่ซ้ำจำนวนมาก', help: 'หลายชื่อครุภัณฑ์ใช้วันที่เดียวกันจำนวนมาก อาจเป็นวันที่ที่ใส่แทนตอนบันทึก' },
  date_order: { label: 'ลำดับวันที่ผิด', help: 'วันที่จำหน่ายหรือวันหมดประกันอยู่ก่อนวันที่ได้มา' },
  date_disposed_missing: { label: 'ไม่มีวันที่จำหน่าย', help: 'สถานะจำหน่ายแล้วแต่ไม่มีวันที่จำหน่าย' },
  price_missing: { label: 'ไม่มีราคา', help: 'ราคาว่าง เป็น 0 หรือติดลบ' },
  price_outlier: { label: 'ราคาห่างจากปกติ', help: 'ราคาสูงหรือต่ำกว่าราคากลางของชื่อเดียวกันเกิน 10 เท่า' },
  price_threshold: { label: 'ราคาไม่ตรงเกณฑ์', help: 'ราคากับหมวดต่ำกว่าเกณฑ์ (5,000 บาท) ไม่สอดคล้องกัน' },
  price_fraction: { label: 'ราคามีเศษ', help: 'ราคามีเศษสตางค์ อาจหารมาจากราคารวมของทั้งล็อต' },
};

export type AuditRow = {
  grp: string; check_key: string; ref: string; asset_id: number | null; asset_code: string | null;
  item: string; detail: string; acked: boolean;
};
export type AuditCount = { grp: string; check_key: string; open_count: number; acked_count: number };
