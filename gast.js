import { MAX_BILDER, nyttId, sparaSvar, sparaBild } from "./lagring.js";
const $ = id => document.getElementById(id);
const NYCKEL = "elin-gast";
let bilder = [];            // { id, blob, url, skickad }
let läser = 0, sänder = false;
let gäst = hämtaGäst();

function hämtaGäst() {
  try { const g = JSON.parse(localStorage.getItem(NYCKEL)); if (g?.id) { if (typeof g.svar !== "object" || !g.svar) g.svar = {}; return g; } } catch {}
  return tomGäst();
}
function tomGäst() {
  return { id: nyttId(), svar: {}, skickade: 0, klar: false };
}
function minns() { try { localStorage.setItem(NYCKEL, JSON.stringify(gäst)); } catch {} }
const bildord = n => n === 1 ? "1 bild" : `${n} bilder`;
const valda = () => bilder.filter(b => !b.skickad).length;
const plats = () => MAX_BILDER - gäst.skickade - valda();

function visaAntal() {
  $("antal").textContent = läser ? "Läser in bilderna …"
    : gäst.skickade ? `${bildord(gäst.skickade)} skickade, ${valda()} nya valda (högst ${MAX_BILDER})`
    : `${valda()} av ${MAX_BILDER} valda`;
  $("sänd").disabled = sänder || läser > 0;
}

// Förminskar bilden så att den går snabbt att skicka. Platsinfo i bilden försvinner samtidigt.
async function förbered(fil) {
  let källa, url;
  try { källa = await createImageBitmap(fil, { imageOrientation: "from-image" }); }
  catch { källa = new Image(); källa.src = url = URL.createObjectURL(fil); try { await källa.decode(); } catch (e) { URL.revokeObjectURL(url); throw e; } }
  const b = källa.naturalWidth || källa.width, h = källa.naturalHeight || källa.height, k = Math.min(1, 2000 / Math.max(b, h));
  const c = document.createElement("canvas"); c.width = Math.round(b * k); c.height = Math.round(h * k);
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(källa, 0, 0, c.width, c.height);
  källa.close?.(); if (url) URL.revokeObjectURL(url);
  const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .86)); c.width = c.height = 0;
  if (!blob) throw new Error("tom bild");
  return blob;
}

async function läggTill(filer) {
  if (läser || sänder) return;
  filer = [...filer]; if (!filer.length) return;
  $("bildfel").textContent = "";
  const fel = [], tar = filer.slice(0, Math.max(0, plats()));
  if (tar.length < filer.length) fel.push(`Du kan skicka högst ${MAX_BILDER} bilder, så ${bildord(filer.length - tar.length)} kom inte med.`);
  läser = 1; visaAntal();
  let trasiga = 0;
  for (const f of tar) {
    try { const blob = await förbered(f); const b = { id: nyttId(), blob, url: URL.createObjectURL(blob), skickad: false }; bilder.push(b); ritaBild(b, f.name); }
    catch { trasiga++; }
  }
  if (trasiga) fel.push(`${bildord(trasiga)} gick inte att läsa. Prova att spara om som JPG, eller välj från telefonen.`);
  läser = 0; $("bildfel").textContent = fel.join(" "); visaAntal();
}
function ritaBild(b, namn) {
  const li = document.createElement("li"), img = new Image(), kn = document.createElement("button"), s = document.createElement("span");
  img.src = b.url; img.alt = ""; s.textContent = "×"; kn.type = "button"; kn.setAttribute("aria-label", `Ta bort ${namn}`); kn.append(s);
  kn.onclick = () => { if (sänder) return; bilder = bilder.filter(x => x !== b); URL.revokeObjectURL(b.url); li.remove(); $("bildfel").textContent = ""; visaAntal(); $("filer").focus(); };
  li.append(img, kn); b.li = li; $("rutnät").append(li);
}

$("filer").onchange = async e => { const f = [...e.target.files]; e.target.value = ""; await läggTill(f); };
// Dra in bilder från datorn. Hela sidan tar emot dem, så det gör inget om man missar rutan.
const släpp = $("släpp");
const harFiler = e => [...(e.dataTransfer?.types ?? [])].includes("Files");
const ärBild = f => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name);
const markera = på => { släpp.classList.toggle("över", på); $("dragyta").textContent = på ? "Släpp bilderna!" : "Eller dra in bilderna här från datorn!"; };
addEventListener("dragover", e => { if (!harFiler(e)) return; e.preventDefault(); if (!$("form").hidden) markera(true); });
addEventListener("dragleave", e => { if (!e.relatedTarget) markera(false); });
addEventListener("drop", async e => {
  if (!harFiler(e)) return;
  e.preventDefault(); markera(false); if ($("form").hidden) return;
  const alla = [...e.dataTransfer.files], bara = alla.filter(ärBild);
  släpp.scrollIntoView({ block: "nearest" });
  if (bara.length) await läggTill(bara);
  if (bara.length < alla.length) $("bildfel").textContent += " Bara bilder går att lägga till, inte andra filer.";
});

const ORD = ["ord-1", "ord-2", "ord-3"];
const läsSvar = () => ({ minne: $("svar-minne").value.trim(), ord: ORD.map(i => $(i).value.trim()), rad: $("svar-rad").value.trim() });
function fyllI() { $("svar-minne").value = gäst.svar.minne ?? ""; $("svar-rad").value = gäst.svar.rad ?? ""; ORD.forEach((id, i) => $(id).value = gäst.svar.ord?.[i] ?? ""); }
fyllI();
for (const id of ["svar-minne", "svar-rad", ...ORD]) $(id).oninput = () => { gäst.svar = läsSvar(); minns(); $("sändfel").textContent = ""; };
// Enter i ett av fälten ska inte råka skicka allt
for (const id of ORD) $(id).onkeydown = e => { if (e.key === "Enter") e.preventDefault(); };

$("form").onsubmit = async e => {
  e.preventDefault(); if (sänder || läser) return;
  const svar = läsSvar(), harSvar = !!(svar.minne || svar.rad || svar.ord.some(Boolean)); $("sändfel").textContent = "";
  if (!harSvar && !valda() && !gäst.skickade) { $("sändfel").textContent = "Svara på minst en fråga eller välj minst en bild först."; return; }
  sänder = true; visaAntal(); $("läge").textContent = "Skickar …";
  try {
    await sparaSvar(gäst.id, svar); gäst.klar = true; minns();
    const kö = bilder.filter(b => !b.skickad); let i = 0;
    for (const b of kö) {
      $("läge").textContent = `Skickar bild ${++i} av ${kö.length} …`;
      await sparaBild(gäst.id, b.id, b.blob); gäst.skickade++; b.skickad = true; b.li.classList.add("klar"); b.li.querySelector("button").remove(); minns();
    }
    const delar = [harSvar && "dina svar", gäst.skickade && bildord(gäst.skickade)].filter(Boolean).join(" och ");
    $("tacktext").textContent = `Nu är ${delar} ${!harSvar && gäst.skickade === 1 ? "sparad" : "sparade"}. Håll det hemligt för Elin!`;
    for (const b of bilder) { URL.revokeObjectURL(b.url); b.li.remove(); } bilder = [];
    $("form").hidden = true; $("tack").hidden = false; $("tack").focus({ preventScroll: true }); $("tack").scrollIntoView({ block: "center" });
  } catch (fel) {
    $("sändfel").textContent = fel.status === 409 ? `Du har redan skickat ${MAX_BILDER} bilder, så resten kom inte med.` : "Allt kom inte fram. Kontrollera uppkopplingen och tryck på Skicka igen, så fortsätter vi där det stannade.";
  } finally { sänder = false; $("läge").textContent = "Senast den 10 januari!"; visaAntal(); }
};
$("mer").onclick = () => { $("tack").hidden = true; $("form").hidden = false; $("svar-minne").focus(); };
$("nytt").onclick = () => { gäst = tomGäst(); minns(); fyllI(); visaAntal(); $("mer").onclick(); $("minne").scrollIntoView(); };
visaAntal();
