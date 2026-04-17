import fs from "fs";
import axios from "axios";
import "dotenv/config";

const API_KEY = process.env.PLACES_API;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function csvEscape(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// ✅ Places API (New) - Text Search
async function textSearchNew({ query, maxResults = 200 }) {
  const results = [];
  let pageToken = null;

  while (results.length < maxResults) {
    const body = {
      textQuery: query,
      pageSize: Math.min(20, maxResults - results.length),
    };
    if (pageToken) body.pageToken = pageToken;

    const { data } = await axios.post(
      "https://places.googleapis.com/v1/places:searchText",
      body,
      {
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": API_KEY,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.types,places.internationalPhoneNumber,places.websiteUri,nextPageToken",
        },
      }
    );

    if (data.places?.length) results.push(...data.places);

    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;

    await sleep(1200);
  }

  return results.slice(0, maxResults);
}

async function main() {
  if (!API_KEY) {
    console.error("Falta PLACES_API en .env");
    process.exit(1);
  }

  const query = process.argv[2] || "peluqueria Rosario Santa Fe Argentina";
  const max = Number(process.argv[3] || 200);

  const places = await textSearchNew({ query, maxResults: max });

  const header = [
    "business_name",
    "category",
    "city",
    "address",
    "email",
    "phone_raw",
    "instagram",
    "website",
    "source",
  ].join(",");

  const lines = [header];

  for (const p of places) {
    const name = p?.displayName?.text || "";
    const address = p?.formattedAddress || "";
    const website = p?.websiteUri || "";
    const phone = p?.internationalPhoneNumber || "";
    const category = (p?.types && p.types[0]) || "";
    const city = "";
    const email = "";
    const instagram = "";
    const source = "maps_api_new";

    lines.push(
      [
        csvEscape(name),
        csvEscape(category),
        csvEscape(city),
        csvEscape(address),
        csvEscape(email),
        csvEscape(phone),
        csvEscape(instagram),
        csvEscape(website),
        csvEscape(source),
      ].join(",")
    );

    await sleep(120);
  }

  fs.writeFileSync("distribuidoras.csv", lines.join("\n"), "utf8");
  console.log(`OK: generado clientes.csv con ${places.length} filas.`);
}

main().catch((e) => {
  // axios suele traer más info útil en e.response.data
  console.error(e?.response?.data || e.message);
  process.exit(1);
});