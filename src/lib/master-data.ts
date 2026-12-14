// นิยามตารางข้อมูลอ้างอิงที่จัดการได้ในหน้า "ตั้งค่า"

export type FieldType = 'text' | 'textarea' | 'number' | 'bool' | 'ref';
export type MasterField = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  ref?: string;
  help?: string;
  list?: boolean;
};
export type MasterDef = {
  table: string;
  title: string;
  description: string;
  fields: MasterField[];
  search: string[];
  order: string;
  hasActive: boolean;
  usage?: { table: string; column: string; label: string };
};

export const MASTER = {
  categories: {
    table: 'art_categories',
    title: 'หมวดครุภัณฑ์',
    description: 'หมวดพร้อมอายุการใช้งานและอัตราค่าเสื่อม ใช้คำนวณค่าเสื่อมราคาแบบเส้นตรง',
    fields: [
      { key: 'name', label: 'ชื่อหมวด', type: 'text', required: true, list: true },
      { key: 'useful_life_min', label: 'อายุใช้งานต่ำสุด (ปี)', type: 'number', list: true },
      { key: 'useful_life_max', label: 'อายุใช้งานสูงสุด (ปี)', type: 'number', list: true },
      { key: 'useful_life_years', label: 'อายุที่ใช้คิดค่าเสื่อม (ปี)', type: 'number', list: true, help: 'ค่าที่ระบบใช้คำนวณจริง' },
      { key: 'depreciation_rate_min', label: 'อัตราค่าเสื่อมต่ำสุด (%/ปี)', type: 'number' },
      { key: 'depreciation_rate_max', label: 'อัตราค่าเสื่อมสูงสุด (%/ปี)', type: 'number' },
      { key: 'is_below_threshold', label: 'ครุภัณฑ์ต่ำกว่าเกณฑ์', type: 'bool', list: true, help: 'ไม่คิดค่าเสื่อม' },
      { key: 'is_depreciable', label: 'คิดค่าเสื่อม', type: 'bool', list: true },
      { key: 'code_required', label: 'ต้องมีหมายเลขครุภัณฑ์', type: 'bool', list: true, help: 'ปิดสำหรับหมวดที่ไม่มีหมายเลข เช่น ก่อสร้าง (อาคาร/สิ่งปลูกสร้าง) จะไม่ขึ้นเตือน "ไม่มีหมายเลข"' },
    ],
    search: ['name'],
    order: 'name',
    hasActive: false,
    usage: { table: 'art_assets', column: 'category_id', label: 'ครุภัณฑ์' },
  },
  asset_types: {
    table: 'art_asset_types',
    title: 'ชื่อ/รหัสครุภัณฑ์',
    description: 'รายการชื่อครุภัณฑ์และรหัส ใช้สร้างหมายเลขครุภัณฑ์ (รหัส + ลำดับ)',
    fields: [
      { key: 'name', label: 'ชื่อครุภัณฑ์', type: 'text', required: true, list: true },
      { key: 'code', label: 'รหัส', type: 'text', list: true },
      { key: 'category_id', label: 'หมวดเริ่มต้น', type: 'ref', ref: 'categories', list: true },
    ],
    search: ['name', 'code'],
    order: 'name',
    hasActive: true,
    usage: { table: 'art_assets', column: 'asset_type_id', label: 'ครุภัณฑ์' },
  },
  departments: {
    table: 'art_departments',
    title: 'ฝ่าย/งาน และสถานที่',
    description: 'ฝ่าย งาน หรือสถานที่ที่ใช้ครุภัณฑ์',
    fields: [{ key: 'name', label: 'ชื่อฝ่าย/งาน', type: 'text', required: true, list: true }],
    search: ['name'],
    order: 'name',
    hasActive: true,
    usage: { table: 'art_assets', column: 'department_id', label: 'ครุภัณฑ์' },
  },
  acquisition_methods: {
    table: 'art_acquisition_methods',
    title: 'วิธีได้มา',
    description: 'วิธีการจัดหา เช่น เฉพาะเจาะจง, e-bidding, คัดเลือก, รับบริจาค',
    fields: [
      { key: 'name', label: 'วิธีได้มา', type: 'text', required: true, list: true },
      { key: 'budget_limit', label: 'วงเงิน', type: 'text', list: true },
    ],
    search: ['name'],
    order: 'id',
    hasActive: true,
    usage: { table: 'art_assets', column: 'acquisition_method_id', label: 'ครุภัณฑ์' },
  },
  funding_sources: {
    table: 'art_funding_sources',
    title: 'แหล่งเงิน',
    description: 'แหล่งงบประมาณ เช่น เงินบำรุง, งบค่าเสื่อม, งบลงทุน, เงินบริจาค',
    fields: [{ key: 'name', label: 'แหล่งเงิน', type: 'text', required: true, list: true }],
    search: ['name'],
    order: 'id',
    hasActive: true,
    usage: { table: 'art_assets', column: 'funding_source_id', label: 'ครุภัณฑ์' },
  },
  vendors: {
    table: 'art_vendors',
    title: 'ผู้ขาย/ผู้รับจ้าง',
    description: 'ร้านค้า บริษัท และช่างซ่อม',
    fields: [
      { key: 'name', label: 'ชื่อ', type: 'text', required: true, list: true },
      { key: 'tax_id', label: 'เลขประจำตัวผู้เสียภาษี', type: 'text' },
      { key: 'phone', label: 'โทรศัพท์', type: 'text', list: true },
      { key: 'service', label: 'ประเภทบริการ', type: 'text', list: true },
      { key: 'address', label: 'ที่อยู่', type: 'textarea' },
    ],
    search: ['name', 'service', 'phone'],
    order: 'name',
    hasActive: true,
  },
  calibration_types: {
    table: 'art_calibration_types',
    title: 'ประเภทการสอบเทียบ',
    description: 'ใช้กับงานสอบเทียบเครื่องมือแพทย์',
    fields: [{ key: 'name', label: 'ประเภทการสอบเทียบ', type: 'text', required: true, list: true }],
    search: ['name'],
    order: 'id',
    hasActive: false,
  },
  checklist_items: {
    table: 'art_checklist_items',
    title: 'รายการตรวจเช็ค/บำรุงรักษา',
    description: 'รายการมาตรฐานสำหรับตรวจเช็คและบำรุงรักษาเชิงป้องกัน',
    fields: [
      { key: 'code', label: 'รหัส', type: 'text', required: true, list: true },
      { key: 'name', label: 'รายการ', type: 'text', required: true, list: true },
      { key: 'item_group', label: 'กลุ่ม', type: 'text', list: true },
    ],
    search: ['name', 'code'],
    order: 'code',
    hasActive: false,
  },
} satisfies Record<string, MasterDef>;

export type MasterKey = keyof typeof MASTER;
export const isMasterKey = (k: string): k is MasterKey => k in MASTER;
export const masterDef = (k: MasterKey): MasterDef => MASTER[k];

/** ตารางที่แสดงจำนวนครุภัณฑ์และรวมรายการซ้ำได้ (ตรงกับ art_master_usage / art_merge_master) */
export const MERGEABLE: string[] = ['departments', 'categories', 'acquisition_methods', 'funding_sources', 'vendors'];

/** ลิงก์ไปดูรายการครุภัณฑ์ของแต่ละรายการ (gone = จำหน่ายแล้ว) */
export function usageHref(entity: string, id: number, gone: boolean) {
  if (entity === 'departments' && !gone) return `/reports/by-department?department=${id}`;
  const key = { departments: 'department', categories: 'category', acquisition_methods: 'method', funding_sources: 'fund', vendors: 'vendor' }[entity];
  return `/assets?${key}=${id}&fy=all&status=${gone ? 'gone' : 'in_use'}`;
}
