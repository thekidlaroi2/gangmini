const zones = "주거 상업 중심 문화 산업 교통".split(" "),
  names =
    "아파트 주택 편의점 세탁소 약국 관리사무소 백화점 카페 음식점 마트 은행 의류점 경찰서 시청 호텔 병원 오피스 우체국 영화관 도서관 미술관 학교 오락실 공연장 공장 창고 정비소 주유소 물류센터 연구소 지하철역 터미널 주차장 기차역 항구 매표소".split(
      " ",
    );
const B = names.map((name, i) => {
  let z = Math.floor(i / 6),
    x = 200 + ((z % 2) * 3 + (i % 3)) * 360,
    y = 160 + (Math.floor(z / 2) * 2 + Math.floor((i % 6) / 3)) * 280;
  return { name, i, z, x, y: y + 106, l: x - 116, t: y - 86, w: 232, h: 172 };
});
const W = 2200,
  H = 1720,
  door = { x: 320, y: 389 },
  desk = { x: 320, y: 65 },
  missions = [
    "생존",
    "물품 배송",
    "파일 수집",
    "경유지 방문",
    "신호 활성화",
    "비상 탈출",
  ];
function furniture(i) {
  let a = 75 + (i % 4) * 16;
  return [
    { l: a, t: 110, w: 118, h: 50 },
    { l: 522 - a, t: 110, w: 118, h: 50 },
    { l: 65, t: 245, w: 135, h: 55 },
    { l: 440, t: 245, w: 135, h: 55 },
  ];
}
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y),
  near = (p) => B.reduce((a, b) => (dist(p, a) < dist(p, b) ? a : b)),
  rand = (n) => Math.floor(Math.random() * n),
  sample = (a) => a[rand(a.length)],
  shuffle = (a) => {
    a = [...a];
    for (let i = a.length - 1; i; i--) {
      let j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
function free(x, y, r) {
  return (
    x >= 15 &&
    y >= 15 &&
    x <= (r < 0 ? W - 15 : 625) &&
    y <= (r < 0 ? H - 15 : 405) &&
    !(r < 0 ? B : furniture(r)).some(
      (b) =>
        x > b.l - 10 &&
        x < b.l + b.w + 10 &&
        y > b.t - 10 &&
        y < b.t + b.h + 10,
    )
  );
}
function see(p, q, range) {
  if (p.r !== q.r || dist(p, q) > range) return false;
  let n = Math.ceil(dist(p, q) / 8);
  for (let k = 1; k < n; k++)
    if (!free(p.x + ((q.x - p.x) * k) / n, p.y + ((q.y - p.y) * k) / n, p.r))
      return false;
  return true;
}
const hour = (t) => (8 + t / 15) % 24,
  night = (t) => hour(t) < 6 || hour(t) >= 19;
function person(id, b) {
  return {
    id,
    x: b.x,
    y: b.y,
    r: -1,
    dx: 0,
    dy: 0,
    run: false,
    energy: 100,
    wait: 0,
    walk: false,
  };
}
function newGame(players, role) {
  let count = players.length >= 11 ? 3 : players.length >= 7 ? 2 : 1,
    order = shuffle(players);
  if (role) {
    order = order.filter((p) => p !== players[0]);
    role === "f" ? order.unshift(players[0]) : order.push(players[0]);
  }
  let ps = order.map((u, j) => {
    let f = j < count,
      m = rand(6),
      b = f ? sample(B.filter((b) => dist(b, B[12]) > 900)) : B[12];
    return {
      ...person(u.id, b),
      ...u,
      f,
      m,
      targets: !f
        ? []
        : shuffle(B.filter((k) => dist(k, b) > 370))
            .slice(0, [0, 2, 3, 4, 3, 3][m])
            .map((k) => k.i),
      done: 0,
      out: false,
      catches: 0,
      points: 5,
      scans: 0,
      trail: [],
      hint: "",
      ttl: 0,
    };
  });
  return {
    ps,
    t: 0,
    npcs: Array.from({ length: 15 }, (_, i) => ({
      ...person(100 + i, sample(B)),
      bot: true,
      goal: sample(B),
    })),
    logs: [],
    winner: "",
    reason: "",
    chat: [],
  };
}
function log(g, s, t = g.t) {
  g.logs.unshift({ s, t });
  g.logs.length = Math.min(g.logs.length, 12);
}
function tell(p, s) {
  p.hint = s;
  p.ttl = 3;
}
function finish(g, w, s) {
  if (g.winner) return;
  g.winner = w;
  g.reason = s;
  let mvp = g.ps
    .filter((p) => !p.f)
    .sort((a, b) => b.catches - a.catches || b.scans - a.scans)[0];
  for (let p of g.ps) {
    p.win = p.f === (w === "도망자");
    p.reward =
      30 +
      70 * p.win +
      30 * p.catches +
      50 * !!p.success +
      30 * (p === mvp && p.catches > 0);
    p.badges = [
      p.catches && g.t <= 80 ? "전광석화" : "",
      p.success && night(g.t) ? "밤의 그림자" : "",
      p === mvp && p.catches ? "수사 MVP" : "",
      !p.f && g.ps.filter((q) => q.f).every((q) => q.out) ? "완벽한 수사" : "",
    ].filter(Boolean);
  }
}
function record(g, p, event) {
  let b = p.r < 0 ? near(p) : B[p.r];
  p.trail.unshift({ x: p.x, y: p.y, r: p.r, b: b.i, t: g.t, event });
  p.trail.length = Math.min(60, p.trail.length);
}
function act(g, p) {
  if (p.wait > 0 || p.out || g.winner || (!p.f && g.t < 20)) return;
  let b = p.r < 0 ? near(p) : B[p.r];
  if (
    p.f &&
    p.m === 3 &&
    p.r < 0 &&
    b.i === p.targets[p.done] &&
    dist(p, b) < 48
  ) {
    if (g.t < 40 + 20 * p.done)
      return tell(
        p,
        "경유지 활성화까지 " + Math.ceil(40 + 20 * p.done - g.t) + "초",
      );
    p.done++;
    record(g, p, "경유");
    tell(p, "경유지 확인");
    if (p.done === p.targets.length) {
      p.success = true;
      finish(g, "도망자", p.name + " · 경유 완료");
    }
    return;
  }
  if (p.r >= 0 && dist(p, desk) < 60) {
    if (p.f && p.targets[p.done] === p.r) {
      if (g.t < 20 + 20 * (p.done + 1))
        return tell(
          p,
          "단말기 준비까지 " + Math.ceil(40 + 20 * p.done - g.t) + "초",
        );
      if (p.m === 4) log(g, "신호 포착 · " + zones[b.z] + " 구역");
      p.done++;
      record(g, p, "임무");
      tell(p, "임무 완료 · 다음 목적지를 확인해");
      if (p.done === p.targets.length) {
        p.success = true;
        finish(g, "도망자", p.name + " · " + missions[p.m] + " 성공");
      }
    } else if (!p.f) scan(g, p, 1);
    else tell(p, "목표 건물의 단말기를 찾아가세요");
    return;
  }
  if (dist(p, p.r < 0 ? b : door) > 48) {
    tell(p, "출입구 또는 단말기에 가까이 가세요");
    return;
  }
  if (p.r < 0) {
    p.r = b.i;
    p.x = 320;
    p.y = 370;
  } else {
    p.r = -1;
    p.x = b.x;
    p.y = b.y;
  }
  p.wait = 0.55;
  if (p.f) record(g, p, p.r < 0 ? "퇴장" : "입장");
}
function scan(g, p, i) {
  if (p.f || p.out || g.t < 20 || g.winner || ![0, 1, 2, 3, 4].includes(i))
    return;
  let cost = [2, 1, 1, 3, 2][i];
  if (p.points < cost) return tell(p, "조사 포인트 부족");
  let fs = g.ps.filter((o) => o.f && !o.out),
    b = p.r < 0 ? near(p) : B[p.r],
    a = fs.flatMap((o) => o.trail).sort((a, b) => b.t - a.t),
    v = a.find((h) => g.t - h.t >= 6) || a.at(-1);
  if (!v) return;
  let s = "",
    t = v.t;
  if (i === 0) s = "CCTV · " + names[v.b] + (v.r < 0 ? " 인근" : " 내부");
  if (i === 1) {
    let h = a.find((h) => h.b === b.i && h.event === "입장");
    s = b.name + (h ? " · 출입 확인" : " · 최근 출입 없음");
    t = h?.t ?? g.t;
  }
  if (i === 2) {
    let npc = g.npcs.find((n) => see(p, n, 120));
    if (!npc) return tell(p, "가까운 시민 옆에서 조사하세요");
    let h = a.find((h) => h.r === npc.r && dist(h, npc) < 250);
    s = h
      ? "시민 제보 · " + names[h.b] + " 방향"
      : "시민 제보 · 이 근처에 흔적 없음";
    t = h?.t ?? g.t;
  }
  if (i === 3) {
    s =
      "구역 감지 · " +
      fs.map((o) => zones[(o.r < 0 ? near(o) : B[o.r]).z]).join(" / ");
    t = g.t;
  }
  if (i === 4) {
    let o = sample(fs),
      h = o.trail.find((h) => g.t - h.t >= 15) || o.trail.at(-1);
    s = "경로 대조 · " + names[h.b] + " → " + names[o.trail[0].b];
    t = o.trail[0].t;
  }
  p.points -= cost;
  p.scans++;
  log(g, s, t);
  tell(p, s);
}
// Outside routes follow the pavement in front of each block and the adjacent avenue.
function steer(p, q) {
  q = { r: p.r, ...q };
  let x = q.x,
    y = q.y;
  if (p.r < 0 && !see(p, q, 4000)) {
    let lane = Math.round((p.y - 266) / 280) * 280 + 266,
      col = Math.round((p.x - 20) / 360) * 360 + 20;
    if (Math.abs(y - p.y) > 12) {
      if (Math.abs(p.x - col) < 6) {
        x = col;
      } else if (Math.abs(p.y - lane) > 6) {
        x = p.x;
        y = lane;
      } else {
        x = col;
        y = p.y;
      }
    }
  } else if (p.r >= 0 && !see(p, q, 800)) {
    x = 320;
    y = p.y;
  }
  let n = dist(p, { x, y });
  p.dx = n > 4.2 ? (x - p.x) / n : 0;
  p.dy = n > 4.2 ? (y - p.y) / n : 0;
}
function brain(g, p) {
  let npc = p.id >= 100,
    others = g.ps
      .filter((o) => !o.out && o.f !== p.f)
      .sort((a, b) => dist(p, a) - dist(p, b)),
    seen = others.find((o) => see(p, o, night(g.t) ? 175 : 275));
  p.run = false;
  if (npc) {
    if (!p.goal || (p.r < 0 && dist(p, p.goal) < 12)) {
      if (p.r < 0 && rand(3) === 0) {
        act(g, p);
        p.pause = g.t + 6;
      } else p.goal = sample(B);
    }
    if (p.r >= 0) {
      p.dx = p.dy = 0;
      if (g.t >= p.pause) {
        act(g, p);
        p.goal = sample(B);
      }
      return;
    }
    steer(p, p.goal);
    return;
  }
  if (!others.length) return;
  if (!p.f && seen) {
    p.run = true;
    steer(p, seen);
    return;
  }
  if (p.f && seen && dist(p, seen) < 145 && p.r < 0) {
    p.run = true;
    let x = p.x - seen.x,
      y = p.y - seen.y,
      n = Math.hypot(x, y) || 1;
    p.dx = x / n;
    p.dy = y / n;
    return;
  }
  if (p.f)
    p.goal =
      B[p.targets[p.done]] ||
      (!p.goal || dist(p, p.goal) < 14 ? sample(B) : p.goal);
  else {
    let h = others[p.id % others.length]?.trail.find(
      (h) => g.t - h.t > 21 + p.id * 3,
    );
    if (h && (!p.hunt || p.hunt < g.t)) {
      p.goal = B[h.b];
      p.goIn = h.r >= 0;
      p.hunt = g.t + 9;
    } else p.goal ??= sample(B);
  }
  if (p.r >= 0) {
    let want = p.f ? p.targets[p.done] === p.r : p.goal?.i === p.r && p.goIn,
      q = want ? desk : door;
    steer(p, q);
    if (dist(p, q) < 30 && (!want || p.f)) act(g, p);
  } else {
    steer(p, p.goal);
    if (dist(p, p.goal) < 20 && ((p.f && p.m) || p.goIn)) act(g, p);
  }
}
function tick(g, dt) {
  if (g.winner) return;
  let prev = g.t;
  g.t += dt;
  for (let p of [...g.ps, ...g.npcs]) {
    if (p.out || (!p.f && p.id < 100 && g.t < 20)) continue;
    p.wait -= dt;
    p.ttl -= dt;
    if (p.bot) brain(g, p);
    if (p.id >= 100 && night(g.t) && p.id % 2 === 0) p.dx = p.dy = 0;
    let n = Math.hypot(p.dx, p.dy),
      fast = p.run && p.energy > 1 && n > 0.01,
      speed =
        ((p.id >= 100 ? 49 : p.f ? 165 : 150) * (fast ? 1.52 : 1) * dt) /
        Math.max(1, n);
    p.energy = Math.max(0, Math.min(100, p.energy + (fast ? -24 : 11) * dt));
    p.walk = n > 0.01;
    let x = p.x + p.dx * speed,
      y = p.y + p.dy * speed;
    if (free(x, p.y, p.r)) p.x = x;
    if (free(p.x, y, p.r)) p.y = y;
    if (p.f && (!p.trail.length || g.t - p.trail[0].t >= 2))
      record(g, p, "활동");
    if (!p.f && p.id < 100) p.points = Math.min(6, p.points + dt / 9);
  }
  if (g.winner) return;
  for (let f of g.ps.filter((p) => p.f && !p.out)) {
    if (Math.floor(g.t / 20) > Math.floor(prev / 20)) {
      let h = f.trail.find((h) => g.t - h.t >= 10) || f.trail.at(-1);
      if (h)
        log(g, "자동 감지 · " + zones[B[h.b].z] + " 구역 / " + h.event, h.t);
    }
    let c = g.ps.find((p) => !p.f && g.t >= 20 && see(f, p, 25));
    if (c) {
      f.out = true;
      c.catches++;
      log(g, c.name + " 체포 성공");
      tell(c, "체포 성공!");
    }
  }
  if (!g.ps.some((p) => p.f && !p.out)) finish(g, "수사관", "도망자 전원 체포");
  else if (g.t >= 740) {
    let f = g.ps.find((p) => p.f && !p.out && !p.m);
    if (f) f.success = true;
    finish(g, f ? "도망자" : "수사관", f ? "제한 시간 생존" : "임무 시간 초과");
  }
}
function view(g, p) {
  let { trail, goal, ...me } = p;
  let actors = [...g.ps, ...g.npcs]
    .filter(
      (o) => o !== p && !o.out && !p.out && see(p, o, night(g.t) ? 190 : 315),
    )
    .map((o) => ({
      id: o.id,
      x: o.x,
      y: o.y,
      walk: o.walk,
      avatar: o.avatar,
      kind: o.id >= 100 ? "civil" : o.f ? "f" : "c",
    }));
  return {
    me,
    actors,
    t: g.t,
    winner: g.winner,
    reason: g.reason,
    logs: p.f ? [] : g.logs,
    team: g.ps
      .filter((o) => p.f === o.f && !o.out)
      .map((o) => ({ x: o.x, y: o.y, r: o.r, id: o.id })),
    chat: g.chat.filter((c) => p.f === c.f),
    scores: g.winner
      ? g.ps.map(({ name, f, reward, badges, win, catches }) => ({
          name,
          f,
          reward,
          badges,
          win,
          catches,
        }))
      : [],
  };
}
if (typeof module !== "undefined")
  module.exports = {
    B,
    desk,
    door,
    newGame,
    tick,
    act,
    scan,
    view,
    finish,
    free,
  };
