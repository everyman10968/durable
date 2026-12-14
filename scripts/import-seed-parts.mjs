// นำเข้า data/seed-parts/part-*.sql เข้า Supabase cloud ตามลำดับ
// Usage: node scripts/import-seed-parts.mjs
//   - วาง connection string จาก Supabase → Connect → Session pooler (มี [YOUR-PASSWORD] ได้)
//   - พิมพ์รหัสผ่านฐานข้อมูล (ไม่แสดงบนจอ, ไม่บันทึกที่ไหน)
// หรือกำหนด DATABASE_URL ไว้ใน environment ก็ได้
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import pg from 'pg';

const partsDir = process.argv[2] ?? 'data/seed-parts';

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s);
        else if (s === '\r\n' || s === '\n') rl.output.write('\n');
        else rl.output.write('*');
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
  });
}

let url = process.env.DATABASE_URL;
if (!url) {
  console.log('Supabase dashboard → ปุ่ม Connect (ด้านบน) → Session pooler → copy URI');
  url = await ask('วาง connection string: ');
  if (/\[YOUR-PASSWORD\]/.test(url)) {
    const pw = await ask('รหัสผ่านฐานข้อมูล (ตัวอักษรจะไม่แสดง): ', { hidden: true });
    url = url.replace('[YOUR-PASSWORD]', encodeURIComponent(pw));
  }
}

const files = fs.readdirSync(partsDir).filter((f) => /^part-\d+\.sql$/.test(f)).sort();
if (!files.length) {
  console.error(`ไม่พบไฟล์ใน ${partsDir} ให้รัน npm run legacy:seed ก่อน`);
  process.exit(1);
}

const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const client = new pg.Client({ connectionString: url, ssl: isLocal ? false : { rejectUnauthorized: false } });
try {
  await client.connect();
} catch (e) {
  console.error('เชื่อมต่อฐานข้อมูลไม่ได้:', e.message);
  process.exit(1);
}

const count = async (t) => Number((await client.query(`select count(*) from public.${t}`)).rows[0].count);
const existing = await count('art_categories');
if (existing > 0) {
  console.error(`ตาราง art_categories มีข้อมูลอยู่แล้ว ${existing} แถว: ดูเหมือนเคยนำเข้าแล้ว จึงหยุดเพื่อไม่ให้ข้อมูลซ้ำ`);
  console.error(`art_assets ตอนนี้มี ${await count('art_assets')} แถว`);
  await client.end();
  process.exit(1);
}

for (const f of files) {
  const sql = fs.readFileSync(path.join(partsDir, f), 'utf8');
  process.stdout.write(`${f} ... `);
  try {
    await client.query(sql);
    console.log('สำเร็จ');
  } catch (e) {
    console.log('ล้มเหลว');
    console.error(e.message);
    await client.query('rollback').catch(() => {});
    console.error(`หยุดที่ ${f}: ไฟล์ก่อนหน้าบันทึกแล้ว ไฟล์นี้ไม่ถูกบันทึก`);
    await client.end();
    process.exit(1);
  }
}

console.log('\nนำเข้าเสร็จ:');
for (const t of ['art_categories', 'art_asset_types', 'art_departments', 'art_vendors', 'art_assets', 'art_disposals', 'art_maintenance_records']) {
  console.log(`  ${t}: ${await count(t)}`);
}
await client.end();
