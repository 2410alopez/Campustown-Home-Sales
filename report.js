function parseCsvLine(line) {
  const fields = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        field += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (char === "," && !quoted) {
      fields.push(field);
      field = "";
    } else field += char;
  }
  fields.push(field);
  return fields;
}

function median(values) {
  values.sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  return values.length % 2
    ? values[middle]
    : (values[middle - 1] + values[middle]) / 2;
}

const $ = (id) => document.getElementById(id),
  put = (id, s) => ($(id).innerHTML = s);
const num = (x) =>
  x == null ? "—" : x.toLocaleString("en-US", { maximumFractionDigits: 3 });
const usd = (x) => (x == null ? "—" : "$" + num(Math.round(x))),
  pct = (x) => x.toFixed(2) + "%";
const sum = (a, k) => a.reduce((s, r) => s + r[k], 0),
  med = (a, k = "p") => (a.length ? median(a.map((r) => r[k])) : null);
const group = (a, k) => Object.groupBy(a, (r) => r[k]);
const names = (a) => a.map((r) => r.name).join(" · ");
const short = [
  "Purdue",
  "Penn State",
  "Iowa",
  "UNC Chapel Hill",
  "UC Davis",
  "Florida",
  "Georgia",
  "Illinois",
  "Michigan",
  "Virginia",
  "Wisconsin",
];
const alias = (u) =>
  short[
    [
      "Purdue",
      "Pennsylvania",
      "Iowa",
      "North Carolina",
      "California",
      "Florida",
      "Georgia",
      "Illinois",
      "Michigan",
      "Virginia",
      "Wisconsin",
    ].findIndex((k) => u.includes(k))
  ] || u;
const params = new URLSearchParams(location.search),
  defaults = {};
function control(id, label, val, options) {
  defaults[id] = String(val);
  return `<label>${label}${options ? `<select id="${id}">${options.map((x) => `<option value="${x}">${["left", "right", "area", "campus"].includes(id) ? alias(x) : x}</option>`).join("")}</select>` : `<input id="${id}" type="number" min="0" step="any">`}</label>`;
}
const value = (id) => $(id).value,
  number = (id) => (value(id) === "" ? NaN : +value(id));
const empty = "No matching sales. Try a broader selection.";
function bars(rows, axis, fmt = num, kind = "", count = false) {
  const max = Math.max(0.001, ...rows.map((r) => Math.abs(r.v))),
    diverge = rows.some((r) => r.v < 0);
  return `<div class="axis">${axis}</div><div class="${kind}">${rows
    .map(({ name, v, n, hit, detail }) => {
      const width = (100 * Math.abs(v)) / max / (diverge ? 2 : 1);
      return `<div class="bar-row ${hit ? "hit" : ""} ${v < 0 ? "negative" : ""}"><span class="bar-label">${name}</span>
 <span class="bar-track ${v == null ? "missing" : ""} ${diverge ? "split" : ""}"><span class="bar" style="width:${width}%;margin-left:${diverge ? 50 - (v < 0 ? width : 0) : 0}%"></span></span>
 <span class="bar-value">${v == null ? "—" : fmt(v)}${count ? `<small>${num(n)} sales</small>` : ""}${detail || ""}</span></div>`;
    })
    .join("")}</div>`;
}
function answer(i, s, chart) {
  put("a" + i, s);
  put("c" + i, chart);
}
// Position a five-number summary on a shared zero-to-maximum distance scale.
function distancePlot(a) {
  const sorted = a.map((r) => r.d).sort((x, y) => x - y);
  const quantile = (f) => {
    const index = f * (sorted.length - 1),
      lo = Math.floor(index);
    return sorted[lo] + (index - lo) * (sorted[Math.ceil(index)] - sorted[lo]);
  };
  const values = [0, 0.25, 0.5, 0.75, 1].map(quantile);
  const [min, q1, mid, q3, max] = values.map((v) => (v / values[4]) * 100);
  return `<div class="axis">Distance to campus (miles) · ${num(a.length)} sales</div>
    <div class="rangePlot" aria-hidden="true">
    <i style="left:${min}%;width:${max - min}%"></i>
    <b style="left:${q1}%;width:${q3 - q1}%"></b>
    <em style="left:${mid}%"></em></div>
    <div class="five">${values.map((v, i) => `<div>${["Min", "25%", "Median", "75%", "Max"][i]}<strong>${num(v)}</strong></div>`).join("")}</div>`;
}
function extremes(rows, low = false, both = false) {
  rows.sort(
    (a, b) =>
      ((a.v ?? (low ? Infinity : -Infinity)) -
        (b.v ?? (low ? Infinity : -Infinity))) *
      (low ? 1 : -1),
  );
  const first = rows[0].v,
    last = rows.at(-1).v;
  for (const r of rows)
    r.hit = r.v != null && (r.v === first || (both && r.v === last));
  return [
    first,
    names(rows.filter((r) => r.v === first)),
    last,
    names(rows.filter((r) => r.v === last)),
  ];
}
async function start() {
  const response = await fetch("data/college_town_home_sales.csv");
  if (!response.ok) throw Error("CSV unavailable");
  const lines = (await response.text()).trim().split(/\r?\n/),
    headers = parseCsvLine(lines.shift());
  const all = lines.map((line) => {
    const fields = parseCsvLine(line),
      r = Object.fromEntries(headers.map((h, i) => [h, fields[i]]));
    return {
      city: r.city + ", " + r.state,
      u: r.university,
      p: +r.sale_price,
      b: +r.beds,
      t: +r.tax_annual_amount,
      d: +r.miles_to_campus,
      y: r.sale_date.slice(0, 4),
      m: +r.sale_date.slice(5, 7),
      day:
        r.list_date && r.contract_date
          ? (Date.parse(r.contract_date) - Date.parse(r.list_date)) / 86400000
          : null,
      basement: { 0: "No", 1: "Yes" }[r.has_basement] || "Unknown",
      lat: +r.latitude,
      lon: +r.longitude,
    };
  });
  const valid = all.filter((r) => r.p >= 10000 && r.p <= 5000000);
  const cities = Object.keys(group(all, "city")).sort(),
    campuses = Object.keys(group(all, "u")).sort(),
    years = Object.keys(group(all, "y")).filter(Boolean);
  const beds = [...new Set(all.map((r) => r.b))].sort((a, b) => a - b);
  const cityRows = (a, f) => {
    const g = group(a, "city");
    return cities.map((name) => ({
      name,
      n: g[name]?.length || 0,
      ...f(g[name] || []),
    }));
  };
  const campusRows = (f) =>
    Object.entries(group(valid, "u")).map(([u, a]) => ({
      name: alias(u),
      ...f(a),
    }));
  const metric = (label, v) => `<div><strong>${v}</strong>${label}</div>`;
  put(
    "stats",
    metric("Qualifying sales", num(valid.length)) +
      metric("Cities", cities.length) +
      metric("Campus areas", campuses.length) +
      metric("Median price", usd(med(valid))),
  );
  const titles = [
    "Which city has the highest median price?",
    "Where does the mean most exceed the median?",
    "Which cities move in the rankings?",
    "Where did prices rise from 2024 to 2025?",
    "How long did homes take to sell?",
    "Where was the property tax burden highest?",
    "Where are homes cheapest for a given bedroom count?",
    "Where did homes go under contract fastest?",
    "When did sales peak?",
    "How close to campus can buyers live?",
  ];
  const charts = [
    "Median sale price by city",
    "Mean and median sale prices by city",
    "City rank by mean price",
    "Change in median price by campus",
    "Median days to contract by campus",
    "Annual tax as a share of sale value",
    "Median price and sales by city",
    "Median time to contract and sales used",
    "Closed sales by month",
    "Distance from campus",
  ];
  const illinois = campuses.find((u) => u.includes("Illinois"));
  const controls = {
    7: control("exact", "Exact bedrooms", 3, beds),
    8:
      control("floor", "Minimum ($)", 200000) +
      control("ceiling", "Maximum ($)", 400000),
    9:
      control("town", "City", "Champaign, IL", cities) +
      control("year", "Sale year", 2025, years),
    10:
      control("campus", "Campus area", illinois, campuses) +
      control("budget", "Budget ($)", 400000) +
      control("minimum", "Minimum bedrooms", 3),
  };
  put(
    "jump",
    titles
      .map((t, j) => `<a href="#q${j + 1}" title="${t}">Q${j + 1}</a>`)
      .join(""),
  );
  put(
    "questions",
    titles
      .map(
        (t, j) =>
          `<section id="q${j + 1}"><div class="story"><div class="eyebrow">Q${j + 1} · ${j < 6 ? "Full study" : "Interactive"}</div><h2>${t}</h2><div class="controls">${controls[j + 1] || ""}</div><p id="a${j + 1}" aria-live="polite"></p></div><div><h3>${charts[j]}</h3><div id="c${j + 1}"></div></div></section>`,
      )
      .join(""),
  );
  const q1 = cityRows(valid, (a) => ({
    v: med(a),
    avg: sum(a, "p") / a.length,
  }));
  const [top, winner] = extremes(q1);
  answer(
    1,
    `${winner} leads at <b>${usd(top)}</b>. This ranking includes sales from $10,000 to $5 million.`,
    bars(q1, "City · Median price (USD)", usd) +
      `<details><summary>View the city table</summary><table><thead><tr><th>City</th><th>Median</th><th>Sales</th></tr></thead><tbody>${q1.map((r) => `<tr><td>${r.name}</td><td>${usd(r.v)}</td><td>${num(r.n)}</td></tr>`).join("")}</tbody></table></details>`,
  );
  const raw = cityRows(all, (a) => {
    const avg = sum(a, "p") / a.length,
      m = med(a);
    return {
      v: 100 * (avg / m - 1),
      avg,
      m,
      max: Math.max(...a.map((r) => r.p)),
    };
  });
  const [gap, lead] = extremes(raw),
    best = raw[0];
  answer(
    2,
    `Across all prices, ${lead} has the largest gap at <b>${pct(gap)}</b>. The mean is ${usd(best.avg)} and the median is ${usd(best.m)}. An extreme sale of ${usd(best.max)} pulls up the mean while barely moving the middle observation.`,
    bars(
      raw.map((r) => ({
        ...r,
        detail: `<small>${usd(r.avg)} / ${usd(r.m)}</small>`,
      })),
      "City · Gap above median (%) · Mean / median (USD)",
      pct,
    ),
  );
  const ranked = (a) => [...a].sort((a, b) => b.avg - a.avg).map((r) => r.name);
  const before = ranked(raw),
    after = ranked(q1);
  const moves = before.map((name, i) => ({
    name,
    v: i - after.indexOf(name),
    hit: i !== after.indexOf(name),
    detail: `<small>#${i + 1} to #${after.indexOf(name) + 1}</small>`,
  }));
  const move = (v) => (v ? (v > 0 ? "Up " : "Down ") + Math.abs(v) : "Same");
  answer(
    3,
    moves
      .filter((r) => r.hit)
      .map((r) => r.name + " · " + move(r.v))
      .join("<br>") +
      "<p>All other cities retain their position. Rank 1 has the highest mean.</p>",
    bars(moves, "City · Positions moved · All prices to scoped prices", move),
  );
  const change = campusRows((a) => {
    const m = (y) => med(a.filter((r) => r.y === y));
    return { v: 100 * (m("2025") / m("2024") - 1) };
  });
  const [gain, leader] = extremes(change);
  change.forEach((r) => (r.hit ||= r.v < 0));
  answer(
    4,
    `${leader} rose the most at <b>${pct(gain)}</b>. Prices fell at ${change
      .filter((r) => r.v < 0)
      .map((r) => r.name + " (" + pct(r.v) + ")")
      .join(", ")}.`,
    bars(change, "Campus · Median price change (%)", pct),
  );
  const dayRows = (a) => a.filter((r) => r.day != null);
  const speed = campusRows((a) => ({ v: med(dayRows(a), "day") })),
    [slow, sn, fast, fn] = extremes(speed, false, true);
  answer(
    5,
    `Slowest area · ${sn} at <b>${slow} days</b>.<br>Fastest · ${fn} at <b>${fast} days</b>. Only listings with both dates count.`,
    bars(speed, "Campus · Days from listing to contract", num, "dots"),
  );
  const tax = campusRows((a) => {
    const t = a.filter((r) => r.t > 0 && r.t < r.p * 0.1);
    return { v: (100 * sum(t, "t")) / sum(t, "p") };
  });
  const [high, hn, low, ln] = extremes(tax, false, true);
  answer(
    6,
    `Highest · ${hn} at <b>${pct(high)}</b>.<br>Lowest · ${ln} at <b>${pct(low)}</b>. Each rate weights sales by price.`,
    bars(tax, "Campus · Total tax / total price (%)", pct, "dots"),
  );

  const months =
    "January February March April May June July August September October November December".split(
      " ",
    );
  function update(i) {
    if (i === 7 || i === 8) {
      const price = i === 7,
        a = price
          ? valid.filter((r) => r.b === number("exact"))
          : dayRows(
              valid.filter(
                (r) => r.p >= number("floor") && r.p <= number("ceiling"),
              ),
            );
      const rows = cityRows(a, (g) => ({ v: med(g, price ? "p" : "day") })),
        [v, n] = extremes(rows, true);
      const fmt = price ? usd : (x) => num(x) + " days";
      answer(
        i,
        a.length
          ? `${price ? "Lowest price" : "Shortest time"} · ${n} at <b>${fmt(v)}</b>. ${price ? "Only homes with exactly " + value("exact") + " bedrooms count." : "Both dates are required. The study price limits still apply."}`
          : empty,
        bars(
          rows,
          price
            ? "City · Median (USD) and sales"
            : "City · Median days and sales",
          fmt,
          price ? "" : "dots",
          true,
        ),
      );
    }
    if (i === 9) {
      const a = all.filter(
        (r) => r.city === value("town") && r.y === value("year"),
      );
      const monthly = months.map((name, j) => ({
        name,
        v: a.filter((r) => r.m === j + 1).length,
      }));
      const [peak, when] = extremes([...monthly]);
      answer(
        9,
        a.length
          ? `${value("town")} recorded ${num(a.length)} sales in ${value("year")} across all prices. Peak · <b>${when}</b> (${peak} sales per peak month).`
          : empty,
        `<div class="axis">Month · Sales (all prices)</div><div class="columns">${monthly.map((r) => `<div class="${r.hit && peak ? "hit" : ""}">${r.v}<i style="height:${(150 * r.v) / (peak || 1)}px"></i>${r.name.slice(0, 3)}</div>`).join("")}</div>`,
      );
    }
    if (i === 10) {
      const a = valid.filter(
        (r) =>
          Number.isInteger(number("minimum")) &&
          number("minimum") >= 0 &&
          r.u === value("campus") &&
          r.p <= number("budget") &&
          r.b >= number("minimum"),
      );
      const v = med(a, "d");
      const bins = Array.from(
        { length: Math.floor(Math.max(0, ...a.map((r) => r.d))) + 1 },
        (_, j) => ({
          name: j + " to <" + (j + 1) + " mi",
          v: a.filter((r) => Math.floor(r.d) === j).length,
          hit: j === Math.floor(v),
        }),
      );
      answer(
        10,
        a.length
          ? `${alias(value("campus"))} · <b>${num(a.length)} sales</b> with a median distance of <b>${num(v)} miles</b>.`
          : "0 sales. " + empty,
        a.length
          ? distancePlot(a) +
              bars(bins, `Sales by mile band · Highlight marks the median band`)
          : "Median unavailable",
      );
    }
  }
  const any = ["Any"],
    maxD = Math.max(...all.map((r) => r.d));
  put(
    "filters",
    control("area", "Campus area", "Any", any.concat(campuses)) +
      control("yr", "Sale year", "Any", any.concat(years)) +
      control("beds", "Bedrooms", "Any", any.concat(beds)) +
      control("base", "Basement", "Any", ["Any", "Yes", "No", "Unknown"]) +
      control("minp", "Minimum ($)", 10000) +
      control("maxp", "Maximum ($)", 5000000) +
      ["near", "far"]
        .map(
          (id, j) =>
            `<div>${control(id, (j ? "Maximum" : "Minimum") + " miles", j ? maxD : 0)}<input type="range" aria-label="${j ? "Maximum" : "Minimum"} distance" id="${id}Slide" min="0" max="${maxD}" step=".1"></div>`,
        )
        .join(""),
  );
  put(
    "compare",
    ["left", "right"]
      .map(
        (id, j) =>
          `<div>${control(id, "Campus " + (j ? "B" : "A"), j ? "Purdue University" : illinois, campuses)}<p id="${id}Stats"></p></div>`,
      )
      .join(""),
  );
  const places = group(all, "u");
  put(
    "map",
    campuses
      .map(
        (u, i) =>
          `<button aria-label="${u}" data-number="${i + 1}" data-i="${i}" style="left:${((med(places[u], "lon") + 126) * 1500) / 950}%;top:${((51 - med(places[u], "lat")) * 1900) / 520}%"></button>`,
      )
      .join(""),
  );
  $("map").insertAdjacentHTML(
    "afterend",
    '<div id="mapKey">' +
      campuses
        .map(
          (u, i) =>
            `<button data-i="${i}"><b>${i + 1}</b> ${alias(u)}</button>`,
        )
        .join("") +
      "</div>",
  );
  $("mapKey").onclick = $("map").onclick = (e) => {
    const u = campuses[e.target.closest("button")?.dataset.i];
    if (u) {
      $("area").value = value("area") === u ? "Any" : u;
      refresh();
    }
  };
  let key = "v",
    dir = -1;
  const cols = { name: "City", v: "Median", n: "Sales" };
  function explore() {
    const test = (id, x) => value(id) === "Any" || value(id) === String(x);
    const base = valid.filter(
      (r) =>
        test("yr", r.y) &&
        test("beds", r.b) &&
        test("base", r.basement) &&
        r.p >= number("minp") &&
        r.p <= number("maxp") &&
        r.d >= number("near") &&
        r.d <= number("far"),
    );
    $("mapLabel").textContent =
      value("area") === "Any" ? "All campus areas" : value("area");
    const a = base.filter((r) => test("area", r.u));
    document
      .querySelectorAll("#map button,#mapKey button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", campuses[b.dataset.i] === value("area")),
      );
    put(
      "metrics",
      a.length
        ? metric("Sales", num(a.length)) +
            metric("Median price", usd(med(a))) +
            metric("Median miles", num(med(a, "d")))
        : empty,
    );
    const rows = cityRows(a, (g) => ({ v: med(g) })).filter((r) => r.n);
    if (rows.length) extremes(rows);
    put(
      "distribution",
      a.length ? bars(rows, "Matching cities · Median price (USD)", usd) : "",
    );
    for (const id of ["left", "right"]) {
      const g = base.filter((r) => r.u === value(id));
      put(
        id + "Stats",
        `<small>${value(id)}</small><b>${usd(med(g))}</b> median<br>${num(g.length)} sales`,
      );
    }
    put(
      "sort",
      "<tr>" +
        Object.entries(cols)
          .map(
            ([k, label]) =>
              `<th aria-sort="${key === k ? (dir === 1 ? "ascending" : "descending") : "none"}"><button data-key="${k}">${label}<svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true"><path opacity="${key === k && dir === 1 ? 1 : 0.28}" d="M1 7L6 1L11 7Z"/><path opacity="${key === k && dir === -1 ? 1 : 0.28}" d="M1 9L6 15L11 9Z"/></svg></button></th>`,
          )
          .join("") +
        "</tr>",
    );
    rows.sort(
      (a, b) =>
        dir * (key === "name" ? a.name.localeCompare(b.name) : a[key] - b[key]),
    );
    put(
      "results",
      rows
        .map(
          (r) =>
            `<tr><td>${r.name}</td><td>${usd(r.v)}</td><td>${num(r.n)}</td></tr>`,
        )
        .join(""),
    );
  }
  $("sort").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const k = b.dataset.key;
    dir = k === key ? -dir : 1;
    key = k;
    explore();
    document.querySelector('[data-key="' + k + '"]').focus();
  };
  function refresh(i) {
    const query = new URLSearchParams();
    for (const [id, d] of Object.entries(defaults))
      if (value(id) !== d) query.set(id, value(id));
    const anchor = i ? "#q" + i : "#explore";
    history.replaceState(
      null,
      "",
      location.pathname + (query.size ? "?" + query : "") + anchor,
    );
    if (i) update(i);
    else explore();
  }
  for (const [id, d] of Object.entries(defaults)) {
    const el = $(id);
    el.value = params.get(id) ?? d;
    if (!el.value) el.value = d;
    const slider = $(id + "Slide");
    if (slider) {
      el.max = maxD;
      el.step = 0.1;
      slider.value = el.value;
      slider.oninput = () => {
        el.value = slider.value;
        el.oninput();
      };
    }
    el.oninput = () => {
      if (slider && el.value !== "") {
        slider.value = el.value;
        const other = id === "near" ? "far" : "near";
        if (number("near") > number("far"))
          $(other).value = $(other + "Slide").value = slider.value;
      }
      refresh(+el.closest("section").id.slice(1));
    };
    if (slider)
      el.onchange = () => {
        el.value = slider.value;
        el.oninput();
      };
  }
  $("reset").onclick = () => {
    for (const el of $("filters").querySelectorAll("select,input"))
      el.value = defaults[el.id.replace("Slide", "")];
    refresh();
  };
  $("share").onclick = async () => {
    try {
      await navigator.clipboard.writeText(
        location.href.split("#")[0] + "#explore",
      );
      $("share").textContent = "Link copied";
    } catch {
      $("share").textContent = "Copy the browser address";
    }
    setTimeout(() => ($("share").textContent = "Copy view link"), 2200);
  };
  for (let i = 7; i <= 10; i++) update(i);
  explore();
  const clean = q1.find((r) => r.name === best.name);
  put(
    "quality",
    `<h3>P1 · How one sale can change a city’s average</h3>
 <p>What would a buyer learn from the average price in ${best.name}? If I included every recorded sale, the answer would be ${usd(best.avg)}. Yet half the transactions closed at or below ${usd(best.m)}. The gap is especially striking because a single entry in this city reaches ${usd(best.max)}. Every extra dollar on that record feeds into the average. The median depends instead on which prices sit at the center of the sorted list.</p>
 <p>I kept every listing in the source file and applied a price range of $10,000 through $5 million for the main comparisons. In Athens that removes ${num(best.n - clean.n)} observations and brings the mean down by ${usd(best.avg - clean.avg)}. The median stays at ${usd(clean.v)}. That stability makes the median a useful starting point for a household estimating a typical purchase price.</p>
 <p>The cutoff has a cost. A genuine luxury purchase can fall outside the range, so the filtered mean cannot describe the entire market. Q2 keeps those sales visible, and Q3 shows whether including them changes a city’s position relative to its peers.</p>
 <table><thead><tr><th>Athens</th><th>Mean</th><th>Median</th></tr></thead><tbody><tr><td>All</td><td>${usd(best.avg)}</td><td>${usd(best.m)}</td></tr><tr><td>In scope</td><td>${usd(clean.avg)}</td><td>${usd(clean.v)}</td></tr></tbody></table>`,
  );
  if (location.hash)
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
$("theme").onclick = () => {
  $("theme").textContent = document.body.classList.toggle("dark")
    ? "Light mode"
    : "Dark mode";
};
start().catch((e) => {
  console.error(e);
  $("stats").textContent =
    "Could not load the report. Please refresh to try again.";
});
