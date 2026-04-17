import fs from "fs";
import { parse } from "csv-parse";
import mysql from "mysql2/promise";
import "dotenv/config";

function normEmail(v) {
  if (!v) return null;
  const s = String(v).trim().toLowerCase();
  if (!s || !s.includes("@")) return null;
  return s;
}

function normInstagram(v) {
  if (!v) return null;
  let s = String(v).trim();
  if (!s) return null;
  // acepta @user o url
  s = s.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
  s = s.replace(/\/.*$/, "");
  if (!s) return null;
  if (!s.startsWith("@")) s = "@" + s;
  return s.toLowerCase();
}

function buildWhatsAppLink(phone) {
    if(!phone) return null;
    let digits = phone.replace(/\D/g, "");

    if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (!digits.startsWith("54")) {
    digits = "54" + digits;
  }

  if (digits.length < 10) return null;

  return `https://wa.me/${digits}`;

}

// Normalización simple: deja solo + y dígitos. Para AR suele venir con +54...
function normPhoneRawToE164(v) {
  if (!v) return null;
  let s = String(v).trim();
  if (!s) return null;

  // limpia caracteres
  s = s.replace(/[^\d+]/g, "");

  // si viene sin + pero parece AR (ej 341xxxxxxx), podés forzar +54
  // ojo: esto es heurístico. Mejor si tu scraper ya trae +54.
  if (!s.startsWith("+")) {
    // si tiene 10-11 dígitos y arranca con 0, etc, podés mejorar luego
    // por ahora lo guardamos como raw sin e164 seguro
    return null;
  }

  // mínimo razonable
  if (s.length < 8) return null;
  return s;
}

function normText(v) {
  if (!v) return null;
  const s = String(v).trim();
  return s ? s : null;
}

async function main() {
  const csvPath = process.argv[2];
  if (!csvPath) {
    console.error("Uso: node import_leads.js ./leads.csv");
    process.exit(1);
  }

  const db = await mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT || 3306),
    waitForConnections: true,
    connectionLimit: 10,
  });

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  const parser = fs
    .createReadStream(csvPath)
    .pipe(parse({ columns: true, skip_empty_lines: true, trim: true }));

  for await (const row of parser) {
    const business_name = normText(row.business_name);
    const category = normText(row.category);
    const city = normText(row.city);
    const address = normText(row.address);

    const email = normEmail(row.email);
    const phone_raw = normText(row.phone_raw);
    const phone_e164 = normPhoneRawToE164(row.phone_raw);
    const whatsapp_link = buildWhatsAppLink(row.phone_raw);

    const instagram = normInstagram(row.instagram);
    const website = normText(row.website);
    const source = normText(row.source) || "unknown";

    // mínimo para considerar lead útil:
    // nombre + (email o whatsapp/telefono o instagram)
    const hasContact = !!email || !!phone_raw || !!instagram;
    if (!business_name || !hasContact) {
      skipped++;
      continue;
    }

    // UPSERT por email/phone únicos. Si email es null y phone_e164 null,
    // puede insertar duplicados; lo resolvemos después con dedupe suave.
    const sql = `
      INSERT INTO leads
        (business_name, category, city, address, email, phone_raw, phone_e164, whatsapp_link, instagram, website, source, status)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'imported')
      ON DUPLICATE KEY UPDATE
        business_name = COALESCE(VALUES(business_name), business_name),
        category      = COALESCE(VALUES(category), category),
        city          = COALESCE(VALUES(city), city),
        address       = COALESCE(VALUES(address), address),
        phone_raw     = COALESCE(VALUES(phone_raw), phone_raw),
        phone_e164    = COALESCE(VALUES(phone_e164), phone_e164),
         whatsapp_link = COALESCE(VALUES(whatsapp_link), whatsapp_link),
        instagram     = COALESCE(VALUES(instagram), instagram),
        website       = COALESCE(VALUES(website), website),
        source        = VALUES(source),
        status        = 'imported'
    `;

    try {
      const [res] = await db.query(sql, [
        business_name,
        category,
        city,
        address,
        email,
        phone_raw,
        phone_e164,
        whatsapp_link,
        instagram,
        website,
        source,
      ]);

      // mysql2: res.affectedRows suele ser 1 insert, 2 update (depende)
      if (res.affectedRows === 1) inserted++;
      else updated++;
    } catch (e) {
      // duplicado raro (ej email null) u otro error
      console.error("Error insertando:", { business_name, email, phone_raw }, e.message);
      skipped++;
    }
  }

  await db.end();
  console.log({ inserted, updated, skipped });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});