// Allt som rör sparande finns här.
// Tomt = spara på den här datorn (server.py). Ifyllt = skicka till Supabase.
// Här ska bara den PUBLIKA nyckeln stå (sb_publishable_...). Aldrig den hemliga.
const NÄT = { adress: "https://loisodxfsfrxrwqzbktz.supabase.co", nyckel: "sb_publishable_vv0dzvl4By9nvMLMLmfu4w_GCp2xrTz" };
export const MAX_BILDER = 20;
export const nyttId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
async function anrop(väg, val) {
  const r = await fetch(väg, val);
  if (!r.ok) { const e = new Error("status " + r.status); e.status = r.status; e.kropp = await r.json().catch(() => ({})); throw e; }
  return r;
}
export async function sparaSvar(gäst, svar) {
  if (!NÄT.adress) return anrop(`/api/gast/${gäst}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ svar }) });
  // Varje inskick blir en ny rad. Den senaste raden från samma gäst gäller.
  await anrop(`${NÄT.adress}/rest/v1/svar`, { method: "POST", headers: { apikey: NÄT.nyckel, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ gast: gäst, svar }) });
}
export async function sparaBild(gäst, bildId, blob) {
  if (!NÄT.adress) return anrop(`/api/foto/${gäst}/${bildId}`, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob });
  try { await anrop(`${NÄT.adress}/storage/v1/object/bilder/${gäst}/${bildId}.jpg`, { method: "POST", headers: { apikey: NÄT.nyckel, "Content-Type": "image/jpeg" }, body: blob }); }
  catch (e) { if (e.status !== 409 && String(e.kropp?.statusCode) !== "409") throw e; }   // 409 = bilden kom fram förra gången
}
