const pairs = `찜질방 사우나
해수욕장 워터파크
호텔 펜션
카페 베이커리
영화관 공연장
도서관 서점
공항 기차역
캠핑 피크닉
축제 콘서트
파도 폭포
수영장 바다
비 눈
가을 봄
야경 노을
새벽 아침
졸업식 입학식
결혼식 생일파티
크리스마스 연말
소풍 수학여행
야근 밤샘공부
방학 휴가
알바 직장
첫사랑 짝사랑
고백 프러포즈
설렘 긴장
부끄러움 당황
분노 억울함
지루함 피곤함
배고픔 다이어트
외로움 평화
강아지 고양이
호랑이 사자
늑대 여우
판다 북극곰
토끼 햄스터
펭귄 물개
수달 해달
거북이 달팽이
소풍 도시락
라면 우동
냉면 비빔국수
햄버거 샌드위치
아이스크림 빙수
커피 초콜릿
딸기 체리
케이크 도넛
피자 치킨
팝콘 과자
삼겹살 소고기
김밥 초밥
운동화 구두
잠옷 트레이닝복
코트 패딩
빈티지 레트로
안경 선글라스
모자 가발
농구 배구
야구 축구
게임방 오락실
승리 행운
꼴찌 패배
잠수 탈주
지각 결석
길드장 반장
팀워크 의리
월급 용돈
월요일 일요일
고장 실수
웃음 눈물
미용실 이발소
이사 청소
추리 공포`
  .split("\n")
  .map((s) => s.split(" "));
function random(n) {
  return crypto.getRandomValues(new Uint32Array(1))[0] % n;
}
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    let j = random(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function room(local = false) {
  return {
    local,
    ps: [],
    phase: "lobby",
    round: 0,
    deadline: 0,
    chat: [],
    deck: [],
    warn: "",
    note: "",
    runoff: 0,
  };
}
function member(name) {
  return {
    id: crypto.getRandomValues(new Uint32Array(2)).join("-"),
    name: name.trim().slice(0, 12),
    points: 0,
  };
}
function check(ok, msg = "지금은 할 수 없어요.") {
  if (!ok) throw Error(msg);
}
function reset(r, note = "") {
  for (let p of r.ps) {
    delete p.img;
    delete p.word;
    delete p.vote;
  }
  Object.assign(r, {
    phase: "lobby",
    chat: [],
    note,
    deadline: 0,
    liar: null,
    candidates: [],
    runoff: 0,
  });
}
function step(r, phase, seconds) {
  r.phase = phase;
  r.deadline = r.local || !seconds ? 0 : Date.now() + seconds * 1000;
}
function start(r) {
  check(
    r.ps.length >= 4 && r.ps.length <= 12,
    "4~12명이 모이면 시작할 수 있어요.",
  );
  reset(r);
  r.round++;
  if (!r.deck.length) r.deck = shuffle(pairs);
  let pair = shuffle(r.deck.pop());
  r.liar = sampleOne(r.ps).id;
  for (let p of r.ps) p.word = pair[Number(p.id === r.liar)];
  step(r, "collect", 120);
}
function sampleOne(a) {
  return a[random(a.length)];
}
function voteStart(r, ids = r.ps.map((p) => p.id)) {
  r.candidates = ids;
  for (let p of r.ps) delete p.vote;
  step(r, "vote", 35);
}
function tally(r) {
  let counts = r.ps.map((p) => r.ps.filter((u) => u.vote === p.id).length);
  let high = Math.max(...counts),
    top = r.ps.filter(
      (p, i) => counts[i] === high && r.candidates.includes(p.id),
    );
  if (top.length > 1 && !r.runoff && high) {
    r.runoff = 1;
    voteStart(
      r,
      top.map((p) => p.id),
    );
    return;
  }
  r.caught = top.length === 1 && high > 0 && top[0].id === r.liar;
  for (let p of r.ps) {
    p.gain = p.id === r.liar ? (r.caught ? 0 : 3) : r.caught ? 1 : 0;
    p.points += p.gain;
  }
  step(r, "result", 180);
}
function expire(r) {
  if (!r.deadline || Date.now() < r.deadline) return;
  if (r.phase === "discuss") voteStart(r);
  else if (r.phase === "vote") tally(r);
  else
    reset(
      r,
      r.phase === "collect"
        ? "제출 시간이 끝나 이번 판은 취소됐어요."
        : "결과 확인 시간이 끝났어요.",
    );
}
function action(r, p, m) {
  check(r.ps.includes(p));
  if (m.type === "start") {
    check(r.ps[0] === p && ["lobby", "result"].includes(r.phase));
    return start(r);
  }
  check(
    m.round === r.round && m.phase === r.phase,
    "화면이 바뀌었어요. 다시 확인해 주세요.",
  );
  if (m.type === "cancel") {
    check(p === r.ps[0]);
    return reset(r, "방장이 대기실로 돌아왔어요.");
  }
  if (m.type === "report") {
    check(["discuss", "vote", "result"].includes(r.phase));
    return reset(r, "이미지 신고로 이번 판의 사진을 폐기했어요.");
  }
  if (m.type === "photo") {
    check(r.phase === "collect" && !p.img);
    check(
      typeof m.img === "string" &&
        m.img.length < 520000 &&
        /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(m.img),
      "이미지 형식을 확인해 주세요.",
    );
    p.img = m.img;
    if (r.ps.every((u) => u.img)) {
      r.order = shuffle(r.ps.map((u) => u.id));
      step(r, "discuss", 90);
    }
  } else if (m.type === "chat") {
    check(r.phase === "discuss");
    let t = String(m.text || "")
      .trim()
      .slice(0, 120);
    if (t) {
      r.chat.push(p.name + "　" + t);
      r.chat = r.chat.slice(-40);
    }
  } else if (m.type === "next") {
    check(r.phase === "discuss" && p === r.ps[0]);
    voteStart(r);
  } else if (m.type === "vote") {
    check(
      r.phase === "vote" &&
        r.runoff === m.runoff &&
        !p.vote &&
        r.candidates.includes(m.id) &&
        p.id !== m.id,
    );
    p.vote = m.id;
    if (r.ps.every((u) => u.vote)) tally(r);
  } else throw Error("알 수 없는 동작");
}
function state(r, p) {
  let result = r.phase === "result",
    shared = ["vote", "discuss", "result"].includes(r.phase);
  return {
    local: r.local,
    phase: r.phase,
    round: r.round,
    note: r.note,
    host: p === r.ps[0],
    me: p.id,
    word: p.word,
    chat: r.chat,
    order: shared ? r.order : [],
    runoff: r.runoff,
    candidates: r.candidates,
    left: r.deadline
      ? Math.max(0, Math.ceil((r.deadline - Date.now()) / 1000))
      : null,
    ps: r.ps.map((u) => ({
      name: u.name,
      id: u.id,
      points: u.points,
      ready: !!u.img,
      voted: !!u.vote,
      ...(result ? { vote: u.vote, word: u.word, gain: u.gain } : {}),
    })),
    ...(result ? { liar: r.liar, caught: r.caught } : {}),
  };
}
if (typeof module !== "undefined")
  module.exports = { room, member, state, action, expire, reset, check };
