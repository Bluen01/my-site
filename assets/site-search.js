(() => {
  const SEARCH_ITEMS = [
    {
      name: "证件照编辑",
      category: "网页端",
      desc: "纯本地 AI 抠图换底色、一寸二寸裁剪、透明 PNG 与 6 寸相纸排版",
      url: "./id-photo.html",
      keywords: "证件照 一寸 二寸 大一寸 小二寸 换底色 蓝底 红底 白底 灰底 透明PNG 6寸排版 考公 教资 吸管去杂边 人像投影 证件照换底色"
    },
    {
      name: "图片压缩 / 转 PDF",
      category: "网页端",
      desc: "指定 KB 批量缩小图片体积，支持多图排序合并生成 PDF",
      url: "./image-compress-pdf.html",
      keywords: "图片压缩 缩小KB 200KB 压缩到200KB 100KB 图片转PDF 多图合并PDF 证件照压缩"
    },
    {
      name: "证件全屏水印 / 印章",
      category: "网页端",
      desc: "身份证件全屏斜向防盗水印铺设与透明背景个人印章生成",
      url: "./watermark-tool.html",
      keywords: "身份证防盗 身份证防盗水印 全屏水印 透明印章 透明水印章 签名水印 仅供办理 防盗水印"
    },
    {
      name: "文字图文与壁纸",
      category: "网页端",
      desc: "纯文字排版卡片、3:4 竖版图文、9:16 手机壁纸与荧光笔高亮",
      url: "./text-card-wallpaper.html",
      keywords: "书摘卡片 文字壁纸 手机壁纸 荧光笔高亮 文字排版 文字背景图 图文生成"
    },
    {
      name: "思维导图工作台",
      category: "桌面端",
      desc: "本地离线思维导图桌面工具，支持多级节点编辑与高清导出",
      url: "./mindmap-detail.html",
      keywords: "思维导图 脑图 离线桌面版 大纲 飞书导入 本地导出"
    },
    {
      name: "IdleMeter",
      category: "桌面端",
      desc: "桌面进度条与今日结算单助手，内置节假日倒计时日历",
      url: "./idlemeter.html",
      keywords: "IdleMeter 桌面进度条 今日结算 发薪日 节假日 下班倒计时 小票"
    },
    {
      name: "图片批量填字工具",
      category: "桌面端",
      desc: "表格数据一键套版批量生成带文字图片，支持多种字体对齐",
      url: "./batch-text-detail.html",
      keywords: "图片批量填字 批量填字 套版 表格出图 证书 奖状 批量生成"
    },
    {
      name: "屏幕自动点击工具",
      category: "桌面端",
      desc: "屏幕变化与颜色触发自动连点器，支持多坐标顺序执行",
      url: "./pulse-click-detail.html",
      keywords: "屏幕自动点击 自动点击 连点器 颜色触发 屏幕监控"
    },
    {
      name: "图片批量添加元素",
      category: "桌面端",
      desc: "批量为图片叠加二维码、Logo 与水印元素并统一导出",
      url: "./batch-element-detail.html",
      keywords: "图片批量添加元素 批量加水印 批量加Logo 二维码 叠加元素"
    }
  ];

  const QUICK_QUERIES = [
    "证件照换底色",
    "压缩到200KB",
    "身份证防盗水印",
    "思维导图",
    "文字壁纸"
  ];

  const STYLE_TEXT = `
    .site-search-backdrop {
      position: fixed; inset: 0; z-index: 9999;
      background: rgba(15, 23, 42, 0.36);
      backdrop-filter: blur(4px);
      display: none; align-items: flex-start; justify-content: center;
      padding: 84px 16px 24px;
    }
    .site-search-backdrop.is-open { display: flex; }
    .site-search-modal {
      width: 100%; max-width: 580px;
      background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 18px;
      box-shadow: 0 24px 56px -12px rgba(15, 23, 42, 0.22);
      overflow: hidden; font-family: "Inter", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    .site-search-head {
      display: flex; align-items: center; gap: 10px;
      padding: 14px 16px; border-bottom: 1px solid #F1F5F9;
    }
    .site-search-icon { color: #10B981; flex-shrink: 0; display: inline-flex; }
    .site-search-input {
      flex: 1; border: none; outline: none; background: transparent;
      font-family: inherit; font-size: 15px; color: #0F172A; min-width: 0;
    }
    .site-search-input::placeholder { color: #94A3B8; }
    .site-search-esc {
      font-size: 11px; font-weight: 600; color: #64748B;
      background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px;
      padding: 2px 7px; cursor: pointer; flex-shrink: 0;
    }
    .site-search-esc:hover { color: #0F172A; border-color: #CBD5E1; }
    .site-search-body {
      max-height: 380px; overflow-y: auto; padding: 12px;
      display: flex; flex-direction: column; gap: 6px;
    }
    .site-search-section-label {
      font-size: 11.5px; font-weight: 600; color: #94A3B8;
      padding: 2px 6px 4px;
    }
    .site-search-chips {
      display: flex; flex-wrap: wrap; gap: 7px; padding: 2px 4px 6px;
    }
    .site-search-chip {
      appearance: none; border: 1px solid #E2E8F0; background: #F8FAFC; color: #475569;
      font-family: inherit; font-size: 12.5px; font-weight: 500;
      padding: 5px 12px; border-radius: 9999px; cursor: pointer; transition: all 0.15s ease;
    }
    .site-search-chip:hover { border-color: #10B981; color: #059669; background: rgba(16, 185, 129, 0.06); }
    .site-search-item {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 10px 12px; border-radius: 12px; text-decoration: none; color: inherit;
      border: 1px solid transparent; transition: all 0.14s ease;
    }
    .site-search-item:hover,
    .site-search-item.is-active {
      background: #F8FAFC; border-color: rgba(16, 185, 129, 0.35);
    }
    .site-search-item-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .site-search-item-title {
      font-size: 13.5px; font-weight: 700; color: #0F172A;
      display: flex; align-items: center; gap: 8px;
    }
    .site-search-item-desc {
      font-size: 12px; color: #64748B;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .site-search-badge {
      font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 9999px; flex-shrink: 0;
    }
    .site-search-badge.is-web {
      color: #059669; background: rgba(16, 185, 129, 0.10);
    }
    .site-search-badge.is-desktop {
      color: #475569; background: #F1F5F9;
    }
    .site-search-empty {
      padding: 26px 12px; text-align: center; font-size: 13px; color: #64748B;
    }
  `;

  function initSiteSearch() {
    if (document.getElementById("siteSearchBackdrop")) return;

    const styleEl = document.createElement("style");
    styleEl.textContent = STYLE_TEXT;
    document.head.appendChild(styleEl);

    const backdrop = document.createElement("div");
    backdrop.id = "siteSearchBackdrop";
    backdrop.className = "site-search-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "搜索全站工具");

    backdrop.innerHTML = `
      <div class="site-search-modal">
        <div class="site-search-head">
          <span class="site-search-icon" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="7"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </span>
          <input type="text" id="siteSearchInput" class="site-search-input" placeholder="搜索工具名称或用途（如：证件照、200KB、水印、思维导图）..." autocomplete="off" />
          <button type="button" id="siteSearchEscBtn" class="site-search-esc">ESC</button>
        </div>
        <div class="site-search-body" id="siteSearchBody"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const input = document.getElementById("siteSearchInput");
    const body = document.getElementById("siteSearchBody");
    const escBtn = document.getElementById("siteSearchEscBtn");

    let filtered = SEARCH_ITEMS.slice();
    let activeIdx = 0;

    function filterItems(query) {
      const q = query.trim().toLowerCase();
      if (!q) return SEARCH_ITEMS.slice();
      const tokens = q.split(/\s+/).filter(Boolean);
      return SEARCH_ITEMS.filter((item) => {
        const hay = `${item.name} ${item.category} ${item.desc} ${item.keywords}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      });
    }

    function renderResults() {
      const q = input.value.trim();
      filtered = filterItems(q);
      if (activeIdx >= filtered.length) activeIdx = Math.max(0, filtered.length - 1);

      let html = "";
      if (!q) {
        html += `<div class="site-search-section-label">常用快捷搜索</div>`;
        html += `<div class="site-search-chips">${QUICK_QUERIES.map((kw) => `<button type="button" class="site-search-chip" data-kw="${kw}">${kw}</button>`).join("")}</div>`;
        html += `<div class="site-search-section-label">全部工具</div>`;
      }

      if (!filtered.length) {
        html += `<div class="site-search-empty">未找到与「${q.replace(/[<>&"]/g, "")}」匹配的工具，请尝试更换关键词</div>`;
      } else {
        html += filtered.map((item, idx) => `
          <a class="site-search-item${idx === activeIdx ? " is-active" : ""}" href="${item.url}" data-idx="${idx}">
            <div class="site-search-item-main">
              <div class="site-search-item-title">${item.name}</div>
              <div class="site-search-item-desc">${item.desc}</div>
            </div>
            <span class="site-search-badge ${item.category === "网页端" ? "is-web" : "is-desktop"}">${item.category}</span>
          </a>
        `).join("");
      }
      body.innerHTML = html;
    }

    function openSearch() {
      backdrop.classList.add("is-open");
      input.value = "";
      activeIdx = 0;
      renderResults();
      setTimeout(() => input.focus(), 10);
    }

    function closeSearch() {
      backdrop.classList.remove("is-open");
    }

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-site-search-trigger], .nav-search-btn");
      if (trigger) {
        e.preventDefault();
        openSearch();
        return;
      }
      const chip = e.target.closest(".site-search-chip");
      if (chip) {
        input.value = chip.dataset.kw || "";
        activeIdx = 0;
        renderResults();
        input.focus();
      }
    });

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeSearch();
    });
    escBtn.addEventListener("click", closeSearch);

    input.addEventListener("input", () => {
      activeIdx = 0;
      renderResults();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx + 1) % filtered.length;
          renderResults();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
          renderResults();
        }
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        window.location.href = filtered[activeIdx].url;
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (backdrop.classList.contains("is-open")) closeSearch();
        else openSearch();
      } else if (e.key === "Escape" && backdrop.classList.contains("is-open")) {
        closeSearch();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSiteSearch);
  } else {
    initSiteSearch();
  }
})();
