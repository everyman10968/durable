# ระบบจัดการครุภัณฑ์ โรงพยาบาลค้อวัง

Next.js 16 + Supabase (PostgreSQL, cloud) · ใช้งานจริงที่ https://durable-7wxh.vercel.app

ย้ายข้อมูลมาจากระบบเดิม `DURABLE.MDB` (Microsoft Access) ออกแบบตาม
ระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 หมวด 9 การบริหารพัสดุ

- วิธีใช้งานแต่ละเมนู: [docs/manual.md](docs/manual.md)
- บันทึกการเปลี่ยนแปลงทุกครั้ง: [CHANGELOG.md](CHANGELOG.md)

## ฐานข้อมูล

ใช้ Supabase cloud โปรเจกต์ `kwh-data-hub` ซึ่งใช้ร่วมกับระบบอื่น (PRODUCTION)
ทุกตาราง, view, function ของระบบนี้ขึ้นต้นด้วย `art_` ห้ามแก้ object ที่ไม่ได้ขึ้นต้นด้วย `art_`

Migration อยู่ใน `supabase/migrations/` รันตามลำดับชื่อไฟล์ใน SQL Editor (ทั้งไฟล์):

| ไฟล์ | เนื้อหา | สถานะบน cloud |
|---|---|---|
| `20261213000100_core_schema.sql` | ตารางหลัก, view `art_asset_register`, RLS, audit log | รันแล้ว |
| `20261213000200_dashboard.sql` | ฟังก์ชันสรุปหน้าภาพรวม | รันแล้ว |
| `20261213000300_backfill_profiles.sql` | สร้าง `art_profiles` ให้ผู้ใช้ที่มีอยู่ | รันแล้ว |
| `20261213000400_management.sql` | ข้อมูลหน่วยงาน, รูปแบบเลขครุภัณฑ์, รายงานค่าเสื่อม | รันแล้ว |
| `20261213000500_batch_and_codes.sql` | เพิ่มหลายรายการ (`batch_id`), เลขทะเบียนอัตโนมัติ, นับเลขต่อตามรหัส, ติดธงเลขซ้ำ | รันแล้ว |
| `20261213000600_audit_and_code_format.sql` | ปรับรหัสเป็น `xxxx.xxx.xxxx` (เปลี่ยนเป็นขีดใน 0800), ฟังก์ชันตรวจข้อมูล `art_audit`, ตาราง `art_audit_acks` | รันแล้ว |
| `20261213000800_code_format_dash.sql` | เปลี่ยนรหัสเป็น `xxxx-xxx-xxxx` และทำให้หน้า Audit เร็วขึ้น | รันแล้ว |
| `20261213000900_fiscal_year_merge_usage.sql` | ช่องปีงบประมาณ, รวมชื่อซ้ำ + กันซ้ำ, นับจำนวนรายการ, ภาพรวมตามปีงบ | รันแล้ว |
| `20261213001000_buildings.sql` | แยกอาคารและสิ่งปลูกสร้างออกจากครุภัณฑ์ (เมนู/ภาพรวม/ค่าเสื่อม), หมวดที่ไม่ต้องมีหมายเลข | รันแล้ว |
| `20261213001100_add_users.sql` | ผู้ดูแลระบบเพิ่มผู้ใช้ด้วยอีเมล (คำเชิญ `art_user_invites`) | รันแล้ว |
| `20261214001200_vendors_from_remark.sql` | แยกผู้ขาย/ร้านค้าจากหมายเหตุไปตารางผู้ขาย และเชื่อมครุภัณฑ์กับผู้ขาย | รันแล้ว (2026-12-14) · **ไม่ขึ้น GitHub** (มีข้อมูลผู้ขายจริง) |

## เริ่มใช้งานบนเครื่อง

```powershell
npm install
npm run dev
```

ต้องมีไฟล์ `.env.local` (คัดลอกจาก `.env.example`) ใส่ `NEXT_PUBLIC_SUPABASE_URL` และ publishable/anon key
**ห้ามใส่ service_role / secret key ในไฟล์ที่ฝั่งเว็บอ่านได้ และห้าม commit `.env*`**

เปิด http://localhost:3000 → สมัคร → ผู้ดูแลระบบอนุมัติและกำหนดสิทธิ์ที่เมนู ตั้งค่า → ผู้ใช้งาน
ผู้ดูแลคนแรกตั้งใน SQL Editor:

```sql
update public.art_profiles set role = 'admin' where email = 'อีเมลของคุณ';
```

### นำเข้าข้อมูลจาก MDB (ทำครั้งเดียว ทำไปแล้ว)

```powershell
npm run legacy:export      # DURABLE.MDB -> data/mdb/*.json
npm run legacy:seed        # data/mdb -> supabase/seed.sql
node scripts/import-seed-parts.mjs   # ส่ง seed ขึ้น cloud ทีละส่วน
```

## สิทธิ์ผู้ใช้

| role | ทำอะไรได้ |
|---|---|
| pending | สมัครแล้ว รออนุมัติ (ไม่เห็นข้อมูล) |
| viewer | ดูข้อมูลและรายงาน |
| inspector | ดู + บันทึกผลตรวจสอบพัสดุประจำปี |
| officer | เจ้าหน้าที่พัสดุ: เพิ่ม/แก้ไขครุภัณฑ์ ซ่อม ยืม โอนย้าย จำหน่าย |
| admin | ทุกอย่าง + ลบ/ยกเลิกรายการ + ตั้งค่า + กำหนดสิทธิ์ |

สิทธิ์ถูกบังคับที่ฐานข้อมูล (Row Level Security) ไม่ได้พึ่งหน้าเว็บอย่างเดียว

## หลักการสำคัญของข้อมูล

- **หมายเลขครุภัณฑ์ (`asset_code`) คือตัวระบุหลัก** ที่แสดงทุกหน้าและทุกรายงาน
  รูปแบบมาตรฐาน `xxxx-xxx-xxxx/ลำดับ` เช่น `7110-007-0014/93` (รหัสชื่อครุภัณฑ์ 11 หลัก + ลำดับ)
  พิมพ์รหัสติดกัน 11 หลัก มีจุดหรือมีขีดก็ได้ ระบบใส่ขีดให้ทั้งตอนบันทึกและตอนค้นหา
  รูปแบบหมายเลขตั้งได้ที่ ตั้งค่า → ข้อมูลหน่วยงาน (ค่าเริ่มต้น `{code}/{seq}`)
- **เลขทะเบียน (`register_no`) เป็นแค่เลขภายใน** ระบบสร้างเอง (sequence) ไม่แสดงในหน้าจอ
  แต่ยังค้นหาด้วยเลขเดิมจาก Access ได้
- **ลำดับต่อท้าย (`seq_no`) นับรวมทุกชื่อครุภัณฑ์ที่ใช้รหัสเดียวกัน** (`art_next_seq`)
  เพราะข้อมูลเดิมมีหลายชื่อใช้รหัสเดียวกัน
- ข้อมูลที่ต้องตรวจแก้เก็บใน `data_issues` (เช่น ไม่มีหมายเลข, หมายเลขซ้ำ, ปีผิด)
- ปีงบประมาณ = ปี ค.ศ. + 543 และนับเป็นปีถัดไปตั้งแต่ 1 ตุลาคม
- อาคาร/สิ่งปลูกสร้างเก็บในตาราง `art_assets` เดียวกัน แยกด้วย `is_building` (หมวด "อาคารและสิ่งปลูกสร้าง")
  หน้าครุภัณฑ์ ทะเบียน รายงาน Audit และภาพรวมกรองออก ดูที่เมนู `/buildings`; ซ่อม จำหน่าย ตรวจสอบประจำปี ใช้ร่วมกัน
- ครุภัณฑ์มีช่อง `fiscal_year` (ปีงบที่ใช้เงิน) กรอกเองได้ ถ้าเว้นว่างระบบคิดจากวันที่ได้มา (trigger)
  หน้าทะเบียน ภาพรวม และรายงานทะเบียนกรองตามช่องนี้
- ชื่อฝ่าย/งาน หมวด วิธีได้มา แหล่งเงิน ผู้ขาย ห้ามซ้ำกัน (ไม่สนช่องว่าง/ตัวพิมพ์) รวมรายการซ้ำได้ด้วย `art_merge_master`
- ค่าเสื่อมราคาแบบเส้นตรง คิดตามจำนวนวัน ณ 30 กันยายน ไม่คิดครุภัณฑ์ต่ำกว่าเกณฑ์และหมวดที่ตั้งว่าไม่คิดค่าเสื่อม

## โครงสร้างโค้ด

```
src/app/(app)/
  page.tsx                 ภาพรวม (Dashboard)
  assets/                  ทะเบียน, รายละเอียด, เพิ่ม/แก้ไข, เพิ่มหลายรายการ, ชุดรับเข้า, โอนย้าย
  maintenance/ loans/ inspections/ disposals/   งานพัสดุ
  reports/                 รายงาน 10 แบบ (พิมพ์/ส่งออก Excel)
  audit/                   ตรวจสอบความถูกต้องของข้อมูล (เลขแปลก/ซ้ำ/พิมพ์ผิด/วันที่/ราคา)
  settings/                ข้อมูลหน่วยงาน, ข้อมูลหลัก 8 ตาราง, ผู้ใช้งาน
  workflow-actions.ts      Server Actions ของงานพัสดุ
  shared-actions.ts        ค้นหาครุภัณฑ์สำหรับช่องเลือก
src/components/            ui, report, asset-picker, type-picker, action-form ฯลฯ
src/lib/                   supabase client/สิทธิ์, data helpers (normCode), reports, format, keep-form, audit
supabase/migrations/       SQL ทั้งหมด
scripts/                   ดึง/แปลง/นำเข้าข้อมูลจาก MDB
```

ก่อนแก้โค้ด Next.js อ่าน `AGENTS.md` (เวอร์ชันนี้ต่างจากเดิมหลายจุด) หลังเพิ่ม route ใหม่ให้รัน `npx next typegen`

ตรวจก่อนส่งงาน:

```powershell
npx tsc --noEmit; npx eslint src; npm run build
```

## Deploy (Vercel)

- โปรเจกต์ Vercel เชื่อมกับ GitHub `everyman10968/durable` branch `main`: ทุกครั้งที่ `git push` Vercel build และ deploy ใหม่เอง
- Environment Variables ที่ตั้งใน Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ค่าเดียวกับ `.env.local`) ห้ามใส่ service_role/secret key
- Supabase → Authentication → URL Configuration → **Redirect URLs** ต้องมี `https://durable-7wxh.vercel.app/**` (ลิงก์ยืนยันอีเมลตอนสมัคร)
  ห้ามเปลี่ยน **Site URL** เพราะโปรเจกต์ `kwh-data-hub` ใช้ร่วมกับระบบอื่น
- migration ยังรันเองใน Supabase SQL Editor เหมือนเดิม (Vercel ไม่ได้รัน migration)

## ข้อมูลจริงไม่ขึ้น GitHub

`data/`, `supabase/seed.sql`, `*.mdb` และ `.env*` อยู่ใน `.gitignore` เพราะมีชื่อเจ้าหน้าที่และข้อมูลภายใน

## แผนพัฒนา

1. ✅ ทะเบียน, ค้นหา/กรอง (ปีงบ สถานะ หมวด วิธีได้มา แหล่งเงิน ผู้ขาย), เพิ่ม/แก้ไข, เพิ่มหลายรายการ, ค่าเสื่อม, Dashboard, ข้อมูลที่ต้องตรวจแก้
2. ✅ ตั้งค่าข้อมูลหลัก/หน่วยงาน/ผู้ใช้, ซ่อมบำรุง, ยืม-คืน, โอนย้าย, ตรวจสอบประจำปี, จำหน่าย, รายงาน 10 แบบ, เมนูตรวจสอบข้อมูล (Audit)
3. ✅ ปรับ UI: เมนูแบ่งกลุ่มพร้อมไอคอน, เมนูบนมือถือ, ตารางสลับสีแถว, ช่องเลือกผู้ขายแบบพิมพ์ค้นหา (`src/components/search-select.tsx`)
4. ✅ ขึ้น GitHub (https://github.com/everyman10968/durable)
5. ✅ Vercel (https://durable-7wxh.vercel.app) deploy อัตโนมัติเมื่อ push
6. ⏳ ป้าย QR Code, ตรวจวันครบกำหนดคืนตอนยืม
