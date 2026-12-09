(() => {
  const SEARCH_ITEMS = [
    {
      name: "试卷拍照转 Word 工作台",
      category: "网页端",
      desc: "手动框选试卷区域，本地 OCR 识字 + 公式纯白底截取，实时排版修订导出标准 .docx",
      url: "./exam-to-word.html",
      keywords: "试卷转Word 拍照转Word OCR 识字 公式截图 几何插图 docx 试卷提取 图文混排 文档办公",
      popular: true
    },
    /* 暂下架，保留条目以便后续重新上架
    {
      name: "拍照去黑底 / 试卷扫描漂白器",
      category: "网页端",
      desc: "局部光照均衡去阴影与发黄底色，支持省墨黑白、彩色漂白保留红笔、批量 ZIP 与 A4 打印 PDF",
      url: "./scan-bleach.html",
      keywords: "拍照去黑底 试卷扫描 试卷漂白 去阴影 去黑底 扫描仪 错题 试卷打印 A4 PDF 省墨黑白 保留红笔 图片处理",
      popular: true
    },
    */
    {
      name: "视频转 GIF 动图生成器",
      category: "网页端",
      desc: "纯本地截取 MP4/MOV 视频转高清 GIF，支持画布自由裁剪、防断层与配文",
      url: "./video-to-gif.html",
      keywords: "视频转GIF MP4转GIF MOV转GIF GIF裁剪 高清动图 动图制作 表情包制作 视频截取动图 GIF生成 Boomerang 音视频处理"
    },
    {
      name: "图片 / GIF 压缩 & 转 PDF",
      category: "网页端",
      desc: "纯本地批量压缩图片、GIF 动图抽帧瘦身及多图合并转 PDF，零上传秒处理",
      url: "./image-compress-pdf.html",
      keywords: "图片压缩 缩小KB 200KB 压缩到200KB 100KB 图片转PDF 多图合并PDF 证件照压缩 GIF压缩 动图压缩 表情包压缩 抽帧 图片处理",
      popular: true
    },
    {
      name: "朋友圈九宫格 & 创意抠图",
      category: "网页端",
      desc: "纯本地朋友圈九宫格无缝切图、多款创意蒙版与 AI 人物抠图拼图，按序打包导出",
      url: "./moments-grid.html",
      keywords: "九宫格 朋友圈 切图 心形拼图 六宫格 四宫格 裁剪 拼图 缝隙补偿 抠图 破框而出 四叶草 猫爪 蒙版 图片处理"
    },
    {
      name: "文字图文 / 壁纸生成器",
      category: "网页端",
      desc: "纯文字排版卡片、3:4 竖版图文、9:16 手机壁纸与荧光笔高亮",
      url: "./text-card-wallpaper.html",
      keywords: "书摘卡片 文字壁纸 壁纸 手机壁纸 荧光笔高亮 文字排版 文字背景图 图文生成 图片处理",
      popular: true
    },
    {
      name: "证件照抠图/换背景",
      category: "网页端",
      desc: "纯本地 AI 抠图换底色、一寸二寸裁剪、透明 PNG 与 6 寸相纸排版",
      url: "./id-photo.html",
      keywords: "证件照 抠图 换底色 一寸 二寸 大一寸 小二寸 换底色 蓝底 红底 白底 灰底 透明PNG 6寸排版 考公 教资 吸管去杂边 人像投影 证件照换底色 图片处理",
      popular: true
    },
    {
      name: "证件全屏水印 / 印章",
      category: "网页端",
      desc: "身份证件全屏斜向防盗水印铺设与透明背景个人印章生成",
      url: "./watermark-tool.html",
      keywords: "身份证防盗 身份证 身份证防盗水印 全屏水印 透明印章 透明水印章 签名水印 仅供办理 防盗水印 隐私安全",
      popular: true
    },
    {
      name: "微信名单清洗转表格 & 公示海报",
      category: "网页端",
      desc: "微信群接龙去重分列导出 Excel/CSV 表格，一键生成高清公示海报",
      url: "./list-poster-tool.html",
      keywords: "接龙 微信接龙 名单整理 名单清洗 导出Excel Excel CSV 公示海报 去重 分列 文档办公"
    },
    {
      name: "大屏随机点名 & 限时倒计时",
      category: "网页端",
      desc: "支持不放回随机抽签与课堂会议限时倒计时，一键沉浸全屏大字展示",
      url: "./random-picker-timer.html",
      keywords: "随机点名 点名 抽签 课堂点名 倒计时 限时计时 全屏大屏 教室投屏 计时器 效率工具"
    },
    {
      name: "高清二维码 & Wi-Fi 码",
      category: "网页端",
      desc: "纯本地生成永久有效静态二维码与 Wi-Fi 直连码，支持嵌 Logo 与透明导出",
      url: "./qr-code-generator.html",
      keywords: "二维码 QR Wi-Fi码 WiFi 无线网 生成二维码 Logo二维码 透明二维码 SVG 效率工具"
    },
    {
      name: "沉浸白噪音 & 专注声景",
      category: "网页端",
      desc: "纯本地算法实时合成雨声、海浪与壁炉等 8 种环境白噪音，支持多轨混音与定时渐弱",
      url: "./white-noise.html",
      keywords: "白噪音 助眠 专注 雨声 海浪 壁炉 环境音 学习 计时 声景 音视频处理"
    },
    {
      name: "长图拼接 & 电影台词拼图",
      category: "网页端",
      desc: "纯本地多图无缝竖横拼长图，支持电影截图自动截取底部字幕层叠拼接",
      url: "./image-stitch.html",
      keywords: "长图拼接 拼长图 电影台词拼接 字幕拼接 聊天记录拼接 竖向长图 横向拼接 剧照拼图 图片处理"
    },
    {
      name: "图片打码 & 照片定位抹除",
      category: "网页端",
      desc: "纯本地涂抹马赛克/高斯模糊遮挡敏感信息，支持修改或抹除照片 GPS 定位与 EXIF",
      url: "./privacy-redact.html",
      keywords: "图片打码 隐私打码 马赛克 高斯模糊 聊天截图打码 照片定位抹除 清除EXIF 去GPS 脱敏 隐私遮挡 EXIF修改 修改照片定位 修改拍摄时间 修改设备型号 隐私安全"
    },
    {
      name: "PDF 合并、拆分与页面重排",
      category: "网页端",
      desc: "纯本地合并多份 PDF、按页码拆分提取，支持调整页面顺序、旋转与删页",
      url: "./pdf-toolkit.html",
      keywords: "PDF合并 PDF拆分 PDF重排 PDF删页 PDF旋转 合同合并 文档合并 拆分PDF 提取PDF页面 文档办公"
    },
    {
      name: "本地音频剪辑 & 视频背景音提取",
      category: "网页端",
      desc: "纯本地截取 MP3/WAV 音频或提取视频背景音，支持可视化音波裁剪与淡入淡出",
      url: "./audio-clipper.html",
      keywords: "音频剪辑 提取背景音 视频提取音频 铃声制作 MP3裁剪 WAV导出 淡入淡出 音波裁剪 音频截取 音视频处理"
    },
    {
      name: "思维导图工作台",
      category: "桌面端",
      desc: "本地离线思维导图桌面工具，支持多级节点编辑与高清导出",
      url: "./mindmap-detail.html",
      keywords: "思维导图 脑图 离线桌面版 大纲 飞书导入 本地导出 桌面软件",
      popular: true
    },
    {
      name: "IdleMeter",
      category: "桌面端",
      desc: "桌面进度条与今日结算单助手，内置节假日倒计时日历",
      url: "./idlemeter.html",
      keywords: "IdleMeter 桌面进度条 今日结算 发薪日 节假日 下班倒计时 小票 桌面软件"
    },
    {
      name: "图片批量填字工具",
      category: "桌面端",
      desc: "表格数据一键套版批量生成带文字图片，支持多种字体对齐",
      url: "./batch-text-detail.html",
      keywords: "图片批量填字 批量填字 套版 表格出图 证书 奖状 批量生成 桌面软件"
    },
    {
      name: "屏幕自动点击工具",
      category: "桌面端",
      desc: "屏幕变化与颜色触发自动连点器，支持多坐标顺序执行",
      url: "./pulse-click-detail.html",
      keywords: "屏幕自动点击 自动点击 连点器 颜色触发 屏幕监控 桌面软件"
    },
    {
      name: "图片批量添加元素",
      category: "桌面端",
      desc: "批量为图片叠加二维码、Logo 与水印元素并统一导出",
      url: "./batch-element-detail.html",
      keywords: "图片批量添加元素 批量加水印 批量加Logo 二维码 叠加元素 桌面软件"
    },
    {
      name: "使用帮助与隐私说明",
      category: "网页端",
      desc: "了解纯本地运行机制、常见问题、隐私保护与手机端浏览器适配指南",
      url: "./help.html",
      keywords: "帮助 使用帮助 常见问题 隐私说明 手机端 手机使用 安全 不上传 隐私"
    },
    {
      name: "请开发者喝杯咖啡",
      category: "网页端",
      desc: "支持站内目前免费开放、纯净本地运行的效率工具持续维护与更新",
      url: "./support.html",
      keywords: "支持 赞赏 打赏 请喝咖啡 请开发者喝咖啡 捐赠 咖啡"
    }
  ];

  const STYLE_TEXT = `
    .nav-search-wrap {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      height: 36px;
      flex-shrink: 0;
    }
    .nav-search-pill {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      border: 1px solid #E2E8F0;
      background-color: #FFFFFF;
      display: inline-flex;
      align-items: center;
      overflow: hidden;
      transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, background-color 0.2s ease;
    }
    .nav-search-pill:hover {
      border-color: #10B981;
    }
    .nav-search-wrap.is-open .nav-search-pill {
      width: 260px;
      border-color: #10B981;
    }
    .nav-search-icon-btn {
      appearance: none;
      border: none;
      background: transparent;
      width: 34px;
      height: 34px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #475569;
      cursor: pointer;
      flex-shrink: 0;
      transition: color 0.16s ease;
    }
    .nav-search-pill:hover .nav-search-icon-btn,
    .nav-search-wrap.is-open .nav-search-icon-btn {
      color: #10B981;
    }
    .nav-search-input {
      width: 0;
      min-width: 0;
      flex: 1;
      border: none;
      outline: none;
      background: transparent;
      font-family: "Inter", "PingFang SC", "Microsoft YaHei", sans-serif;
      font-size: 13px;
      color: #0F172A;
      opacity: 0;
      padding: 0;
      pointer-events: none;
      transition: opacity 0.18s ease;
    }
    .nav-search-input::placeholder { color: #94A3B8; }
    .nav-search-wrap.is-open .nav-search-input {
      opacity: 1;
      padding-right: 4px;
      pointer-events: auto;
    }
    .nav-search-clear {
      appearance: none;
      border: none;
      background: transparent;
      width: 0;
      height: 28px;
      padding: 0;
      color: #94A3B8;
      font-size: 16px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      opacity: 0;
      pointer-events: none;
      flex-shrink: 0;
      transition: color 0.15s ease, opacity 0.15s ease;
    }
    .nav-search-clear:hover { color: #0F172A; }
    .nav-search-wrap.is-open .nav-search-clear {
      width: 28px;
      opacity: 1;
      pointer-events: auto;
    }

    .nav-search-dropdown {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      width: 260px;
      max-width: calc(100vw - 24px);
      background-color: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 12px;
      box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.08);
      padding: 8px;
      z-index: 90;
      display: flex;
      flex-direction: column;
      gap: 3px;
      opacity: 0;
      visibility: hidden;
      transform: translateY(-4px);
      pointer-events: none;
      transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s ease;
      font-family: "Inter", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    .nav-search-wrap.is-open .nav-search-dropdown {
      opacity: 1;
      visibility: visible;
      transform: translateY(0);
      pointer-events: auto;
    }
    .nav-search-dd-label {
      font-size: 11px;
      font-weight: 600;
      color: #94A3B8;
      padding: 4px 8px 3px;
    }
    .nav-search-dd-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 10px;
      text-decoration: none;
      color: #0F172A;
      border: 1px solid transparent;
      transition: all 0.14s ease;
    }
    .nav-search-dd-item:hover,
    .nav-search-dd-item.is-active {
      background-color: #F8FAFC;
      border-color: rgba(16, 185, 129, 0.35);
    }
    .nav-search-dd-name {
      font-size: 13px;
      font-weight: 600;
      color: #0F172A;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .nav-search-dd-badge {
      font-size: 10.5px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 9999px;
      flex-shrink: 0;
    }
    .nav-search-dd-badge.is-web {
      color: #059669;
      background-color: rgba(16, 185, 129, 0.10);
    }
    .nav-search-dd-badge.is-desktop {
      color: #475569;
      background-color: #F1F5F9;
    }
    .nav-search-dd-empty {
      padding: 16px 10px;
      text-align: center;
      font-size: 12.5px;
      color: #64748B;
    }
    .nav-dropdown.is-open .nav-dropdown-menu {
      opacity: 1;
      visibility: visible;
      transform: translateY(0);
      pointer-events: auto;
    }
    .nav-dropdown.is-open .nav-dropdown-trigger svg {
      transform: rotate(180deg);
    }
    @media (max-width: 767px) {
      .nav-search-wrap.is-open .nav-search-pill {
        width: min(210px, calc(100vw - 140px));
      }
    }
  `;

  function initSiteSearch() {
    const triggerBtn = document.querySelector("[data-site-search-trigger], .nav-search-btn");
    if (!triggerBtn || document.getElementById("navSearchWrap")) return;

    const styleEl = document.createElement("style");
    styleEl.textContent = STYLE_TEXT;
    document.head.appendChild(styleEl);

    const wrap = document.createElement("div");
    wrap.id = "navSearchWrap";
    wrap.className = "nav-search-wrap";
    wrap.innerHTML = `
      <div class="nav-search-pill">
        <button type="button" class="nav-search-icon-btn" id="navSearchToggleBtn" title="搜索工具 (Ctrl+K)" aria-label="搜索工具 (Ctrl+K)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </button>
        <input type="text" class="nav-search-input" id="navSearchInput" placeholder="搜索工具或用途..." autocomplete="off" aria-label="搜索全站工具" />
        <button type="button" class="nav-search-clear" id="navSearchClearBtn" title="清空或收起" aria-label="清空或收起">&times;</button>
      </div>
      <div class="nav-search-dropdown" id="navSearchDropdown" role="listbox" aria-label="工具推荐列表"></div>
    `;

    triggerBtn.replaceWith(wrap);

    const toggleBtn = document.getElementById("navSearchToggleBtn");
    const input = document.getElementById("navSearchInput");
    const clearBtn = document.getElementById("navSearchClearBtn");
    const dropdown = document.getElementById("navSearchDropdown");

    let filtered = [];
    let activeIdx = 0;

    function filterItems(query) {
      const q = query.trim().toLowerCase();
      if (!q) return SEARCH_ITEMS.filter((item) => item.popular);
      const tokens = q.split(/\s+/).filter(Boolean);
      return SEARCH_ITEMS.filter((item) => {
        const hay = `${item.name} ${item.category} ${item.desc} ${item.keywords}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      });
    }

    function renderDropdown() {
      const q = input.value.trim();
      filtered = filterItems(q);
      if (activeIdx >= filtered.length) activeIdx = Math.max(0, filtered.length - 1);

      let html = `<div class="nav-search-dd-label">${q ? "匹配工具" : "常用工具推荐"}</div>`;
      if (!filtered.length) {
        html += `<div class="nav-search-dd-empty">未找到匹配工具，可尝试“证件照”“200KB”“水印”</div>`;
      } else {
        html += filtered.map((item, idx) => `
          <a class="nav-search-dd-item${idx === activeIdx ? " is-active" : ""}" href="${item.url}" role="option" aria-selected="${idx === activeIdx ? "true" : "false"}">
            <span class="nav-search-dd-name">${item.name}</span>
            <span class="nav-search-dd-badge ${item.category === "网页端" ? "is-web" : "is-desktop"}">${item.category}</span>
          </a>
        `).join("");
      }
      dropdown.innerHTML = html;
    }

    function openSearch() {
      wrap.classList.add("is-open");
      activeIdx = 0;
      renderDropdown();
      setTimeout(() => input.focus(), 40);
    }

    function closeSearch() {
      wrap.classList.remove("is-open");
      input.blur();
    }

    toggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!wrap.classList.contains("is-open")) {
        openSearch();
      } else {
        input.focus();
      }
    });

    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      input.value = "";
      closeSearch();
    });

    input.addEventListener("focus", () => {
      if (!wrap.classList.contains("is-open")) {
        wrap.classList.add("is-open");
      }
      renderDropdown();
    });

    input.addEventListener("input", () => {
      activeIdx = 0;
      renderDropdown();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx + 1) % filtered.length;
          renderDropdown();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
          renderDropdown();
        }
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        window.location.href = filtered[activeIdx].url;
      } else if (e.key === "Escape") {
        closeSearch();
      }
    });

    document.addEventListener("click", (e) => {
      if (wrap.classList.contains("is-open") && !wrap.contains(e.target)) {
        closeSearch();
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (wrap.classList.contains("is-open")) closeSearch();
        else openSearch();
      } else if (e.key === "Escape" && wrap.classList.contains("is-open")) {
        closeSearch();
      }
    });

    // 支持 ▾ 导航点击逻辑：桌面端仅切换展开/收起下拉菜单，手机端直接跳转帮助中心 help.html
    const supDrop = document.getElementById("supportDropdown");
    const supTrigger = supDrop && supDrop.querySelector(".nav-dropdown-trigger");
    if (supDrop && supTrigger) {
      supTrigger.addEventListener("click", (e) => {
        if (window.innerWidth > 768) {
          e.preventDefault();
          supDrop.classList.toggle("is-open");
        }
      });
      document.addEventListener("click", (e) => {
        if (supDrop.classList.contains("is-open") && !supDrop.contains(e.target)) {
          supDrop.classList.remove("is-open");
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSiteSearch);
  } else {
    initSiteSearch();
  }
})();
