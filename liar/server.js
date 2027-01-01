// In-memory private rooms. No uploads or session identifiers written to disk.
const http = require("node:http"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
const { room, member, action, expire, reset, state, check } = require("./game");
const rooms = new Map(),
  sessions = new Map(),
  html = fs.readFileSync(__dirname + "/index.html");
let photoBytes = 0;
function leave(p) {
  let r = p.room;
  sessions.delete(p.token);
  r.ps = r.ps.filter((q) => q !== p);
  if (!r.ps.length) rooms.delete(r.code);
  else reset(r, p.name + " 님이 나가서 대기실로 돌아왔어요.");
}
setInterval(() => {
  let bytes = 0;
  for (let r of rooms.values()) {
    expire(r);
    for (let p of r.ps) {
      if (Date.now() - p.time > 150000) leave(p);
      else bytes += p.img?.length || 0;
    }
  }
  photoBytes = bytes;
}, 1000).unref();
function enter(m) {
  let name = String(m.name || "")
    .trim()
    .slice(0, 12);
  check(name, "닉네임을 입력해 주세요.");
  let code = m.code,
    r;
  if (m.type === "create") {
    check(rooms.size < 60, "방이 가득 찼어요.");
    do code = String(crypto.randomInt(100000, 1000000));
    while (rooms.has(code));
    r = room();
    r.code = code;
    rooms.set(code, r);
  } else r = rooms.get(code);
  check(
    r && r.phase === "lobby" && r.ps.length < 12,
    "코드를 확인해 주세요. 진행 중이거나 가득 찬 방에는 들어갈 수 없어요.",
  );
  check(!r.ps.some((u) => u.name === name), "이미 사용 중인 닉네임이에요.");
  let p = member(name);
  Object.assign(p, { room: r, token: crypto.randomUUID(), time: Date.now() });
  r.ps.push(p);
  sessions.set(p.token, p);
  return p;
}
const server = http.createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (
    req.method === "GET" &&
    ["/", "/liar/", "/index.html", "/liar/index.html"].includes(req.url)
  ) {
    res.setHeader("Content-Type", "text/html;charset=utf-8");
    return res.end(html);
  }
  if (!["/api", "/liar/api"].includes(req.url) || req.method !== "POST") {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader("Content-Type", "application/json");
  try {
    check(req.headers["content-type"] === "application/json");
    let buf = [],
      size = 0;
    for await (let b of req) {
      size += b.length;
      check(size <= 525000, "사진이 너무 커요.");
      buf.push(b);
    }
    let m = JSON.parse(Buffer.concat(buf)),
      p = ["create", "join"].includes(m.type)
        ? enter(m)
        : sessions.get(m.token);
    check(p, "방 연결이 종료됐어요.");
    let r = p.room;
    p.time = Date.now();
    expire(r);
    if (m.type === "leave") {
      leave(p);
      return res.end("{}");
    }
    if (m.type === "image") {
      check(
        ["discuss", "vote", "result"].includes(r.phase) && r.round === m.round,
      );
      let img = r.ps.find((u) => u.id === m.id)?.img;
      check(img);
      return res.end(JSON.stringify({ img }));
    }
    if (!["create", "join", "poll"].includes(m.type)) {
      if (m.type === "photo")
        check(photoBytes < 80000000, "현재 서버에 사진이 너무 많아요.");
      if (m.type === "chat") {
        check(!p.last || Date.now() - p.last > 500, "잠시 후 다시 보내세요.");
        p.last = Date.now();
      }
      action(r, p, m);
      if (m.type === "photo") photoBytes += p.img.length;
    }
    res.end(JSON.stringify({ ...state(r, p), token: p.token, code: r.code }));
  } catch (e) {
    res.end(JSON.stringify({ error: e.message?.slice(0, 120) || "요청 오류" }));
  }
});

server.listen(Number(process.env.PORT || 8790), "0.0.0.0", () => {
  let port = server.address().port;
  console.log("Host: http://localhost:" + port);
  try {
    for (let list of Object.values(require("node:os").networkInterfaces()))
      for (let n of list)
        if (n.family === "IPv4" && !n.internal)
          console.log("Wi-Fi: http://" + n.address + ":" + port);
  } catch {
    console.log("Use the local IPv4 address shown in your network settings.");
  }
});
