// Browser adaptation of mega-game 3e3ea4a phase1/sim.py. start.json contains
// the day-30 seed-42 world and days 1..800 of the uninterrupted freight run.
if (new URLSearchParams(location.search).get("directory") === "en") {
  const home = document.querySelector("#home");
  home.href = "/en/";
  home.textContent = "← Public projects";
}
const sumValues = (a) => a.reduce((x, y) => x + y, 0);
function randomStream(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function shuffled(random) {
  const a = Array.from({ length: 100 }, (_, i) => i);
  for (let i = 99; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// Orders last one day. Price priority, then arrival order, at resting price.
function clearMarket(w, pay) {
  const random = randomStream(900000000 + w.day + w.seed * 1000000);
  w.trades = [];
  return codes.map((symbol, j) => {
    const base = [4200, 2850][j],
      close = w.prices[j],
      hist = w.tape.slice(-10);
    const past = hist[0].price[j],
      earnings = sumValues(hist.map((r) => r.profits[2 - j])) / hist.length;
    const fair = Math.round(
      base * (1 + Math.max(-0.45, Math.min(0.3, earnings / 95000))),
    );
    let volume = 0;
    const bids = [],
      asks = [];
    for (const i of shuffled(random)) {
      const p = w.people[i],
        info =
          p.aware === w.signalDay
            ? Math.round(
                base *
                  w.signal *
                  Math.max(0, 1 - (w.day - w.signalDay) / 20) *
                  (j ? 0.15 : 0.08),
              )
            : 0;
      const bias = [
        (fair - close) * 0.32,
        (close - past) * 0.28 + info * 0.2,
        (fair - close) * 0.1 + info,
        (past - close) * 0.28 + (fair - close) * 0.14,
      ][p.style];
      const noise =
        Math.sqrt(-2 * Math.log(1 - random())) *
        Math.cos(2 * Math.PI * random()) *
        Math.max(8, close * 0.022);
      const draw = random(),
        qty = 1 + Math.floor(random() * 3);
      if (draw > p.risk / 220) {
        p.reason[j] = "观望";
        continue;
      }
      const v = bias + noise + (20 - p.shares[j]) * 1.5,
        buy = v > 0;
      const limit = Math.max(
        100,
        Math.round(close + v * 0.45 + (buy ? -1 : 1) * close * 0.009),
      );
      let left = Math.min(
        qty,
        buy ? Math.floor((w.cash[i] - 50000) / limit) : p.shares[j],
      );
      if (left <= 0) {
        p.reason[j] = buy ? "保留生活费" : "无可售持仓";
        continue;
      }
      p.reason[j] =
        (buy ? "买入" : "卖出") + " " + left + " 股 · 限价 " + px(limit);
      const opposite = buy ? asks : bids;
      while (left && opposite.length) {
        const offer = opposite[0],
          price = offer.limit;
        if (buy ? price > limit : price < limit) break;
        const buyer = buy ? i : offer.i,
          seller = buy ? offer.i : i,
          n = Math.min(left, offer.left);
        pay(buyer, seller, n * price, symbol);
        w.people[buyer].shares[j] += n;
        w.people[seller].shares[j] -= n;
        w.trades.push([j, buyer, seller, n, price]);
        w.prices[j] = price;
        volume += n;
        left -= n;
        offer.left -= n;
        if (!offer.left) opposite.shift();
      }
      if (left) {
        const book = buy ? bids : asks;
        book.push({ i, limit, left });
        book.sort((a, b) => (buy ? b.limit - a.limit : a.limit - b.limit));
      }
    }
    return volume;
  });
}
function simulateDay(w) {
  const day = ++w.day,
    { people, cash } = w,
    prev = w.tape.at(-1);
  const halted = w.stops.some(([a, b]) => a <= day && day < b);
  w.journal = [];
  function pay(a, b, n, label) {
    if (!Number.isSafeInteger(n) || n < 0 || n > cash[a])
      throw Error("账目异常");
    if (n) {
      cash[a] -= n;
      cash[b] += n;
      w.journal.push([a, b, n, label]);
    }
  }
  function credit(f, cost) {
    const need = cost - cash[100 + f];
    if (need > 0) {
      const loan = Math.min(
        Math.max(need, 300000),
        cash[105],
        5000000 - w.debt[f],
      );
      pay(105, 100 + f, loan, "授信");
      w.debt[f] += loan;
    }
  }
  function report(title, text, signal) {
    w.news.unshift({ day, title, text });
    w.news.splice(40);
    if (signal) Object.assign(w, { signal, signalDay: day, bulletin: title });
  }
  if (halted !== prev.halted)
    halted
      ? report("粮运线临时停运", "车队暂停发车，工厂将消耗现有库存。", -1)
      : report("粮运线恢复通行", "车队恢复运行，实际到货仍需时间。", 1);
  if (!halted) w.route = freight[w.cursor++ % freight.length];
  const received = halted ? 0 : w.route[1];
  credit(2, received * 52000);
  const accepted = Math.min(received, Math.floor(cash[102] / 52000));
  pay(102, 100, accepted * 30000, "购粮");
  pay(102, 101, accepted * 22000, "运费");
  w.grain += accepted * 50;
  if (received)
    report(
      "食品厂收到 " + received + " 吨粮食",
      "晨谷采购 " + accepted + " 吨，可加工 " + accepted * 50 + " 份食品。",
    );
  credit(3, 175000);
  const meals = Math.min(w.grain, 100, Math.floor(cash[103] / 1750));
  w.grain -= meals;
  pay(103, 102, meals * 1750, "批发");
  if (meals < 100 && prev.meals === 100)
    report(
      "晨谷食品缩班",
      "今日供应 " + meals + " 份，工人按出勤领取工资。",
      -1,
    );
  if (meals === 100 && prev.meals < 100 && !halted)
    report("食品供应恢复", "食品厂重新排满生产班次。", 1);
  const loads = [
    halted ? 65 : 100,
    halted ? 30 : 100,
    25 + Math.floor(0.75 * meals),
    40 + Math.floor(0.6 * meals),
    100,
  ];
  const wages = loads.map((work, f) => {
    let unit = Math.floor(([2850, 2100, 3250, 3600, 2900][f] * work) / 100);
    credit(f, 20 * unit);
    unit = Math.min(unit, Math.floor(cash[100 + f] / 20));
    for (let i = f; i < 100; i += 5) {
      pay(100 + f, i, unit, "工资");
      people[i].income = unit;
    }
    return 20 * unit;
  });
  const random = randomStream(w.seed * 1000000 + day),
    aware = people.map((p) => p.aware === w.signalDay);
  let sold = 0,
    services = 0;
  for (const i of shuffled(random)) {
    const p = people[i];
    p.spend = 0;
    if (
      w.signalDay &&
      (p.style === 2 || aware[p.friend] || day - w.signalDay >= i % 5)
    )
      Object.assign(p, { aware: w.signalDay, news: w.bulletin });
    if (sold < meals && cash[i] >= 2500) {
      pay(i, 103, 2500, "食品");
      p.spend = 2500;
      sold++;
    }
    const wealth = cash[i] + sumValues(p.shares.map((n, j) => n * w.prices[j]));
    const appetite =
      0.14 + (0.49 * p.income) / 3250 + (0.17 * (wealth - 300000)) / 200000;
    if (random() < appetite * (p.spend ? 1 : 0.45) && cash[i] > 65000) {
      pay(i, 104, 950, "服务");
      p.spend += 950;
      services++;
    }
  }
  w.debt.forEach((debt, f) => {
    const charge = Math.min(cash[100 + f], Math.floor(debt / 3000));
    pay(100 + f, 105, charge, "利息");
    w.interest[f] += charge;
    if (day % 30 === 0) {
      const repayment = Math.min(
        debt,
        Math.max(0, cash[100 + f] - 800000),
        200000,
      );
      pay(100 + f, 105, repayment, "还本");
      w.debt[f] -= repayment;
    }
  });
  const flows = w.journal.filter((r) => !["授信", "还本"].includes(r[3]));
  w.firms = loads.map((work, f) => {
    const total = (side) =>
      sumValues(flows.filter((r) => r[side] === 100 + f).map((r) => r[2]));
    const rev = total(1),
      profit = rev - total(0) - (f === 2 ? (meals - accepted * 50) * 1040 : 0);
    return {
      name: firms[f],
      work,
      rev,
      profit,
      payroll: wages[f],
      cash: cash[100 + f],
      debt: w.debt[f],
    };
  });
  const record = {
    day,
    halted,
    received,
    accepted,
    meals,
    sold,
    grain: w.grain,
    profits: w.firms.map((f) => f.profit),
    wages: sumValues(wages),
    spend: sold * 2500 + services * 950,
    price: [...w.prices],
  };
  w.tape.push(record);
  record.volume = clearMarket(w, pay);
  record.price = [...w.prices];
  if (day % 7 === 0)
    report(
      "交易所周报",
      "晨谷食品 " +
        px(w.prices[0]) +
        "，远桥运输 " +
        px(w.prices[1]) +
        "。今日成交 " +
        sumValues(record.volume) +
        " 股。",
    );
  if (
    sumValues(cash) !== w.supply ||
    codes.some((_, j) => sumValues(people.map((p) => p.shares[j])) !== 2000)
  )
    throw Error("现金或股份不守恒");
  if (w.tape.length > 90) w.tape.shift();
}
let freight,
  current,
  rate = 0,
  clockStart,
  downloadURL;
const storageKey = "riverbend:v1";
function exportURL() {
  if (downloadURL) URL.revokeObjectURL(downloadURL);
  downloadURL = URL.createObjectURL(
    new Blob([JSON.stringify(current.world)], { type: "application/json" }),
  );
  return downloadURL;
}
function advanceWorld(w, n) {
  for (let i = 0; i < n; i++) simulateDay(w);
}
async function simulation(op, opts) {
  if (!current) {
    const response = await fetch("start.json");
    if (!response.ok) throw Error("无法读取初始世界，请刷新重试");
    const { world, route } = await response.json();
    freight = route;
    world.cursor = world.day;
    current = { id: null, name: "河湾市", world };
  }
  let experiment,
    saves = [];
  if (!op && rate) {
    const days = Math.min(
      7,
      Math.floor(((performance.now() - clockStart) * rate) / 1000),
    );
    if (days) {
      advanceWorld(current.world, days);
      clockStart += (days * 1000) / rate;
    }
  }
  if (op === "play") {
    rate = opts.rate;
    clockStart = performance.now();
  }
  if (op === "pause" || op === "saves") rate = 0;
  if (op === "step") {
    rate = 0;
    advanceWorld(current.world, opts.days);
  }
  if (["saves", "save", "load", "experiment", "intervene"].includes(op)) {
    const worlds = JSON.parse(localStorage.getItem(storageKey) || "{}");
    if (op !== "saves") {
      // Keep a manual checkpoint distinct from the current, running world.
      const target = worlds[opts.id];
      if (op === "load" && !target) throw Error("未找到存档");
      if (
        op !== "load" ||
        (opts.id !== current.id && (current.id || current.world.day > 30))
      ) {
        if (!current.id) {
          const id = Math.max(0, ...Object.keys(worlds).map(Number)) + 1;
          current = { ...current, id, name: id === 1 ? "河湾市" : "河湾" + id };
        }
        worlds[current.id] = current;
      }
      let next = current;
      if (op === "load") next = target;
      if (op === "experiment" || op === "intervene") {
        const start = current.world.day,
          n = opts.duration;
        function branch(stop, days) {
          const id = Math.max(...Object.keys(worlds).map(Number)) + 1;
          const world = structuredClone(current.world);
          if (stop) world.stops.push([start + 1, start + n + 1]);
          advanceWorld(world, days);
          worlds[id] = { id, name: (stop ? "停运" : "对照") + id, world };
          const series = world.tape.slice(-days);
          const total = (get) => sumValues(series.map(get));
          const totals = {
            price: world.prices,
            profits: world.firms.map((_, i) => total((r) => r.profits[i])),
          };
          for (const key of ["accepted", "sold", "wages", "spend"])
            totals[key] = total((r) => r[key]);
          return { id, series, totals };
        }
        if (op === "experiment")
          experiment = { start, n, arms: [branch(false, n), branch(true, n)] };
        else next = worlds[branch(true, 1).id];
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify(worlds));
      } catch {
        throw Error("无法保存，请检查浏览器存储空间");
      }
      current = next;
    }
    saves = Object.values(worlds)
      .map(({ id, name, world }) => ({ id, name, day: world.day }))
      .reverse();
  }
  return { ...current, speed: rate, saves, experiment };
}
