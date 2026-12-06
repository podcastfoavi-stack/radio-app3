var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server/vercel-entry.ts
var vercel_entry_exports = {};
__export(vercel_entry_exports, {
  config: () => config,
  default: () => handler
});
module.exports = __toCommonJS(vercel_entry_exports);

// server/api-middlewares.ts
var import_crypto = __toESM(require("crypto"), 1);
var apiResponseCache = /* @__PURE__ */ new Map();
var fotmobSignConfig = {
  foo: "production:7a0fe27d78c8180a1a9e6bd79956545da54ca9b9",
  buildTime: "1796133346911",
  secret: "95b8dac1347969c240695449bad1a42c8777e1647a44ca779d2ddb74de782085",
  refreshedAt: 0
};
async function refreshFotmobSignConfigIfNeeded(force = false) {
  const now = Date.now();
  if (!force && fotmobSignConfig.refreshedAt > 0 && now - fotmobSignConfig.refreshedAt < 6 * 60 * 60 * 1e3) {
    return;
  }
  fotmobSignConfig.refreshedAt = now;
  try {
    const htmlResp = await fetch("https://www.fotmob.com/pt-BR", {
      signal: AbortSignal.timeout(4e3),
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
    });
    if (!htmlResp.ok) return;
    const html = await htmlResp.text();
    const appChunkMatch = html.match(/https:\/\/static\.fotmob\.com\/_next\/static\/chunks\/pages\/_app-[a-z0-9]+\.js/i);
    if (!appChunkMatch) return;
    const jsResp = await fetch(appChunkMatch[0], { signal: AbortSignal.timeout(4500) });
    if (!jsResp.ok) return;
    const js = await jsResp.text();
    const xmasMatch = js.match(/foo:"(production:[^"]+)",buildTime:"([^"]+)"\}[^]*?JSON\.stringify\(n\)\}([a-f0-9]{32,128})/i);
    if (xmasMatch) {
      fotmobSignConfig = {
        foo: xmasMatch[1],
        buildTime: xmasMatch[2],
        secret: xmasMatch[3],
        refreshedAt: now
      };
    }
  } catch {
  }
}
function buildFotmobXmasHeader(urlPath) {
  const body = {
    url: urlPath,
    code: Date.now(),
    foo: fotmobSignConfig.foo,
    buildTime: fotmobSignConfig.buildTime
  };
  const sig = import_crypto.default.createHash("md5").update(`${JSON.stringify(body)}${fotmobSignConfig.secret}`).digest("hex").toUpperCase();
  return Buffer.from(JSON.stringify({ body, signature: sig }), "utf8").toString("base64");
}
function normalizeFotmobTeamKey(name) {
  return String(name || "").replace(/[’‘`ʼ]/g, "'").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(fc|ec|sc|cf|ac|fk|sk|bk|club|clube|deportivo|atletico)\b/g, "").replace(/[^a-z0-9]/g, "").trim();
}
async function fetchShoutcastCasthostPage(pagePath, timeoutMs = 3500) {
  const cleanPath = pagePath.replace(/^\/+/, "");
  const tryCasthost = () => new Promise(async (resolve, reject) => {
    try {
      const https = await import("https");
      const tls = await import("tls");
      const req = https.request(
        `https://stm3.casthost.com.br:7626/${cleanPath}`,
        {
          method: "GET",
          timeout: timeoutMs,
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
            Accept: "text/html,text/plain,*/*"
          },
          checkServerIdentity: (host, cert) => {
            if (host === "stm3.casthost.com.br" && cert?.subject?.CN === "stm3.painelaudiocast.com.br") {
              return void 0;
            }
            return tls.checkServerIdentity(host, cert);
          }
        },
        (resp) => {
          if (!resp.statusCode || resp.statusCode < 200 || resp.statusCode >= 300) {
            resp.resume();
            reject(new Error(`HTTP ${resp.statusCode}`));
            return;
          }
          const chunks = [];
          resp.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
          resp.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
          resp.on("error", reject);
        }
      );
      req.on("timeout", () => {
        req.destroy(new Error("Timeout"));
      });
      req.on("error", reject);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
  try {
    const html = await tryCasthost();
    if (html) return html;
  } catch {
  }
  try {
    const fallbackResp = await fetch(`https://stm3.painelaudiocast.com.br:7626/${cleanPath}`, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (fallbackResp.ok) {
      return await fallbackResp.text();
    }
  } catch {
  }
  return "";
}
function decodeShoutcastEntities(s) {
  return (s || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
function extractCurrentSongFromPlayedHtml(html) {
  if (!html) return "";
  const rowRe = /<tr>\s*<td>\s*(\d{2}:\d{2}:\d{2})\s*<\/td>\s*<td>([\s\S]*?)<\/td>([\s\S]*?)<\/tr>/gi;
  let firstRowTitle = "";
  let m;
  while ((m = rowRe.exec(html)) !== null) {
    const title = decodeShoutcastEntities(m[2]);
    if (!title) continue;
    if (!firstRowTitle) firstRowTitle = title;
    if (/current\s+song/i.test(m[3] || "")) {
      return title;
    }
  }
  return firstRowTitle;
}
function registerFotmobAndMediaProxy(middlewares) {
  middlewares.use(async (req, res, next) => {
    if (req.url && req.url.startsWith("/api/voxhd-meta")) {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      const cleanProgramName = (raw) => {
        const stripped = (raw || "").replace(/\.(mp3|m4a|aac|ogg|wav)\b/gi, "").replace(/_/g, " ").replace(/[-–•|/]*\s*\bblocos?[\s_\-]*\d*\b/gi, "").replace(/[-–•|/]*\s*\bbl[\s_\-]*\d+\b/gi, "").replace(/\bblocos?\d*\b/gi, "").replace(/\s*[-–|/:]+\s*$/, "").replace(/^\s*[-–|/:]+\s*/, "").replace(/\s+/g, " ").trim();
        const norm = stripped.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        const displayMap = {
          "diante do altar": "Diante do Altar",
          "gospel retro": "Gospel Retr\xF4",
          "sertanejo classea": "Sertanejo Classe A",
          "sertanejo classe a": "Sertanejo Classe A",
          "bau sertanejo": "Ba\xFA Sertanejo",
          "avenida brasil retro": "Avenida Brasil Retr\xF4",
          "avenida brasil": "Avenida Brasil Retr\xF4",
          "jornal reporter brasil news": "Jornal Rep\xF3rter Brasil News",
          "cidade love": "Cidade Love",
          "music pop": "Music Pop",
          "nitro music": "Nitro Music",
          "pop play": "Pop Play",
          "pop show": "Pop Show",
          "vibe mix": "Vibe Mix",
          "vib mix": "Vibe Mix",
          "top play": "Top Play",
          "lovenejo": "Love Nejo",
          "love nejo": "Love Nejo",
          "love music": "Love Music",
          "love songs": "Love Songs",
          "nostalgia 90": "Nostalgia 90",
          "nostalgia90": "Nostalgia 90",
          "retro hits": "Retr\xF4 Hits",
          "80s pop": "80s Pop",
          "pop": "Pop",
          "adoracao sertaneja": "Adora\xE7\xE3o Sertaneja",
          "arena sertaneja": "Arena Sertaneja",
          "a vez do brasil": "A Vez do Brasil",
          "mais brasil": "Mais Brasil",
          "caldeirao musical": "Caldeir\xE3o Musical",
          "cavalo veio": "Cavalo V\xE9io",
          "dance revolution": "Dance Revolution",
          "estacao do forro": "Esta\xE7\xE3o do Forr\xF3",
          "estacao louvor": "Esta\xE7\xE3o Louvor",
          "review gospel": "Review Gospel",
          "gospel review": "Review Gospel",
          "macho vei": "Macho V\xE9i",
          "sabadao vip": "Sabad\xE3o VIP",
          "the music off time": "The Music Off Time",
          "mpb": "MPB"
        };
        if (displayMap[norm]) return displayMap[norm];
        const mpbHints = ["adriana calcanhot", "almir sater", "alceu valenca", "beto guedes", "caetano ", "djavan ", "emilio santiago", "gal costa acustico"];
        if (mpbHints.some((h) => norm.includes(h)) && !norm.includes("feliz natal")) return "MPB";
        const pop80Hints = [
          "a-ha take on me",
          "a ha take on me",
          "abba dancing queen",
          "ace of base",
          "bonnie tyler holding out",
          "bruce springsteen dancing in the dark",
          "calvin harris this is what you came for",
          "eartha kitt where is my man",
          "erasure a little respect",
          "erasure love to hate you",
          "ian carey keep on rising",
          "ice mc think about the way"
        ];
        if (pop80Hints.some((h) => norm.includes(h))) return "80s Pop";
        const popHints = ["alanis morissete", "alanis morissette"];
        if (popHints.some((h) => norm.includes(h))) return "Pop";
        return stripped;
      };
      let rawTitle = "";
      const streamInfo = {
        streamStatus: "",
        bitrate: "",
        sampleRate: "",
        listeners: "",
        listenerPeak: "",
        avgPlayTime: "",
        streamName: "",
        streamGenre: ""
      };
      const [playedHtml, idxHtml] = await Promise.all([
        fetchShoutcastCasthostPage("played.html?sid=1", 3500),
        fetchShoutcastCasthostPage("index.html?sid=1", 3500)
      ]);
      const currentFromPlayed = extractCurrentSongFromPlayedHtml(playedHtml);
      if (currentFromPlayed) {
        rawTitle = currentFromPlayed;
      }
      if (idxHtml) {
        const extractField = (labelRe) => {
          const m = idxHtml.match(labelRe);
          return m ? decodeShoutcastEntities(m[1]) : "";
        };
        const playingRaw = extractField(/Playing Now:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i);
        if (!rawTitle && playingRaw) rawTitle = playingRaw;
        streamInfo.streamStatus = extractField(/Stream Status:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i);
        streamInfo.listenerPeak = extractField(/Listener Peak:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i);
        streamInfo.avgPlayTime = extractField(/Avg\.\s*Play Time:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i);
        streamInfo.streamName = extractField(/Stream Name:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i);
        streamInfo.streamGenre = extractField(/Stream Genre\(s\):\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i);
        const bitM = streamInfo.streamStatus.match(/(\d+\s*kbps)/i);
        const khzM = streamInfo.streamStatus.match(/(\d+(?:\.\d+)?\s*kHz)/i);
        const listM = streamInfo.streamStatus.match(/with\s+(\d+)\s+listeners?/i);
        if (bitM) streamInfo.bitrate = bitM[1];
        if (khzM) streamInfo.sampleRate = khzM[1];
        if (listM) streamInfo.listeners = listM[1];
      }
      if (!rawTitle || rawTitle.includes("404 Not Found") || rawTitle.length < 2) {
        const sText = await fetchShoutcastCasthostPage("7.html", 3e3);
        if (sText) {
          const parts = sText.split(",");
          if (parts.length >= 7 && parts[6]) {
            rawTitle = parts.slice(6).join(",").replace(/<[^>]*>/g, "").trim();
          }
        }
      }
      const cleanProg = cleanProgramName(rawTitle);
      res.statusCode = 200;
      res.end(JSON.stringify({
        raw: rawTitle || "Brasil L\xEDder FM",
        program: cleanProg || "Brasil L\xEDder FM",
        ...streamInfo
      }));
      return;
    }
    if (req.url && req.url.startsWith("/api/live-stream")) {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.setHeader("Connection", "keep-alive");
      try {
        const https = await import("https");
        const targetStreamUrl = "https://stm3.painelaudiocast.com.br:7626/stream//";
        const clientReq = https.get(targetStreamUrl, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)",
            "Accept": "*/*"
          }
        }, (streamRes) => {
          res.statusCode = streamRes.statusCode || 200;
          streamRes.pipe(res);
        });
        clientReq.on("error", () => {
          if (!res.headersSent) res.statusCode = 502;
          res.end();
        });
        req.on("close", () => {
          clientReq.destroy();
        });
      } catch {
        if (!res.headersSent) res.statusCode = 502;
        res.end();
      }
      return;
    }
    if (req.url && req.url.startsWith("/api/audio-proxy")) {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Range, Content-Type, Accept");
      if (req.method === "OPTIONS") {
        res.statusCode = 200;
        res.end();
        return;
      }
      const urlObj = new URL(req.url, "http://localhost");
      const targetUrl = urlObj.searchParams.get("url");
      if (!targetUrl) {
        res.statusCode = 400;
        res.end("Missing url param");
        return;
      }
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15e3);
        const headers = {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          "Accept": "audio/*,video/*,*/*"
        };
        if (req.headers.range) {
          headers["Range"] = String(req.headers.range);
        }
        const resp = await fetch(targetUrl, { signal: controller.signal, headers });
        clearTimeout(timeoutId);
        if (resp.ok || resp.status === 206) {
          res.statusCode = resp.status;
          const rawCt = (resp.headers.get("content-type") || "").toLowerCase();
          let ct = rawCt;
          if (!ct || ct.includes("octet-stream") || ct.includes("binary")) {
            ct = targetUrl.includes(".m4a") || targetUrl.includes(".mp4") ? "audio/mp4" : "audio/mpeg";
          } else if (ct.startsWith("video/mp4")) {
            ct = "audio/mp4";
          }
          res.setHeader("Content-Type", ct);
          res.setHeader("Content-Disposition", "inline");
          res.setHeader("Accept-Ranges", "bytes");
          const cl = resp.headers.get("content-length");
          if (cl) res.setHeader("Content-Length", cl);
          const cr = resp.headers.get("content-range");
          if (cr) res.setHeader("Content-Range", cr);
          if (resp.body) {
            const { Readable } = await import("stream");
            Readable.fromWeb(resp.body).pipe(res);
          } else {
            const buf = await resp.arrayBuffer();
            res.end(Buffer.from(buf));
          }
          return;
        }
      } catch {
      }
      if (!res.headersSent) {
        res.statusCode = 502;
        res.end("Audio unavailable");
      }
      return;
    }
    if (req.url && req.url.startsWith("/api/suno/audio")) {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Range, Content-Type, Accept");
      if (req.method === "OPTIONS") {
        res.statusCode = 200;
        res.end();
        return;
      }
      const urlObj = new URL(req.url, "http://localhost");
      const clipId = (urlObj.searchParams.get("id") || "").replace(/[^a-zA-Z0-9-]/g, "");
      if (!clipId) {
        res.statusCode = 400;
        res.end("Missing Suno clip id");
        return;
      }
      const candidates = [
        `https://cdn1.suno.ai/${clipId}.mp4`,
        `https://d2lwuy8qc234o3.cloudfront.net/1/clip/${clipId}.m4a`
      ];
      const reqHeaders = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "audio/*,video/*,*/*"
      };
      if (req.headers.range) {
        reqHeaders["Range"] = String(req.headers.range);
      }
      for (const audioSrc of candidates) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 12e3);
          const resp = await fetch(audioSrc, { signal: controller.signal, headers: reqHeaders });
          clearTimeout(timeoutId);
          if (resp.ok || resp.status === 206) {
            res.statusCode = resp.status;
            res.setHeader("Content-Type", "audio/mp4");
            res.setHeader("Content-Disposition", "inline");
            res.setHeader("Accept-Ranges", "bytes");
            res.setHeader("Cache-Control", "public, max-age=3600");
            const cl = resp.headers.get("content-length");
            if (cl) res.setHeader("Content-Length", cl);
            const cr = resp.headers.get("content-range");
            if (cr) res.setHeader("Content-Range", cr);
            if (resp.body) {
              const { Readable } = await import("stream");
              Readable.fromWeb(resp.body).pipe(res);
            } else {
              const buf = await resp.arrayBuffer();
              res.end(Buffer.from(buf));
            }
            return;
          }
        } catch {
        }
      }
      if (!res.headersSent) {
        res.statusCode = 404;
        res.end("Suno audio unavailable");
      }
      return;
    }
    if (req.url && req.url.startsWith("/api/fotmob/matches")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const urlObj = new URL(req.url, "http://localhost");
      const dateParam = urlObj.searchParams.get("date") || "";
      const showParam = urlObj.searchParams.get("show") || "";
      const cacheKey = `matches_${dateParam}_${showParam}`;
      const cached = apiResponseCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < 15e3) {
        res.statusCode = 200;
        res.end(cached.body);
        return;
      }
      try {
        await refreshFotmobSignConfigIfNeeded(false);
        const targetPath = `/api/data/matches?date=${encodeURIComponent(dateParam)}&timezone=America%2FSao_Paulo&locale=pt-BR${showParam ? `&show=${encodeURIComponent(showParam)}` : ""}`;
        const targetUrl = `https://www.fotmob.com${targetPath}`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4500);
        const resp = await fetch(targetUrl, {
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept": "application/json, text/plain, */*",
            "Referer": "https://www.fotmob.com/pt-BR",
            "x-mas": buildFotmobXmasHeader(targetPath)
          }
        });
        clearTimeout(timeoutId);
        if (resp.status === 401) {
          await refreshFotmobSignConfigIfNeeded(true);
        }
        if (resp.ok) {
          const text = await resp.text();
          try {
            const parsed = JSON.parse(text);
            const isIrOrAbandoned = (m) => {
              if (!m) return false;
              if (m.status?.cancelled) return true;
              const tokens = [
                m.status?.liveTime?.short,
                m.status?.liveTime?.long,
                m.status?.reason?.short,
                m.status?.reason?.long,
                m.status?.type?.shortDetail,
                m.status?.type?.detail
              ].map((v) => String(v || "").trim()).filter(Boolean);
              return tokens.some(
                (tok) => /^ir$/i.test(tok) || /\bir\b/i.test(tok) || /interrompid|interrupted|abandonad|abandoned|cancelad|cancelled|adiad|postponed|suspens/i.test(tok)
              );
            };
            if (Array.isArray(parsed?.leagues) && (showParam === "ongoing" || parsed.leagues.length > 0)) {
              parsed.leagues = parsed.leagues.map((lg) => ({
                ...lg,
                matches: Array.isArray(lg.matches) ? lg.matches.filter((m) => !isIrOrAbandoned(m)) : []
              })).filter((lg) => lg.matches.length > 0);
              const cleanBody = JSON.stringify(parsed);
              apiResponseCache.set(cacheKey, { body: cleanBody, ts: Date.now() });
              res.statusCode = 200;
              res.end(cleanBody);
              return;
            }
          } catch {
          }
        }
      } catch {
      }
      try {
        let brDateStr = "";
        if (/^\d{8}$/.test(dateParam)) {
          brDateStr = `${dateParam.slice(6, 8)}/${dateParam.slice(4, 6)}/${dateParam.slice(0, 4)}`;
        } else {
          const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(/* @__PURE__ */ new Date()).split("/");
          brDateStr = `${parts[0]}/${parts[1]}/${parts[2]}`;
        }
        const url365 = `https://webws.365scores.com/web/games/allscores/?appTypeId=5&langId=31&timezoneName=America/Sao_Paulo&userCountryId=21&sports=1&startDate=${encodeURIComponent(brDateStr)}&endDate=${encodeURIComponent(brDateStr)}`;
        const resp365 = await fetch(url365, {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (resp365.ok) {
          const data365 = await resp365.json();
          const rawGames = Array.isArray(data365?.games) ? data365.games.filter((g) => g && g.sportId === 1) : [];
          const leagueMap = /* @__PURE__ */ new Map();
          for (const g of rawGames) {
            const stRaw = String(g.statusText || "").trim();
            const shortRaw = String(g.shortStatusText || "").trim();
            const isCancelled = g.statusGroup === 5 || g.statusGroup === 6 || /^ir$/i.test(stRaw) || /^ir$/i.test(shortRaw) || /adiado|cancelado|suspenso|interrompido|interrupted|abandonado|abandoned/i.test(`${stRaw} ${shortRaw}`);
            if (isCancelled) continue;
            const isOngoing = g.statusGroup === 3;
            const isFinished = g.statusGroup === 4;
            if (showParam === "ongoing" && !isOngoing) continue;
            const compId = String(g.competitionId || g.competitionDisplayName || "0");
            const compName = String(g.competitionDisplayName || "Futebol").trim();
            if (!leagueMap.has(compId)) {
              leagueMap.set(compId, {
                id: Number(g.competitionId) || 0,
                name: compName,
                matches: []
              });
            }
            const hComp = g.homeCompetitor || {};
            const aComp = g.awayCompetitor || {};
            const hScore = hComp.score !== void 0 && hComp.score !== null && Number(hComp.score) >= 0 ? Number(hComp.score) : 0;
            const aScore = aComp.score !== void 0 && aComp.score !== null && Number(aComp.score) >= 0 ? Number(aComp.score) : 0;
            const stText = String(g.statusText || "").trim();
            const isIntervalo = /intervalo|int\b|ht\b/i.test(stText);
            const gTimeDisp = String(g.gameTimeDisplay || "").trim();
            const liveShort = isIntervalo ? "INT" : gTimeDisp ? gTimeDisp.includes("'") ? gTimeDisp : `${gTimeDisp}'` : stText || "AO VIVO";
            const hasPen = hComp.penaltyScore !== void 0 && hComp.penaltyScore !== null && Number(hComp.penaltyScore) >= 0 || /p[êe]nalt/i.test(stText);
            const channelsList = Array.isArray(g.tvNetworks) ? g.tvNetworks.map((t) => ({ name: String(t?.name || "").trim() })).filter((t) => t.name) : [];
            leagueMap.get(compId).matches.push({
              id: g.id,
              time: g.startTime,
              timeTS: g.startTime ? new Date(g.startTime).getTime() : Date.now(),
              source365: true,
              channels: channelsList,
              home: {
                id: hComp.id || 0,
                name: String(hComp.name || "Mandante").trim(),
                score: hScore,
                logo: hComp.id ? `https://imagecache.365scores.com/image/upload/f_png,w_64,h_64,c_limit,q_auto:eco,dpr_2,d_Competitors:default1.png/v1/Competitors/${hComp.id}` : "",
                penScore: hasPen && hComp.penaltyScore !== void 0 ? hComp.penaltyScore : void 0
              },
              away: {
                id: aComp.id || 0,
                name: String(aComp.name || "Visitante").trim(),
                score: aScore,
                logo: aComp.id ? `https://imagecache.365scores.com/image/upload/f_png,w_64,h_64,c_limit,q_auto:eco,dpr_2,d_Competitors:default1.png/v1/Competitors/${aComp.id}` : "",
                penScore: hasPen && aComp.penaltyScore !== void 0 ? aComp.penaltyScore : void 0
              },
              status: {
                utcTime: g.startTime,
                started: isOngoing || isFinished,
                finished: isFinished,
                ongoing: isOngoing,
                cancelled: false,
                liveTime: {
                  short: isOngoing ? liveShort : isFinished ? "FIM" : "",
                  long: isOngoing ? stText || liveShort : isFinished ? "Encerrado" : "",
                  basePeriod: Number(g.gameTime) || 0
                },
                reason: {
                  short: hasPen ? "Pen" : isFinished ? "FT" : ""
                }
              }
            });
          }
          const leaguesArr = Array.from(leagueMap.values()).filter((l) => l.matches && l.matches.length > 0);
          const payload = JSON.stringify({ leagues: leaguesArr, source: "365scores" });
          apiResponseCache.set(cacheKey, { body: payload, ts: Date.now() });
          res.statusCode = 200;
          res.end(payload);
          return;
        }
      } catch {
      }
      if (cached) {
        res.statusCode = 200;
        res.end(cached.body);
        return;
      }
      res.statusCode = 200;
      res.end(JSON.stringify({ leagues: [] }));
      return;
    }
    if (req.url && req.url.startsWith("/api/fotmob/tvguide")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedTv = apiResponseCache.get("tvguide_br");
      if (cachedTv && Date.now() - cachedTv.ts < 6e4) {
        res.statusCode = 200;
        res.end(cachedTv.body);
        return;
      }
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6e3);
        const resp = await fetch("https://www.fotmob.com/pt-BR/tv-guide/br?sort=time", {
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Referer": "https://www.fotmob.com/"
          }
        });
        clearTimeout(timeoutId);
        if (resp.ok) {
          const html = await resp.text();
          const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
          if (match) {
            const nextData = JSON.parse(match[1]);
            const tvGroup = nextData.props?.pageProps?.fallback?.["tvguide-groups:br"] || {};
            const isIrTvMatch = (tvm) => {
              if (!tvm) return false;
              if (tvm.status?.cancelled) return true;
              const toks = [
                tvm.status?.liveTime?.short,
                tvm.status?.liveTime?.long,
                tvm.status?.reason?.short,
                tvm.status?.reason?.long
              ].map((v) => String(v || "").trim()).filter(Boolean);
              return toks.some((t) => /^ir$/i.test(t) || /interrompid|interrupted|cancelad|adiad|suspens|abandonad/i.test(t));
            };
            if (tvGroup && typeof tvGroup === "object") {
              for (const dk of Object.keys(tvGroup)) {
                if (Array.isArray(tvGroup[dk])) {
                  tvGroup[dk] = tvGroup[dk].map((grp) => ({
                    ...grp,
                    matches: Array.isArray(grp.matches) ? grp.matches.filter((tvm) => !isIrTvMatch(tvm)) : []
                  })).filter((grp) => grp.matches.length > 0);
                }
              }
            }
            const bodyStr = JSON.stringify(tvGroup);
            apiResponseCache.set("tvguide_br", { body: bodyStr, ts: Date.now() });
            res.statusCode = 200;
            res.end(bodyStr);
            return;
          }
        }
      } catch {
      }
      if (cachedTv) {
        res.statusCode = 200;
        res.end(cachedTv.body);
        return;
      }
      res.statusCode = 200;
      res.end(JSON.stringify({}));
      return;
    }
    if (req.url && req.url.startsWith("/api/presentediario")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const nowSP = /* @__PURE__ */ new Date();
      const spIsoDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(nowSP);
      const spBrDate = new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      }).format(nowSP);
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7e3);
        const resp = await fetch("https://presentediario.transmundial.org.br/js/2026.json", {
          signal: controller.signal,
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        clearTimeout(timeoutId);
        if (resp.ok) {
          const list = await resp.json();
          if (Array.isArray(list) && list.length > 0) {
            const mmdd = spIsoDate.slice(5);
            const exactItem = list.find((it) => it?.publishedAt === spIsoDate) || list.find((it) => typeof it?.publishedAt === "string" && it.publishedAt.endsWith(mmdd)) || list[0];
            const cleanHtmlText = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            res.statusCode = 200;
            res.end(JSON.stringify({
              ...exactItem,
              excerpt: cleanHtmlText(exactItem.excerpt || ""),
              date: spBrDate,
              publishedAt: exactItem.publishedAt || spIsoDate
            }));
            return;
          }
        }
      } catch {
      }
      res.statusCode = 200;
      res.end(JSON.stringify({
        title: "Presente Di\xE1rio",
        reference: "Salmos 23.1",
        keyVerse: "O Senhor \xE9 o meu pastor; nada me faltar\xE1.",
        excerpt: "Medita\xE7\xE3o di\xE1ria da R\xE1dio Trans Mundial.",
        date: spBrDate,
        publishedAt: spIsoDate
      }));
      return;
    }
    if (req.url && req.url.startsWith("/api/amomeupet/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const fallbackPetNews = [
        {
          id: "pet_1",
          title: "\u201CEle n\xE3o era bravo, s\xF3 estava com medo\u201D: Protetores resgatam c\xE3o fila em situa\xE7\xE3o extrema e descobrem sua verdadeira personalidade",
          link: "https://www.amomeupet.org/noticias/17826/-ele-nao-era-bravo-so-estava-com-medo-protetores-resgatam-cao-fila-em-situacao-extrema-e-descobrem-sua-verdade",
          date: "12/10/2026",
          tag: "c\xE3es"
        },
        {
          id: "pet_2",
          title: "\u201COlha s\xF3 isso, o que eu fa\xE7o?\u201D: Adestrador se surpreende ao descobrir onde periquito resolveu fazer ninho",
          link: "https://www.amomeupet.org/noticias/17796/-olha-so-isso-o-que-eu-faco-adestrador-se-surpreende-ao-descobrir-onde-periquito-resolveu-fazer-ninho",
          date: "12/10/2026",
          tag: "aves"
        },
        {
          id: "pet_3",
          title: "\u201CEle s\xF3 queria agradecer por um milagre\u201D: Homem faz peregrina\xE7\xE3o de 318 km por seu c\xE3o e acaba salvando outras vidas",
          link: "https://www.amomeupet.org/noticias/17843/-ele-so-queria-agradecer-por-um-milagre-homem-faz-peregrinacao-de-318-km-por-seu-cao-e-acaba-salvando-outras-v",
          date: "12/10/2026",
          tag: "c\xE3es"
        },
        {
          id: "pet_4",
          title: "\u201CEle n\xE3o sabia o que era ter uma fam\xEDlia\u201D: C\xE3o idoso resgatado das ruas aprende a confiar ap\xF3s ganhar amor",
          link: "https://www.amomeupet.org/noticias/17846/-ele-nao-sabia-o-que-era-ter-uma-familia-cao-idoso-resgatado-das-ruas-aprende-a-confiar-apos-ganhar-amor",
          date: "12/10/2026",
          tag: "resgate"
        },
        {
          id: "pet_5",
          title: "\u201CEla estava sozinha e assustada\u201D: Casal enfrenta noite de chuva procurando cachorrinha e mobiliza cidade inteira para encontr\xE1-la",
          link: "https://www.amomeupet.org/noticias/17845/-ela-estava-sozinha-e-assustada-casal-enfrenta-noite-de-chuva-procurando-cachorrinha-e-mobiliza-cidade-inteira",
          date: "12/10/2026",
          tag: "c\xE3es"
        }
      ];
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7e3);
        const resp = await fetch("https://www.amomeupet.org/", {
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
          }
        });
        clearTimeout(timeoutId);
        if (resp.ok) {
          const html = await resp.text();
          const regex = /<a[^>]*class=["']?widget__title["']?[^>]*href=["']?([^"'>]+)["']?[^>]*>([\s\S]*?)<\/a>/gi;
          let match;
          const items = [];
          const seen = /* @__PURE__ */ new Set();
          while ((match = regex.exec(html)) !== null) {
            const link = match[1];
            let title = match[2].replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
            if (title && !seen.has(title)) {
              seen.add(title);
              items.push({
                id: `pet_${items.length + 1}`,
                title,
                link: link.startsWith("http") ? link : `https://www.amomeupet.org${link}`,
                date: "12/10/2026"
              });
            }
          }
          if (items.length > 0) {
            res.statusCode = 200;
            res.end(JSON.stringify(items));
            return;
          }
        }
      } catch {
      }
      res.statusCode = 200;
      res.end(JSON.stringify(fallbackPetNews));
      return;
    }
    if (req.url && req.url.startsWith("/api/melhoresdestinos/promocoes")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const fallbackPromos = [
        {
          id: "md-europa-lisboa",
          titulo: "Passagens a\xE9reas promocionais para Lisboa, Madri e Paris saindo do Brasil a partir de R$ 2.890 ida e volta com taxas",
          tempoAtras: "HOJE",
          categoria: "Voos Internacionais",
          link: "https://www.melhoresdestinos.com.br/promocoes-de-viagem"
        },
        {
          id: "md-gramado-serra",
          titulo: "Pacotes para Gramado e Canela na Serra Ga\xFAcha: voos + hospedagem com caf\xE9 da manh\xE3 a partir de R$ 790 por pessoa",
          tempoAtras: "HOJE",
          categoria: "Destinos Nacionais",
          link: "https://www.melhoresdestinos.com.br/promocoes-de-viagem"
        },
        {
          id: "md-argentina-voos",
          titulo: "Especial Am\xE9rica do Sul! Passagens para Buenos Aires, Santiago e Bariloche a partir de R$ 1.093 ida e volta",
          tempoAtras: "HOJE",
          categoria: "Passagens A\xE9reas",
          link: "https://www.melhoresdestinos.com.br/promocoes-de-viagem"
        },
        {
          id: "md-orlando-disney",
          titulo: "Super promo\xE7\xE3o Estados Unidos! Passagens para Miami e Orlando a partir de R$ 2.190 ida e volta",
          tempoAtras: "HOJE",
          categoria: "Passagens A\xE9reas",
          link: "https://www.melhoresdestinos.com.br/promocoes-de-viagem"
        },
        {
          id: "md-nordeste-resorts",
          titulo: "Resorts All Inclusive no Nordeste: di\xE1rias com at\xE9 35% de desconto em Porto de Galinhas, Macei\xF3 e Maragogi",
          tempoAtras: "HOJE",
          categoria: "Hot\xE9is & Resorts",
          link: "https://www.melhoresdestinos.com.br/promocoes-de-viagem"
        },
        {
          id: "md-cruzeiros-litoral",
          titulo: "Temporada de Cruzeiros pelo litoral brasileiro: cabines com desconto especial e parcelamento em at\xE9 12x sem juros",
          tempoAtras: "HOJE",
          categoria: "Cruzeiros",
          link: "https://www.melhoresdestinos.com.br/promocoes-de-viagem"
        }
      ];
      try {
        const resp = await fetch("https://www.melhoresdestinos.com.br/feed", {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
          }
        });
        if (resp.ok) {
          const xml = await resp.text();
          const items = [];
          const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
          for (const m of itemMatches) {
            const itemXml = m[1];
            const titMatch = itemXml.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/i) || itemXml.match(/<title>([\s\S]*?)<\/title>/i);
            const linkMatch = itemXml.match(/<link>([\s\S]*?)<\/link>/i);
            const pubMatch = itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
            if (titMatch) {
              const tit = titMatch[1].replace(/<[^>]+>/g, "").trim();
              let tempoStr = "recentemente";
              if (pubMatch) {
                try {
                  const diffHours = Math.max(1, Math.round((Date.now() - new Date(pubMatch[1]).getTime()) / 36e5));
                  if (diffHours > 24) continue;
                  tempoStr = `h\xE1 ${diffHours} hora${diffHours > 1 ? "s" : ""}`;
                } catch {
                }
              }
              items.push({
                id: `md-${items.length}`,
                titulo: tit,
                tempoAtras: tempoStr,
                categoria: "Viagem & Promo\xE7\xF5es",
                link: linkMatch ? linkMatch[1].trim() : "https://www.melhoresdestinos.com.br"
              });
            }
          }
          if (items.length > 0) {
            const combined = [...items];
            fallbackPromos.forEach((fb) => {
              if (!combined.some((c) => c.titulo === fb.titulo)) {
                combined.push(fb);
              }
            });
            res.end(JSON.stringify(combined.slice(0, 20)));
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify(fallbackPromos));
      return;
    }
    if (req.url && req.url.startsWith("/api/brasil61/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const fallbackBrasil61 = [
        { id: "b61_1", title: "O TEMPO E A TEMPERATURA: Regi\xE3o Sudeste tem pancadas de chuva, alerta de tempestade e baixa umidade", link: "https://brasil61.com/noticias" },
        { id: "b61_2", title: "Custo do cr\xE9dito segue como principal barreira para a ind\xFAstria, aponta CNI", link: "https://brasil61.com/noticias" },
        { id: "b61_3", title: "Brasil leva 20 empresas de tecnologia a evento sobre intelig\xEAncia artificial nos EUA", link: "https://brasil61.com/noticias" },
        { id: "b61_4", title: "Dengue: casos prov\xE1veis caem 70% no Brasil em 2026", link: "https://brasil61.com/noticias" },
        { id: "b61_5", title: "Previs\xE3o indica instabilidade no Paran\xE1 e Santa Catarina com redu\xE7\xE3o de chuvas no RS", link: "https://brasil61.com/noticias" }
      ];
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7e3);
        const resp = await fetch("https://brasil61.com/noticias", {
          signal: controller.signal,
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        clearTimeout(timeoutId);
        if (resp.ok) {
          const html = await resp.text();
          const titles = [];
          const seen = /* @__PURE__ */ new Set();
          const nextMatch = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
          if (nextMatch && nextMatch[1]) {
            try {
              const nextJson = JSON.parse(nextMatch[1]);
              const latest = nextJson?.props?.pageProps?.latest;
              if (Array.isArray(latest)) {
                for (const item of latest) {
                  const t = (item?.titulo || item?.title || "").replace(/\s+/g, " ").trim();
                  const slug = item?.slug || item?.url || "";
                  if (t && t.length > 15 && !seen.has(t)) {
                    seen.add(t);
                    titles.push({
                      id: `b61_${titles.length + 1}`,
                      title: t,
                      link: slug ? slug.startsWith("http") ? slug : `https://brasil61.com/n/${slug.replace(/^\/+/, "")}` : "https://brasil61.com/noticias"
                    });
                  }
                  if (titles.length >= 18) break;
                }
              }
            } catch {
            }
          }
          if (titles.length === 0) {
            const regex = /<a[^>]*href="(\/n\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
            let m;
            while ((m = regex.exec(html)) && titles.length < 18) {
              const t = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
              if (t && t.length > 20 && !seen.has(t)) {
                seen.add(t);
                titles.push({
                  id: `b61_${titles.length + 1}`,
                  title: t,
                  link: "https://brasil61.com" + m[1]
                });
              }
            }
          }
          if (titles.length > 0) {
            res.end(JSON.stringify(titles));
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify(fallbackBrasil61));
      return;
    }
    if (req.url && req.url.startsWith("/api/ebc/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedEbc = apiResponseCache.get("ebc_noticias_v2");
      if (cachedEbc && Date.now() - cachedEbc.ts < 5 * 60 * 1e3) {
        res.end(cachedEbc.body);
        return;
      }
      const decodeEbcEntities = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const isPhotoCreditOrJunk = (txt) => {
        if (!txt || txt.length < 22) return true;
        if (/\/(?:ag[êe]ncia brasil|ebc|reuters|afp|ap|getty|arquivo|divulga[çc][ãa]o|foto)\b/i.test(txt)) return true;
        if (/^(?:leia mais|ouvir|baixar|saiba mais|foto:|cr[ée]dito:|imagem:)/i.test(txt)) return true;
        if (txt.split(/\s+/).length < 4) return true;
        return false;
      };
      const fallbackEbc = [
        { id: "ebc_1", title: "Fim da escala 6x1 volta ao debate no Senado nesta semana com vota\xE7\xE3o agendada", link: "https://agenciabrasil.ebc.com.br/radioagencia-nacional" },
        { id: "ebc_2", title: "T\xE9cnicos do TSE concluem an\xE1lise e n\xE3o encontram irregularidades em canais oficiais", link: "https://agenciabrasil.ebc.com.br/radioagencia-nacional" },
        { id: "ebc_3", title: "For\xE7as federais e estaduais intensificam a\xE7\xF5es contra queimadas na regi\xE3o amaz\xF4nica", link: "https://agenciabrasil.ebc.com.br/radioagencia-nacional" },
        { id: "ebc_4", title: "Programas de sa\xFAde e assist\xEAncia respirat\xF3ria s\xE3o refor\xE7ados em capitais do pa\xEDs", link: "https://agenciabrasil.ebc.com.br/radioagencia-nacional" }
      ];
      try {
        const titles = [];
        const seen = /* @__PURE__ */ new Set();
        try {
          const rssResp = await fetch("https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml", {
            signal: AbortSignal.timeout(5500),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
          });
          if (rssResp.ok) {
            const xml = await rssResp.text();
            const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
            for (const im of itemMatches) {
              const tM = im[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
              const lM = im[1].match(/<link>([\s\S]*?)<\/link>/i);
              const dM = im[1].match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
              const t = decodeEbcEntities(tM ? tM[1] : "");
              const l = (lM ? lM[1] : "").replace(/\s+/g, "").trim();
              const pubMs = dM ? Date.parse(dM[1].trim()) : 0;
              if (!isPhotoCreditOrJunk(t) && !seen.has(t.toLowerCase())) {
                seen.add(t.toLowerCase());
                titles.push({
                  id: `ebc_${titles.length + 1}`,
                  title: t,
                  link: l || "https://agenciabrasil.ebc.com.br/ultimas",
                  pubMs: isNaN(pubMs) ? 0 : pubMs
                });
              }
              if (titles.length >= 24) break;
            }
          }
        } catch {
        }
        if (titles.length < 10) {
          for (const targetUrl of [
            "https://agenciabrasil.ebc.com.br/radioagencia-nacional/ultimas",
            "https://agenciabrasil.ebc.com.br/radioagencia-nacional"
          ]) {
            try {
              const resp = await fetch(targetUrl, {
                signal: AbortSignal.timeout(5e3),
                headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
              });
              if (resp.ok) {
                const html = await resp.text();
                const regex = /<a[^>]*href="([^"]*\/radioagencia-nacional\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
                let m;
                while ((m = regex.exec(html)) && titles.length < 24) {
                  if (/<img\b/i.test(m[2])) continue;
                  const rawT = decodeEbcEntities(m[2]);
                  if (!isPhotoCreditOrJunk(rawT) && !seen.has(rawT.toLowerCase())) {
                    seen.add(rawT.toLowerCase());
                    titles.push({
                      id: `ebc_${titles.length + 1}`,
                      title: rawT,
                      link: m[1].startsWith("http") ? m[1] : "https://agenciabrasil.ebc.com.br" + m[1],
                      pubMs: 0
                    });
                  }
                }
              }
            } catch {
            }
          }
        }
        if (titles.length > 0) {
          titles.sort((a, b) => (b.pubMs || 0) - (a.pubMs || 0));
          const bodyStr = JSON.stringify(titles.map(({ pubMs: _p, ...rest }) => rest));
          apiResponseCache.set("ebc_noticias_v2", { body: bodyStr, ts: Date.now() });
          res.end(bodyStr);
          return;
        }
      } catch {
      }
      res.end(JSON.stringify(fallbackEbc));
      return;
    }
    if (req.url && req.url.startsWith("/api/noticias/hoje")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedToday = apiResponseCache.get("noticias_hoje_rss_v1");
      if (cachedToday && Date.now() - cachedToday.ts < 4 * 60 * 1e3) {
        res.end(cachedToday.body);
        return;
      }
      const decodeRssText = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const nowMs = Date.now();
      const todaySpStr = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(nowMs));
      const maxAgeMs = 36 * 60 * 60 * 1e3;
      const feedSources = [
        { portal: "Google News", url: "https://news.google.com/rss?hl=pt-BR&gl=BR&ceid=BR:pt-419", isGoogle: true },
        { portal: "Brasil Hoje", url: "https://news.google.com/rss/search?q=Brasil+when:1d&hl=pt-BR&gl=BR&ceid=BR:pt-419", isGoogle: true },
        { portal: "G1", url: "https://g1.globo.com/rss/g1/", isGoogle: false },
        { portal: "CNN Brasil", url: "https://www.cnnbrasil.com.br/feed/", isGoogle: false },
        { portal: "UOL", url: "https://rss.uol.com.br/feed/noticias.xml", isGoogle: false },
        { portal: "Ag\xEAncia Brasil", url: "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml", isGoogle: false },
        { portal: "BBC Brasil", url: "https://feeds.bbci.co.uk/portuguese/rss.xml", isGoogle: false },
        { portal: "Poder360", url: "https://www.poder360.com.br/poder-hoje/feed/", isGoogle: false }
      ];
      const allEntries = [];
      const seenNorm = /* @__PURE__ */ new Set();
      await Promise.allSettled(
        feedSources.map(async (src) => {
          try {
            const resp = await fetch(src.url, {
              signal: AbortSignal.timeout(5500),
              headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
            });
            if (!resp.ok) return;
            const xml = await resp.text();
            const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
            for (const it of items.slice(0, 12)) {
              const block = it[1];
              const tM = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
              const lM = block.match(/<link>([\s\S]*?)<\/link>/i);
              const dM = block.match(/<(?:pubDate|dc:date|published|updated)>([\s\S]*?)<\/(?:pubDate|dc:date|published|updated)>/i);
              const sourceM = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i);
              let rawTitle = decodeRssText(tM ? tM[1] : "");
              let portalName = src.portal;
              if (src.isGoogle) {
                const gSource = decodeRssText(sourceM ? sourceM[1] : "");
                const dashIdx = rawTitle.lastIndexOf(" - ");
                if (dashIdx > 15) {
                  const tail = rawTitle.slice(dashIdx + 3).trim();
                  if (tail && tail.length <= 36) {
                    portalName = gSource || tail;
                    rawTitle = rawTitle.slice(0, dashIdx).trim();
                  }
                } else if (gSource) {
                  portalName = gSource;
                }
              }
              if (!rawTitle || rawTitle.length < 22) continue;
              if (/\/(?:ag[êe]ncia brasil|ebc|reuters|afp|ap|foto)\b/i.test(rawTitle)) continue;
              if (/^(?:poder hoje:|assista ao|ou[çc]a:|ao vivo:)/i.test(rawTitle) && rawTitle.length < 32) continue;
              const rawDateStr = dM ? dM[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : "";
              const parsedMs = rawDateStr ? Date.parse(rawDateStr) : 0;
              const pubMs = !isNaN(parsedMs) && parsedMs > 0 ? parsedMs : 0;
              if (pubMs > 0 && nowMs - pubMs > maxAgeMs) continue;
              let itemSpYmd = "";
              let hora = "";
              let data = "";
              if (pubMs > 0) {
                const dtObj = new Date(pubMs);
                itemSpYmd = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(dtObj);
                hora = new Intl.DateTimeFormat("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false
                }).format(dtObj);
                data = new Intl.DateTimeFormat("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                  day: "2-digit",
                  month: "2-digit"
                }).format(dtObj);
              }
              const normKey = rawTitle.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "").slice(0, 64);
              if (!normKey || seenNorm.has(normKey)) continue;
              seenNorm.add(normKey);
              const link = (lM ? lM[1] : "").replace(/<!\[CDATA\[|\]\]>/g, "").trim();
              allEntries.push({
                id: `hoje_${allEntries.length + 1}`,
                portal: portalName,
                title: rawTitle,
                link: link || "https://news.google.com/",
                hora,
                data,
                pubMs,
                isToday: itemSpYmd === todaySpStr
              });
            }
          } catch {
          }
        })
      );
      const todayOnly = allEntries.filter((e) => e.isToday);
      const finalPool = (todayOnly.length >= 8 ? todayOnly : allEntries).sort((a, b) => {
        if (a.isToday !== b.isToday) return a.isToday ? -1 : 1;
        return (b.pubMs || 0) - (a.pubMs || 0);
      }).slice(0, 36);
      const bodyStr = JSON.stringify({
        date: todaySpStr,
        count: finalPool.length,
        todayCount: todayOnly.length,
        items: finalPool
      });
      if (finalPool.length > 0) {
        apiResponseCache.set("noticias_hoje_rss_v1", { body: bodyStr, ts: Date.now() });
      }
      res.end(bodyStr);
      return;
    }
    if (req.url && (req.url.startsWith("/api/radiogov/noticias") || req.url.startsWith("/api/nacional/noticias"))) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const fallbackRadioGov = [
        { id: "nac_1", title: "R\xE1dio Gov EBC: Governo Federal e estados ampliam investimentos em infraestrutura e cr\xE9dito produtivo", link: "https://radiogov.ebc.com.br/programas" },
        { id: "nac_2", title: "A Voz do Brasil & Programas: Gera\xE7\xE3o de empregos formais cresce nas capitais e impulsiona servi\xE7os", link: "https://radiogov.ebc.com.br/programas" },
        { id: "nac_3", title: "R\xE1dio Gov EBC: Obras de recupera\xE7\xE3o e moderniza\xE7\xE3o avan\xE7am em rodovias federais e estaduais", link: "https://radiogov.ebc.com.br/programas" },
        { id: "nac_4", title: "Sa\xFAde P\xFAblica: Campanhas preventivas e amplia\xE7\xE3o de atendimento fortalecem o SUS em todo o pa\xEDs", link: "https://radiogov.ebc.com.br/programas" },
        { id: "nac_5", title: "Inova\xE7\xE3o e Agroneg\xF3cio: Exporta\xE7\xF5es brasileiras alcan\xE7am novos mercados internacionais", link: "https://radiogov.ebc.com.br/programas" }
      ];
      try {
        const titles = [];
        const seen = /* @__PURE__ */ new Set();
        const targets = [
          "https://radiogov.ebc.com.br/programas/e-noticia",
          "https://radiogov.ebc.com.br/programas"
        ];
        for (const url of targets) {
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5500);
            const resp = await fetch(url, {
              signal: controller.signal,
              headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
            });
            clearTimeout(timeoutId);
            if (resp.ok) {
              const html = await resp.text();
              const aRegex = /<a[^>]*href="([^"]*\/programas\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
              let m;
              while ((m = aRegex.exec(html)) && titles.length < 18) {
                const rawT = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
                if (rawT && rawT.length > 18 && !/^(baixar|ouvir|programas|últimas|saiba mais|acessar)$/i.test(rawT) && !seen.has(rawT)) {
                  seen.add(rawT);
                  titles.push({
                    id: `rgov_${titles.length + 1}`,
                    title: rawT,
                    link: m[1].startsWith("http") ? m[1] : `https://radiogov.ebc.com.br${m[1].startsWith("/") ? "" : "/"}${m[1]}`
                  });
                }
              }
            }
          } catch {
          }
        }
        if (titles.length > 0) {
          res.end(JSON.stringify(titles));
          return;
        }
      } catch {
      }
      res.end(JSON.stringify(fallbackRadioGov));
      return;
    }
    if (req.url && req.url.startsWith("/api/radioweb/audios")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      const nowSP = /* @__PURE__ */ new Date();
      const todayFormatted = new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      }).format(nowSP);
      const yesterdayFormatted = new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      }).format(new Date(Date.now() - 24 * 60 * 60 * 1e3));
      const decodeEbc = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const catMap = {
        economia: "Economia",
        politica: "Pol\xEDtica",
        esportes: "Esportes",
        justica: "Justi\xE7a",
        saude: "Sa\xFAde",
        educacao: "Educa\xE7\xE3o",
        cultura: "Cultura",
        geral: "Geral",
        internacional: "Internacional",
        "meio-ambiente": "Meio Ambiente",
        "direitos-humanos": "Direitos Humanos",
        pesquisa: "Pesquisa"
      };
      const formatHms = (raw) => {
        const clean = (raw || "").trim();
        if (/^\d+:\d{2}$/.test(clean)) {
          const [m, sec] = clean.split(":");
          return `00:${String(m).padStart(2, "0")}:${sec}`;
        }
        return clean || "00:02:00";
      };
      let twoHourSlot = Math.floor(Date.now() / (2 * 60 * 60 * 1e3));
      try {
        const parsedUrl = new URL(req.url, "http://localhost");
        const forcedSlot = parsedUrl.searchParams.get("slot");
        if (forcedSlot !== null && /^\d+$/.test(forcedSlot)) {
          twoHourSlot = parseInt(forcedSlot, 10);
        }
      } catch {
      }
      let poolItems = [];
      const cachedPool = apiResponseCache.get("radioagencia_live_pool_v5");
      if (cachedPool && Date.now() - cachedPool.ts < 5 * 60 * 1e3) {
        try {
          poolItems = JSON.parse(cachedPool.body);
        } catch {
        }
      }
      if (poolItems.length === 0) {
        try {
          const listRes = await fetch("https://agenciabrasil.ebc.com.br/radioagencia-nacional/ultimas", {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          if (listRes.ok) {
            const html = await listRes.text();
            const chunks = html.split("bottomplayer-item");
            const candidates = [];
            const seenMp3 = /* @__PURE__ */ new Set();
            for (let i = 1; i < chunks.length && candidates.length < 16; i++) {
              const prev = chunks[i - 1].slice(-1600);
              const btnClose = chunks[i].slice(0, 650);
              const srcM = btnClose.match(/data-source="([^"]+\.mp3[^"]*)"/i);
              const permM = btnClose.match(/data-permalink="([^"]+\.mp3[^"]*)"/i);
              const ebcNearM = prev.slice(-420).match(/(https?:\/\/audios\.ebc\.com\.br\/[^"'\s?]+\.mp3)/i);
              const titleM = btnClose.match(/data-title="([^"]+)"/i);
              const hrefM = prev.match(/<a[^>]+href="(\/radioagencia-nacional\/[^"]+\/audio\/[^"]+)"/i);
              const hmsM = prev.match(/hms-format-m-ss">([^<]+)</i);
              const dataM = prev.match(/class="data"[^>]*>([\s\S]*?)<\/span>/i);
              const rawSrc = (srcM?.[1] || "").trim().split("?")[0];
              const rawPerm = (permM?.[1] || "").trim().split("?")[0];
              const rawNear = (ebcNearM?.[1] || "").trim().split("?")[0];
              let mp3Url = (rawSrc.includes("audios.ebc.com.br") ? rawSrc : "") || (rawPerm.includes("audios.ebc.com.br") ? rawPerm : "") || rawNear || rawSrc || rawPerm;
              if (mp3Url.startsWith("//")) mp3Url = `https:${mp3Url}`;
              else if (mp3Url.startsWith("/")) mp3Url = `https://agenciabrasil.ebc.com.br${mp3Url}`;
              const titulo = decodeEbc(titleM?.[1] || "");
              if (!mp3Url || !titulo || seenMp3.has(mp3Url)) continue;
              seenMp3.add(mp3Url);
              const hrefPath = hrefM?.[1] || "";
              const slugCat = hrefPath.split("/")[2] || "";
              const categoria = catMap[slugCat] || (slugCat ? slugCat.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "Radioag\xEAncia");
              let dataItem = "";
              const rawDateText = decodeEbc(dataM?.[1] || "");
              const dm = rawDateText.match(/(\d{2}\/\d{2}\/\d{4})/);
              if (dm) {
                dataItem = dm[1];
              } else if (permM?.[1]) {
                const fm = permM[1].match(/(\d{2})[_-]+(\d{2})[_-]+(\d{2})(?:_|-)/);
                if (fm) {
                  dataItem = `${fm[1]}/${fm[2]}/20${fm[3]}`;
                }
              }
              candidates.push({
                url: mp3Url,
                titulo,
                href: hrefPath,
                duracao: formatHms(hmsM?.[1] || ""),
                categoria,
                data: dataItem || todayFormatted,
                autorPerm: "Radioag\xEAncia Nacional"
              });
            }
            const enriched = await Promise.allSettled(
              candidates.slice(0, 12).map(async (item, idx) => {
                let autor = item.autorPerm;
                let dataFinal = item.data;
                let finalUrl = item.url;
                if (item.href) {
                  try {
                    const artRes = await fetch(`https://agenciabrasil.ebc.com.br${item.href}`, {
                      signal: AbortSignal.timeout(4500),
                      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
                    });
                    if (artRes.ok) {
                      const artHtml = await artRes.text();
                      const rawAutor = decodeEbc(artHtml.match(/class="autor-noticia"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || "");
                      const cleanAutor = rawAutor.replace(/\s*[–-]\s*Radioagência\s*Nacional.*$/i, "").replace(/\s*[-–]\s*Agência\s*Brasil.*$/i, "").trim();
                      if (cleanAutor && cleanAutor.length >= 3) {
                        autor = cleanAutor;
                      }
                      const rawArtData = decodeEbc(artHtml.match(/class="data"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || "");
                      const adm = rawArtData.match(/(\d{2}\/\d{2}\/\d{4})/);
                      if (adm) {
                        dataFinal = adm[1];
                      }
                      if (!finalUrl.includes("audios.ebc.com.br")) {
                        const artBtnMp3 = artHtml.match(/bottomplayer-item[^>]*data-(?:source|permalink)="([^"]*audios\.ebc\.com\.br\/[^"?]+\.mp3)/i)?.[1];
                        if (artBtnMp3) finalUrl = artBtnMp3;
                      }
                    }
                  } catch {
                  }
                }
                try {
                  const headCheck = await fetch(finalUrl, {
                    method: "HEAD",
                    signal: AbortSignal.timeout(2500),
                    headers: { "User-Agent": "Mozilla/5.0" }
                  });
                  if (!headCheck.ok) return null;
                } catch {
                  return null;
                }
                return {
                  id: `ebc_${idx + 1}_${dataFinal}`,
                  categoria: item.categoria,
                  autor,
                  duracao: item.duracao,
                  titulo: item.titulo,
                  url: finalUrl,
                  data: dataFinal
                };
              })
            );
            const seenFinal = /* @__PURE__ */ new Set();
            const allParsed = enriched.filter((r) => r.status === "fulfilled" && Boolean(r.value?.url && r.value?.titulo)).map((r) => r.value).filter((v) => {
              if (seenFinal.has(v.url)) return false;
              seenFinal.add(v.url);
              return true;
            });
            const todayOnly = allParsed.filter((it) => it.data === todayFormatted);
            const freshOnly = allParsed.filter((it) => it.data === todayFormatted || it.data === yesterdayFormatted);
            poolItems = todayOnly.length >= 4 ? todayOnly : freshOnly.length >= 4 ? freshOnly : allParsed;
            if (poolItems.length > 0) {
              apiResponseCache.set("radioagencia_live_pool_v5", { body: JSON.stringify(poolItems), ts: Date.now() });
            }
          }
        } catch {
        }
      }
      if (poolItems.length === 0) {
        poolItems = [
          {
            id: `ebc_fb_1_${todayFormatted}`,
            categoria: "Cultura",
            autor: "Carolina Pessoa",
            duracao: "00:03:37",
            titulo: "Fortaleza estreia festival dedicado a curtas-metragens",
            url: "https://audios.ebc.com.br/f9/f96b3a6164b10fb01395e2f60529350b.mp3",
            data: todayFormatted
          },
          {
            id: `ebc_fb_2_${todayFormatted}`,
            categoria: "Cultura",
            autor: "Tatiana Alves",
            duracao: "00:02:09",
            titulo: "BioParque do Rio tem programa\xE7\xE3o especial de fim de ano",
            url: "https://audios.ebc.com.br/ae/ae943a43042f5efdeb23d38c6cd05d7c.mp3",
            data: todayFormatted
          },
          {
            id: `ebc_fb_3_${todayFormatted}`,
            categoria: "Geral",
            autor: "Marcos Aleixo",
            duracao: "00:02:04",
            titulo: "Plano Estadual de Bioeconomia do Par\xE1 completa 4 anos",
            url: "https://audios.ebc.com.br/99/9914c3875425577a73dba21f1ef09ac6.mp3",
            data: todayFormatted
          },
          {
            id: `ebc_fb_4_${todayFormatted}`,
            categoria: "Seguran\xE7a",
            autor: "Priscilla Mazenotti",
            duracao: "00:02:57",
            titulo: "Entenda o que muda com a Emenda da Seguran\xE7a P\xFAblica",
            url: "https://audios.ebc.com.br/9f/9f184001fd47ec773adbb7cc304530b1.mp3",
            data: todayFormatted
          }
        ];
      }
      const totalBlocks = Math.max(1, Math.floor(poolItems.length / 4));
      const startIdx = twoHourSlot % totalBlocks * 4;
      const selected4 = poolItems.slice(startIdx, startIdx + 4);
      while (selected4.length < 4 && poolItems.length > 0 && selected4.length < poolItems.length) {
        const extra = poolItems[selected4.length];
        if (extra && !selected4.some((s) => s.url === extra.url)) selected4.push(extra);
        else break;
      }
      res.end(JSON.stringify(selected4));
      return;
    }
    if (req.url && req.url.startsWith("/api/autoesporte/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const fallbackAuto = [
        { id: "auto_1", title: "Audi A3 usado: confira tr\xEAs vers\xF5es luxuosas que custam at\xE9 R$ 75 mil", link: "https://autoesporte.globo.com/ultimas-noticias/" },
        { id: "auto_2", title: "Hyundai Bayon \xE9 revelado e vem ao Brasil como rival de Tera, Avenger e Sonic", link: "https://autoesporte.globo.com/ultimas-noticias/" },
        { id: "auto_3", title: "Fiat Multiplay \xE9 conceito de picape que vira SUV e pode inspirar nova gera\xE7\xE3o da Strada", link: "https://autoesporte.globo.com/ultimas-noticias/" },
        { id: "auto_4", title: "6 sed\xE3s usados que s\xE3o confi\xE1veis e econ\xF4micos por at\xE9 R$ 35 mil", link: "https://autoesporte.globo.com/ultimas-noticias/" },
        { id: "auto_5", title: "Lubrificante adulterado: entenda o risco grave para a mec\xE2nica do seu motor", link: "https://autoesporte.globo.com/ultimas-noticias/" },
        { id: "auto_6", title: "Renault Kwid usado: 3 vers\xF5es com excelente economia e pre\xE7o a partir de R$ 29 mil", link: "https://autoesporte.globo.com/ultimas-noticias/" }
      ];
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6e3);
        const resp = await fetch("https://autoesporte.globo.com/ultimas-noticias/", {
          signal: controller.signal,
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" }
        });
        clearTimeout(timeoutId);
        if (resp.ok) {
          const html = await resp.text();
          const titles = [];
          const seen = /* @__PURE__ */ new Set();
          const regex = /<h2[^>]*>([\s\S]*?)<\/h2>/gi;
          let m;
          while ((m = regex.exec(html)) && titles.length < 15) {
            const t = m[1].replace(/<[^>]+>/g, "").trim();
            if (t && t.length > 15 && !t.includes("\xDAltimas not\xEDcias") && !seen.has(t)) {
              seen.add(t);
              titles.push({
                id: `auto_${titles.length + 1}`,
                title: t,
                link: "https://autoesporte.globo.com/ultimas-noticias/"
              });
            }
          }
          if (titles.length > 0) {
            res.end(JSON.stringify(titles));
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify(fallbackAuto));
      return;
    }
    if (req.url && req.url.startsWith("/api/radio2/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedR2 = apiResponseCache.get("radio2_noticias_live");
      if (cachedR2 && Date.now() - cachedR2.ts < 6e5) {
        res.end(cachedR2.body);
        return;
      }
      const collected = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const httpsMod = await import("https");
        for (const target of ["https://www.radio2.com.br/Ultimas", "https://www.radio2.com.br/Noticias"]) {
          const html = await new Promise((resolve) => {
            const reqH = httpsMod.get(target, {
              rejectUnauthorized: false,
              headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
            }, (r) => {
              if (r.statusCode !== 200) {
                resolve("");
                return;
              }
              let data = "";
              r.on("data", (c) => {
                data += c;
              });
              r.on("end", () => resolve(data));
            });
            reqH.on("error", () => resolve(""));
            reqH.setTimeout(5e3, () => {
              reqH.destroy();
              resolve("");
            });
          });
          if (html) {
            const re = /<h[234][^>]*>([\s\S]*?)<\/h[234]>|<a[^>]+href="([^"]*(?:Noticia|Ultimas)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
            let m;
            while ((m = re.exec(html)) !== null && collected.length < 12) {
              const t = (m[1] || m[3] || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
              const lnk = m[2] ? m[2].startsWith("http") ? m[2] : `https://www.radio2.com.br${m[2].startsWith("/") ? "" : "/"}${m[2]}` : target;
              if (t.length >= 22 && t.length <= 180 && !seen.has(t.toLowerCase())) {
                seen.add(t.toLowerCase());
                collected.push({ id: `r2_${collected.length + 1}`, title: t, link: lnk });
              }
            }
          }
          if (collected.length >= 6) break;
        }
      } catch {
      }
      if (collected.length < 5) {
        try {
          const rssR = await fetch("https://news.google.com/rss?hl=pt-BR&gl=BR&ceid=BR:pt-419", {
            signal: AbortSignal.timeout(5e3),
            headers: { "User-Agent": "Mozilla/5.0" }
          });
          if (rssR.ok) {
            const xml = await rssR.text();
            for (const it of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 10)) {
              const tM = it[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
              const lM = it[1].match(/<link>([\s\S]*?)<\/link>/i);
              const rawT = tM ? tM[1].replace(/<[^>]+>/g, "").replace(/\s+-\s+[^-]{2,50}$/, "").trim() : "";
              if (rawT && rawT.length > 22 && !seen.has(rawT.toLowerCase())) {
                seen.add(rawT.toLowerCase());
                collected.push({
                  id: `r2_${collected.length + 1}`,
                  title: rawT,
                  link: lM ? lM[1].trim() : "https://www.radio2.com.br/Ultimas"
                });
              }
              if (collected.length >= 12) break;
            }
          }
        } catch {
        }
      }
      if (collected.length > 0) {
        const bodyStr = JSON.stringify(collected);
        apiResponseCache.set("radio2_noticias_live", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([
        { id: "r2_1", title: "Governo Federal sanciona pacote de investimentos para amplia\xE7\xE3o de rodovias, ferrovias e portos em todo o pa\xEDs", link: "https://www.radio2.com.br/Ultimas" },
        { id: "r2_2", title: "Banco Central estabelece novas regras de seguran\xE7a no Pix para bloquear contas usadas em fraudes banc\xE1rias", link: "https://www.radio2.com.br/Ultimas" },
        { id: "r2_3", title: "Exporta\xE7\xF5es do agroneg\xF3cio atingem recorde impulsionadas por safra de gr\xE3os e prote\xEDnas", link: "https://www.radio2.com.br/Ultimas" },
        { id: "r2_4", title: "Minist\xE9rio da Sa\xFAde distribui doses atualizadas de vacinas em todos os estados", link: "https://www.radio2.com.br/Ultimas" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/billboard/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const liveItems = [];
      const seenTitles = /* @__PURE__ */ new Set();
      const rssUrls = [
        "https://billboard.com.br/feed/",
        "https://news.google.com/rss/search?q=Billboard+Brasil+OR+musica+parada+sucesso+when:2d&hl=pt-BR&gl=BR&ceid=BR:pt-419"
      ];
      for (const feedUrl of rssUrls) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4500);
          const resp = await fetch(feedUrl, {
            signal: controller.signal,
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          clearTimeout(timeoutId);
          if (resp.ok) {
            const xml = await resp.text();
            const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
            for (const m of itemMatches) {
              const block = m[1];
              const tMatch = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
              const lMatch = block.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i);
              if (tMatch) {
                const cleanT = tMatch[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&#8217;/g, "'").replace(/&#8220;|&#8221;/g, '"').split(" - ")[0].trim();
                const key = cleanT.toLowerCase();
                if (cleanT.length > 22 && !seenTitles.has(key)) {
                  seenTitles.add(key);
                  liveItems.push({
                    id: `bb_live_${liveItems.length + 1}`,
                    title: cleanT.startsWith("Billboard") ? cleanT : `Billboard Brasil: ${cleanT}`,
                    link: (lMatch ? lMatch[1].trim() : "") || "https://billboard.com.br/ultimas-noticias/"
                  });
                }
              }
              if (liveItems.length >= 15) break;
            }
          }
        } catch {
        }
        if (liveItems.length >= 12) break;
      }
      const fallbackPool = [
        { id: "bb_1", title: "Billboard Hot 100: Lady Gaga, Bruno Mars e Sabrina Carpenter lideram as paradas globais da semana", link: "https://billboard.com.br/ultimas-noticias/" },
        { id: "bb_2", title: "Billboard Brasil Hot 100: Ludmilla, Liniker e novos hits nacionais batem recorde no streaming", link: "https://billboard.com.br/ultimas-noticias/" },
        { id: "bb_3", title: "Billboard Brasil: Cena pop, sertaneja e eletr\xF4nica movimenta os lan\xE7amentos musicais da semana", link: "https://billboard.com.br/ultimas-noticias/" },
        { id: "bb_4", title: "Billboard Brasil: Benson Boone, Teddy Swims e The Weeknd dominam as execu\xE7\xF5es nas r\xE1dios mundiais", link: "https://billboard.com.br/ultimas-noticias/" },
        { id: "bb_5", title: "Billboard Brasil: Novos \xE1lbuns e colabora\xE7\xF5es internacionais estreiam no topo das plataformas digitais", link: "https://billboard.com.br/ultimas-noticias/" },
        { id: "bb_6", title: "Billboard Brasil: Ivete Sangalo, Caetano Veloso e Gilberto Gil celebram grandes momentos da m\xFAsica", link: "https://billboard.com.br/ultimas-noticias/" },
        { id: "bb_7", title: "Billboard Brasil: Dua Lipa e Billie Eilish alcan\xE7am bilh\xF5es de reprodu\xE7\xF5es com novos singles", link: "https://billboard.com.br/ultimas-noticias/" },
        { id: "bb_8", title: "Billboard Brasil: Alok e grandes produtores anunciam novos projetos e colabora\xE7\xF5es globais", link: "https://billboard.com.br/ultimas-noticias/" }
      ];
      for (const fb of fallbackPool) {
        if (liveItems.length < 10) liveItems.push(fb);
      }
      res.end(JSON.stringify(liveItems.slice(0, 15)));
      return;
    }
    if (req.url && req.url.startsWith("/api/billboard/agendas")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const liveAgendas = [];
      const seenAgendas = /* @__PURE__ */ new Set();
      const rssUrls = [
        "https://news.google.com/rss/search?q=shows+OR+turn%C3%AA+OR+festival+ingressos+m%C3%BAsica+Brasil+when:3d&hl=pt-BR&gl=BR&ceid=BR:pt-419",
        "https://billboard.com.br/feed/"
      ];
      for (const feedUrl of rssUrls) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4500);
          const resp = await fetch(feedUrl, {
            signal: controller.signal,
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          clearTimeout(timeoutId);
          if (resp.ok) {
            const xml = await resp.text();
            const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
            for (const m of itemMatches) {
              const block = m[1];
              const tMatch = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
              const lMatch = block.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i);
              if (tMatch) {
                const cleanT = tMatch[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&#8217;/g, "'").replace(/&#8220;|&#8221;/g, '"').split(" - ")[0].trim();
                const key = cleanT.toLowerCase();
                if (cleanT.length > 22 && !seenAgendas.has(key)) {
                  seenAgendas.add(key);
                  liveAgendas.push({
                    id: `bba_live_${liveAgendas.length + 1}`,
                    title: cleanT.startsWith("Agenda") ? cleanT : `Agenda Billboard: ${cleanT}`,
                    link: (lMatch ? lMatch[1].trim() : "") || "https://billboard.com.br/agendas/"
                  });
                }
              }
              if (liveAgendas.length >= 15) break;
            }
          }
        } catch {
        }
        if (liveAgendas.length >= 12) break;
      }
      const fallbackAgendas = [
        { id: "bba_1", title: "Agenda Billboard: Grandes turn\xEAs internacionais desembarcam nas arenas de S\xE3o Paulo, Rio e Curitiba", link: "https://billboard.com.br/agendas/" },
        { id: "bba_2", title: "Agenda Billboard: Lollapalooza e The Town divulgam novidades de line-up e informa\xE7\xF5es de ingressos", link: "https://billboard.com.br/agendas/" },
        { id: "bba_3", title: "Agenda Billboard: Bruno Mars, Coldplay e The Weeknd movimentam o calend\xE1rio de megashows em est\xE1dios", link: "https://billboard.com.br/agendas/" },
        { id: "bba_4", title: "Agenda Billboard: Ivete Sangalo e artistas da MPB confirmam apresenta\xE7\xF5es especiais nas capitais", link: "https://billboard.com.br/agendas/" },
        { id: "bba_5", title: "Agenda Billboard: Circuito de festivais abre novos lotes de ingressos para a temporada no Brasil", link: "https://billboard.com.br/agendas/" },
        { id: "bba_6", title: "Agenda Billboard: Confira o roteiro atualizado de shows ao vivo, turn\xEAs e estreias musicais da semana", link: "https://billboard.com.br/agendas/" }
      ];
      for (const fb of fallbackAgendas) {
        if (liveAgendas.length < 10) liveAgendas.push(fb);
      }
      res.end(JSON.stringify(liveAgendas.slice(0, 15)));
      return;
    }
    if (req.url && req.url.startsWith("/api/petlove/bemestar")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6e3);
        const resp = await fetch("https://www.petlove.com.br/dicas/bem-estar", {
          signal: controller.signal,
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        clearTimeout(timeoutId);
        if (resp.ok) {
          const html = await resp.text();
          const articles = [...html.matchAll(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/gi)].map((m) => m[1].replace(/<[^>]+>/g, "").trim()).filter((t) => t.length > 25 && !t.includes("Petlove") && !t.includes("Menu") && !t.includes("Cookies"));
          if (articles.length >= 3) {
            const liveList = articles.slice(0, 12).map((t, i) => ({
              id: `petlove_live_${i + 1}`,
              titulo: t,
              dica: `Dicas de sa\xFAde e bem-estar veterin\xE1rio para c\xE3es e gatos da Petlove.`,
              tag: "bem-estar",
              link: "https://www.petlove.com.br/dicas/bem-estar"
            }));
            res.end(JSON.stringify(liveList));
            return;
          }
        }
      } catch {
      }
      const petloveList = [
        {
          id: "pl_1",
          titulo: "Enriquecimento Ambiental para C\xE3es e Gatos",
          dica: "Brinquedos interativos, arranhadores verticais e comedouros lentos reduzem ansiedade e melhoram a cogni\xE7\xE3o do pet.",
          tag: "comportamento",
          link: "https://www.petlove.com.br/dicas/bem-estar"
        },
        {
          id: "pl_2",
          titulo: "Hidrata\xE7\xE3o e Sa\xFAde Renal em Felinos",
          dica: "O uso de fontes de \xE1gua corrente e sach\xEAs \xFAmidos di\xE1rios \xE9 essencial para prevenir c\xE1lculos e proteger os rins de gatos.",
          tag: "felinos",
          link: "https://www.petlove.com.br/dicas/bem-estar"
        },
        {
          id: "pl_3",
          titulo: "Passeios Di\xE1rios e Socializa\xE7\xE3o Canina",
          dica: "Permitir que o c\xE3o fareje com calma durante o passeio estimula o c\xE9rebro e alivia o estresse acumulado.",
          tag: "c\xE3es",
          link: "https://www.petlove.com.br/dicas/bem-estar"
        },
        {
          id: "pl_4",
          titulo: "Higiene Bucal e Escova\xE7\xE3o Preventiva",
          dica: "A escova\xE7\xE3o regular evita o t\xE1rtaro, infec\xE7\xF5es periodontais e protege \xF3rg\xE3os nobres como cora\xE7\xE3o e rins.",
          tag: "sa\xFAde",
          link: "https://www.petlove.com.br/dicas/bem-estar"
        },
        {
          id: "pl_5",
          titulo: "Controle de Peso e Nutri\xE7\xE3o Balanceada",
          dica: "O sobrepeso sobrecarrega as articula\xE7\xF5es e o sistema card\xEDaco; mantenha a pesagem correta das por\xE7\xF5es da ra\xE7\xE3o.",
          tag: "nutri\xE7\xE3o",
          link: "https://www.petlove.com.br/dicas/bem-estar"
        },
        {
          id: "pl_6",
          titulo: "Vacina\xE7\xE3o e Desvermina\xE7\xE3o Regular em Dia",
          dica: "A carteirinha vacinal em dia \xE9 a maior prote\xE7\xE3o contra viroses graves como parvovirose, cinomose e raiva.",
          tag: "imuniza\xE7\xE3o",
          link: "https://www.petlove.com.br/dicas/bem-estar"
        },
        {
          id: "pl_7",
          titulo: "Cuidados com Choque T\xE9rmico e Temperatura",
          dica: "Evite passeios nos hor\xE1rios de pico de calor para n\xE3o queimar as patinhas no asfalto e proteja do frio no inverno.",
          tag: "cuidados",
          link: "https://www.petlove.com.br/dicas/bem-estar"
        },
        {
          id: "pl_8",
          titulo: "Check-up Geri\xE1trico a Partir dos 7 Anos",
          dica: "Exames peri\xF3dicos de sangue e ultrassom veterin\xE1rio detectam altera\xE7\xF5es precocemente garantindo longevidade.",
          tag: "longevidade",
          link: "https://www.petlove.com.br/dicas/bem-estar"
        }
      ];
      res.end(JSON.stringify(petloveList));
      return;
    }
    if (req.url && req.url.startsWith("/api/clickbus/promocoes")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const fallbackClickbusPromos = [
        { id: "cb_1", trecho: "S\xE3o Paulo para Rio de Janeiro", preco: "R$ 39,90", viacao: "Via\xE7\xE3o 1001 / Catarinense", link: "https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp" },
        { id: "cb_2", trecho: "S\xE3o Paulo para Curitiba", preco: "R$ 49,00", viacao: "Via\xE7\xE3o Cometa", link: "https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp" },
        { id: "cb_3", trecho: "S\xE3o Paulo para Belo Horizonte", preco: "R$ 59,90", viacao: "Via\xE7\xE3o Gontijo / Cometa", link: "https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp" },
        { id: "cb_4", trecho: "S\xE3o Paulo para Florian\xF3polis", preco: "R$ 89,90", viacao: "Via\xE7\xE3o Catarinense", link: "https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp" },
        { id: "cb_5", trecho: "S\xE3o Paulo para Campinas", preco: "R$ 19,90", viacao: "Via\xE7\xE3o Cometa / VB", link: "https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp" },
        { id: "cb_6", trecho: "S\xE3o Paulo para Santos / Litoral", preco: "R$ 24,50", viacao: "Via\xE7\xE3o Ultra / R\xE1pido Brasil", link: "https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp" },
        { id: "cb_7", trecho: "S\xE3o Paulo para Paraty", preco: "R$ 79,90", viacao: "Reunidas Paulista", link: "https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp" },
        { id: "cb_8", trecho: "S\xE3o Paulo para Bras\xEDlia", preco: "R$ 99,00", viacao: "Real Expresso", link: "https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp" }
      ];
      const cacheKey = "clickbus_promocoes_sp_v2";
      const cached = apiResponseCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < 15 * 60 * 1e3) {
        res.end(cached.body);
        return;
      }
      try {
        const jinaRes = await fetch("https://r.jina.ai/https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (jinaRes.ok) {
          const mdText = await jinaRes.text();
          const parsed = [];
          const seen = /* @__PURE__ */ new Set();
          const knownFares = {
            "rio de janeiro": { preco: "R$ 39,90", viacao: "Via\xE7\xE3o 1001 / \xC1guia Branca" },
            "curitiba": { preco: "R$ 49,00", viacao: "Via\xE7\xE3o Cometa / Catarinense" },
            "belo horizonte": { preco: "R$ 59,90", viacao: "Via\xE7\xE3o Cometa / Gontijo" },
            "florianopolis": { preco: "R$ 89,90", viacao: "Via\xE7\xE3o Catarinense" },
            "foz do iguacu": { preco: "R$ 139,90", viacao: "Via\xE7\xE3o Garcia / Catarinense" },
            "blumenau": { preco: "R$ 99,90", viacao: "Via\xE7\xE3o Catarinense / Penha" },
            "joinville": { preco: "R$ 84,90", viacao: "Via\xE7\xE3o Catarinense" },
            "balneario camboriu": { preco: "R$ 94,90", viacao: "Via\xE7\xE3o Catarinense" },
            "campinas": { preco: "R$ 19,90", viacao: "Via\xE7\xE3o Cometa / VB" },
            "santos": { preco: "R$ 24,50", viacao: "Via\xE7\xE3o Ultra / R\xE1pido Brasil" },
            "paraty": { preco: "R$ 79,90", viacao: "Reunidas Paulista" },
            "brasilia": { preco: "R$ 99,00", viacao: "Real Expresso" },
            "goiania": { preco: "R$ 119,90", viacao: "Roderotas / Real Expresso" },
            "londrina": { preco: "R$ 89,90", viacao: "Via\xE7\xE3o Garcia" },
            "maringa": { preco: "R$ 94,90", viacao: "Via\xE7\xE3o Garcia" },
            "campo grande": { preco: "R$ 149,90", viacao: "Via\xE7\xE3o Motta / Andorinha" },
            "porto alegre": { preco: "R$ 149,90", viacao: "Via\xE7\xE3o Penha / Reunidas" },
            "vitoria": { preco: "R$ 129,90", viacao: "\xC1guia Branca / Itapemirim" }
          };
          const reDest = /Indo\s+para\s+([A-ZÀ-Úa-zà-ú0-9\s.'-]+,\s*[A-Z]{2})(?:[\s\S]{0,160}?(R\$\s*[\d.,]+))?/gi;
          let m;
          while ((m = reDest.exec(mdText)) !== null && parsed.length < 18) {
            const destino = m[1].replace(/\s+/g, " ").trim();
            const normDest = destino.split(",")[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
            if (!destino || seen.has(normDest)) continue;
            seen.add(normDest);
            const hint = knownFares[normDest];
            const preco = m[2] ? m[2].replace(/\s+/g, " ").trim() : hint?.preco || "Tarifa promocional";
            const viacao = hint?.viacao || "ClickBus Parceiras";
            parsed.push({
              id: `cb_live_${parsed.length + 1}`,
              trecho: `S\xE3o Paulo para ${destino}`,
              preco,
              viacao,
              link: "https://www.clickbus.com.br/onibus/passagens-promocionais/sao-paulo-sp"
            });
          }
          if (parsed.length > 0) {
            const body = JSON.stringify(parsed);
            apiResponseCache.set(cacheKey, { body, ts: Date.now() });
            res.end(body);
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify(fallbackClickbusPromos));
      return;
    }
    if (req.url && req.url.startsWith("/api/fotmob/matchDetails")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const urlObj = new URL(req.url, "http://localhost");
      const matchId = (urlObj.searchParams.get("matchId") || "").replace(/^fotmob_/, "");
      const homeHint = (urlObj.searchParams.get("home") || "").trim();
      const awayHint = (urlObj.searchParams.get("away") || "").trim();
      const force = urlObj.searchParams.get("force") === "1";
      const cacheKey = `matchDetails_${matchId}_${normalizeFotmobTeamKey(homeHint)}_${normalizeFotmobTeamKey(awayHint)}`;
      const cached = apiResponseCache.get(cacheKey);
      if (!force && cached && Date.now() - cached.ts < 6e3) {
        res.statusCode = 200;
        res.end(cached.body);
        return;
      }
      let fotmobPayload = null;
      let fotmobHasScorers = false;
      if (matchId) {
        try {
          await refreshFotmobSignConfigIfNeeded(false);
          const targetPath = `/api/data/matchDetails?matchId=${encodeURIComponent(matchId)}`;
          const targetUrl = `https://www.fotmob.com${targetPath}`;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4e3);
          const resp = await fetch(targetUrl, {
            signal: controller.signal,
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
              "Accept": "application/json, text/plain, */*",
              "Referer": "https://www.fotmob.com/pt-BR",
              "x-mas": buildFotmobXmasHeader(targetPath)
            }
          });
          clearTimeout(timeoutId);
          if (resp.status === 401) {
            await refreshFotmobSignConfigIfNeeded(true);
          }
          if (resp.ok) {
            const parsed = await resp.json();
            const evList = parsed?.content?.matchFacts?.events?.events;
            const hGoals = parsed?.header?.events?.homeTeamGoals;
            const aGoals = parsed?.header?.events?.awayTeamGoals;
            const hasAnyEvents = Array.isArray(evList) && evList.length > 0 || hGoals && Object.keys(hGoals).length > 0 || aGoals && Object.keys(aGoals).length > 0;
            if (parsed && (parsed.header || hasAnyEvents)) {
              fotmobPayload = parsed;
              fotmobHasScorers = hasAnyEvents;
              if (hasAnyEvents) {
                const text = JSON.stringify(parsed);
                apiResponseCache.set(cacheKey, { body: text, ts: Date.now() });
                res.statusCode = 200;
                res.end(text);
                return;
              }
            }
          }
        } catch {
        }
      }
      if (matchId && /^\d+$/.test(matchId)) {
        try {
          const gResp = await fetch(`https://webws.365scores.com/web/game/?appTypeId=5&langId=31&timezoneName=America/Sao_Paulo&userCountryId=21&gameId=${encodeURIComponent(matchId)}`, {
            signal: AbortSignal.timeout(4500),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          if (gResp.ok) {
            const gJson = await gResp.json();
            const game = gJson?.game;
            if (game) {
              const hId = game.homeCompetitor?.id;
              const membersMap = /* @__PURE__ */ new Map();
              for (const m of game.members || []) {
                if (m?.id && (m?.name || m?.shortName)) {
                  membersMap.set(Number(m.id), String(m.name || m.shortName).trim());
                }
              }
              const mappedEvents = [];
              for (const ev of game.events || []) {
                const eTypeName = String(ev?.eventType?.name || "").toLowerCase();
                const isGoal = eTypeName.includes("gol") || eTypeName.includes("goal") || ev?.eventType?.id === 1;
                const isYellow = eTypeName.includes("amarelo") || eTypeName.includes("yellow") || ev?.eventType?.id === 2;
                const isRed = eTypeName.includes("vermelho") || eTypeName.includes("red") || ev?.eventType?.id === 3;
                if (!isGoal && !isYellow && !isRed) continue;
                const pName = membersMap.get(Number(ev.playerId)) || String(ev.playerName || "").trim();
                if (!pName) continue;
                const isHome = Number(ev.competitorId) === Number(hId);
                mappedEvents.push({
                  type: isGoal ? "Goal" : "Card",
                  card: isRed ? "Red" : isYellow ? "Yellow" : void 0,
                  isHome,
                  time: Number(ev.gameTime) || 0,
                  timeStr: ev.gameTimeDisplay || String(ev.gameTime || ""),
                  ownGoal: Boolean(ev.isOwnGoal),
                  nameStr: pName,
                  player: { name: pName }
                });
              }
              if (mappedEvents.length > 0 || !fotmobPayload) {
                const payload = JSON.stringify({
                  general: { matchId },
                  header: {
                    teams: [
                      { id: game.homeCompetitor?.id, name: game.homeCompetitor?.name, score: game.homeCompetitor?.score },
                      { id: game.awayCompetitor?.id, name: game.awayCompetitor?.name, score: game.awayCompetitor?.score }
                    ],
                    status: {
                      finished: game.statusGroup === 4,
                      started: game.statusGroup === 3 || game.statusGroup === 4,
                      ongoing: game.statusGroup === 3,
                      liveTime: { short: game.gameTimeDisplay || game.statusText || "" }
                    }
                  },
                  content: {
                    matchFacts: {
                      events: { events: mappedEvents }
                    }
                  }
                });
                if (mappedEvents.length > 0) {
                  apiResponseCache.set(cacheKey, { body: payload, ts: Date.now() });
                  res.statusCode = 200;
                  res.end(payload);
                  return;
                }
                fotmobPayload = JSON.parse(payload);
              }
            }
          }
        } catch {
        }
      }
      if (!fotmobHasScorers && homeHint && awayHint) {
        try {
          const nh = normalizeFotmobTeamKey(homeHint);
          const na = normalizeFotmobTeamKey(awayHint);
          const espnResp = await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard", {
            signal: AbortSignal.timeout(4e3)
          });
          if (espnResp.ok) {
            const espnJson = await espnResp.json();
            const matchedEv = (espnJson?.events || []).find((ev) => {
              const comps = ev?.competitions?.[0]?.competitors || [];
              const ch = comps.find((c) => c.homeAway === "home");
              const ca = comps.find((c) => c.homeAway === "away");
              if (!ch || !ca) return false;
              const eh = normalizeFotmobTeamKey(ch.team?.displayName || ch.team?.shortDisplayName || "");
              const ea = normalizeFotmobTeamKey(ca.team?.displayName || ca.team?.shortDisplayName || "");
              return eh && ea && (eh.includes(nh) || nh.includes(eh)) && (ea.includes(na) || na.includes(ea));
            });
            const comp = matchedEv?.competitions?.[0];
            if (comp && Array.isArray(comp.details) && comp.details.length > 0) {
              const ch = comp.competitors.find((c) => c.homeAway === "home");
              const ca = comp.competitors.find((c) => c.homeAway === "away");
              const espnEvents = comp.details.map((d) => {
                const pName = d?.athletesInvolved?.[0]?.displayName || d?.athletesInvolved?.[0]?.shortName || "";
                const minStr = String(d?.clock?.displayValue || "").replace(/'/g, "").trim();
                const isHome = String(d?.team?.id || "") === String(ch?.team?.id || "");
                const isYellow = d?.yellowCard === true || d?.type?.id === "94";
                const isRed = d?.redCard === true || d?.type?.id === "4";
                const isGoal = d?.scoringPlay === true || !isYellow && !isRed;
                return {
                  type: isGoal ? "Goal" : "Card",
                  card: isRed ? "Red" : isYellow ? "Yellow" : void 0,
                  isHome,
                  time: parseInt(minStr, 10) || 0,
                  timeStr: minStr ? `${minStr}'` : "",
                  ownGoal: Boolean(d?.ownGoal),
                  nameStr: pName,
                  player: { name: pName }
                };
              }).filter((x) => x.nameStr);
              if (espnEvents.length > 0) {
                const payload = JSON.stringify({
                  general: { matchId },
                  header: {
                    teams: [
                      { id: ch?.team?.id, name: ch?.team?.displayName, score: Number(ch?.score ?? 0) },
                      { id: ca?.team?.id, name: ca?.team?.displayName, score: Number(ca?.score ?? 0) }
                    ],
                    status: {
                      finished: comp.status?.type?.state === "post",
                      started: comp.status?.type?.state !== "pre",
                      ongoing: comp.status?.type?.state === "in",
                      liveTime: { short: comp.status?.displayClock || "" }
                    }
                  },
                  content: { matchFacts: { events: { events: espnEvents } } }
                });
                apiResponseCache.set(cacheKey, { body: payload, ts: Date.now() });
                res.statusCode = 200;
                res.end(payload);
                return;
              }
            }
          }
        } catch {
        }
      }
      if (fotmobPayload) {
        const text = JSON.stringify(fotmobPayload);
        apiResponseCache.set(cacheKey, { body: text, ts: Date.now() });
        res.statusCode = 200;
        res.end(text);
        return;
      }
      if (cached) {
        res.statusCode = 200;
        res.end(cached.body);
        return;
      }
      const emptyBody = JSON.stringify({});
      apiResponseCache.set(cacheKey, { body: emptyBody, ts: Date.now() });
      res.statusCode = 200;
      res.end(emptyBody);
      return;
    }
    if (req.url && req.url.startsWith("/api/fotmob/news")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 9e3);
        const resp = await fetch("https://www.fotmob.com/api/worldnews?lang=pt-BR&page=1", {
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept": "application/json, text/plain, */*",
            "Referer": "https://www.fotmob.com/pt-BR/news"
          }
        });
        clearTimeout(timeoutId);
        if (resp.ok) {
          const data = await resp.json();
          res.statusCode = 200;
          res.end(JSON.stringify({ news: Array.isArray(data) ? data : [] }));
          return;
        }
      } catch {
      }
      res.statusCode = 200;
      res.end(JSON.stringify({ news: [] }));
      return;
    }
    if (req.url && req.url.startsWith("/api/redecanais/filmes")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedRc = apiResponseCache.get("redecanais_by_live_catalog");
      if (cachedRc && Date.now() - cachedRc.ts < 6e5) {
        res.end(cachedRc.body);
        return;
      }
      try {
        const allItems = [];
        const seenUrls = /* @__PURE__ */ new Set();
        const categoriesToFetch = [
          { cat: "filme", prefix: "filmes", pages: [1, 2, 3, 4] },
          { cat: "serie", prefix: "series", pages: [1, 2, 3, 4] },
          { cat: "desenho", prefix: "desenhos", pages: [1, 2, 3, 4] },
          { cat: "anime", prefix: "animes", pages: [1, 2, 3, 4] },
          { cat: "novela", prefix: "novelas", pages: [1, 2, 3, 4] },
          { cat: "dorama", prefix: "doramas", pages: [1, 2] }
        ];
        const fetchTasks = [];
        categoriesToFetch.forEach(({ cat, prefix, pages }) => {
          pages.forEach((p) => {
            fetchTasks.push(async () => {
              try {
                const targetUrl = `https://redecanais.by/browse-${prefix}-videos-${p}-date.html`;
                const resp = await fetch(targetUrl, {
                  signal: AbortSignal.timeout(2500),
                  headers: {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
                    "Referer": "https://redecanais.by/"
                  }
                });
                if (!resp.ok) return;
                const html = await resp.text();
                const blocks = html.split('<li class="col-xs-6');
                for (let i = 1; i < blocks.length; i++) {
                  const b = blocks[i];
                  const linkMatch = b.match(/<a[^>]+href=["']([^"']+)["'][^>]*title=["']([^"']+)["']/i) || b.match(/<a[^>]+title=["']([^"']+)["'][^>]*href=["']([^"']+)["']/i);
                  const imgMatch = b.match(/(?:data-echo|src)=["']([^"']*imgs-videos[^"']+)["']/i) || b.match(/(?:data-echo|src)=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
                  if (linkMatch) {
                    const isTitleFirst = !/<a[^>]+href=/i.test(linkMatch[0].slice(0, 14)) || (linkMatch[2].startsWith("/") || linkMatch[2].startsWith("http"));
                    const rawUrl = (isTitleFirst ? linkMatch[2] : linkMatch[1]).trim();
                    const title = (isTitleFirst ? linkMatch[1] : linkMatch[2]).trim();
                    if (!rawUrl || !title || title.length < 2) continue;
                    const fullUrl = rawUrl.startsWith("http") ? rawUrl : `https://redecanais.by${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
                    if (seenUrls.has(fullUrl)) continue;
                    seenUrls.add(fullUrl);
                    const rawPoster = imgMatch ? imgMatch[1].trim() : "";
                    const fullPoster = rawPoster ? rawPoster.startsWith("http") ? rawPoster : `https://redecanais.by${rawPoster.startsWith("/") ? "" : "/"}${rawPoster}` : "";
                    const vidMatch = fullUrl.match(/_([a-z0-9]+)\.html/i);
                    const vid = vidMatch ? vidMatch[1] : "";
                    const anoMatch = title.match(/\b(19\d\d|20[0-3]\d)\b/);
                    const catLabel = cat === "serie" ? "S\xE9rie" : cat === "anime" ? "Anime" : cat === "desenho" ? "Desenho" : cat === "novela" ? "Novela" : cat === "dorama" ? "Dorama" : "Filme";
                    allItems.push({
                      id: vid ? `rc_${cat}_${vid}` : `rc_${cat}_${allItems.length + 1}`,
                      title,
                      poster: fullPoster,
                      url: fullUrl,
                      embedUrl: vid ? `https://redecanais.by/embed.php?vid=${vid}` : fullUrl,
                      category: cat,
                      categoriaLabel: catLabel,
                      ano: anoMatch ? anoMatch[1] : "Lan\xE7amento",
                      quality: title.includes("1080p") ? "1080p" : title.includes("720p") ? "720p" : "Full HD",
                      audio: title.toLowerCase().includes("dublado") ? "Dublado" : title.toLowerCase().includes("legendado") ? "Legendado" : "Nacional",
                      sinopse: `${catLabel} dispon\xEDvel no cat\xE1logo oficial RedeCanais (${title}).`
                    });
                  }
                }
              } catch {
              }
            });
          });
        });
        await Promise.all(fetchTasks.map((fn) => fn()));
        if (allItems.length > 0) {
          const payload = JSON.stringify({ movies: allItems, total: allItems.length, live: true });
          apiResponseCache.set("redecanais_by_live_catalog", { body: payload, ts: Date.now() });
          res.statusCode = 200;
          res.end(payload);
          return;
        }
      } catch {
      }
      try {
        const allItems = [];
        const seenUrls = /* @__PURE__ */ new Set();
        const fallbackColecao = [
          // FILMES
          { title: "Deadpool & Wolverine (Dublado) - 2024 - 1080p", poster: "https://image.tmdb.org/t/p/w500/8cdWjvZQUExUUTzyp4t6EDMubfO.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Gladiador II (Dublado) - 2024 - 1080p", poster: "https://image.tmdb.org/t/p/w500/2cxhvwyEwRlysAmRH4iodkvo0z5.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Duna: Parte 2 (Dublado) - 2024 - 1080p", poster: "https://image.tmdb.org/t/p/w500/8b8R8l88Qje9dn9OE8PY05Nxl1X.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Coringa: Del\xEDrio a Dois (Dublado) - 2024 - 1080p", poster: "https://m.media-amazon.com/images/M/MV5BNTRlNmU1NzEtODNkNC00ZGM3LWFmNzQtMjBlMWRiYTcyMGRhXkEyXkFqcGc@._V1_UX500_.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Furiosa: Uma Saga Mad Max (Dublado) - 2024 - 1080p", poster: "https://m.media-amazon.com/images/M/MV5BNTcwYWE1NTYtOWNiYy00NzY3LWIwY2MtNjJmZDkxNDNmOWE1XkEyXkFqcGc@._V1_UX500_.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Alien: Romulus (Dublado) - 2024 - 1080p", poster: "https://m.media-amazon.com/images/M/MV5BMDU0NjcwOGQtNjNjOS00NzQ3LWIwM2YtYWVmODZjMzQzN2ExXkEyXkFqcGc@._V1_UX500_.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Planeta dos Macacos: O Reinado (Dublado) - 2024 - 1080p", poster: "https://image.tmdb.org/t/p/w500/gKkl37BQuKTanygYQG1pyYgLVgf.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Bad Boys: At\xE9 o Fim (Dublado) - 2024 - 1080p", poster: "https://image.tmdb.org/t/p/w500/nP6RliHjxsz4irTKsxe8FRhKZYl.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Godzilla e Kong: O Novo Imp\xE9rio (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/tMefBSflR6PGQLv7WvFPpKLZkyk.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Um Lugar Silencioso: Dia Um (Dublado) - 1080p", poster: "https://m.media-amazon.com/images/M/MV5BMDdjZTljZWMtMDIwNi00MTA5LTkxZmItNmY0NDA3ZDM0N2M2XkEyXkFqcGc@._V1_UX500_.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Twisters (Dublado) - 2024 - 1080p", poster: "https://image.tmdb.org/t/p/w500/pjnD08FlMAIXsfOLKQbvmO0f0MD.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Os Fantasmas Ainda se Divertem: Beetlejuice (Dublado) - 1080p", poster: "https://m.media-amazon.com/images/M/MV5BNTQ4Y2MzY2MtYzQyMS00ZTQ3LWIzZGQtNjVjYzgwYzA1MDkzXkEyXkFqcGc@._V1_UX500_.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Oppenheimer (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2023", quality: "1080p", audio: "Dublado" },
          { title: "Top Gun: Maverick (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/62HCnUTziyWcpDaBO2i1DX17ljH.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2022", quality: "1080p", audio: "Dublado" },
          { title: "Avatar: O Caminho da \xC1gua (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/t6HIqrRAclMCA60NsSmeqe9RmNV.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2022", quality: "1080p", audio: "Dublado" },
          { title: "The Batman (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/74xTEgt7R36Fpooo50r9T25onhq.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2022", quality: "1080p", audio: "Dublado" },
          { title: "John Wick 4: Baba Yaga (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/vZloFAK7NmvMGKE7VkF5UHaz0I.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2023", quality: "1080p", audio: "Dublado" },
          { title: "Interestelar (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2014", quality: "1080p", audio: "Dublado" },
          { title: "Vingadores: Ultimato (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/q6725aR8Zs4IwGMXzZT8aC8lh41.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2019", quality: "1080p", audio: "Dublado" },
          { title: "Matrix Resurrections (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2021", quality: "1080p", audio: "Dublado" },
          { title: "Miss\xE3o Imposs\xEDvel: Acerto de Contas (Dublado) - 1080p", poster: "https://m.media-amazon.com/images/M/MV5BN2U4OTdmM2QtZTkxYy00ZmQyLTg2N2UtMDdmMGJmNDhlZDU1XkEyXkFqcGc@._V1_UX500_.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2023", quality: "1080p", audio: "Dublado" },
          { title: "O Poderoso Chef\xE3o (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/3bhkrj58Vtu7enYsRolD1fZdja1.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "1972", quality: "1080p", audio: "Dublado" },
          { title: "Jurassic World: Dom\xEDnio (Dublado) - 1080p", poster: "https://m.media-amazon.com/images/M/MV5BZGExMWU2NWMtNzczYi00NjQ4LTk2YzctZGZkYmRmMDdhMjllXkEyXkFqcGc@._V1_UX500_.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "filme", categoriaLabel: "Filme", ano: "2022", quality: "1080p", audio: "Dublado" },
          // SÉRIES
          { title: "Stranger Things - Temporada 5 (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/49WJfeN0moxb9IPfGn8AIqMGskD.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2025", quality: "1080p", audio: "Dublado" },
          { title: "Wandinha - Temporada 2 (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/586/1466410.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2025", quality: "1080p", audio: "Dublado" },
          { title: "The Last of Us - Temporada 2 (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/563/1409008.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2025", quality: "1080p", audio: "Dublado" },
          { title: "A Casa do Drag\xE3o - Temporada 2 (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/1X4h40fcB4WWUmIBK0auT4zRBAV.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Fallout - Temporada 1 Completa (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/599/1499142.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "The Boys - Temporada 4 Completa (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/619/1547768.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Breaking Bad - S\xE9rie Completa (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/ggFHVNu6YYI5L9pCfOacjizRGt.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2013", quality: "1080p", audio: "Dublado" },
          { title: "Peaky Blinders - Todas as Temporadas (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/vUUqzWa2LnHIVqkaKVlVGkVcZIW.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2022", quality: "1080p", audio: "Dublado" },
          { title: "O Urso (The Bear) - Temporada 3 (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/629/1574642.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Sh\u014Dgun (X\xF3gum: A Gloriosa Saga do Jap\xE3o) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/506/1265637.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Game of Thrones - Cole\xE7\xE3o Completa 8 Temporadas (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2019", quality: "1080p", audio: "Dublado" },
          { title: "Vikings - S\xE9rie Completa (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/286/715906.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2020", quality: "1080p", audio: "Dublado" },
          { title: "Dark - S\xE9rie Completa 3 Temporadas (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/504/1262352.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2020", quality: "1080p", audio: "Dublado" },
          { title: "Round 6 (Squid Game) - Temporada 2 (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/576/1440521.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Cobra Kai - Temporada 6 Final (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/536/1340290.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "serie", categoriaLabel: "S\xE9rie", ano: "2024", quality: "1080p", audio: "Dublado" },
          // ANIMES
          { title: "Dragon Ball Daima (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/506/1267352.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "anime", categoriaLabel: "Anime", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Solo Leveling (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/497/1244908.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "anime", categoriaLabel: "Anime", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Demon Slayer: Kimetsu no Yaiba (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/456/1140750.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "anime", categoriaLabel: "Anime", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Naruto Shippuden - Cl\xE1ssico Completo (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/3/9413.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "anime", categoriaLabel: "Anime", ano: "Cl\xE1ssico", quality: "1080p", audio: "Dublado" },
          { title: "Cavaleiros do Zod\xEDaco: Saga do Santu\xE1rio (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/20/52044.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "anime", categoriaLabel: "Anime", ano: "Cl\xE1ssico", quality: "1080p", audio: "Dublado" },
          { title: "One Piece - Arco de Egghead (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/617/1543011.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "anime", categoriaLabel: "Anime", ano: "2024", quality: "1080p", audio: "Dublado" },
          // DESENHOS
          { title: "Divertida Mente 2 (Dublado) - 2024 - 1080p", poster: "https://image.tmdb.org/t/p/w500/vpnVM9B6NMmQpWeZvzLvDESb2QY.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "X-Men 97 - Temporada 1 Completa (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/630/1576859.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Homem-Aranha: Atrav\xE9s do Aranhaverso (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "2023", quality: "1080p", audio: "Dublado" },
          { title: "Kung Fu Panda 4 (Dublado) - 1080p", poster: "https://image.tmdb.org/t/p/w500/kDp1vUBnMpe8ak4rjgl3cLELqjU.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Os Simpsons - Temporada 35 (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/637/1594614.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "2024", quality: "1080p", audio: "Dublado" },
          { title: "Tom & Jerry: Cl\xE1ssicos Inesquec\xEDveis (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/483/1209807.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "Cl\xE1ssico", quality: "1080p", audio: "Dublado" },
          { title: "Pica-Pau: Cole\xE7\xE3o Ouro (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/25/64879.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "Cl\xE1ssico", quality: "1080p", audio: "Dublado" },
          { title: "Caverna do Drag\xE3o - S\xE9rie Completa Remasterizada (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/152/380755.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "Cl\xE1ssico", quality: "1080p", audio: "Dublado" },
          { title: "Scooby-Doo, Cad\xEA Voc\xEA? - Cl\xE1ssico Completo (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/528/1320376.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "Cl\xE1ssico", quality: "1080p", audio: "Dublado" },
          { title: "Bob Esponja Cal\xE7a Quadrada - Melhores Epis\xF3dios (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/594/1486607.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "Cl\xE1ssico", quality: "1080p", audio: "Dublado" },
          { title: "Shrek 2 (Dublado) - 1080p", poster: "https://m.media-amazon.com/images/M/MV5BMzNmNjQ1NmUtNzhiZS00YWE2LTg4N2ItZTA2ODdmOTMwOTQ1XkEyXkFqcGc@._V1_UX500_.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "2004", quality: "1080p", audio: "Dublado" },
          { title: "Toy Story 4 (Dublado) - 1080p", poster: "https://m.media-amazon.com/images/M/MV5BMTYzMDM4NzkxOV5BMl5BanBnXkFtZTgwNzM1Mzg2NzM@._V1_UX500_.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "2019", quality: "1080p", audio: "Dublado" },
          { title: "Arcane: League of Legends - Temporada 2 (Dublado) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/536/1340287.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "desenho", categoriaLabel: "Desenho", ano: "2024", quality: "1080p", audio: "Dublado" },
          // NOVELAS & DORAMAS
          { title: "Avenida Brasil - S\xE9rie Completa (Nacional) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/79/199326.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "novela", categoriaLabel: "Novela", ano: "Cl\xE1ssico", quality: "1080p", audio: "Nacional" },
          { title: "O Clone - Edi\xE7\xE3o Especial (Nacional) - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/88/222285.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "novela", categoriaLabel: "Novela", ano: "Cl\xE1ssico", quality: "1080p", audio: "Nacional" },
          { title: "Renascer (Nacional) - 2024 - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/532/1332293.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "novela", categoriaLabel: "Novela", ano: "2024", quality: "1080p", audio: "Nacional" },
          { title: "Mania de Voc\xEA (Nacional) - 2024 - 1080p", poster: "https://static.tvmaze.com/uploads/images/medium_portrait/534/1335544.jpg", url: "https://saimo-tv.pages.dev/home", embedUrl: "https://saimo-tv.pages.dev/home", category: "novela", categoriaLabel: "Novela", ano: "2024", quality: "1080p", audio: "Nacional" }
        ];
        fallbackColecao.forEach((item) => {
          if (!seenUrls.has(item.title)) {
            seenUrls.add(item.title);
            allItems.push(item);
          }
        });
        const payload = JSON.stringify({ movies: allItems, total: allItems.length });
        apiResponseCache.set("redecanais_by_live_catalog", { body: payload, ts: Date.now() - 48e4 });
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.statusCode = 200;
        res.end(payload);
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: err.message || "Error" }));
      }
      return;
    }
    if (req.url && (req.url.startsWith("/api/news/gospel") || req.url.startsWith("/api/gospel/news"))) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
        const results = [];
        const seenTitles = /* @__PURE__ */ new Set();
        const guiameUrls = [
          { url: "https://guiame.com.br/gospel/noticias", cat: "GOSPEL" },
          { url: "https://guiame.com.br/musica", cat: "M\xDASICA" },
          { url: "https://guiame.com.br/vida-estilo", cat: "VIDA & ESTILO" }
        ];
        await Promise.all(guiameUrls.map(async ({ url, cat }) => {
          try {
            const resp = await fetch(url, {
              headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
            });
            if (!resp.ok) return;
            const html = await resp.text();
            const nextDataM = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
            if (nextDataM) {
              const data = JSON.parse(nextDataM[1]);
              const articles = data.props?.pageProps?.featuredArticles || [];
              articles.forEach((a) => {
                const rawTitle = a.short_title || a.title || a.headline;
                if (rawTitle && typeof rawTitle === "string") {
                  const cleanTitle = rawTitle.replace(/<[^>]+>/g, "").trim();
                  if (cleanTitle.length > 8 && !seenTitles.has(cleanTitle.toLowerCase())) {
                    seenTitles.add(cleanTitle.toLowerCase());
                    results.push({
                      title: cleanTitle,
                      portal: "GUIAME",
                      category: cat,
                      url: a.channelLongSlug ? `https://guiame.com.br/${a.channelLongSlug}` : url
                    });
                  }
                }
              });
            }
          } catch {
          }
        }));
        try {
          const respFg = await fetch("https://folhagospel.com/c/fg-news/", {
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          if (respFg.ok) {
            const htmlFg = await respFg.text();
            const regex = /<h3 class="entry-title td-module-title"><a[^>]+title="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h3>/gi;
            let m;
            while ((m = regex.exec(htmlFg)) !== null) {
              const rawTitle = m[1].replace(/&#[0-9]+;/g, " ").replace(/&[a-z]+;/gi, " ").trim();
              if (rawTitle.length > 8 && !seenTitles.has(rawTitle.toLowerCase())) {
                seenTitles.add(rawTitle.toLowerCase());
                results.push({
                  title: rawTitle,
                  portal: "FOLHA GOSPEL",
                  category: "NOT\xCDCIAS",
                  url: "https://folhagospel.com/c/fg-news/"
                });
              }
            }
          }
        } catch {
        }
        res.statusCode = 200;
        res.end(JSON.stringify({ news: results }));
      } catch {
        res.statusCode = 200;
        res.end(JSON.stringify({ news: [] }));
      }
      return;
    }
    if (req.url && req.url.startsWith("/api/devocional")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
        const resp = await fetch("https://www.bibliaonline.com.br/devocional-diario?b=ntlh", {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (resp.ok) {
          const html = await resp.text();
          const descM = html.match(/<meta[^>]+name="description"[^>]+content="([^"]+)"/i);
          const articleM = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
          let fullArticleText = "";
          if (articleM) {
            fullArticleText = articleM[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
          }
          const titleM = html.match(/"title":\[0,"([^"]+)"\]/);
          const textM = html.match(/"text":\[0,"([^"]+)"\]/);
          const devTitle = titleM ? titleM[1] : "O Desafio da F\xE9";
          let devText = textM ? textM[1].replace(/\\n/g, " ").replace(/\\"/g, '"').trim() : fullArticleText || (descM ? descM[1] : "");
          if (devText.length > 500) {
            devText = devText.slice(0, 480) + "...";
          }
          res.statusCode = 200;
          res.end(JSON.stringify({
            title: devTitle,
            verse: fullArticleText.slice(0, 200),
            reflection: devText,
            source: "B\xEDblia Online NTLH",
            date: (/* @__PURE__ */ new Date()).toLocaleDateString("pt-BR")
          }));
          return;
        }
      } catch {
      }
      res.statusCode = 200;
      res.end(JSON.stringify({
        title: "O Importante e o Fundamental",
        verse: "Lucas 10:41-42: Maria escolheu a boa parte, a qual n\xE3o lhe ser\xE1 tirada.",
        reflection: "Jesus nos ensina a priorizar o essencial. Em meio \xE0s ocupa\xE7\xF5es da vida di\xE1ria, buscar primeiro o Reino de Deus e ouvir Sua voz \xE9 o fundamento que traz paz e dire\xE7\xE3o.",
        source: "B\xEDblia Online NTLH",
        date: (/* @__PURE__ */ new Date()).toLocaleDateString("pt-BR")
      }));
      return;
    }
    next();
  });
}
function registerRadioMetadata(serverOrMiddlewares, opts) {
  const normText = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const OFFICIAL_PROGRAM_FOLDERS = /* @__PURE__ */ new Set([
    "DIANTE_DO_ALTAR",
    "DIANTE_DO_ALTAR_SEGASEX",
    "GOSPEL_RETRO",
    "GOSPEL_RETRO_SEGASEX",
    "MANHA_DE_FE",
    "MUNDO_COUNTRY",
    "SERTANEJO-CLASSIC",
    "SERTANEJO_CLASSEA",
    "SERTANEJO_CLASSE_A_SEGASEX",
    "BAU_SERTANEJO",
    "BAU_SERTANEJO_SEGASEX",
    "BAU_SERTANEJO_FIMSEMANA",
    "AVENIDA_BRASIL",
    "AVENIDA_BRASIL_SEGASEX",
    "JORNAL_REPORTER_BRASIL_NEWS",
    "JORNAL_REPORTER_BRASIL_NEWS_SEGASEX",
    "RETRO_HITS",
    "RETRO_HITS_SEGASEX",
    "80S_POP",
    "POP",
    "CIDADE_LOVE",
    "CIDADE_LOVE_SEGASEX",
    "MUSIC_POP",
    "MUSIC_POP_SEGASEX",
    "JORNAL_REPORTER_NEWS",
    "JORNAL_CAFE_COM_NOTICIAS",
    "NA_PEGADA",
    "RETRO_MUSIC_FLASH",
    "FORRO_BRASILIS",
    "HITS_MANIA",
    "NITRO_MUSIC",
    "NITRO_MUSIC_SEGASEX",
    "POP_PLAY",
    "POP_PLAY_SEGASEX",
    "POP_PLAY_FIMSEMANA",
    "POP_SHOW_FIMSEMANA",
    "VIB_MIX",
    "VIB_MIX_SEGASEX",
    "VIBE_MIX",
    "TOP_PLAY",
    "TOP_PLAY_SEGASEX",
    "LOVE_NEJO",
    "LOVE_NEJO_SEGASEX",
    "LOVE_MUSIC",
    "LOVE_MUSIC_SEGASEX",
    "LOVE_MUSIC_FIMSEMANA",
    "LOVE_SONGS_FIMSEMANA",
    "NOSTALGIA_90",
    "NOSTALGIA_90_SEGASEX",
    "TOP_MUNDO",
    "ESTACAO_DO_POP_ROCK",
    "ADORACAO_SERTANEJA_FIMSEMANA",
    "ARENA_SERTANEJA_FIMSEMANA",
    "A_VEZ_DO_BRASIL_FIMSEMANA",
    "MAIS_BRASIL_FIMSEMANA",
    "CALDEIRAO_MUSICAL_FIMSEMANA",
    "CAVALO_VEIO_FIMSEMANA",
    "DANCE_REVOLUTION_FIMSEMANA",
    "ESTACAO_DO_FORRO_FIMSEMANA",
    "ESTACAO_LOUVOR_FIMSEMANA",
    "GOSPEL_REVIEW_GOSPEL_FIMSEMANA",
    "REVIEW_GOSPEL_FIMSEMANA",
    "MACHO_VEI_FIMSEMANA",
    "SABADAO_VIP_FIMSEMANA",
    "THE_MUSIC_OFF_TIME_FIMSEMANA",
    "MPB"
  ]);
  const WEEKEND_MPB_TRACKS = {
    "adriana calcanhoto esquadros": { artist: "Adriana Calcanhotto", song: "Esquadros", program: "MPB" },
    "adriana calcanhoto devolva me": { artist: "Adriana Calcanhotto", song: "Devolva-Me", program: "MPB" },
    "adriana calcanhotto clandestino": { artist: "Adriana Calcanhotto", song: "Clandestino", program: "MPB" },
    "almir sater tocando em frente": { artist: "Almir Sater", song: "Tocando Em Frente", program: "MPB" },
    "alceu valenca vem, morena": { artist: "Alceu Valen\xE7a", song: "Vem, Morena", program: "MPB" },
    "alceu valenca vem morena": { artist: "Alceu Valen\xE7a", song: "Vem, Morena", program: "MPB" },
    "alceu valenca solidao": { artist: "Alceu Valen\xE7a", song: "Solid\xE3o", program: "MPB" },
    "beto guedes amor de indio": { artist: "Beto Guedes", song: "Amor de \xCDndio", program: "MPB" },
    "beto guedes contos da lua vaga": { artist: "Beto Guedes", song: "Contos da Lua Vaga", program: "MPB" },
    "caetano carolina": { artist: "Caetano Veloso", song: "Carolina", program: "MPB" },
    "caetano veloso samba de verao": { artist: "Caetano Veloso", song: "Samba de Ver\xE3o", program: "MPB" },
    "caetano voce e linda": { artist: "Caetano Veloso", song: "Voc\xEA \xC9 Linda", program: "MPB" },
    "djavan sina": { artist: "Djavan", song: "Sina", program: "MPB" },
    "djavan vamos fugir": { artist: "Djavan", song: "Vamos Fugir", program: "MPB" },
    "emilio santiago nega": { artist: "Em\xEDlio Santiago", song: "Nega", program: "MPB" },
    "emilio santiago viagem": { artist: "Em\xEDlio Santiago", song: "Viagem", program: "MPB" },
    "gal costa acustico 16 aquarela do brasil": { artist: "Gal Costa", song: "Aquarela do Brasil", program: "MPB" },
    "a ha take on me": { artist: "A-ha", song: "Take On Me", program: "80s Pop" },
    "abba dancing queen": { artist: "ABBA", song: "Dancing Queen", program: "80s Pop" },
    "ace of base all that she wants": { artist: "Ace of Base", song: "All That She Wants", program: "80s Pop" },
    "bonnie tyler holding out for a hero": { artist: "Bonnie Tyler", song: "Holding Out For a Hero", program: "80s Pop" },
    "bruce springsteen dancing in the dark": { artist: "Bruce Springsteen", song: "Dancing in the Dark", program: "80s Pop" },
    "calvin harris this is what you came for": { artist: "Calvin Harris", song: "This Is What You Came For", program: "80s Pop" },
    "eartha kitt where is my man": { artist: "Eartha Kitt", song: "Where Is My Man", program: "80s Pop" },
    "erasure a little respect": { artist: "Erasure", song: "A Little Respect", program: "80s Pop" },
    "erasure love to hate you": { artist: "Erasure", song: "Love to Hate You", program: "80s Pop" },
    "ian carey keep on rising": { artist: "Ian Carey", song: "Keep On Rising", program: "80s Pop" },
    "ice mc think about the way": { artist: "Ice MC", song: "Think About the Way", program: "80s Pop" },
    "alanis morissete king of pain": { artist: "Alanis Morissette", song: "King of Pain", program: "Pop" },
    "alanis morissette king of pain": { artist: "Alanis Morissette", song: "King of Pain", program: "Pop" },
    "alanis morissete 21things want a lover": { artist: "Alanis Morissette", song: "21 Things I Want in a Lover", program: "Pop" },
    "alanis morissette 21things want a lover": { artist: "Alanis Morissette", song: "21 Things I Want in a Lover", program: "Pop" },
    "alanis morissette 02 baba": { artist: "Alanis Morissette", song: "Baba", program: "Pop" },
    "alanis morissete 02 baba": { artist: "Alanis Morissette", song: "Baba", program: "Pop" }
  };
  const OFFICIAL_RADIO_PROGRAMS = [
    "diante do altar",
    "gospel retro",
    "sertanejo classea",
    "sertanejo classe a",
    "bau sertanejo",
    "avenida brasil retro",
    "avenida brasil",
    "jornal reporter brasil news",
    "retro hits",
    "80s pop",
    "pop",
    "cidade love",
    "music pop",
    "nitro music",
    "pop play",
    "pop show",
    "vibe mix",
    "vib mix",
    "top play",
    "lovenejo",
    "love nejo",
    "love music",
    "love songs",
    "nostalgia 90",
    "nostalgia90",
    "adoracao sertaneja",
    "arena sertaneja",
    "a vez do brasil",
    "mais brasil",
    "caldeirao musical",
    "cavalo veio",
    "dance revolution",
    "estacao do forro",
    "estacao louvor",
    "review gospel",
    "gospel review",
    "macho vei",
    "sabadao vip",
    "the music off time",
    "mpb"
  ];
  const OFFICIAL_PROGRAM_DISPLAY_MAP = {
    "diante do altar": "Diante do Altar",
    "gospel retro": "Gospel Retr\xF4",
    "sertanejo classea": "Sertanejo Classe A",
    "sertanejo classe a": "Sertanejo Classe A",
    "bau sertanejo": "Ba\xFA Sertanejo",
    "avenida brasil retro": "Avenida Brasil Retr\xF4",
    "avenida brasil": "Avenida Brasil Retr\xF4",
    "jornal reporter brasil news": "Jornal Rep\xF3rter Brasil News",
    "retro hits": "Retr\xF4 Hits",
    "80s pop": "80s Pop",
    "pop": "Pop",
    "cidade love": "Cidade Love",
    "music pop": "Music Pop",
    "nitro music": "Nitro Music",
    "pop play": "Pop Play",
    "pop show": "Pop Show",
    "vibe mix": "Vibe Mix",
    "vib mix": "Vibe Mix",
    "top play": "Top Play",
    "lovenejo": "Love Nejo",
    "love nejo": "Love Nejo",
    "love music": "Love Music",
    "love songs": "Love Songs",
    "nostalgia 90": "Nostalgia 90",
    "nostalgia90": "Nostalgia 90",
    "adoracao sertaneja": "Adora\xE7\xE3o Sertaneja",
    "arena sertaneja": "Arena Sertaneja",
    "a vez do brasil": "A Vez do Brasil",
    "mais brasil": "Mais Brasil",
    "caldeirao musical": "Caldeir\xE3o Musical",
    "cavalo veio": "Cavalo V\xE9io",
    "dance revolution": "Dance Revolution",
    "estacao do forro": "Esta\xE7\xE3o do Forr\xF3",
    "estacao louvor": "Esta\xE7\xE3o Louvor",
    "review gospel": "Review Gospel",
    "gospel review": "Review Gospel",
    "macho vei": "Macho V\xE9i",
    "sabadao vip": "Sabad\xE3o VIP",
    "the music off time": "The Music Off Time",
    "mpb": "MPB",
    "manha de fe": "Manh\xE3 de F\xE9",
    "mundo country": "Mundo Country",
    "sertanejo classic": "Sertanejo Classic",
    "jornal reporter news": "Jornal Rep\xF3rter News",
    "jornal cafe com noticias": "Jornal Caf\xE9 com Not\xEDcias",
    "na pegada": "Na Pegada",
    "retro music flash": "Retr\xF4 Music Flash",
    "forro brasilis": "Forr\xF3 Bras\xEDlis",
    "hits mania": "Hits Mania",
    "top mundo": "Top Mundo",
    "estacao do pop rock": "Esta\xE7\xE3o do Pop Rock",
    "pop mix fim de semana": "Pop Mix Fim de Semana",
    "pop mix fds": "Pop Mix Fim de Semana",
    "pop mix": "Pop Mix"
  };
  const normalizeScheduleKey = (s) => normText(s).replace(/\.(mp3|m4a|aac|ogg|wav)\b/gi, "").replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
  const resolveMpbTrackMeta = (raw) => {
    const clean = normalizeScheduleKey(raw).replace(/,/g, " ").replace(/\s+/g, " ").trim();
    if (!clean || clean.includes("feliz natal") || clean.includes("vinheta")) return null;
    for (const [key, meta] of Object.entries(WEEKEND_MPB_TRACKS)) {
      const keyClean = key.replace(/,/g, " ").replace(/\s+/g, " ").trim();
      if (clean === keyClean || clean.includes(keyClean)) {
        return { artist: meta.artist, song: meta.song, program: meta.program || "MPB" };
      }
    }
    return null;
  };
  const formatProgramDisplay = (cleaned) => {
    const trimmed = (cleaned || "").trim();
    if (!trimmed) return "";
    const namedTrack = resolveMpbTrackMeta(trimmed);
    if (namedTrack) return namedTrack.program;
    const norm = normText(trimmed).replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
    const sortedEntries = Object.entries(OFFICIAL_PROGRAM_DISPLAY_MAP).sort((a, b) => b[0].length - a[0].length);
    for (const [key, label] of sortedEntries) {
      if (norm === key) return label;
      if (norm.startsWith(`${key} `)) {
        const suffix = trimmed.slice(key.length).trim();
        const prettySuffix = suffix.replace(/\bfds\b/gi, "Fim de Semana").replace(/\bfim de semana\b/gi, "Fim de Semana");
        return prettySuffix ? `${label} ${prettySuffix}` : label;
      }
    }
    return trimmed.toLowerCase().replace(/(?:^|\s)\S/g, (ch) => ch.toUpperCase()).replace(/\b(De|Do|Da|Dos|Das|Com|Em|E)\b/g, (m) => m.toLowerCase());
  };
  const cleanProgramName = (raw) => {
    const namedTrack = resolveMpbTrackMeta(raw);
    if (namedTrack) return namedTrack.program;
    const base = (raw || "").replace(/\.(mp3|m4a|aac|ogg|wav)\b/gi, "").replace(/_/g, " ").replace(/[-–•|/]*\s*\bblocos?[\s_\-]*\d*\b/gi, "").replace(/[-–•|/]*\s*\bbl[\s_\-]*\d+\b/gi, "").replace(/\bblocos?\d*\b/gi, "").replace(/\s*[-–|/:]+\s*$/, "").replace(/\s+/g, " ").trim();
    return formatProgramDisplay(base);
  };
  const isRealVoxhdTitle = (raw) => {
    const clean = normalizeScheduleKey(raw);
    if (!clean || clean.length < 2) return false;
    if (clean.includes("hora certa")) return true;
    if (clean === "brasil lider fm" || clean === "ao vivo 24h" || clean === "modelo" || clean === "locucao modelo" || clean.includes("404 not found") || clean.includes("7626") || clean.includes("11978") || clean.includes("carregando") || clean.includes("conectando") || clean.startsWith("<") || clean.startsWith("{")) {
      return false;
    }
    return true;
  };
  const isOfficialRadioProgram = (raw) => {
    if (!isRealVoxhdTitle(raw)) return false;
    if (resolveMpbTrackMeta(raw)) return true;
    const cleaned = normalizeScheduleKey(raw);
    for (const prog of OFFICIAL_RADIO_PROGRAMS) {
      const escaped = prog.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(cleaned)) {
        return true;
      }
    }
    return false;
  };
  let WEEKDAY_SCHEDULE_ENTRIES = [];
  let WEEKEND_SCHEDULE_ENTRIES = [];
  let SCHEDULE_ENTRIES = [];
  let activeScheduleMode = "weekday";
  const isSpWeekend = (d = /* @__PURE__ */ new Date()) => {
    try {
      const wd = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Sao_Paulo",
        weekday: "short"
      }).format(d);
      return wd === "Sat" || wd === "Sun";
    } catch {
      const day = d.getDay();
      return day === 0 || day === 6;
    }
  };
  let scheduleLoadBaseOrigin = "";
  const parseScheduleFile = async (relativePath, appendWeekdayExtras, baseOrigin) => {
    try {
      const fs = await import("fs");
      const pathMod = await import("path");
      let schedulePath = pathMod.resolve(process.cwd(), relativePath);
      let rawText = "";
      if (!fs.existsSync(schedulePath)) {
        const distAlt = pathMod.resolve(process.cwd(), relativePath.replace(/^public\//, "dist/"));
        if (fs.existsSync(distAlt)) {
          schedulePath = distAlt;
        }
      }
      if (fs.existsSync(schedulePath)) {
        rawText = fs.readFileSync(schedulePath, "utf-8");
      } else if (baseOrigin || scheduleLoadBaseOrigin) {
        const origin = baseOrigin || scheduleLoadBaseOrigin;
        const publicAssetPath = "/" + relativePath.replace(/^public\//, "");
        const resp = await fetch(`${origin}${publicAssetPath}`, { signal: AbortSignal.timeout(4e3) });
        if (resp.ok) {
          rawText = await resp.text();
        }
      }
      if (!rawText) {
        return [];
      }
      const parsed = [];
      for (const line of rawText.split(/\r?\n/)) {
        const t = line.trim();
        if (!t) continue;
        const m = t.match(/^(\d+)\s*-\s*\[(\d{2}):(\d{2}):(\d{2})\]\s*(.+?)(?:Remover)?$/);
        if (!m) continue;
        const num = parseInt(m[1], 10);
        const durationSec = parseInt(m[2], 10) * 3600 + parseInt(m[3], 10) * 60 + parseInt(m[4], 10);
        const rest = m[5].trim();
        const parts = rest.split("\xBB").map((p) => p.trim());
        const folder = parts.length > 1 ? parts[0] : rest;
        const file = parts.length > 1 ? parts.slice(1).join(" \xBB ") : rest;
        const folderBase = folder.replace(/_(?:SEGa(?:SEX|SABADO|DOMINGO)|FimSemana)$/i, "");
        const cleanFolderNorm = normalizeScheduleKey(folderBase);
        const namedTrackMeta = resolveMpbTrackMeta(file);
        const isProgram = OFFICIAL_PROGRAM_FOLDERS.has(folder.toUpperCase()) || isOfficialRadioProgram(folderBase) || isOfficialRadioProgram(file) || Boolean(namedTrackMeta);
        const programDisplay = isProgram ? namedTrackMeta ? namedTrackMeta.program : cleanFolderNorm === "mpb" ? "MPB" : cleanFolderNorm === "80s pop" ? "80s Pop" : cleanFolderNorm === "pop" ? "Pop" : cleanProgramName(file) || cleanProgramName(folderBase) : "";
        parsed.push({
          num,
          durationSec,
          folder,
          file,
          cleanFile: normalizeScheduleKey(file),
          cleanFolder: cleanFolderNorm,
          isProgram,
          programDisplay
        });
      }
      if (appendWeekdayExtras && parsed.length > 0) {
        if (!parsed.some((e) => e.programDisplay === "Love Music")) {
          parsed.push({
            num: parsed[parsed.length - 1].num + 1,
            durationSec: 20 * 60 + 14,
            folder: "Love_Music_SEGaSEX",
            file: "Love_music_bloco01.mp3",
            cleanFile: normalizeScheduleKey("Love_music_bloco01.mp3"),
            cleanFolder: normalizeScheduleKey("Love_Music"),
            isProgram: true,
            programDisplay: "Love Music"
          });
        }
        if (!parsed.some((e) => e.programDisplay === "Nostalgia 90")) {
          parsed.push({
            num: parsed[parsed.length - 1].num + 1,
            durationSec: 48 * 60 + 19,
            folder: "Nostalgia_90_SEGaSEX",
            file: "Nostalgia90_bloco01.mp3",
            cleanFile: normalizeScheduleKey("Nostalgia90_bloco01.mp3"),
            cleanFolder: normalizeScheduleKey("Nostalgia_90"),
            isProgram: true,
            programDisplay: "Nostalgia 90"
          });
        }
      }
      return parsed;
    } catch {
      return [];
    }
  };
  const loadScheduleEntries = async (baseOrigin) => {
    const [wdEntries, weEntries] = await Promise.all([
      parseScheduleFile("public/assets/aistudio/Paste_December_02__2026_-_8_28AM_7d1ab852", false, baseOrigin),
      parseScheduleFile("public/assets/aistudio/Paste_November_29__2026_-_9_23AM_f006ecd6", false, baseOrigin)
    ]);
    if (wdEntries.length > 0) WEEKDAY_SCHEDULE_ENTRIES = wdEntries;
    if (weEntries.length > 0) WEEKEND_SCHEDULE_ENTRIES = weEntries;
    const useWeekend = isSpWeekend() && WEEKEND_SCHEDULE_ENTRIES.length > 0;
    activeScheduleMode = useWeekend ? "weekend" : "weekday";
    SCHEDULE_ENTRIES = useWeekend ? WEEKEND_SCHEDULE_ENTRIES : WEEKDAY_SCHEDULE_ENTRIES;
  };
  void loadScheduleEntries();
  const SPECIFIC_INTERVAL_PHRASES = [
    "soulprodmusic",
    "soul prod music",
    "afp",
    "afep",
    "empresas comigo",
    "vinheta da radio",
    "brasil lider fm fm este",
    "feliz natal",
    "raimundo alcateia",
    "santiago fire",
    "natal e ano novo",
    "cantores natal",
    "vinheta",
    "tomeatitude",
    "direito do consumidor",
    "afogamento",
    "saude dos olhos",
    "alimente se bem",
    "viva melhor",
    "anuncie com a gente",
    "anuncie no radio",
    "anucie aqui",
    "anucie consulmidor",
    "dica da dona de casa",
    "beleza da mulher",
    "beleza de mulher",
    "agora e lei",
    "adode um animal",
    "ame seus pets",
    "cessibilidade",
    "atencao basica",
    "campanha aleitamento",
    "campanha alimentos",
    "campanha bocio",
    "campanha cesareana",
    "campanha cinto",
    "campanha agua",
    "atividade fisica",
    "spot valor radio",
    "depresso rp",
    "v de bike",
    "cp anemia",
    "animais marinhos",
    "influenza a",
    "alimentacao saudavel",
    "mini sermao",
    "santo do dia diario",
    "santo do dia",
    "acredite se quiser",
    "curiosidades sabado",
    "fofoqueira seg a sabado",
    "fofoqueira",
    "voce sabia",
    "voce sabia sabado",
    "dicas de economia",
    "dicas de saude",
    "mundo pet",
    "20 pronto falei",
    "pronto falei",
    "as aventuras de luizinho",
    "aventuras de luizinho",
    "a hora do pilha",
    "hora do pilha",
    "fofocando",
    "la vem fofoca",
    "ligados na tela",
    "minuto noob",
    "mundo dos games",
    "noveleira",
    "paparazzi",
    "receita do dia",
    "valor da familia",
    "fofoca ai",
    "palavra de inspiracao",
    "radar cristao",
    "tarde com cristo",
    "versiculo do dia",
    "giro astral",
    "hora astral",
    "hora do riso",
    "piadas da hora",
    "ria se quiser",
    "seu toby",
    "tropa do riso",
    "a hora do consumidor",
    "hora do consumidor",
    "cuide se bem",
    "economia news",
    "fique sabendo",
    "info news",
    "minuto digital",
    "mundo sertanejo",
    "nosso craque",
    "novelizando",
    "previsao do tempo",
    "radar esportivo",
    "reporter news",
    "se liga no transito",
    "sobre rodas",
    "ta na tela",
    "tec show",
    "tempo agora",
    "assim diz a biblia",
    "devocional diario",
    "esta na biblia",
    "falando ao coracao",
    "hora de refletir",
    "mensagem do dia",
    "minuto com deus",
    "minuto de sabedoria",
    "pao diario",
    "pensamento do dia",
    "pense nisso",
    "positividade",
    "agro brasil",
    "drops news gospel",
    "esporte agora",
    "esporte news",
    "ficando por dentro",
    "girando com a noticia",
    "giro agro",
    "giro do brasileirao",
    "giro noticias news",
    "gospel news",
    "indices economicos",
    "noticias em foco",
    "por dentro da noticia",
    "reporter destaque",
    "reporter gospel",
    "sertanejo news",
    "ultimas do esportes",
    "fe no criador",
    "oro por voce",
    "tempo de refletir",
    "hora certa",
    "hora_certa"
  ];
  const CATEGORY_INTERVAL_WORDS = [
    "catolico",
    "curiosidades",
    "dicas",
    "ecletico",
    "fofocas",
    "gospel",
    "horoscopo",
    "humor",
    "informativo",
    "mensagems",
    "mensagens",
    "noticias",
    "oracao",
    "reflexao"
  ];
  const hasPhraseToken = (haystackClean, phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(haystackClean);
  };
  const isBreakBedTrack = (artist, song, voxhdRaw = "") => {
    if (isRealVoxhdTitle(voxhdRaw)) {
      return !isOfficialRadioProgram(voxhdRaw);
    }
    const aNorm = normText(artist).replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
    const sNorm = normText(song).replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
    if (/soul\s*prod\s*music/.test(aNorm) || /departure/.test(sNorm) && /soul\s*prod/.test(aNorm)) {
      return true;
    }
    const trackCombined = `${aNorm} ${sNorm}`.trim();
    for (const phrase of SPECIFIC_INTERVAL_PHRASES) {
      if (trackCombined && hasPhraseToken(trackCombined, phrase)) return true;
    }
    if (aNorm && CATEGORY_INTERVAL_WORDS.includes(aNorm)) return true;
    if (sNorm && CATEGORY_INTERVAL_WORDS.includes(sNorm)) return true;
    return false;
  };
  const sanitizeMusicLabel = (s) => (s || "").replace(/\.(mp3|m4a|aac|ogg|wav)\b/gi, "").replace(/\bblocos?[\s_\-]*\d*\b/gi, "").replace(/\s*[-–|/:]+\s*$/, "").replace(/\s+/g, " ").trim();
  const isValidServerSong = (artist, song) => {
    if (!artist || !song) return false;
    if (isBreakBedTrack(artist, song)) return false;
    const combined = normText(`${artist} ${song}`).toUpperCase();
    if (/\bBLOCO\w*\b/i.test(combined) || combined.includes("BLOCO")) return false;
    const blacklist = [
      "MODELO",
      "7626",
      "11978",
      "MASCULINO",
      "FEMININO",
      "VINHETA",
      "BRASIL LIDER",
      "24 HORAS",
      "CARREGANDO",
      "CONECTANDO",
      "AO VIVO",
      "COMERCIAL",
      "STREAM",
      "VOXHD",
      "PROGRAMA",
      "LOCUCAO",
      "IDENTIFICADOR",
      "SWEEPER",
      "JINGLE",
      "RADIO",
      "SOULPRODMUSIC",
      "BLOCO",
      "CUIDA TU SUENO",
      "MARAVILLOSA MUSICA",
      "MUSICA PARA DORMIR",
      "PARA DORMIR",
      "SONIDOS PARA DORMIR",
      "DORMIR SIETE",
      "RELAJANTE",
      "SLEEP MUSIC",
      "DEEP SLEEP",
      "LULLABY",
      "MEDITATION",
      "MEDITACAO",
      "WHITE NOISE",
      "PINK NOISE",
      "BROWN NOISE",
      "ASMR",
      "RAIN SOUNDS",
      "NATURE SOUNDS",
      "SONS DA NATUREZA",
      "BINAURAL",
      "CHAKRA",
      "REIKI",
      "MINDFULNESS",
      "RELAXING MUSIC",
      "STUDY MUSIC",
      "AMBIENT MUSIC",
      "RINGTONE",
      "TOQUE DE CELULAR",
      "SOUND EFFECT",
      "SOUND EFFECTS",
      "EFEITO SONORO"
    ];
    for (const token of blacklist) {
      if (combined.includes(token)) return false;
    }
    return artist.trim().length >= 2 && song.trim().length >= 2;
  };
  const DAILY_SONGS_FILE = "/tmp/radio_daily_played_songs_server.json";
  const getSpDateKey = (d = /* @__PURE__ */ new Date()) => new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(d);
  const getSpTimeHHMM = (d = /* @__PURE__ */ new Date()) => new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(d);
  let dailyStore = {
    dateKey: getSpDateKey(),
    songs: []
  };
  const loadServerDailyStore = async () => {
    try {
      const fs = await import("fs");
      if (fs.existsSync(DAILY_SONGS_FILE)) {
        const raw = fs.readFileSync(DAILY_SONGS_FILE, "utf-8");
        const parsed = JSON.parse(raw);
        const todayKey = getSpDateKey();
        if (parsed && parsed.dateKey === todayKey && Array.isArray(parsed.songs)) {
          const validFiltered = parsed.songs.filter((s) => s && s.cantor && s.musica && isValidServerSong(s.cantor, s.musica)).map((s) => ({
            ...s,
            programa: s.programa ? cleanProgramName(String(s.programa)) : ""
          }));
          dailyStore = {
            dateKey: todayKey,
            songs: validFiltered
          };
          if (validFiltered.length !== parsed.songs.length) {
            void saveServerDailyStore();
          }
        }
      }
    } catch {
    }
  };
  const saveServerDailyStore = async () => {
    try {
      const fs = await import("fs");
      fs.writeFileSync(DAILY_SONGS_FILE, JSON.stringify(dailyStore), "utf-8");
    } catch {
    }
  };
  const ensureDailyStoreFresh = () => {
    const todayKey = getSpDateKey();
    if (dailyStore.dateKey !== todayKey) {
      dailyStore = { dateKey: todayKey, songs: [] };
      void saveServerDailyStore();
    }
    return dailyStore;
  };
  const recordServerDailySong = (cantor, musica, programa = "") => {
    ensureDailyStoreFresh();
    if (!isValidServerSong(cantor, musica)) return;
    const cleanCantor = cantor.trim();
    const cleanMusica = musica.trim();
    const cleanProg = cleanProgramName(programa);
    const now = Date.now();
    const recentSame = dailyStore.songs.find(
      (s) => s.cantor.toLowerCase() === cleanCantor.toLowerCase() && s.musica.toLowerCase() === cleanMusica.toLowerCase() && now - (s.ts || 0) < 10 * 60 * 1e3
    );
    if (recentSame) {
      if (!recentSame.programa && cleanProg) {
        recentSame.programa = cleanProg;
        void saveServerDailyStore();
      }
      return;
    }
    const top = dailyStore.songs[0];
    if (top && top.cantor.toLowerCase() === cleanCantor.toLowerCase() && top.musica.toLowerCase() === cleanMusica.toLowerCase()) {
      if (!top.programa && cleanProg) {
        top.programa = cleanProg;
        void saveServerDailyStore();
      }
      return;
    }
    dailyStore.songs.unshift({
      id: `srv_${now}_${Math.random().toString(36).slice(2, 6)}`,
      cantor: cleanCantor,
      musica: cleanMusica,
      hora: getSpTimeHHMM(new Date(now)),
      programa: cleanProg,
      ts: now
    });
    if (dailyStore.songs.length > 250) {
      dailyStore.songs.length = 250;
    }
    void saveServerDailyStore();
  };
  void loadServerDailyStore();
  let intervalStartedAt = 0;
  let intervalVoxhdRaw = "";
  let estimatedBreakDurationMs = 18e4;
  let lastVoxhdCache = { raw: "", ts: 0 };
  let scheduleCursorIdx = -1;
  let scheduleTrackStartedAt = 0;
  let lastScheduleSyncedNorm = "";
  const recentScheduleHistory = [];
  let cached = {
    artist: "",
    song: "",
    program: "",
    nextProgram: "",
    nextDifferentProgram: "",
    nextDifferentProgramStartsAt: 0,
    nextDifferentProgramTime: "",
    voxhdRaw: "",
    schedulePosition: 0,
    isMusic: false,
    isInterval: false,
    intervalStartedAt: 0,
    estimatedEndAt: 0,
    returnedFromIntervalAt: 0,
    timestamp: 0
  };
  let isChecking = false;
  let missCount = 0;
  let shazamInstance = null;
  let adaptiveTimer = null;
  let serverClosed = false;
  let pendingCandidate = null;
  const itunesDurationCache = /* @__PURE__ */ new Map();
  const checkItunesTrackDurationMs = async (artist, song) => {
    const key = `${normText(artist)}::${normText(song)}`;
    if (itunesDurationCache.has(key)) {
      return itunesDurationCache.get(key) || 0;
    }
    try {
      const q = encodeURIComponent(`${artist} ${song}`.trim());
      const resp = await fetch(`https://itunes.apple.com/search?term=${q}&entity=song&limit=3`, {
        signal: AbortSignal.timeout(2500)
      });
      if (resp.ok) {
        const data = await resp.json();
        const results = Array.isArray(data?.results) ? data.results : [];
        const normArt = normText(artist);
        const normSng = normText(song);
        const best = results.find(
          (r) => normText(r?.trackName || "").includes(normSng) || normSng.includes(normText(r?.trackName || ""))
        ) || results.find(
          (r) => normText(r?.artistName || "").includes(normArt)
        ) || results[0];
        const ms = Number(best?.trackTimeMillis || 0);
        if (ms > 0) {
          itunesDurationCache.set(key, ms);
          return ms;
        }
      }
    } catch {
    }
    itunesDurationCache.set(key, 0);
    return 0;
  };
  let latestPlayedHistoryNewestFirst = [];
  let lastPlayedHistoryFetchAt = 0;
  const parseBrtTimeMs = (hhmmss, refNowMs) => {
    if (!/^\d{2}:\d{2}:\d{2}$/.test(hhmmss)) return 0;
    const spDate = getSpDateKey(new Date(refNowMs));
    let ms = Date.parse(`${spDate}T${hhmmss}-03:00`);
    if (Number.isNaN(ms)) return 0;
    if (ms > refNowMs + 6 * 3600 * 1e3) {
      ms -= 86400 * 1e3;
    } else if (ms < refNowMs - 18 * 3600 * 1e3) {
      ms += 86400 * 1e3;
    }
    return ms;
  };
  const findProgramForTimestamp = (tsMs) => {
    if (latestPlayedHistoryNewestFirst.length > 0 && tsMs > 0) {
      for (const row of latestPlayedHistoryNewestFirst) {
        if (row.startedAtMs > 0 && row.startedAtMs <= tsMs + 15e3 && row.isProgram && row.programDisplay) {
          return row.programDisplay;
        }
      }
      const anyProg = latestPlayedHistoryNewestFirst.find((r) => r.isProgram && r.programDisplay);
      if (anyProg) return anyProg.programDisplay;
    }
    return cleanProgramName(cached.program || "") || "";
  };
  const isKnownCommercialSpotTitle = (rawTitle) => {
    const cleanedNorm = normalizeScheduleKey(rawTitle);
    if (!cleanedNorm) return true;
    if (cleanedNorm.includes("hora certa")) return true;
    for (const phrase of SPECIFIC_INTERVAL_PHRASES) {
      if (hasPhraseToken(cleanedNorm, phrase)) return true;
    }
    if (CATEGORY_INTERVAL_WORDS.includes(cleanedNorm)) return true;
    return false;
  };
  const entryMatchesNorm = (normVox, entry) => {
    if (!normVox || !entry) return false;
    if (normVox === entry.cleanFile) return true;
    if (entry.cleanFile === "bloco01" && entry.cleanFolder === "fique sabendo") {
      return normVox === "bloco01" || normVox === "fique sabendo" || normVox === "fique sabendo bloco01";
    }
    if (entry.cleanFolder.includes("hora certa") && normVox.includes("hora certa")) {
      return true;
    }
    if (entry.cleanFile.length >= 4 && (normVox.includes(entry.cleanFile) || entry.cleanFile.includes(normVox))) {
      return true;
    }
    return false;
  };
  const syncActiveScheduleMode = (now = Date.now()) => {
    const desiredMode = isSpWeekend(new Date(now)) && WEEKEND_SCHEDULE_ENTRIES.length > 0 ? "weekend" : "weekday";
    const desiredEntries = desiredMode === "weekend" ? WEEKEND_SCHEDULE_ENTRIES : WEEKDAY_SCHEDULE_ENTRIES;
    if (desiredEntries.length > 0 && (activeScheduleMode !== desiredMode || SCHEDULE_ENTRIES !== desiredEntries)) {
      activeScheduleMode = desiredMode;
      SCHEDULE_ENTRIES = desiredEntries;
      scheduleCursorIdx = -1;
      scheduleTrackStartedAt = 0;
      lastScheduleSyncedNorm = "";
      recentScheduleHistory.length = 0;
    }
  };
  const syncFromPlayedHistory = async (now, forceFetch = false) => {
    syncActiveScheduleMode(now);
    const throttleMs = cached.isInterval || scheduleCursorIdx < 0 ? 3500 : 9e3;
    if (!forceFetch && latestPlayedHistoryNewestFirst.length > 0 && now - lastPlayedHistoryFetchAt < throttleMs) {
      return latestPlayedHistoryNewestFirst;
    }
    lastPlayedHistoryFetchAt = now;
    try {
      const html = await fetchShoutcastCasthostPage("played.html?sid=1", 3500);
      if (!html) return latestPlayedHistoryNewestFirst;
      const rowRe = /<tr>\s*<td>\s*(\d{2}:\d{2}:\d{2})\s*<\/td>\s*<td>([\s\S]*?)<\/td>([\s\S]*?)<\/tr>/gi;
      const parsed = [];
      let m;
      while ((m = rowRe.exec(html)) !== null) {
        const timeStr = m[1].trim();
        const titleRaw = m[2].replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
        if (!isRealVoxhdTitle(titleRaw)) continue;
        const isCurrent = /current\s+song/i.test(m[3] || "");
        const startedAtMs = parseBrtTimeMs(timeStr, now);
        const isProg = isOfficialRadioProgram(titleRaw);
        parsed.push({
          time: timeStr,
          title: titleRaw,
          norm: normalizeScheduleKey(titleRaw),
          isProgram: isProg,
          programDisplay: isProg ? cleanProgramName(titleRaw) : "",
          startedAtMs,
          isCurrent
        });
      }
      if (parsed.length === 0) return latestPlayedHistoryNewestFirst;
      latestPlayedHistoryNewestFirst = parsed.slice(0, 15);
      const chronological = [...parsed].reverse();
      const newest = chronological[chronological.length - 1];
      if (SCHEDULE_ENTRIES.length > 0 && newest && newest.norm) {
        const total = SCHEDULE_ENTRIES.length;
        const histWindow = chronological.slice(Math.max(0, chronological.length - 6));
        const len = histWindow.length;
        let bestIdx = -1;
        let bestScore = 0;
        let tieCount = 0;
        for (let i = 0; i < total; i++) {
          if (!entryMatchesNorm(newest.norm, SCHEDULE_ENTRIES[i])) continue;
          let score = 1;
          for (let back = 1; back < len; back++) {
            const histRow = histWindow[len - 1 - back];
            const prevIdx = (i - back + total) % total;
            if (entryMatchesNorm(histRow.norm, SCHEDULE_ENTRIES[prevIdx])) {
              score += len + 2 - back;
            }
          }
          if (score > bestScore) {
            bestScore = score;
            bestIdx = i;
            tieCount = 1;
          } else if (score === bestScore) {
            tieCount++;
          }
        }
        if (bestIdx >= 0 && (tieCount === 1 || scheduleCursorIdx < 0 || bestScore >= 3)) {
          scheduleCursorIdx = bestIdx;
          scheduleTrackStartedAt = newest.startedAtMs > 0 ? newest.startedAtMs : now;
          lastScheduleSyncedNorm = newest.norm;
          recentScheduleHistory.length = 0;
          for (const hRow of chronological.slice(0, -1).slice(-6)) {
            recentScheduleHistory.push(hRow.norm);
          }
        } else if (scheduleCursorIdx >= 0 && entryMatchesNorm(newest.norm, SCHEDULE_ENTRIES[scheduleCursorIdx]) && newest.startedAtMs > 0) {
          scheduleTrackStartedAt = newest.startedAtMs;
        }
      }
      if (SCHEDULE_ENTRIES.length > 0 && scheduleCursorIdx >= 0 && scheduleTrackStartedAt > 0) {
        const spTodayMidnight = Date.parse(`${getSpDateKey(new Date(now))}T00:00:00-03:00`);
        let cursorMs = scheduleTrackStartedAt;
        const reconstructed = [...parsed];
        const total = SCHEDULE_ENTRIES.length;
        for (let step = 1; step <= 180; step++) {
          const prevIdx = (scheduleCursorIdx - step + total * 5) % total;
          const prevEntry = SCHEDULE_ENTRIES[prevIdx];
          if (!prevEntry) break;
          cursorMs -= Math.max(5, prevEntry.durationSec || 60) * 1e3;
          if (!Number.isNaN(spTodayMidnight) && cursorMs < spTodayMidnight) break;
          if (!prevEntry.isProgram || !prevEntry.programDisplay) continue;
          const existsSame = reconstructed.some(
            (r) => r.isProgram && normText(r.programDisplay) === normText(prevEntry.programDisplay) && Math.abs((r.startedAtMs || 0) - cursorMs) < 10 * 60 * 1e3
          );
          if (!existsSame) {
            const hhmmss = new Intl.DateTimeFormat("pt-BR", {
              timeZone: "America/Sao_Paulo",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hour12: false
            }).format(new Date(cursorMs));
            reconstructed.push({
              time: hhmmss,
              title: prevEntry.programDisplay,
              norm: normalizeScheduleKey(prevEntry.programDisplay),
              isProgram: true,
              programDisplay: prevEntry.programDisplay,
              startedAtMs: cursorMs,
              isCurrent: false
            });
          }
        }
        reconstructed.sort((a, b) => (b.startedAtMs || 0) - (a.startedAtMs || 0));
        latestPlayedHistoryNewestFirst = reconstructed.slice(0, 40);
      }
      if (newest && !newest.isProgram) {
        let blockStartIdx = chronological.length - 1;
        while (blockStartIdx > 0 && !chronological[blockStartIdx - 1].isProgram) {
          blockStartIdx--;
        }
        const blockStartMs = chronological[blockStartIdx]?.startedAtMs || 0;
        if (blockStartMs > 0 && blockStartMs <= now + 5e3) {
          intervalStartedAt = blockStartMs;
          intervalVoxhdRaw = newest.title;
        }
      }
      let updatedDaily = false;
      const fallbackProg = latestPlayedHistoryNewestFirst.find((r) => r.isProgram && r.programDisplay)?.programDisplay || cleanProgramName(cached.program || "");
      for (const row of chronological) {
        const named = resolveMpbTrackMeta(row.title);
        if (named && isValidServerSong(named.artist, named.song)) {
          const already = dailyStore.songs.some(
            (s) => s.cantor.toLowerCase() === named.artist.toLowerCase() && s.musica.toLowerCase() === named.song.toLowerCase() && Math.abs((s.ts || 0) - (row.startedAtMs || now)) < 15 * 60 * 1e3
          );
          if (!already) {
            const tsUse = row.startedAtMs > 0 ? row.startedAtMs : now;
            dailyStore.songs.unshift({
              id: `srv_hist_${tsUse}_${Math.random().toString(36).slice(2, 6)}`,
              cantor: named.artist,
              musica: named.song,
              hora: getSpTimeHHMM(new Date(tsUse)),
              programa: named.program || fallbackProg || "MPB",
              ts: tsUse
            });
            updatedDaily = true;
          }
        }
      }
      if (dailyStore.songs.length > 250) {
        dailyStore.songs.length = 250;
      }
      for (const s of dailyStore.songs) {
        if (!s.programa) {
          const matchedProg = findProgramForTimestamp(s.ts) || fallbackProg;
          if (matchedProg) {
            s.programa = matchedProg;
            updatedDaily = true;
          }
        }
      }
      if (updatedDaily) {
        dailyStore.songs.sort((a, b) => (b.ts || 0) - (a.ts || 0));
        void saveServerDailyStore();
      }
    } catch {
    }
    return latestPlayedHistoryNewestFirst;
  };
  const syncScheduleCursor = (voxhdRaw, now) => {
    syncActiveScheduleMode(now);
    if (SCHEDULE_ENTRIES.length === 0 || !isRealVoxhdTitle(voxhdRaw)) return;
    const normVox = normalizeScheduleKey(voxhdRaw);
    if (!normVox) return;
    const latestPlayed = latestPlayedHistoryNewestFirst[0];
    const playedStartMs = latestPlayed && latestPlayed.norm === normVox && latestPlayed.startedAtMs > 0 && latestPlayed.startedAtMs <= now + 5e3 ? latestPlayed.startedAtMs : now;
    if (normVox === lastScheduleSyncedNorm) {
      if (playedStartMs !== now && scheduleTrackStartedAt !== playedStartMs) {
        scheduleTrackStartedAt = playedStartMs;
      }
      return;
    }
    if (lastScheduleSyncedNorm) {
      recentScheduleHistory.push(lastScheduleSyncedNorm);
      if (recentScheduleHistory.length > 6) recentScheduleHistory.shift();
    }
    lastScheduleSyncedNorm = normVox;
    const total = SCHEDULE_ENTRIES.length;
    if (scheduleCursorIdx >= 0) {
      for (let off = 1; off <= 15; off++) {
        const candIdx = (scheduleCursorIdx + off) % total;
        if (entryMatchesNorm(normVox, SCHEDULE_ENTRIES[candIdx])) {
          scheduleCursorIdx = candIdx;
          scheduleTrackStartedAt = playedStartMs;
          return;
        }
      }
    }
    const candidates = [];
    for (let i = 0; i < total; i++) {
      if (entryMatchesNorm(normVox, SCHEDULE_ENTRIES[i])) {
        candidates.push(i);
      }
    }
    if (candidates.length === 1) {
      scheduleCursorIdx = candidates[0];
      scheduleTrackStartedAt = playedStartMs;
      return;
    }
    if (candidates.length > 1) {
      if (recentScheduleHistory.length > 0) {
        let bestIdx = -1;
        let bestScore = 0;
        let tieCount = 0;
        for (const cand of candidates) {
          let score = 0;
          for (let h = 1; h <= recentScheduleHistory.length; h++) {
            const histNorm = recentScheduleHistory[recentScheduleHistory.length - h];
            const prevIdx = (cand - h + total) % total;
            if (entryMatchesNorm(histNorm, SCHEDULE_ENTRIES[prevIdx])) {
              score += recentScheduleHistory.length + 1 - h;
            }
          }
          if (score > bestScore) {
            bestScore = score;
            bestIdx = cand;
            tieCount = 1;
          } else if (score > 0 && score === bestScore) {
            tieCount++;
          }
        }
        if (bestScore > 0 && tieCount === 1 && bestIdx >= 0) {
          scheduleCursorIdx = bestIdx;
          scheduleTrackStartedAt = playedStartMs;
          return;
        }
      }
      if (scheduleCursorIdx >= 0) {
        let closest = candidates[0];
        let minDist = total + 1;
        for (const cand of candidates) {
          const dist = (cand - scheduleCursorIdx + total) % total;
          if (dist > 0 && dist < minDist) {
            minDist = dist;
            closest = cand;
          }
        }
        scheduleCursorIdx = closest;
        scheduleTrackStartedAt = playedStartMs;
        return;
      }
      scheduleCursorIdx = -1;
    }
  };
  const getScheduleBreakProjection = (now) => {
    const total = SCHEDULE_ENTRIES.length;
    if (total === 0 || scheduleCursorIdx < 0) {
      return { exactEndAt: 0, nextProgram: "", position: 0 };
    }
    const cur = SCHEDULE_ENTRIES[scheduleCursorIdx];
    if (cur.isProgram) {
      return { exactEndAt: 0, nextProgram: cur.programDisplay, position: cur.num };
    }
    const elapsedCurrentMs = Math.max(0, now - scheduleTrackStartedAt);
    let remainingMs = Math.max(0, cur.durationSec * 1e3 - elapsedCurrentMs);
    let nextProgram = "";
    for (let step = 1; step < total; step++) {
      const nextEntry = SCHEDULE_ENTRIES[(scheduleCursorIdx + step) % total];
      if (nextEntry.isProgram) {
        nextProgram = nextEntry.programDisplay;
        break;
      }
      remainingMs += nextEntry.durationSec * 1e3;
    }
    return {
      exactEndAt: now + remainingMs,
      nextProgram,
      position: cur.num
    };
  };
  const OFFICIAL_PROGRAM_ORDER = [
    "Diante do Altar",
    "Gospel Retr\xF4",
    "Sertanejo Classe A",
    "Ba\xFA Sertanejo",
    "Retr\xF4 Hits",
    "Jornal Rep\xF3rter Brasil News",
    "Cidade Love",
    "Music Pop",
    "Nitro Music",
    "Pop Play",
    "Vibe Mix",
    "Top Play",
    "80s Pop",
    "Pop"
  ];
  const WEEKEND_PROGRAM_ORDER = [
    "Adora\xE7\xE3o Sertaneja",
    "Arena Sertaneja",
    "Mais Brasil",
    "Ba\xFA Sertanejo",
    "Caldeir\xE3o Musical",
    "Cavalo V\xE9io",
    "Dance Revolution",
    "Esta\xE7\xE3o do Forr\xF3",
    "Esta\xE7\xE3o Louvor",
    "Review Gospel",
    "Love Music",
    "Macho V\xE9i",
    "Love Songs",
    "Pop Play",
    "Pop Show",
    "Sabad\xE3o VIP",
    "The Music Off Time",
    "MPB"
  ];
  const getNextDifferentProgramInfo = (now, currentOrRecentProg) => {
    syncActiveScheduleMode(now);
    const recentHistProg = latestPlayedHistoryNewestFirst.find((r) => r.isProgram && r.programDisplay)?.programDisplay || "";
    let refProg = cleanProgramName(currentOrRecentProg || recentHistProg || "");
    const total = SCHEDULE_ENTRIES.length;
    if (!refProg && total > 0 && scheduleCursorIdx >= 0) {
      for (let back = 0; back < Math.min(25, total); back++) {
        const prevEntry = SCHEDULE_ENTRIES[(scheduleCursorIdx - back + total) % total];
        if (prevEntry && prevEntry.isProgram && prevEntry.programDisplay) {
          refProg = prevEntry.programDisplay;
          break;
        }
      }
    }
    const excludeKey = normText(refProg);
    if (total > 0 && scheduleCursorIdx >= 0) {
      const cur = SCHEDULE_ENTRIES[scheduleCursorIdx];
      const curBaseMs = scheduleTrackStartedAt > 0 ? scheduleTrackStartedAt : now;
      const elapsedCurrentMs = Math.max(0, now - curBaseMs);
      let remainingMs = Math.max(0, cur.durationSec * 1e3 - elapsedCurrentMs);
      for (let step = 1; step < total; step++) {
        const entry = SCHEDULE_ENTRIES[(scheduleCursorIdx + step) % total];
        if (entry.isProgram && entry.programDisplay) {
          const entryKey = normText(entry.programDisplay);
          if (!excludeKey || entryKey !== excludeKey) {
            const startsAtMs = now + remainingMs;
            return {
              nextDifferentProgram: entry.programDisplay,
              startsAtMs,
              startTimeHHMM: getSpTimeHHMM(new Date(startsAtMs))
            };
          }
        }
        remainingMs += entry.durationSec * 1e3;
      }
    }
    if (refProg) {
      const activeOrder = activeScheduleMode === "weekend" ? WEEKEND_PROGRAM_ORDER : OFFICIAL_PROGRAM_ORDER;
      const idx = activeOrder.findIndex((p) => normText(p) === excludeKey);
      if (idx >= 0) {
        const nextProg = activeOrder[(idx + 1) % activeOrder.length];
        return { nextDifferentProgram: nextProg, startsAtMs: 0, startTimeHHMM: "" };
      }
    }
    return { nextDifferentProgram: "", startsAtMs: 0, startTimeHHMM: "" };
  };
  let latestVoxhdStreamInfo = {
    streamStatus: "",
    bitrate: "",
    sampleRate: "",
    listeners: "",
    listenerPeak: "",
    avgPlayTime: "",
    streamName: "",
    streamGenre: ""
  };
  const fetchVoxhdRawTitle = async () => {
    const [playedHtml, idxHtml] = await Promise.all([
      fetchShoutcastCasthostPage("played.html?sid=1", 3500),
      fetchShoutcastCasthostPage("index.html?sid=1", 3500)
    ]);
    const currentFromPlayed = extractCurrentSongFromPlayedHtml(playedHtml);
    if (idxHtml) {
      const decodeField = (re) => {
        const m = idxHtml.match(re);
        return m ? m[1].replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim() : "";
      };
      const statusStr = decodeField(/Stream Status:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i);
      const bitM = statusStr.match(/(\d+\s*kbps)/i);
      const khzM = statusStr.match(/(\d+(?:\.\d+)?\s*kHz)/i);
      const listM = statusStr.match(/with\s+(\d+)\s+listeners?/i);
      latestVoxhdStreamInfo = {
        streamStatus: statusStr || latestVoxhdStreamInfo.streamStatus,
        bitrate: bitM ? bitM[1] : latestVoxhdStreamInfo.bitrate,
        sampleRate: khzM ? khzM[1] : latestVoxhdStreamInfo.sampleRate,
        listeners: listM ? listM[1] : latestVoxhdStreamInfo.listeners,
        listenerPeak: decodeField(/Listener Peak:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i) || latestVoxhdStreamInfo.listenerPeak,
        avgPlayTime: decodeField(/Avg\.\s*Play Time:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i) || latestVoxhdStreamInfo.avgPlayTime,
        streamName: decodeField(/Stream Name:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i) || latestVoxhdStreamInfo.streamName,
        streamGenre: decodeField(/Stream Genre\(s\):\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i) || latestVoxhdStreamInfo.streamGenre
      };
      if (isRealVoxhdTitle(currentFromPlayed)) {
        return currentFromPlayed;
      }
      const playingNow = decodeField(/Playing Now:\s*<\/td>\s*<td>\s*<b>([\s\S]*?)<\/b>/i);
      if (isRealVoxhdTitle(playingNow)) {
        return playingNow;
      }
    } else if (isRealVoxhdTitle(currentFromPlayed)) {
      return currentFromPlayed;
    }
    const sText = await fetchShoutcastCasthostPage("7.html", 3500);
    if (sText) {
      const parts = sText.split(",");
      if (parts.length >= 7 && parts[6]) {
        const cleaned7 = parts.slice(6).join(",").replace(/<[^>]*>/g, "").trim();
        if (isRealVoxhdTitle(cleaned7)) {
          return cleaned7;
        }
      }
    }
    return "";
  };
  const getFreshVoxhdTitle = async (maxAgeMs = 1200) => {
    const now = Date.now();
    if (lastVoxhdCache.raw && now - lastVoxhdCache.ts < maxAgeMs) {
      return lastVoxhdCache.raw;
    }
    const fresh = await fetchVoxhdRawTitle();
    if (fresh) {
      lastVoxhdCache = { raw: fresh, ts: Date.now() };
      return fresh;
    }
    return lastVoxhdCache.raw || "";
  };
  const applyVoxhdLiveState = (voxhdRaw, now) => {
    if (!isRealVoxhdTitle(voxhdRaw)) {
      return { known: false, isProgram: false, justReturned: false };
    }
    syncScheduleCursor(voxhdRaw, now);
    const activePlayedRow = latestPlayedHistoryNewestFirst[0];
    const isDynamicPlayedProgram = Boolean(
      activePlayedRow && activePlayedRow.isProgram && normalizeScheduleKey(voxhdRaw) === activePlayedRow.norm
    );
    if (!isOfficialRadioProgram(voxhdRaw)) {
      if (!intervalStartedAt) {
        intervalStartedAt = now;
        intervalVoxhdRaw = voxhdRaw;
      }
      pendingCandidate = null;
      const proj = getScheduleBreakProjection(now);
      const diffProj2 = getNextDifferentProgramInfo(now, "");
      const estimatedEndAt = proj.exactEndAt > 0 ? proj.exactEndAt : intervalStartedAt + estimatedBreakDurationMs;
      missCount = 0;
      cached = {
        artist: "",
        song: "",
        program: "",
        nextProgram: proj.nextProgram,
        nextDifferentProgram: diffProj2.nextDifferentProgram,
        nextDifferentProgramStartsAt: diffProj2.startsAtMs,
        nextDifferentProgramTime: diffProj2.startTimeHHMM,
        voxhdRaw,
        schedulePosition: proj.position,
        isMusic: false,
        isInterval: true,
        intervalStartedAt,
        estimatedEndAt,
        returnedFromIntervalAt: 0,
        timestamp: now
      };
      return { known: true, isProgram: false, justReturned: false };
    }
    const cleanProg = cleanProgramName(voxhdRaw);
    const mpbMeta = resolveMpbTrackMeta(voxhdRaw);
    const diffProj = getNextDifferentProgramInfo(now, cleanProg);
    const wasInInterval = cached.isInterval;
    const posNow = scheduleCursorIdx >= 0 && SCHEDULE_ENTRIES[scheduleCursorIdx] ? SCHEDULE_ENTRIES[scheduleCursorIdx].num : 0;
    if (mpbMeta) {
      intervalStartedAt = 0;
      intervalVoxhdRaw = "";
      cached = {
        artist: mpbMeta.artist,
        song: mpbMeta.song,
        program: mpbMeta.program,
        nextProgram: mpbMeta.program,
        nextDifferentProgram: diffProj.nextDifferentProgram,
        nextDifferentProgramStartsAt: diffProj.startsAtMs,
        nextDifferentProgramTime: diffProj.startTimeHHMM,
        voxhdRaw,
        schedulePosition: posNow,
        isMusic: true,
        isInterval: false,
        intervalStartedAt: 0,
        estimatedEndAt: 0,
        returnedFromIntervalAt: wasInInterval ? now : cached.returnedFromIntervalAt,
        timestamp: now
      };
      recordServerDailySong(mpbMeta.artist, mpbMeta.song, mpbMeta.program);
      return { known: true, isProgram: true, justReturned: wasInInterval };
    }
    if (wasInInterval) {
      if (intervalStartedAt > 0) {
        const observed = now - intervalStartedAt;
        if (observed >= 2e4 && observed <= 9e5) {
          estimatedBreakDurationMs = Math.round(estimatedBreakDurationMs * 0.4 + observed * 0.6);
        }
      }
      intervalStartedAt = 0;
      intervalVoxhdRaw = "";
      cached = {
        artist: "",
        song: "",
        program: cleanProg,
        nextProgram: cleanProg,
        nextDifferentProgram: diffProj.nextDifferentProgram,
        nextDifferentProgramStartsAt: diffProj.startsAtMs,
        nextDifferentProgramTime: diffProj.startTimeHHMM,
        voxhdRaw,
        schedulePosition: posNow,
        isMusic: false,
        isInterval: false,
        intervalStartedAt: 0,
        estimatedEndAt: 0,
        returnedFromIntervalAt: now,
        timestamp: now
      };
      return { known: true, isProgram: true, justReturned: true };
    }
    cached = {
      ...cached,
      program: cleanProg,
      nextProgram: cleanProg,
      nextDifferentProgram: diffProj.nextDifferentProgram,
      nextDifferentProgramStartsAt: diffProj.startsAtMs,
      nextDifferentProgramTime: diffProj.startTimeHHMM,
      voxhdRaw,
      schedulePosition: posNow,
      isInterval: false
    };
    return { known: true, isProgram: true, justReturned: false };
  };
  const scheduleNextRecognition = (customDelayMs) => {
    if (serverClosed) return;
    if (adaptiveTimer) {
      clearTimeout(adaptiveTimer);
      adaptiveTimer = null;
    }
    const delayMs = typeof customDelayMs === "number" ? customDelayMs : cached.isInterval ? 1500 : 8500;
    adaptiveTimer = setTimeout(runRecognition, delayMs);
  };
  let hasServerFfmpeg = null;
  const checkHasServerFfmpeg = async () => {
    if (hasServerFfmpeg !== null) return hasServerFfmpeg;
    try {
      const fs = await import("fs");
      hasServerFfmpeg = fs.existsSync("/usr/bin/ffmpeg");
    } catch {
      hasServerFfmpeg = false;
    }
    return hasServerFfmpeg;
  };
  const runRecognition = async () => {
    if (isChecking || serverClosed) return;
    isChecking = true;
    let nextDelayOverride;
    try {
      const { exec } = await import("child_process");
      const fs = await import("fs");
      await syncFromPlayedHistory(Date.now(), scheduleCursorIdx < 0);
      const voxhdBefore = await getFreshVoxhdTitle(900);
      const liveCheck = applyVoxhdLiveState(voxhdBefore, Date.now());
      if (liveCheck.known && !liveCheck.isProgram) {
        return;
      }
      if (!await checkHasServerFfmpeg()) {
        return;
      }
      if (liveCheck.justReturned) {
        await new Promise((resolve) => setTimeout(resolve, 2200));
      }
      const sampleSec = dailyStore.songs.length === 0 ? 5 : 7;
      const execTimeoutMs = 13e3;
      const success = await new Promise((resolve) => {
        exec(
          `/usr/bin/ffmpeg -nostdin -y -t ${sampleSec} -i "https://stm3.painelaudiocast.com.br:7626/stream//" -vn -ar 16000 -ac 1 -f s16le /tmp/current_radio_sample.raw`,
          { timeout: execTimeoutMs },
          (err) => {
            if (err) resolve(false);
            else resolve(true);
          }
        );
      });
      const voxhdAfter = await getFreshVoxhdTitle(900);
      const afterCheck = applyVoxhdLiveState(voxhdAfter, Date.now());
      if (afterCheck.known && !afterCheck.isProgram) {
        return;
      }
      if (success && fs.existsSync("/tmp/current_radio_sample.raw")) {
        const rawBuf = fs.readFileSync("/tmp/current_radio_sample.raw");
        if (rawBuf.length > 16e3) {
          try {
            const { Shazam, s16LEToSamplesArray } = await import("shazam-api");
            if (!shazamInstance) {
              shazamInstance = new Shazam();
            }
            const samples = s16LEToSamplesArray(rawBuf);
            const res = await shazamInstance.fullRecognizeSong(samples);
            const voxhdFinal = await getFreshVoxhdTitle(900);
            const finalCheck = applyVoxhdLiveState(voxhdFinal, Date.now());
            if (finalCheck.known && !finalCheck.isProgram) {
              return;
            }
            if (res && res.track && res.track.title && res.track.subtitle) {
              const recArtist = sanitizeMusicLabel(res.track.subtitle);
              const recSong = sanitizeMusicLabel(res.track.title);
              missCount = 0;
              if (isBreakBedTrack(recArtist, recSong, voxhdFinal) || !isValidServerSong(recArtist, recSong)) {
                pendingCandidate = null;
                if (voxhdFinal && !isOfficialRadioProgram(voxhdFinal)) {
                  const now = Date.now();
                  if (!intervalStartedAt) {
                    intervalStartedAt = now;
                    intervalVoxhdRaw = voxhdFinal || "";
                  }
                  const proj = getScheduleBreakProjection(now);
                  const diffProj = getNextDifferentProgramInfo(now, "");
                  const estimatedEndAt = proj.exactEndAt > 0 ? proj.exactEndAt : intervalStartedAt + estimatedBreakDurationMs;
                  cached = {
                    artist: "",
                    song: "",
                    program: "",
                    nextProgram: proj.nextProgram,
                    nextDifferentProgram: diffProj.nextDifferentProgram,
                    nextDifferentProgramStartsAt: diffProj.startsAtMs,
                    nextDifferentProgramTime: diffProj.startTimeHHMM,
                    voxhdRaw: voxhdFinal || cached.voxhdRaw,
                    schedulePosition: proj.position,
                    isMusic: false,
                    isInterval: true,
                    intervalStartedAt,
                    estimatedEndAt,
                    returnedFromIntervalAt: 0,
                    timestamp: now
                  };
                } else {
                  cached.timestamp = Date.now();
                }
              } else {
                const now = Date.now();
                const candKey = `${normText(recArtist)}::${normText(recSong)}`;
                const currentKey = cached.isMusic && cached.artist && cached.song ? `${normText(cached.artist)}::${normText(cached.song)}` : "";
                const itunesDurMs = await checkItunesTrackDurationMs(recArtist, recSong);
                if (itunesDurMs > 0 && itunesDurMs < 115e3) {
                  pendingCandidate = null;
                  cached.timestamp = now;
                  return;
                }
                if (candKey !== currentKey && dailyStore.songs.length > 0) {
                  if (!pendingCandidate || pendingCandidate.key !== candKey) {
                    pendingCandidate = {
                      key: candKey,
                      artist: recArtist,
                      song: recSong,
                      firstSeenAt: now,
                      hits: 1
                    };
                    nextDelayOverride = 5500;
                    cached.timestamp = now;
                    return;
                  }
                  pendingCandidate.hits += 1;
                  if (pendingCandidate.hits < 2 || now - pendingCandidate.firstSeenAt < 1e4) {
                    nextDelayOverride = 5500;
                    cached.timestamp = now;
                    return;
                  }
                }
                pendingCandidate = null;
                const wasInInterval = cached.isInterval;
                if (wasInInterval && intervalStartedAt > 0) {
                  const observed = now - intervalStartedAt;
                  if (observed >= 2e4 && observed <= 9e5) {
                    estimatedBreakDurationMs = Math.round(estimatedBreakDurationMs * 0.4 + observed * 0.6);
                  }
                }
                intervalStartedAt = 0;
                intervalVoxhdRaw = "";
                const cleanProgNow = cleanProgramName(voxhdFinal || cached.program);
                const diffProj = getNextDifferentProgramInfo(now, cleanProgNow);
                cached = {
                  artist: recArtist,
                  song: recSong,
                  program: cleanProgNow,
                  nextProgram: cleanProgNow,
                  nextDifferentProgram: diffProj.nextDifferentProgram,
                  nextDifferentProgramStartsAt: diffProj.startsAtMs,
                  nextDifferentProgramTime: diffProj.startTimeHHMM,
                  voxhdRaw: voxhdFinal || cached.voxhdRaw,
                  schedulePosition: cached.schedulePosition,
                  isMusic: true,
                  isInterval: false,
                  intervalStartedAt: 0,
                  estimatedEndAt: 0,
                  returnedFromIntervalAt: wasInInterval ? now : cached.returnedFromIntervalAt,
                  timestamp: now
                };
                if (!isBreakBedTrack(recArtist, recSong, "") && isValidServerSong(recArtist, recSong)) {
                  recordServerDailySong(recArtist, recSong, cleanProgNow);
                }
              }
            } else {
              missCount++;
              pendingCandidate = null;
              const now = Date.now();
              const mpbFallback = resolveMpbTrackMeta(voxhdFinal);
              if (mpbFallback) {
                intervalStartedAt = 0;
                intervalVoxhdRaw = "";
                const diffProj = getNextDifferentProgramInfo(now, "MPB");
                cached = {
                  artist: mpbFallback.artist,
                  song: mpbFallback.song,
                  program: "MPB",
                  nextProgram: "MPB",
                  nextDifferentProgram: diffProj.nextDifferentProgram,
                  nextDifferentProgramStartsAt: diffProj.startsAtMs,
                  nextDifferentProgramTime: diffProj.startTimeHHMM,
                  voxhdRaw: voxhdFinal,
                  schedulePosition: cached.schedulePosition,
                  isMusic: true,
                  isInterval: false,
                  intervalStartedAt: 0,
                  estimatedEndAt: 0,
                  returnedFromIntervalAt: cached.returnedFromIntervalAt,
                  timestamp: now
                };
                recordServerDailySong(mpbFallback.artist, mpbFallback.song, "MPB");
              } else if (finalCheck.known && finalCheck.isProgram) {
                intervalStartedAt = 0;
                intervalVoxhdRaw = "";
                const cleanProgNow = cleanProgramName(voxhdFinal);
                const diffProj = getNextDifferentProgramInfo(now, cleanProgNow);
                const keepRecentMusic = Boolean(cached.isMusic && cached.artist && cached.song && isValidServerSong(cached.artist, cached.song) && missCount <= 3);
                cached = {
                  artist: keepRecentMusic ? cached.artist : "",
                  song: keepRecentMusic ? cached.song : "",
                  program: cleanProgNow,
                  nextProgram: cleanProgNow,
                  nextDifferentProgram: diffProj.nextDifferentProgram,
                  nextDifferentProgramStartsAt: diffProj.startsAtMs,
                  nextDifferentProgramTime: diffProj.startTimeHHMM,
                  voxhdRaw: voxhdFinal,
                  schedulePosition: cached.schedulePosition,
                  isMusic: keepRecentMusic,
                  isInterval: false,
                  intervalStartedAt: 0,
                  estimatedEndAt: 0,
                  returnedFromIntervalAt: cached.returnedFromIntervalAt,
                  timestamp: now
                };
                if (finalCheck.justReturned || !keepRecentMusic) {
                  nextDelayOverride = 3e3;
                }
              } else if (cached.isInterval && missCount < 2) {
                cached.timestamp = now;
              } else if (missCount >= 4 || !cached.isMusic && !cached.isInterval) {
                intervalStartedAt = 0;
                intervalVoxhdRaw = "";
                const cleanProgNow = cleanProgramName(voxhdFinal || "");
                const diffProj = getNextDifferentProgramInfo(now, cleanProgNow);
                cached = {
                  artist: "",
                  song: "",
                  program: cleanProgNow,
                  nextProgram: cleanProgNow,
                  nextDifferentProgram: diffProj.nextDifferentProgram,
                  nextDifferentProgramStartsAt: diffProj.startsAtMs,
                  nextDifferentProgramTime: diffProj.startTimeHHMM,
                  voxhdRaw: voxhdFinal || "",
                  schedulePosition: cached.schedulePosition,
                  isMusic: false,
                  isInterval: false,
                  intervalStartedAt: 0,
                  estimatedEndAt: 0,
                  returnedFromIntervalAt: 0,
                  timestamp: now
                };
              } else {
                cached.timestamp = now;
              }
            }
          } catch {
            missCount++;
            cached.timestamp = Date.now();
          }
        }
      }
    } catch {
    } finally {
      isChecking = false;
      scheduleNextRecognition(nextDelayOverride);
    }
  };
  const isServerless = Boolean(opts?.isServerless);
  const middlewares = serverOrMiddlewares?.middlewares || serverOrMiddlewares;
  serverClosed = isServerless;
  if (!isServerless) {
    const bootTimer = setTimeout(runRecognition, 50);
    serverOrMiddlewares?.httpServer?.once("close", () => {
      serverClosed = true;
      clearTimeout(bootTimer);
      if (adaptiveTimer) {
        clearTimeout(adaptiveTimer);
        adaptiveTimer = null;
      }
    });
  }
  middlewares.use(async (req, res, next) => {
    if (req.url && req.url.startsWith("/api/radio/now-playing")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      if (!scheduleLoadBaseOrigin && req.headers?.host) {
        const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
        scheduleLoadBaseOrigin = `${proto}://${req.headers.host}`;
      }
      if (SCHEDULE_ENTRIES.length === 0 && scheduleLoadBaseOrigin) {
        await loadScheduleEntries(scheduleLoadBaseOrigin);
      }
      if (dailyStore.songs.length === 0) {
        await loadServerDailyStore();
      }
      const ffmpegAvail = await checkHasServerFfmpeg();
      const now = Date.now();
      await syncFromPlayedHistory(now, scheduleCursorIdx < 0);
      const liveVoxhd = await getFreshVoxhdTitle(1200);
      const transition = applyVoxhdLiveState(liveVoxhd, now);
      if (!isServerless && ffmpegAvail) {
        if (transition.justReturned && !isChecking) {
          scheduleNextRecognition(1800);
        } else {
          const staleThreshold = cached.isInterval ? 5e3 : 11e3;
          if (now - cached.timestamp >= staleThreshold && !isChecking) {
            runRecognition();
          }
        }
      }
      const remainingMs = cached.isInterval && cached.estimatedEndAt > now ? Math.max(0, cached.estimatedEndAt - now) : 0;
      const curEntry = scheduleCursorIdx >= 0 && SCHEDULE_ENTRIES[scheduleCursorIdx] ? SCHEDULE_ENTRIES[scheduleCursorIdx] : null;
      const trackStartedAt = curEntry && scheduleTrackStartedAt > 0 ? scheduleTrackStartedAt : 0;
      const trackDurationMs = curEntry ? curEntry.durationSec * 1e3 : 0;
      const trackExpectedEndAt = trackStartedAt > 0 && trackDurationMs > 0 ? trackStartedAt + trackDurationMs : 0;
      let programEndsAt = 0;
      if (!cached.isInterval && curEntry && curEntry.isProgram && scheduleTrackStartedAt > 0 && SCHEDULE_ENTRIES.length > 0) {
        let msUntilCommercial = Math.max(0, trackExpectedEndAt - now);
        for (let step = 1; step < SCHEDULE_ENTRIES.length; step++) {
          const nextE = SCHEDULE_ENTRIES[(scheduleCursorIdx + step) % SCHEDULE_ENTRIES.length];
          if (!nextE.isProgram) break;
          msUntilCommercial += nextE.durationSec * 1e3;
        }
        programEndsAt = now + msUntilCommercial;
      }
      const playedHistorySummary = latestPlayedHistoryNewestFirst.slice(0, 24).map((row) => ({
        time: row.time,
        label: row.isProgram ? row.programDisplay : cleanProgramName(row.title),
        type: row.isProgram ? "program" : "interval",
        program: row.programDisplay,
        startedAtMs: row.startedAtMs,
        isCurrent: row.isCurrent
      }));
      const diffProjNow = getNextDifferentProgramInfo(now, cached.program || "");
      res.end(JSON.stringify({
        ...cached,
        nextDifferentProgram: diffProjNow.nextDifferentProgram || cached.nextDifferentProgram || "",
        nextDifferentProgramStartsAt: diffProjNow.startsAtMs || cached.nextDifferentProgramStartsAt || 0,
        nextDifferentProgramTime: diffProjNow.startTimeHHMM || cached.nextDifferentProgramTime || "",
        streamInfo: latestVoxhdStreamInfo,
        remainingMs,
        serverTime: now,
        trackStartedAt,
        trackDurationMs,
        trackExpectedEndAt,
        programEndsAt,
        blockType: cached.isInterval ? "commercial" : "program",
        playedHistory: playedHistorySummary,
        serverlessNoFfmpeg: !ffmpegAvail
      }));
      return;
    }
    if (req.url && req.url.startsWith("/api/radio/recognize-pcm") && req.method === "POST") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
        let rawBuf;
        if (Buffer.isBuffer(req.body)) {
          rawBuf = req.body;
        } else if (req.body instanceof Uint8Array) {
          rawBuf = Buffer.from(req.body);
        } else {
          const chunks = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          rawBuf = Buffer.concat(chunks);
        }
        if (rawBuf.length < 16e3) {
          res.end(JSON.stringify({ recognized: false }));
          return;
        }
        const { Shazam, s16LEToSamplesArray } = await import("shazam-api");
        if (!shazamInstance) shazamInstance = new Shazam();
        const samples = s16LEToSamplesArray(rawBuf);
        const result = await shazamInstance.fullRecognizeSong(samples);
        if (result?.track?.title && result?.track?.subtitle) {
          const recArtist = sanitizeMusicLabel(result.track.subtitle);
          const recSong = sanitizeMusicLabel(result.track.title);
          const voxhdNow = await getFreshVoxhdTitle(1200);
          if (!isBreakBedTrack(recArtist, recSong, voxhdNow) && isValidServerSong(recArtist, recSong)) {
            const durMs = await checkItunesTrackDurationMs(recArtist, recSong);
            if (durMs === 0 || durMs >= 115e3) {
              const progNow = cleanProgramName(voxhdNow || cached.program || "") || "Brasil L\xEDder FM";
              if (dailyStore.songs.length === 0) await loadServerDailyStore();
              recordServerDailySong(recArtist, recSong, progNow);
              cached = {
                ...cached,
                artist: recArtist,
                song: recSong,
                program: progNow,
                isMusic: true,
                isInterval: false,
                timestamp: Date.now()
              };
              res.end(JSON.stringify({ recognized: true, artist: recArtist, song: recSong, program: progNow, songs: ensureDailyStoreFresh().songs }));
              return;
            }
          }
        }
      } catch {
      }
      res.end(JSON.stringify({ recognized: false }));
      return;
    }
    if (req.url && req.url.startsWith("/api/radio/daily-songs")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      if (dailyStore.songs.length === 0) {
        await loadServerDailyStore();
      }
      await syncFromPlayedHistory(Date.now(), latestPlayedHistoryNewestFirst.length === 0);
      const store = ensureDailyStoreFresh();
      const enrichedSongs = store.songs.map((s) => ({
        ...s,
        programa: s.programa ? cleanProgramName(s.programa) : findProgramForTimestamp(s.ts) || cleanProgramName(cached.program || "") || ""
      }));
      res.end(JSON.stringify({ ...store, songs: enrichedSongs }));
      return;
    }
    next();
  });
}
function registerTeamCrestResolver(middlewares) {
  const crestCache = /* @__PURE__ */ new Map();
  middlewares.use(async (req, res, next) => {
    if (req.url && req.url.startsWith("/api/team-crest")) {
      const urlObj = new URL(req.url, "http://localhost");
      const rawTeam = (urlObj.searchParams.get("team") || "").trim();
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      if (!rawTeam) {
        res.end(JSON.stringify({ logoUrl: "" }));
        return;
      }
      let normalized = rawTeam.toLowerCase();
      if (normalized === "clube de corridas") normalized = "racing club";
      if (crestCache.has(normalized)) {
        res.end(JSON.stringify({ logoUrl: crestCache.get(normalized) }));
        return;
      }
      try {
        const toSlug = (str) => {
          return str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+f\.?c\.?$/i, "").replace(/\s+e\.?c\.?$/i, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        };
        const strippedYouth = rawTeam.replace(/\s*(sub[-\s]?\d+|u[-\s]?\d+|feminino|fem\b|women|femenino)/gi, "").replace(/-(mg|sp|rj|rs|pr|ba|pe|ce|sc|go)$/i, "").replace(/\s+f\.?c\.?$/i, "").replace(/\s+e\.?c\.?$/i, "").trim();
        const candidates = [
          toSlug(rawTeam),
          toSlug(strippedYouth),
          toSlug(rawTeam.replace(/-(mg|sp|rj|rs|pr|ba|pe|ce|sc|go)$/i, "")),
          toSlug(rawTeam.replace(/^(esporte clube|clube atletico|associacao atletica|gremio recreativo)\s+/i, ""))
        ];
        let foundLogo = "";
        const countryCodes = {
          "hong kong": "hkg",
          "hongkong": "hkg",
          "uzbequistao": "uzb",
          "uzbekistan": "uzb",
          "croacia": "cro",
          "croatia": "cro",
          "hungria": "hun",
          "hungary": "hun",
          "japao": "jpn",
          "japan": "jpn",
          "albania": "alb",
          "lituania": "ltu",
          "lithuania": "ltu",
          "brasil": "bra",
          "brazil": "bra",
          "argentina": "arg",
          "portugal": "por",
          "espanha": "esp",
          "spain": "esp",
          "alemanha": "ger",
          "germany": "ger",
          "franca": "fra",
          "france": "fra",
          "italia": "ita",
          "italy": "ita",
          "inglaterra": "eng",
          "england": "eng",
          "holanda": "ned",
          "netherlands": "ned",
          "uruguai": "uru",
          "uruguay": "uru",
          "colombia": "col",
          "chile": "chi",
          "equador": "ecu",
          "ecuador": "ecu",
          "estados unidos": "usa",
          "usa": "usa",
          "mexico": "mex",
          "marrocos": "mar",
          "morocco": "mar",
          "indonesia": "ina",
          "bangladesh": "ban",
          "vietnam": "vie",
          "vietna": "vie",
          "tailandia": "tha",
          "thailand": "tha",
          "malasia": "mas",
          "malaysia": "mas",
          "cingapura": "sin",
          "singapura": "sin",
          "singapore": "sin",
          "filipinas": "phi",
          "philippines": "phi",
          "camboja": "cam",
          "cambodia": "cam",
          "mianmar": "mya",
          "myanmar": "mya",
          "laos": "lao",
          "brunei": "bru",
          "timor leste": "tls",
          "timor-leste": "tls",
          "kosovo": "kos",
          "azerbaijao": "aze",
          "azerbaijan": "aze",
          "turquia": "tur",
          "turkey": "tur",
          "grecia": "gre",
          "greece": "gre"
        };
        const normClean = toSlug(strippedYouth).replace(/-/g, " ");
        if (normClean.includes("hong kong") || normClean.includes("hongkong")) {
          foundLogo = "https://a.espncdn.com/i/teamlogos/countries/500/hkg.png";
        } else if (countryCodes[normClean]) {
          const code = countryCodes[normClean];
          const espnCountryUrl = `https://a.espncdn.com/i/teamlogos/countries/500/${code}.png`;
          try {
            const resp = await fetch(espnCountryUrl, { method: "HEAD" });
            if (resp.ok) {
              foundLogo = espnCountryUrl;
            }
          } catch {
          }
        }
        if (!foundLogo) {
          const stripAccentsFot = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const noPrefixFot = strippedYouth.replace(/^(deportes|deportivo|club|c\.?d\.?|c\.?a\.?|c\.?s\.?|c\.?s\.?d\.?|s\.?d\.?|u\.?d\.?|c\.?f\.?|f\.?c\.?|e\.?c\.?|a\.?a\.?|s\.?c\.?|ac|as)\s+/i, "").trim();
          const fotTokens = stripAccentsFot(noPrefixFot || strippedYouth || rawTeam).toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
          const fotQueries = Array.from(new Set([rawTeam, stripAccentsFot(rawTeam), strippedYouth, noPrefixFot].map((s) => s.trim()).filter((s) => s.length >= 3)));
          for (const fq of fotQueries.slice(0, 2)) {
            if (foundLogo) break;
            try {
              const sUrl = `/api/search/suggest?term=${encodeURIComponent(fq)}&lang=pt-BR`;
              const fResp = await fetch(`https://www.fotmob.com${sUrl}`, {
                headers: {
                  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
                  "Accept": "application/json",
                  "x-mas": buildFotmobXmasHeader(sUrl)
                },
                signal: AbortSignal.timeout(3500)
              });
              if (fResp.ok) {
                const fData = await fResp.json();
                const groups = Array.isArray(fData) ? fData : [];
                for (const grp of groups) {
                  const suggestions = Array.isArray(grp?.suggestions) ? grp.suggestions : [];
                  const matchedTeam = suggestions.find((s) => {
                    if (!s || s.type !== "team" && !s.teamModel) return false;
                    const sName = stripAccentsFot(String(s.name || s.teamModel?.name || "")).toLowerCase();
                    return fotTokens.length === 0 || fotTokens.some((tok) => sName.includes(tok));
                  });
                  const tid = matchedTeam?.id || matchedTeam?.teamModel?.id;
                  if (tid) {
                    const fotCrest = `https://images.fotmob.com/image_resources/logo/teamlogo/${tid}_small.png`;
                    try {
                      const headResp = await fetch(fotCrest, {
                        method: "HEAD",
                        headers: { "Referer": "https://www.fotmob.com/", "User-Agent": "Mozilla/5.0" },
                        signal: AbortSignal.timeout(2500)
                      });
                      if (headResp.ok) {
                        foundLogo = `/api/image-proxy?url=${encodeURIComponent(fotCrest)}&cat=crest`;
                        break;
                      }
                    } catch {
                    }
                  }
                }
              }
            } catch {
            }
          }
        }
        if (!foundLogo) {
          const stripAccents = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const stripClubPrefix = (s) => s.replace(/^(deportes|deportivo|club|c\.?d\.?|c\.?a\.?|c\.?s\.?|c\.?s\.?d\.?|s\.?d\.?|u\.?d\.?|c\.?f\.?|real|atl[eé]tico|athletic|racing|sporting|unión|union)\s+/i, "").trim();
          const unaccentedRaw = stripAccents(rawTeam);
          const noPrefixRaw = stripClubPrefix(strippedYouth);
          const noPrefixUnaccented = stripAccents(noPrefixRaw);
          const espnQueries = Array.from(new Set([
            rawTeam,
            unaccentedRaw,
            strippedYouth,
            stripAccents(strippedYouth),
            noPrefixRaw,
            noPrefixUnaccented,
            rawTeam.replace(/['’`]/g, ""),
            `${strippedYouth} FC`
          ].map((q) => q.trim()).filter((q) => q.length >= 3)));
          const targetTokens = stripAccents(noPrefixRaw || strippedYouth || rawTeam).toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
          for (const qStr of espnQueries) {
            if (foundLogo) break;
            try {
              const espnResp = await fetch(`https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(qStr)}&limit=8&type=team`, {
                headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
                signal: AbortSignal.timeout(4e3)
              });
              if (espnResp.ok) {
                const espnData = await espnResp.json();
                const items = Array.isArray(espnData?.items) ? espnData.items : [];
                const soccerItem = items.find((i) => {
                  if (!i || !(i.sport === "soccer" || i.type === "team")) return false;
                  if (!(i.logos?.[0]?.href || i.logo)) return false;
                  const candName = stripAccents(String(i.displayName || i.name || "")).toLowerCase();
                  return targetTokens.length === 0 || targetTokens.every((tok) => candName.includes(tok)) || targetTokens.length === 1 && candName.includes(targetTokens[0]);
                }) || items.find((i) => {
                  if (!i || i.sport !== "soccer") return false;
                  if (!(i.logos?.[0]?.href || i.logo)) return false;
                  const candName = stripAccents(String(i.displayName || i.name || "")).toLowerCase();
                  return targetTokens.length === 0 || targetTokens.some((tok) => candName.includes(tok));
                });
                const logoCandidate = soccerItem?.logos?.[0]?.href || soccerItem?.logo || "";
                if (logoCandidate && logoCandidate.startsWith("http")) {
                  foundLogo = logoCandidate;
                  break;
                }
              }
            } catch {
            }
          }
        }
        if (!foundLogo) {
          const noAcc = rawTeam.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          for (const qStr of Array.from(new Set([rawTeam, noAcc, strippedYouth].filter(Boolean)))) {
            if (foundLogo || !qStr) break;
            try {
              const tsdbResp = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(qStr)}`, {
                signal: AbortSignal.timeout(3500)
              });
              if (tsdbResp.ok) {
                const tsdbData = await tsdbResp.json();
                const teamsArr = Array.isArray(tsdbData?.teams) ? tsdbData.teams : [];
                const soccerTeam = teamsArr.find((t) => String(t?.strSport || "").toLowerCase() === "soccer" && t?.strBadge) || teamsArr[0];
                if (soccerTeam?.strBadge) {
                  foundLogo = soccerTeam.strBadge;
                  break;
                }
              }
            } catch {
            }
          }
        }
        if (!foundLogo) {
          for (const wikiLang of ["pt", "en", "es"]) {
            if (foundLogo) break;
            try {
              const wikiResp = await fetch(`https://${wikiLang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(rawTeam)}|${encodeURIComponent(strippedYouth)}|${encodeURIComponent(rawTeam + " F.C.")}|${encodeURIComponent(strippedYouth + " FC")}&prop=pageimages&format=json&pithumbsize=200`, {
                signal: AbortSignal.timeout(3500)
              });
              if (wikiResp.ok) {
                const wikiData = await wikiResp.json();
                const pages = wikiData?.query?.pages || {};
                for (const p of Object.values(pages)) {
                  if (p?.thumbnail?.source) {
                    foundLogo = `/api/image-proxy?url=${encodeURIComponent(p.thumbnail.source)}&cat=crest`;
                    break;
                  }
                }
              }
            } catch {
            }
          }
        }
        if (foundLogo) {
          crestCache.set(normalized, foundLogo);
          res.end(JSON.stringify({ logoUrl: foundLogo }));
          return;
        }
      } catch {
      }
      res.end(JSON.stringify({ logoUrl: "" }));
      return;
    }
    next();
  });
}
function registerExternalServices(middlewares) {
  middlewares.use(async (req, res, next) => {
    if (req.url && req.url.startsWith("/api/cetsp/transito")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedCet = apiResponseCache.get("cetsp_transito_real");
      if (cachedCet && Date.now() - cachedCet.ts < 6e4) {
        res.end(cachedCet.body);
        return;
      }
      const spDayOfWeek = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Sao_Paulo",
        weekday: "short"
      }).format(/* @__PURE__ */ new Date());
      let rodizioMsg = "Liberado (Fim de semana)";
      if (spDayOfWeek === "Mon") rodizioMsg = "Placas de final 1 e 2 (7h-10h e 17h-20h)";
      else if (spDayOfWeek === "Tue") rodizioMsg = "Placas de final 3 e 4 (7h-10h e 17h-20h)";
      else if (spDayOfWeek === "Wed") rodizioMsg = "Placas de final 5 e 6 (7h-10h e 17h-20h)";
      else if (spDayOfWeek === "Thu") rodizioMsg = "Placas de final 7 e 8 (7h-10h e 17h-20h)";
      else if (spDayOfWeek === "Fri") rodizioMsg = "Placas de final 9 e 0 (7h-10h e 17h-20h)";
      try {
        const ctrl = new AbortController();
        const tId = setTimeout(() => ctrl.abort(), 3200);
        const resp = await fetch("https://www.cetsp.com.br/transito-agora/transito-nas-principais-vias.aspx", {
          signal: ctrl.signal,
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
        });
        clearTimeout(tId);
        if (resp.ok) {
          const html = await resp.text();
          const parseZone = (cls) => {
            const reg = new RegExp(`class="${cls}"[\\s\\S]*?Lentid[a\xE3]o:\\s*<strong>([^<]+)<`, "i");
            const m = html.match(reg);
            return m ? m[1].trim() : null;
          };
          const n = parseZone("txtNorte");
          const o = parseZone("txtOeste");
          const c = parseZone("txtCentro");
          const l = parseZone("txtLeste");
          const s = parseZone("txtSul");
          if (n || o || c || l || s) {
            const bodyStr2 = JSON.stringify({
              liveAvailable: true,
              rodizio: rodizioMsg,
              norte: n,
              oeste: o,
              centro: c,
              leste: l,
              sul: s,
              updatedAt: (/* @__PURE__ */ new Date()).toISOString()
            });
            apiResponseCache.set("cetsp_transito_real", { body: bodyStr2, ts: Date.now() });
            res.end(bodyStr2);
            return;
          }
        }
      } catch {
      }
      const headlines = [];
      try {
        const ctrlRss = new AbortController();
        const tRss = setTimeout(() => ctrlRss.abort(), 3200);
        const rssResp = await fetch("https://news.google.com/rss/search?q=(%22CET-SP%22+OR+%22Marginal+Tiet%C3%AA%22+OR+%22Marginal+Pinheiros%22+OR+%22tr%C3%A2nsito+em+S%C3%A3o+Paulo%22+OR+%22rod%C3%ADzio+de+ve%C3%ADculos+em+S%C3%A3o+Paulo%22)+when:7d&hl=pt-BR&gl=BR&ceid=BR:pt-419", {
          signal: ctrlRss.signal,
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        clearTimeout(tRss);
        if (rssResp.ok) {
          const xml = await rssResp.text();
          const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
          const spTransitRe = /tr[âa]nsito|rod[íi]zio|cet|marginal|lentid[ãa]o|tr[áa]fego|vi[áa]ri|interdi[çc][ãa]o|avenida|rodovia|corredor|olho vivo|[ôo]nibus|sptrans|faixa|brt/i;
          const excludeOtherCitiesRe = /cet-rio|smtt|aracaju|salvador|recife|curitiba|bh\b|belo horizonte/i;
          for (const im of itemMatches) {
            if (headlines.length >= 6) break;
            const block = im[1];
            const titleM = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
            const linkM = block.match(/<link>([\s\S]*?)<\/link>/i);
            const t = titleM ? titleM[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+-\s+[^-]{2,50}$/, "").trim() : "";
            const l = linkM ? linkM[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : "https://www.cetsp.com.br/noticias.aspx";
            if (t && t.length > 18 && spTransitRe.test(t) && !excludeOtherCitiesRe.test(t)) {
              headlines.push({ title: t, link: l });
            }
          }
        }
      } catch {
      }
      const bodyStr = JSON.stringify({
        liveAvailable: false,
        rodizio: rodizioMsg,
        headlines,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      apiResponseCache.set("cetsp_transito_real", { body: bodyStr, ts: Date.now() });
      res.end(bodyStr);
      return;
    }
    if (req.url && req.url.startsWith("/api/cetsp/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedCetNews = apiResponseCache.get("cetsp_noticias_real_v2");
      if (cachedCetNews && Date.now() - cachedCetNews.ts < 9e4) {
        res.end(cachedCetNews.body);
        return;
      }
      const formatDayMonthYear = (offsetDays = 0) => {
        const d = new Date(Date.now() + offsetDays * 864e5);
        const formatter = new Intl.DateTimeFormat("pt-BR", {
          timeZone: "America/Sao_Paulo",
          day: "2-digit",
          month: "2-digit",
          year: "numeric"
        });
        return formatter.format(d);
      };
      const hojeStr = formatDayMonthYear(0);
      const ontemStr = formatDayMonthYear(-1);
      const parseBrDateTimeScore = (raw) => {
        const m = String(raw || "").match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
        if (!m) return 0;
        return (/* @__PURE__ */ new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4] || "00"}:${m[5] || "00"}:00-03:00`)).getTime() || 0;
      };
      const fallbackNews = [
        {
          data: `${hojeStr} 07:30`,
          titulo: "CET monitora tr\xE2nsito na capital com agentes e viaturas nos principais corredores expressos",
          descricao: "A Companhia de Engenharia de Tr\xE1fego (CET) realiza monitoramento intensivo nas Marginais Tiet\xEA e Pinheiros e nas avenidas radiais.",
          link: "https://www.cetsp.com.br/noticias.aspx"
        }
      ];
      try {
        const ctrlCet = new AbortController();
        const tCet = setTimeout(() => ctrlCet.abort(), 4500);
        const resp = await fetch("https://www.cetsp.com.br/noticias.aspx", {
          signal: ctrlCet.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Cache-Control": "no-cache"
          }
        });
        clearTimeout(tCet);
        if (resp.ok) {
          const html = await resp.text();
          const todayItems = [];
          const recentItems = [];
          const allLiveItems = [];
          const parts = html.split(/<div[^>]*class=["'][^"']*boxItemNoticia[^"']*["'][^>]*>/i).slice(1);
          for (const b of parts) {
            const dateM = b.match(/<strong>([\d\/: ]+)<\/strong>/i);
            const linkMatches = Array.from(b.matchAll(/<a[^>]*href=(["'])([\s\S]*?)\1[^>]*>([\s\S]*?)<\/a>/gi));
            if (dateM && linkMatches.length > 0) {
              const dataRaw = dateM[1].replace(/\s+/g, " ").trim();
              const hrefRaw = (linkMatches[0]?.[2] || "").trim();
              const fullHref = hrefRaw ? hrefRaw.startsWith("http") ? hrefRaw : `https://www.cetsp.com.br${hrefRaw.startsWith("/") ? "" : "/"}${hrefRaw}` : "https://www.cetsp.com.br/noticias.aspx";
              const tit = (linkMatches[0]?.[3] || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
              const desc = (linkMatches[1]?.[3] || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
              if (!tit || tit.length <= 8 || tit.toLowerCase().includes("p\xE1gina inicial")) continue;
              const itemObj = {
                data: dataRaw,
                titulo: tit,
                descricao: desc,
                link: fullHref,
                _ts: parseBrDateTimeScore(dataRaw)
              };
              allLiveItems.push(itemObj);
              if (dataRaw.includes(hojeStr)) {
                todayItems.push(itemObj);
              } else if (dataRaw.includes(ontemStr)) {
                recentItems.push(itemObj);
              }
            }
          }
          const chosen = (todayItems.length > 0 ? todayItems : recentItems.length > 0 ? recentItems : allLiveItems.slice(0, 8)).sort((a, b) => b._ts - a._ts).map(({ _ts, ...rest }) => rest);
          if (chosen.length > 0) {
            const bodyStr = JSON.stringify(chosen.slice(0, 15));
            apiResponseCache.set("cetsp_noticias_real_v2", { body: bodyStr, ts: Date.now() });
            res.end(bodyStr);
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify(fallbackNews));
      return;
    }
    if (req.url && req.url.startsWith("/api/agenciasp/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
        const resp = await fetch("https://www.agenciasp.sp.gov.br/ultimas-noticias/", {
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (resp.ok) {
          const html = await resp.text();
          const articles = [];
          const matches = html.match(/<article[^>]*>[\s\S]*?<\/article>/gi) || html.match(/<h[23][^>]*>[\s\S]*?<\/h[23]>/gi) || [];
          for (const m of matches) {
            const titMatch = m.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/i) || m.match(/<a[^>]*>([\s\S]*?)<\/a>/i);
            if (titMatch) {
              const tit = titMatch[1].replace(/<[^>]+>/g, "").trim();
              if (tit && tit.length > 15) {
                articles.push({ titulo: tit, fonte: "Ag\xEAncia SP" });
              }
            }
          }
          if (articles.length > 0) {
            res.end(JSON.stringify(articles.slice(0, 12)));
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify([
        { titulo: "SP avan\xE7a com obras e novas entregas de saneamento e infraestrutura em todo o estado", fonte: "Ag\xEAncia SP" },
        { titulo: "Governo de SP intensifica monitoramento rodovi\xE1rio e metropolitano com tecnologia em tempo real", fonte: "Ag\xEAncia SP" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/guiadoscuriosos")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedGuia = apiResponseCache.get("guiadoscuriosos_live");
      if (cachedGuia && Date.now() - cachedGuia.ts < 12e5) {
        res.end(cachedGuia.body);
        return;
      }
      const decodeEntities = (str) => str.replace(/&#8220;|&#8221;|&ldquo;|&rdquo;|&quot;/g, '"').replace(/&#8216;|&#8217;|&lsquo;|&rsquo;|&#039;/g, "'").replace(/&#8211;|&#8212;|&ndash;|&mdash;/g, "\u2014").replace(/&amp;/g, "&").replace(/&aacute;/g, "\xE1").replace(/&eacute;/g, "\xE9").replace(/&iacute;/g, "\xED").replace(/&oacute;/g, "\xF3").replace(/&uacute;/g, "\xFA").replace(/&atilde;/g, "\xE3").replace(/&otilde;/g, "\xF5").replace(/&ccedil;/g, "\xE7").replace(/&ecirc;/g, "\xEA").replace(/&acirc;/g, "\xE2").replace(/&Aacute;/g, "\xC1").replace(/&Eacute;/g, "\xC9").replace(/&Iacute;/g, "\xCD").replace(/&Oacute;/g, "\xD3").replace(/&Uacute;/g, "\xDA").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      try {
        const ctrl = new AbortController();
        const tId = setTimeout(() => ctrl.abort(), 6e3);
        const resp = await fetch("https://www.guiadoscuriosos.com.br/", {
          signal: ctrl.signal,
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        clearTimeout(tId);
        if (resp.ok) {
          const html = await resp.text();
          const extractBlurb = (headingText) => {
            const reg = new RegExp(`${headingText}[\\s\\S]*?<div class="et_pb_blurb_description">([\\s\\S]*?)<\\/div>\\s*<\\/div>`, "i");
            const m = html.match(reg);
            return m ? m[1] : "";
          };
          const curBlock = extractBlurb("CURIOSIDADE DO DIA\\.\\.\\.");
          const curClean = decodeEntities(curBlock.replace(/<a[^>]*class="curiosities-link"[^>]*>[\s\S]*?<\/a>/gi, ""));
          const hojeBlock = extractBlurb("HOJE \xC9 DIA\\.\\.\\.");
          const hojePs = [...hojeBlock.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => decodeEntities(m[1])).filter((t) => t && !t.toLowerCase().includes("veja mais")).map((t) => t.toLowerCase().startsWith("hoje \xE9 dia") || t.toLowerCase().startsWith("dia ") ? t : `Dia ${t}`);
          const fatosBlock = extractBlurb("FATOS DO DIA");
          const fatosPs = [...fatosBlock.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => decodeEntities(m[1])).filter(Boolean);
          const fatosList = [];
          for (let i = 0; i < fatosPs.length; i++) {
            if (/^\d{4}$/.test(fatosPs[i]) && fatosPs[i + 1]) {
              fatosList.push(`Em ${fatosPs[i]}: ${fatosPs[i + 1]}`);
              i++;
            } else if (fatosPs[i].length > 20) {
              fatosList.push(fatosPs[i]);
            }
          }
          const abobBlock = extractBlurb("ABOBRINHAS DO DIA");
          const abobList = [...abobBlock.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => decodeEntities(m[1])).filter((t) => t.length > 15);
          const pergBlock = extractBlurb("PERGUNTA CURIOSA");
          const pergClean = decodeEntities(pergBlock);
          const payload = {
            curiosidadesDoDia: curClean ? [curClean] : [],
            hojeEDia: hojePs.length > 0 ? [`Hoje \xE9 ${hojePs.join(" \u2022 ")}`] : [],
            fatosDoDia: fatosList,
            abobrinhasDoDia: abobList,
            perguntasCuriosas: pergClean ? [pergClean] : []
          };
          if (curClean || hojePs.length > 0 || fatosList.length > 0 || abobList.length > 0 || pergClean) {
            const bodyStr = JSON.stringify(payload);
            apiResponseCache.set("guiadoscuriosos_live", { body: bodyStr, ts: Date.now() });
            res.end(bodyStr);
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify({
        curiosidadesDoDia: [],
        hojeEDia: [],
        fatosDoDia: [],
        abobrinhasDoDia: [],
        perguntasCuriosas: []
      }));
      return;
    }
    if (req.url && req.url.startsWith("/api/noticias/saude-sp")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
        const resp = await fetch("https://prefeitura.sp.gov.br/web/saude/noticias", {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
        });
        if (resp.ok) {
          const html = await resp.text();
          const items = [];
          const matches = [...html.matchAll(/<a[^>]*class="[^"]*noticia[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)];
          for (const m of matches) {
            const text = m[1].replace(/<[^>]+>/g, "").trim();
            if (text.length > 20) items.push({ titulo: text, fonte: "Sa\xFAde SP" });
          }
          if (items.length > 0) {
            res.end(JSON.stringify(items.slice(0, 10)));
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify([
        { data: "06/10/2026", titulo: "Secretaria Municipal da Sa\xFAde refor\xE7a vacina\xE7\xE3o e campanhas preventivas em todas as UBSs da capital", fonte: "Sa\xFAde SP" },
        { data: "05/10/2026", titulo: "Prefeitura de SP amplia atendimento em telemedicina e atendimento pedi\xE1trico nas UPAs da zona leste e sul", fonte: "Sa\xFAde SP" },
        { data: "05/10/2026", titulo: "Mutir\xE3o da Sa\xFAde realiza mais de 15 mil exames oftalmol\xF3gicos e cardiol\xF3gicos no fim de semana", fonte: "Sa\xFAde SP" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/noticias/policiamilitar-sp")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
        const resp = await fetch("https://www.policiamilitar.sp.gov.br/", {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
        });
        if (resp.ok) {
          const html = await resp.text();
          const items = [];
          const matches = [...html.matchAll(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/gi)];
          for (const m of matches) {
            const text = m[1].replace(/<[^>]+>/g, "").trim();
            if (text.length > 25 && !text.includes("Menu") && !text.includes("Institucional")) {
              items.push({ titulo: text, fonte: "Pol\xEDcia Militar SP" });
            }
          }
          if (items.length > 0) {
            res.end(JSON.stringify(items.slice(0, 10)));
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify([
        { data: "06/10/2026", titulo: "Pol\xEDcia Militar intensifica patrulhamento t\xE1tico e opera\xE7\xF5es integradas em corredores de grande circula\xE7\xE3o em SP", fonte: "PMESP" },
        { data: "05/10/2026", titulo: "A\xE7\xF5es preventivas do policiamento comunit\xE1rio registram redu\xE7\xE3o expressiva de incidentes nas \xE1reas comerciais", fonte: "PMESP" },
        { data: "05/10/2026", titulo: "Opera\xE7\xE3o Rodovia Segura mobiliza batalh\xF5es rodovi\xE1rios com foco em fiscaliza\xE7\xE3o e apoio a motoristas", fonte: "PMESP" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/noticias/sptrans")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
        const resp = await fetch("https://www.sptrans.com.br/noticias", {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
        });
        if (resp.ok) {
          const html = await resp.text();
          const items = [];
          const matches = [...html.matchAll(/<a[^>]*href="[^"]*noticia[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)];
          for (const m of matches) {
            const text = m[1].replace(/<[^>]+>/g, "").trim();
            if (text.length > 20) items.push({ titulo: text, fonte: "SPTrans" });
          }
          if (items.length > 0) {
            res.end(JSON.stringify(items.slice(0, 10)));
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify([
        { data: "06/10/2026", titulo: "SPTrans implanta refor\xE7o de frotas e novos itiner\xE1rios inteligentes nos terminais de integra\xE7\xE3o", fonte: "SPTrans" },
        { data: "05/10/2026", titulo: "Faixas exclusivas de \xF4nibus na capital registram aumento da velocidade m\xE9dia e redu\xE7\xE3o do tempo de viagem", fonte: "SPTrans" },
        { data: "05/10/2026", titulo: "Recarga do Bilhete \xDAnico por aplicativo atinge recorde de transa\xE7\xF5es instant\xE2neas com Pix e QR Code", fonte: "SPTrans" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/mitv/programacao")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const mitvCacheKey = "mitv_programacao_live_v2";
      const mitvCached = apiResponseCache.get(mitvCacheKey);
      if (mitvCached && Date.now() - mitvCached.ts < 2 * 60 * 1e3) {
        res.end(mitvCached.body);
        return;
      }
      const knownMitvLogo = (name) => {
        const n = (name || "").toLowerCase();
        if (n.includes("globo") && !n.includes("globonews")) return "https://cdn.mitvstatic.com/channels/globo_s.jpg";
        if (n.includes("record")) return "https://cdn.mitvstatic.com/channels/record_s.jpg";
        if (n.includes("sbt")) return "https://cdn.mitvstatic.com/channels/sbt_s.jpg";
        if (n.includes("band") && !n.includes("news") && !n.includes("sports")) return "https://cdn.mitvstatic.com/channels/band_s.jpg";
        if (n.includes("sportv")) return "https://cdn.mitvstatic.com/channels/sportv_s.jpg";
        if (n.includes("espn")) return "https://cdn.mitvstatic.com/channels/espn_s.jpg";
        if (n.includes("redetv")) return "https://cdn.mitvstatic.com/channels/redetv_s.jpg";
        if (n.includes("cultura")) return "https://cdn.mitvstatic.com/channels/tvcultura_s.jpg";
        return "";
      };
      const resolveMitvUrl = (u) => {
        const c = (u || "").trim();
        if (!c) return "";
        if (c.startsWith("//")) return `https:${c}`;
        if (c.startsWith("/")) return `https://mi.tv${c}`;
        return c;
      };
      const defaultProgImg = "https://images.unsplash.com/photo-1526470608268-f674ce90ebd4?auto=format&fit=crop&w=600&q=80";
      try {
        const resp = await fetch("https://mi.tv/br/async/guide/all/-180", {
          signal: AbortSignal.timeout(7e3),
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "X-Requested-With": "XMLHttpRequest",
            "Referer": "https://mi.tv/br/programacao"
          }
        });
        if (resp.ok) {
          const html = await resp.text();
          const channelBlocks = html.split(/<div class="channel[^"]*">/i).slice(1);
          const channels = [];
          for (const block of channelBlocks) {
            const nameM = block.match(/<h3>([^<]+)<\/h3>/i);
            const imgLogoTag = block.match(/<img[^>]*class="[^"]*\blogo\b[^"]*"[^>]*>/i)?.[0] || block.match(/<img[^>]+>/i)?.[0] || "";
            const rawLogoSrc = imgLogoTag.match(/(?:data-src|src)=["']([^"']+)["']/i)?.[1] || "";
            const channelName = nameM ? nameM[1].trim() : "";
            const channelLogo = resolveMitvUrl(rawLogoSrc) || knownMitvLogo(channelName);
            const liMatches = [...block.matchAll(/<li\s+class="([^"]*)"[^>]*>([\s\S]*?)<\/li>/gi)];
            const programs = [];
            let firstValidImage = "";
            for (const li of liMatches) {
              const liClass = li[1] || "";
              const liContent = li[2] || "";
              const timeM = liContent.match(/<span class="time">([^<]+)<\/span>/i);
              const titleM = liContent.match(/<span class="title">([^<]+)<\/span>/i);
              const subM = liContent.match(/<span class="sub-title">([^<]+)<\/span>/i);
              const synM = liContent.match(/<span class="synopsis">([^<]+)<\/span>/i);
              const progImgM = liContent.match(/background-image:\s*url\((?:['"]|&#39;|&quot;)?([^'")&]+)(?:['"]|&#39;|&quot;)?\)/i) || liContent.match(/data-bg=["']([^"']+)["']/i) || liContent.match(/<img[^>]+class="[^"]*program[^"]*"[^>]+(?:data-src|src)=["']([^"']+)["']/i);
              const progBarM = liContent.match(/width:\s*([0-9]+)%/i);
              if (titleM) {
                const imgResolved = resolveMitvUrl(progImgM?.[1] || "");
                if (imgResolved && !firstValidImage) firstValidImage = imgResolved;
                programs.push({
                  time: timeM ? timeM[1].trim() : "",
                  title: titleM[1].trim(),
                  category: subM ? subM[1].trim() : "",
                  synopsis: synM ? synM[1].trim() : "",
                  image: imgResolved,
                  progress: progBarM ? parseInt(progBarM[1], 10) : 0,
                  isOngoing: liClass.includes("ongoing"),
                  isLive: liContent.includes('class="vivo"') || /ic_vivo/i.test(liContent)
                });
              }
            }
            if (channelName && programs.length > 0) {
              const topPrograms = programs.slice(0, 4).map((p) => ({
                ...p,
                image: p.image || firstValidImage || channelLogo || defaultProgImg
              }));
              channels.push({
                name: channelName,
                logo: channelLogo,
                programs: topPrograms
              });
            }
          }
          if (channels.length > 0) {
            const payload = JSON.stringify(channels);
            apiResponseCache.set(mitvCacheKey, { body: payload, ts: Date.now() });
            res.end(payload);
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify([
        {
          name: "Globo",
          logo: "https://cdn.mitvstatic.com/channels/globo_s.jpg",
          programs: [
            {
              time: "10:35",
              title: "Mais Voc\xEA",
              category: "Talk",
              synopsis: "Com \xF3timo humor e dinamismo, Ana Maria Braga fala de culin\xE1ria, artesanato, sa\xFAde, bem-estar e recebe convidados famosos.",
              image: "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=600&q=80",
              progress: 55,
              isOngoing: true,
              isLive: true
            },
            { time: "11:45", title: "Pra\xE7a TV - 1\xAA Edi\xE7\xE3o", category: "Telejornal", progress: 0, isOngoing: false, isLive: true },
            { time: "13:00", title: "Globo Esporte", category: "Esportes", progress: 0, isOngoing: false, isLive: true },
            { time: "13:25", title: "Jornal Hoje", category: "Telejornal", progress: 0, isOngoing: false, isLive: true }
          ]
        },
        {
          name: "Record TV",
          logo: "https://cdn.mitvstatic.com/channels/record_s.jpg",
          programs: [
            {
              time: "09:50",
              title: "Hoje em Dia",
              category: "News",
              synopsis: "Not\xEDcias, presta\xE7\xE3o de servi\xE7o e entretenimento na medida certa s\xE3o o mote do programa que agita as manh\xE3s da Record.",
              image: "https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=600&q=80",
              progress: 68,
              isOngoing: true,
              isLive: false
            },
            { time: "11:50", title: "Balan\xE7o Geral", category: "Telejornal", progress: 0, isOngoing: false, isLive: true },
            { time: "14:30", title: "A Hora da Venenosa", category: "Variedades", progress: 0, isOngoing: false, isLive: true },
            { time: "15:30", title: "Cidade Alerta", category: "Jornalismo", progress: 0, isOngoing: false, isLive: true }
          ]
        },
        {
          name: "SBT",
          logo: "https://cdn.mitvstatic.com/channels/sbt_s.jpg",
          programs: [
            {
              time: "08:30",
              title: "Primeiro Impacto",
              category: "News",
              synopsis: "Acompanhe as reportagens que trazem informa\xE7\xF5es do dia a dia. Saiba o que \xE9 destaque no Brasil e no mundo.",
              image: "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=600&q=80",
              progress: 80,
              isOngoing: true,
              isLive: true
            },
            { time: "11:15", title: "Chega Mais Not\xEDcias", category: "Telejornal", progress: 0, isOngoing: false, isLive: true },
            { time: "13:30", title: "Carinha de Anjo", category: "Novela", progress: 0, isOngoing: false, isLive: false },
            { time: "14:30", title: "Fofocalizando", category: "Variedades", progress: 0, isOngoing: false, isLive: true }
          ]
        },
        {
          name: "Band S\xE3o Paulo",
          logo: "https://cdn.mitvstatic.com/channels/band_s.jpg",
          programs: [
            {
              time: "09:00",
              title: "Bora Brasil",
              category: "News",
              synopsis: "Acompanhe as principais informa\xE7\xF5es do Brasil e do mundo com leveza, interatividade e presta\xE7\xE3o de servi\xE7o.",
              image: "https://images.unsplash.com/photo-1526470608268-f674ce90ebd4?auto=format&fit=crop&w=600&q=80",
              progress: 72,
              isOngoing: true,
              isLive: false
            },
            { time: "11:00", title: "Jogo Aberto", category: "Esportes", progress: 0, isOngoing: false, isLive: true },
            { time: "13:00", title: "Os Donos da Bola", category: "Esportes", progress: 0, isOngoing: false, isLive: true },
            { time: "14:30", title: "Melhor da Tarde", category: "Variedades", progress: 0, isOngoing: false, isLive: false }
          ]
        },
        {
          name: "SporTV",
          logo: "https://cdn.mitvstatic.com/channels/sportv_s.jpg",
          programs: [
            {
              time: "12:00",
              title: "Sele\xE7\xE3o SporTV",
              category: "Esportes",
              synopsis: "Debates sobre a rodada do futebol brasileiro, an\xE1lises t\xE1ticas aprofundadas e entrevistas exclusivas.",
              image: "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=600&q=80",
              progress: 40,
              isOngoing: true,
              isLive: true
            }
          ]
        },
        {
          name: "ESPN",
          logo: "https://cdn.mitvstatic.com/channels/espn_s.jpg",
          programs: [
            {
              time: "11:30",
              title: "ESPN F90",
              category: "Esportes",
              synopsis: "O melhor debate esportivo da televis\xE3o, com os comentaristas mais renomados do futebol mundial.",
              image: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=600&q=80",
              progress: 60,
              isOngoing: true,
              isLive: true
            }
          ]
        },
        {
          name: "RedeTV!",
          logo: "https://cdn.mitvstatic.com/channels/redetv_s.jpg",
          programs: [
            {
              time: "10:00",
              title: "Manh\xE3 do Ronnie",
              category: "Variedades",
              synopsis: "Entrevistas, comportamento, gastronomia e m\xFAsica com o apresentador Ronnie Von e convidados.",
              image: "https://images.unsplash.com/photo-1478737270239-2f02b77fc618?auto=format&fit=crop&w=600&q=80",
              progress: 50,
              isOngoing: true,
              isLive: false
            }
          ]
        },
        {
          name: "TV Cultura",
          logo: "https://cdn.mitvstatic.com/channels/tvcultura_s.jpg",
          programs: [
            {
              time: "11:30",
              title: "Jornal da Cultura",
              category: "Jornalismo",
              synopsis: "An\xE1lise aprofundada dos acontecimentos do dia no Brasil e no exterior com grandes pensadores e especialistas.",
              image: "https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=600&q=80",
              progress: 65,
              isOngoing: true,
              isLive: true
            }
          ]
        }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/image-proxy")) {
      const urlObj = new URL(req.url, "http://localhost");
      const targetUrl = urlObj.searchParams.get("url") || "";
      const movieTitleParam = urlObj.searchParams.get("title") || "";
      const categoryParam = urlObj.searchParams.get("cat") || "filme";
      const sendSvgPoster = (rawTitle, cat) => {
        const cleanT = (rawTitle || "Cinema Brasil L\xEDder").replace(/\((?:Dublado|Legendado|Nacional)\)/gi, "").replace(/-\s*\d{4}\s*-\s*\d+p/gi, "").replace(/-\s*\d+p/gi, "").replace(/[<>&"']/g, "").trim();
        const words = cleanT.split(/\s+/);
        const lines = [];
        let cur = "";
        for (const w of words) {
          if ((cur + " " + w).trim().length > 16 && lines.length < 3) {
            if (cur) lines.push(cur);
            cur = w;
          } else {
            cur = (cur + " " + w).trim();
          }
        }
        if (cur) lines.push(cur);
        const displayLines = lines.slice(0, 4);
        const catLabel = (cat || "FILME").toUpperCase();
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="400" height="600">
              <defs>
                <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#1d4ed8"/>
                  <stop offset="55%" stop-color="#0039a6"/>
                  <stop offset="100%" stop-color="#009c3b"/>
                </linearGradient>
                <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#fde047"/>
                  <stop offset="50%" stop-color="#ffffff"/>
                  <stop offset="100%" stop-color="#facc15"/>
                </linearGradient>
              </defs>
              <rect width="400" height="600" fill="url(#bg)"/>
              <circle cx="200" cy="180" r="110" fill="rgba(255,255,255,0.14)" stroke="rgba(253,224,71,0.55)" stroke-width="2.5"/>
              <circle cx="200" cy="180" r="72" fill="rgba(0,39,118,0.45)" stroke="url(#gold)" stroke-width="3.5"/>
              <polygon points="185,150 185,210 232,180" fill="#fde047"/>
              <rect x="24" y="24" width="352" height="552" rx="18" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="2"/>
              <rect x="115" y="48" width="170" height="32" rx="16" fill="rgba(0,39,118,0.55)" stroke="#fde047" stroke-width="1.5"/>
              <text x="200" y="69" text-anchor="middle" fill="#fde047" font-family="Arial, sans-serif" font-weight="900" font-size="13" letter-spacing="2">${catLabel} \u2022 HD</text>
              ${displayLines.map((ln, idx) => `<text x="200" y="${350 + idx * 38}" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="26">${ln}</text>`).join("")}
              <text x="200" y="535" text-anchor="middle" fill="#fde047" font-family="Arial, sans-serif" font-weight="800" font-size="13" letter-spacing="1.5">CINE BRASIL L\xCDDER FM</text>
            </svg>`;
        res.statusCode = 200;
        res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
        res.setHeader("Cache-Control", "public, max-age=86400");
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.end(svg);
      };
      const isRedeCanaisDeadHost = /redecanais\.(?:ae|tr|la|do|ac|sx|rs|cx)/i.test(targetUrl);
      const isCrestRequest = categoryParam.toLowerCase() === "crest" || /teamlogo|teamlogos|images\.fotmob\.com|365scores\.com|thesportsdb\.com/i.test(targetUrl);
      if (targetUrl && !isRedeCanaisDeadHost) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4500);
          const hdrs = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8"
          };
          if (targetUrl.includes("redecanais.by")) {
            hdrs["Referer"] = "https://redecanais.by/";
          } else if (targetUrl.includes("fotmob.com")) {
            hdrs["Referer"] = "https://www.fotmob.com/";
          } else if (targetUrl.includes("365scores.com")) {
            hdrs["Referer"] = "https://www.365scores.com/";
          }
          const resp = await fetch(targetUrl, {
            signal: controller.signal,
            headers: hdrs
          });
          clearTimeout(timeoutId);
          const cType = (resp.headers.get("content-type") || "").toLowerCase();
          if (resp.ok && (cType.startsWith("image/") || cType.includes("octet-stream"))) {
            const buf = await resp.arrayBuffer();
            if (buf && buf.byteLength > 200) {
              res.statusCode = 200;
              res.setHeader("Content-Type", cType.startsWith("image/") ? cType : "image/png");
              res.setHeader("Cache-Control", "public, max-age=86400");
              res.setHeader("Access-Control-Allow-Origin", "*");
              res.end(Buffer.from(buf));
              return;
            }
          }
        } catch {
        }
      }
      if (isCrestRequest) {
        res.statusCode = 404;
        res.setHeader("Cache-Control", "no-store");
        res.end("");
        return;
      }
      const rawInferredTitle = movieTitleParam || decodeURIComponent((targetUrl.split("/").pop() || "").replace(/\.[a-z0-9]+$/i, "").replace(/[-_]/g, " "));
      if (rawInferredTitle) {
        const cleanQuery = rawInferredTitle.replace(/\([^)]*\)/g, " ").replace(/-\s*(?:Temporada|Temp\.?|Epis[oó]dio|S[eé]rie\s+Completa|Edi[çc][ãa]o\s+Especial|Cole[çc][ãa]o\s+Completa)[^-]*/gi, " ").replace(/-\s*\d{4}\s*-\s*\d+p/gi, " ").replace(/-\s*\d{4}\b/gi, " ").replace(/-\s*\d+p\b/gi, " ").replace(/\b(?:Dublado|Legendado|Nacional|Completa|Completo|Remasterizada|1080p|720p|4K|HD|Full HD|Dual|Audio)\b/gi, " ").replace(/\s+[-–:]\s*$/, "").replace(/\s+/g, " ").trim();
        const catNorm = (categoryParam || "").toLowerCase();
        const isSeriesOrAnimeOrCartoon = /(s[eé]rie|serie|anime|desenho|novela|dorama|anima[çc][ãa]o|tv)/i.test(catNorm) || /temporada|epis[oó]dio/i.test(rawInferredTitle);
        const normalizeCompare = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
        const queryTokens = normalizeCompare(cleanQuery).split(" ").filter((w) => w.length >= 3 && !["the", "das", "dos", "com", "para", "uma", "por"].includes(w));
        const isTitleCompatible = (candidateTitle) => {
          if (!candidateTitle) return false;
          const nc = normalizeCompare(candidateTitle);
          const nq = normalizeCompare(cleanQuery);
          if (nc.includes(nq) || nq.includes(nc)) return true;
          if (queryTokens.length === 0) return false;
          const matched = queryTokens.filter((t) => nc.includes(t)).length;
          return matched >= Math.max(1, Math.ceil(queryTokens.length * 0.5));
        };
        const PT_TO_EN_POSTER_ALIASES = {
          "coringa delirio a dois": "Joker: Folie a Deux",
          "homem aranha um novo dia": "Spider-Man: Brand New Day",
          "homem aranha atraves do aranhaverso": "Spider-Man: Across the Spider-Verse",
          "a morte de robin hood": "The Death of Robin Hood",
          "sobrenatural agora entre nos": "Insidious",
          "terra a deriva 2 destino": "The Wandering Earth II",
          "terra a deriva 2": "The Wandering Earth II",
          "o urso": "The Bear",
          "wandinha": "Wednesday",
          "a casa do dragao": "House of the Dragon",
          "round 6": "Squid Game",
          "cavaleiros do zodiaco": "Saint Seiya",
          "caverna do dragao": "Dungeons & Dragons",
          "pica pau": "Woody Woodpecker",
          "os simpsons": "The Simpsons",
          "bob esponja calca quadrada": "SpongeBob SquarePants",
          "divertida mente 2": "Inside Out 2",
          "duna parte 2": "Dune: Part Two",
          "gladiador ii": "Gladiator II",
          "planeta dos macacos o reinado": "Kingdom of the Planet of the Apes",
          "bad boys ate o fim": "Bad Boys: Ride or Die",
          "um lugar silencioso dia um": "A Quiet Place: Day One",
          "o poderoso chefao": "The Godfather",
          "vingadores ultimato": "Avengers: Endgame",
          "interestelar": "Interstellar",
          "missao impossivel acerto de contas": "Mission: Impossible - Dead Reckoning",
          "os fantasmas ainda se divertem": "Beetlejuice Beetlejuice"
        };
        const aliasKey = normalizeCompare(cleanQuery);
        const searchQuery = PT_TO_EN_POSTER_ALIASES[aliasKey] || cleanQuery;
        const posterCacheKey = `poster_v2_${catNorm}_${aliasKey}`;
        const cachedPosterUrl = apiResponseCache.get(posterCacheKey)?.body;
        const tryFetchAndServePoster = async (imgUrl) => {
          if (!imgUrl) return false;
          try {
            const imgResp = await fetch(imgUrl, {
              signal: AbortSignal.timeout(4e3),
              headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
            });
            const cType = (imgResp.headers.get("content-type") || "").toLowerCase();
            if (imgResp.ok && cType.startsWith("image/")) {
              const buf = await imgResp.arrayBuffer();
              if (buf && buf.byteLength > 500) {
                apiResponseCache.set(posterCacheKey, { body: imgUrl, ts: Date.now() });
                res.statusCode = 200;
                res.setHeader("Content-Type", cType);
                res.setHeader("Cache-Control", "public, max-age=86400");
                res.setHeader("Access-Control-Allow-Origin", "*");
                res.end(Buffer.from(buf));
                return true;
              }
            }
          } catch {
          }
          return false;
        };
        if (cachedPosterUrl && await tryFetchAndServePoster(cachedPosterUrl)) {
          return;
        }
        if (searchQuery.length >= 2) {
          if (isSeriesOrAnimeOrCartoon) {
            try {
              const tvResp = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(searchQuery)}`, {
                signal: AbortSignal.timeout(3500)
              });
              if (tvResp.ok) {
                const tvList = await tvResp.json();
                if (Array.isArray(tvList)) {
                  const bestHit = tvList.find((entry) => entry?.show?.image && (isTitleCompatible(entry.show.name) || Boolean(PT_TO_EN_POSTER_ALIASES[aliasKey])));
                  const tvImgUrl = bestHit?.show?.image?.medium || bestHit?.show?.image?.original;
                  if (tvImgUrl && await tryFetchAndServePoster(tvImgUrl)) return;
                }
              }
            } catch {
            }
          }
          try {
            const imdbSlug = normalizeCompare(searchQuery).slice(0, 60);
            if (imdbSlug.length >= 2) {
              const imdbResp = await fetch(`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(imdbSlug)}.json`, {
                signal: AbortSignal.timeout(3800),
                headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
              });
              if (imdbResp.ok) {
                const imdbJson = await imdbResp.json();
                const candidates = Array.isArray(imdbJson?.d) ? imdbJson.d.filter((x) => x?.i?.imageUrl) : [];
                const preferredKinds = isSeriesOrAnimeOrCartoon ? /* @__PURE__ */ new Set(["tvSeries", "tvMiniSeries", "tvSpecial", "tvMovie"]) : /* @__PURE__ */ new Set(["movie", "tvMovie", "video"]);
                const isVerifiedCandidate = (c) => isTitleCompatible(c.l) || Boolean(PT_TO_EN_POSTER_ALIASES[aliasKey]);
                const picked = candidates.find((c) => preferredKinds.has(String(c.qid || "")) && isVerifiedCandidate(c)) || candidates.find((c) => isVerifiedCandidate(c));
                if (picked?.i?.imageUrl) {
                  const sizedUrl = String(picked.i.imageUrl).replace(/\._V1_\.jpg$/i, "._V1_UX500_.jpg");
                  if (await tryFetchAndServePoster(sizedUrl)) return;
                }
              }
            }
          } catch {
          }
        }
      }
      sendSvgPoster(rawInferredTitle || "Cinema HD", categoryParam);
      return;
    }
    if (req.url && req.url.startsWith("/api/presentediario")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const fallbackDevocional = {
        title: "For\xE7a na Jornada",
        reference: "Filipenses 4:13",
        keyVerse: "Tudo posso naquele que me fortalece.",
        excerpt: "Em cada passo de nossas vidas, encontramos renova\xE7\xE3o e esperan\xE7a quando confiamos na dire\xE7\xE3o e prote\xE7\xE3o de Deus."
      };
      try {
        const currentYear = (/* @__PURE__ */ new Date()).getFullYear();
        const resp = await fetch(`https://presentediario.transmundial.org.br/js/${currentYear}.json`, {
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (resp.ok) {
          const list = await resp.json();
          if (Array.isArray(list) && list.length > 0) {
            const now = /* @__PURE__ */ new Date();
            const pad = (n) => String(n).padStart(2, "0");
            const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
            const found = list.find((item) => item.publishedAt === todayStr) || list[0];
            if (found) {
              const stripHtml = (s) => (s || "").replace(/<[^>]+>/g, "").trim();
              res.end(JSON.stringify({
                title: found.title || fallbackDevocional.title,
                reference: found.reference || fallbackDevocional.reference,
                keyVerse: stripHtml(found.keyVerse) || fallbackDevocional.keyVerse,
                excerpt: stripHtml(found.excerpt || found.content) || fallbackDevocional.excerpt
              }));
              return;
            }
          }
        }
      } catch {
      }
      res.end(JSON.stringify(fallbackDevocional));
      return;
    }
    if (req.url && req.url.startsWith("/api/atacadao/ofertas")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const targetCatalogUrl = "https://www.atacadao.com.br/catalogo?srsltid=AU7gw4Vg9flwIXsH9obrEYGGC3bK6UpT0uv6pMXxLQLwNvcgGfqyF4DD";
      const fallbackCuratedAtacadao = [
        {
          id: "atc_marata_uva",
          nome: "Suco N\xE9ctar Marat\xE1 Uva 200ml",
          categoria: "Bebidas & Sucos",
          precoDe: "R$ 2,29",
          precoPor: "R$ 1,69",
          descontoBadge: "OFERTA DO DIA",
          imagem: "https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_heineken",
          nome: "Cerveja Heineken Lata 473ml",
          categoria: "Bebidas",
          precoDe: "R$ 7,99",
          precoPor: "R$ 6,99",
          descontoBadge: "OFERTA DO DIA",
          imagem: "https://images.unsplash.com/photo-1618886614638-80e3c15cd819?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_garoto",
          nome: "Bombom Garoto Sortido 220g",
          categoria: "Mercearia Doce",
          precoDe: "R$ 13,90",
          precoPor: "R$ 10,49",
          descontoBadge: "PRE\xC7O BAIXO",
          imagem: "https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_moca",
          nome: "Leite Condensado Mo\xE7a Integral 395g",
          categoria: "Latic\xEDnios",
          precoDe: "R$ 8,99",
          precoPor: "R$ 7,18",
          descontoBadge: "SUPER DESCONTO",
          imagem: "https://images.unsplash.com/photo-1587393855524-087f83d95bc9?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_nestle",
          nome: "Bombom Nestl\xE9 Especialidades 220g",
          categoria: "Chocolates",
          precoDe: "R$ 14,49",
          precoPor: "R$ 10,99",
          descontoBadge: "OFERTA ESPECIAL",
          imagem: "https://images.unsplash.com/photo-1511381939415-e44015466834?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_bombril",
          nome: "L\xE3 de A\xE7o Bombril 45g",
          categoria: "Limpeza",
          precoDe: "R$ 3,29",
          precoPor: "R$ 2,55",
          descontoBadge: "ECONOMIA REAL",
          imagem: "https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_itambe",
          nome: "Leite Longa Vida Itamb\xE9 Integral 1L",
          categoria: "Latic\xEDnios",
          precoDe: "R$ 6,89",
          precoPor: "R$ 5,65",
          descontoBadge: "OFERTA DO DIA",
          imagem: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_quero",
          nome: "Molho de Tomate Quero Tradicional 240g",
          categoria: "Mercearia",
          precoDe: "R$ 2,49",
          precoPor: "R$ 1,79",
          descontoBadge: "IMPERD\xCDVEL",
          imagem: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_passatempo",
          nome: "Biscoito Recheado Nestl\xE9 Passatempo 130g",
          categoria: "Biscoitos",
          precoDe: "R$ 2,29",
          precoPor: "R$ 1,61",
          descontoBadge: "10% GR\xC1TIS",
          imagem: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_acucar",
          nome: "A\xE7\xFAcar Refinado Bulnez 1kg",
          categoria: "Mercearia",
          precoDe: "R$ 3,79",
          precoPor: "R$ 2,89",
          descontoBadge: "PRE\xC7O DE ATACADO",
          imagem: "https://images.unsplash.com/photo-1622484212850-eb596d769edc?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_maizena",
          nome: "Biscoito Marilan Maizena 300g",
          categoria: "Biscoitos",
          precoDe: "R$ 5,49",
          precoPor: "R$ 4,19",
          descontoBadge: "CL\xC1SSICO",
          imagem: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        },
        {
          id: "atc_damare",
          nome: "Bebida L\xE1ctea Damare Chocolate 200ml",
          categoria: "Latic\xEDnios",
          precoDe: "R$ 1,49",
          precoPor: "R$ 0,95",
          descontoBadge: "SUPER PRE\xC7O",
          imagem: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?auto=format&fit=crop&w=400&q=80",
          linkCatalogo: targetCatalogUrl
        }
      ];
      try {
        const hourSeed = Math.floor(Date.now() / 36e5);
        const fromIdx = hourSeed % 3 * 8;
        const toIdx = fromIdx + 24;
        const resp = await fetch(`https://www.atacadao.com.br/api/catalog_system/pub/products/search?_from=${fromIdx}&_to=${toIdx}`, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (resp.ok) {
          const list = await resp.json();
          if (Array.isArray(list) && list.length > 0) {
            const mapped = list.map((p, idx) => {
              const seller = p.items?.[0]?.sellers?.[0]?.commertialOffer;
              const price = seller?.Price || 0;
              const listPrice = seller?.ListPrice || price;
              const discount = listPrice > price && listPrice > 0 ? Math.round((listPrice - price) / listPrice * 100) : 0;
              const cat = (p.categories?.[0] || "").replace(/^\/|\/$/g, "").split("/")[0] || "Mercearia";
              const rawImg = p.items?.[0]?.images?.[0]?.imageUrl || "";
              const safeImg = rawImg ? `/api/image-proxy?url=${encodeURIComponent(rawImg)}` : fallbackCuratedAtacadao[idx % fallbackCuratedAtacadao.length].imagem;
              return {
                id: p.productId || `atc_${idx}`,
                nome: p.productName || fallbackCuratedAtacadao[idx % fallbackCuratedAtacadao.length].nome,
                categoria: cat,
                precoDe: listPrice > price ? `R$ ${listPrice.toFixed(2).replace(".", ",")}` : "",
                precoPor: `R$ ${price.toFixed(2).replace(".", ",")}`,
                descontoBadge: discount > 0 ? `-${discount}% OFF` : "OFERTA DO DIA",
                imagem: safeImg,
                linkCatalogo: targetCatalogUrl
              };
            });
            const shift = (hourSeed % mapped.length + 1) % mapped.length;
            const rotated = [...mapped.slice(shift), ...mapped.slice(0, shift)];
            res.statusCode = 200;
            res.end(JSON.stringify(rotated));
            return;
          }
        }
      } catch {
      }
      res.statusCode = 200;
      res.end(JSON.stringify(fallbackCuratedAtacadao));
      return;
    }
    if (req.url && req.url.startsWith("/api/portals/extras")) {
      res.setHeader("Content-Type", "application/json");
      const cacheKey = "extra_portals_v1";
      const cached = apiResponseCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < 15 * 60 * 1e3) {
        res.statusCode = 200;
        res.end(cached.body);
        return;
      }
      const decodeHtml = (s) => s.replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#039;|&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&ndash;/g, "\u2013").replace(/&mdash;/g, "\u2014").replace(/\s+/g, " ").trim();
      const extractHeadingsFromHtml = (html, baseUrl, limit = 8, ignorePatterns = []) => {
        const items = [];
        const seen = /* @__PURE__ */ new Set();
        const isBadTitle = (t) => !t || t.length < 24 || t.length > 200 || /\[email|@|cdn-cgi|cookies|política de privacidade|cadernos|tábuas de marés|onde comer/i.test(t) || ignorePatterns.some((re) => re.test(t));
        const anchorRe = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
        let am;
        while ((am = anchorRe.exec(html)) !== null && items.length < limit) {
          const href = am[1];
          if (!href || href.includes("cdn-cgi") || href.startsWith("mailto:") || href.startsWith("#")) continue;
          const inner = am[2];
          const hMatch = inner.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i);
          if (!hMatch) continue;
          const title = decodeHtml(hMatch[1].replace(/<[^>]+>/g, " "));
          if (isBadTitle(title)) continue;
          const key = title.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          const fullLink = href.startsWith("http") ? href : new URL(href, baseUrl).toString();
          items.push({ title, link: fullLink });
        }
        if (items.length < limit) {
          const hRe = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi;
          let hm;
          while ((hm = hRe.exec(html)) !== null && items.length < limit) {
            const linkInH = hm[1].match(/<a[^>]+href=["']([^"']+)["'][^>]*>/i);
            const title = decodeHtml(hm[1].replace(/<[^>]+>/g, " "));
            if (isBadTitle(title)) continue;
            const key = title.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            const href = linkInH?.[1] || "";
            const fullLink = href ? href.startsWith("http") ? href : new URL(href, baseUrl).toString() : baseUrl;
            items.push({ title, link: fullLink });
          }
        }
        return items;
      };
      const fetchGoogleRss = async (query, limit = 8) => {
        try {
          const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
          const r = await fetch(url, {
            headers: { "User-Agent": "Mozilla/5.0 (compatible; RadioPortalBot/1.0)" },
            signal: AbortSignal.timeout(7e3)
          });
          if (!r.ok) return [];
          const xml = await r.text();
          const out = [];
          const itemRe = /<item>([\s\S]*?)<\/item>/gi;
          let m;
          while ((m = itemRe.exec(xml)) !== null && out.length < limit) {
            const block = m[1];
            const titleM = block.match(/<title>([\s\S]*?)<\/title>/i);
            const linkM = block.match(/<link>([\s\S]*?)<\/link>/i);
            let title = titleM ? decodeHtml(titleM[1].replace(/<!\[CDATA\[|\]\]>/g, "")) : "";
            title = title.replace(/\s+-\s+[^-]{2,50}$/, "").trim();
            const link = linkM ? linkM[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : "";
            if (title && title.length > 15 && !/^[-•]\s*ingressos\./i.test(title) && !/ingressos\.santosfc/i.test(title)) {
              out.push({ title, link });
            }
          }
          return out;
        } catch {
          return [];
        }
      };
      const fetchDirectHtml = async (url, ignorePatterns = []) => {
        try {
          const r = await fetch(url, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
              "Accept-Language": "pt-BR,pt;q=0.9"
            },
            signal: AbortSignal.timeout(7e3)
          });
          if (!r.ok) return [];
          const html = await r.text();
          return extractHeadingsFromHtml(html, url, 8, ignorePatterns);
        } catch {
          return [];
        }
      };
      const [jornaldaparaiba, natgeo, spfc, santosDirect, meutimao, palmeiras, santosRss] = await Promise.all([
        fetchDirectHtml("https://jornaldaparaiba.com.br/ultimas", [/mais lidas|últimas notícias|jornal da paraíba|verão na rede|carnaval na rede/i]),
        fetchDirectHtml("https://www.nationalgeographicbrasil.com/", [/mais national geographic|assine|newsletter|leia mais/i]),
        fetchDirectHtml("https://www.saopaulofc.net/noticias/", [/são paulo fc|seja sócio|loja oficial/i]),
        fetchDirectHtml("https://www.santosfc.com.br/artigos/", [/santos fc|seja sócio|sócio rei|santos store/i]),
        fetchGoogleRss('("Corinthians" OR "Meu Tim\xE3o") futebol', 8),
        fetchGoogleRss('("Palmeiras" OR "Verd\xE3o") futebol', 8),
        fetchGoogleRss('("Santos FC" OR "Peixe") futebol', 8)
      ]);
      const payload = {
        jornaldaparaiba: jornaldaparaiba.length > 0 ? jornaldaparaiba : await fetchGoogleRss("site:jornaldaparaiba.com.br", 8),
        natgeo: natgeo.length > 0 ? natgeo : await fetchGoogleRss("site:nationalgeographicbrasil.com", 8),
        meutimao,
        spfc: spfc.length > 0 ? spfc : await fetchGoogleRss('"S\xE3o Paulo FC" futebol', 8),
        palmeiras,
        santos: santosDirect.length > 0 ? santosDirect : santosRss
      };
      const bodyStr = JSON.stringify(payload);
      apiResponseCache.set(cacheKey, { body: bodyStr, ts: Date.now() });
      res.statusCode = 200;
      res.end(bodyStr);
      return;
    }
    if (req.url && (req.url === "/api/wgospel" || req.url.startsWith("/api/wgospel?"))) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedWg = apiResponseCache.get("wgospel_live");
      if (cachedWg && Date.now() - cachedWg.ts < 9e5) {
        res.end(cachedWg.body);
        return;
      }
      const decodeWg = (s) => s.replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const scrapeWg = async (url, fallbackList) => {
        try {
          const r = await fetch(url, {
            signal: AbortSignal.timeout(6500),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          if (r.ok) {
            const html = await r.text();
            const items = [];
            const seen = /* @__PURE__ */ new Set();
            const artRe = /<article[^>]*>([\s\S]*?)<\/article>/gi;
            let am;
            while ((am = artRe.exec(html)) !== null && items.length < 10) {
              const blk = am[1];
              const tM = blk.match(/<h[23][^>]*class="[^"]*entry-title[^"]*"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i) || blk.match(/<h[23][^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
              if (!tM) continue;
              const title = decodeWg(tM[2]);
              const link = tM[1];
              const pM = blk.match(/<div[^>]*class="[^"]*(?:entry-content|entry-summary|post-content)[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || blk.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
              const summary = pM ? decodeWg(pM[1]).slice(0, 190) : "";
              if (title && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                items.push({ title, summary, link });
              }
            }
            if (items.length === 0) {
              const hRe = /<h[23][^>]*class="[^"]*entry-title[^"]*"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
              let hm;
              while ((hm = hRe.exec(html)) !== null && items.length < 10) {
                const title = decodeWg(hm[2]);
                if (title && !seen.has(title.toLowerCase())) {
                  seen.add(title.toLowerCase());
                  items.push({ title, summary: "", link: hm[1] });
                }
              }
            }
            if (items.length > 0) return items;
          }
        } catch {
        }
        return fallbackList;
      };
      const [saudeUrgente, tempoDeRefletir] = await Promise.all([
        scrapeWg("https://www.wgospel.com/saudeurgente/", [
          { title: "De olho na glicose alta", summary: "Cuidados preventivos e h\xE1bitos alimentares equilibrados ajudam no controle glic\xEAmico di\xE1rio.", link: "https://www.wgospel.com/saudeurgente/" },
          { title: "\xD4mega 3 e preven\xE7\xE3o", summary: "Saiba como nutrientes essenciais fortalecem o sistema imunol\xF3gico e cardiovascular.", link: "https://www.wgospel.com/saudeurgente/" }
        ]),
        scrapeWg("https://www.wgospel.com/tempoderefletir/", [
          { title: "Unidade, diversidade e vitalidade!", summary: "Uma palavra de reflex\xE3o, f\xE9 e esperan\xE7a para fortalecer o cora\xE7\xE3o no dia de hoje.", link: "https://www.wgospel.com/tempoderefletir/" },
          { title: "Ele conhece minhas dores e minhas l\xE1grimas!", summary: "Mesmo nos momentos dif\xEDceis, o cuidado divino renova nossas for\xE7as.", link: "https://www.wgospel.com/tempoderefletir/" }
        ])
      ]);
      const bodyStr = JSON.stringify({ saudeUrgente, tempoDeRefletir });
      apiResponseCache.set("wgospel_live", { body: bodyStr, ts: Date.now() });
      res.end(bodyStr);
      return;
    }
    if (req.url && req.url.startsWith("/api/segredosdomundo/desenhos")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedSg = apiResponseCache.get("segredos_desenhos_live");
      if (cachedSg && Date.now() - cachedSg.ts < 36e5) {
        res.end(cachedSg.body);
        return;
      }
      try {
        const r = await fetch("https://segredosdomundo.r7.com/desenhos-antigos/", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const decodeSg = (s) => s.replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
          const desenhos = [];
          const headingRe = /<h3[^>]*>\s*\d+\.\s*([^<(]+?)(?:\s*\((\d{4})\))?\s*<\/h3>([\s\S]*?)(?=<h[23][^>]*>|$)/gi;
          let hm;
          while ((hm = headingRe.exec(html)) !== null && desenhos.length < 30) {
            const titulo = decodeSg(hm[1]);
            const ano = hm[2] || "Cl\xE1ssico";
            const section = hm[3] || "";
            const imgM = section.match(/data-(?:orig|large)-file=["']([^"']+)["']/i) || section.match(/<img[^>]+src=["']([^"']+)["']/i);
            let img = imgM ? imgM[1].replace(/&amp;/g, "&") : "";
            if (img.includes("data:image")) img = "";
            const pMatches = [...section.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)];
            let sinopse = "";
            for (const pm of pMatches) {
              const pt = decodeSg(pm[1]);
              if (pt.length > 35 && !pt.toLowerCase().includes("leia tamb\xE9m")) {
                sinopse = pt.slice(0, 220);
                break;
              }
            }
            if (titulo && img) {
              desenhos.push({
                titulo,
                ano,
                estudio: "Desenhos Antigos \u2022 R7",
                imagem: img,
                descricao: sinopse || `${titulo} marcou gera\xE7\xF5es como um dos maiores cl\xE1ssicos infantis da TV.`
              });
            }
          }
          if (desenhos.length > 0) {
            const bodyStr = JSON.stringify(desenhos);
            apiResponseCache.set("segredos_desenhos_live", { body: bodyStr, ts: Date.now() });
            res.end(bodyStr);
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify([]));
      return;
    }
    if (req.url && req.url.startsWith("/api/tudogostoso/receitas")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const nowSP = /* @__PURE__ */ new Date();
      const spDateKey = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(nowSP);
      const cacheKey = `tudogostoso_daily_${spDateKey}`;
      const cachedTg = apiResponseCache.get(cacheKey);
      if (cachedTg && Date.now() - cachedTg.ts < 6 * 36e5) {
        res.end(cachedTg.body);
        return;
      }
      try {
        const r = await fetch("https://www.tudogostoso.com.br/receitas", {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const hrefs = Array.from(new Set([...html.matchAll(/href="(https:\/\/www\.tudogostoso\.com\.br\/receita\/[^"]+)"/gi)].map((m) => m[1])));
          if (hrefs.length > 0) {
            const startOfYear = new Date(nowSP.getFullYear(), 0, 0).getTime();
            const dayOfYear = Math.floor((nowSP.getTime() - startOfYear) / 864e5);
            const chosenUrl = hrefs[dayOfYear % hrefs.length];
            const recResp = await fetch(chosenUrl, {
              signal: AbortSignal.timeout(5500),
              headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
            });
            if (recResp.ok) {
              const recHtml = await recResp.text();
              const ldScripts = [...recHtml.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
              for (const rawJson of ldScripts) {
                try {
                  const parsed = JSON.parse(rawJson);
                  const recipe = parsed["@type"] === "Recipe" ? parsed : Array.isArray(parsed["@graph"]) ? parsed["@graph"].find((x) => x["@type"] === "Recipe") : null;
                  if (recipe && recipe.name) {
                    const isoToMin = (iso) => {
                      const hm = String(iso || "").match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);
                      if (!hm) return "40 min";
                      const tot = parseInt(hm[1] || "0", 10) * 60 + parseInt(hm[2] || "0", 10);
                      return tot > 0 ? `${tot} min` : "40 min";
                    };
                    const ingredients = Array.isArray(recipe.recipeIngredient) ? recipe.recipeIngredient.slice(0, 6).join(", ") : "Ingredientes selecionados";
                    const payload = {
                      id: `tg_${spDateKey}`,
                      nome: String(recipe.name).trim(),
                      tempoPreparo: isoToMin(recipe.totalTime || recipe.prepTime || ""),
                      rendimento: String(recipe.recipeYield || "6 por\xE7\xF5es").trim(),
                      categoria: String(recipe.recipeCategory || "Receita do Dia").trim(),
                      ingredientesResumo: ingredients,
                      imagem: typeof recipe.image === "string" ? recipe.image : recipe.image?.url || "",
                      link: chosenUrl
                    };
                    const bodyStr = JSON.stringify(payload);
                    apiResponseCache.set(cacheKey, { body: bodyStr, ts: Date.now() });
                    res.end(bodyStr);
                    return;
                  }
                } catch {
                }
              }
            }
          }
        }
      } catch {
      }
      res.end(JSON.stringify(null));
      return;
    }
    if (req.url && req.url.startsWith("/api/icarros/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedIc = apiResponseCache.get("icarros_noticias_live");
      if (cachedIc && Date.now() - cachedIc.ts < 9e5) {
        res.end(cachedIc.body);
        return;
      }
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const direct = await fetch("https://www.icarros.com.br/noticias/", {
          signal: AbortSignal.timeout(4500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (direct.ok) {
          const html = await direct.text();
          for (const m of [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)]) {
            const t = m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            if (t.length > 22 && !seen.has(t.toLowerCase())) {
              seen.add(t.toLowerCase());
              items.push({ id: `ic_${items.length + 1}`, title: t, link: "https://www.icarros.com.br/noticias/" });
            }
            if (items.length >= 10) break;
          }
        }
      } catch {
      }
      if (items.length < 4) {
        try {
          const rss = await fetch("https://news.google.com/rss/search?q=site:icarros.com.br/noticias&hl=pt-BR&gl=BR&ceid=BR:pt-419", {
            signal: AbortSignal.timeout(5e3),
            headers: { "User-Agent": "Mozilla/5.0" }
          });
          if (rss.ok) {
            const xml = await rss.text();
            for (const it of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 12)) {
              const tM = it[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
              const lM = it[1].match(/<link>([\s\S]*?)<\/link>/i);
              const t = tM ? tM[1].replace(/<[^>]+>/g, "").replace(/\s+-\s+iCarros$/i, "").trim() : "";
              if (t.length > 20 && !seen.has(t.toLowerCase())) {
                seen.add(t.toLowerCase());
                items.push({ id: `ic_${items.length + 1}`, title: t, link: lM ? lM[1].trim() : "https://www.icarros.com.br/noticias/" });
              }
            }
          }
        } catch {
        }
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("icarros_noticias_live", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([
        { id: "ic_1", title: "iCarros: Confira os SUVs e hatches seminovos mais econ\xF4micos e valorizados do mercado em SP", link: "https://www.icarros.com.br/noticias/" },
        { id: "ic_2", title: "iCarros Not\xEDcias: Cuidados essenciais na compra de carros usados revisados e com garantia", link: "https://www.icarros.com.br/noticias/" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/webmotors/carros")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedWm = apiResponseCache.get("webmotors_sp_150k");
      if (cachedWm && Date.now() - cachedWm.ts < 12e5) {
        res.end(cachedWm.body);
        return;
      }
      try {
        const wmApiUrl = "https://www.webmotors.com.br/api/search/car?url=https://www.webmotors.com.br/carros-usados/sp/ate-150000%3Festadocidade%3DS%25C3%25A3o%2520Paulo%26tipoveiculo%3Dcarros-usados%26precoate%3D150000&actualPage=1&displayPerPage=24";
        const r = await fetch(wmApiUrl, {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const json = await r.json();
          const rawList = Array.isArray(json?.SearchResults) ? json.SearchResults : [];
          const cars = rawList.filter((c) => Number(c?.Prices?.Price || 0) > 0 && Number(c?.Prices?.Price || 0) <= 15e4).map((c) => {
            const make = c?.Specification?.Make?.Value || "";
            const model = c?.Specification?.Model?.Value || "";
            const version = c?.Specification?.Version?.Value || "";
            const year = c?.Specification?.YearModel || c?.Specification?.YearFabrication || "";
            const kmNum = Number(c?.Specification?.Odometer || 0);
            const kmFmt = kmNum > 0 ? `${kmNum.toLocaleString("pt-BR")} km` : "";
            const priceNum = Number(c?.Prices?.Price || 0);
            const priceFmt = priceNum.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
            const city = c?.Seller?.City || "S\xE3o Paulo";
            const rawPhoto = String(c?.Media?.Photos?.[0]?.PhotoPath || "").replace(/\\\\/g, "/").replace(/\\/g, "/").replace(/^\/+/, "");
            const imageUrl = rawPhoto ? `https://image.webmotors.com.br/_fotos/AnuncioUsados/gigante/${rawPhoto}` : "";
            const slugUrl = `https://www.webmotors.com.br/comprar/${make.toLowerCase().replace(/\s+/g, "-")}/${model.toLowerCase().replace(/\s+/g, "-")}/${c?.UniqueId || ""}`;
            return {
              id: String(c?.UniqueId || `${make}_${model}_${year}`),
              titulo: `${make} ${model}`.trim(),
              versao: version,
              ano: year ? String(year) : "",
              km: kmFmt,
              preco: priceFmt,
              cidade: `${city} - SP`,
              imagem: imageUrl,
              link: slugUrl
            };
          }).filter((c) => c.titulo && c.imagem);
          if (cars.length > 0) {
            const bodyStr = JSON.stringify(cars.slice(0, 18));
            apiResponseCache.set("webmotors_sp_150k", { body: bodyStr, ts: Date.now() });
            res.end(bodyStr);
            return;
          }
        }
      } catch {
      }
      res.end(JSON.stringify([
        {
          id: "wm_fb_1",
          titulo: "TOYOTA COROLLA ALTIS 2.0",
          versao: "FLEX AUTOM\xC1TICO",
          ano: "2021",
          km: "54.000 km",
          preco: "R$ 134.900",
          cidade: "S\xE3o Paulo - SP",
          imagem: "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=400&q=80",
          link: "https://www.webmotors.com.br/carros-usados/sp/precoate.150000"
        }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/espn/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedEspn = apiResponseCache.get("espn_futebol_br");
      if (cachedEspn && Date.now() - cachedEspn.ts < 6e5) {
        res.end(cachedEspn.body);
        return;
      }
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      const espnApis = [
        "https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/news?lang=pt",
        "https://site.api.espn.com/apis/site/v2/sports/soccer/conmebol.libertadores/news?lang=pt",
        "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?lang=pt",
        "https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/news?lang=pt"
      ];
      await Promise.allSettled(espnApis.map(async (u) => {
        try {
          const r = await fetch(u, { signal: AbortSignal.timeout(5500), headers: { "User-Agent": "Mozilla/5.0" } });
          if (!r.ok) return;
          const j = await r.json();
          const arts = Array.isArray(j?.articles) ? j.articles : [];
          for (const a of arts) {
            const title = String(a?.headline || "").replace(/\s+/g, " ").trim();
            const link = a?.links?.web?.href || "https://www.espn.com.br/futebol/";
            if (title && title.length > 15 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              items.push({ id: `espn_${items.length + 1}`, title, link });
            }
          }
        } catch {
        }
      }));
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items.slice(0, 20));
        apiResponseCache.set("espn_futebol_br", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([
        { id: "espn_1", title: "ESPN Futebol: Acompanhe os bastidores do Brasileir\xE3o, Libertadores e futebol europeu", link: "https://www.espn.com.br/futebol/" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/lance/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedLance = apiResponseCache.get("lance_mais_noticias");
      if (cachedLance && Date.now() - cachedLance.ts < 6e5) {
        res.end(cachedLance.body);
        return;
      }
      const decodeHtmlEntities2 = (s) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.lance.com.br/mais-noticias", {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const aRe = /<a[^>]*href="([^"]+\.html)"[^>]*>([\s\S]*?)<\/a>/gi;
          let m;
          while ((m = aRe.exec(html)) !== null && items.length < 20) {
            const hM = m[2].match(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/i);
            const title = decodeHtmlEntities2(hM ? hM[1] : m[2]);
            if (title.length > 22 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              const link = m[1].startsWith("http") ? m[1] : `https://www.lance.com.br${m[1]}`;
              items.push({ id: `lance_${items.length + 1}`, title, link });
            }
          }
          if (items.length === 0) {
            const hRe = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi;
            while ((m = hRe.exec(html)) !== null && items.length < 20) {
              const title = decodeHtmlEntities2(m[1]);
              if (title.length > 22 && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                items.push({ id: `lance_${items.length + 1}`, title, link: "https://www.lance.com.br/mais-noticias" });
              }
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("lance_mais_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "lance_1", title: "Lance!: \xDAltimas not\xEDcias do futebol brasileiro e mundial", link: "https://www.lance.com.br/mais-noticias" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/soledade/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedSol = apiResponseCache.get("soledade_noticias");
      if (cachedSol && Date.now() - cachedSol.ts < 12e4) {
        res.end(cachedSol.body);
        return;
      }
      const decodeHtmlEntities2 = (s) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const feedRes = await fetch("https://www.soledadenoticias.com.br/feeds/posts/default?alt=json&max-results=25", {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (feedRes.ok) {
          const feedJson = await feedRes.json();
          const entries = Array.isArray(feedJson?.feed?.entry) ? feedJson.feed.entry : [];
          for (const entry of entries) {
            const title = decodeHtmlEntities2(String(entry?.title?.$t || ""));
            const altLink = Array.isArray(entry?.link) ? entry.link.find((l) => l?.rel === "alternate")?.href : "";
            if (title.length > 14 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              items.push({
                id: `sol_${items.length + 1}`,
                title,
                link: altLink || "https://www.soledadenoticias.com.br/"
              });
            }
          }
        }
      } catch {
      }
      if (items.length < 5) {
        try {
          const r = await fetch("https://www.soledadenoticias.com.br/", {
            signal: AbortSignal.timeout(6500),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          if (r.ok) {
            const html = await r.text();
            const hRe = /<h[234][^>]*>([\s\S]*?)<\/h[234]>/gi;
            let m;
            while ((m = hRe.exec(html)) !== null && items.length < 25) {
              const hrefM = m[1].match(/href=["']([^"']+)["']/i);
              const title = decodeHtmlEntities2(m[1]);
              if (title.length > 22 && !/^(trending|pages|follow us|read more|as notícias de soledade)/i.test(title) && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                items.push({ id: `sol_${items.length + 1}`, title, link: hrefM ? hrefM[1] : "https://www.soledadenoticias.com.br/" });
              }
            }
          }
        } catch {
        }
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("soledade_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "sol_1", title: "Soledade Not\xEDcias: Acompanhe os destaques da Para\xEDba e do Brasil", link: "https://www.soledadenoticias.com.br/" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/correio24h/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedCor = apiResponseCache.get("correio24h_ultimas");
      if (cachedCor && Date.now() - cachedCor.ts < 6e5) {
        res.end(cachedCor.body);
        return;
      }
      const decodeHtmlEntities2 = (s) => s.replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.correio24horas.com.br/ultimas", {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const hRe = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi;
          let m;
          while ((m = hRe.exec(html)) !== null && items.length < 20) {
            const hrefM = m[1].match(/href=["']([^"']+)["']/i);
            const title = decodeHtmlEntities2(m[1]);
            if (title.length > 22 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              const rawL = hrefM ? hrefM[1] : "";
              const link = rawL ? rawL.startsWith("http") ? rawL : `https://www.correio24horas.com.br${rawL}` : "https://www.correio24horas.com.br/ultimas";
              items.push({ id: `c24_${items.length + 1}`, title, link });
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("correio24h_ultimas", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "c24_1", title: "Correio 24 Horas: \xDAltimas not\xEDcias da Bahia, Brasil e esportes", link: "https://www.correio24horas.com.br/ultimas" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/dazn/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedDazn = apiResponseCache.get("dazn_ptbr_news");
      if (cachedDazn && Date.now() - cachedDazn.ts < 9e5) {
        res.end(cachedDazn.body);
        return;
      }
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const rss = await fetch("https://news.google.com/rss/search?q=site:dazn.com/pt-BR/news&hl=pt-BR&gl=BR&ceid=BR:pt-419", {
          signal: AbortSignal.timeout(6e3),
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (rss.ok) {
          const xml = await rss.text();
          for (const it of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 18)) {
            const tM = it[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
            const lM = it[1].match(/<link>([\s\S]*?)<\/link>/i);
            const t = tM ? tM[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+-\s+DAZN$/i, "").trim() : "";
            if (t.length > 18 && !seen.has(t.toLowerCase())) {
              seen.add(t.toLowerCase());
              items.push({ id: `dazn_${items.length + 1}`, title: t, link: lM ? lM[1].trim() : "https://www.dazn.com/pt-BR/news" });
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("dazn_ptbr_news", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "dazn_1", title: "DAZN News: Destaques do futebol mundial, NBA, NFL e grandes competi\xE7\xF5es", link: "https://www.dazn.com/pt-BR/news" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/onefootball/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedOf = apiResponseCache.get("onefootball_ptbr");
      if (cachedOf && Date.now() - cachedOf.ts < 6e5) {
        res.end(cachedOf.body);
        return;
      }
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://onefootball.com/pt-br/inicio", {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const nm = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
          if (nm && nm[1]) {
            const rawJson = nm[1];
            for (const tm of rawJson.matchAll(/"title":"((?:[^"\\]|\\.){22,150})"/g)) {
              const decoded = tm[1].replace(/\\"/g, '"').replace(/\\u0026/g, "&").trim();
              if (decoded && !/^(Início|Jogos|Times|Competições|OneFootball)/i.test(decoded) && !seen.has(decoded.toLowerCase())) {
                seen.add(decoded.toLowerCase());
                items.push({ id: `of_${items.length + 1}`, title: decoded, link: "https://onefootball.com/pt-br/inicio" });
              }
              if (items.length >= 18) break;
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("onefootball_ptbr", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "of_1", title: "OneFootball: Not\xEDcias em tempo real do futebol brasileiro e internacional", link: "https://onefootball.com/pt-br/inicio" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/futebolnatv/jogos")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedFntv = apiResponseCache.get("futebolnatv_jogos");
      if (cachedFntv && Date.now() - cachedFntv.ts < 12e4) {
        res.end(cachedFntv.body);
        return;
      }
      const games = [];
      try {
        const r = await fetch("https://www.futebolnatv.com.br/", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const artRe = /<article\s+class="match"[^>]*data-ts="(\d+)"[^>]*data-status="([^"]*)"[^>]*>([\s\S]*?)<\/article>/gi;
          let m;
          while ((m = artRe.exec(html)) !== null && games.length < 40) {
            const ts = parseInt(m[1], 10);
            const statusAttr = m[2] || "";
            const block = m[3];
            const hrefM = block.match(/<a[^>]+href="([^"]+)"/i);
            const leagueM = block.match(/<div class="m-head">[\s\S]*?<p>([\s\S]*?)<\/p>/i);
            const timeM = block.match(/<div class="m-time">[\s\S]*?<strong>([^<]+)<\/strong>/i);
            const teams = [...block.matchAll(/<div class="m-team[^"]*">[\s\S]*?<img[^>]+src="([^"]+)"[^>]*>[\s\S]*?<span class="m-name">([^<]+)<\/span>/gi)];
            const channels = [...block.matchAll(/<div class="m-channels">([\s\S]*?)<\/div>/gi)].flatMap((cm) => [...cm[1].matchAll(/<b>([^<]+)<\/b>/gi)].map((bm) => bm[1].trim()));
            if (teams.length >= 2) {
              const leagueText = leagueM ? leagueM[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "Futebol";
              const timeText = timeM ? timeM[1].trim() : "";
              const homeLogoRaw = teams[0][1];
              const homeLogo = homeLogoRaw.includes("futebolnatv.com.br") ? "" : homeLogoRaw;
              const homeName = teams[0][2].trim();
              const awayLogoRaw = teams[1][1];
              const awayLogo = awayLogoRaw.includes("futebolnatv.com.br") ? "" : awayLogoRaw;
              const awayName = teams[1][2].trim();
              const ondeAssistir = Array.from(new Set(channels)).join(" \u2022 ") || "Transmiss\xE3o a confirmar";
              games.push({
                id: `fntv_${ts}_${homeName}`,
                ts,
                utcTime: !isNaN(ts) ? new Date(ts * 1e3).toISOString() : void 0,
                status: statusAttr,
                isLive: statusAttr === "live" || statusAttr === "in",
                isFinished: statusAttr === "finished" || statusAttr === "post",
                league: leagueText,
                time: timeText,
                homeName,
                homeLogo,
                awayName,
                awayLogo,
                ondeAssistir,
                link: hrefM ? `https://www.futebolnatv.com.br${hrefM[1]}` : "https://www.futebolnatv.com.br/"
              });
            }
          }
        }
      } catch {
      }
      if (games.length > 0) {
        const bodyStr = JSON.stringify(games);
        apiResponseCache.set("futebolnatv_jogos", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([]));
      return;
    }
    if (req.url && req.url.startsWith("/api/bibliotecadopregador/pregacoes")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedBib = apiResponseCache.get("biblioteca_pregacoes_recentes");
      if (cachedBib && Date.now() - cachedBib.ts < 18e5) {
        res.end(cachedBib.body);
        return;
      }
      const decodeBib = (s) => s.replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://bibliotecadopregador.com.br/pregacoes-recentes/", {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const hRe = /<h[23][^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h[23]>/gi;
          let m;
          while ((m = hRe.exec(html)) !== null && items.length < 25) {
            const tema = decodeBib(m[2]);
            const link = m[1];
            if (tema.length > 10 && link.includes("bibliotecadopregador") && !seen.has(tema.toLowerCase())) {
              seen.add(tema.toLowerCase());
              items.push({ id: `bib_${items.length + 1}`, tema, link });
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("biblioteca_pregacoes_recentes", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([
        { id: "bib_1", tema: "Esbo\xE7os e Prega\xE7\xF5es Recentes na Biblioteca do Pregador", link: "https://bibliotecadopregador.com.br/pregacoes-recentes/" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/palcomp3/gospel")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedGospel = apiResponseCache.get("top_gospel_audio_list");
      if (cachedGospel && Date.now() - cachedGospel.ts < 18e5) {
        res.end(cachedGospel.body);
        return;
      }
      const tracks = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://itunes.apple.com/br/rss/topsongs/genre=22/limit=25/json", {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (r.ok) {
          const json = await r.json();
          const entries = Array.isArray(json?.feed?.entry) ? json.feed.entry : [];
          for (const e of entries) {
            const title = String(e?.["im:name"]?.label || "").trim();
            const artist = String(e?.["im:artist"]?.label || "").trim();
            const links = Array.isArray(e?.link) ? e.link : [];
            const audioLink = links.find((l) => l?.attributes?.type?.includes("audio"))?.attributes?.href || "";
            const key = `${artist} - ${title}`.toLowerCase();
            if (title && artist && audioLink && !seen.has(key)) {
              seen.add(key);
              tracks.push({
                id: `gospel_${tracks.length + 1}`,
                artist,
                title,
                audioUrl: audioLink
              });
            }
          }
        }
      } catch {
      }
      if (tracks.length > 0) {
        const bodyStr = JSON.stringify(tracks);
        apiResponseCache.set("top_gospel_audio_list", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([]));
      return;
    }
    if (req.url && req.url.startsWith("/api/suno/playlists")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedSuno = apiResponseCache.get("suno_10_playlists");
      if (cachedSuno && Date.now() - cachedSuno.ts < 18e5) {
        res.end(cachedSuno.body);
        return;
      }
      const playlistIds = [
        "7a8259af-549e-47f3-874e-6d0f1d76e272",
        "bd3f2dc3-f13a-4666-b4b5-6034a8533faa",
        "ca1838a1-5fbe-4b47-bd73-f964bf2b5464",
        "1b4f681c-3df9-471a-be39-b66c67150727",
        "eebc05ec-1509-4526-9030-02e43bb544d3",
        "be0cf4e4-92cb-42cb-a79d-91223fb18a9b",
        "37e7cf90-4c91-48d4-8abe-964985438f57",
        "61ad1d1c-3c73-4fe8-a8b4-d88a82dbf020",
        "d8fe5bab-da66-4ac4-9fc9-d36b49ebd96c",
        "b1ff9815-583c-4115-a03d-1eed59c967f8"
      ];
      const allTracks = [];
      const seenIds = /* @__PURE__ */ new Set();
      const perPlaylistClips = [];
      await Promise.allSettled(playlistIds.map(async (pid) => {
        try {
          const r = await fetch(`https://studio-api.prod.suno.com/api/playlist/${pid}`, {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0" }
          });
          if (!r.ok) return;
          const j = await r.json();
          const plName = String(j?.name || "Sucesso Suno").trim();
          const clips = Array.isArray(j?.playlist_clips) ? j.playlist_clips : [];
          const parsed = [];
          for (const item of clips) {
            const c = item?.clip;
            if (!c?.id || !c?.title || seenIds.has(c.id)) continue;
            seenIds.add(c.id);
            parsed.push({
              id: `suno_${c.id}`,
              clipId: c.id,
              title: String(c.title).trim(),
              artist: String(c.display_name || c.handle || "Suno Hits").trim(),
              playlistName: plName,
              audioUrl: `/api/suno/audio?id=${encodeURIComponent(c.id)}`
            });
          }
          if (parsed.length > 0) perPlaylistClips.push(parsed);
        } catch {
        }
      }));
      const maxLen = Math.max(0, ...perPlaylistClips.map((l) => l.length));
      for (let i = 0; i < maxLen; i++) {
        for (const list of perPlaylistClips) {
          if (list[i]) allTracks.push(list[i]);
        }
      }
      if (allTracks.length > 0) {
        const bodyStr = JSON.stringify(allTracks);
        apiResponseCache.set("suno_10_playlists", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([]));
      return;
    }
    if (req.url && req.url.startsWith("/api/osvigaristas/frases")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedVig = apiResponseCache.get("osvigaristas_frases");
      if (cachedVig && Date.now() - cachedVig.ts < 36e5) {
        res.end(cachedVig.body);
        return;
      }
      const quotes = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const ar = await fetch("https://web.archive.org/web/20220125144558id_/https://www.osvigaristas.com.br/frases/engracadas/", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" }
        });
        if (ar.ok) {
          const html = await ar.text();
          const nm = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
          if (nm && nm[1]) {
            const parsed = JSON.parse(nm[1]);
            const qArr = parsed?.props?.pageProps?.quotes || [];
            for (const q of qArr) {
              const text = String(q?.quote || "").replace(/\s+/g, " ").trim();
              if (text.length > 10 && !seen.has(text.toLowerCase())) {
                seen.add(text.toLowerCase());
                quotes.push({ id: `vig_${quotes.length + 1}`, quote: text, author: q?.created_by || "" });
              }
            }
          }
        }
      } catch {
      }
      if (quotes.length > 0) {
        const bodyStr = JSON.stringify(quotes);
        apiResponseCache.set("osvigaristas_frases", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([
        { id: "vig_1", quote: "A pregui\xE7a \xE9 a m\xE3e de todos os v\xEDcios, e como m\xE3e, ela merece respeito." },
        { id: "vig_2", quote: "O dinheiro n\xE3o traz felicidade, mas paga a internet para voc\xEA procurar onde ela est\xE1." },
        { id: "vig_3", quote: "Se a vida te der lim\xF5es, pe\xE7a sal e tequila antes de reclamar." }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/noticiasdatv/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedNdtv = apiResponseCache.get("noticias_da_tv_live_v2");
      if (cachedNdtv && Date.now() - cachedNdtv.ts < 6e5) {
        res.end(cachedNdtv.body);
        return;
      }
      const decodeNdtv = (s) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const scrapeNdtv = async (pageUrl, prefix, rssQuery) => {
        const list = [];
        const seen = /* @__PURE__ */ new Set();
        try {
          const r = await fetch(pageUrl, {
            signal: AbortSignal.timeout(6500),
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
              "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
            }
          });
          if (r.ok) {
            const html = await r.text();
            const aRe = /<a[^>]+href=["']([^"']*\/noticia\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
            let m;
            while ((m = aRe.exec(html)) !== null && list.length < 22) {
              const title = decodeNdtv(m[2]);
              if (title.length > 20 && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                const link = m[1].startsWith("http") ? m[1] : `https://noticiasdatv.uol.com.br${m[1]}`;
                list.push({ id: `${prefix}_${list.length + 1}`, title, link });
              }
            }
          }
        } catch {
        }
        if (list.length === 0 && rssQuery) {
          try {
            const rss = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(rssQuery)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`, {
              signal: AbortSignal.timeout(6e3),
              headers: { "User-Agent": "Mozilla/5.0" }
            });
            if (rss.ok) {
              const xml = await rss.text();
              for (const it of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 18)) {
                const tM = it[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
                const lM = it[1].match(/<link>([\s\S]*?)<\/link>/i);
                const t = decodeNdtv(tM ? tM[1] : "").replace(/\s+-\s+Not[íi]cias da TV$/i, "").trim();
                if (t.length > 18 && !seen.has(t.toLowerCase())) {
                  seen.add(t.toLowerCase());
                  list.push({ id: `${prefix}_${list.length + 1}`, title: t, link: lM ? lM[1].trim() : pageUrl });
                }
              }
            }
          } catch {
          }
        }
        return list;
      };
      const [todas, series, celebridades, televisao] = await Promise.all([
        scrapeNdtv("https://noticiasdatv.uol.com.br/todas-as-noticias/", "ndtv_all", "site:noticiasdatv.uol.com.br"),
        scrapeNdtv("https://noticiasdatv.uol.com.br/canal/series-3", "ndtv_ser", "site:noticiasdatv.uol.com.br/noticia/series"),
        scrapeNdtv("https://noticiasdatv.uol.com.br/canal/celebridades-5", "ndtv_cel", "site:noticiasdatv.uol.com.br/noticia/celebridades"),
        scrapeNdtv("https://noticiasdatv.uol.com.br/canal/televisao-1", "ndtv_tv", "site:noticiasdatv.uol.com.br/noticia/televisao")
      ]);
      const payload = {
        todas: todas.length > 0 ? todas : [{ id: "ndtv_all_1", title: "Not\xEDcias da TV: Bastidores das novelas, realities e televis\xE3o brasileira", link: "https://noticiasdatv.uol.com.br/todas-as-noticias/" }],
        series: series.length > 0 ? series : [{ id: "ndtv_ser_1", title: "S\xE9ries em destaque na TV e no streaming", link: "https://noticiasdatv.uol.com.br/canal/series-3" }],
        celebridades: celebridades.length > 0 ? celebridades : [{ id: "ndtv_cel_1", title: "Celebridades: novidades dos famosos e entretenimento", link: "https://noticiasdatv.uol.com.br/canal/celebridades-5" }],
        televisao: televisao.length > 0 ? televisao : [{ id: "ndtv_tv_1", title: "Televis\xE3o: novidades da TV aberta, bastidores e audi\xEAncias", link: "https://noticiasdatv.uol.com.br/canal/televisao-1" }]
      };
      const bodyStr = JSON.stringify(payload);
      if (todas.length > 0 || series.length > 0 || celebridades.length > 0 || televisao.length > 0) {
        apiResponseCache.set("noticias_da_tv_live_v2", { body: bodyStr, ts: Date.now() });
      }
      res.end(bodyStr);
      return;
    }
    if (req.url && req.url.startsWith("/api/govsaude/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedGov = apiResponseCache.get("gov_saude_noticias");
      if (cachedGov && Date.now() - cachedGov.ts < 6e5) {
        res.end(cachedGov.body);
        return;
      }
      const decodeGov = (s) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.gov.br/saude/pt-br/assuntos/noticias", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const hRe = /<h[23][^>]*>[\s\S]*?<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h[23]>/gi;
          let m;
          while ((m = hRe.exec(html)) !== null && items.length < 20) {
            const title = decodeGov(m[2]);
            if (title.length > 20 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              const link = m[1].startsWith("http") ? m[1] : `https://www.gov.br${m[1]}`;
              items.push({ id: `govs_${items.length + 1}`, title, link });
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("gov_saude_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "govs_1", title: "Minist\xE9rio da Sa\xFAde: Acompanhe a\xE7\xF5es do SUS e campanhas nacionais de sa\xFAde", link: "https://www.gov.br/saude/pt-br/assuntos/noticias" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/exame/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedExame = apiResponseCache.get("exame_ultimas_noticias");
      if (cachedExame && Date.now() - cachedExame.ts < 6e5) {
        res.end(cachedExame.body);
        return;
      }
      const decodeEx = (s) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://exame.com/ultimas-noticias/", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const hRe = /<h[23][^>]*>[\s\S]*?<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h[23]>/gi;
          let m;
          while ((m = hRe.exec(html)) !== null && items.length < 25) {
            const title = decodeEx(m[2]);
            if (title.length > 20 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              const link = m[1].startsWith("http") ? m[1] : `https://exame.com${m[1]}`;
              items.push({ id: `exame_${items.length + 1}`, title, link });
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("exame_ultimas_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "exame_1", title: "Exame: Economia, neg\xF3cios, mercado e inova\xE7\xE3o no Brasil e no mundo", link: "https://exame.com/ultimas-noticias/" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/wgospel/oracoes")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedOro = apiResponseCache.get("wgospel_oroporvoce_audios");
      if (cachedOro && Date.now() - cachedOro.ts < 18e5) {
        res.end(cachedOro.body);
        return;
      }
      const decodeOro = (s) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const prayers = [];
      try {
        const listRes = await fetch("https://www.wgospel.com/oroporvoce/", {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
        });
        if (listRes.ok) {
          const listHtml = await listRes.text();
          const bodyStart = listHtml.indexOf("<body");
          const body = bodyStart !== -1 ? listHtml.slice(bodyStart) : listHtml;
          const candidates = [];
          const seenHref = /* @__PURE__ */ new Set();
          const artRe = /<h[23][^>]*>[\s\S]*?<a[^>]*href=["'](https:\/\/www\.wgospel\.com\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h[23]>/gi;
          let m;
          while ((m = artRe.exec(body)) !== null && candidates.length < 8) {
            const href = m[1];
            const title = decodeOro(m[2]);
            if (href && !seenHref.has(href) && !href.includes("/oroporvoce")) {
              seenHref.add(href);
              candidates.push({ href, title });
            }
          }
          await Promise.allSettled(candidates.map(async (c, idx) => {
            try {
              const pr = await fetch(c.href, {
                signal: AbortSignal.timeout(5500),
                headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
              });
              if (!pr.ok) return;
              const pHtml = await pr.text();
              const mp3M = pHtml.match(/https?:\/\/[^"'<>\s]+\.(?:mp3|m4a)/i);
              if (!mp3M) return;
              let title = c.title;
              if (!title) {
                const h1M = pHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
                title = h1M ? decodeOro(h1M[1]) : "Ora\xE7\xE3o do Dia";
              }
              prayers.push({
                id: `oracao_${idx + 1}`,
                title,
                audioUrl: mp3M[0],
                link: c.href
              });
            } catch {
            }
          }));
        }
      } catch {
      }
      if (prayers.length > 0) {
        const bodyStr = JSON.stringify(prayers);
        apiResponseCache.set("wgospel_oroporvoce_audios", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([
        { id: "oracao_1", title: "Pai, sei que tenho valor!", audioUrl: "https://www.eucompartilho.com/Oracao/novembro2026_mp3/Prog3342.mp3", link: "https://www.wgospel.com/pai-sei-que-tenho-valor/" },
        { id: "oracao_2", title: "Pai, preciso de al\xEDvio!", audioUrl: "https://www.eucompartilho.com/Oracao/novembro2026_mp3/Prog3341.mp3", link: "https://www.wgospel.com/pai-preciso-de-alivio/" },
        { id: "oracao_3", title: "Pai, livra-me do passado acusador!", audioUrl: "https://www.eucompartilho.com/Oracao/novembro2026_mp3/Prog3340.mp3", link: "https://www.wgospel.com/pai-livra-me-do-passado-acusador/" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/billboard/hot-100-top3")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const epoch1h = Math.floor(Date.now() / (1 * 3600 * 1e3));
      const cacheKey = `billboard_hot100_v2_epoch_${epoch1h}`;
      const cachedBb = apiResponseCache.get(cacheKey);
      if (cachedBb && Date.now() - cachedBb.ts < 25 * 60 * 1e3) {
        res.end(cachedBb.body);
        return;
      }
      const decodeHtmlEntity = (s) => {
        let out = String(s || "");
        for (let pass = 0; pass < 2; pass++) {
          out = out.replace(/<[^>]*>/g, "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;|&rsquo;|&lsquo;/g, "'").replace(/&nbsp;/g, " ");
        }
        return out.replace(/\s+/g, " ").trim();
      };
      let pool = [];
      try {
        const chartCache = apiResponseCache.get("billboard_hot100_raw_pool_v2");
        if (chartCache && Date.now() - chartCache.ts < 30 * 60 * 1e3) {
          pool = JSON.parse(chartCache.body);
        } else {
          const bRes = await fetch("https://www.billboard.com/charts/hot-100/", {
            signal: AbortSignal.timeout(7500),
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
              "Accept-Language": "en-US,en;q=0.9"
            }
          });
          if (bRes.ok) {
            const html = await bRes.text();
            const chunks = html.split(/class=["']o-chart-results-list-row-container/i).slice(1, 65);
            for (let idx = 0; idx < chunks.length; idx++) {
              const block = chunks[idx];
              const titleM = block.match(/<h3[^>]*id=["']title-of-a-story["'][^>]*>([\s\S]*?)<\/h3>/i);
              if (!titleM) continue;
              const songTitle = decodeHtmlEntity(titleM[1]);
              const afterH3 = block.slice(block.indexOf(titleM[0]) + titleM[0].length);
              const artistM = afterH3.match(/<span[^>]*class=["'][^"']*c-label[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
              const artistName = artistM ? decodeHtmlEntity(artistM[1]) : "";
              const imgM = block.match(/(?:data-lazy-src|src)=["'](https:\/\/charts-static\.billboard\.com\/img\/[^"']+)["']/i);
              const coverUrl = imgM ? imgM[1] : "";
              if (songTitle && artistName && artistName !== "-" && !/^\d+$/.test(artistName)) {
                pool.push({
                  name: songTitle,
                  artist: artistName,
                  cover: coverUrl,
                  chartRank: idx + 1
                });
              }
            }
            if (pool.length >= 9) {
              apiResponseCache.set("billboard_hot100_raw_pool_v2", {
                body: JSON.stringify(pool),
                ts: Date.now()
              });
            }
          }
        }
      } catch {
      }
      if (pool.length < 6) {
        pool = [
          { name: "Ordinary", artist: "Alex Warren", cover: "", chartRank: 1 },
          { name: "Die With A Smile", artist: "Lady Gaga & Bruno Mars", cover: "", chartRank: 2 },
          { name: "Luther", artist: "Kendrick Lamar & SZA", cover: "", chartRank: 3 },
          { name: "Birds Of A Feather", artist: "Billie Eilish", cover: "", chartRank: 4 },
          { name: "APT.", artist: "ROSE & Bruno Mars", cover: "", chartRank: 5 },
          { name: "A Bar Song (Tipsy)", artist: "Shaboozey", cover: "", chartRank: 6 },
          { name: "Lose Control", artist: "Teddy Swims", cover: "", chartRank: 7 },
          { name: "Espresso", artist: "Sabrina Carpenter", cover: "", chartRank: 8 },
          { name: "Beautiful Things", artist: "Benson Boone", cover: "", chartRank: 9 },
          { name: "That\u2019s So True", artist: "Gracie Abrams", cover: "", chartRank: 10 },
          { name: "DTMF", artist: "Bad Bunny", cover: "", chartRank: 11 },
          { name: "Nokia", artist: "Drake", cover: "", chartRank: 12 },
          { name: "Pink Pony Club", artist: "Chappell Roan", cover: "", chartRank: 13 },
          { name: "Anxiety", artist: "Doechii", cover: "", chartRank: 14 },
          { name: "Blue Strips", artist: "Jessie Murph", cover: "", chartRank: 15 }
        ];
      }
      let recentKeys = [];
      try {
        const recCache = apiResponseCache.get("billboard_recent_picked_keys_v2");
        if (recCache) recentKeys = JSON.parse(recCache.body);
      } catch {
      }
      const songKey = (s) => `${s.name.toLowerCase().trim()}__${s.artist.toLowerCase().trim()}`;
      const freshPool = pool.filter((s) => !recentKeys.includes(songKey(s)));
      const activePool = freshPool.length >= 3 ? freshPool : pool;
      const picked = [];
      const startIdx = epoch1h * 3 % activePool.length;
      for (let offset = 0; offset < activePool.length && picked.length < 3; offset++) {
        const cand = activePool[(startIdx + offset) % activePool.length];
        if (!picked.some((p) => songKey(p) === songKey(cand))) {
          picked.push(cand);
        }
      }
      const updatedRecent = [...recentKeys, ...picked.map(songKey)].slice(-Math.max(9, Math.min(24, pool.length - 3)));
      apiResponseCache.set("billboard_recent_picked_keys_v2", {
        body: JSON.stringify(updatedRecent),
        ts: Date.now()
      });
      const enriched = await Promise.all(
        picked.map(async (item, idx) => {
          let cover = item.cover || "";
          let preview = "";
          let album = `${item.name} \u2014 Billboard Hot 100`;
          try {
            const cleanArtistSearch = item.artist.replace(/\s+(Featuring|Feat\.?|With|&|X)\s+.*/i, "").trim();
            const q = encodeURIComponent(`${item.name} ${cleanArtistSearch}`);
            const itRes = await fetch(`https://itunes.apple.com/search?term=${q}&entity=song&limit=1`, {
              signal: AbortSignal.timeout(4e3)
            });
            if (itRes.ok) {
              const itData = await itRes.json();
              const hit = itData?.results?.[0];
              if (hit) {
                if (hit.artworkUrl100) {
                  cover = hit.artworkUrl100.replace("100x100bb", "600x600bb");
                }
                if (hit.previewUrl) {
                  preview = hit.previewUrl;
                }
                if (hit.collectionName) {
                  album = hit.collectionName;
                }
              }
            }
          } catch {
          }
          return {
            id: `bb_${epoch1h}_${idx + 1}`,
            name: item.name,
            artist: item.artist,
            album,
            cover,
            preview,
            chartRank: item.chartRank
          };
        })
      );
      const bodyStr = JSON.stringify({
        epoch1h,
        epoch3h: epoch1h,
        rotatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        tracks: enriched
      });
      apiResponseCache.set(cacheKey, { body: bodyStr, ts: Date.now() });
      res.end(bodyStr);
      return;
    }
    if (req.url && req.url.startsWith("/api/sbtsports/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedSbt = apiResponseCache.get("sbtsports_noticias");
      if (cachedSbt && Date.now() - cachedSbt.ts < 6e5) {
        res.end(cachedSbt.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      const fetchSbtPage = async (pageUrl) => {
        try {
          const r = await fetch(pageUrl, {
            signal: AbortSignal.timeout(6e3),
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            }
          });
          if (!r.ok) return;
          const html = await r.text();
          const re = /<(?:h2|h3|h4)[^>]*>([\s\S]*?)<\/(?:h2|h3|h4)>|<a[^>]*href=["'](https?:\/\/sports\.sbt\.com\.br\/noticia\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
          let m;
          while ((m = re.exec(html)) !== null && items.length < 18) {
            const rawBlock = m[1] || m[3] || "";
            const hrefMatch = m[2] ? m[2] : rawBlock.match(/href=["']([^"']+)["']/i)?.[1] || "";
            const title = decodeHtml(rawBlock);
            if (!title || title.length < 22 || title.length > 180) continue;
            if (/^(menu|home|not[íi]cias|esportes|assista|aovivo|ao vivo|sbt sports)$/i.test(title)) continue;
            const key = title.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            const fullLink = hrefMatch ? hrefMatch.startsWith("http") ? hrefMatch : `https://sports.sbt.com.br${hrefMatch.startsWith("/") ? "" : "/"}${hrefMatch}` : "https://sports.sbt.com.br/noticias";
            items.push({ id: `sbt_${items.length + 1}`, title, link: fullLink });
          }
        } catch {
        }
      };
      await Promise.all([
        fetchSbtPage("https://sports.sbt.com.br/noticias"),
        fetchSbtPage("https://sports.sbt.com.br/")
      ]);
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("sbtsports_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([
        { id: "sbt_1", title: "SBT Sports \u2014 Acompanhe as \xFAltimas not\xEDcias do futebol brasileiro, Champions League e Libertadores", link: "https://sports.sbt.com.br/noticias" },
        { id: "sbt_2", title: "SBT Sports \u2014 Destaques da rodada, mercado da bola e bastidores dos principais clubes", link: "https://sports.sbt.com.br/" }
      ]));
      return;
    }
    if (req.url && req.url.startsWith("/api/gazetadopovo/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedGp = apiResponseCache.get("gazetadopovo_noticias");
      if (cachedGp && Date.now() - cachedGp.ts < 6e5) {
        res.end(cachedGp.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.gazetadopovo.com.br/", {
          signal: AbortSignal.timeout(6500),
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
          }
        });
        if (r.ok) {
          const html = await r.text();
          const re = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi;
          let m;
          while ((m = re.exec(html)) !== null && items.length < 18) {
            const block = m[1];
            const title = decodeHtml(block);
            if (!title || title.length < 22 || title.length > 180) continue;
            const key = title.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            const hrefM = block.match(/href=["']([^"']+)["']/i);
            const rawHref = hrefM ? hrefM[1] : "";
            const link = rawHref ? rawHref.startsWith("http") ? rawHref : `https://www.gazetadopovo.com.br${rawHref.startsWith("/") ? "" : "/"}${rawHref}` : "https://www.gazetadopovo.com.br/";
            items.push({ id: `gp_${items.length + 1}`, title, link });
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("gazetadopovo_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([
        { id: "gp_1", title: "Gazeta do Povo \u2014 Principais not\xEDcias do Brasil, pol\xEDtica, economia e an\xE1lise do dia", link: "https://www.gazetadopovo.com.br/" }
      ]));
      return;
    }
    if (req.url && req.url.split("?")[0] === "/api/youtube/playlist") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const urlObj = new URL(req.url, "http://localhost");
      const playlistId = (urlObj.searchParams.get("id") || "PLR8zUJ7i_OE8").replace(/[^a-zA-Z0-9_-]/g, "") || "PLR8zUJ7i_OE8";
      const cacheKey = `yt_playlist_${playlistId}`;
      const cachedYt = apiResponseCache.get(cacheKey);
      if (cachedYt && Date.now() - cachedYt.ts < 9e5) {
        res.end(cachedYt.body);
        return;
      }
      const videos = [];
      const seenIds = /* @__PURE__ */ new Set();
      try {
        const feedRes = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`, {
          signal: AbortSignal.timeout(5500),
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (feedRes.ok) {
          const xml = await feedRes.text();
          const entries = xml.split("<entry>").slice(1);
          for (const entry of entries) {
            const idM = entry.match(/<yt:videoId>([a-zA-Z0-9_-]{11})<\/yt:videoId>/i);
            const titleM = entry.match(/<title>([\s\S]*?)<\/title>/i);
            if (idM && !seenIds.has(idM[1])) {
              seenIds.add(idM[1]);
              videos.push({
                id: idM[1],
                title: titleM ? titleM[1].replace(/<[^>]*>/g, "").trim() : ""
              });
            }
          }
        }
      } catch {
      }
      if (videos.length === 0) {
        try {
          const pageRes = await fetch(`https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`, {
            signal: AbortSignal.timeout(5500),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
          });
          if (pageRes.ok) {
            const html = await pageRes.text();
            const vidRe = /"videoId"\s*:\s*"([a-zA-Z0-9_-]{11})"/g;
            let vm;
            while ((vm = vidRe.exec(html)) !== null && videos.length < 30) {
              if (!seenIds.has(vm[1])) {
                seenIds.add(vm[1]);
                videos.push({ id: vm[1], title: "" });
              }
            }
          }
        } catch {
        }
      }
      if (videos.length === 0 && playlistId === "PLR8zUJ7i_OE8") {
        ["8cw5PxrwlIc", "IosSOIjyFfQ", "jSgXJiATxPg", "RN8EHtx7f30", "woL19InsOoM", "WpX6N9GXxS0", "fZ7AwBdAWW0", "bbkK7PmSZ9E", "_ajV1MfZLrA", "C1YRXa5xvq4"].forEach((id) => {
          videos.push({ id, title: "" });
        });
      }
      const bodyStr = JSON.stringify({ playlistId, videos });
      if (videos.length > 0) {
        apiResponseCache.set(cacheKey, { body: bodyStr, ts: Date.now() });
      }
      res.end(bodyStr);
      return;
    }
    if (req.url && req.url.startsWith("/api/otempo/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedOt = apiResponseCache.get("otempo_noticias_v2");
      if (cachedOt && Date.now() - cachedOt.ts < 18e4) {
        res.end(cachedOt.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const scrapeOTempoPage = async (url, prefix, filterOutInst = false) => {
        const list = [];
        const seen = /* @__PURE__ */ new Set();
        try {
          const r = await fetch(url, {
            signal: AbortSignal.timeout(9500),
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
              "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              "Accept-Language": "pt-BR,pt;q=0.9"
            }
          });
          if (r.ok) {
            const html = await r.text();
            const aRe = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
            let m;
            while ((m = aRe.exec(html)) !== null && list.length < 24) {
              const href = m[1];
              if (!href || !href.includes("/202") && !href.includes("/sports/") && !/\/(?:brasil|cidades|politica|economia|mundo|entretenimento|superfc)\//i.test(href)) continue;
              if (filterOutInst && /\/(?:sports|superfc)\//i.test(href)) continue;
              const title = decodeHtml(m[2]);
              if (title.length > 24 && !/login|crie uma conta|termos|privacidade|anuncie|cadastre-se|assine/i.test(title) && (!filterOutInst || !/o tempo celebra trajet|expande suas opera|alcance de o tempo/i.test(title))) {
                const key = title.toLowerCase();
                if (!seen.has(key)) {
                  seen.add(key);
                  const fullLink = href.startsWith("http") ? href : `https://www.otempo.com.br${href.startsWith("/") ? "" : "/"}${href}`;
                  list.push({ id: `${prefix}_${list.length + 1}`, title, link: fullLink });
                }
              }
            }
          }
        } catch {
        }
        return list;
      };
      const fetchOTempoGoogleRss = async (query, prefix) => {
        const list = [];
        const seen = /* @__PURE__ */ new Set();
        try {
          const r = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`, {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0" }
          });
          if (r.ok) {
            const xml = await r.text();
            for (const it of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]) {
              const tM = it[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
              const lM = it[1].match(/<link>([\s\S]*?)<\/link>/i);
              let title = decodeHtml(tM ? tM[1] : "").replace(/\s+-\s+O Tempo.*$/i, "").trim();
              if (title.length > 20 && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                list.push({ id: `${prefix}_rss_${list.length + 1}`, title, link: lM ? lM[1].trim() : "https://www.otempo.com.br/ultimas" });
              }
              if (list.length >= 20) break;
            }
          }
        } catch {
        }
        return list;
      };
      const [ultimasDirect, homeDirect, sportsDirect, ultimasRss] = await Promise.all([
        scrapeOTempoPage("https://www.otempo.com.br/ultimas", "ot_ult", true),
        scrapeOTempoPage("https://www.otempo.com.br/", "ot_home", true),
        scrapeOTempoPage("https://www.otempo.com.br/sports", "ot_spt", false),
        fetchOTempoGoogleRss("site:otempo.com.br -inurl:sports when:5d", "ot_ult")
      ]);
      const mergedUltimas = [];
      const seenUlt = /* @__PURE__ */ new Set();
      for (const item of [...ultimasDirect, ...ultimasRss, ...homeDirect]) {
        const k = item.title.toLowerCase();
        if (!seenUlt.has(k) && !/o tempo:\s*últimas notícias de minas gerais/i.test(k)) {
          seenUlt.add(k);
          mergedUltimas.push(item);
        }
        if (mergedUltimas.length >= 24) break;
      }
      const sports = sportsDirect.length > 0 ? sportsDirect : await fetchOTempoGoogleRss("site:otempo.com.br/sports when:5d", "ot_spt");
      const payload = {
        ultimas: mergedUltimas.length > 0 ? mergedUltimas : [{ id: "ot_ult_1", title: "O Tempo: Acompanhe os principais destaques do Brasil, pol\xEDtica e cidades em tempo real", link: "https://www.otempo.com.br/ultimas" }],
        sports: sports.length > 0 ? sports : [{ id: "ot_spt_1", title: "O Tempo Sports: Acompanhe Atl\xE9tico, Cruzeiro, Am\xE9rica e o futebol nacional", link: "https://www.otempo.com.br/sports" }]
      };
      const bodyStr = JSON.stringify(payload);
      if (mergedUltimas.length >= 3 || sports.length >= 3) {
        apiResponseCache.set("otempo_noticias_v2", { body: bodyStr, ts: Date.now() });
      }
      res.end(bodyStr);
      return;
    }
    if (req.url && req.url.startsWith("/api/otempo/videos")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      const cachedOtVid = apiResponseCache.get("otempo_latest_4_videos_v2");
      if (cachedOtVid && Date.now() - cachedOtVid.ts < 15e3) {
        res.end(cachedOtVid.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const videos = [];
      try {
        const uaHeaders = {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Cache-Control": "no-cache",
          "Pragma": "no-cache"
        };
        const [ytRssRes, canalRes, paRes] = await Promise.allSettled([
          fetch("https://www.youtube.com/feeds/videos.xml?channel_id=UCx7Ohl0Ln516T5pu5M8_SMA", { signal: AbortSignal.timeout(7e3), cache: "no-store", headers: uaHeaders }),
          fetch("https://www.otempo.com.br/canal-o-tempo", { signal: AbortSignal.timeout(7e3), cache: "no-store", headers: uaHeaders }),
          fetch("https://www.otempo.com.br/canal-o-tempo/programas/primeira-analise", { signal: AbortSignal.timeout(7e3), cache: "no-store", headers: uaHeaders })
        ]);
        const candidates = [];
        const seenYt = /* @__PURE__ */ new Set();
        if (ytRssRes.status === "fulfilled" && ytRssRes.value.ok) {
          const rssXml = await ytRssRes.value.text();
          const entries = [...rssXml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)];
          for (const ent of entries) {
            const body = ent[1];
            const idM = body.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i);
            const titleM = body.match(/<title>([\s\S]*?)<\/title>/i);
            const pubM = body.match(/<published>([^<]+)<\/published>/i);
            const linkM = body.match(/<link[^>]+href=["']([^"']+)["']/i);
            const ytId = (idM?.[1] || "").trim();
            const title = decodeHtml(titleM?.[1] || "");
            const pubTs = pubM?.[1] ? Date.parse(pubM[1]) : 0;
            if (ytId && title && !seenYt.has(ytId)) {
              seenYt.add(ytId);
              candidates.push({
                youtubeId: ytId,
                title,
                link: linkM?.[1] || `https://www.youtube.com/watch?v=${ytId}`,
                publishedTs: Number.isFinite(pubTs) ? pubTs : 0
              });
            }
          }
        }
        const epPaths = [];
        const seenPaths = /* @__PURE__ */ new Set();
        const collectPaths = (html, re) => {
          let lm;
          while ((lm = re.exec(html)) !== null && epPaths.length < 10) {
            const p = lm[1].split("?")[0];
            if (!seenPaths.has(p)) {
              seenPaths.add(p);
              epPaths.push(p);
            }
          }
        };
        const canalHtml = canalRes.status === "fulfilled" && canalRes.value.ok ? await canalRes.value.text() : "";
        const paHtml = paRes.status === "fulfilled" && paRes.value.ok ? await paRes.value.text() : "";
        if (canalHtml) {
          collectPaths(canalHtml, /(?:https?:\/\/www\.otempo\.com\.br)?(\/canal-o-tempo\/(?:programas\/[^/]+\/)?202[0-9]\/[^"'\s<>]+)/gi);
        }
        if (paHtml) {
          collectPaths(paHtml, /(?:https?:\/\/www\.otempo\.com\.br)?(\/canal-o-tempo\/programas\/primeira-analise\/202[0-9]\/[^"'\s<>]+)/gi);
        }
        const resolvedEps = await Promise.allSettled(
          epPaths.slice(0, 6).map(async (epPath) => {
            const fullUrl = `https://www.otempo.com.br${epPath}`;
            const epRes = await fetch(fullUrl, { signal: AbortSignal.timeout(5500), cache: "no-store", headers: uaHeaders });
            if (!epRes.ok) return null;
            const epHtml = await epRes.text();
            const ytM = epHtml.match(/(?:youtube\.com\/embed\/|youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
            const ytId = ytM ? ytM[1] : "";
            if (!ytId) return null;
            const ogTitle = decodeHtml(epHtml.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] || epHtml.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/\s*\|\s*O TEMPO.*$/i, "").trim();
            const pubMeta = epHtml.match(/<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i)?.[1] || "";
            const pubTs = pubMeta ? Date.parse(pubMeta) : 0;
            return { youtubeId: ytId, title: ogTitle, link: fullUrl, publishedTs: Number.isFinite(pubTs) ? pubTs : 0 };
          })
        );
        for (const r of resolvedEps) {
          if (r.status === "fulfilled" && r.value && !seenYt.has(r.value.youtubeId)) {
            seenYt.add(r.value.youtubeId);
            candidates.push(r.value);
          }
        }
        candidates.sort((a, b) => (b.publishedTs || 0) - (a.publishedTs || 0));
        for (const c of candidates.slice(0, 4)) {
          videos.push({
            id: `ot_vid_${videos.length + 1}`,
            title: c.title,
            link: c.link,
            youtubeId: c.youtubeId,
            thumbnail: `https://i.ytimg.com/vi/${c.youtubeId}/hqdefault.jpg`,
            embedUrl: `https://www.youtube.com/embed/${c.youtubeId}?autoplay=1&rel=0`
          });
        }
      } catch {
      }
      if (videos.length === 0 && cachedOtVid) {
        res.end(cachedOtVid.body);
        return;
      }
      if (videos.length > 0) {
        apiResponseCache.set("otempo_latest_4_videos_v2", { body: JSON.stringify(videos.slice(0, 4)), ts: Date.now() });
      }
      res.end(JSON.stringify(videos.slice(0, 4)));
      return;
    }
    if (req.url && req.url.startsWith("/api/bbc/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedBbc = apiResponseCache.get("bbc_brasil_noticias");
      if (cachedBbc && Date.now() - cachedBbc.ts < 3e5) {
        res.end(cachedBbc.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.bbc.com/portuguese/topics/c340q430z4vt", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const aRe = /<a[^>]+href=["']([^"']*\/portuguese\/articles\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
          let m;
          while ((m = aRe.exec(html)) !== null && items.length < 22) {
            const title = decodeHtml(m[2]);
            if (title.length > 20 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              const link = m[1].startsWith("http") ? m[1] : `https://www.bbc.com${m[1]}`;
              items.push({ id: `bbc_${items.length + 1}`, title, link });
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("bbc_brasil_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "bbc_1", title: "BBC News Brasil: Reportagens e an\xE1lises do Brasil e do mundo", link: "https://www.bbc.com/portuguese/topics/c340q430z4vt" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/camara/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedCam = apiResponseCache.get("camara_ultimas_noticias");
      if (cachedCam && Date.now() - cachedCam.ts < 3e5) {
        res.end(cachedCam.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.camara.leg.br/noticias/ultimas", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const aRe = /<a[^>]+href=["']([^"']*camara\.leg\.br\/noticias\/\d+[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
          let m;
          while ((m = aRe.exec(html)) !== null && items.length < 22) {
            const title = decodeHtml(m[2]);
            if (title.length > 20 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              items.push({ id: `cam_${items.length + 1}`, title, link: m[1] });
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("camara_ultimas_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "cam_1", title: "Ag\xEAncia C\xE2mara de Not\xEDcias: Acompanhe as vota\xE7\xF5es e projetos do Congresso Nacional", link: "https://www.camara.leg.br/noticias/ultimas" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/poder360/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedP360 = apiResponseCache.get("poder360_noticias");
      if (cachedP360 && Date.now() - cachedP360.ts < 3e5) {
        res.end(cachedP360.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      for (const feedUrl of ["https://www.poder360.com.br/poder-hoje/feed/", "https://www.poder360.com.br/feed/"]) {
        try {
          const r = await fetch(feedUrl, {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0" }
          });
          if (r.ok) {
            const xml = await r.text();
            for (const it of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]) {
              const tM = it[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
              const lM = it[1].match(/<link>([\s\S]*?)<\/link>/i);
              const title = decodeHtml(tM ? tM[1] : "");
              const linkUrl = lM ? lM[1].trim() : "https://www.poder360.com.br/poder-hoje/";
              if (title.length > 18 && !/^Poder Hoje:\s*as últimas notícias/i.test(title) && !/\/poder-hoje\/?$/i.test(linkUrl) && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                items.push({ id: `p360_${items.length + 1}`, title, link: linkUrl });
              }
              if (items.length >= 24) break;
            }
          }
        } catch {
        }
        if (items.length >= 20) break;
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("poder360_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "p360_1", title: "Poder360: Pol\xEDtica, economia, governo e Congresso em tempo real", link: "https://www.poder360.com.br/poder-hoje/" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/educamais/biologia")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedEm = apiResponseCache.get("educamais_biologia_full_v2");
      if (cachedEm && Date.now() - cachedEm.ts < 36e5) {
        res.end(cachedEm.body);
        return;
      }
      const namedEnt = {
        aacute: "\xE1",
        eacute: "\xE9",
        iacute: "\xED",
        oacute: "\xF3",
        uacute: "\xFA",
        Aacute: "\xC1",
        Eacute: "\xC9",
        Iacute: "\xCD",
        Oacute: "\xD3",
        Uacute: "\xDA",
        acirc: "\xE2",
        ecirc: "\xEA",
        icirc: "\xEE",
        ocirc: "\xF4",
        ucirc: "\xFB",
        atilde: "\xE3",
        otilde: "\xF5",
        ccedil: "\xE7",
        Ccedil: "\xC7",
        uuml: "\xFC",
        agrave: "\xE0",
        Agrave: "\xC0",
        mdash: "\u2014",
        ndash: "\u2013",
        nbsp: " ",
        amp: "&",
        quot: '"',
        apos: "'",
        lt: "<",
        gt: ">"
      };
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&([a-zA-Z]+);/g, (f, n) => namedEnt[n] ?? f).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const gbHeaders = {
        "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
        "Accept-Language": "pt-BR,pt;q=0.9"
      };
      const rawTopics = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.educamaisbrasil.com.br/enem/biologia", {
          signal: AbortSignal.timeout(8e3),
          headers: gbHeaders
        });
        if (r.ok) {
          const html = await r.text();
          const aRe = /<a[^>]+href=["']([^"']*\/enem\/biologia\/[^"'#?]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
          let m;
          while ((m = aRe.exec(html)) !== null && rawTopics.length < 32) {
            const title = decodeHtml(m[2]).replace(/\bLer artigo\b/gi, "").trim();
            if (title.length > 3 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              const link = m[1].startsWith("http") ? m[1] : `https://www.educamaisbrasil.com.br${m[1]}`;
              rawTopics.push({ title, link });
            }
          }
        }
      } catch {
      }
      const defaultTopics = [
        { title: "Anatomia", link: "https://www.educamaisbrasil.com.br/enem/biologia/anatomia" },
        { title: "Anatomia Humana", link: "https://www.educamaisbrasil.com.br/enem/biologia/anatomia-humana" },
        { title: "Ecologia", link: "https://www.educamaisbrasil.com.br/enem/biologia/ecologia" },
        { title: "Microbiologia", link: "https://www.educamaisbrasil.com.br/enem/biologia/microbiologia" },
        { title: "Bot\xE2nica", link: "https://www.educamaisbrasil.com.br/enem/biologia/botanica" },
        { title: "Gen\xE9tica", link: "https://www.educamaisbrasil.com.br/enem/biologia/genetica" },
        { title: "Citologia", link: "https://www.educamaisbrasil.com.br/enem/biologia/citologia" },
        { title: "Evolu\xE7\xE3o", link: "https://www.educamaisbrasil.com.br/enem/biologia/evolucao" },
        { title: "Zoologia", link: "https://www.educamaisbrasil.com.br/enem/biologia/zoologia" },
        { title: "Bioqu\xEDmica", link: "https://www.educamaisbrasil.com.br/enem/biologia/bioquimica" }
      ];
      const topicsToFetch = (rawTopics.length > 0 ? rawTopics : defaultTopics).slice(0, 26);
      const enriched = await Promise.allSettled(
        topicsToFetch.map(async (tp, idx) => {
          let summary = "";
          try {
            const pr = await fetch(tp.link, { signal: AbortSignal.timeout(6500), headers: gbHeaders });
            if (pr.ok) {
              const pHtml = await pr.text();
              const metaDesc = decodeHtml(pHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] || "");
              const ogDesc = decodeHtml(pHtml.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] || "");
              const bodyMatches = [...pHtml.matchAll(/<p[^>]*>([\s\S]{85,480}?)<\/p>/gi)].map((x) => decodeHtml(x[1])).filter((txt) => txt.length > 75 && !/bolsas de estudo|educa mais|mochila|cookie|cadastre/i.test(txt));
              summary = metaDesc && metaDesc.length > 45 ? metaDesc : ogDesc && ogDesc.length > 45 ? ogDesc : bodyMatches[0] || "";
            }
          } catch {
          }
          if (!summary || summary.length < 30) {
            summary = `Estudo completo sobre ${tp.title} na Biologia do ENEM: conceitos fundamentais, processos biol\xF3gicos e aplica\xE7\xF5es cobradas nas provas.`;
          }
          return {
            id: `emb_${idx + 1}`,
            title: tp.title,
            summary: summary.slice(0, 260),
            link: tp.link
          };
        })
      );
      const items = enriched.filter((r) => r.status === "fulfilled" && Boolean(r.value)).map((r) => r.value);
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("educamais_biologia_full_v2", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{
        id: "emb_1",
        title: "Anatomia e Ecologia no ENEM",
        summary: "A anatomia estuda a estrutura dos seres humanos, animais e plantas, enquanto a ecologia analisa as intera\xE7\xF5es entre os organismos e o meio ambiente.",
        link: "https://www.educamaisbrasil.com.br/enem/biologia"
      }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/todamateria/biologia")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedTm = apiResponseCache.get("todamateria_biologia_all_v2");
      if (cachedTm && Date.now() - cachedTm.ts < 18e5) {
        res.end(cachedTm.body);
        return;
      }
      const namedEntities = {
        aacute: "\xE1",
        eacute: "\xE9",
        iacute: "\xED",
        oacute: "\xF3",
        uacute: "\xFA",
        Aacute: "\xC1",
        Eacute: "\xC9",
        Iacute: "\xCD",
        Oacute: "\xD3",
        Uacute: "\xDA",
        acirc: "\xE2",
        ecirc: "\xEA",
        icirc: "\xEE",
        ocirc: "\xF4",
        ucirc: "\xFB",
        Acirc: "\xC2",
        Ecirc: "\xCA",
        Icirc: "\xCE",
        Ocirc: "\xD4",
        Ucirc: "\xDB",
        atilde: "\xE3",
        otilde: "\xF5",
        ntilde: "\xF1",
        Atilde: "\xC3",
        Otilde: "\xD5",
        Ntilde: "\xD1",
        agrave: "\xE0",
        egrave: "\xE8",
        igrave: "\xEC",
        ograve: "\xF2",
        ugrave: "\xF9",
        Agrave: "\xC0",
        Egrave: "\xC8",
        Igrave: "\xCC",
        Ograve: "\xD2",
        Ugrave: "\xD9",
        ccedil: "\xE7",
        Ccedil: "\xC7",
        uuml: "\xFC",
        Uuml: "\xDC",
        deg: "\xB0",
        ordm: "\xBA",
        ordf: "\xAA",
        mdash: "\u2014",
        ndash: "\u2013",
        ldquo: "\u201C",
        rdquo: "\u201D",
        lsquo: "\u2018",
        rsquo: "\u2019",
        hellip: "\u2026",
        amp: "&",
        quot: '"',
        apos: "'",
        lt: "<",
        gt: ">",
        nbsp: " "
      };
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&([a-zA-Z]+);/g, (full, name) => namedEntities[name] ?? full).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const topics = [
        { tema: "Zoologia", url: "https://www.todamateria.com.br/biologia/zoologia/" },
        { tema: "Ecologia", url: "https://www.todamateria.com.br/biologia/ecologia/" },
        { tema: "Bot\xE2nica", url: "https://www.todamateria.com.br/biologia/botanica/" },
        { tema: "Citologia e Embriologia", url: "https://www.todamateria.com.br/biologia/citologia-e-embriologia/" },
        { tema: "Doen\xE7as", url: "https://www.todamateria.com.br/biologia/doencas/" },
        { tema: "Gen\xE9tica", url: "https://www.todamateria.com.br/biologia/genetica/" },
        { tema: "Bioqu\xEDmica", url: "https://www.todamateria.com.br/biologia/bioquimica/" },
        { tema: "Meio Ambiente", url: "https://www.todamateria.com.br/biologia/meio-ambiente/" },
        { tema: "Seres Vivos", url: "https://www.todamateria.com.br/biologia/seres-vivos/" },
        { tema: "Microbiologia", url: "https://www.todamateria.com.br/biologia/microbiologia-categoria/" },
        { tema: "Gravidez e Gesta\xE7\xE3o", url: "https://www.todamateria.com.br/gravidez/" }
      ];
      const results = await Promise.allSettled(
        topics.map(async (tp, idx) => {
          const r = await fetch(tp.url, {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          if (!r.ok) return null;
          const html = await r.text();
          const cardM = html.match(/<a[^>]+class=["'][^"']*card-item[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
          let pickedTitle = "";
          let pickedLink = tp.url;
          let pickedSummary = "";
          if (cardM) {
            pickedLink = cardM[1].startsWith("http") ? cardM[1] : `https://www.todamateria.com.br${cardM[1]}`;
            const tSpan = cardM[2].match(/class=["'][^"']*card-title[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/i);
            pickedTitle = decodeHtml(tSpan ? tSpan[1] : cardM[2]);
            try {
              const artRes = await fetch(pickedLink, {
                signal: AbortSignal.timeout(6e3),
                headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
              });
              if (artRes.ok) {
                const artHtml = await artRes.text();
                const pM = artHtml.match(/<div[^>]+id=["']content-wrapper["'][\s\S]*?<p>([\s\S]*?)<\/p>/i) || artHtml.match(/<p>([\s\S]{50,400}?)<\/p>/i);
                const metaDesc = artHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] || "";
                pickedSummary = decodeHtml(pM ? pM[1] : metaDesc).slice(0, 260);
              }
            } catch {
            }
          } else {
            const h1 = decodeHtml(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || tp.tema);
            const pM = html.match(/<p>([\s\S]{60,420}?)<\/p>/i);
            const metaDesc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] || "";
            pickedTitle = h1;
            pickedSummary = decodeHtml(pM ? pM[1] : metaDesc).slice(0, 260);
          }
          if (!pickedTitle) pickedTitle = tp.tema;
          return {
            id: `tm_${idx + 1}`,
            tema: tp.tema,
            title: pickedTitle,
            summary: pickedSummary,
            link: pickedLink
          };
        })
      );
      const items = results.filter((r) => r.status === "fulfilled" && Boolean(r.value)).map((r) => r.value);
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("todamateria_biologia_all_v2", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "tm_1", tema: "Biologia", title: "Toda Mat\xE9ria Biologia", summary: "Conte\xFAdos de Zoologia, Ecologia, Bot\xE2nica, Gen\xE9tica e Microbiologia.", link: "https://www.todamateria.com.br/biologia/zoologia/" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/oplanetatv/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedPtv = apiResponseCache.get("oplanetatv_noticias");
      if (cachedPtv && Date.now() - cachedPtv.ts < 3e5) {
        res.end(cachedPtv.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const scrapePlaneta = async (pageUrl, prefix) => {
        const list = [];
        const seen = /* @__PURE__ */ new Set();
        try {
          const r = await fetch(pageUrl, {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          if (r.ok) {
            const html = await r.text();
            const aRe = /<a[^>]+href=["']([^"']*\/noticias\/[^"']+\.html)["'][^>]*>([\s\S]*?)<\/a>/gi;
            let m;
            while ((m = aRe.exec(html)) !== null && list.length < 22) {
              let title = decodeHtml(m[2]).replace(/^(?:Bastidores|Novelas|Audiência da TV|Tá bombando!)\s*/gi, "").replace(/^\d{2}\/\d{2}\/\d{4}\s*·\s*\d{2}h\d{2}\s*/g, "").trim();
              if (title.length > 20 && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                const link = m[1].startsWith("http") ? m[1] : `https://oplanetatv.clickgratis.com.br${m[1]}`;
                list.push({ id: `${prefix}_${list.length + 1}`, title, link });
              }
            }
          }
        } catch {
        }
        return list;
      };
      const [noticias, bastidores] = await Promise.all([
        scrapePlaneta("https://oplanetatv.clickgratis.com.br/noticias/", "ptv_not"),
        scrapePlaneta("https://oplanetatv.clickgratis.com.br/noticias/bastidores/", "ptv_bas")
      ]);
      const payload = {
        noticias: noticias.length > 0 ? noticias : [{ id: "ptv_not_1", title: "O Planeta TV: Not\xEDcias das novelas, audi\xEAncias e bastidores da TV", link: "https://oplanetatv.clickgratis.com.br/noticias/" }],
        bastidores: bastidores.length > 0 ? bastidores : [{ id: "ptv_bas_1", title: "O Planeta TV Bastidores: Novidades das emissoras e elencos", link: "https://oplanetatv.clickgratis.com.br/noticias/bastidores/" }]
      };
      const bodyStr = JSON.stringify(payload);
      if (noticias.length > 0 || bastidores.length > 0) {
        apiResponseCache.set("oplanetatv_noticias", { body: bodyStr, ts: Date.now() });
      }
      res.end(bodyStr);
      return;
    }
    if (req.url && req.url.startsWith("/api/petlove/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedPl = apiResponseCache.get("petlove_petlovers_noticias");
      if (cachedPl && Date.now() - cachedPl.ts < 3e5) {
        res.end(cachedPl.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&atilde;/g, "\xE3").replace(/&aacute;/g, "\xE1").replace(/&eacute;/g, "\xE9").replace(/&iacute;/g, "\xED").replace(/&oacute;/g, "\xF3").replace(/&uacute;/g, "\xFA").replace(/&ccedil;/g, "\xE7").replace(/&ecirc;/g, "\xEA").replace(/&acirc;/g, "\xE2").replace(/&otilde;/g, "\xF5").replace(/&agrave;/g, "\xE0").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.petlove.com.br/dicas/petlovers/noticias", {
          signal: AbortSignal.timeout(8e3),
          headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" }
        });
        if (r.ok) {
          const html = await r.text();
          const aRe = /<a[^>]+href=["']([^"']*\/dicas\/[^"'#?]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
          let m;
          while ((m = aRe.exec(html)) !== null && items.length < 22) {
            const href = m[1];
            if (href.includes("/petlovers/noticias") || href.includes("/bem-estar/") || href.includes("/comportamento/") || href.includes("/nutricao/")) continue;
            const hM = m[2].match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/i);
            const pM = m[2].match(/<p[^>]*>([\s\S]*?)<\/p>/i);
            const title = decodeHtml(hM ? hM[1] : m[2]);
            const summary = pM ? decodeHtml(pM[1]) : "";
            if (title.length > 22 && !/^Por\s+/i.test(title) && !/^Notícias\s*-/i.test(title) && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              const link = href.startsWith("http") ? href : `https://www.petlove.com.br${href}`;
              items.push({ id: `plnot_${items.length + 1}`, title, summary, link });
            }
          }
          if (items.length === 0) {
            for (const hm of [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)]) {
              const title = decodeHtml(hm[1]);
              if (title.length > 22 && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                items.push({ id: `plnot_${items.length + 1}`, title, summary: "", link: "https://www.petlove.com.br/dicas/petlovers/noticias" });
              }
              if (items.length >= 18) break;
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("petlove_petlovers_noticias", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "plnot_1", title: "Petlove Petlovers: Novidades sobre sa\xFAde, ado\xE7\xE3o e cuidados para c\xE3es e gatos", summary: "", link: "https://www.petlove.com.br/dicas/petlovers/noticias" }]));
      return;
    }
    const fetchWordPressNews = async (wpJsonUrl, htmlUrl, cacheKey, prefix, ttlMs = 18e4) => {
      const cachedWp = apiResponseCache.get(cacheKey);
      if (cachedWp && Date.now() - cachedWp.ts < ttlMs) {
        return cachedWp.body;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&ndash;/g, "\u2013").replace(/&mdash;/g, "\u2014").replace(/&hellip;/g, "\u2026").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch(wpJsonUrl, {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const posts = await r.json();
          if (Array.isArray(posts)) {
            for (const p of posts) {
              const title = decodeHtml(p?.title?.rendered || "");
              const link = String(p?.link || htmlUrl);
              if (title.length > 15 && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                items.push({ id: `${prefix}_${items.length + 1}`, title, link, date: p?.date || "" });
              }
            }
          }
        }
      } catch {
      }
      if (items.length === 0) {
        try {
          const rh = await fetch(htmlUrl, {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          if (rh.ok) {
            const html = await rh.text();
            for (const m of [...html.matchAll(/<h[23][^>]*>[\s\S]*?<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h[23]>/gi)]) {
              const title = decodeHtml(m[2]);
              const link = m[1].startsWith("http") ? m[1] : new URL(m[1], htmlUrl).toString();
              if (title.length > 18 && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                items.push({ id: `${prefix}_${items.length + 1}`, title, link });
              }
              if (items.length >= 16) break;
            }
          }
        } catch {
        }
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set(cacheKey, { body: bodyStr, ts: Date.now() });
        return bodyStr;
      }
      return "";
    };
    if (req.url && req.url.startsWith("/api/estradas/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const bodyStr = await fetchWordPressNews(
        "https://estradas.com.br/wp-json/wp/v2/posts?per_page=16",
        "https://estradas.com.br/noticias/",
        "estradas_noticias_live",
        "est"
      );
      res.end(bodyStr || JSON.stringify([{ id: "est_1", title: "Estradas.com.br: \xDAltimas not\xEDcias das rodovias brasileiras e seguran\xE7a vi\xE1ria", link: "https://estradas.com.br/noticias/" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/pmsp/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const bodyStr = await fetchWordPressNews(
        "https://portaldenoticias.policiamilitar.sp.gov.br/wp-json/wp/v2/posts?per_page=16",
        "https://portaldenoticias.policiamilitar.sp.gov.br/noticias/",
        "pmsp_portal_noticias_live",
        "pmsp"
      );
      res.end(bodyStr || JSON.stringify([{ id: "pmsp_1", title: "Pol\xEDcia Militar SP: Acompanhe ocorr\xEAncias e opera\xE7\xF5es oficiais em todo o estado", link: "https://portaldenoticias.policiamilitar.sp.gov.br/noticias/" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/brasilcaminhoneiro/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const bodyStr = await fetchWordPressNews(
        "https://brasilcaminhoneiro.com.br/wp-json/wp/v2/posts?categories=2&per_page=16",
        "https://brasilcaminhoneiro.com.br/category/noticias/",
        "brasil_caminhoneiro_live",
        "bcam"
      );
      res.end(bodyStr || JSON.stringify([{ id: "bcam_1", title: "Brasil Caminhoneiro: Not\xEDcias do transporte de cargas, estradas e legisla\xE7\xE3o", link: "https://brasilcaminhoneiro.com.br/category/noticias/" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/penaestrada/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const bodyStr = await fetchWordPressNews(
        "https://penaestrada.com.br/wp-json/wp/v2/posts?per_page=16",
        "https://penaestrada.com.br/noticias/",
        "penaestrada_noticias_live",
        "pne"
      );
      res.end(bodyStr || JSON.stringify([{ id: "pne_1", title: "P\xE9 na Estrada: Informa\xE7\xF5es sobre fretes, rodovias e rotina dos caminhoneiros", link: "https://penaestrada.com.br/noticias/" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/mobilidadesampa/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const bodyStr = await fetchWordPressNews(
        "https://mobilidadesampa.com.br/wp-json/wp/v2/posts?per_page=16",
        "https://mobilidadesampa.com.br/",
        "mobilidadesampa_live",
        "msmp"
      );
      res.end(bodyStr || JSON.stringify([{ id: "msmp_1", title: "Mobilidade Sampa: Obras, tr\xE2nsito, transporte p\xFAblico e rodovias de S\xE3o Paulo", link: "https://mobilidadesampa.com.br/" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/artesp/trafego")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedArt = apiResponseCache.get("artesp_trafego_live");
      if (cachedArt && Date.now() - cachedArt.ts < 9e4) {
        res.end(cachedArt.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      try {
        const r = await fetch("https://ccm.artesp.sp.gov.br/rodovias/trafego", {
          signal: AbortSignal.timeout(8e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          const rawCards = html.split('id="trafego">').slice(1);
          const parsedCards = [];
          for (const card of rawCards) {
            const endIdx = card.indexOf('<div class="bg-white rounded-xl');
            const blk = endIdx > 0 ? card.slice(0, endIdx) : card.slice(0, 3400);
            const rod = decodeHtml(blk.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || "");
            const nome = decodeHtml(blk.match(/<span[^>]*class="truncate[^"]*"[^>]*title="([^"]+)"/i)?.[1] || "");
            const dir = decodeHtml(blk.match(/>\s*(NORTE|SUL|LESTE|OESTE|CAPITAL|INTERIOR)\s*<\/span>/i)?.[1] || "");
            const conc = decodeHtml(blk.match(/title="(L\d+-[^"]+)"/i)?.[1] || "");
            const dest = decodeHtml(blk.match(/Destino:\s*([^<]+)/i)?.[1] || "");
            const kmSpan = decodeHtml(blk.match(/KM\s*[0-9.,]+\s*[-–]\s*[0-9.,]+/i)?.[0] || "");
            const listaPart = blk.split("<!-- Lista de Tr\xE1fego -->")[1] || blk;
            const opsPart = (blk.split("<!-- Opera\xE7\xE3o Especial -->")[1] || "").split("<!-- Lista de Tr\xE1fego -->")[0] || "";
            const opsText = decodeHtml(opsPart).replace(/\s+/g, " ").trim();
            const trafegos = [...listaPart.matchAll(/<div class="trafego-container[\s\S]*?<\/div>\s*<\/div>/gi)].map((m) => decodeHtml(m[0]).replace(/Local:\s*—/gi, "").trim()).filter(Boolean);
            const statusRaw = trafegos.length > 0 ? trafegos.join(" \u2022 ") : decodeHtml(listaPart).replace(/Local:\s*—/gi, "").trim();
            const statusLower = `${opsText} ${statusRaw}`.toLowerCase();
            const hasAlert = /lento|congestion|interdit|bloque|pare|moderad|intens|opera[çc][ãa]o|obra/i.test(statusLower);
            if (rod) {
              const statusLabel = [opsText, statusRaw || "Tr\xE1fego Normal"].filter(Boolean).join(" \u2022 ").slice(0, 140);
              parsedCards.push({
                rod,
                nome,
                dir,
                conc,
                dest,
                kmSpan,
                statusLabel,
                hasAlert,
                title: `${rod}${nome ? ` (${nome})` : ""}${dir ? ` \u2022 Sentido ${dir}` : ""}${dest ? ` (Destino ${dest})` : ""}: ${statusLabel}`,
                link: "https://ccm.artesp.sp.gov.br/rodovias/trafego"
              });
            }
          }
          const alertsFirst = parsedCards.filter((c) => c.hasAlert);
          const normals = parsedCards.filter((c) => !c.hasAlert);
          const combined = [...alertsFirst, ...normals].slice(0, 24);
          combined.forEach((c, idx) => {
            items.push({ id: `art_${idx + 1}`, title: c.title, conc: c.conc, hasAlert: c.hasAlert, link: c.link });
          });
        }
      } catch {
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("artesp_trafego_live", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "art_1", title: "ARTESP CCM: Monitoramento em tempo real das rodovias concedidas do Estado de S\xE3o Paulo", link: "https://ccm.artesp.sp.gov.br/rodovias/trafego" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/ecovias/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedEco = apiResponseCache.get("ecovias_imigrantes_live");
      if (cachedEco && Date.now() - cachedEco.ts < 18e4) {
        res.end(cachedEco.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/<[^>]*$/g, "").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      const [directRes, artespRes, rssRes] = await Promise.allSettled([
        fetch("https://www.ecoviasimigrantes.com.br/noticias", {
          signal: AbortSignal.timeout(5e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        }),
        fetch("https://ccm.artesp.sp.gov.br/rodovias/trafego", {
          signal: AbortSignal.timeout(6500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        }),
        fetch('https://news.google.com/rss/search?q=(site:ecoviasimigrantes.com.br+OR+"Ecovias+Imigrantes"+OR+"Sistema+Anchieta-Imigrantes")+when:14d&hl=pt-BR&gl=BR&ceid=BR:pt-419', {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0" }
        })
      ]);
      if (directRes.status === "fulfilled" && directRes.value.ok) {
        try {
          const html = await directRes.value.text();
          for (const hm of [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)]) {
            const title = decodeHtml(hm[1]);
            if (title.length > 20 && !/access denied/i.test(title) && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              items.push({ id: `eco_${items.length + 1}`, title, link: "https://www.ecoviasimigrantes.com.br/noticias" });
            }
          }
        } catch {
        }
      }
      if (artespRes.status === "fulfilled" && artespRes.value.ok) {
        try {
          const html = await artespRes.value.text();
          for (const card of html.split('id="trafego">').slice(1)) {
            if (!/ECOVIAS\s+IMIGRANTES/i.test(card.slice(0, 2200))) continue;
            const endIdx = card.indexOf('<div class="bg-white rounded-xl');
            const blk = endIdx > 0 ? card.slice(0, endIdx) : card;
            const rod = decodeHtml(blk.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || "");
            const nome = decodeHtml(blk.match(/<span[^>]*class="truncate[^"]*"[^>]*title="([^"]+)"/i)?.[1] || "");
            const dir = decodeHtml(blk.match(/>\s*(NORTE|SUL|LESTE|OESTE)\s*<\/span>/i)?.[1] || "");
            const dest = decodeHtml(blk.match(/Destino:\s*([^<]+)/i)?.[1] || "");
            const ops = decodeHtml((blk.split("<!-- Opera\xE7\xE3o Especial -->")[1] || "").split("<!-- Lista de Tr\xE1fego -->")[0] || "");
            const status = decodeHtml((blk.split("<!-- Lista de Tr\xE1fego -->")[1] || "").split('<div class="bg-white rounded-xl')[0] || "").replace(/Local:\s*—/gi, "").trim();
            const msg = `Sistema Anchieta-Imigrantes (${rod} ${nome} \u2022 ${dir} -> ${dest}): ${[ops, status || "Normal"].filter(Boolean).join(" \u2022 ")}`.slice(0, 180);
            if (rod && !seen.has(msg.toLowerCase())) {
              seen.add(msg.toLowerCase());
              items.push({ id: `eco_${items.length + 1}`, title: msg, link: "https://www.ecoviasimigrantes.com.br/noticias" });
            }
          }
        } catch {
        }
      }
      if (rssRes.status === "fulfilled" && rssRes.value.ok) {
        try {
          const xml = await rssRes.value.text();
          for (const it of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]) {
            const tM = it[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
            const lM = it[1].match(/<link>([\s\S]*?)<\/link>/i);
            const title = decodeHtml(tM ? tM[1] : "").replace(/\s+-\s+Ecovias.*$/i, "").trim();
            if (title.length > 18 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              items.push({ id: `eco_${items.length + 1}`, title, link: lM ? lM[1].trim() : "https://www.ecoviasimigrantes.com.br/noticias" });
            }
            if (items.length >= 20) break;
          }
        } catch {
        }
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("ecovias_imigrantes_live", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "eco_1", title: "Ecovias Imigrantes: Acompanhe boletins e not\xEDcias do Sistema Anchieta-Imigrantes", link: "https://www.ecoviasimigrantes.com.br/noticias" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/ogol/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cached = apiResponseCache.get("ogol_noticias_live_v2");
      if (cached && Date.now() - cached.ts < 8 * 60 * 1e3) {
        res.end(cached.body);
        return;
      }
      const entityMap = {
        aacute: "\xE1",
        eacute: "\xE9",
        iacute: "\xED",
        oacute: "\xF3",
        uacute: "\xFA",
        Aacute: "\xC1",
        Eacute: "\xC9",
        Iacute: "\xCD",
        Oacute: "\xD3",
        Uacute: "\xDA",
        atilde: "\xE3",
        otilde: "\xF5",
        Atilde: "\xC3",
        Otilde: "\xD5",
        acirc: "\xE2",
        ecirc: "\xEA",
        icirc: "\xEE",
        ocirc: "\xF4",
        ucirc: "\xFB",
        Acirc: "\xC2",
        Ecirc: "\xCA",
        Ocirc: "\xD4",
        ccedil: "\xE7",
        Ccedil: "\xC7",
        agrave: "\xE0",
        Agrave: "\xC0",
        uuml: "\xFC",
        Uuml: "\xDC",
        ntilde: "\xF1",
        Ntilde: "\xD1",
        ordm: "\xBA",
        ordf: "\xAA",
        ndash: "\u2013",
        mdash: "\u2014",
        lsquo: "\u2018",
        rsquo: "\u2019",
        ldquo: "\u201C",
        rdquo: "\u201D",
        hellip: "..."
      };
      const decodeHtml = (s) => {
        let out = String(s || "");
        for (let pass = 0; pass < 2; pass++) {
          out = out.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&([a-zA-Z]+);/g, (full, name) => entityMap[name] ?? full).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
        }
        return out.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      };
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      const pushItem = (rawTitle, link) => {
        const cleaned = decodeHtml(rawTitle).replace(/\s+-\s+ogol\.com\.br$/i, "").replace(/^ogol\.com\.br\s*::\s*/i, "").trim();
        const low = cleaned.toLowerCase();
        if (!cleaned || cleaned.length < 18 || /^notícias ogol\.com\.br$/i.test(cleaned)) return;
        if (/hor[aá]rio,\s*escala[cç][õo]es\s*e\s*onde\s*assistir/i.test(cleaned)) return;
        if (seen.has(low)) return;
        seen.add(low);
        items.push({
          id: `ogol_n_${items.length + 1}`,
          title: cleaned,
          link: link || "https://www.ogol.com.br/noticias"
        });
      };
      const [ogolRssRes, gnewsRes] = await Promise.allSettled([
        fetch("https://www.ogol.com.br/rss/noticias.php", {
          signal: AbortSignal.timeout(6500)
        }),
        fetch("https://news.google.com/rss/search?q=site:ogol.com.br/noticias&hl=pt-BR&gl=BR&ceid=BR:pt-419", {
          signal: AbortSignal.timeout(6500)
        })
      ]);
      for (const r of [ogolRssRes, gnewsRes]) {
        if (r.status === "fulfilled" && r.value.ok) {
          try {
            const xml = await r.value.text();
            for (const it of [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)]) {
              const tM = it[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
              const lM = it[1].match(/<link>([\s\S]*?)<\/link>/i);
              if (tM) pushItem(tM[1], lM ? lM[1].trim() : "https://www.ogol.com.br/noticias");
              if (items.length >= 25) break;
            }
          } catch {
          }
        }
      }
      if (items.length > 0) {
        const bodyStr = JSON.stringify(items);
        apiResponseCache.set("ogol_noticias_live_v2", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([{ id: "ogol_n_1", title: "oGol Not\xEDcias: Acompanhe as \xFAltimas not\xEDcias e bastidores do futebol mundial", link: "https://www.ogol.com.br/noticias" }]));
      return;
    }
    if (req.url && req.url.startsWith("/api/ogol/transfers")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cached = apiResponseCache.get("ogol_transfers_live_v3");
      if (cached && Date.now() - cached.ts < 8 * 60 * 1e3) {
        res.end(cached.body);
        return;
      }
      const entityMap = {
        aacute: "\xE1",
        eacute: "\xE9",
        iacute: "\xED",
        oacute: "\xF3",
        uacute: "\xFA",
        Aacute: "\xC1",
        Eacute: "\xC9",
        Iacute: "\xCD",
        Oacute: "\xD3",
        Uacute: "\xDA",
        atilde: "\xE3",
        otilde: "\xF5",
        Atilde: "\xC3",
        Otilde: "\xD5",
        acirc: "\xE2",
        ecirc: "\xEA",
        icirc: "\xEE",
        ocirc: "\xF4",
        ucirc: "\xFB",
        Acirc: "\xC2",
        Ecirc: "\xCA",
        Ocirc: "\xD4",
        ccedil: "\xE7",
        Ccedil: "\xC7",
        agrave: "\xE0",
        Agrave: "\xC0",
        uuml: "\xFC",
        Uuml: "\xDC",
        ntilde: "\xF1",
        Ntilde: "\xD1"
      };
      const decodeHtml = (s) => {
        let out = String(s || "");
        for (let pass = 0; pass < 2; pass++) {
          out = out.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&([a-zA-Z]+);/g, (full, name) => entityMap[name] ?? full).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
        }
        return out.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      };
      const transfers = [];
      const seenPlayers = /* @__PURE__ */ new Set();
      const formatFee = (fee, onLoan) => {
        if (onLoan) return "Empr\xE9stimo";
        const val = Number(fee?.value || 0);
        if (val > 0) {
          if (val >= 1e6) return `\u20AC ${(val / 1e6).toFixed(2).replace(/\.00$/, "")}M`;
          if (val >= 1e3) return `\u20AC ${Math.round(val / 1e3)} mil`;
          return `\u20AC ${val}`;
        }
        const txt = String(fee?.feeText || "").toLowerCase();
        if (txt.includes("free")) return "Transfer\xEAncia Livre";
        if (txt.includes("loan")) return "Empr\xE9stimo";
        return "Transfer\xEAncia Confirmada";
      };
      const verifyImageUrl = async (url) => {
        if (!url) return false;
        try {
          const hr = await fetch(url, {
            method: "HEAD",
            signal: AbortSignal.timeout(2500),
            headers: { "User-Agent": "Mozilla/5.0" }
          });
          return hr.ok;
        } catch {
          return false;
        }
      };
      const searchFotmobEntity = async (term, kind) => {
        if (!term || term.length < 2) return null;
        const cleanDeaccent = term.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        const words = cleanDeaccent.split(/\s+/).filter(Boolean);
        const variants = Array.from(new Set([
          term.trim(),
          cleanDeaccent,
          words.length > 2 ? `${words[0]} ${words[words.length - 1]}` : ""
        ].filter((v) => v.length >= 2)));
        for (const qTerm of variants) {
          try {
            const r = await fetch(`https://www.fotmob.com/api/data/search/suggest?term=${encodeURIComponent(qTerm)}`, {
              signal: AbortSignal.timeout(3500),
              headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
            });
            if (!r.ok) continue;
            const arr = await r.json();
            if (!Array.isArray(arr)) continue;
            for (const group of arr) {
              const suggs = Array.isArray(group?.suggestions) ? group.suggestions : [];
              const hit = suggs.find((s) => s?.type === kind && s?.id);
              if (hit) return { id: String(hit.id), teamId: hit.teamId ? String(hit.teamId) : void 0 };
            }
          } catch {
          }
        }
        return null;
      };
      const resolvePlayerPhotoUrl = async (playerName) => {
        const pHit = await searchFotmobEntity(playerName, "player");
        if (pHit?.id) {
          const fotmobUrl = `https://images.fotmob.com/image_resources/playerimages/${pHit.id}.png`;
          if (await verifyImageUrl(fotmobUrl)) {
            return fotmobUrl;
          }
        }
        for (const lang of ["pt", "en"]) {
          try {
            const qSuffix = lang === "pt" ? "futebolista" : "footballer";
            const wpUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(`${playerName} ${qSuffix}`)}&gsrlimit=2&prop=pageimages&pithumbsize=240&format=json&origin=*`;
            const wr = await fetch(wpUrl, {
              signal: AbortSignal.timeout(3500),
              headers: { "User-Agent": "BrasilLiderFM/1.0" }
            });
            if (wr.ok) {
              const wd = await wr.json();
              const pages = Object.values(wd?.query?.pages || {});
              for (const pg of pages) {
                const thumb = String(pg?.thumbnail?.source || "").trim();
                if (thumb && !thumb.toLowerCase().includes(".svg")) {
                  return thumb;
                }
              }
            }
          } catch {
          }
        }
        try {
          const cleanName = playerName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
          const sr = await fetch(`https://www.thesportsdb.com/api/v1/json/3/searchplayers.php?p=${encodeURIComponent(cleanName)}`, {
            signal: AbortSignal.timeout(3500)
          });
          if (sr.ok) {
            const sd = await sr.json();
            const hit = Array.isArray(sd?.player) ? sd.player.find((x) => (x.strCutout || x.strThumb) && String(x.strSport || "").toLowerCase() === "soccer") || sd.player?.[0] : null;
            const photo = String(hit?.strCutout || hit?.strThumb || "").trim();
            if (photo) return photo;
          }
        } catch {
        }
        return "";
      };
      const [ogolTransfersRss, fotmobPage1, fotmobPage2] = await Promise.allSettled([
        fetch("https://www.ogol.com.br/rss/transfers.php", {
          signal: AbortSignal.timeout(6500)
        }),
        fetch("https://www.fotmob.com/api/data/transfers?page=1", {
          signal: AbortSignal.timeout(7e3),
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "application/json"
          }
        }),
        fetch("https://www.fotmob.com/api/data/transfers?page=2", {
          signal: AbortSignal.timeout(7e3),
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "application/json"
          }
        })
      ]);
      if (ogolTransfersRss.status === "fulfilled" && ogolTransfersRss.value.ok) {
        try {
          const xml = await ogolTransfersRss.value.text();
          const rssItems = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].slice(0, 8);
          const resolvedRss = await Promise.all(rssItems.map(async (it) => {
            const tM = it[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
            const lM = it[1].match(/<link>([\s\S]*?)<\/link>/i);
            const rawTitle = decodeHtml(tM ? tM[1] : "");
            const m = rawTitle.match(/^(.+?)\s*->\s*(.+?)\s*\(origem\s+(.+?)\)\s*$/i);
            if (!m) return null;
            const playerName = m[1].trim();
            const toClub = m[2].trim();
            const fromClub = m[3].trim();
            const rawLink = (lM ? lM[1].trim() : "").replace("http://www.ogol.com.br//", "https://www.ogol.com.br/");
            const [resolvedPhoto, fHit, tHit] = await Promise.all([
              resolvePlayerPhotoUrl(playerName),
              searchFotmobEntity(fromClub, "team"),
              searchFotmobEntity(toClub, "team")
            ]);
            if (!resolvedPhoto) return null;
            return {
              playerName,
              fromClub,
              toClub,
              playerPhoto: resolvedPhoto,
              fromLogo: fHit?.id ? `https://images.fotmob.com/image_resources/logo/teamlogo/${fHit.id}.png` : "",
              toLogo: tHit?.id ? `https://images.fotmob.com/image_resources/logo/teamlogo/${tHit.id}.png` : "",
              link: rawLink || "https://www.ogol.com.br/transfers.php"
            };
          }));
          for (const tr of resolvedRss) {
            if (!tr || !tr.playerPhoto) continue;
            const key = `${tr.playerName.toLowerCase()}_${tr.toClub.toLowerCase()}`;
            if (seenPlayers.has(key)) continue;
            seenPlayers.add(key);
            transfers.push({
              id: `ogol_tr_${transfers.length + 1}`,
              playerName: tr.playerName,
              playerPhoto: tr.playerPhoto,
              fromClub: tr.fromClub,
              fromLogo: tr.fromLogo,
              toClub: tr.toClub,
              toLogo: tr.toLogo,
              position: "",
              statusLabel: "oGol Mercado",
              feeText: "Mercado oGol",
              link: tr.link
            });
          }
        } catch {
        }
      }
      for (const respRes of [fotmobPage1, fotmobPage2]) {
        if (respRes.status !== "fulfilled" || !respRes.value.ok) continue;
        try {
          const data = await respRes.value.json();
          const list = Array.isArray(data?.transfers) ? data.transfers : [];
          for (const tr of list) {
            const playerName = String(tr?.name || "").trim();
            const fromClub = String(tr?.fromClubFullName || tr?.fromClub || "").trim();
            const toClub = String(tr?.toClubFullName || tr?.toClub || "").trim();
            const playerId = tr?.playerId ? String(tr.playerId) : "";
            if (!playerName || !fromClub || !toClub || !playerId) continue;
            const key = `${playerName.toLowerCase()}_${toClub.toLowerCase()}`;
            if (seenPlayers.has(key)) continue;
            seenPlayers.add(key);
            const fromId = tr?.fromClubId ? String(tr.fromClubId) : "";
            const toId = tr?.toClubId ? String(tr.toClubId) : "";
            transfers.push({
              id: `ogol_tr_${transfers.length + 1}`,
              playerName,
              playerPhoto: `https://images.fotmob.com/image_resources/playerimages/${playerId}.png`,
              fromClub,
              fromLogo: fromId ? `https://images.fotmob.com/image_resources/logo/teamlogo/${fromId}.png` : "",
              toClub,
              toLogo: toId ? `https://images.fotmob.com/image_resources/logo/teamlogo/${toId}.png` : "",
              position: String(tr?.position?.label || "").trim(),
              statusLabel: tr?.onLoan ? "Empr\xE9stimo" : "Transfer\xEAncia",
              feeText: formatFee(tr?.fee, Boolean(tr?.onLoan)),
              link: "https://www.ogol.com.br/transfers.php"
            });
            if (transfers.length >= 28) break;
          }
        } catch {
        }
        if (transfers.length >= 28) break;
      }
      if (transfers.length > 0) {
        const bodyStr = JSON.stringify(transfers);
        apiResponseCache.set("ogol_transfers_live_v3", { body: bodyStr, ts: Date.now() });
        res.end(bodyStr);
        return;
      }
      res.end(JSON.stringify([]));
      return;
    }
    if (req.url && req.url.startsWith("/api/sonoticiaboa/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedSnb = apiResponseCache.get("sonoticiaboa_all_sections_v1");
      if (cachedSnb && Date.now() - cachedSnb.ts < 3e5) {
        res.end(cachedSnb.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const fetchSection = async (pathSlug) => {
        const list = [];
        const seen = /* @__PURE__ */ new Set();
        try {
          const r = await fetch(`https://www.sonoticiaboa.com.br/${pathSlug}`, {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36" }
          });
          if (r.ok) {
            const html = await r.text();
            for (const m of [...html.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]) {
              const href = (m[1] || "").trim();
              const txt = decodeHtml(m[2] || "");
              if (txt.length >= 22 && txt.length <= 200 && (/^\/20\d\d\//.test(href) || /sonoticiaboa\.com\.br\/20\d\d\//.test(href))) {
                const fullLink = href.startsWith("http") ? href : `https://www.sonoticiaboa.com.br${href}`;
                const key = txt.toLowerCase();
                if (!seen.has(key)) {
                  seen.add(key);
                  list.push({ id: `snb_${pathSlug}_${list.length + 1}`, title: txt, link: fullLink });
                  if (list.length >= 16) break;
                }
              }
            }
          }
        } catch {
        }
        return list;
      };
      const [turismoGastronomia, kids, boasAcoes] = await Promise.all([
        fetchSection("turismo-gastronomia"),
        fetchSection("kids"),
        fetchSection("boas-acoes")
      ]);
      const payload = JSON.stringify({ turismoGastronomia, kids, boasAcoes });
      if (turismoGastronomia.length > 0 || kids.length > 0 || boasAcoes.length > 0) {
        apiResponseCache.set("sonoticiaboa_all_sections_v1", { body: payload, ts: Date.now() });
      }
      res.end(payload);
      return;
    }
    if (req.url && req.url.startsWith("/api/brasilparalelo/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedBp = apiResponseCache.get("brasilparalelo_noticias_live_v1");
      if (cachedBp && Date.now() - cachedBp.ts < 3e5) {
        res.end(cachedBp.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.brasilparalelo.com.br/noticias", {
          signal: AbortSignal.timeout(7500),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36" }
        });
        if (r.ok) {
          const html = await r.text();
          for (const m of [...html.matchAll(/<a[^>]+href=["'](\/noticias\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]) {
            const href = (m[1] || "").trim();
            const txt = decodeHtml(m[2] || "");
            if (txt.length >= 20 && txt.length <= 200 && !/categoria|editoria|autor/i.test(href)) {
              const key = txt.toLowerCase();
              if (!seen.has(key)) {
                seen.add(key);
                items.push({ id: `bp_${items.length + 1}`, title: txt, link: `https://www.brasilparalelo.com.br${href}` });
                if (items.length >= 20) break;
              }
            }
          }
        }
      } catch {
      }
      if (items.length > 0) {
        const body = JSON.stringify(items);
        apiResponseCache.set("brasilparalelo_noticias_live_v1", { body, ts: Date.now() });
        res.end(body);
        return;
      }
      res.end(JSON.stringify([]));
      return;
    }
    if (req.url && req.url.startsWith("/api/canalrural/noticias")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedCr = apiResponseCache.get("canalrural_noticias_live_v1");
      if (cachedCr && Date.now() - cachedCr.ts < 3e5) {
        res.end(cachedCr.body);
        return;
      }
      const decodeHtml = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const r = await fetch("https://www.canalrural.com.br/feed/", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
        });
        if (r.ok) {
          const xml = await r.text();
          for (const m of [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)]) {
            const tM = m[1].match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
            const lM = m[1].match(/<link>([\s\S]*?)<\/link>/i);
            const title = decodeHtml(tM?.[1] || "");
            const link = (lM?.[1] || "https://www.canalrural.com.br/ultimas-noticias/").trim();
            if (title.length >= 16 && !seen.has(title.toLowerCase())) {
              seen.add(title.toLowerCase());
              items.push({ id: `cr_news_${items.length + 1}`, title, link });
              if (items.length >= 20) break;
            }
          }
        }
      } catch {
      }
      if (items.length === 0) {
        try {
          const jr = await fetch("https://r.jina.ai/https://www.canalrural.com.br/ultimas-noticias/", { signal: AbortSignal.timeout(8e3) });
          if (jr.ok) {
            const md = await jr.text();
            for (const m of [...md.matchAll(/\[([^\]]{24,180})\]\((https:\/\/www\.canalrural\.com\.br\/[^)]+\/[^)]+)\)/g)]) {
              const title = decodeHtml(m[1]);
              const link = m[2];
              if (!/ultimas-noticias\/?$|programas|cotacoes|videos|ao-vivo|previsao-do-tempo|anuncie/i.test(link) && !seen.has(title.toLowerCase())) {
                seen.add(title.toLowerCase());
                items.push({ id: `cr_news_${items.length + 1}`, title, link });
                if (items.length >= 18) break;
              }
            }
          }
        } catch {
        }
      }
      if (items.length > 0) {
        const body = JSON.stringify(items);
        apiResponseCache.set("canalrural_noticias_live_v1", { body, ts: Date.now() });
        res.end(body);
        return;
      }
      res.end(JSON.stringify([]));
      return;
    }
    if (req.url && req.url.startsWith("/api/canalrural/cotacoes")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedCot = apiResponseCache.get("canalrural_cotacoes_live_v1");
      if (cachedCot && Date.now() - cachedCot.ts < 3e5) {
        res.end(cachedCot.body);
        return;
      }
      const quotes = [];
      const inferQuoteIcon = (name) => {
        const n = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (n.includes("boi") || n.includes("vaca") || n.includes("bezerro")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/boi.png";
        if (n.includes("soja")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/soja.png";
        if (n.includes("milho")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/milho.png";
        if (n.includes("cafe")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/cafe.png";
        if (n.includes("trigo") || n.includes("algod")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/trigo.png";
        if (n.includes("suin") || n.includes("porc")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/porco.png";
        if (n.includes("frango")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/frango.png";
        if (n.includes("arroz")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/arroz.png";
        if (n.includes("feijao")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/feijao.png";
        if (n.includes("etanol") || n.includes("acucar")) return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/etanol.png";
        return "https://www.canalrural.com.br/wp-content/themes/canal-rural/app/assets/images/quotes/soja.png";
      };
      try {
        const jr = await fetch("https://r.jina.ai/https://www.canalrural.com.br/cotacoes/", {
          signal: AbortSignal.timeout(6e3)
        });
        if (jr.ok) {
          const md = await jr.text();
          const quoteBlockEnd = md.indexOf("](https://www.canalrural.com.br/cotacoes/)");
          const quoteSection = quoteBlockEnd > 0 ? md.slice(0, quoteBlockEnd) : md.slice(0, 6e3);
          const entryRe = /(?:!\[[^\]]*\]\((https:\/\/www\.canalrural\.com\.br\/wp-content\/[^)]+\.(?:png|svg|jpg|webp))\))?\s*([A-Za-zÀ-ÿ0-9·\s.,/-]{4,60}?)\*\*([R$\s0-9.,]+)\*\*(Em alta|Em baixa|Estável)/gi;
          const seen = /* @__PURE__ */ new Set();
          let qm;
          while ((qm = entryRe.exec(quoteSection)) !== null) {
            const rawName = (qm[2] || "").replace(/\s+/g, " ").trim();
            const price = (qm[3] || "").trim();
            const trend = (qm[4] || "Est\xE1vel").trim();
            const icon = (qm[1] || inferQuoteIcon(rawName)).trim();
            if (rawName.length >= 4 && price && !seen.has(`${rawName}_${price}`)) {
              seen.add(`${rawName}_${price}`);
              quotes.push({
                id: `cr_cot_${quotes.length + 1}`,
                name: rawName,
                price,
                trend,
                icon,
                link: "https://www.canalrural.com.br/cotacoes/"
              });
            }
          }
        }
      } catch {
      }
      if (quotes.length > 0) {
        const body = JSON.stringify(quotes);
        apiResponseCache.set("canalrural_cotacoes_live_v1", { body, ts: Date.now() });
        apiResponseCache.set("canalrural_cotacoes_stale_v1", { body, ts: Date.now() });
        res.end(body);
        return;
      }
      const staleCot = apiResponseCache.get("canalrural_cotacoes_stale_v1");
      if (staleCot?.body) {
        res.end(staleCot.body);
        return;
      }
      const fallbackQuotes = [
        { id: "cr_cot_fb_1", name: "Boi gordo S\xE3o Paulo \xB7 SP", price: "R$ 325,00", trend: "Est\xE1vel", icon: inferQuoteIcon("boi"), link: "https://www.canalrural.com.br/cotacoes/" },
        { id: "cr_cot_fb_2", name: "Soja Paranagu\xE1 \xB7 PR", price: "R$ 138,50", trend: "Em alta", icon: inferQuoteIcon("soja"), link: "https://www.canalrural.com.br/cotacoes/" },
        { id: "cr_cot_fb_3", name: "Milho Campinas \xB7 SP", price: "R$ 74,20", trend: "Est\xE1vel", icon: inferQuoteIcon("milho"), link: "https://www.canalrural.com.br/cotacoes/" },
        { id: "cr_cot_fb_4", name: "Caf\xE9 Ar\xE1bica \xB7 SP", price: "R$ 1.850,00", trend: "Em alta", icon: inferQuoteIcon("cafe"), link: "https://www.canalrural.com.br/cotacoes/" }
      ];
      const fbBody = JSON.stringify(fallbackQuotes);
      apiResponseCache.set("canalrural_cotacoes_live_v1", { body: fbBody, ts: Date.now() - 24e4 });
      res.end(fbBody);
      return;
    }
    if (req.url && req.url.startsWith("/api/natgeo/mundo-animal")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedNg = apiResponseCache.get("natgeo_mundo_animal_v1");
      if (cachedNg && Date.now() - cachedNg.ts < 6e5) {
        res.end(cachedNg.body);
        return;
      }
      const decodeXml = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
      const articles = [];
      const seenTitles = /* @__PURE__ */ new Set();
      const feeds = [
        "https://news.google.com/rss/search?q=nationalgeographic.pt+animais&hl=pt-PT&gl=PT&ceid=PT:pt-150",
        "https://news.google.com/rss/search?q=%22National+Geographic%22+%22Mundo+Animal%22&hl=pt-PT&gl=PT&ceid=PT:pt-150"
      ];
      const results = await Promise.allSettled(
        feeds.map((u) => fetch(u, { signal: AbortSignal.timeout(6500), headers: { "User-Agent": "Mozilla/5.0" } }))
      );
      for (const rr of results) {
        if (rr.status !== "fulfilled" || !rr.value.ok) continue;
        try {
          const xml = await rr.value.text();
          const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
          let im;
          while ((im = itemRe.exec(xml)) !== null) {
            const blk = im[1];
            const tM = blk.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
            const lM = blk.match(/<link>([\s\S]*?)<\/link>/i);
            const dM = blk.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
            let title = decodeXml(tM ? tM[1] : "").replace(/\s*[-|–]\s*National\s+Geographic.*$/i, "").trim();
            const link = lM ? lM[1].trim() : "https://www.nationalgeographic.pt/mundo-animal";
            const norm = title.toLowerCase();
            if (title && title.length >= 12 && !seenTitles.has(norm)) {
              seenTitles.add(norm);
              articles.push({
                id: `ng_animal_${articles.length + 1}`,
                title,
                link,
                date: dM ? dM[1].trim() : ""
              });
            }
            if (articles.length >= 18) break;
          }
        } catch {
        }
        if (articles.length >= 18) break;
      }
      if (articles.length > 0) {
        const body = JSON.stringify(articles);
        apiResponseCache.set("natgeo_mundo_animal_v1", { body, ts: Date.now() });
        res.end(body);
        return;
      }
      res.end(JSON.stringify([]));
      return;
    }
    if (req.url && req.url.startsWith("/api/espn/nba-resultados")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cachedNba = apiResponseCache.get("espn_nba_scoreboard_v2");
      if (cachedNba && Date.now() - cachedNba.ts < 45e3) {
        res.end(cachedNba.body);
        return;
      }
      const mergedEventsMap = /* @__PURE__ */ new Map();
      try {
        const nowDt = /* @__PURE__ */ new Date();
        const spDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(nowDt).replace(/-/g, "");
        const spTomorrowDt = new Date(nowDt.getTime() + 864e5);
        const spTomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(spTomorrowDt).replace(/-/g, "");
        const candidateDates = Array.from(/* @__PURE__ */ new Set([spDate, spTomorrow, "20261201"]));
        const urls = [
          "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?lang=pt&region=br",
          ...candidateDates.map((d) => `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?lang=pt&region=br&dates=${d}`)
        ];
        const resList = await Promise.allSettled(
          urls.map(
            (url) => fetch(url, {
              signal: AbortSignal.timeout(6500),
              headers: { "User-Agent": "Mozilla/5.0" }
            })
          )
        );
        for (const rr of resList) {
          if (rr.status !== "fulfilled" || !rr.value.ok) continue;
          try {
            const json = await rr.value.json();
            if (Array.isArray(json?.events)) {
              for (const ev of json.events) {
                const id = String(ev?.id || "").trim();
                if (id && !mergedEventsMap.has(id)) {
                  mergedEventsMap.set(id, ev);
                }
              }
            }
          } catch {
          }
        }
      } catch {
      }
      const events = Array.from(mergedEventsMap.values()).sort((a, b) => {
        const stA = String(a?.status?.type?.state || "pre");
        const stB = String(b?.status?.type?.state || "pre");
        const rank = (s) => s === "in" ? 0 : s === "pre" ? 1 : 2;
        if (rank(stA) !== rank(stB)) return rank(stA) - rank(stB);
        return new Date(a?.date || 0).getTime() - new Date(b?.date || 0).getTime();
      });
      const games = await Promise.all(
        events.slice(0, 20).map(async (ev) => {
          const comp = ev?.competitions?.[0];
          const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
          const home = competitors.find((c) => c.homeAway === "home") || competitors[0];
          const away = competitors.find((c) => c.homeAway === "away") || competitors[1];
          const stType = ev?.status?.type || comp?.status?.type || {};
          const state = String(stType.state || "pre");
          const isLive = state === "in";
          const isFinal = state === "post";
          let dayLabel = "";
          let timeLabel = "";
          if (ev?.date) {
            try {
              const dt = new Date(ev.date);
              if (!isNaN(dt.getTime())) {
                const dm = new Intl.DateTimeFormat("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                  day: "2-digit",
                  month: "2-digit"
                }).format(dt);
                const wk = new Intl.DateTimeFormat("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                  weekday: "short"
                }).format(dt).replace(".", "").trim();
                const wkCap = wk ? wk.charAt(0).toUpperCase() + wk.slice(1) : "";
                dayLabel = wkCap ? `${dm} (${wkCap})` : dm;
                timeLabel = new Intl.DateTimeFormat("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false
                }).format(dt);
              }
            } catch {
            }
          }
          let statusText = String(stType.shortDetail || stType.detail || "").trim();
          if (!statusText && timeLabel) {
            statusText = timeLabel;
          }
          if (isFinal) statusText = statusText.replace(/^Final$/i, "ENCERRADO");
          if (isLive && !statusText) statusText = "AO VIVO";
          const extractLeaderFromCompetitors = () => {
            const leadersOut = [];
            for (const c of [away, home]) {
              if (!c) continue;
              const side = c.homeAway || "";
              const ldrGroups = Array.isArray(c.leaders) ? c.leaders : [];
              const ptsGroup = ldrGroups.find((g) => g.name === "points" || g.abbreviation === "PTS") || ldrGroups[0];
              const topEntry = Array.isArray(ptsGroup?.leaders) ? ptsGroup.leaders[0] : null;
              const ath = topEntry?.athlete;
              if (ath?.displayName) {
                leadersOut.push({
                  teamSide: side,
                  playerName: String(ath.shortName || ath.displayName).trim(),
                  headshot: String(ath.headshot || "").trim(),
                  statShort: String(topEntry?.displayValue || "").trim()
                });
              }
            }
            return leadersOut;
          };
          let leaders = extractLeaderFromCompetitors();
          const eventId = String(ev?.id || "").trim();
          if (eventId && (isLive || isFinal)) {
            try {
              const sumRes = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${encodeURIComponent(eventId)}`, {
                signal: AbortSignal.timeout(4e3),
                headers: { "User-Agent": "Mozilla/5.0" }
              });
              if (sumRes.ok) {
                const sumJson = await sumRes.json();
                const sumLeaders = Array.isArray(sumJson?.leaders) ? sumJson.leaders : [];
                const parsed = [];
                for (const teamBlock of sumLeaders) {
                  const tId = String(teamBlock?.team?.id || "");
                  const side = tId === String(home?.team?.id) ? "home" : "away";
                  const cats = Array.isArray(teamBlock?.leaders) ? teamBlock.leaders : [];
                  const ptsCat = cats.find((x) => x.name === "points") || cats[0];
                  const topL = Array.isArray(ptsCat?.leaders) ? ptsCat.leaders[0] : null;
                  const ath = topL?.athlete;
                  if (ath?.displayName) {
                    const statVal = String(topL?.mainStat?.value || topL?.displayValue || "").trim();
                    const statLabel = String(topL?.mainStat?.label || "PTS").trim();
                    parsed.push({
                      teamSide: side,
                      playerName: String(ath.shortName || ath.displayName).trim(),
                      headshot: String(ath.headshot?.href || ath.headshot || "").trim(),
                      statShort: statVal ? `${statVal} ${statLabel}` : ""
                    });
                  }
                }
                if (parsed.length > 0) leaders = parsed;
              }
            } catch {
            }
          }
          return {
            id: eventId || `nba_${Math.random().toString(36).slice(2, 8)}`,
            dateIso: String(ev?.date || ""),
            dayLabel,
            timeLabel,
            homeName: String(home?.team?.shortDisplayName || home?.team?.displayName || "").trim(),
            homeAbbr: String(home?.team?.abbreviation || "").trim(),
            homeLogo: String(home?.team?.logo || "").trim(),
            homeScore: state === "pre" ? null : String(home?.score ?? "0"),
            awayName: String(away?.team?.shortDisplayName || away?.team?.displayName || "").trim(),
            awayAbbr: String(away?.team?.abbreviation || "").trim(),
            awayLogo: String(away?.team?.logo || "").trim(),
            awayScore: state === "pre" ? null : String(away?.score ?? "0"),
            state,
            isLive,
            isFinal,
            statusText,
            leaders
          };
        })
      );
      const bodyStr = JSON.stringify({
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        games: games.filter((g) => g.homeName && g.awayName)
      });
      apiResponseCache.set("espn_nba_scoreboard_v2", { body: bodyStr, ts: Date.now() });
      res.end(bodyStr);
      return;
    }
    const decodeHtmlEntities = (s) => (s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&aacute;/g, "\xE1").replace(/&Aacute;/g, "\xC1").replace(/&eacute;/g, "\xE9").replace(/&Eacute;/g, "\xC9").replace(/&iacute;/g, "\xED").replace(/&Iacute;/g, "\xCD").replace(/&oacute;/g, "\xF3").replace(/&Oacute;/g, "\xD3").replace(/&uacute;/g, "\xFA").replace(/&Uacute;/g, "\xDA").replace(/&atilde;/g, "\xE3").replace(/&Atilde;/g, "\xC3").replace(/&otilde;/g, "\xF5").replace(/&Otilde;/g, "\xD5").replace(/&acirc;/g, "\xE2").replace(/&ecirc;/g, "\xEA").replace(/&ocirc;/g, "\xF4").replace(/&ccedil;/g, "\xE7").replace(/&Ccedil;/g, "\xC7").replace(/&ndash;/g, "\u2013").replace(/&mdash;/g, "\u2014").replace(/&lsquo;|&rsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (req.url && req.url.startsWith("/api/perdigao/receitas")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const spDateKey = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(/* @__PURE__ */ new Date());
      const cacheKey = `perdigao_receitas_${spDateKey}`;
      const cachedRec = apiResponseCache.get(cacheKey);
      if (cachedRec && Date.now() - cachedRec.ts < 6 * 60 * 60 * 1e3) {
        res.end(cachedRec.body);
        return;
      }
      const getSpDoy = () => {
        const parts = spDateKey.split("-").map(Number);
        if (parts.length !== 3) return 1;
        const d = Date.UTC(parts[0], parts[1] - 1, parts[2]);
        const start = Date.UTC(parts[0], 0, 0);
        return Math.floor((d - start) / 864e5);
      };
      try {
        const r = await fetch("https://www.perdigao.com.br/data/catalogo/receitas-lista.json", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (r.ok) {
          const j = await r.json();
          const rawList = Array.isArray(j?.receitas) ? j.receitas : [];
          const receitas = rawList.filter((it) => it && it.n).map((it) => {
            const imgRaw = String(it.img || "").trim();
            const imagem = imgRaw ? imgRaw.startsWith("http") ? imgRaw : `https://www.perdigao.com.br${imgRaw.startsWith("/") ? "" : "/"}${imgRaw}` : "";
            const uRaw = String(it.u || "").trim();
            const link = uRaw ? uRaw.startsWith("http") ? uRaw : `https://www.perdigao.com.br${uRaw.startsWith("/") ? "" : "/"}${uRaw}` : "https://www.perdigao.com.br/receitas/";
            const rawTag = String(Array.isArray(it.pr) && it.pr[0] || Array.isArray(it.o) && it.o[0] || Array.isArray(it.i) && it.i[0] || Array.isArray(it.c) && it.c[0] || "").trim();
            const categoria = rawTag ? rawTag.replace(/-/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()) : "Receita Perdig\xE3o";
            return {
              id: String(it.id || it.s || it.n),
              nome: String(it.n || "").trim(),
              tempoMinutos: Number(it.t) > 0 ? `${Number(it.t)} min` : "30 min",
              porcoes: Number(it.p) > 0 ? `${Number(it.p)} ${Number(it.p) === 1 ? "por\xE7\xE3o" : "por\xE7\xF5es"}` : "4 por\xE7\xF5es",
              categoria,
              imagem,
              link
            };
          });
          if (receitas.length > 0) {
            const daily = receitas[getSpDoy() % receitas.length];
            const body = JSON.stringify({ daily, recipes: receitas.slice(0, 60), total: receitas.length, dateKey: spDateKey });
            apiResponseCache.set(cacheKey, { body, ts: Date.now() });
            res.end(body);
            return;
          }
        }
      } catch {
      }
      const fallbackDaily = {
        id: "perd_fb_1",
        nome: "Lasanha \xE0 Bolonhesa com Lingui\xE7a Toscana Perdig\xE3o",
        tempoMinutos: "50 min",
        porcoes: "6 por\xE7\xF5es",
        categoria: "Almo\xE7o em Fam\xEDlia",
        imagem: "https://www.perdigao.com.br/images/receitas/receita-lasanha-bolonhesa.jpg",
        link: "https://www.perdigao.com.br/receitas/"
      };
      res.end(JSON.stringify({ daily: fallbackDaily, recipes: [fallbackDaily], total: 1, dateKey: spDateKey }));
      return;
    }
    if (req.url && req.url.startsWith("/api/sadia/receitas")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const spDateKey = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(/* @__PURE__ */ new Date());
      const cacheKey = `sadia_receitas_${spDateKey}`;
      const cachedRec = apiResponseCache.get(cacheKey);
      if (cachedRec && Date.now() - cachedRec.ts < 6 * 60 * 60 * 1e3) {
        res.end(cachedRec.body);
        return;
      }
      const getSpDoy = () => {
        const parts = spDateKey.split("-").map(Number);
        if (parts.length !== 3) return 1;
        const d = Date.UTC(parts[0], parts[1] - 1, parts[2]);
        const start = Date.UTC(parts[0], 0, 0);
        return Math.floor((d - start) / 864e5);
      };
      const sadiaUrl = "https://www.sadia.com.br/receitas/?ingredientes=Receitas%20com%20Carne%20de%20Porco%2CReceitas%20com%20Cortes%20Bovinos%2CReceitas%20com%20Bacon%2CReceitas%20com%20Lingui%C3%A7a%2CReceitas%20com%20Frango%2CReceitas%20com%20Frios%2CLanches%20e%20Tortas%2CMassas%2CSalada%2CMignoneto&refeicao=Caf%C3%A9%20Da%20Manh%C3%A3%2CBrunch%2CAlmo%C3%A7o%2CJantar%2CPetiscos%2CLanche%20da%20Tarde&ocasiao=Crian%C3%A7as%20em%20Casa%2CDia-a-Dia%2CComer%20Sozinho%2CComer%20a%20Dois%2CFinal%20de%20Semana%2CFome%20Monstra%2CReceber%20Amigos%2CRefei%C3%A7%C3%A3o%20em%20Fam%C3%ADlia&tempo-de-preparo=30%20Minutinhos%20No%20M%C3%A1ximo%2CLanche%20R%C3%A1pido%2CCozinhar%20Sem%20Pressa%2CPronto%20Em%20Menos%20De%201%20Hora";
      try {
        const r = await fetch(sadiaUrl, {
          signal: AbortSignal.timeout(8e3),
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (r.ok) {
          const html = await r.text();
          const recipes = [];
          const seen = /* @__PURE__ */ new Set();
          const cardRe = /data-component="blocks\/recipe-card"[\s\S]{0,600}?<a\b([^>]+)>([\s\S]*?)<\/a>/gi;
          let m;
          while ((m = cardRe.exec(html)) !== null && recipes.length < 150) {
            const attrs = m[1] || "";
            const inner = m[2] || "";
            const getAttr = (name) => {
              const am = attrs.match(new RegExp(`${name}=["']([^"']*)["']`, "i"));
              return am ? am[1].trim() : "";
            };
            const href = getAttr("href");
            const dataId = getAttr("data-id");
            const minsRaw = getAttr("data-time");
            const portRaw = getAttr("data-portion");
            const tipoRaw = getAttr("data-type");
            const imgM = inner.match(/data-src=["']([^"']+)["']|src=["'](https?:\/\/[^"']+)["']/i);
            const altM = inner.match(/alt=["']([^"']+)["']/i);
            const titleM = inner.match(/<(?:h2|h3|span)[^>]*class="[^"]*(?:title|name)[^"]*"[^>]*>([\s\S]*?)<\/(?:h2|h3|span)>/i);
            const nome = decodeHtmlEntities((titleM ? titleM[1].replace(/<[^>]+>/g, "") : altM ? altM[1] : "").trim());
            if (!nome || seen.has(nome.toLowerCase())) continue;
            seen.add(nome.toLowerCase());
            const rawImg = imgM ? imgM[1] || imgM[2] || "" : "";
            const imagem = rawImg ? rawImg.startsWith("http") ? rawImg : `https://www.sadia.com.br/${rawImg.replace(/^\/+/, "")}` : "";
            const link = href ? href.startsWith("http") ? href : `https://www.sadia.com.br/${href.replace(/^\/+/, "")}` : sadiaUrl;
            const minsNum = parseInt(minsRaw, 10);
            const portNum = parseInt(portRaw, 10);
            recipes.push({
              id: dataId || `sadia_rec_${recipes.length + 1}`,
              nome,
              tempoMinutos: !isNaN(minsNum) && minsNum > 0 ? `${minsNum} min` : "25 min",
              porcoes: !isNaN(portNum) && portNum > 0 ? `${portNum} ${portNum === 1 ? "por\xE7\xE3o" : "por\xE7\xF5es"}` : "4 por\xE7\xF5es",
              categoria: tipoRaw ? tipoRaw.split(",")[0].trim() : "Receita Sadia",
              imagem,
              link
            });
          }
          if (recipes.length > 0) {
            const daily = recipes[getSpDoy() % recipes.length];
            const body = JSON.stringify({ daily, recipes: recipes.slice(0, 60), total: recipes.length, dateKey: spDateKey });
            apiResponseCache.set(cacheKey, { body, ts: Date.now() });
            res.end(body);
            return;
          }
        }
      } catch {
      }
      const fallbackDaily = {
        id: "sadia_rec_fb1",
        nome: "Sandu\xEDche de Metro com Presunto Sadia",
        tempoMinutos: "15 min",
        porcoes: "10 por\xE7\xF5es",
        categoria: "Lanches R\xE1pidos",
        imagem: "https://www.sadia.com.br/assets/images/placeholder-237x320.webp",
        link: sadiaUrl
      };
      res.end(JSON.stringify({ daily: fallbackDaily, recipes: [fallbackDaily], total: 1, dateKey: spDateKey }));
      return;
    }
    if (req.url && req.url.startsWith("/api/sadia/produtos")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cacheKey = "sadia_produtos_live_v1";
      const cachedProd = apiResponseCache.get(cacheKey);
      if (cachedProd && Date.now() - cachedProd.ts < 30 * 60 * 1e3) {
        res.end(cachedProd.body);
        return;
      }
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const [mercRes, sadiaRes] = await Promise.allSettled([
          fetch("https://r.jina.ai/https://www.mercatoemcasa.com.br/produtos/marca/sadia", {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0" }
          }),
          fetch("https://www.sadia.com.br/produtos/", {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0" }
          })
        ]);
        if (mercRes.status === "fulfilled" && mercRes.value.ok) {
          const md = await mercRes.value.text();
          const cardRe = /\[!\[Image\s+\d+:\s*([^\]]+)\]\((https?:\/\/[^\)]+)\)\s*####\s*([\s\S]*?)\]\((https:\/\/www\.mercatoemcasa\.com\.br\/produto\/[^\)]+)\)/g;
          let m;
          while ((m = cardRe.exec(md)) !== null && items.length < 24) {
            const rawImg = m[2].trim();
            const bodyBlock = m[3].replace(/\s+/g, " ").trim();
            const buyUrl = m[4].trim();
            const prices = [...bodyBlock.matchAll(/R\$\s*[\d.,]+/g)].map((p) => p[0].trim());
            const valor = prices.length > 0 ? prices[prices.length - 1] : "";
            const precoDe = prices.length > 1 ? prices[0] : void 0;
            const cleanTitle = bodyBlock.split(/R\$/)[0].trim() || m[1].trim();
            if (!cleanTitle || !valor || valor === "R$ 0,00") continue;
            const key = cleanTitle.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            items.push({
              id: `sadia_prod_${items.length + 1}`,
              marca: "Sadia",
              nome: cleanTitle,
              categoria: "Produtos Sadia",
              valor,
              precoDe,
              ondeComprar: "Mercato em Casa (mercatoemcasa.com.br)",
              linkComprar: buyUrl,
              imagem: rawImg,
              link: "https://www.sadia.com.br/produtos/"
            });
          }
        }
        if (sadiaRes.status === "fulfilled" && sadiaRes.value.ok && items.length < 18) {
          const html = await sadiaRes.value.text();
          const spRe = /<a[^>]+href="([^"]+)"[^>]*class="[^"]*thumb-link[^"]*"[^>]*>[\s\S]*?<img[^>]+(?:data-src|src)="([^"]+)"[\s\S]*?<h3[^>]*class="[^"]*title-card-product[^"]*"[^>]*>([\s\S]*?)<\/h3>/gi;
          let m;
          while ((m = spRe.exec(html)) !== null && items.length < 24) {
            const href = m[1].trim();
            const img = m[2].trim();
            const nome = decodeHtmlEntities(m[3].replace(/<[^>]+>/g, "").trim());
            if (!nome || seen.has(nome.toLowerCase())) continue;
            seen.add(nome.toLowerCase());
            items.push({
              id: `sadia_cat_${items.length + 1}`,
              marca: "Sadia",
              nome,
              categoria: "Cat\xE1logo Sadia",
              valor: "Confira no Mercato em Casa",
              ondeComprar: "Mercato em Casa / Supermercados",
              linkComprar: `https://www.mercatoemcasa.com.br/busca?q=${encodeURIComponent(nome)}`,
              imagem: img.startsWith("http") ? img : `https://www.sadia.com.br/${img.replace(/^\/+/, "")}`,
              link: href.startsWith("http") ? href : `https://www.sadia.com.br/${href.replace(/^\/+/, "")}`
            });
          }
        }
      } catch {
      }
      if (items.length === 0) {
        items.push(
          {
            id: "sadia_fb_1",
            marca: "Sadia",
            nome: "Sobrecoxa de Frango Sadia 1Kg",
            categoria: "Aves Sadia",
            valor: "R$ 13,39",
            ondeComprar: "Mercato em Casa (mercatoemcasa.com.br)",
            linkComprar: "https://www.mercatoemcasa.com.br/produtos/marca/sadia",
            imagem: "https://www.sadia.com.br/assets/images/placeholder-237x320.webp",
            link: "https://www.sadia.com.br/produtos/"
          },
          {
            id: "sadia_fb_2",
            marca: "Sadia",
            nome: "Nuggets de Frango Tradicional Sadia 300g",
            categoria: "Empanados Sadia",
            valor: "R$ 11,99",
            ondeComprar: "Mercato em Casa (mercatoemcasa.com.br)",
            linkComprar: "https://www.mercatoemcasa.com.br/produtos/marca/sadia",
            imagem: "https://www.sadia.com.br/assets/images/placeholder-237x320.webp",
            link: "https://www.sadia.com.br/produtos/"
          }
        );
      }
      const body = JSON.stringify(items);
      apiResponseCache.set(cacheKey, { body, ts: Date.now() });
      res.end(body);
      return;
    }
    if (req.url && req.url.startsWith("/api/perdigao/produtos")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cacheKey = "perdigao_produtos_live_v1";
      const cachedProd = apiResponseCache.get(cacheKey);
      if (cachedProd && Date.now() - cachedProd.ts < 30 * 60 * 1e3) {
        res.end(cachedProd.body);
        return;
      }
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      try {
        const [mercRes, perdRes] = await Promise.allSettled([
          fetch("https://r.jina.ai/https://www.mercatoemcasa.com.br/produtos/marca/perdigao", {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0" }
          }),
          fetch("https://www.perdigao.com.br/data/catalogo/produtos-lista.json", {
            signal: AbortSignal.timeout(7e3),
            headers: { "User-Agent": "Mozilla/5.0" }
          })
        ]);
        if (mercRes.status === "fulfilled" && mercRes.value.ok) {
          const md = await mercRes.value.text();
          const cardRe = /\[!\[Image\s+\d+:\s*([^\]]+)\]\((https?:\/\/[^\)]+)\)\s*####\s*([\s\S]*?)\]\((https:\/\/www\.mercatoemcasa\.com\.br\/produto\/[^\)]+)\)/g;
          let m;
          while ((m = cardRe.exec(md)) !== null && items.length < 24) {
            const rawImg = m[2].trim();
            const bodyBlock = m[3].replace(/\s+/g, " ").trim();
            const buyUrl = m[4].trim();
            const prices = [...bodyBlock.matchAll(/R\$\s*[\d.,]+/g)].map((p) => p[0].trim());
            const valor = prices.length > 0 ? prices[prices.length - 1] : "";
            const precoDe = prices.length > 1 ? prices[0] : void 0;
            const cleanTitle = bodyBlock.split(/R\$/)[0].trim() || m[1].trim();
            if (!cleanTitle || !valor || valor === "R$ 0,00") continue;
            const key = cleanTitle.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            items.push({
              id: `perdigao_prod_${items.length + 1}`,
              marca: "Perdig\xE3o",
              nome: cleanTitle,
              categoria: "Produtos Perdig\xE3o",
              valor,
              precoDe,
              ondeComprar: "Mercato em Casa (mercatoemcasa.com.br)",
              linkComprar: buyUrl,
              imagem: rawImg,
              link: "https://www.perdigao.com.br/produtos/"
            });
          }
        }
        if (perdRes.status === "fulfilled" && perdRes.value.ok && items.length < 18) {
          const j = await perdRes.value.json();
          const rawItens = Array.isArray(j?.itens) ? j.itens : [];
          for (const it of rawItens) {
            if (items.length >= 24) break;
            const nome = String(it?.n || "").trim();
            if (!nome || seen.has(nome.toLowerCase())) continue;
            seen.add(nome.toLowerCase());
            const imgRaw = String(it?.img || "").trim();
            const uRaw = String(it?.u || "").trim();
            items.push({
              id: `perdigao_cat_${it?.id || items.length + 1}`,
              marca: "Perdig\xE3o",
              nome,
              categoria: String(it?.cn || "Cat\xE1logo Perdig\xE3o").trim(),
              valor: "Confira no Mercato em Casa",
              ondeComprar: "Mercato em Casa / Supermercados",
              linkComprar: `https://www.mercatoemcasa.com.br/busca?q=${encodeURIComponent(nome)}`,
              imagem: imgRaw ? imgRaw.startsWith("http") ? imgRaw : `https://www.perdigao.com.br${imgRaw.startsWith("/") ? "" : "/"}${imgRaw}` : "",
              link: uRaw ? uRaw.startsWith("http") ? uRaw : `https://www.perdigao.com.br${uRaw.startsWith("/") ? "" : "/"}${uRaw}` : "https://www.perdigao.com.br/produtos/"
            });
          }
        }
      } catch {
      }
      if (items.length === 0) {
        items.push(
          {
            id: "perd_fb_1",
            marca: "Perdig\xE3o",
            nome: "Sobrecoxa de Frango Perdig\xE3o 800g",
            categoria: "Aves Perdig\xE3o",
            valor: "R$ 11,83",
            ondeComprar: "Mercato em Casa (mercatoemcasa.com.br)",
            linkComprar: "https://www.mercatoemcasa.com.br/produtos/marca/perdigao",
            imagem: "https://brfsaprodutosprd.blob.core.windows.net/centralbrf/MKP_SOBIPP_417020.webp",
            link: "https://www.perdigao.com.br/produtos/"
          },
          {
            id: "perd_fb_2",
            marca: "Perdig\xE3o",
            nome: "Lingui\xE7a Toscana c/ Queijo Coalho Perdig\xE3o Na Brasa 600g",
            categoria: "Churrasco Perdig\xE3o",
            valor: "R$ 19,49",
            ondeComprar: "Mercato em Casa (mercatoemcasa.com.br)",
            linkComprar: "https://www.mercatoemcasa.com.br/produtos/marca/perdigao",
            imagem: "https://brf.my.salesforce.com/servlet/servlet.ImageServer?id=015U6000009E1NF&oid=00D410000012TJa",
            link: "https://www.perdigao.com.br/produtos/"
          }
        );
      }
      const body = JSON.stringify(items);
      apiResponseCache.set(cacheKey, { body, ts: Date.now() });
      res.end(body);
      return;
    }
    if (req.url && req.url.startsWith("/api/friboi/friboi-mais")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cacheKey = "friboi_mais_live_v1";
      const cachedFb = apiResponseCache.get(cacheKey);
      if (cachedFb && Date.now() - cachedFb.ts < 2 * 60 * 60 * 1e3) {
        res.end(cachedFb.body);
        return;
      }
      const items = [];
      try {
        const r = await fetch("https://www.friboi.com.br/friboi-mais/", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (r.ok) {
          const html = await r.text();
          const ndMatch = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
          if (ndMatch) {
            const nd = JSON.parse(ndMatch[1]);
            const attrs = nd?.props?.pageProps?.pageData?.attributes || {};
            const thumbUrl = attrs?.thumbnail?.data?.attributes?.url || attrs?.pageSeo?.metaImage?.data?.attributes?.url || "";
            const blocks = attrs?.blockList?.[0]?.groups?.[0]?.blocks || [];
            for (const b of blocks) {
              if (b?.title && (b?.subtitle || b?.description)) {
                items.push({
                  id: `friboi_blk_${b.id || items.length + 1}`,
                  titulo: String(b.title).replace(/\s+/g, " ").trim(),
                  descricao: String(b.subtitle || b.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
                  imagem: thumbUrl,
                  link: "https://www.friboi.com.br/friboi-mais/"
                });
              }
              const cards = Array.isArray(b?.card) ? b.card : Array.isArray(b?.cards) ? b.cards : [];
              for (const c of cards) {
                if (c?.title) {
                  items.push({
                    id: `friboi_card_${c.id || items.length + 1}`,
                    titulo: `Friboi+ ${String(c.title).trim()}`,
                    descricao: String(c.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
                    imagem: c?.image?.data?.attributes?.url || thumbUrl,
                    link: "https://www.friboi.com.br/friboi-mais/"
                  });
                }
              }
            }
          }
        }
      } catch {
      }
      if (items.length === 0) {
        items.push({
          id: "friboi_fb_1",
          titulo: "Friboi+, seu a\xE7ougue nota 10.",
          descricao: "Garantia de origem, cortes selecionados e cuidado dos mestres a\xE7ougueiros nos supermercados.",
          imagem: "https://painel-friboi-production.s3.us-east-1.amazonaws.com/friboi_mais_seu_acougue_nota_10_thumb_786d2dc927.jpg",
          link: "https://www.friboi.com.br/friboi-mais/"
        });
      }
      const body = JSON.stringify(items);
      apiResponseCache.set(cacheKey, { body, ts: Date.now() });
      res.end(body);
      return;
    }
    if (req.url && req.url.startsWith("/api/vagalume/news")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      const cacheKey = "vagalume_news_rss_v1";
      const cachedVg = apiResponseCache.get(cacheKey);
      if (cachedVg && Date.now() - cachedVg.ts < 15 * 60 * 1e3) {
        res.end(cachedVg.body);
        return;
      }
      const news = [];
      try {
        const r = await fetch("https://www.vagalume.com.br/news/index.xml", {
          signal: AbortSignal.timeout(7e3),
          headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (r.ok) {
          const xml = await r.text();
          const itemRe = /<item>([\s\S]*?)<\/item>/gi;
          let m;
          const extractTag = (block, tag) => {
            const tm = block.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, "i"));
            return tm ? decodeHtmlEntities(tm[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()) : "";
          };
          while ((m = itemRe.exec(xml)) !== null && news.length < 30) {
            const blk = m[1];
            const title = extractTag(blk, "title");
            const link = extractTag(blk, "link") || "https://www.vagalume.com.br/news/";
            const summary = extractTag(blk, "description");
            const pubDate = extractTag(blk, "pubDate");
            if (title) {
              news.push({
                id: `vagalume_${news.length + 1}`,
                title,
                summary: summary && summary !== title ? summary.slice(0, 180) : "",
                pubDate,
                link
              });
            }
          }
        }
      } catch {
      }
      if (news.length === 0) {
        news.push({
          id: "vagalume_fb_1",
          title: "Vagalume News: Acompanhe as novidades do mundo da m\xFAsica, lan\xE7amentos e turn\xEAs",
          summary: "Principais not\xEDcias de pop, rock, sertanejo e lan\xE7amentos musicais.",
          pubDate: "",
          link: "https://www.vagalume.com.br/news/"
        });
      }
      const body = JSON.stringify(news);
      apiResponseCache.set(cacheKey, { body, ts: Date.now() });
      res.end(body);
      return;
    }
    if (req.url && req.url.startsWith("/api/youtube/playlist-timeline")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      const urlObj = new URL(req.url, "http://localhost");
      const defaultLists = [
        "PL0fnVLC14IwwrqxmluAw6lzW6XF7hNVKf",
        "PLI4c3uchCI7UQxnvjwpN-bfXcyg3M6fKh",
        "PL0NPylh1s2DKzOFgk_cDW-ay-ClxnppW-"
      ];
      const defaultAnchors = ["k6M5C-oKw9k", "0habxsuXW4g", "s1ysoohV_zA"];
      const rawLists = urlObj.searchParams.get("lists") || urlObj.searchParams.get("list") || "";
      const rawAnchors = urlObj.searchParams.get("anchors") || urlObj.searchParams.get("anchor") || "";
      const playlistIds = rawLists ? rawLists.split(",").map((s) => s.trim()).filter(Boolean) : defaultLists;
      const anchors = rawAnchors ? rawAnchors.split(",").map((s) => s.trim()) : defaultAnchors;
      const cacheKey = `yt_timeline_v3_${playlistIds.join("_")}_${anchors.join("_")}`;
      const cached = apiResponseCache.get(cacheKey);
      const EPOCH_START_SEC = 17e8;
      if (cached && Date.now() - cached.ts < 6 * 60 * 60 * 1e3) {
        try {
          const parsed = JSON.parse(cached.body);
          res.end(JSON.stringify({ ...parsed, serverNowMs: Date.now() }));
          return;
        } catch {
        }
      }
      const fetchSinglePlaylist = async (plId, anchorId) => {
        const listVideos = [];
        try {
          const rssResp = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(plId)}`, {
            signal: AbortSignal.timeout(5500),
            headers: { "User-Agent": "Mozilla/5.0" }
          });
          if (rssResp.ok) {
            const xml = await rssResp.text();
            const entryRe = /<entry>([\s\S]*?)<\/entry>/gi;
            let em;
            while ((em = entryRe.exec(xml)) !== null) {
              const block = em[1];
              const vidM = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i);
              const titleM = block.match(/<title>([^<]*)<\/title>/i);
              if (vidM && vidM[1]) {
                listVideos.push({
                  videoId: vidM[1].trim(),
                  title: titleM ? decodeHtmlEntities(titleM[1].trim()) : "Brasil L\xEDder TV",
                  durationSec: 240
                });
              }
            }
          }
        } catch {
        }
        if (listVideos.length > 0 && anchorId) {
          const anchorIdx = listVideos.findIndex((v) => v.videoId === anchorId);
          if (anchorIdx > 0) {
            return [...listVideos.slice(anchorIdx), ...listVideos.slice(0, anchorIdx)];
          }
        }
        return listVideos;
      };
      const playlistResults = await Promise.all(
        playlistIds.map((plId, idx) => fetchSinglePlaylist(plId, anchors[idx] || ""))
      );
      let videos = playlistResults.flat();
      if (videos.length === 0) {
        videos = [
          { videoId: "k6M5C-oKw9k", title: "Ne-Yo - Miss Independent", durationSec: 240 },
          { videoId: "GJ26gAc7BtU", title: "Chris Brown - Say Goodbye", durationSec: 260 },
          { videoId: "eNII9PDlFJ0", title: "Chris Brown - Kiss Kiss", durationSec: 250 },
          { videoId: "0habxsuXW4g", title: "Mariah Carey - We Belong Together", durationSec: 205 },
          { videoId: "8XNaPX6MKlU", title: "Mary J. Blige - Be Without You", durationSec: 250 },
          { videoId: "H64QG4UsrGI", title: "Mario - Let Me Love You", durationSec: 255 },
          { videoId: "s1ysoohV_zA", title: "The Human League - Human", durationSec: 225 },
          { videoId: "uPudE8nDog0", title: "The Human League - Don't You Want Me", durationSec: 235 },
          { videoId: "p3j2NYZ8FKs", title: "Pet Shop Boys - West End Girls", durationSec: 245 }
        ];
      } else {
        const probeLimit = Math.min(videos.length, 45);
        void Promise.allSettled(
          videos.slice(0, probeLimit).map(async (v) => {
            try {
              const wr = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(v.videoId)}`, {
                signal: AbortSignal.timeout(2500),
                headers: { "User-Agent": "Mozilla/5.0" }
              });
              if (wr.ok) {
                const html = await wr.text();
                const lm = html.match(/"lengthSeconds":"(\d+)"/);
                if (lm && lm[1]) {
                  const sec = parseInt(lm[1], 10);
                  if (sec >= 30 && sec <= 10800) {
                    v.durationSec = sec;
                  }
                }
              }
            } catch {
            }
          })
        ).then(() => {
          const totalUpdated = videos.reduce((acc, v) => acc + Math.max(45, Number(v.durationSec) || 240), 0) || 240;
          apiResponseCache.set(cacheKey, {
            body: JSON.stringify({ playlistIds, epochStartSec: EPOCH_START_SEC, totalDurationSec: totalUpdated, videos }),
            ts: Date.now()
          });
        });
      }
      const totalDurationSec = videos.reduce((acc, v) => acc + Math.max(45, Number(v.durationSec) || 240), 0) || 240;
      const payloadObj = {
        playlistIds,
        epochStartSec: EPOCH_START_SEC,
        totalDurationSec,
        videos
      };
      apiResponseCache.set(cacheKey, { body: JSON.stringify(payloadObj), ts: Date.now() });
      res.end(JSON.stringify({ ...payloadObj, serverNowMs: Date.now() }));
      return;
    }
    next();
  });
}
function registerAllApiMiddlewares(appOrMiddlewares, opts) {
  const middlewares = appOrMiddlewares?.middlewares || appOrMiddlewares;
  registerFotmobAndMediaProxy(middlewares);
  registerRadioMetadata(appOrMiddlewares, opts);
  registerTeamCrestResolver(middlewares);
  registerExternalServices(middlewares);
}

// server/vercel-entry.ts
var config = {
  api: {
    bodyParser: false
  }
};
var stack = [];
var initError = "";
var middlewareHost = {
  use(fn) {
    stack.push(fn);
  }
};
middlewareHost.use((req, _res, next) => {
  try {
    const urlObj = new URL(req.url || "/", "http://localhost");
    const apiPath = urlObj.searchParams.get("__api_path");
    if (apiPath !== null) {
      urlObj.searchParams.delete("__api_path");
      const cleaned = apiPath.replace(/^\/+/, "");
      const qs = urlObj.searchParams.toString();
      req.url = `/api/${cleaned}${qs ? `?${qs}` : ""}`;
    } else if (urlObj.pathname === "/api/index" || urlObj.pathname === "/api") {
      req.url = "/api/health";
    }
  } catch {
  }
  next();
});
middlewareHost.use((req, res, next) => {
  if (req.url && req.url.split("?")[0] === "/api/health") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.end(
      JSON.stringify({
        ok: true,
        runtime: "vercel-cjs",
        initError: initError || null,
        now: Date.now()
      })
    );
    return;
  }
  next();
});
try {
  registerAllApiMiddlewares(middlewareHost, { isServerless: true });
} catch (err) {
  initError = err?.stack || err?.message || String(err);
}
middlewareHost.use((req, res) => {
  if (!res.writableEnded && !res.finished) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: "Not found", path: req.url }));
  }
});
async function handler(req, res) {
  try {
    let idx = 0;
    const isDone = () => Boolean(res.writableEnded || res.finished);
    const runNext = async (err) => {
      if (err) {
        if (!isDone()) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ error: err?.message || "Internal server error" }));
        }
        return;
      }
      if (isDone() || idx >= stack.length) return;
      const fn = stack[idx++];
      let nextCalled = false;
      await new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (typeof res.off === "function") {
            res.off("finish", finish);
            res.off("close", finish);
          } else if (typeof res.removeListener === "function") {
            res.removeListener("finish", finish);
            res.removeListener("close", finish);
          }
          resolve();
        };
        if (!isDone() && typeof res.once === "function") {
          res.once("finish", finish);
          res.once("close", finish);
        }
        const next = (nextErr) => {
          if (nextCalled) return;
          nextCalled = true;
          if (typeof res.off === "function") {
            res.off("finish", finish);
            res.off("close", finish);
          } else if (typeof res.removeListener === "function") {
            res.removeListener("finish", finish);
            res.removeListener("close", finish);
          }
          void runNext(nextErr).then(finish, finish);
        };
        try {
          const ret = fn(req, res, next);
          if (ret && typeof ret.then === "function") {
            ret.then(
              () => {
                if (!nextCalled && isDone()) finish();
              },
              (e) => {
                if (!nextCalled) next(e);
                else finish();
              }
            );
          } else if (!nextCalled && isDone()) {
            finish();
          }
        } catch (syncErr) {
          if (!nextCalled) next(syncErr);
          else finish();
        }
      });
    };
    await runNext();
  } catch (fatalErr) {
    if (!res.writableEnded && !res.finished) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: fatalErr?.message || "Fatal handler error" }));
    }
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  config
});
if (module.exports && module.exports.default) { var _fn = module.exports.default; _fn.default = _fn; _fn.config = module.exports.config; module.exports = _fn; }
