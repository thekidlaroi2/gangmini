const { WebSocketServer } = require("ws"),
  http = require("http"),
  fs = require("fs"),
  crypto = require("crypto"),
  C = require("./core");
const rewarded = process.env.TRACE_REWARDS === "yes",
  allowed = process.env.TRACE_ORIGIN;
let admin;
if (rewarded) {
  if (!allowed?.startsWith("https://")) throw Error("TRACE_ORIGIN required");
  admin = require("firebase-admin");
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: "gangmini-53dfd",
    databaseURL:
      "https://gangmini-53dfd-default-rtdb.asia-southeast1.firebasedatabase.app",
  });
}
const server = http.createServer((req, res) => {
  if (!["/", "/trace.html"].includes(req.url)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(fs.readFileSync(__dirname + "/../trace.html"));
});
const ws = new WebSocketServer({ server, maxPayload: 8192 }),
  rooms = new Map(),
  active = new Set();
function send(s, m) {
  if (s.readyState === 1 && s.bufferedAmount < 131072)
    s.send(JSON.stringify(m));
}
function lobby(r) {
  for (let s of r.users)
    send(s, {
      code: r.code,
      names: r.users.map((u) => u.name),
      host: r.users[0] === s,
      rewarded,
    });
}
async function pay(r, s, p) {
  if (!rewarded || !r.eligible || r.game.t < 80)
    return send(s, { receipt: "연습 경기 · 계정 보상 없음" });
  const day = new Date(Date.now() + 32400000).toISOString().slice(0, 10);
  try {
    let amount = 0;
    const result = await admin
      .database()
      .ref("economy/" + s.uid)
      .transaction((e) => {
        if (!e) return e;
        if (!Number.isSafeInteger(e.coins) || e.coins < 0) return;
        let a = e.traceStats || {},
          today = a.day === day;
        if (a.match === r.match || (today && a.count >= 10)) return;
        amount = p.reward + (p.win && a.first !== day ? 50 : 0);
        return {
          ...e,
          coins: e.coins + amount,
          traceStats: {
            day,
            count: today ? a.count + 1 : 1,
            first: p.win ? day : a.first || "",
            match: r.match,
            wins: (a.wins || 0) + Number(p.win),
            escapes: (a.escapes || 0) + Number(p.win && p.f),
            policeWins: (a.policeWins || 0) + Number(p.win && !p.f),
            captures: (a.captures || 0) + p.catches,
            badges: {
              ...a.badges,
              ...Object.fromEntries(p.badges.map((b) => [b, true])),
            },
          },
        };
      });
    send(s, {
      receipt:
        result.committed && amount
          ? "계정 +" + amount + " 코인"
          : "지급 제외 · 지갑 또는 일일 한도 확인",
    });
  } catch {
    send(s, { receipt: "계정 지급 실패" });
  }
}
ws.on("connection", (s, req) => {
  if (allowed && req.headers.origin !== allowed) return s.close(1008);
  let r,
    joining = false,
    limit = 0,
    last = 0,
    chat = 0;
  s.alive = true;
  s.on("pong", () => (s.alive = true));
  s.on("message", async (raw) => {
    try {
      let now = Date.now();
      if (now - last > 1000) {
        limit = 0;
        last = now;
      }
      if (++limit > 60) return;
      let m = JSON.parse(raw);
      if (!r) {
        if (joining || m.type !== "join") return;
        joining = true;
        if (rewarded) {
          let u = await admin.auth().verifyIdToken(m.token, true);
          if (active.has(u.uid) || u.firebase.sign_in_provider === "anonymous")
            throw Error();
          s.uid = u.uid;
        }
        if (s.readyState !== 1) return;
        let code = String(m.code || "");
        if (!code) {
          if (rooms.size >= 100) throw Error();
          do {
            code = String(crypto.randomInt(100000, 1000000));
          } while (rooms.has(code));
          rooms.set(code, { users: [], code, next: 1 });
        }
        let room = rooms.get(code);
        if (!room || room.game || room.users.length >= 12)
          return s.close(
            1008,
            "방 코드나 인원을 확인하세요. 진행 중인 방은 입장할 수 없어요.",
          );
        s.name = String(m.name || "요원").slice(0, 12);
        s.avatar = Object.fromEntries(
          [
            "hair",
            "hairColor",
            "hat",
            "face",
            "outfit",
            "outfitColor",
            "glasses",
          ]
            .filter(
              (k) =>
                typeof m.avatar?.[k] === "string" &&
                /^[#a-zA-Z0-9_-]{1,60}$/.test(m.avatar[k]),
            )
            .map((k) => [k, m.avatar[k]]),
        );
        r = room;
        s.id = Array.from({ length: 12 }, (_, i) => i + 1).find(
          (id) => !r.users.some((u) => u.id === id),
        );
        r.users.push(s);
        if (s.uid) active.add(s.uid);
        return lobby(r);
      }
      if (
        m.type === "start" &&
        s === r.users[0] &&
        !r.game &&
        r.users.length >= 3
      ) {
        r.match = crypto.randomUUID();
        r.eligible = true;
        r.game = C.newGame(
          r.users.map(({ id, name, avatar }) => ({ id, name, avatar })),
        );
        return;
      }
      let g = r.game;
      if (!g) return;
      if (g.winner) {
        if (m.type === "reset" && s === r.users[0] && !r.paying) {
          r.game = null;
          lobby(r);
        }
        return;
      }
      let p = g.ps.find((p) => p.id === s.id);
      if (!p || p.out) return;
      if (
        m.type === "move" &&
        [m.x, m.y].every((n) => Number.isFinite(n) && Math.abs(n) <= 1)
      ) {
        p.dx = m.x;
        p.dy = m.y;
        p.run = !!m.run;
        p.input = g.t;
      }
      if (m.type === "act") C.act(g, p);
      if (m.type === "scan") C.scan(g, p, m.i);
      if (m.type === "chat" && now - chat > 700) {
        chat = now;
        g.chat.push({
          f: p.f,
          text: p.name + " · " + String(m.text).slice(0, 80),
        });
        if (g.chat.length > 20) g.chat.shift();
      }
    } catch {
      s.close(1008, "입력 또는 계정 인증 오류");
    }
  });
  s.on("close", () => {
    if (!r) return;
    if (s.uid) active.delete(s.uid);
    r.users = r.users.filter((u) => u !== s);
    if (!r.users.length) return rooms.delete(r.code);
    let g = r.game;
    if (!g) return lobby(r);
    if (!g.winner) {
      r.eligible = false;
      let p = g.ps.find((p) => p.id === s.id);
      p.out = true;
      if (!g.ps.some((o) => !o.out && o.f === p.f))
        C.finish(g, p.f ? "수사관" : "도망자", "상대 팀 이탈");
    }
  });
});
let frame = 0;
setInterval(() => {
  frame++;
  if (frame % 400 === 0)
    for (let s of ws.clients) {
      if (!s.alive) s.terminate();
      else {
        s.alive = false;
        s.ping();
      }
    }
  for (let r of rooms.values()) {
    let g = r.game;
    if (!g || g.sent) continue;
    for (let p of g.ps) if (g.t - (p.input || 0) > 0.4) p.dx = p.dy = 0;
    C.tick(g, 0.05);
    if (frame % 2 && !g.winner) continue;
    for (let s of r.users)
      send(s, {
        state: C.view(
          g,
          g.ps.find((p) => p.id === s.id),
        ),
        host: s === r.users[0],
      });
    if (g.winner) {
      g.sent = true;
      r.paying = true;
      Promise.all(
        r.users.map((s) =>
          pay(
            r,
            s,
            g.ps.find((p) => p.id === s.id),
          ),
        ),
      ).finally(() => (r.paying = false));
    }
  }
}, 50);
server.listen(process.env.PORT || 8787);
