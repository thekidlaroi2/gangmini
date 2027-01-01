const C = require("./core"),
  a = require("node:assert/strict");
function game(n = 3) {
  return C.newGame(
    Array.from({ length: n }, (_, i) => ({ id: i + 1, name: "P" + i })),
  );
}
for (let n = 3; n <= 12; n++)
  a.equal(game(n).ps.filter((p) => p.f).length, n < 7 ? 1 : n < 11 ? 2 : 3);
let g = game(),
  [f, p] = g.ps;
for (let b of C.B) {
  Object.assign(f, { x: b.x, y: b.y, wait: 0 });
  a.ok(C.free(f.x, f.y, -1));
  C.act(g, f);
  a.equal(f.r, b.i);
  for (let y = 60; y <= 390; y++) a.ok(C.free(320, y, b.i));
  f.wait = 0;
  C.act(g, f);
  a.equal(f.r, -1);
}
a.ok(!C.view(g, p).actors.some((o) => o.id === f.id));
a.ok(!("trail" in C.view(g, p).me));
f.x = p.x;
f.y = p.y;
C.tick(g, 0.05);
a.equal(g.winner, "");
g.t = 20;
C.tick(g, 0.05);
a.equal(g.winner, "수사관");
for (let m = 1; m <= 5; m++) {
  g = game();
  f = g.ps[0];
  g.t = 110;
  Object.assign(f, { m, targets: [1, 2], ...C.desk, r: 1 });
  C.act(g, f);
  a.equal(f.done, 1);
  f.r = 2;
  C.act(g, f);
  a.equal(g.winner, "도망자");
}
for (let m of [0, 1]) {
  g = game();
  g.ps[0].m = m;
  g.t = 739.99;
  C.tick(g, 0.05);
  a.equal(g.winner, m ? "수사관" : "도망자");
}
console.log("OK: roles, 36 entrances, privacy, capture, missions, timeout");
for (let m = 1; m <= 5; m++) {
  let g = game(),
    f = g.ps[0];
  Object.assign(f, { bot: true, m, targets: [5, 1], x: 200, y: 1666 });
  for (let t = 0; t < 1700 && !g.winner; t++) C.tick(g, 0.05);
  a.equal(f.done, 2);
  a.equal(g.winner, "도망자");
}
console.log("OK: bot routing and terminal path");
