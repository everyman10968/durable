// ตัวช่วยดึงข้อมูลและฟอร์ม ใช้ร่วมกันทุกหน้า

type RangeQuery<T> = { range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }> };

/** Supabase API คืนได้สูงสุด 1000 แถวต่อครั้ง: ดึงทีละหน้าจนครบ (query ต้องมี order) */
export async function fetchAll<T>(make: () => RangeQuery<T>, max = 50000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await make().range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export const formText = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? '').trim();
  return v === '' ? null : v;
};
export const formNum = (f: FormData, k: string) => {
  const v = formText(f, k);
  if (v === null) return null;
  const n = Number(v.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};

/** ปีงบประมาณ (พ.ศ.) ของวันที่ */
export function fiscalYear(d: Date | string = new Date()) {
  const x = typeof d === 'string' ? new Date(`${d.slice(0, 10)}T00:00:00`) : d;
  return x.getFullYear() + 543 + (x.getMonth() >= 9 ? 1 : 0);
}
/** ช่วงวันที่ของปีงบประมาณ (ค.ศ. yyyy-mm-dd) */
export function fiscalRange(fy: number) {
  const y = fy - 543;
  return { from: `${y - 1}-10-01`, to: `${y}-09-30` };
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

/** สร้างหมายเลขครุภัณฑ์จากรูปแบบในตั้งค่า */
export function buildAssetCode(pattern: string, code: string | null | undefined, seq: number | null | undefined, acquiredOn?: string | null) {
  if (!code || seq == null) return null;
  const fy = acquiredOn ? fiscalYear(acquiredOn) : null;
  return pattern
    .replaceAll('{code}', code)
    .replaceAll('{seq4}', String(seq).padStart(4, '0'))
    .replaceAll('{seq}', String(seq))
    .replaceAll('{fy2}', fy ? String(fy).slice(2) : '')
    .replaceAll('{fy}', fy ? String(fy) : '');
}

/** จำนวนสูงสุดที่เพิ่มได้ในครั้งเดียว */
export const MAX_BATCH = 500;

/** รูปแบบมาตรฐานของรหัสครุภัณฑ์ xxxx-xxx-xxxx และหมายเลขครุภัณฑ์ xxxx-xxx-xxxx/ลำดับ */
export const TYPE_CODE_RE = /^\d{4}-\d{3}-\d{4}$/;

/** จัดรหัสให้เป็นรูปแบบมาตรฐาน: 71100070014 หรือ 7110.007.0014 -> 7110-007-0014, 71100070014/93 -> 7110-007-0014/93
 *  ใช้ทั้งตอนบันทึกและตอนค้นหา (พิมพ์ 7110007 -> 7110-007) ค่าที่ไม่ใช่ตัวเลข/จุด/ขีด คืนค่าเดิม */
export function normCode(s: string) {
  const m = s.trim().match(/^([\d.\- ]+)(\/.*)?$/);
  if (!m) return s.trim();
  const d = m[1].replace(/\D/g, '');
  if (d.length < 5 || d.length > 11) return s.trim();
  return [d.slice(0, 4), d.slice(4, 7), d.slice(7, 11)].filter(Boolean).join('-') + (m[2] ?? '');
}

/** หมวดของอาคาร/สิ่งปลูกสร้าง (แยกเมนูจากครุภัณฑ์) */
export const BUILDING_CATEGORY = 'อาคารและสิ่งปลูกสร้าง';
