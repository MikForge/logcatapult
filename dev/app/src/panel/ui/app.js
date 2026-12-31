(() => {
  "use strict";

  const MAX_LOGS_IN_MEMORY = 20000;
  const VIRTUAL_ROW_HEIGHT = 32;
  const VIRTUAL_OVERSCAN = 12;
  const LEVEL_PRIORITY = { V: 0, D: 1, I: 2, W: 3, E: 4, F: 5 };

  const state = {
    snapshot: null,
    logs: [],
    logById: new Map(),
    filteredLogs: [],
    virtualStart: -1,
    virtualEnd: -1,
    virtualTotal: 0,
    virtualRenderScheduled: false,
    selectedLogId: null,
    paused: false,
    unseenWhilePaused: 0,
    searchKeyword: "",
    searchRegex: false,
    searchExclude: "",
    filterDraftLevel: "V",
    commandMode: "shell",
    commandHistory: [],
    historyIndex: -1,
    crashReport: null,
    showCrashRaw: false,
    pendingApkFile: null,
    confirmCallback: null,
    screenshotObjectUrl: null,
    uiZoom: 100,
    userCollapsedSidebarDesktop: false,
    activeTab: "logcat",
    v8State: null,
    v8Events: [],
    v8EventSeqs: new Set(),
    v8FilteredEvents: [],
    v8SelectedSeq: null,
    v8KindFilter: "all",
    v8HideGet: false,
    v8HidePost: false,
    v8ReqMethodMap: new Map(),
    v8ConnFilter: "",
    v8KeywordFilter: "",
    v8Paused: false,
  };

  const DEFAULT_V8_WHITELIST = [
    "packageVersion",
    "servList",
    "roleServList",
    "serverInfo",
    "notice",
    "spVersion",
    "decrpytKey",
  ];

  const V8_STATUS_MAP = {
    idle: { label: "待机", badgeClass: "status-badge", dotClass: "idle" },
    forwarding: { label: "端口转发", badgeClass: "status-badge warn", dotClass: "pending" },
    waiting_target: { label: "等待 V8 端口", badgeClass: "status-badge warn", dotClass: "pending" },
    capturing: { label: "已注入采集", badgeClass: "status-badge online", dotClass: "capturing" },
    reconnecting: { label: "VM 重建重连中", badgeClass: "status-badge warn", dotClass: "pending" },
    stopping: { label: "正在卸载还原", badgeClass: "status-badge capturing", dotClass: "pending" },
    error: { label: "错误", badgeClass: "status-badge error", dotClass: "error" },
  };

  const MAX_V8_EVENTS_IN_UI = 2000;

  function getEffectiveViewport() {
    const zoomFactor = (state.uiZoom || 100) / 100;
    const shell = document.querySelector(".app-shell");
    const width =
      shell && shell.clientWidth > 0
        ? shell.clientWidth
        : Math.round(window.innerWidth / zoomFactor);
    const height =
      shell && shell.clientHeight > 0
        ? shell.clientHeight
        : Math.round(window.innerHeight / zoomFactor);
    return { width, height };
  }

  function syncResponsiveClasses() {
    const { width, height } = getEffectiveViewport();
    const root = document.documentElement;
    root.classList.toggle("is-zoomed", (state.uiZoom || 100) !== 100);
    root.classList.toggle("bp-xl", width >= 1920);
    root.classList.toggle("bp-not-xl", width < 1920);
    root.classList.toggle("bp-short", height <= 760);
    root.classList.toggle("bp-very-short", height <= 560);
    root.classList.toggle("bp-1280", width <= 1280);
    root.classList.toggle("bp-1080", width <= 1080);
    root.classList.toggle("bp-980", width <= 980);
    root.classList.toggle("bp-720", width <= 720);
    root.classList.toggle("bp-540", width <= 540);
    return width <= 980;
  }

  const isDrawerMode = () => document.documentElement.classList.contains("bp-980");
  let lastWasDrawerMode = false;

  const $ = (id) => document.getElementById(id);

  function syncWorkspaceBackdrop() {
    const backdrop = $("workspace-backdrop");
    if (!backdrop) return;
    const sidebarOpen = !$("sidebar").classList.contains("collapsed");
    const detailOpen =
      !$("detail-drawer").classList.contains("hidden") ||
      !$("v8-detail-drawer").classList.contains("hidden");
    const shouldShow = isDrawerMode() && (sidebarOpen || detailOpen);
    backdrop.classList.toggle("hidden", !shouldShow);
  }

  function applyResponsiveDrawerMode(forceInit = false) {
    const drawerNow = syncResponsiveClasses();
    if (forceInit) {
      if (drawerNow) {
        $("sidebar").classList.add("collapsed");
      }
      lastWasDrawerMode = drawerNow;
      syncWorkspaceBackdrop();
      return;
    }
    if (drawerNow && !lastWasDrawerMode) {
      $("sidebar").classList.add("collapsed");
    } else if (!drawerNow && lastWasDrawerMode && !state.userCollapsedSidebarDesktop) {
      $("sidebar").classList.remove("collapsed");
    }
    lastWasDrawerMode = drawerNow;
    syncWorkspaceBackdrop();
  }

  function showToast(message, kind = "ok", durationMs = 3400) {
    const container = $("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${kind}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, durationMs);
  }

  async function apiJson(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body && typeof options.body === "string" && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const resp = await fetch(url, { ...options, headers });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `请求失败 (${resp.status})`);
    }
    return data;
  }

  function escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function openModal(id) {
    $(id).classList.remove("hidden");
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  function askConfirm(title, message, onConfirm) {
    $("modal-confirm-title").textContent = title;
    $("modal-confirm-message").textContent = message;
    state.confirmCallback = onConfirm;
    openModal("modal-confirm");
  }

  function getSelectedDevice() {
    if (!state.snapshot) return null;
    return (
      state.snapshot.devices.find((d) => d.serial === state.snapshot.selectedSerial) || null
    );
  }

  function ensureDeviceConnectedForAction() {
    const dev = getSelectedDevice();
    if (!dev || dev.state !== "device") {
      showToast("请先在左侧选择一台已授权的在线 Android 设备。", "warn");
      return false;
    }
    return true;
  }

  // ---- 状态与设备列表渲染 ----

  function applySnapshot(snapshot, syncFilterInputs = false) {
    const prevSerial = state.snapshot?.selectedSerial;
    state.snapshot = snapshot;

    $("app-version").textContent = `v${snapshot.appVersion}`;

    const adbBadge = $("adb-status-badge");
    if (snapshot.adbServerStatus === "online") {
      adbBadge.textContent = `ADB :${snapshot.adbPort}`;
      adbBadge.className = "status-badge online";
      adbBadge.title = `已连接 ${snapshot.adbHost}:${snapshot.adbPort}`;
    } else {
      adbBadge.textContent = "ADB 未就绪";
      adbBadge.className = "status-badge offline";
      adbBadge.title = snapshot.adbServerError || "点击刷新尝试拉起 ADB Server";
    }

    const capBadge = $("capture-status-badge");
    if (snapshot.captureStatus === "capturing") {
      capBadge.textContent = "采集中";
      capBadge.className = "status-badge capturing";
    } else if (snapshot.captureStatus === "connecting") {
      capBadge.textContent = "连接中";
      capBadge.className = "status-badge capturing";
    } else if (snapshot.captureStatus === "error") {
      capBadge.textContent = "已中断";
      capBadge.className = "status-badge error";
      capBadge.title = snapshot.captureError || "";
    } else {
      capBadge.textContent = "待机";
      capBadge.className = "status-badge";
    }

    const capBtn = $("btn-capture-toggle");
    if (snapshot.capturing) {
      capBtn.textContent = "停止采集";
      capBtn.className = "btn btn-danger";
    } else {
      capBtn.textContent = "开始采集";
      capBtn.className = "btn btn-primary";
    }

    const activeDevice = getSelectedDevice();
    const pill = $("active-device-pill");
    if (activeDevice) {
      pill.innerHTML = `<strong>${escapeHtml(activeDevice.displayName)}</strong><span class="mono">${escapeHtml(activeDevice.serial)}</span><span>${escapeHtml(activeDevice.connectionType)}</span>`;
    } else {
      pill.innerHTML = `<strong>未选择设备</strong><span class="mono">请在左侧设备列表连接 Android 设备</span>`;
    }

    const pidText =
      snapshot.activePids.length > 0
        ? snapshot.activePids.join(",")
        : snapshot.filter?.packageName
          ? `未运行(${snapshot.filter.packageName})`
          : "整机全部";
    $("stat-pids").textContent = `PID: ${pidText}`;
    updateLogStats();

    updateConsolePromptPrefix();
    updateRunAbortButtons();
    renderDeviceList(snapshot.devices, snapshot.selectedSerial);

    if (syncFilterInputs) {
      $("filter-package").value = snapshot.filter.packageName || "";
      $("filter-subproc").checked = Boolean(snapshot.filter.includeSubprocesses);
      $("filter-since-now").checked = Boolean(snapshot.filter.sinceNow);
      $("filter-tags").value = (snapshot.filter.tags || []).join(",");
      setDraftLevel(snapshot.filter.minLevel || "V");
      ["main", "crash", "system", "events"].forEach((buf) => {
        const el = $(`buf-${buf}`);
        if (el) el.checked = snapshot.filter.buffers.includes(buf);
      });
    }

    if (activeDevice && activeDevice.state === "device" && prevSerial !== activeDevice.serial) {
      void loadDeviceDetails(true);
    }
  }

  function renderDeviceList(devices, selectedSerial) {
    const container = $("device-list");
    if (!devices || devices.length === 0) {
      container.innerHTML =
        '<div class="empty-hint">暂未发现 Android 设备。<br/>请开启 USB 调试并插线，或点击右上角「无线连接」。</div>';
      return;
    }

    container.innerHTML = "";
    for (const dev of devices) {
      const card = document.createElement("div");
      card.className = `device-card${dev.serial === selectedSerial ? " selected" : ""}`;
      card.tabIndex = 0;

      const isReady = dev.state === "device";
      const tagClass = isReady ? "ready" : "warn";
      const versionInfo = dev.androidVersion
        ? `Android ${dev.androidVersion}`
        : dev.state === "unauthorized"
          ? "待手机授权"
          : dev.state;

      card.innerHTML = `
        <div class="device-card-top">
          <span class="device-card-name" title="${escapeHtml(dev.displayName)}">${escapeHtml(dev.displayName)}</span>
          <span class="device-tag ${tagClass}">${escapeHtml(isReady ? dev.connectionType : dev.state)}</span>
        </div>
        <div class="device-card-meta">
          <span title="${escapeHtml(dev.serial)}">${escapeHtml(dev.serial)}</span>
          <span>${escapeHtml(versionInfo)}</span>
        </div>
      `;

      card.addEventListener("click", async () => {
        try {
          const res = await apiJson("/api/devices/select", {
            method: "POST",
            body: JSON.stringify({ serial: dev.serial }),
          });
          applySnapshot(res.state);
          showToast(`已切换目标设备：${dev.displayName}`);
          if (isDrawerMode()) {
            $("sidebar").classList.add("collapsed");
            syncWorkspaceBackdrop();
          }
        } catch (err) {
          showToast(err.message, "error");
        }
      });

      container.appendChild(card);
    }
  }

  async function loadDeviceDetails(silent = false) {
    const dev = getSelectedDevice();
    if (!dev || dev.state !== "device") {
      if (!silent) showToast("请先连接在线设备。", "warn");
      return;
    }
    try {
      const info = await apiJson("/api/devices/details");
      $("info-battery").textContent =
        info.batteryLevel !== null
          ? `${info.batteryLevel}%${info.batteryCharging ? " (充电中)" : ""}`
          : "-";
      $("info-screen").textContent = `${info.screenSize} / ${info.screenDensity}`;
      $("info-ip").textContent = info.wlanIp || "-";
      $("info-storage").textContent = info.dataStorage || "-";
      $("info-uptime").textContent = `${info.abi} · ${info.uptime}`;
      if (!silent) showToast("设备概况已刷新");
    } catch (err) {
      if (!silent) showToast(err.message, "error");
    }
  }

  // ---- Logcat 过滤与渲染 ----

  function setDraftLevel(level) {
    state.filterDraftLevel = level;
    document.querySelectorAll(".level-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.level === level);
    });
  }

  function buildSearchMatcher() {
    const keyword = state.searchKeyword.trim();
    const excludes = state.searchExclude
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const minPri = LEVEL_PRIORITY[state.filterDraftLevel] ?? 0;

    let regex = null;
    if (keyword && state.searchRegex) {
      try {
        regex = new RegExp(keyword, "i");
      } catch {
        regex = null;
      }
    }
    const lowerKeyword = keyword.toLowerCase();

    return (item) => {
      if (item.kind === "mark") return true;
      if ((LEVEL_PRIORITY[item.level] ?? 0) < minPri) return false;
      const hay = `${item.tag} ${item.message} ${item.pid}`;
      const hayLower = hay.toLowerCase();

      if (keyword) {
        if (state.searchRegex) {
          if (regex && !regex.test(hay)) return false;
        } else if (!hayLower.includes(lowerKeyword)) {
          return false;
        }
      }
      for (const ex of excludes) {
        if (hayLower.includes(ex)) return false;
      }
      return true;
    };
  }

  function createLogRowElement(item) {
    const tr = document.createElement("tr");
    tr.dataset.id = String(item.id);
    tr.className = `log-row lvl-${item.level}${item.kind === "mark" ? " is-mark" : ""}${state.selectedLogId === item.id ? " selected" : ""}`;

    const metaBadge =
      item.meta && Object.keys(item.meta).length > 0
        ? `<span class="meta-pill">meta</span>`
        : "";

    tr.innerHTML = `
      <td class="cell-time">${escapeHtml(item.timestamp)}</td>
      <td class="cell-pid">${item.pid}/${item.tid}</td>
      <td class="col-lvl"><span class="lvl-badge ${escapeHtml(item.level)}">${escapeHtml(item.level)}</span></td>
      <td class="cell-tag" title="${escapeHtml(item.tag)}">${escapeHtml(item.tag)}</td>
      <td class="cell-msg">${escapeHtml(item.message)}${metaBadge}</td>
    `;

    return tr;
  }

  function updateLogStats() {
    $("stat-lines").textContent = `${state.filteredLogs.length} / ${state.logs.length} 行`;
    const emptyEl = $("log-empty-state");
    const emptyTextEl = $("log-empty-text");
    emptyEl.classList.toggle("hidden", state.filteredLogs.length > 0);
    if (!emptyTextEl || state.filteredLogs.length > 0) return;

    const snap = state.snapshot;
    if (snap?.captureStatus === "error") {
      const reason = snap.captureError ? `（${snap.captureError}）` : "";
      emptyTextEl.textContent = `采集已中断${reason}。请点击右上角「开始采集」或「应用采集条件」重新连接。`;
    } else if (
      snap?.capturing &&
      snap.filter?.packageName &&
      snap.activePids.length === 0
    ) {
      emptyTextEl.textContent = `正在等待包名 ${snap.filter.packageName} 启动... 若要查看整机日志，请清空上方「包名」后点击「应用采集条件」。`;
    } else if (state.logs.length > 0 && state.filteredLogs.length === 0) {
      emptyTextEl.textContent = `已采集 ${state.logs.length} 条日志，但均被当前关键字 / 级别 / 排除词筛选隐藏。`;
    } else {
      emptyTextEl.textContent =
        "连接 Android 设备后点击「开始采集」，即可实时流式查看并落盘日志；也可直接点击右上角「获取崩溃日志」或在底部命令执行台运行 ADB / Shell 指令。";
    }
  }

  function renderVirtualWindow(force = false) {
    const vp = $("log-viewport");
    const tbody = $("log-tbody");
    const total = state.filteredLogs.length;

    if (total === 0) {
      if (state.virtualTotal !== 0 || tbody.childElementCount > 0) {
        tbody.replaceChildren();
      }
      state.virtualStart = -1;
      state.virtualEnd = -1;
      state.virtualTotal = 0;
      return;
    }

    const headerHeight = 36;
    const viewHeight = Math.max(vp.clientHeight - headerHeight, VIRTUAL_ROW_HEIGHT * 10);
    const scrollTop = Math.max(0, vp.scrollTop);
    const start = Math.max(0, Math.floor(scrollTop / VIRTUAL_ROW_HEIGHT) - VIRTUAL_OVERSCAN);
    const visibleCount = Math.ceil(viewHeight / VIRTUAL_ROW_HEIGHT) + VIRTUAL_OVERSCAN * 2;
    const end = Math.min(total, start + visibleCount);

    if (
      !force &&
      start === state.virtualStart &&
      end === state.virtualEnd &&
      total === state.virtualTotal
    ) {
      return;
    }

    state.virtualStart = start;
    state.virtualEnd = end;
    state.virtualTotal = total;

    const frag = document.createDocumentFragment();
    if (start > 0) {
      const topSpacer = document.createElement("tr");
      topSpacer.className = "virtual-spacer";
      topSpacer.style.height = `${start * VIRTUAL_ROW_HEIGHT}px`;
      topSpacer.innerHTML = '<td colspan="5"></td>';
      frag.appendChild(topSpacer);
    }

    for (let i = start; i < end; i++) {
      frag.appendChild(createLogRowElement(state.filteredLogs[i]));
    }

    if (end < total) {
      const bottomSpacer = document.createElement("tr");
      bottomSpacer.className = "virtual-spacer";
      bottomSpacer.style.height = `${(total - end) * VIRTUAL_ROW_HEIGHT}px`;
      bottomSpacer.innerHTML = '<td colspan="5"></td>';
      frag.appendChild(bottomSpacer);
    }

    tbody.replaceChildren(frag);
  }

  function scheduleVirtualRender(force = false) {
    if (state.virtualRenderScheduled && !force) {
      return;
    }
    state.virtualRenderScheduled = true;
    requestAnimationFrame(() => {
      state.virtualRenderScheduled = false;
      renderVirtualWindow(force);
    });
  }

  function rerenderAllLogs() {
    const matcher = buildSearchMatcher();
    state.filteredLogs = state.logs.filter(matcher);
    updateLogStats();

    if (!state.paused) {
      scrollLogsToBottom();
    } else {
      renderVirtualWindow(true);
    }
  }

  function appendLogsBatch(items) {
    if (!items || items.length === 0) return;
    for (const item of items) {
      state.logs.push(item);
      state.logById.set(item.id, item);
    }

    let trimmedFilteredCount = 0;
    const overflow = state.logs.length - MAX_LOGS_IN_MEMORY;
    if (overflow > 0) {
      const dropped = state.logs.splice(0, overflow);
      for (const item of dropped) {
        state.logById.delete(item.id);
      }
      while (
        trimmedFilteredCount < state.filteredLogs.length &&
        !state.logById.has(state.filteredLogs[trimmedFilteredCount].id)
      ) {
        trimmedFilteredCount++;
      }
      if (trimmedFilteredCount > 0) {
        state.filteredLogs.splice(0, trimmedFilteredCount);
      }
    }

    const matcher = buildSearchMatcher();
    let addedCount = 0;
    for (const item of items) {
      if (matcher(item)) {
        state.filteredLogs.push(item);
        addedCount++;
      }
    }

    if (state.paused && trimmedFilteredCount > 0) {
      const vp = $("log-viewport");
      vp.scrollTop = Math.max(0, vp.scrollTop - trimmedFilteredCount * VIRTUAL_ROW_HEIGHT);
    }

    updateLogStats();
    if (addedCount > 0) {
      if (state.paused) {
        state.unseenWhilePaused += addedCount;
        const btn = $("btn-jump-latest");
        btn.textContent = `跳至最新 (${state.unseenWhilePaused} 条新日志)`;
        btn.classList.remove("hidden");
        if (
          trimmedFilteredCount > 0 ||
          state.virtualEnd >= state.filteredLogs.length - addedCount
        ) {
          renderVirtualWindow(true);
        }
      } else {
        scrollLogsToBottom();
      }
    } else if (trimmedFilteredCount > 0) {
      renderVirtualWindow(true);
    }
  }

  function scrollLogsToBottom() {
    const vp = $("log-viewport");
    vp.scrollTop = Math.max(0, state.filteredLogs.length * VIRTUAL_ROW_HEIGHT);
    renderVirtualWindow(true);
    vp.scrollTop = vp.scrollHeight;
  }

  function selectLogDetail(item) {
    state.selectedLogId = item.id;
    document.querySelectorAll(".log-row.selected").forEach((el) => el.classList.remove("selected"));
    const targetRow = document.querySelector(`.log-row[data-id="${item.id}"]`);
    if (targetRow) targetRow.classList.add("selected");

    $("detail-meta-line").textContent = `${item.timestamp}  |  ${item.level}  |  PID ${item.pid} / TID ${item.tid}  |  ${item.tag}`;
    $("detail-raw").textContent = item.raw;

    const metaWrap = $("detail-plugin-meta-wrap");
    if (item.meta && Object.keys(item.meta).length > 0) {
      metaWrap.classList.remove("hidden");
      $("detail-plugin-meta").textContent = JSON.stringify(item.meta, null, 2);
    } else {
      metaWrap.classList.add("hidden");
    }

    $("btn-detail-copy").onclick = () => {
      void navigator.clipboard.writeText(item.raw);
      showToast("已复制整行日志");
    };
    $("btn-detail-filter-tag").onclick = () => {
      $("search-keyword").value = item.tag;
      $("search-regex").checked = false;
      state.searchKeyword = item.tag;
      state.searchRegex = false;
      rerenderAllLogs();
    };

    $("detail-drawer").classList.remove("hidden");
    syncWorkspaceBackdrop();
  }

  // ---- 崩溃日志弹窗 ----

  function renderCrashReport() {
    const report = state.crashReport;
    const listEl = $("crash-incidents-list");
    const rawView = $("crash-raw-view");

    if (!report) {
      $("crash-summary-text").textContent = "尚未采集";
      listEl.innerHTML = "";
      rawView.classList.add("hidden");
      return;
    }

    const onlyPkg = $("crash-filter-pkg-only").checked;
    const visible = onlyPkg
      ? report.incidents.filter((i) => i.matchesFilterPackage)
      : report.incidents;

    $("crash-summary-text").textContent =
      `设备 ${report.serial} · 检出 ${visible.length} / ${report.incidents.length} 条崩溃或 ANR · 已保存至 ${report.savedPath}`;

    if (state.showCrashRaw) {
      listEl.classList.add("hidden");
      rawView.classList.remove("hidden");
      rawView.textContent = report.rawReport;
      $("btn-toggle-crash-raw").textContent = "查看聚类卡片";
      return;
    }

    listEl.classList.remove("hidden");
    rawView.classList.add("hidden");
    $("btn-toggle-crash-raw").textContent = "查看原始报告";

    if (visible.length === 0) {
      listEl.innerHTML = `<div class="empty-hint">未检测到${onlyPkg ? "当前过滤包名下的" : ""}崩溃或 ANR 记录。<br/>可以取消勾选“仅看当前包名”，或点击“查看原始报告”检查 logcat crash 缓冲。</div>`;
      return;
    }

    listEl.innerHTML = "";
    for (const incident of visible) {
      const card = document.createElement("div");
      card.className = "crash-card";
      card.innerHTML = `
        <div class="crash-card-head">
          <div class="crash-card-title">
            <span class="crash-kind ${escapeHtml(incident.kind)}">${escapeHtml(incident.kind)}</span>
            <span class="crash-summary" title="${escapeHtml(incident.summary)}">${escapeHtml(incident.summary)}</span>
          </div>
          <span class="device-tag">${escapeHtml(incident.processName)}</span>
          <span class="device-tag">${escapeHtml(incident.timestamp || incident.source)}</span>
          <button type="button" class="btn btn-sm">复制堆栈</button>
        </div>
        <div class="crash-card-body">
          <pre class="crash-stack">${escapeHtml(incident.raw)}</pre>
        </div>
      `;
      const copyBtn = card.querySelector("button");
      copyBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        void navigator.clipboard.writeText(incident.raw);
        showToast("已复制崩溃堆栈");
      });
      const body = card.querySelector(".crash-card-body");
      card.querySelector(".crash-card-head").addEventListener("click", () => {
        body.classList.toggle("hidden");
      });
      listEl.appendChild(card);
    }
  }

  async function triggerFetchCrash() {
    if (!ensureDeviceConnectedForAction()) {
      return;
    }
    const btn = $("btn-fetch-crash");
    const refetchBtn = $("btn-refetch-crash");
    btn.disabled = true;
    refetchBtn.disabled = true;
    btn.textContent = "获取崩溃中...";
    openModal("modal-crash");
    $("crash-summary-text").textContent = "正在从 logcat -b crash 与 dumpsys dropbox 拉取崩溃现场...";
    $("crash-incidents-list").innerHTML = "";

    try {
      const pkg = $("filter-package").value.trim();
      const report = await apiJson("/api/crash/fetch", {
        method: "POST",
        body: JSON.stringify({ packageName: pkg }),
      });
      state.crashReport = report;
      renderCrashReport();
      showToast(`已获取 ${report.incidents.length} 条崩溃 / ANR 记录`);
    } catch (err) {
      $("crash-summary-text").textContent = `获取失败：${err.message}`;
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      refetchBtn.disabled = false;
      btn.textContent = "获取崩溃日志";
    }
  }

  // ---- 底部命令执行台 ----

  function updateConsolePromptPrefix() {
    if (state.commandMode === "adb") {
      $("console-prompt-prefix").textContent = `adb (host) >`;
    } else {
      const serial = state.snapshot?.selectedSerial;
      $("console-prompt-prefix").textContent = serial
        ? `${serial}:shell >`
        : "shell (未选设备) >";
    }
  }

  function updateRunAbortButtons() {
    const running = Boolean(state.snapshot?.commandRunning);
    $("btn-run-command").classList.toggle("hidden", running);
    $("btn-abort-command").classList.toggle("hidden", !running);
  }

  function appendConsoleEntry(title, meta, text, isError = false) {
    const output = $("console-output");
    const entry = document.createElement("div");
    entry.className = "console-entry";
    entry.innerHTML = `
      <div class="console-entry-head">
        <span>$ ${escapeHtml(title)}</span>
        <span class="console-entry-meta">${escapeHtml(meta)}</span>
      </div>
      <pre class="console-entry-body${isError ? " is-error" : ""}">${escapeHtml(text || "(无输出)")}</pre>
    `;
    output.appendChild(entry);
    output.scrollTop = output.scrollHeight;
  }

  function setCommandMode(mode) {
    state.commandMode = mode;
    $("btn-mode-shell").classList.toggle("active", mode === "shell");
    $("btn-mode-adb").classList.toggle("active", mode === "adb");
    updateConsolePromptPrefix();
  }

  async function runConsoleCommand(overrideMode, overrideCmd) {
    const mode = overrideMode || state.commandMode;
    const inputEl = $("command-input");
    const cmd = (overrideCmd !== undefined ? overrideCmd : inputEl.value).trim();
    if (!cmd) {
      return;
    }

    if (overrideMode) {
      setCommandMode(overrideMode);
    }
    if (overrideCmd === undefined) {
      state.commandHistory.unshift(cmd);
      if (state.commandHistory.length > 50) state.commandHistory.pop();
      state.historyIndex = -1;
      inputEl.value = "";
    }

    $("btn-run-command").classList.add("hidden");
    $("btn-abort-command").classList.remove("hidden");

    try {
      const res = await apiJson("/api/command/exec", {
        method: "POST",
        body: JSON.stringify({ mode, command: cmd }),
      });
      const statusText = res.timedOut
        ? "超时"
        : res.exitCode !== null && res.exitCode !== 0
          ? `exit=${res.exitCode}`
          : "OK";
      appendConsoleEntry(
        res.normalizedCommand,
        `${mode.toUpperCase()} · ${statusText} · ${res.durationMs}ms`,
        res.output,
        res.timedOut || (res.exitCode !== null && res.exitCode !== 0),
      );
    } catch (err) {
      appendConsoleEntry(`${mode}: ${cmd}`, "错误", err.message, true);
      showToast(err.message, "error");
    } finally {
      $("btn-run-command").classList.remove("hidden");
      $("btn-abort-command").classList.add("hidden");
    }
  }

  // ---- 截屏预览 ----

  async function openScreenshotModal() {
    if (!ensureDeviceConnectedForAction()) {
      return;
    }
    openModal("modal-screenshot");
    $("screenshot-saved-path").textContent = "正在从设备抓取 PNG 截屏...";
    try {
      const resp = await fetch(`/api/devices/screenshot?t=${Date.now()}`);
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || `截屏失败 (${resp.status})`);
      }
      const savedPath = decodeURIComponent(resp.headers.get("X-Saved-Path") || "");
      const blob = await resp.blob();
      if (state.screenshotObjectUrl) {
        URL.revokeObjectURL(state.screenshotObjectUrl);
      }
      state.screenshotObjectUrl = URL.createObjectURL(blob);
      $("screenshot-preview-img").src = state.screenshotObjectUrl;
      $("btn-screenshot-download").href = state.screenshotObjectUrl;
      $("screenshot-saved-path").textContent = savedPath ? `已保存至：${savedPath}` : "截屏成功";
    } catch (err) {
      $("screenshot-saved-path").textContent = `截屏失败：${err.message}`;
      showToast(err.message, "error");
    }
  }

  // ---- V8 协议抓包视图（全部动态内容均使用 textContent 安全渲染） ----

  function switchWorkspaceTab(tab) {
    state.activeTab = tab === "v8" ? "v8" : "logcat";
    const isLogcat = state.activeTab === "logcat";

    $("tab-logcat").classList.toggle("active", isLogcat);
    $("tab-logcat").setAttribute("aria-selected", String(isLogcat));
    $("tab-v8").classList.toggle("active", !isLogcat);
    $("tab-v8").setAttribute("aria-selected", String(!isLogcat));

    $("panel-logcat").classList.toggle("hidden", !isLogcat);
    $("panel-v8").classList.toggle("hidden", isLogcat);

    if (isLogcat) {
      $("v8-detail-drawer").classList.add("hidden");
      scheduleVirtualRender(true);
    } else {
      $("detail-drawer").classList.add("hidden");
    }
    syncWorkspaceBackdrop();
  }

  function formatV8Time(ts) {
    if (!ts) return "-";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "-";
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    const ms = String(d.getMilliseconds()).padStart(3, "0");
    return `${hh}:${mi}:${ss}.${ms}`;
  }

  function parseV8WhitelistInput() {
    const raw = $("v8-whitelist").value.trim();
    if (!raw) return [...DEFAULT_V8_WHITELIST];
    return [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))];
  }

  function renderV8WhitelistPills(snapshot) {
    const container = $("v8-whitelist-pills");
    if (!container) return;
    const configured =
      snapshot?.options?.httpWhitelist && snapshot.options.httpWhitelist.length > 0
        ? snapshot.options.httpWhitelist
        : parseV8WhitelistInput();
    const hits = snapshot?.whitelistHits || {};
    const keys = [...new Set([...configured, ...Object.keys(hits)])];

    const frag = document.createDocumentFragment();
    for (const key of keys) {
      const count = Number(hits[key] || 0);
      const pill = document.createElement("span");
      pill.className = `v8-wl-pill${count > 0 ? " hit" : ""}`;
      pill.textContent = count > 0 ? `${key} (${count})` : key;
      pill.title = count > 0 ? `白名单命中 ${count} 次（完整落盘未截断）` : "尚未命中";
      frag.appendChild(pill);
    }
    container.replaceChildren(frag);
  }

  function applyV8State(snapshot, syncInputs = false) {
    if (!snapshot) return;
    state.v8State = snapshot;

    const statusMeta = V8_STATUS_MAP[snapshot.status] || V8_STATUS_MAP.idle;
    const badge = $("v8-status-badge");
    badge.textContent = statusMeta.label;
    badge.className = statusMeta.badgeClass;

    const dot = $("v8-tab-dot");
    dot.className = `tab-status-dot ${statusMeta.dotClass}`;
    dot.title = `V8 状态：${statusMeta.label}`;

    const toggleBtn = $("btn-v8-toggle");
    const isRunning =
      Boolean(snapshot.capturing) ||
      snapshot.status === "forwarding" ||
      snapshot.status === "waiting_target" ||
      snapshot.status === "capturing" ||
      snapshot.status === "reconnecting" ||
      snapshot.status === "stopping";
    if (isRunning) {
      toggleBtn.textContent =
        snapshot.status === "stopping" ? "正在卸载还原..." : "停止并卸载 Hook";
      toggleBtn.className = "btn btn-sm btn-danger";
      toggleBtn.disabled = snapshot.status === "stopping";
    } else {
      toggleBtn.textContent = "开始 V8 抓包";
      toggleBtn.className = "btn btn-sm btn-primary";
      toggleBtn.disabled = false;
    }

    $("v8-stat-local-port").textContent =
      snapshot.localPort > 0 ? `本地端口: ${snapshot.localPort}` : "本地端口: -";
    $("v8-stat-epoch").textContent = `epoch: ${snapshot.epoch ?? 0}`;
    $("v8-stat-http").textContent =
      `HTTP: ${snapshot.httpReqCount ?? 0} req / ${snapshot.httpResCount ?? 0} res`;
    $("v8-stat-ws").textContent =
      `WS: ${snapshot.wsActiveConns ?? 0} 活跃 / ${snapshot.wsFrameCount ?? 0} 帧`;
    $("v8-stat-total").textContent = `总事件: ${snapshot.totalEvents ?? 0}`;

    const halfCount = Number(snapshot.halfPacketWarnings || 0);
    const halfEl = $("v8-stat-half-packet");
    halfEl.textContent = `半包告警: ${halfCount}`;
    halfEl.className = `v8-metric v8-half-badge${halfCount > 0 ? " warn" : ""}`;

    const errBanner = $("v8-error-banner");
    if (snapshot.lastError) {
      errBanner.textContent = `错误：${snapshot.lastError}`;
      errBanner.classList.remove("hidden");
    } else {
      errBanner.textContent = "";
      errBanner.classList.add("hidden");
    }

    if (syncInputs && snapshot.options) {
      if (snapshot.options.remotePort) {
        $("v8-remote-port").value = String(snapshot.options.remotePort);
      }
      if (typeof snapshot.options.packageName === "string") {
        $("v8-package-name").value = snapshot.options.packageName;
      }
      if (typeof snapshot.options.coldStart === "boolean") {
        $("v8-cold-start").checked = snapshot.options.coldStart;
      }
      if (snapshot.options.wsFraming) {
        $("v8-ws-framing").value = snapshot.options.wsFraming;
      }
      if (snapshot.options.connectMode) {
        $("v8-connect-mode").value = snapshot.options.connectMode;
      }
      if (Array.isArray(snapshot.options.httpWhitelist) && snapshot.options.httpWhitelist.length > 0) {
        $("v8-whitelist").value = snapshot.options.httpWhitelist.join(",");
      }
    }

    renderV8WhitelistPills(snapshot);
  }

  function matchesV8KindFilter(ev, kindFilter) {
    if (kindFilter === "all") return true;
    if (kindFilter === "http") return ev.kind === "xhr_req" || ev.kind === "xhr_res";
    if (kindFilter === "ws") {
      return ev.kind === "ws_open" || ev.kind === "ws_frame" || ev.kind === "ws_close";
    }
    if (kindFilter === "lifecycle") return ev.kind === "lifecycle";
    if (kindFilter === "mark") return ev.kind === "stage_mark";
    if (kindFilter === "error") return ev.kind === "hook_error";
    return true;
  }

  function formatV8Target(ev) {
    if (ev.kind === "stage_mark") return ev.label || ev.title || "阶段书签";
    if (ev.url) return ev.connId ? `${ev.connId} · ${ev.url}` : ev.url;
    if (ev.connId) return ev.connId;
    if (ev.reqId) return ev.reqId;
    return ev.title || ev.kind;
  }

  function formatV8Summary(ev) {
    const parts = [];
    if (typeof ev.status === "number") parts.push(`HTTP ${ev.status}`);
    if (ev.method) parts.push(ev.method);
    if (ev.dir) parts.push(ev.dir === "send" ? "↑send" : "↓recv");
    if (typeof ev.byteLength === "number") parts.push(`${ev.byteLength}B`);
    if (ev.truncated) parts.push("截断");
    if (ev.frameHint) {
      const fh = ev.frameHint;
      parts.push(
        `${fh.format}:${fh.framesDecoded}f${fh.pendingBytes > 0 ? `+${fh.pendingBytes}B` : ""}${fh.truncatedWarning ? "⚠" : ""}`,
      );
    }
    if (parts.length > 0) return parts.join(" · ");
    return ev.summary || "";
  }

  function buildV8EventMatcher() {
    const kindFilter = state.v8KindFilter;
    const hideGet = state.v8HideGet;
    const hidePost = state.v8HidePost;
    const connFilter = state.v8ConnFilter.trim().toLowerCase();
    const keyword = state.v8KeywordFilter.trim().toLowerCase();

    return (ev) => {
      if (!matchesV8KindFilter(ev, kindFilter)) return false;
      if ((hideGet || hidePost) && (ev.kind === "xhr_req" || ev.kind === "xhr_res")) {
        const m = String(ev.method || (ev.reqId && state.v8ReqMethodMap.get(ev.reqId)) || "").toUpperCase();
        if (hideGet && m === "GET") return false;
        if (hidePost && m === "POST") return false;
      }
      if (connFilter) {
        const cid = String(ev.connId || ev.reqId || "").toLowerCase();
        if (!cid.includes(connFilter)) return false;
      }
      if (keyword) {
        const hay = `${ev.kind} ${ev.title || ""} ${ev.summary || ""} ${ev.url || ""} ${ev.connId || ""} ${ev.reqId || ""} ${ev.label || ""} ${ev.preview || ""}`.toLowerCase();
        if (!hay.includes(keyword)) return false;
      }
      return true;
    };
  }

  function createV8RowElement(ev) {
    const tr = document.createElement("tr");
    tr.dataset.seq = String(ev.hostSeq);
    tr.className = `v8-row${ev.kind === "stage_mark" ? " is-mark" : ""}${ev.kind === "hook_error" ? " is-error" : ""}${state.v8SelectedSeq === ev.hostSeq ? " selected" : ""}`;

    const tdSeq = document.createElement("td");
    tdSeq.className = "mono";
    tdSeq.textContent = String(ev.hostSeq);

    const tdTime = document.createElement("td");
    tdTime.className = "mono";
    tdTime.textContent = formatV8Time(ev.hostTs);

    const tdKind = document.createElement("td");
    const kindBadge = document.createElement("span");
    kindBadge.className = `v8-kind-badge ${ev.kind}`;
    kindBadge.textContent = ev.kind;
    tdKind.appendChild(kindBadge);

    const tdTarget = document.createElement("td");
    const targetText = formatV8Target(ev);
    const targetSpan = document.createElement("span");
    targetSpan.textContent = targetText;
    tdTarget.title = targetText;
    tdTarget.appendChild(targetSpan);
    if (ev.whitelisted) {
      const wlTag = document.createElement("span");
      wlTag.className = "v8-wl-tag";
      wlTag.textContent = "WL";
      wlTag.title = "白名单命中（完整落盘未截断）";
      tdTarget.appendChild(wlTag);
    }

    const tdSummary = document.createElement("td");
    const summaryText = formatV8Summary(ev);
    tdSummary.textContent = summaryText;
    tdSummary.title = summaryText;

    const tdPreview = document.createElement("td");
    tdPreview.className = "mono";
    const previewText = (ev.preview || ev.summary || "").replace(/\s+/g, " ").slice(0, 240);
    tdPreview.textContent = previewText;
    tdPreview.title = previewText;

    tr.append(tdSeq, tdTime, tdKind, tdTarget, tdSummary, tdPreview);
    return tr;
  }

  function updateV8EmptyState() {
    $("v8-stat-filtered").textContent =
      `${state.v8FilteredEvents.length} / ${state.v8Events.length} 条`;
    const emptyEl = $("v8-empty-state");
    const emptyTextEl = $("v8-empty-text");
    emptyEl.classList.toggle("hidden", state.v8FilteredEvents.length > 0);
    if (state.v8FilteredEvents.length > 0) return;

    if (state.v8Events.length > 0) {
      emptyTextEl.textContent =
        `已缓存 ${state.v8Events.length} 条 V8 事件，但均被当前类型 / connId / 关键字筛选隐藏。`;
    } else if (state.v8State?.capturing) {
      emptyTextEl.textContent =
        "正在等待目标 V8 Inspector 连接或网络事件（XHR / WebSocket）...";
    } else {
      emptyTextEl.textContent =
        "在左侧选择一台在线 Android 设备，确认 V8 Inspector 端口（默认 5959）后点击「开始 V8 抓包」。可勾选「强杀冷启动」配合包名先建立端口转发再拉起应用。";
    }
  }

  function rerenderV8Table() {
    const matcher = buildV8EventMatcher();
    state.v8FilteredEvents = state.v8Events.filter(matcher);
    const tbody = $("v8-tbody");
    const frag = document.createDocumentFragment();
    for (const ev of state.v8FilteredEvents) {
      frag.appendChild(createV8RowElement(ev));
    }
    tbody.replaceChildren(frag);
    updateV8EmptyState();
    if (!state.v8Paused) {
      const vp = $("v8-viewport");
      vp.scrollTop = vp.scrollHeight;
    }
  }

  function appendV8EventsBatch(events) {
    if (!Array.isArray(events) || events.length === 0) return;
    const fresh = [];
    for (const ev of events) {
      if (!ev || typeof ev.hostSeq !== "number") continue;
      if (state.v8EventSeqs.has(ev.hostSeq)) continue;
      state.v8EventSeqs.add(ev.hostSeq);
      if (ev.kind === "xhr_req" && ev.reqId && ev.method) {
        if (state.v8ReqMethodMap.size >= MAX_V8_EVENTS_IN_UI * 2) {
          state.v8ReqMethodMap.clear();
        }
        state.v8ReqMethodMap.set(ev.reqId, String(ev.method).toUpperCase());
      }
      state.v8Events.push(ev);
      fresh.push(ev);
    }
    if (fresh.length === 0) return;

    const overflow = state.v8Events.length - MAX_V8_EVENTS_IN_UI;
    if (overflow > 0) {
      const dropped = state.v8Events.splice(0, overflow);
      for (const item of dropped) {
        state.v8EventSeqs.delete(item.hostSeq);
      }
      rerenderV8Table();
      return;
    }

    const matcher = buildV8EventMatcher();
    const tbody = $("v8-tbody");
    const frag = document.createDocumentFragment();
    let added = 0;
    for (const ev of fresh) {
      if (matcher(ev)) {
        state.v8FilteredEvents.push(ev);
        frag.appendChild(createV8RowElement(ev));
        added++;
      }
    }
    if (added > 0) {
      tbody.appendChild(frag);
      if (!state.v8Paused) {
        const vp = $("v8-viewport");
        vp.scrollTop = vp.scrollHeight;
      }
    }
    updateV8EmptyState();
  }

  function selectV8EventDetail(ev) {
    state.v8SelectedSeq = ev.hostSeq;
    document.querySelectorAll(".v8-row.selected").forEach((el) => el.classList.remove("selected"));
    const row = document.querySelector(`.v8-row[data-seq="${ev.hostSeq}"]`);
    if (row) row.classList.add("selected");

    const metaObj = {
      hostSeq: ev.hostSeq,
      hostTs: ev.hostTs,
      time: formatV8Time(ev.hostTs),
      epoch: ev.epoch,
      seq: ev.seq,
      kind: ev.kind,
      title: ev.title,
      summary: ev.summary,
      whitelisted: ev.whitelisted,
      reqId: ev.reqId,
      connId: ev.connId,
      dir: ev.dir,
      method: ev.method,
      url: ev.url,
      status: ev.status,
      byteLength: ev.byteLength,
      truncated: ev.truncated,
      label: ev.label,
    };
    $("v8-detail-meta").textContent = JSON.stringify(metaObj, null, 2);

    const headersWrap = $("v8-detail-headers-wrap");
    if (ev.headers && Object.keys(ev.headers).length > 0) {
      $("v8-detail-headers").textContent = JSON.stringify(ev.headers, null, 2);
      headersWrap.classList.remove("hidden");
    } else {
      headersWrap.classList.add("hidden");
    }

    const fhWrap = $("v8-detail-framehint-wrap");
    if (ev.frameHint) {
      $("v8-detail-framehint").textContent = JSON.stringify(ev.frameHint, null, 2);
      fhWrap.classList.remove("hidden");
    } else {
      fhWrap.classList.add("hidden");
    }

    const previewWrap = $("v8-detail-preview-wrap");
    if (ev.preview) {
      $("v8-detail-preview").textContent = ev.preview;
      previewWrap.classList.remove("hidden");
    } else {
      previewWrap.classList.add("hidden");
    }

    const isLarge = Boolean(ev.truncated) || Number(ev.byteLength || 0) > 4096;
    $("v8-detail-truncated-hint").classList.toggle("hidden", !isLarge);

    $("btn-v8-detail-copy-meta").onclick = () => {
      void navigator.clipboard.writeText(JSON.stringify(ev, null, 2));
      showToast("已复制事件摘要 JSON");
    };
    $("btn-v8-detail-copy-preview").onclick = () => {
      void navigator.clipboard.writeText(ev.preview || ev.summary || "");
      showToast("已复制预览文本");
    };

    $("detail-drawer").classList.add("hidden");
    $("v8-detail-drawer").classList.remove("hidden");
    syncWorkspaceBackdrop();
  }

  async function triggerV8Mark(label) {
    const clean = String(label || "").trim();
    if (!clean) {
      showToast("请输入阶段书签名称。", "warn");
      return;
    }
    try {
      const syncLogcat = Boolean($("v8-sync-logcat").checked);
      await apiJson("/api/v8/mark", {
        method: "POST",
        body: JSON.stringify({ label: clean, syncLogcat }),
      });
      showToast(syncLogcat ? `已打标：${clean}（已尝试同步 Logcat）` : `已打标：${clean}`);
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function downloadV8Jsonl() {
    if (!state.v8State?.outFilePath) {
      showToast("当前尚未生成 raw_events.jsonl 文件。", "warn");
      return;
    }
    window.location.href = "/api/v8/download";
  }

  // ---- 事件绑定与 SSE 初始化 ----

  function bindEvents() {
    $("tab-logcat").addEventListener("click", () => switchWorkspaceTab("logcat"));
    $("tab-v8").addEventListener("click", () => switchWorkspaceTab("v8"));

    // V8 协议抓包控制与交互
    $("btn-v8-sync-pkg").addEventListener("click", () => {
      const pkg = $("pkg-action-input").value.trim() || $("filter-package").value.trim();
      if (!pkg) {
        showToast("左侧应用管理或 Logcat 包名过滤框为空。", "warn");
        return;
      }
      $("v8-package-name").value = pkg;
      showToast(`已同步包名：${pkg}`);
    });

    $("btn-v8-toggle").addEventListener("click", async () => {
      const running = Boolean(
        state.v8State?.capturing ||
          ["forwarding", "waiting_target", "capturing", "reconnecting"].includes(
            state.v8State?.status,
          ),
      );
      try {
        if (running) {
          const res = await apiJson("/api/v8/stop", { method: "POST" });
          applyV8State(res.state);
          showToast("已停止 V8 抓包并卸载 Hook");
        } else {
          if (!ensureDeviceConnectedForAction()) return;
          const remotePort = Number($("v8-remote-port").value) || 5959;
          const packageName = $("v8-package-name").value.trim();
          const coldStart = Boolean($("v8-cold-start").checked);
          const wsFraming = $("v8-ws-framing").value || "auto";
          const connectMode = $("v8-connect-mode").value || "auto";
          const httpWhitelist = parseV8WhitelistInput();
          const res = await apiJson("/api/v8/start", {
            method: "POST",
            body: JSON.stringify({
              serial: state.snapshot?.selectedSerial || "",
              remotePort,
              packageName: packageName || undefined,
              coldStart,
              wsFraming,
              connectMode,
              httpWhitelist,
            }),
          });
          applyV8State(res.state);
          showToast("已启动 V8 协议抓包");
        }
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btn-v8-download").addEventListener("click", downloadV8Jsonl);
    $("btn-v8-detail-download").addEventListener("click", downloadV8Jsonl);

    $("btn-v8-clear").addEventListener("click", async () => {
      try {
        await apiJson("/api/v8/clear", { method: "POST" });
        state.v8Events = [];
        state.v8EventSeqs.clear();
        state.v8ReqMethodMap.clear();
        state.v8FilteredEvents = [];
        state.v8SelectedSeq = null;
        $("v8-tbody").replaceChildren();
        $("v8-detail-drawer").classList.add("hidden");
        updateV8EmptyState();
        syncWorkspaceBackdrop();
        showToast("已清屏 V8 事件流（磁盘 raw_events.jsonl 不受影响）");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    document.querySelectorAll(".v8-quick-mark").forEach((btn) => {
      btn.addEventListener("click", () => void triggerV8Mark(btn.dataset.v8Mark));
    });

    $("btn-v8-mark").addEventListener("click", async () => {
      const label = $("v8-mark-input").value.trim();
      await triggerV8Mark(label);
      if (label) $("v8-mark-input").value = "";
    });
    $("v8-mark-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void $("btn-v8-mark").click();
      }
    });

    document.querySelectorAll(".v8-kind-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.v8KindFilter = btn.dataset.kind || "all";
        document.querySelectorAll(".v8-kind-btn").forEach((el) => {
          el.classList.toggle("active", el === btn);
        });
        rerenderV8Table();
      });
    });

    $("v8-hide-get").addEventListener("change", (e) => {
      state.v8HideGet = Boolean(e.target.checked);
      rerenderV8Table();
    });

    $("v8-hide-post").addEventListener("change", (e) => {
      state.v8HidePost = Boolean(e.target.checked);
      rerenderV8Table();
    });

    let v8FilterTimer = null;
    const scheduleV8Rerender = () => {
      if (v8FilterTimer !== null) clearTimeout(v8FilterTimer);
      v8FilterTimer = setTimeout(() => {
        v8FilterTimer = null;
        rerenderV8Table();
      }, 120);
    };

    $("v8-filter-conn").addEventListener("input", (e) => {
      state.v8ConnFilter = e.target.value;
      scheduleV8Rerender();
    });
    $("v8-filter-keyword").addEventListener("input", (e) => {
      state.v8KeywordFilter = e.target.value;
      scheduleV8Rerender();
    });
    $("v8-whitelist").addEventListener("input", () => {
      renderV8WhitelistPills(state.v8State);
    });

    $("btn-v8-pause").addEventListener("click", () => {
      state.v8Paused = !state.v8Paused;
      const btn = $("btn-v8-pause");
      btn.textContent = state.v8Paused ? "恢复滚动" : "暂停滚动";
      btn.classList.toggle("btn-active", state.v8Paused);
      if (!state.v8Paused) {
        const vp = $("v8-viewport");
        vp.scrollTop = vp.scrollHeight;
      }
    });

    $("v8-tbody").addEventListener("click", (e) => {
      const row = e.target.closest("tr.v8-row");
      if (!row) return;
      const seq = Number(row.dataset.seq);
      const ev = state.v8Events.find((item) => item.hostSeq === seq);
      if (ev) selectV8EventDetail(ev);
    });

    $("btn-close-v8-detail").addEventListener("click", () => {
      $("v8-detail-drawer").classList.add("hidden");
      syncWorkspaceBackdrop();
    });

    $("btn-toggle-sidebar").addEventListener("click", () => {
      const collapsed = $("sidebar").classList.toggle("collapsed");
      if (!isDrawerMode()) {
        state.userCollapsedSidebarDesktop = collapsed;
      }
      syncWorkspaceBackdrop();
    });

    const workspaceBackdrop = $("workspace-backdrop");
    if (workspaceBackdrop) {
      workspaceBackdrop.addEventListener("click", () => {
        if (isDrawerMode()) {
          $("sidebar").classList.add("collapsed");
        }
        $("detail-drawer").classList.add("hidden");
        $("v8-detail-drawer").classList.add("hidden");
        syncWorkspaceBackdrop();
      });
    }

    $("btn-refresh-devices").addEventListener("click", async () => {
      try {
        const res = await apiJson("/api/devices/refresh", { method: "POST" });
        applySnapshot(res.state);
        showToast(`已刷新设备列表（共 ${res.devices.length} 台）`);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btn-refresh-details").addEventListener("click", () => void loadDeviceDetails(false));

    $("btn-capture-toggle").addEventListener("click", async () => {
      try {
        if (state.snapshot?.capturing) {
          const res = await apiJson("/api/capture/stop", { method: "POST" });
          applySnapshot(res.state);
          showToast("已停止采集并刷盘保存");
        } else {
          if (!ensureDeviceConnectedForAction()) return;
          const res = await apiJson("/api/capture/start", { method: "POST" });
          applySnapshot(res.state);
          showToast("已开始实时采集");
        }
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // 过滤与级别
    document.querySelectorAll(".level-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setDraftLevel(btn.dataset.level);
        rerenderAllLogs();
      });
    });

    $("btn-apply-filter").addEventListener("click", async () => {
      const buffers = ["main", "crash", "system", "events"].filter((b) => $(`buf-${b}`).checked);
      const tags = $("filter-tags")
        .value.split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      try {
        const res = await apiJson("/api/capture/filter", {
          method: "POST",
          body: JSON.stringify({
            packageName: $("filter-package").value.trim(),
            includeSubprocesses: $("filter-subproc").checked,
            sinceNow: $("filter-since-now").checked,
            tags,
            minLevel: state.filterDraftLevel,
            buffers,
            restart: true,
          }),
        });
        applySnapshot(res.state);
        showToast("已应用采集过滤条件");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    let searchDebounceTimer = null;
    const scheduleRerender = () => {
      if (searchDebounceTimer !== null) {
        clearTimeout(searchDebounceTimer);
      }
      searchDebounceTimer = setTimeout(() => {
        searchDebounceTimer = null;
        rerenderAllLogs();
      }, 150);
    };

    $("search-keyword").addEventListener("input", (e) => {
      state.searchKeyword = e.target.value;
      scheduleRerender();
    });
    $("search-regex").addEventListener("change", (e) => {
      state.searchRegex = e.target.checked;
      rerenderAllLogs();
    });
    $("search-exclude").addEventListener("input", (e) => {
      state.searchExclude = e.target.value;
      scheduleRerender();
    });

    // 虚拟列表滚动监听
    $("log-viewport").addEventListener(
      "scroll",
      () => scheduleVirtualRender(false),
      { passive: true },
    );

    // 日志行点击事件委托（避免为每行单独绑定监听器）
    $("log-tbody").addEventListener("click", (e) => {
      const row = e.target.closest("tr.log-row");
      if (!row) return;
      const item = state.logById.get(Number(row.dataset.id));
      if (item) {
        selectLogDetail(item);
      }
    });

    $("btn-toggle-pause").addEventListener("click", () => {
      state.paused = !state.paused;
      const btn = $("btn-toggle-pause");
      btn.textContent = state.paused ? "恢复滚动" : "暂停滚动";
      btn.classList.toggle("btn-active", state.paused);
      if (!state.paused) {
        state.unseenWhilePaused = 0;
        $("btn-jump-latest").classList.add("hidden");
        scrollLogsToBottom();
      }
    });

    $("btn-jump-latest").addEventListener("click", () => {
      state.paused = false;
      state.unseenWhilePaused = 0;
      $("btn-toggle-pause").textContent = "暂停滚动";
      $("btn-toggle-pause").classList.remove("btn-active");
      $("btn-jump-latest").classList.add("hidden");
      scrollLogsToBottom();
    });

    $("btn-insert-mark").addEventListener("click", async () => {
      const label = window.prompt("输入书签标记备注（可留空）：", "复现操作起点");
      if (label === null) return;
      try {
        await apiJson("/api/capture/mark", {
          method: "POST",
          body: JSON.stringify({ label }),
        });
        showToast("已插入时间标记");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btn-clear-logs").addEventListener("click", async () => {
      try {
        await apiJson("/api/capture/clear", { method: "POST" });
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btn-export-view").addEventListener("click", () => {
      if (state.filteredLogs.length === 0) {
        showToast("当前筛选视图没有可导出的日志。", "warn");
        return;
      }
      const text = state.filteredLogs.map((i) => i.raw).join("\n") + "\n";
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `logcatapult_view_${Date.now()}.log`;
      a.click();
      URL.revokeObjectURL(url);
    });

    $("btn-download-logfile").addEventListener("click", () => {
      if (!state.snapshot?.activeLogFilePath) {
        showToast("当前尚未生成落盘日志文件。", "warn");
        return;
      }
      window.location.href = "/api/capture/download?kind=log";
    });

    $("btn-close-detail").addEventListener("click", () => {
      $("detail-drawer").classList.add("hidden");
      syncWorkspaceBackdrop();
    });

    // 应用管理
    $("btn-load-packages").addEventListener("click", async () => {
      if (!ensureDeviceConnectedForAction()) return;
      try {
        const res = await apiJson("/api/devices/packages");
        const datalist = $("device-packages-datalist");
        datalist.innerHTML = "";
        for (const pkg of res.packages) {
          const opt = document.createElement("option");
          opt.value = pkg;
          datalist.appendChild(opt);
        }
        showToast(`已读取 ${res.packages.length} 个第三方应用包名`);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btn-use-pkg-filter").addEventListener("click", () => {
      const pkg = $("pkg-action-input").value.trim();
      if (!pkg) return;
      $("filter-package").value = pkg;
      showToast(`已填入包名过滤框：${pkg}，点击“应用采集条件”生效`);
    });

    const invokePkgAction = async (action, label) => {
      if (!ensureDeviceConnectedForAction()) return;
      const pkg = $("pkg-action-input").value.trim() || $("filter-package").value.trim();
      if (!pkg) {
        showToast("请先输入或选择目标应用包名。", "warn");
        return;
      }
      const doIt = async () => {
        try {
          const res = await apiJson("/api/devices/package-action", {
            method: "POST",
            body: JSON.stringify({ packageName: pkg, action }),
          });
          showToast(res.message || `${label}成功`);
        } catch (err) {
          showToast(err.message, "error");
        }
      };
      if (action === "clear") {
        askConfirm("确认清除应用数据", `将永久清除 ${pkg} 的本地缓存与用户数据，是否继续？`, doIt);
      } else {
        await doIt();
      }
    };

    $("btn-pkg-start").addEventListener("click", () => void invokePkgAction("start", "启动应用"));
    $("btn-pkg-stop").addEventListener("click", () => void invokePkgAction("force-stop", "强行停止"));
    $("btn-pkg-clear").addEventListener("click", () => void invokePkgAction("clear", "清除数据"));
    $("btn-pkg-info").addEventListener("click", () => void invokePkgAction("app-info", "打开应用详情"));

    // 遥控按键与注入
    document.querySelectorAll("[data-key]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!ensureDeviceConnectedForAction()) return;
        try {
          const res = await apiJson("/api/devices/control", {
            method: "POST",
            body: JSON.stringify({ action: "key", value: btn.dataset.key }),
          });
          showToast(res.message);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    $("btn-inject-text").addEventListener("click", async () => {
      if (!ensureDeviceConnectedForAction()) return;
      const text = $("input-inject-text").value;
      if (!text) return;
      try {
        const res = await apiJson("/api/devices/control", {
          method: "POST",
          body: JSON.stringify({ action: "text", value: text }),
        });
        showToast(res.message);
        $("input-inject-text").value = "";
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btn-open-deeplink").addEventListener("click", async () => {
      if (!ensureDeviceConnectedForAction()) return;
      const uri = $("input-deeplink").value.trim();
      if (!uri) return;
      try {
        const res = await apiJson("/api/devices/control", {
          method: "POST",
          body: JSON.stringify({ action: "deeplink", value: uri }),
        });
        showToast(res.message);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // 设备维护
    $("btn-clear-device-logcat").addEventListener("click", async () => {
      if (!ensureDeviceConnectedForAction()) return;
      try {
        const res = await apiJson("/api/devices/control", {
          method: "POST",
          body: JSON.stringify({ action: "clear-logcat" }),
        });
        showToast(res.message);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btn-enable-tcpip").addEventListener("click", async () => {
      if (!ensureDeviceConnectedForAction()) return;
      try {
        const res = await apiJson("/api/devices/control", {
          method: "POST",
          body: JSON.stringify({ action: "tcpip5555" }),
        });
        showToast(res.message);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btn-reboot").addEventListener("click", () => {
      if (!ensureDeviceConnectedForAction()) return;
      askConfirm("确认重启设备", "确定要立即重启当前连接的 Android 设备吗？", async () => {
        try {
          const res = await apiJson("/api/devices/control", {
            method: "POST",
            body: JSON.stringify({ action: "reboot" }),
          });
          showToast(res.message);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    $("btn-reboot-recovery").addEventListener("click", () => {
      if (!ensureDeviceConnectedForAction()) return;
      askConfirm("确认重启至 Recovery", "确定要将设备重启进入 Recovery 模式吗？", async () => {
        try {
          const res = await apiJson("/api/devices/control", {
            method: "POST",
            body: JSON.stringify({ action: "reboot-recovery" }),
          });
          showToast(res.message);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    // 获取崩溃日志
    $("btn-fetch-crash").addEventListener("click", () => void triggerFetchCrash());
    $("btn-refetch-crash").addEventListener("click", () => void triggerFetchCrash());
    $("btn-close-crash-modal").addEventListener("click", () => closeModal("modal-crash"));
    $("crash-filter-pkg-only").addEventListener("change", renderCrashReport);
    $("btn-toggle-crash-raw").addEventListener("click", () => {
      state.showCrashRaw = !state.showCrashRaw;
      renderCrashReport();
    });
    $("btn-download-crash").addEventListener("click", () => {
      if (!state.crashReport?.savedPath) {
        showToast("尚未生成崩溃报告。", "warn");
        return;
      }
      window.location.href = "/api/capture/download?kind=crash";
    });

    // 无线连接弹窗
    $("btn-wireless-modal").addEventListener("click", () => openModal("modal-wireless"));
    $("btn-close-wireless-modal").addEventListener("click", () => closeModal("modal-wireless"));
    $("btn-wireless-connect").addEventListener("click", async () => {
      try {
        const res = await apiJson("/api/devices/wireless", {
          method: "POST",
          body: JSON.stringify({
            action: "connect",
            address: $("wireless-address").value.trim(),
          }),
        });
        showToast(res.message);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
    $("btn-wireless-disconnect").addEventListener("click", async () => {
      try {
        const res = await apiJson("/api/devices/wireless", {
          method: "POST",
          body: JSON.stringify({
            action: "disconnect",
            address: $("wireless-address").value.trim(),
          }),
        });
        showToast(res.message);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
    $("btn-wireless-pair").addEventListener("click", async () => {
      try {
        const res = await apiJson("/api/devices/wireless", {
          method: "POST",
          body: JSON.stringify({
            action: "pair",
            address: $("wireless-pair-address").value.trim(),
            code: $("wireless-pair-code").value.trim(),
          }),
        });
        showToast(res.message);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // 截屏弹窗
    $("btn-screenshot").addEventListener("click", () => void openScreenshotModal());
    $("btn-screenshot-refresh").addEventListener("click", () => void openScreenshotModal());
    $("btn-close-screenshot-modal").addEventListener("click", () => closeModal("modal-screenshot"));

    // APK 安装弹窗
    const setApkFile = (file) => {
      state.pendingApkFile = file || null;
      if (file) {
        const mb = (file.size / (1024 * 1024)).toFixed(2);
        $("apk-selected-file").textContent = `已选择：${file.name} (${mb} MB)`;
        $("btn-apk-install-submit").disabled = false;
      } else {
        $("apk-selected-file").textContent = "通过 ADB sync 纯协议推送并覆盖安装（pm install -r）";
        $("btn-apk-install-submit").disabled = true;
      }
    };
    $("btn-install-apk-modal").addEventListener("click", () => openModal("modal-apk"));
    $("btn-close-apk-modal").addEventListener("click", () => closeModal("modal-apk"));
    $("apk-dropzone").addEventListener("click", () => $("apk-file-input").click());
    $("apk-file-input").addEventListener("change", (e) => setApkFile(e.target.files?.[0]));
    $("apk-dropzone").addEventListener("dragover", (e) => {
      e.preventDefault();
      $("apk-dropzone").classList.add("dragover");
    });
    $("apk-dropzone").addEventListener("dragleave", () => {
      $("apk-dropzone").classList.remove("dragover");
    });
    $("apk-dropzone").addEventListener("drop", (e) => {
      e.preventDefault();
      $("apk-dropzone").classList.remove("dragover");
      const file = e.dataTransfer?.files?.[0];
      if (file) setApkFile(file);
    });
    $("btn-apk-install-submit").addEventListener("click", async () => {
      if (!ensureDeviceConnectedForAction() || !state.pendingApkFile) return;
      const btn = $("btn-apk-install-submit");
      btn.disabled = true;
      btn.textContent = "推送安装中...";
      try {
        const file = state.pendingApkFile;
        const resp = await fetch(
          `/api/devices/install-apk?filename=${encodeURIComponent(file.name)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/octet-stream" },
            body: file,
          },
        );
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.error || `安装失败 (${resp.status})`);
        showToast(data.message || "APK 安装成功");
        closeModal("modal-apk");
        setApkFile(null);
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "开始安装";
      }
    });

    // 二次确认弹窗
    const closeConfirm = () => {
      state.confirmCallback = null;
      closeModal("modal-confirm");
    };
    $("btn-confirm-cancel").addEventListener("click", closeConfirm);
    $("btn-confirm-cancel-x").addEventListener("click", closeConfirm);
    $("btn-confirm-ok").addEventListener("click", async () => {
      const cb = state.confirmCallback;
      closeConfirm();
      if (cb) await cb();
    });

    // 底部命令执行台
    $("btn-mode-shell").addEventListener("click", () => setCommandMode("shell"));
    $("btn-mode-adb").addEventListener("click", () => setCommandMode("adb"));
    $("btn-run-command").addEventListener("click", () => void runConsoleCommand());
    $("btn-abort-command").addEventListener("click", async () => {
      try {
        await apiJson("/api/command/abort", { method: "POST" });
      } catch (err) {
        showToast(err.message, "error");
      }
    });
    $("btn-clear-console").addEventListener("click", () => {
      $("console-output").innerHTML =
        '<div class="console-entry-meta">已清空命令输出。</div>';
    });
    $("btn-toggle-console").addEventListener("click", () => {
      const dock = $("command-console");
      const collapsed = dock.classList.toggle("collapsed");
      $("btn-toggle-console").textContent = collapsed ? "展开" : "收起";
    });
    $("command-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void runConsoleCommand();
      } else if (e.key === "ArrowUp") {
        if (state.commandHistory.length > 0 && state.historyIndex < state.commandHistory.length - 1) {
          state.historyIndex++;
          $("command-input").value = state.commandHistory[state.historyIndex];
        }
      } else if (e.key === "ArrowDown") {
        if (state.historyIndex > 0) {
          state.historyIndex--;
          $("command-input").value = state.commandHistory[state.historyIndex];
        } else {
          state.historyIndex = -1;
          $("command-input").value = "";
        }
      }
    });

    document.querySelectorAll("#console-presets .chip-btn").forEach((chip) => {
      chip.addEventListener("click", () => {
        setCommandMode(chip.dataset.mode);
        $("command-input").value = chip.dataset.cmd;
        void runConsoleCommand(chip.dataset.mode, chip.dataset.cmd);
      });
    });

    // 界面显示比例调节（90% ~ 140%，持久化到 localStorage）
    const ZOOM_STEPS = [90, 100, 110, 120, 130, 140];
    const applyUiZoom = (pct, persist = true) => {
      const clamped = ZOOM_STEPS.includes(pct) ? pct : 100;
      state.uiZoom = clamped;
      document.documentElement.style.zoom = `${clamped}%`;
      $("btn-zoom-reset").textContent = `${clamped}%`;
      if (persist) {
        try {
          localStorage.setItem("logcatapult_ui_zoom", String(clamped));
        } catch {
          // 忽略无存储权限环境
        }
      }
      applyResponsiveDrawerMode(false);
    };
    const readSavedZoom = () => {
      try {
        const raw = Number(localStorage.getItem("logcatapult_ui_zoom"));
        return ZOOM_STEPS.includes(raw) ? raw : 100;
      } catch {
        return 100;
      }
    };
    applyUiZoom(readSavedZoom(), false);
    $("btn-zoom-out").addEventListener("click", () => {
      const idx = ZOOM_STEPS.indexOf(state.uiZoom);
      if (idx > 0) applyUiZoom(ZOOM_STEPS[idx - 1]);
    });
    $("btn-zoom-in").addEventListener("click", () => {
      const idx = ZOOM_STEPS.indexOf(state.uiZoom);
      if (idx >= 0 && idx < ZOOM_STEPS.length - 1) applyUiZoom(ZOOM_STEPS[idx + 1]);
    });
    $("btn-zoom-reset").addEventListener("click", () => applyUiZoom(100));

    // 左侧工具栏拖拽调节宽度（280px ~ 560px，兼容鼠标与触控 Pointer Events，持久化到 localStorage）
    try {
      const savedWidth = Number(localStorage.getItem("logcatapult_sidebar_width"));
      if (Number.isFinite(savedWidth) && savedWidth >= 280 && savedWidth <= 560) {
        document.documentElement.style.setProperty("--sidebar-width", `${savedWidth}px`);
      }
    } catch {
      // 忽略无存储权限环境
    }
    const sidebarHandle = $("sidebar-resize-handle");
    if (sidebarHandle) {
      sidebarHandle.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        try {
          sidebarHandle.setPointerCapture(e.pointerId);
        } catch {
          // 忽略不支持指针捕获的浏览器
        }
        const startX = e.clientX;
        const sidebarEl = $("sidebar");
        const startWidth = sidebarEl.getBoundingClientRect().width;
        const zoomFactor = (state.uiZoom || 100) / 100;
        const onMove = (moveEvent) => {
          const delta = (moveEvent.clientX - startX) / zoomFactor;
          const nextWidth = Math.round(Math.min(Math.max(startWidth + delta, 280), 560));
          document.documentElement.style.setProperty("--sidebar-width", `${nextWidth}px`);
        };
        const onUp = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
          try {
            const current = parseInt(
              getComputedStyle(document.documentElement).getPropertyValue("--sidebar-width"),
              10,
            );
            if (Number.isFinite(current) && current >= 280 && current <= 560) {
              localStorage.setItem("logcatapult_sidebar_width", String(current));
            }
          } catch {
            // 忽略无存储权限环境
          }
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      });
    }

    // 底部控制台拖拽调节高度（兼容鼠标与触控 Pointer Events）
    const handle = $("console-resize-handle");
    handle.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      try {
        handle.setPointerCapture(e.pointerId);
      } catch {
        // 忽略不支持指针捕获的浏览器
      }
      const startY = e.clientY;
      const dock = $("command-console");
      const startHeight = dock.getBoundingClientRect().height;
      const zoomFactor = (state.uiZoom || 100) / 100;
      const onMove = (moveEvent) => {
        const delta = (startY - moveEvent.clientY) / zoomFactor;
        const nextHeight = Math.min(Math.max(startHeight + delta, 120), 680);
        dock.classList.remove("collapsed");
        dock.style.height = `${Math.round(nextHeight)}px`;
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    });

    // 监听窗口大小变化，自动切换桌面固定边栏 / 窄屏抽屉遮罩模式（与界面缩放同步）
    window.addEventListener("resize", () => {
      applyResponsiveDrawerMode(false);
      scheduleVirtualRender(true);
    });

    // 按 ESC 关闭顶层弹窗
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        ["modal-confirm", "modal-crash", "modal-wireless", "modal-screenshot", "modal-apk"].forEach(closeModal);
      }
    });
  }

  function connectSse() {
    const es = new EventSource("/api/events");
    let firstState = true;

    es.addEventListener("state", (event) => {
      const snapshot = JSON.parse(event.data);
      applySnapshot(snapshot, firstState);
      firstState = false;
    });

    let pendingIncomingLogs = [];
    let rafFlushId = 0;

    es.addEventListener("logs", (event) => {
      const items = JSON.parse(event.data);
      if (!Array.isArray(items) || items.length === 0) return;
      for (const item of items) {
        pendingIncomingLogs.push(item);
      }
      if (!rafFlushId) {
        rafFlushId = requestAnimationFrame(() => {
          rafFlushId = 0;
          const batch = pendingIncomingLogs;
          pendingIncomingLogs = [];
          appendLogsBatch(batch);
        });
      }
    });

    es.addEventListener("clear-logs", () => {
      if (rafFlushId) {
        cancelAnimationFrame(rafFlushId);
        rafFlushId = 0;
      }
      pendingIncomingLogs = [];
      state.logs = [];
      state.logById.clear();
      state.filteredLogs = [];
      state.virtualStart = -1;
      state.virtualEnd = -1;
      state.virtualTotal = 0;
      state.unseenWhilePaused = 0;
      $("log-tbody").innerHTML = "";
      $("btn-jump-latest").classList.add("hidden");
      updateLogStats();
    });

    let firstV8State = true;
    es.addEventListener("v8_state", (event) => {
      const snapshot = JSON.parse(event.data);
      applyV8State(snapshot, firstV8State);
      firstV8State = false;
    });

    es.addEventListener("v8_events", (event) => {
      const events = JSON.parse(event.data);
      appendV8EventsBatch(events);
    });

    es.addEventListener("v8_clear", () => {
      state.v8Events = [];
      state.v8EventSeqs.clear();
      state.v8ReqMethodMap.clear();
      state.v8FilteredEvents = [];
      state.v8SelectedSeq = null;
      $("v8-tbody").replaceChildren();
      $("v8-detail-drawer").classList.add("hidden");
      updateV8EmptyState();
      syncWorkspaceBackdrop();
    });

    es.onerror = () => {
      const badge = $("adb-status-badge");
      badge.title = "与本地控制台服务 SSE 连接中断，正在自动重连...";
    };
  }

  async function bootstrap() {
    bindEvents();
    applyResponsiveDrawerMode(true);
    renderV8WhitelistPills(null);
    try {
      const snapshot = await apiJson("/api/state");
      applySnapshot(snapshot, true);
    } catch (err) {
      showToast(`初始化失败：${err.message}`, "error");
    }
    try {
      const v8 = await apiJson("/api/v8/state");
      if (v8.state) applyV8State(v8.state, true);
      if (Array.isArray(v8.events) && v8.events.length > 0) {
        state.v8Events = [];
        appendV8EventsBatch(v8.events);
      }
    } catch {
      // 忽略初期无 V8 会话数据
    }
    connectSse();
  }

  void bootstrap();
})();
