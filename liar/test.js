const { member, room, state, action, expire } = require("./game");
const a = require("node:assert/strict");
for (let num = 4; num <= 12; num++) {
  let r = room();
  for (let i = 0; i < num; i++) r.ps.push(member("p" + i));
  function doIt(i, type, extra = {}) {
    action(r, r.ps[i], {
      type,
      phase: r.phase,
      round: r.round,
      runoff: r.runoff,
      ...extra,
    });
  }
  doIt(0, "start");
  a.equal(r.ps.filter((p) => p.id === r.liar).length, 1);
  a.equal(new Set(r.ps.map((p) => p.word)).size, 2);
  a.throws(() => doIt(1, "cancel"));
  for (let i = 0; i < num; i++) {
    const v = state(r, r.ps[i]);
    a.equal(v.liar, undefined);
    a.ok(!v.ps.some((p) => p.img || p.word));
    doIt(i, "photo", { img: "data:image/jpeg;base64,/9j/AA==" });
  }
  a.equal(r.phase, "discuss");
  doIt(0, "next");
  a.throws(() => doIt(0, "vote", { id: r.ps[0].id }));
  for (let i = 0; i < num; i++) doIt(i, "vote", { id: r.ps[(i + 1) % num].id });
  a.equal(r.runoff, 1);
  for (let i = 0; i < num; i++)
    doIt(i, "vote", {
      id: r.ps[i].id === r.liar ? r.ps[(i + 1) % num].id : r.liar,
    });
  a.equal(r.caught, true);
  a.equal(r.phase, "result");
  a.equal(
    r.ps.reduce((x, p) => x + p.points, 0),
    num - 1,
  );
  doIt(0, "start");
  a.ok(!r.ps.some((p) => p.img));
  r.deadline = 1;
  expire(r);
  a.equal(r.phase, "lobby");
}
console.log(
  "OK 4–12 players · secrecy, self-vote, ties, scoring, replay and expiration",
);
