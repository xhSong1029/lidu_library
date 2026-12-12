const main = document.querySelector("#main");
const { poems, pairs } = window.poetryData;
const authors = ["李白", "杜甫"];
const number = new Intl.NumberFormat("zh-CN");
const state = { query: "", side: "both", minimum: 7000, page: 1 };
const pageSize = 15;
const score = value => (value / 10000).toFixed(4);
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const indexes = poems.map(collection => Object.fromEntries(
  Object.entries(collection).map(([id, [title, lines]]) => [id, { title, lines, byId: Object.fromEntries(lines) }])
));
const pairViews = pairs.map(([lp, ll, dp, dl, value], id) => {
  const left = indexes[0][lp];
  const right = indexes[1][dp];
  return { id, left, right, ll, dl, value, li: left.byId[ll], du: right.byId[dl] };
}).sort((a, b) => b.value - a.value || a.id - b.id);
const byId = Object.fromEntries(pairViews.map(pair => [pair.id, pair]));
const selections = [
  ["31342", "6", "28383", "6", "一杯酒，两种牵挂", "两个「何时」都在盼相聚。结合诗题和上下文，读一读一首送别诗与一首忆友诗各自把重逢放在了哪里。"],
  ["2368", "0", "27085", "0", "江月照水", "两句都让月与水相遇。读下去，看看月光照见了谁，又把读者的视线引向何处。"],
  ["500", "3", "31699", "7", "同一句，两个出处", "两句字面相同。试着结合各自前一句，找出「见秋毫」是谁在看、从哪里看。"],
  ["28451", "6", "26548", "6", "故乡与故园", "「不可见」把视线引向远处。两首诗各用怎样的景物，让读者想到眼前看不见的故乡？"],
  ["53496", "43", "51353", "19", "还家与还乡", "两句只差末尾一字。找出前后文在对谁说话，并读两首诗里各自催人归去的理由。"],
  ["51638", "17", "52087", "27", "泪下如泉", "「流」与「迸」写出不同的动态。回到全诗，看看这一滴泪各承接了什么情绪。"]
].map(([lp, ll, dp, dl, title, prompt]) => {
  const id = pairs.findIndex(pair => pair[0] === lp && pair[1] === ll && pair[2] === dp && pair[3] === dl);
  return { id, title, prompt };
}).filter(entry => entry.id !== -1);

function pairCard(pair, label) {
  return `<article class="pair">
    <div class="pair-top">${label ? `<h3>${escape(label)}</h3>` : "<span></span>"}<span class="score">相似度 <b>${score(pair.value)}</b></span></div>
    <div class="pair-quotes">
      <div><span class="author li">李白</span><p>${escape(pair.li)}</p><cite>《${escape(pair.left.title)}》</cite></div>
      <div><span class="author du">杜甫</span><p>${escape(pair.du)}</p><cite>《${escape(pair.right.title)}》</cite></div>
    </div>
    <a class="read-link" href="#pair/${pair.id}">并读全诗 <span aria-hidden="true">↗</span></a>
  </article>`;
}

function home() {
  main.innerHTML = `<div class="shell">
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">唐诗对读</p>
        <h1>lidu_library</h1>
        <p class="hero-subtitle">一句相似，两首诗。</p>
        <p class="hero-description">从李白或杜甫的一句诗出发，找到另一位诗人笔下相似的句子，再把两首诗放在一起读。</p>
        <a class="button primary" href="#explore">开始寻句 <span aria-hidden="true">→</span></a>
      </div>
      <div class="hero-art" role="img" aria-label="水墨山间，一叶小舟行于月下江面"></div>
    </section>
    <dl class="stats">
      <div><dt>李白诗作</dt><dd>${number.format(Object.keys(indexes[0]).length)} <small>首</small></dd></div>
      <div><dt>杜甫诗作</dt><dd>${number.format(Object.keys(indexes[1]).length)} <small>首</small></dd></div>
      <div><dt>相似诗句</dt><dd>${number.format(pairs.length)} <small>对</small></dd></div>
    </dl>
    <section class="featured" aria-labelledby="featured">
      <div class="section-head"><h2 id="featured">精选对读</h2><a href="#explore">查看全部 <span aria-hidden="true">→</span></a></div>
      <div class="card-grid">${selections.map(entry => pairCard(byId[entry.id], entry.title)).join("")}</div>
    </section>
  </div>`;
}

function explore() {
  main.innerHTML = `<section class="shell subpage">
    <h1>寻句</h1>
    <p class="intro">在 ${number.format(pairs.length)} 对相似诗句中，按诗题或诗句检索。</p>
    <form class="filters" id="filters" role="search">
      <label class="search-field">诗题或诗句<input type="search" id="query" placeholder="例如：春日忆李白、月、酒" value="${escape(state.query)}"></label>
      <label>搜索范围<select id="side"><option value="both">两位诗人</option><option value="li">李白一侧</option><option value="du">杜甫一侧</option></select></label>
      <label>最低相似度<select id="minimum"><option value="7000">不限</option><option value="7500">0.75</option><option value="8000">0.80</option><option value="9000">0.90</option></select></label>
    </form>
    <div class="shortcuts" aria-label="常用搜索词">
      ${["月", "酒", "故乡", "春日忆李白"].map(term => `<button type="button" data-term="${term}">${term}</button>`).join("")}
      <button type="button" id="reset">清空筛选</button>
    </div>
    <p class="results-label" role="status" id="summary"></p>
    <div class="card-grid" id="results"></div>
    <nav id="pages" class="pages" aria-label="搜索结果分页"></nav>
  </section>`;
  const query = document.querySelector("#query");
  const side = document.querySelector("#side");
  const minimum = document.querySelector("#minimum");
  side.value = state.side;
  minimum.value = String(state.minimum);
  const update = () => {
    Object.assign(state, { query: query.value, side: side.value, minimum: Number(minimum.value), page: 1 });
    results();
  };
  document.querySelector("#filters").addEventListener("submit", event => event.preventDefault());
  query.addEventListener("input", event => { if (!event.isComposing) update(); });
  query.addEventListener("compositionend", update);
  side.addEventListener("change", update);
  minimum.addEventListener("change", update);
  document.querySelectorAll("[data-term]").forEach(button => button.addEventListener("click", () => {
    query.value = button.dataset.term;
    update();
  }));
  document.querySelector("#reset").addEventListener("click", () => {
    query.value = "";
    side.value = "both";
    minimum.value = "7000";
    update();
    query.focus();
  });
  results();
}

function normalize(text) {
  return text.normalize("NFKC").replace(/[\p{P}\s]+/gu, "");
}

function results() {
  const term = normalize(state.query);
  const match = (title, line) => normalize(title).includes(term) || normalize(line).includes(term);
  const filtered = pairViews.filter(pair => pair.value >= state.minimum && (
    !term || (state.side !== "du" && match(pair.left.title, pair.li)) ||
    (state.side !== "li" && match(pair.right.title, pair.du))
  ));
  const pageCount = Math.ceil(filtered.length / pageSize);
  const first = (state.page - 1) * pageSize;
  document.querySelector("#summary").textContent = filtered.length
    ? `共 ${number.format(filtered.length)} 对 · 按相似度从高到低排列`
    : "共 0 对";
  document.querySelector("#results").innerHTML = filtered.length
    ? filtered.slice(first, first + pageSize).map(pair => pairCard(pair)).join("")
    : '<p class="empty">没有找到匹配的诗对。可以换一个词，或降低最低相似度。</p>';
  const pages = document.querySelector("#pages");
  pages.innerHTML = pageCount > 1 ? `
    <button type="button" data-step="-1" ${state.page === 1 ? "disabled" : ""}>上一页</button>
    <span>${number.format(state.page)} / ${number.format(pageCount)} 页</span>
    <button type="button" data-step="1" ${state.page === pageCount ? "disabled" : ""}>下一页</button>` : "";
  pages.querySelectorAll("[data-step]").forEach(button => button.addEventListener("click", () => {
    state.page += Number(button.dataset.step);
    results();
    const summary = document.querySelector("#summary");
    summary.tabIndex = -1;
    summary.focus();
    summary.scrollIntoView({ block: "start" });
  }));
}

function poemPanel(poem, author, selectedLine) {
  return `<article class="poem">
    <span class="author ${author === 0 ? "li" : "du"}">${authors[author]}</span>
    <h2>${escape(poem.title)}</h2>
    <div class="poem-lines">${poem.lines.map(([id, line]) => `<p>${id === selectedLine
      ? `<mark><span class="sr-only">匹配句：</span>${escape(line)}</mark>` : escape(line)}</p>`).join("")}</div>
  </article>`;
}

function detail(id) {
  const pair = byId[id];
  if (!pair || !/^\d+$/.test(id)) {
    main.innerHTML = '<section class="shell subpage"><h1>找不到这组诗句</h1><a class="button primary" href="#explore">返回寻句</a></section>';
    return;
  }
  const selection = selections.find(entry => entry.id === pair.id);
  main.innerHTML = `<section class="shell subpage">
    <a class="back" href="#explore">← 返回寻句</a>
    <div class="section-head detail-heading"><h1>${selection ? escape(selection.title) : "双诗对读"}</h1><span class="score">表内相似度 <b>${score(pair.value)}</b></span></div>
    <p class="intro">${selection ? escape(selection.prompt) : "在上下文中细读高亮的两句诗。"}</p>
    <div class="poem-grid">${poemPanel(pair.left, 0, pair.ll)}${poemPanel(pair.right, 1, pair.dl)}</div>
  </section>`;
}

function about() {
  main.innerHTML = `<section class="shell subpage prose">
    <h1>数据与方法</h1>
    <h2>诗文从哪里来</h2>
    <p>《李白.csv》收录李白诗句，《杜甫.csv》收录杜甫诗句。网站按诗歌 ID 分组，再按诗句 ID 排列，以保留表中的诗题、用字和句序。同名但诗歌 ID 不同的条目分别保留。</p>
    <h2>两首诗怎样配对</h2>
    <p>《李白-杜甫.csv》记录两位诗人的诗句配对。每组用两侧的诗歌 ID 和诗句 ID 回连原文。网站用原表分数除以 10,000，显示为 0.7000 至 1.0000，用于检索与排序。</p>
    <p>原表未提供算法或版本来源。分数用于发现可以并读的句子，判断引用、用典或文学影响仍需结合原诗和文献。</p>
    <h2>关键词检索</h2>
    <p>检索范围为配对表中的诗题与诗句，匹配时忽略标点和空格。例如，搜索「月」也会找到「三月」和「八月」。</p>
    <a class="button primary" href="#explore">去寻句 <span aria-hidden="true">→</span></a>
  </section>`;
}

function route(focus) {
  const [page, id = ""] = location.hash.slice(1).split("/");
  const current = page === "pair" ? "explore" : ["explore", "about"].includes(page) ? page : "home";
  document.querySelectorAll("[data-nav]").forEach(link => {
    if (link.dataset.nav === current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (page === "pair") detail(id);
  else if (page === "explore") explore();
  else if (page === "about") about();
  else home();
  const title = main.querySelector("h1").textContent;
  document.title = title === "lidu_library" ? "lidu_library · 唐诗对读" : `${title} · lidu_library`;
  if (focus) {
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

document.querySelector(".skip").addEventListener("click", event => {
  event.preventDefault();
  main.focus();
});
window.addEventListener("hashchange", () => route(true));
route(false);
