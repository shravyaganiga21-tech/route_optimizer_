const exampleNetwork = {
  stages: [["A"], ["B", "C"], ["D"], ["E"]],
  source: "A",
  destination: "E",
  edges: [
    { from: "A", to: "B", cost: 400 },
    { from: "A", to: "C", cost: 200 },
    { from: "B", to: "D", cost: 500 },
    { from: "C", to: "D", cost: 300 },
    { from: "C", to: "E", cost: 800 },
    { from: "D", to: "E", cost: 200 }
  ]
};

const networkInput = document.querySelector("#network-input");
const guidedStagesInput = document.querySelector("#guided-stages");
const guidedSourceSelect = document.querySelector("#guided-source");
const guidedDestinationSelect = document.querySelector("#guided-destination");
const guidedRoutesContainer = document.querySelector("#guided-routes");
const guidedInputPanel = document.querySelector("#guided-network-input");
const advancedJsonPanel = document.querySelector("#advanced-json-input");
const toggleJsonInputButton = document.querySelector("#toggle-json-input");
const calculateButton = document.querySelector("#calculate-button");
const resultBadge = document.querySelector("#result-badge");
const emptyState = document.querySelector("#empty-state");
const errorState = document.querySelector("#error-state");
const resultContent = document.querySelector("#result-content");
const savedSourceSelect = document.querySelector("#saved-source");
const savedDestinationSelect = document.querySelector("#saved-destination");
const savedNetworkButton = document.querySelector("#calculate-saved-network");
const savedNetworkError = document.querySelector("#saved-network-error");
const exportResultButton = document.querySelector("#export-result");
let latestResult = null;
const notifications = [];
let routeComparisonResults = [];
let mapRouteLayers = new Map();
let selectedMapRouteIds = new Set();
let selectedMapLabel = "";
const networkUndoStack = [];
const networkRedoStack = [];

window.routewiseRole = "guest";
window.applyRoleToUI = (role) => {
  window.routewiseRole = role;
  document.querySelectorAll("[data-admin-only]").forEach((control) => {
    control.hidden = role !== "admin";
  });
  updateUndoRedoButtons();
  const activePage = document.querySelector(".nav-link.active")?.dataset.page;
  if (activePage && activePage !== "optimizer") window.setTimeout(() => openPage(activePage), 0);
};

setGuidedNetwork({
  stages: [],
  source: "",
  destination: "",
  edges: []
});

document.querySelector("#load-example").addEventListener("click", () => {
  setGuidedNetwork(exampleNetwork);
  showEmptyState();
});

document.querySelector("#clear-network").addEventListener("click", () => {
  setGuidedNetwork({
    stages: [],
    source: "",
    destination: "",
    edges: []
  });
  networkInput.value = "";
  showEmptyState();
});
document.querySelector("#manage-centers").addEventListener("click", () => openPage("centers"));
document.querySelector("#manage-routes").addEventListener("click", () => openPage("routes"));

guidedStagesInput.addEventListener("input", updateGuidedLocationOptions);
document.querySelector("#add-guided-route").addEventListener("click", () => addGuidedRoute());
document.querySelector("#view-result-on-map").addEventListener("click", () => openPage("map"));
toggleJsonInputButton.addEventListener("click", () => {
  const useJson = advancedJsonPanel.hidden;
  advancedJsonPanel.hidden = !useJson;
  guidedInputPanel.hidden = useJson;
  toggleJsonInputButton.textContent = useJson ? "Use guided form" : "Use JSON editor";
  toggleJsonInputButton.setAttribute("aria-pressed", String(useJson));
});
calculateButton.addEventListener("click", calculateRoute);
savedNetworkButton.addEventListener("click", calculateSavedNetwork);
loadSavedCenterOptions();
exportResultButton.addEventListener("click", exportLatestResult);
document.querySelector("#compare-routes").addEventListener("click", compareSavedRoutes);
document.querySelector("#notification-toggle").addEventListener("click", () => {
  const panel = document.querySelector("#notification-panel");
  panel.hidden = !panel.hidden;
  document.querySelector("#notification-toggle").setAttribute("aria-expanded", String(!panel.hidden));
});
document.querySelector("#clear-notifications").addEventListener("click", () => {
  notifications.length = 0;
  renderNotifications();
});
document.querySelector("#undo-network").addEventListener("click", () => undoNetworkChange());
document.querySelector("#redo-network").addEventListener("click", () => redoNetworkChange());

async function calculateRoute() {
  let request;
  if (advancedJsonPanel.hidden) {
    try {
      request = collectGuidedNetwork();
    } catch (error) {
      showError(error.message);
      return;
    }
  } else {
    try {
      request = JSON.parse(networkInput.value);
    } catch {
      showError("The network input is not valid JSON. Check the commas, quotes and brackets.");
      return;
    }
  }
  if (!request) {
    showError("Enter a network before calculating.");
    return;
  }
  setLoading(true);
  try {
    const response = await fetch("/api/optimizer/calculate", {
      method: "POST",
      headers: await authenticatedHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(request)
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(readApiError(payload, response.status));
    }
    renderResult(payload);
    document.querySelector("#view-result-on-map").hidden = true;
    document.querySelector("#privacy-note").lastChild.textContent =
      " Manual-input calculations are not saved in route history.";
    notify("Route calculation completed.");
  } catch (error) {
    showError(error instanceof TypeError
      ? "Could not reach the backend. Start Spring Boot and open this page at http://localhost:8080."
      : error.message);
  } finally {
    setLoading(false);
  }
}

function setGuidedNetwork(network) {
  networkInput.value = JSON.stringify(network, null, 2);
  guidedStagesInput.value = network.stages.map((stage) => stage.join(", ")).join("\n");
  updateGuidedLocationOptions();
  guidedSourceSelect.value = network.source;
  guidedDestinationSelect.value = network.destination;
  guidedRoutesContainer.replaceChildren();
  network.edges.forEach((edge) => addGuidedRoute(edge));
}

function readGuidedStageOptions() {
  return guidedStagesInput.value
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => line.split(",").map((location) => location.trim()).filter(Boolean))
    .filter((stage) => stage.length > 0);
}

function replaceLocationOptions(select, locations, selectedValue) {
  select.replaceChildren();
  if (!locations.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Enter locations above";
    select.append(option);
    return;
  }
  locations.forEach((location) => {
    const option = document.createElement("option");
    option.value = location;
    option.textContent = location;
    select.append(option);
  });
  select.value = locations.includes(selectedValue) ? selectedValue : locations[0];
}

function updateGuidedLocationOptions() {
  const stages = readGuidedStageOptions();
  const locations = [...new Set(stages.flat())];
  replaceLocationOptions(guidedSourceSelect, stages[0] || [], guidedSourceSelect.value);
  replaceLocationOptions(guidedDestinationSelect, stages[stages.length - 1] || [], guidedDestinationSelect.value);
  guidedRoutesContainer.querySelectorAll("select.guided-edge-from, select.guided-edge-to").forEach((select) => {
    replaceLocationOptions(select, locations, select.value);
  });
}

function addGuidedRoute(edge = {}) {
  const row = document.createElement("div");
  row.className = "guided-edge-row";
  const stages = readGuidedStageOptions();
  const locations = [...new Set(stages.flat())];
  const fromLocation = edge.from || stages[0]?.[0] || locations[0] || "";
  const fromStage = stages.findIndex((stage) => stage.includes(fromLocation));
  const validDestinations = fromStage < 0 ? locations : stages.slice(fromStage + 1).flat();
  const toLocation = edge.to || validDestinations[0] || "";
  const fromField = createGuidedSelect("From", locations, fromLocation);
  const from = fromField.querySelector("select");
  from.classList.add("guided-edge-from");
  const toField = createGuidedSelect("To", locations, toLocation);
  const to = toField.querySelector("select");
  to.classList.add("guided-edge-to");

  const costLabel = document.createElement("label");
  costLabel.className = "guided-edge-field";
  const costCaption = document.createElement("span");
  costCaption.textContent = "Cost";
  const cost = document.createElement("input");
  cost.type = "number";
  cost.min = "0";
  cost.step = "any";
  cost.required = true;
  cost.placeholder = "Enter cost";
  cost.value = edge.cost == null ? "" : String(edge.cost);
  cost.className = "form-input guided-edge-cost";
  costLabel.append(costCaption, cost);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "guided-edge-remove";
  remove.setAttribute("aria-label", "Remove route");
  remove.textContent = "×";
  remove.addEventListener("click", () => row.remove());
  row.append(fromField, toField, costLabel, remove);
  guidedRoutesContainer.append(row);
}

function createGuidedSelect(label, locations, selectedValue) {
  const wrapper = document.createElement("label");
  wrapper.className = "guided-edge-field";
  const caption = document.createElement("span");
  caption.textContent = label;
  const select = document.createElement("select");
  select.className = "form-input";
  replaceLocationOptions(select, locations, selectedValue);
  wrapper.append(caption, select);
  return wrapper;
}

function collectGuidedNetwork() {
  const lines = guidedStagesInput.value.split(/\r?\n/).filter((line) => line.trim());
  const stages = lines.map((line) => line.split(",").map((location) => location.trim()).filter(Boolean));
  if (stages.length < 2) throw new Error("Enter at least two stages, one stage per line.");
  if (stages.some((stage) => !stage.length)) {
    throw new Error("Each stage must contain at least one location. Separate locations with commas.");
  }
  const locations = stages.flat();
  if (new Set(locations).size !== locations.length) {
    throw new Error("Each location name must appear in only one stage.");
  }

  const source = guidedSourceSelect.value;
  const destination = guidedDestinationSelect.value;
  if (!stages[0].includes(source)) throw new Error("Choose a starting location from the first stage.");
  if (!stages[stages.length - 1].includes(destination)) {
    throw new Error("Choose a destination from the final stage.");
  }

  const stageByLocation = new Map();
  stages.forEach((stage, stageIndex) => {
    stage.forEach((location) => stageByLocation.set(location, stageIndex));
  });
  const rows = [...guidedRoutesContainer.querySelectorAll(".guided-edge-row")];
  if (!rows.length) throw new Error("Add at least one route and its cost.");
  const edges = rows.map((row) => {
    const from = row.querySelector("select.guided-edge-from").value;
    const to = row.querySelector("select.guided-edge-to").value;
    const costValue = row.querySelector(".guided-edge-cost").value;
    const cost = Number(costValue);
    if (!from || !to) throw new Error("Choose a starting and ending location for every route.");
    if (stageByLocation.get(to) <= stageByLocation.get(from)) {
      throw new Error(`Route ${from} → ${to} must point to a later stage.`);
    }
    if (costValue === "" || !Number.isFinite(cost) || cost < 0) {
      throw new Error("Route costs must be zero or a positive number.");
    }
    return { from, to, cost };
  });
  return { stages, source, destination, edges };
}

async function loadSavedCenterOptions() {
  try {
    const selectedSourceId = savedSourceSelect.value;
    const selectedDestinationId = savedDestinationSelect.value;
    const centers = await apiJson("/api/centers");
    const orderedCenters = [...centers].sort((a, b) => a.stage - b.stage || a.name.localeCompare(b.name));
    const firstStage = orderedCenters[0]?.stage;
    const finalStage = orderedCenters[orderedCenters.length - 1]?.stage;
    const sourceCenters = orderedCenters.filter((center) => center.stage === firstStage);
    const destinationCenters = orderedCenters.filter((center) => center.stage === finalStage);
    for (const [select, stageCenters] of [
      [savedSourceSelect, sourceCenters],
      [savedDestinationSelect, destinationCenters]
    ]) {
      select.replaceChildren(...stageCenters.map((center) => {
        const option = document.createElement("option");
        option.value = center.id;
        option.textContent = `${center.name} — ${center.city} (Stage ${center.stage})`;
        return option;
      }));
    }
    savedSourceSelect.value = sourceCenters.some((center) => center.id === selectedSourceId)
      ? selectedSourceId
      : sourceCenters[0]?.id || "";
    savedDestinationSelect.value = destinationCenters.some((center) => center.id === selectedDestinationId)
      ? selectedDestinationId
      : destinationCenters[0]?.id || "";
    const hasCenters = orderedCenters.length > 0;
    document.querySelector("#compare-routes").disabled = !hasCenters;
    const hasMultipleStages = firstStage !== undefined && firstStage !== finalStage;
    savedNetworkButton.disabled = !hasMultipleStages;
    if (!hasMultipleStages) {
      savedNetworkError.textContent = hasCenters
        ? "Add centers in at least two stages before optimizing the managed network."
        : "No saved centers yet. Add centers, then add transportation connections, or enter a manual network below.";
      savedNetworkError.hidden = false;
    } else {
      savedNetworkError.hidden = true;
    }
  } catch (error) {
    savedNetworkButton.disabled = true;
    savedNetworkError.textContent = `Could not load saved centers: ${error.message}`;
    savedNetworkError.hidden = false;
  }
}

async function calculateSavedNetwork() {
  savedNetworkButton.disabled = true;
  savedNetworkError.hidden = true;
  savedNetworkButton.textContent = "Optimizing saved network...";
  try {
    const [result, centers, routes] = await Promise.all([
      apiJson("/api/optimizer/calculate-from-network", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceCenterId: savedSourceSelect.value,
          destinationCenterId: savedDestinationSelect.value
        })
      }),
      apiJson("/api/centers"),
      apiJson("/api/routes")
    ]);
    const path = result.optimalPath || result.route || [];
    selectedMapRouteIds = new Set(path.slice(0, -1).map((sourceId, index) => {
      const route = routes.find((item) =>
        item.sourceCenterId === sourceId && item.destinationCenterId === path[index + 1]
      );
      return route?.id;
    }).filter(Boolean));
    selectedMapLabel = `${path.map((id) => centerName(centers, id)).join(" → ")} · ${formatCost(result.minimumCost)}`;
    renderResult(result, new Map(centers.map((center) => [center.id, center.name])));
    resultBadge.textContent = "Saved network optimized";
    document.querySelector("#view-result-on-map").hidden = selectedMapRouteIds.size === 0;
    document.querySelector(".privacy-note").textContent =
      "This calculation used the managed centers and connections and was added to route history.";
    notify("Saved network optimized and added to history.");
  } catch (error) {
    showError(error.message);
  } finally {
    savedNetworkButton.disabled = false;
    savedNetworkButton.textContent = "Optimize saved network";
  }
}

async function compareSavedRoutes() {
  const compareButton = document.querySelector("#compare-routes");
  const panel = document.querySelector("#route-comparison");
  compareButton.disabled = true;
  compareButton.textContent = "Comparing routes...";
  try {
    const { centers, routes } = await loadNetworkData();
    const sourceId = savedSourceSelect.value;
    const destinationId = savedDestinationSelect.value;
    routeComparisonResults = findBestRoutes(centers, routes, sourceId, destinationId, 5);
    panel.hidden = false;
    if (!routeComparisonResults.length) {
      panel.textContent = "No valid routes connect the selected centers.";
      return;
    }
    panel.innerHTML = `<p class="comparison-heading">Best ${routeComparisonResults.length} valid routes</p>
      <ol class="comparison-list">${routeComparisonResults.map((item, index) => `
        <li>
          <div><strong>${formatCost(item.cost)}</strong><span>${item.path.map((id) => escapeHtml(centerName(centers, id))).join(" → ")}</span></div>
          <button class="text-button show-comparison-map" data-index="${index}" type="button">View on map</button>
        </li>`).join("")}</ol>`;
    panel.querySelectorAll(".show-comparison-map").forEach((button) => {
      button.addEventListener("click", () => {
        const selected = routeComparisonResults[Number(button.dataset.index)];
        selectedMapRouteIds = new Set(selected.edgeIds);
        selectedMapLabel = `${selected.path.map((id) => centerName(centers, id)).join(" → ")} · ${formatCost(selected.cost)}`;
        openPage("map");
      });
    });
  } catch (error) {
    panel.hidden = false;
    panel.textContent = error.message;
  } finally {
    compareButton.disabled = false;
    compareButton.textContent = "Compare alternative routes";
  }
}

function findBestRoutes(centers, routes, sourceId, destinationId, limit) {
  const centerById = new Map(centers.map((center) => [center.id, center]));
  const source = centerById.get(sourceId);
  const destination = centerById.get(destinationId);
  if (!source || !destination || source.stage >= destination.stage) return [];

  const outgoing = new Map();
  routes.forEach((route) => {
    const from = centerById.get(route.sourceCenterId);
    const to = centerById.get(route.destinationCenterId);
    if (!from || !to || to.stage <= from.stage || to.stage > destination.stage) return;
    const edges = outgoing.get(from.id) || [];
    edges.push(route);
    outgoing.set(from.id, edges);
  });

  const candidates = new Map([[destinationId, [{ cost: 0, path: [destinationId], edgeIds: [] }]]]);
  [...centers].sort((a, b) => b.stage - a.stage).forEach((center) => {
    if (center.id === destinationId) return;
    const paths = [];
    (outgoing.get(center.id) || []).forEach((edge) => {
      (candidates.get(edge.destinationCenterId) || []).forEach((suffix) => {
        paths.push({
          cost: Number(edge.cost) + suffix.cost,
          path: [center.id, ...suffix.path],
          edgeIds: [edge.id, ...suffix.edgeIds]
        });
      });
    });
    paths.sort((a, b) => a.cost - b.cost || a.path.join("\0").localeCompare(b.path.join("\0")));
    candidates.set(center.id, paths.slice(0, limit));
  });
  return candidates.get(sourceId) || [];
}

function readApiError(payload, status) {
  if (payload && typeof payload === "object") {
    if (typeof payload.error === "string") return payload.error;
    if (typeof payload.detail === "string") return payload.detail;
    if (typeof payload.message === "string") return payload.message;
    if (typeof payload.title === "string") return payload.title;
  }
  return `The backend returned an error (HTTP ${status}). Check the network stages and route definitions.`;
}

function renderResult(result, centerNames = new Map()) {
  latestResult = result;
  exportResultButton.disabled = false;
  emptyState.hidden = true;
  errorState.hidden = true;
  resultContent.hidden = false;
  resultBadge.textContent = "Calculation complete";
  resultBadge.classList.add("complete");

  document.querySelector("#minimum-cost").textContent = formatCost(result.minimumCost);
  document.querySelector("#algorithm-name").textContent = result.algorithmName || "";
  document.querySelector("#edge-count").textContent =
    `${result.edgesTraversed} ${result.edgesTraversed === 1 ? "route" : "routes"}`;
  document.querySelector("#execution-time").textContent =
    `${formatDuration(result.executionTimeNanos)} execution`;

  const routePath = document.querySelector("#route-path");
  routePath.replaceChildren();
  const route = result.route || result.optimalPath || [];
  route.forEach((location, index) => {
    if (index > 0) {
      const arrow = document.createElement("span");
      arrow.className = "route-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";
      routePath.append(arrow);
    }

    const chip = document.createElement("span");
    chip.className = `route-node${index === 0 || index === route.length - 1 ? " endpoint" : ""}`;
    chip.textContent = centerNames.get(location) || location;
    routePath.append(chip);
  });

  const tableBody = document.querySelector("#dp-table-body");
  tableBody.replaceChildren();
  (result.dpTable || []).forEach((row) => {
    const tableRow = document.createElement("tr");
    appendCell(tableRow, String(row.stage + 1));
    appendCell(tableRow, centerNames.get(row.vertex) || row.vertex);
    appendCell(tableRow, row.minimumRemainingCost == null ? "Unreachable" : formatCost(row.minimumRemainingCost));
    appendCell(tableRow, centerNames.get(row.bestNextVertex) || row.bestNextVertex || "—");
    tableBody.append(tableRow);
  });
}

function exportLatestResult() {
  if (!latestResult) return;
  const route = latestResult.route || latestResult.optimalPath || [];
  downloadCsv("route-optimization.csv", [
    ["Calculation ID", "Source", "Destination", "Minimum cost", "Edges traversed", "Route", "Calculated at"],
    [
      latestResult.id || "",
      latestResult.source || latestResult.sourceCenterId || route[0] || "",
      latestResult.destination || latestResult.destinationCenterId || route[route.length - 1] || "",
      latestResult.minimumCost,
      latestResult.edgesTraversed,
      route.join(" -> "),
      latestResult.calculatedAt || new Date().toISOString()
    ]
  ]);
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function appendCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value;
  row.append(cell);
}

function formatCost(value) {
  if (value == null) return "—";
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Number(value));
}

function formatDuration(nanoseconds) {
  if (nanoseconds == null) return "—";
  const microseconds = Number(nanoseconds) / 1000;
  return microseconds < 1000
    ? `${microseconds.toFixed(1)} µs`
    : `${(microseconds / 1000).toFixed(2)} ms`;
}

function showError(message) {
  emptyState.hidden = true;
  resultContent.hidden = true;
  errorState.textContent = message;
  errorState.hidden = false;
  resultBadge.textContent = "Needs attention";
  resultBadge.classList.remove("complete");
}

function showEmptyState() {
  emptyState.hidden = false;
  errorState.hidden = true;
  resultContent.hidden = true;
  resultBadge.textContent = "Awaiting calculation";
  resultBadge.classList.remove("complete");
}

function setLoading(isLoading) {
  calculateButton.disabled = isLoading;
  calculateButton.querySelector("span:last-child").textContent =
    isLoading ? "Calculating..." : "Calculate optimal route";
}

const pageView = document.querySelector("#page-view");
const workspaceGrid = document.querySelector(".workspace-grid");
const notice = document.querySelector(".notice");
const pageHeading = document.querySelector(".page-heading");

document.querySelectorAll("[data-page]").forEach((button) => {
  button.addEventListener("click", () => openPage(button.dataset.page));
});

const globalSearch = document.querySelector("#global-search");
globalSearch?.addEventListener("input", () => {
  const query = globalSearch.value.trim().toLowerCase();
  if (!query) return;
  const pages = {
    dashboard: ["dashboard", "overview", "kpi", "analytics"],
    centers: ["center", "warehouse", "distribution"],
    routes: ["route", "transport", "connection", "network"],
    map: ["map", "leaflet", "location", "geographic"],
    optimizer: ["optimizer", "calculation", "dynamic programming", "cost"],
    visualization: ["visualization", "graph", "cytoscape", "dp", "animation"],
    analytics: ["analytics", "chart", "trend", "statistics"],
    history: ["history", "calculation", "previous"]
  };
  const match = Object.entries(pages).find(([, terms]) => terms.some((term) => term.includes(query) || query.includes(term)));
  if (match) document.querySelector(`[data-page="${match[0]}"]`)?.classList.add("search-match");
});

async function openPage(page) {
  document.querySelectorAll("[data-page]").forEach((button) => {
    const active = button.dataset.page === page;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  const isOptimizer = page === "optimizer";
  workspaceGrid.hidden = !isOptimizer;
  notice.hidden = !isOptimizer;
  pageHeading.hidden = false;
  pageView.hidden = isOptimizer;

  if (isOptimizer) {
    document.querySelector(".breadcrumbs").innerHTML = "Workspace <span>/</span> Route optimizer";
    document.querySelector(".page-heading h1").textContent = "Find your lowest-cost route";
    document.querySelector(".subtitle").textContent =
      "Run the dynamic programming optimizer on a staged distribution network.";
    await loadSavedCenterOptions();
    return;
  }

  pageView.replaceChildren();
  if (page === "dashboard") await renderDashboard();
  if (page === "centers") await renderCenters();
  if (page === "routes") await renderRoutes();
  if (page === "map") await renderMap();
  if (page === "visualization") await renderVisualization();
  if (page === "analytics") await renderAnalytics();
  if (page === "history") await renderHistory();
  if (page === "settings") await renderSettings();
}

function setPageHeading(title, subtitle, label) {
  document.querySelector(".breadcrumbs").innerHTML =
    `Workspace <span>/</span> ${title}`;
  document.querySelector(".page-heading h1").textContent = title;
  document.querySelector(".subtitle").textContent = subtitle;
  document.querySelector(".page-heading .eyebrow").textContent = label;
}

async function apiJson(url, options) {
  options = options ? { ...options } : {};
  options.headers = await authenticatedHeaders(options.headers || {});
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(readApiError(payload, response.status));
  return payload;
}

function canManageNetwork() {
  return window.routewiseRole === "admin";
}

function updateUndoRedoButtons() {
  const undo = document.querySelector("#undo-network");
  const redo = document.querySelector("#redo-network");
  if (!undo || !redo) return;
  undo.disabled = networkUndoStack.length === 0;
  redo.disabled = networkRedoStack.length === 0;
}

function networkPayload(entity, record) {
  if (!record) return null;
  if (entity === "center") {
    const { name, city, type, latitude, longitude, stage, capacity, status, description } = record;
    return { name, city, type, latitude, longitude, stage, capacity, status, description };
  }
  const { sourceCenterId, destinationCenterId, cost, estimatedTravelTimeMinutes, transportationType, notes, departureTime, operatingDays } = record;
  return { sourceCenterId, destinationCenterId, cost, estimatedTravelTimeMinutes, transportationType, notes, departureTime, operatingDays };
}

function recordNetworkChange(entity, id, before, after) {
  if (!canManageNetwork()) return;
  networkUndoStack.push({
    entity,
    id,
    before: networkPayload(entity, before),
    after: networkPayload(entity, after)
  });
  if (networkUndoStack.length > 30) networkUndoStack.shift();
  networkRedoStack.length = 0;
  updateUndoRedoButtons();
}

async function undoNetworkChange() {
  await moveNetworkChange(networkUndoStack, networkRedoStack, true);
}

async function redoNetworkChange() {
  await moveNetworkChange(networkRedoStack, networkUndoStack, false);
}

async function moveNetworkChange(sourceStack, destinationStack, undo) {
  if (!canManageNetwork() || !sourceStack.length) return;
  const change = sourceStack[sourceStack.length - 1];
  const current = undo ? change.after : change.before;
  const target = undo ? change.before : change.after;
  const path = `/api/${change.entity === "center" ? "centers" : "routes"}/${encodeURIComponent(change.id)}`;
  try {
    if (target === null) {
      await apiJson(path, { method: "DELETE" });
    } else {
      await apiJson(current === null ? `${path}/restore` : path, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(target)
      });
    }
    sourceStack.pop();
    destinationStack.push(change);
    updateUndoRedoButtons();
    notify(undo ? "Network change undone." : "Network change redone.");
    const activePage = document.querySelector(".nav-link.active")?.dataset.page;
    if (activePage && activePage !== "optimizer") await openPage(activePage);
  } catch (error) {
    notify(error.message, "error");
  }
}

async function loadNetworkData() {
  const [centers, routes] = await Promise.all([
    apiJson("/api/centers"),
    apiJson("/api/routes")
  ]);
  return { centers, routes };
}

async function renderDashboard() {
  setPageHeading("Dashboard", "Live overview of the delivery network.", "LOGISTICS OVERVIEW");
  try {
    const { centers, routes } = await loadNetworkData();
    const history = await apiJson("/api/history");
    const costs = history.map((item) => Number(item.minimumCost)).filter(Number.isFinite);
    const averageCost = costs.length ? costs.reduce((sum, cost) => sum + cost, 0) / costs.length : 0;
    const lowestCost = costs.length ? Math.min(...costs) : 0;
    const diagnostics = analyzeNetwork(centers, routes);
    pageView.innerHTML = `
      <div class="metric-grid">
        ${metricCard("Distribution centers", centers.length, "Active network nodes")}
        ${metricCard("Transportation routes", routes.length, "Directed connections")}
        ${metricCard("Optimizations", history.length, "Saved calculations")}
        ${metricCard("Average transportation cost", formatCost(averageCost), "From route history")}
        ${metricCard("Lowest recorded cost", formatCost(lowestCost), "From route history")}
        ${metricCard(
          "Network status",
          diagnostics.issues.length ? "Review" : routes.length ? "Connected" : "Empty",
          diagnostics.issues.length ? "Resolve listed warnings" : "Current workspace"
        )}
      </div>
      <div class="dashboard-detail-grid">
        <section class="card">
          <div class="card-heading"><div><p class="eyebrow">RECENT CALCULATIONS</p><h2>Latest optimization results</h2></div></div>
          ${history.length
            ? `<div class="table-scroll"><table><thead><tr><th>Route</th><th>Cost</th><th>Calculated</th></tr></thead><tbody>${[...history].sort((a, b) => new Date(b.calculatedAt) - new Date(a.calculatedAt)).slice(0, 5).map((item) => `<tr><td>${escapeHtml((item.optimalPath || []).join(" → "))}</td><td>${formatCost(item.minimumCost)}</td><td>${escapeHtml(item.calculatedAt ? new Date(item.calculatedAt).toLocaleString() : "—")}</td></tr>`).join("")}</tbody></table></div>`
            : '<p class="inline-empty">No route calculations are recorded yet.</p>'}
        </section>
        <section class="card">
          <div class="card-heading"><div><p class="eyebrow">RECENT CENTERS</p><h2>Recently available locations</h2></div></div>
          ${centers.length
            ? `<ul class="recent-center-list">${[...centers].sort((a, b) => a.stage - b.stage || a.name.localeCompare(b.name)).slice(0, 5).map((center) => `<li><strong>${escapeHtml(center.name)}</strong><span>${escapeHtml(center.city)} · Stage ${center.stage}</span></li>`).join("")}</ul>`
            : '<p class="inline-empty">No distribution centers are configured.</p>'}
        </section>
      </div>
      <section class="card"><div class="card-heading"><div><p class="eyebrow">QUICK ACTIONS</p><h2>Workspace actions</h2></div></div>
        <div class="action-grid">
          <button class="secondary-button" data-open-page="optimizer">Run optimizer</button>
          <button class="secondary-button" data-open-page="centers">Manage centers</button>
          <button class="secondary-button" data-open-page="routes">Manage routes</button>
          <button class="secondary-button" data-open-page="history">View history</button>
        </div>
      </section>
      <section class="card network-health-card">
        <div class="card-heading"><div><p class="eyebrow">NETWORK HEALTH</p><h2>${diagnostics.issues.length ? "Review recommended" : "Network checks passed"}</h2></div>
          <span class="result-badge ${diagnostics.issues.length ? "" : "complete"}">${diagnostics.issues.length ? `${diagnostics.issues.length} warning${diagnostics.issues.length === 1 ? "" : "s"}` : "Healthy"}</span>
        </div>
        ${diagnostics.issues.length
          ? `<ul class="health-issues">${diagnostics.issues.map((issue) => `<li>${escapeHtml(issue)}</li>`).join("")}</ul>`
          : '<p class="card-description">All centers are reachable from the first stage and can reach the final stage. No invalid or duplicate connections were found.</p>'}
      </section>`;
    bindPageActions();
  } catch (error) {
    pageView.innerHTML = `<section class="error-state">${escapeHtml(error.message)}</section>`;
  }
}

function metricCard(label, value, detail) {
  return `<article class="metric-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong><small>${escapeHtml(detail)}</small></article>`;
}

function analyzeNetwork(centers, routes) {
  const issues = [];
  if (!centers.length) return { issues: ["No distribution centers are configured."] };
  const centerById = new Map(centers.map((center) => [center.id, center]));
  const stages = centers.map((center) => center.stage);
  const firstStage = Math.min(...stages);
  const finalStage = Math.max(...stages);
  if (firstStage === finalStage) issues.push("Add centers in at least two stages to create a route network.");
  const starts = centers.filter((center) => center.stage === firstStage);
  const ends = centers.filter((center) => center.stage === finalStage);
  const forward = new Map(centers.map((center) => [center.id, []]));
  const reverse = new Map(centers.map((center) => [center.id, []]));
  const seenEdges = new Set();
  routes.forEach((route) => {
    const source = centerById.get(route.sourceCenterId);
    const destination = centerById.get(route.destinationCenterId);
    if (!source || !destination) {
      issues.push(`Route ${route.id} refers to a missing center.`);
      return;
    }
    const edgeKey = `${route.sourceCenterId}\0${route.destinationCenterId}`;
    if (seenEdges.has(edgeKey)) issues.push(`Duplicate connection: ${route.sourceCenterId} → ${route.destinationCenterId}.`);
    seenEdges.add(edgeKey);
    if (source.stage >= destination.stage) {
      issues.push(`Route ${route.id} does not advance to a later stage.`);
      return;
    }
    forward.get(source.id).push(destination.id);
    reverse.get(destination.id).push(source.id);
  });
  const reachable = (seeds, adjacency) => {
    const visited = new Set(seeds.map((center) => center.id));
    const queue = [...visited];
    while (queue.length) {
      (adjacency.get(queue.shift()) || []).forEach((neighbor) => {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      });
    }
    return visited;
  };
  const fromStart = reachable(starts, forward);
  const toEnd = reachable(ends, reverse);
  centers.forEach((center) => {
    if (!fromStart.has(center.id)) issues.push(`${center.name} is unreachable from the first stage.`);
    if (!toEnd.has(center.id)) issues.push(`${center.name} cannot reach the final stage.`);
  });
  return { issues: [...new Set(issues)] };
}

function bindPageActions() {
  pageView.querySelectorAll("[data-open-page]").forEach((button) => {
    button.addEventListener("click", () => openPage(button.dataset.openPage));
  });
}

async function renderCenters() {
  setPageHeading("Distribution Centers", "Create and manage network locations.", "NETWORK NODES");
  try {
    const { centers } = await loadNetworkData();
    pageView.innerHTML = `
      <section class="card">
        <div class="card-heading"><div><p class="eyebrow">CENTER DIRECTORY</p><h2>${centers.length} distribution centers</h2></div>
          ${canManageNetwork() ? `<div class="table-actions">
            <button id="import-centers" class="secondary-button compact-button" type="button">Import CSV</button>
            <button id="new-center" class="primary-button compact-button" type="button">Add center</button>
          </div>` : `<span class="result-badge">Viewer access</span>`}</div>
        <div class="history-filters">
          <label class="field-label" for="center-search">Search
            <input id="center-search" class="form-input" type="search" placeholder="Name or center ID">
          </label>
          <label class="field-label" for="center-city">City
            <select id="center-city" class="form-input"><option value="">All cities</option>${[...new Set(centers.map((center) => center.city))].sort().map((city) => `<option value="${escapeHtml(city)}">${escapeHtml(city)}</option>`).join("")}</select>
          </label>
          <label class="field-label" for="center-stage">Stage
            <select id="center-stage" class="form-input"><option value="">All stages</option>${[...new Set(centers.map((center) => center.stage))].sort((a, b) => a - b).map((stage) => `<option value="${stage}">${stage}</option>`).join("")}</select>
          </label>
          <label class="field-label" for="center-type">Type
            <select id="center-type" class="form-input"><option value="">All types</option>${[...new Set(centers.map((center) => center.type))].sort().map((type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join("")}</select>
          </label>
          <label class="field-label" for="center-status">Status
            <select id="center-status" class="form-input"><option value="">All statuses</option>${[...new Set(centers.map((center) => center.status))].sort().map((status) => `<option value="${escapeHtml(status)}">${escapeHtml(status)}</option>`).join("")}</select>
          </label>
        </div>
        <div class="table-scroll"><table><thead><tr><th>ID</th><th>Name</th><th>City</th><th>Stage</th><th>Status</th><th>Capacity</th><th></th></tr></thead>
       <tbody id="center-rows">${centers.map((center) => `<tr data-center-row data-id="${escapeHtml(center.id)}" data-name="${escapeHtml(center.name)}" data-city="${escapeHtml(center.city)}" data-stage="${center.stage}" data-type="${escapeHtml(center.type)}" data-status="${escapeHtml(center.status)}"><td>${escapeHtml(center.id)}</td><td>${escapeHtml(center.name)}</td><td>${escapeHtml(center.city)}</td><td>${center.stage}</td><td>${escapeHtml(center.status)}</td><td>${center.capacity}</td><td>${canManageNetwork() ? `<button class="text-button edit-center" data-id="${escapeHtml(center.id)}" type="button">Edit</button> <button class="text-button delete-center" data-id="${escapeHtml(center.id)}" type="button">Delete</button>` : ""}</td></tr>`).join("")}</tbody></table></div>
      </section>`;
    const applyCenterFilters = () => {
      const search = document.querySelector("#center-search").value.trim().toLowerCase();
      const city = document.querySelector("#center-city").value;
      const stage = document.querySelector("#center-stage").value;
      const type = document.querySelector("#center-type").value;
      const status = document.querySelector("#center-status").value;
      pageView.querySelectorAll("[data-center-row]").forEach((row) => {
        row.hidden = Boolean(
          (search && !`${row.dataset.id} ${row.dataset.name}`.toLowerCase().includes(search))
          || (city && row.dataset.city !== city)
          || (stage && row.dataset.stage !== stage)
          || (type && row.dataset.type !== type)
          || (status && row.dataset.status !== status)
        );
      });
    };
    ["center-search", "center-city", "center-stage", "center-type", "center-status"].forEach((id) => {
      document.querySelector(`#${id}`).addEventListener(id === "center-search" ? "input" : "change", applyCenterFilters);
    });
    document.querySelector("#new-center")?.addEventListener("click", () => showCenterDialog());
    document.querySelector("#import-centers")?.addEventListener("click", () => openCsvImportDialog("centers"));
    pageView.querySelectorAll(".edit-center").forEach((button) => {
      button.addEventListener("click", () => {
       const center = centers.find((item) => item.id === button.dataset.id);
       if (center) showCenterDialog(center);
      });
    });
    pageView.querySelectorAll(".delete-center").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!confirm("Delete this distribution center?")) return;
       try {
         const center = centers.find((item) => item.id === button.dataset.id);
         await apiJson(`/api/centers/${encodeURIComponent(button.dataset.id)}`, { method: "DELETE" });
         if (center) recordNetworkChange("center", center.id, center, null);
         notify("Distribution center deleted.");
         await renderCenters();
       } catch (error) {
         notify(error.message, "error");
       }
      });
    });
  } catch (error) {
    pageView.innerHTML = `<section class="error-state">${escapeHtml(error.message)}</section>`;
  }
}

function showCenterDialog(center = null) {
  const isEditing = Boolean(center);
  showEntityForm({
    title: isEditing ? "Edit distribution center" : "Add distribution center",
    fields: [
      { name: "name", label: "Center name", required: true, value: center?.name || "" },
      { name: "city", label: "City", required: true, value: center?.city || "" },
      { name: "type", label: "Center type", type: "select", required: true, value: center?.type || "Main Warehouse", options: [
        ["Main Warehouse", "Main Warehouse"],
        ["Regional Distribution Center", "Regional Distribution Center"],
        ["Local Warehouse", "Local Warehouse"],
        ["Fulfillment Center", "Fulfillment Center"],
        ["Destination Center", "Destination Center"]
      ] },
      { name: "stage", label: "Stage", type: "number", min: 1, step: 1, required: true, value: center?.stage ?? 1 },
      { name: "latitude", label: "Latitude", type: "number", min: -90, max: 90, step: "any", required: true, value: center?.latitude ?? "" },
      { name: "longitude", label: "Longitude", type: "number", min: -180, max: 180, step: "any", required: true, value: center?.longitude ?? "" },
      { name: "capacity", label: "Capacity", type: "number", min: 0, step: 1, required: true, value: center?.capacity ?? 0 },
      { name: "status", label: "Operational status", type: "select", required: true, value: center?.status || "Active", options: [
        ["Active", "Active"],
        ["Inactive", "Inactive"],
        ["Maintenance", "Maintenance"]
      ] },
      { name: "description", label: "Description", type: "textarea", value: center?.description || "" }
    ],
    onSubmit: async (values) => {
      ["stage", "latitude", "longitude", "capacity"].forEach((key) => { values[key] = Number(values[key]); });
      const saved = await apiJson(isEditing ? `/api/centers/${encodeURIComponent(center.id)}` : "/api/centers", {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      recordNetworkChange("center", saved.id, isEditing ? center : null, saved);
      notify(isEditing ? "Distribution center updated." : "Distribution center added.");
      await renderCenters();
    }
  });
}

async function renderRoutes() {
  setPageHeading("Transportation Network", "Manage directed transportation connections.", "CONNECTIONS");
  try {
    const { centers, routes } = await loadNetworkData();
    pageView.innerHTML = `
      <section class="card">
        <div class="card-heading"><div><p class="eyebrow">DIRECTED ROUTES</p><h2>${routes.length} transportation connections</h2></div>
          ${canManageNetwork() ? `<div class="table-actions">
            <button id="import-routes" class="secondary-button compact-button" type="button">Import CSV</button>
            <button id="new-route" class="primary-button compact-button" type="button">Add route</button>
          </div>` : `<span class="result-badge">Viewer access</span>`}</div>
        <div class="history-filters">
          <label class="field-label" for="route-search">Search
            <input id="route-search" class="form-input" type="search" placeholder="Route ID or center name">
          </label>
          <label class="field-label" for="route-source">Source
            <select id="route-source" class="form-input"><option value="">All sources</option>${[...centers].sort((a, b) => a.name.localeCompare(b.name)).map((center) => `<option value="${escapeHtml(center.id)}">${escapeHtml(center.name)}</option>`).join("")}</select>
          </label>
          <label class="field-label" for="route-destination">Destination
            <select id="route-destination" class="form-input"><option value="">All destinations</option>${[...centers].sort((a, b) => a.name.localeCompare(b.name)).map((center) => `<option value="${escapeHtml(center.id)}">${escapeHtml(center.name)}</option>`).join("")}</select>
          </label>
          <label class="field-label" for="route-type">Type
            <select id="route-type" class="form-input"><option value="">All types</option>${[...new Set(routes.map((route) => route.transportationType || "Truck"))].sort().map((type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join("")}</select>
          </label>
          <label class="field-label" for="route-sort">Sort
            <select id="route-sort" class="form-input"><option value="cost-asc">Cost: low to high</option><option value="cost-desc">Cost: high to low</option><option value="id">Route ID</option></select>
          </label>
        </div>
        <div class="table-scroll"><table><thead><tr><th>ID</th><th>Source</th><th>Destination</th><th>Cost</th><th>Type</th><th>Schedule</th><th></th></tr></thead>
       <tbody id="route-rows">${routes.map((route) => `<tr data-route-row data-id="${escapeHtml(route.id)}" data-source="${escapeHtml(route.sourceCenterId)}" data-destination="${escapeHtml(route.destinationCenterId)}" data-type="${escapeHtml(route.transportationType || "Truck")}" data-cost="${Number(route.cost)}"><td>${escapeHtml(route.id)}</td><td>${escapeHtml(centerName(centers, route.sourceCenterId))}</td><td>${escapeHtml(centerName(centers, route.destinationCenterId))}</td><td>${formatCost(route.cost)}</td><td>${escapeHtml(route.transportationType || "Truck")}</td><td>${escapeHtml(formatRouteSchedule(route))}</td><td>${canManageNetwork() ? `<button class="text-button edit-route" data-id="${escapeHtml(route.id)}" type="button">Edit</button> <button class="text-button delete-route" data-id="${escapeHtml(route.id)}" type="button">Delete</button>` : ""}</td></tr>`).join("")}</tbody></table></div>
      </section>`;
    const applyRouteFilters = () => {
      const search = document.querySelector("#route-search").value.trim().toLowerCase();
      const source = document.querySelector("#route-source").value;
      const destination = document.querySelector("#route-destination").value;
      const type = document.querySelector("#route-type").value;
      const sort = document.querySelector("#route-sort").value;
      const rows = [...pageView.querySelectorAll("[data-route-row]")];
      rows.forEach((row) => {
        const sourceName = centerName(centers, row.dataset.source).toLowerCase();
        const destinationName = centerName(centers, row.dataset.destination).toLowerCase();
        row.hidden = Boolean(
          (search && !`${row.dataset.id} ${sourceName} ${destinationName}`.includes(search))
          || (source && row.dataset.source !== source)
          || (destination && row.dataset.destination !== destination)
          || (type && row.dataset.type !== type)
        );
      });
      const ordered = [...rows].sort((a, b) => {
        if (sort === "cost-desc") return Number(b.dataset.cost) - Number(a.dataset.cost);
        if (sort === "cost-asc") return Number(a.dataset.cost) - Number(b.dataset.cost);
        return a.dataset.id.localeCompare(b.dataset.id);
      });
      document.querySelector("#route-rows").replaceChildren(...ordered);
    };
    ["route-search", "route-source", "route-destination", "route-type", "route-sort"].forEach((id) => {
      document.querySelector(`#${id}`).addEventListener(id === "route-search" ? "input" : "change", applyRouteFilters);
    });
    document.querySelector("#new-route")?.addEventListener("click", () => showRouteDialog(centers));
    document.querySelector("#import-routes")?.addEventListener("click", () => openCsvImportDialog("routes"));
    pageView.querySelectorAll(".edit-route").forEach((button) => {
      button.addEventListener("click", () => {
       const route = routes.find((item) => item.id === button.dataset.id);
       if (route) showRouteDialog(centers, route);
      });
    });
    pageView.querySelectorAll(".delete-route").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!confirm("Delete this transportation route?")) return;
       try {
         const route = routes.find((item) => item.id === button.dataset.id);
         await apiJson(`/api/routes/${encodeURIComponent(button.dataset.id)}`, { method: "DELETE" });
         if (route) recordNetworkChange("route", route.id, route, null);
         notify("Transportation route deleted.");
         await renderRoutes();
       } catch (error) {
         notify(error.message, "error");
       }
      });
    });
  } catch (error) {
    pageView.innerHTML = `<section class="error-state">${escapeHtml(error.message)}</section>`;
  }
}

function centerName(centers, id) {
  return centers.find((center) => center.id === id)?.name || id;
}

function showRouteDialog(centers, route = null) {
  const isEditing = Boolean(route);
  if (centers.length < 2) {
    notify("Add at least two distribution centers before creating a route.", "error");
    return;
  }
  showEntityForm({
    title: isEditing ? "Edit transportation route" : "Add transportation route",
    fields: [
      { name: "sourceCenterId", label: "Source center", type: "select", required: true, value: route?.sourceCenterId || centers[0].id, options: centers.map((center) => [center.id, `${center.name} (Stage ${center.stage})`]) },
      { name: "destinationCenterId", label: "Destination center", type: "select", required: true, value: route?.destinationCenterId || centers[1].id, options: centers.map((center) => [center.id, `${center.name} (Stage ${center.stage})`]) },
      { name: "cost", label: "Transportation cost", type: "number", min: 0, step: "any", required: true, value: route?.cost ?? 100 },
      { name: "estimatedTravelTimeMinutes", label: "Estimated travel time (minutes)", type: "number", min: 1, step: 1, value: route?.estimatedTravelTimeMinutes ?? 60 },
      { name: "departureTime", label: "Departure time", type: "time", value: route?.departureTime || "" },
      { name: "operatingDays", label: "Operating days", type: "days", value: route?.operatingDays || [] },
      { name: "transportationType", label: "Transportation type", type: "select", required: true, value: route?.transportationType || "Truck", options: [
        ["Truck", "Truck"],
        ["Van", "Van"],
        ["Express Delivery", "Express Delivery"],
        ["Cargo Transport", "Cargo Transport"],
        ["Other", "Other"]
      ] },
      { name: "notes", label: "Notes", type: "textarea", value: route?.notes || "" }
    ],
    onSubmit: async (values) => {
      if (values.sourceCenterId === values.destinationCenterId) {
      throw new Error("Source and destination must be different centers.");
      }
      values.cost = Number(values.cost);
      values.estimatedTravelTimeMinutes = values.estimatedTravelTimeMinutes
      ? Number(values.estimatedTravelTimeMinutes)
      : null;
      values.departureTime = values.departureTime || null;
      values.operatingDays = values.operatingDays || [];
      const saved = await apiJson(isEditing ? `/api/routes/${encodeURIComponent(route.id)}` : "/api/routes", {
      method: isEditing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values)
      });
      recordNetworkChange("route", saved.id, isEditing ? route : null, saved);
      notify(isEditing ? "Transportation route updated." : "Transportation route added.");
      await renderRoutes();
    }
  });
}

function showEntityForm({ title, fields, onSubmit }) {
  const dialog = document.createElement("dialog");
  dialog.className = "entity-dialog";
  dialog.setAttribute("aria-labelledby", "entity-dialog-title");
  const form = document.createElement("form");
  form.className = "entity-form";
  form.noValidate = false;
  const heading = document.createElement("div");
  heading.className = "entity-form-heading";
  const titleElement = document.createElement("h2");
  titleElement.id = "entity-dialog-title";
  titleElement.textContent = title;
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "dialog-close";
  closeButton.setAttribute("aria-label", "Close form");
  closeButton.textContent = "×";
  closeButton.addEventListener("click", () => dialog.close());
  heading.append(titleElement, closeButton);
  const grid = document.createElement("div");
  grid.className = "entity-form-grid";
  const controls = new Map();
  fields.forEach((field) => {
    if (field.type === "days") {
      const wrapper = document.createElement("fieldset");
      wrapper.className = "field-label days-field";
      const legend = document.createElement("legend");
      legend.textContent = field.label;
      const options = document.createElement("div");
      options.className = "weekday-options";
      const selectedDays = new Set(field.value);
      const controlsForDays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].map((day) => {
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.value = day;
        checkbox.checked = selectedDays.has(day);
        label.append(checkbox, document.createTextNode(day.slice(0, 3)));
        options.append(label);
        return checkbox;
      });
      wrapper.append(legend, options);
      grid.append(wrapper);
      controls.set(field.name, controlsForDays);
      return;
    }
    const wrapper = document.createElement("label");
    wrapper.className = `field-label${field.type === "textarea" ? " field-span" : ""}`;
    wrapper.textContent = field.label;
    const control = field.type === "textarea"
      ? document.createElement("textarea")
      : field.type === "select" ? document.createElement("select") : document.createElement("input");
    control.id = `entity-${field.name}`;
    control.name = field.name;
    if (field.type !== "textarea" && field.type !== "select") control.type = field.type || "text";
    if (field.type === "select") {
      field.options.forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      control.append(option);
      });
    }
    if (field.required) control.required = true;
    if (field.min !== undefined) control.min = String(field.min);
    if (field.max !== undefined) control.max = String(field.max);
    if (field.step !== undefined) control.step = String(field.step);
    control.value = String(field.value ?? "");
    control.className = "form-input entity-control";
    wrapper.append(control);
    grid.append(wrapper);
    controls.set(field.name, control);
  });
  const error = document.createElement("p");
  error.className = "form-error";
  error.setAttribute("role", "alert");
  error.hidden = true;
  const actions = document.createElement("div");
  actions.className = "entity-form-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "secondary-button";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", () => dialog.close());
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary-button compact-button";
  save.textContent = "Save changes";
  actions.append(cancel, save);
  form.append(heading, grid, error, actions);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    error.hidden = true;
    save.disabled = true;
    save.textContent = "Saving…";
    try {
      const values = Object.fromEntries([...controls].map(([name, control]) => [
        name,
        Array.isArray(control)
          ? control.filter((checkbox) => checkbox.checked).map((checkbox) => checkbox.value)
          : control.value.trim()
      ]));
      await onSubmit(values);
      dialog.close();
    } catch (submitError) {
      error.textContent = submitError.message;
      error.hidden = false;
    } finally {
      save.disabled = false;
      save.textContent = "Save changes";
    }
  });
  dialog.append(form);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

function openCsvImportDialog(entityType) {
  const isCenter = entityType === "centers";
  const headers = isCenter
    ? ["name", "city", "type", "latitude", "longitude", "stage", "capacity", "status", "description"]
    : ["sourceCenterId", "destinationCenterId", "cost", "estimatedTravelTimeMinutes", "departureTime", "operatingDays", "transportationType", "notes"];
  const dialog = document.createElement("dialog");
  dialog.className = "entity-dialog import-dialog";
  dialog.setAttribute("aria-labelledby", "csv-dialog-title");
  const title = document.createElement("h2");
  title.id = "csv-dialog-title";
  title.textContent = `Import ${isCenter ? "centers" : "routes"} from CSV`;
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".csv,text/csv";
  input.className = "form-input";
  input.setAttribute("aria-label", "Choose CSV file");
  const template = document.createElement("button");
  template.type = "button";
  template.className = "text-button";
  template.textContent = "Download CSV template";
  template.addEventListener("click", () => downloadCsv(`${entityType}-template.csv`, [headers]));
  const summary = document.createElement("p");
  summary.className = "field-hint";
  summary.textContent = "Choose a CSV file with a header row to preview its records.";
  const preview = document.createElement("ul");
  preview.className = "import-preview";
  const errors = document.createElement("ul");
  errors.className = "import-errors";
  errors.setAttribute("role", "status");
  const actions = document.createElement("div");
  actions.className = "entity-form-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "secondary-button";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", () => dialog.close());
  const importButton = document.createElement("button");
  importButton.type = "button";
  importButton.className = "primary-button compact-button";
  importButton.textContent = "Import rows";
  importButton.disabled = true;
  actions.append(cancel, importButton);
  dialog.append(title, input, template, summary, preview, errors, actions);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });

  let validRecords = [];
  input.addEventListener("change", async () => {
    preview.replaceChildren();
    errors.replaceChildren();
    validRecords = [];
    importButton.disabled = true;
    const file = input.files[0];
    if (!file) return;
    try {
      const rows = parseCsv(await file.text());
      if (rows.length < 2) throw new Error("The CSV must include a header and at least one data row.");
      const normalizedHeaders = rows[0].map((header) => header.trim().replace(/^\uFEFF/, "").toLowerCase().replace(/[^a-z0-9]/g, ""));
      if (new Set(normalizedHeaders).size !== normalizedHeaders.length) throw new Error("The CSV contains duplicate column names.");
      const missing = headers.slice(isCenter ? 0 : 0, isCenter ? 8 : 3)
        .filter((header) => !normalizedHeaders.includes(header.toLowerCase()));
      if (missing.length) throw new Error(`Missing required columns: ${missing.join(", ")}.`);
      const routeCenters = isCenter ? [] : (await loadNetworkData()).centers;
      const resolvePreviewCenter = (reference) => {
        const normalized = String(reference || "").trim().toLowerCase();
        return routeCenters.find((center) =>
          center.id.toLowerCase() === normalized ||
          center.name.toLowerCase() === normalized ||
          center.city.toLowerCase() === normalized
        ) || null;
      };
      const rowErrors = [];
      rows.slice(1).forEach((row, index) => {
        if (row.every((value) => !value.trim())) return;
        const values = Object.fromEntries(headers.map((header) => {
          const column = normalizedHeaders.indexOf(header.toLowerCase());
          return [header, column < 0 ? "" : (row[column] || "").trim()];
        }));
        let validationError = validateImportRecord(entityType, values);
        if (!validationError && !isCenter) {
          const source = resolvePreviewCenter(values.sourceCenterId);
          const destination = resolvePreviewCenter(values.destinationCenterId);
          if (!source) validationError = `Source center not found: ${values.sourceCenterId}`;
          else if (!destination) validationError = `Destination center not found: ${values.destinationCenterId}`;
          else {
            values.sourceCenterId = source.id;
            values.destinationCenterId = destination.id;
          }
        }
        if (validationError) rowErrors.push(`Row ${index + 2}: ${validationError}`);
        else validRecords.push({ rowNumber: index + 2, values });
      });
      summary.textContent = `${validRecords.length} valid record${validRecords.length === 1 ? "" : "s"} ready; ${rowErrors.length} invalid row${rowErrors.length === 1 ? "" : "s"}.`;
      rowErrors.forEach((message) => {
        const item = document.createElement("li");
        item.textContent = message;
        errors.append(item);
      });
      validRecords.slice(0, 5).forEach(({ rowNumber, values }) => {
        const item = document.createElement("li");
        const name = isCenter ? values.name : `${values.sourceCenterId} → ${values.destinationCenterId}`;
        item.textContent = `Row ${rowNumber}: ${name}`;
        preview.append(item);
      });
      if (validRecords.length > 5) {
        const more = document.createElement("li");
        more.textContent = `and ${validRecords.length - 5} more`;
        preview.append(more);
      }
      importButton.disabled = validRecords.length === 0;
    } catch (error) {
      summary.textContent = error.message;
    }
  });

  importButton.addEventListener("click", async () => {
    importButton.disabled = true;
    cancel.disabled = true;
    const failures = [];
    let imported = 0;
    const network = isCenter ? null : await loadNetworkData();
    const centers = network?.centers || [];
    const resolveCenter = (reference) => {
      const normalized = String(reference || "").trim().toLowerCase();
      if (!normalized) return null;
      return centers.find((center) =>
        center.id.toLowerCase() === normalized ||
        center.name.toLowerCase() === normalized ||
        center.city.toLowerCase() === normalized
      ) || null;
    };
    for (const record of validRecords) {
      const values = { ...record.values };
      if (isCenter) {
        ["latitude", "longitude", "stage", "capacity"].forEach((key) => { values[key] = Number(values[key]); });
      } else {
        const source = resolveCenter(values.sourceCenterId);
        const destination = resolveCenter(values.destinationCenterId);
        if (!source) {
          failures.push(`Row ${record.rowNumber}: Source center not found: ${values.sourceCenterId}`);
          continue;
        }
        if (!destination) {
          failures.push(`Row ${record.rowNumber}: Destination center not found: ${values.destinationCenterId}`);
          continue;
        }
        values.sourceCenterId = source.id;
        values.destinationCenterId = destination.id;
        values.cost = Number(values.cost);
        values.estimatedTravelTimeMinutes = values.estimatedTravelTimeMinutes
          ? Number(values.estimatedTravelTimeMinutes)
          : null;
        values.departureTime = values.departureTime || null;
        values.operatingDays = parseOperatingDays(values.operatingDays);
      }
      try {
        const saved = await apiJson(isCenter ? "/api/centers" : "/api/routes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values)
        });
        recordNetworkChange(isCenter ? "center" : "route", saved.id, null, saved);
        imported += 1;
      } catch (error) {
        failures.push(`Row ${record.rowNumber}: ${error.message}`);
      }
      summary.textContent = `Imported ${imported} of ${validRecords.length} records...`;
    }
    summary.textContent = `Imported ${imported} of ${validRecords.length} records.`;
    errors.replaceChildren(...failures.map((message) => {
      const item = document.createElement("li");
      item.textContent = message;
      return item;
    }));
    if (imported > 0) {
      notify(`${imported} ${isCenter ? "center" : "route"}${imported === 1 ? "" : "s"} imported.`);
      if (isCenter) await renderCenters();
      else await renderRoutes();
    }
    cancel.disabled = false;
    importButton.hidden = true;
  });
  dialog.showModal();
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = "";
    } else if (character === '"') {
      throw new Error("The CSV has an unexpected quote. Check the quoting around values.");
    } else {
      field += character;
    }
  }
  if (quoted) throw new Error("The CSV has an unclosed quoted value.");
  if (field.length || row.length) {
    row.push(field);
    if (row.some((cell) => cell.trim())) rows.push(row);
  }
  return rows;
}

function validateImportRecord(entityType, values) {
  if (entityType === "centers") {
    for (const key of ["name", "city", "type", "status"]) {
      if (!values[key]) return `${key} is required.`;
    }
    const latitude = Number(values.latitude);
    const longitude = Number(values.longitude);
    const stage = Number(values.stage);
    const capacity = Number(values.capacity);
    if (!values.latitude || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) return "latitude must be between -90 and 90.";
    if (!values.longitude || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return "longitude must be between -180 and 180.";
    if (!Number.isInteger(stage) || stage < 1) return "stage must be a positive whole number.";
    if (!Number.isInteger(capacity) || capacity < 0) return "capacity must be zero or a positive whole number.";
  } else {
    if (!values.sourceCenterId || !values.destinationCenterId) return "sourceCenterId and destinationCenterId are required.";
    if (values.sourceCenterId === values.destinationCenterId) return "Source and destination must differ.";
    if (values.cost === "" || !Number.isFinite(Number(values.cost)) || Number(values.cost) < 0) return "cost must be zero or a positive number.";
    if (values.estimatedTravelTimeMinutes && (!Number.isInteger(Number(values.estimatedTravelTimeMinutes)) || Number(values.estimatedTravelTimeMinutes) < 1)) {
      return "estimatedTravelTimeMinutes must be a positive whole number.";
    }
    const days = parseOperatingDays(values.operatingDays);
    if ((Boolean(values.departureTime) !== (days.length > 0)) || days.some((day) => !["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].includes(day))) {
      return "Set a departureTime and valid semicolon-separated operatingDays together.";
    }
    if (values.departureTime && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(values.departureTime)) {
      return "departureTime must use 24-hour HH:mm format.";
    }
  }
  return "";
}

function parseOperatingDays(value) {
  if (Array.isArray(value)) return value;
  return String(value || "").split(/[;,|]/).map((day) => day.trim().toUpperCase()).filter(Boolean);
}

function formatRouteSchedule(route) {
  if (!route.departureTime || !route.operatingDays?.length) return "Not scheduled";
  return `${String(route.departureTime).slice(0, 5)} · ${route.operatingDays.map((day) => day.slice(0, 3)).join(", ")}`;
}

async function renderMap() {
  setPageHeading("Interactive Map", "Geographical network overview.", "GEOGRAPHICAL VIEW");
  const { centers, routes } = await loadNetworkData();
  pageView.innerHTML = `
    <section class="card">
      <div class="card-heading"><div><p class="eyebrow">NETWORK MAP</p><h2>Centers and directed connections</h2></div></div>
      <div id="network-leaflet-map" class="network-leaflet-map" aria-label="Distribution network map"></div>
      <p id="map-route-details" class="map-route-details" aria-live="polite">${escapeHtml(selectedMapLabel || "Select a route on the map to inspect and highlight it.")}</p>
      <p class="card-description">${centers.length
        ? `${centers.length} saved centers and ${routes.length} directed connections. Centers need latitude and longitude to appear on the map.`
        : "No centers have been saved yet. The base map is shown; add centers with latitude and longitude to plot your network."}</p>
      <div class="network-management-actions">
        <button id="map-add-centers" class="primary-button compact-button" type="button">Add centers</button>
        <button id="map-add-routes" class="secondary-button compact-button" type="button">Add connections</button>
      </div>
    </section>`;

  document.querySelector("#map-add-centers").addEventListener("click", () => openPage("centers"));
  document.querySelector("#map-add-routes").addEventListener("click", () => openPage("routes"));
  requestAnimationFrame(() => initializeLeafletMap(centers, routes));
}

function initializeLeafletMap(centers, routes) {
  const mapElement = document.querySelector("#network-leaflet-map");
  if (!mapElement || typeof window.L === "undefined") {
    if (mapElement) {
      mapElement.innerHTML = '<div class="map-load-error">The map library could not be loaded. Check your internet connection and reload.</div>';
    }
    return;
  }

  const map = window.L.map(mapElement).setView([22.3, 76], 5);
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  const centerById = new Map(centers.map((center) => [center.id, center]));
  const bounds = [];
  mapRouteLayers = new Map();

  centers.forEach((center) => {
    if (!Number.isFinite(center.latitude) || !Number.isFinite(center.longitude)) return;
    bounds.push([center.latitude, center.longitude]);
    const color = center.stage === 1 ? "#4265e8" : center.stage === Math.max(...centers.map((item) => item.stage)) ? "#d45d5d" : "#7d8795";
    window.L.circleMarker([center.latitude, center.longitude], {
      radius: 9,
      weight: 3,
      color: "#ffffff",
      fillColor: color,
      fillOpacity: 1
    }).addTo(map).bindPopup(`
      <strong>${escapeHtml(center.name)}</strong><br>
      ${escapeHtml(center.city)}<br>
      Stage ${center.stage} · ${escapeHtml(center.status)}
    `);
  });

  routes.forEach((route) => {
    const source = centerById.get(route.sourceCenterId);
    const destination = centerById.get(route.destinationCenterId);
    if (!source || !destination
      || !Number.isFinite(source.latitude) || !Number.isFinite(source.longitude)
      || !Number.isFinite(destination.latitude) || !Number.isFinite(destination.longitude)) return;
    const line = window.L.polyline([
      [source.latitude, source.longitude],
      [destination.latitude, destination.longitude]
    ], {
      color: selectedMapRouteIds.has(route.id) ? "#23845f" : "#9aa4b1",
      weight: selectedMapRouteIds.has(route.id) ? 6 : 3,
      opacity: selectedMapRouteIds.has(route.id) ? 1 : 0.75
    }).addTo(map).bindPopup(`
      ${escapeHtml(source.name)} → ${escapeHtml(destination.name)}<br>
      Distance: ${formatDistanceKm(source, destination)}<br>
      Estimated time: ${route.estimatedTravelTimeMinutes ? `${route.estimatedTravelTimeMinutes} min` : "Not specified"}<br>
      Schedule: ${escapeHtml(formatRouteSchedule(route))}<br>
      Cost: ${formatCost(route.cost)}
    `);
    mapRouteLayers.set(route.id, line);
    line.on("click", () => {
      selectedMapRouteIds = new Set([route.id]);
      selectedMapLabel = `${source.name} → ${destination.name} · ${formatCost(route.cost)}`;
      document.querySelector("#map-route-details").textContent = selectedMapLabel;
      updateMapRouteHighlights();
    });
  });

  if (bounds.length) map.fitBounds(bounds, { padding: [35, 35] });
}

function updateMapRouteHighlights() {
  mapRouteLayers.forEach((layer, routeId) => {
    const selected = selectedMapRouteIds.has(routeId);
    layer.setStyle({
      color: selected ? "#23845f" : "#9aa4b1",
      weight: selected ? 6 : 3,
      opacity: selected ? 1 : 0.75
    });
  });
}

function formatDistanceKm(source, destination) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(destination.latitude - source.latitude);
  const longitudeDelta = radians(destination.longitude - source.longitude);
  const a = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(source.latitude)) * Math.cos(radians(destination.latitude))
    * Math.sin(longitudeDelta / 2) ** 2;
  const boundedA = Math.min(1, Math.max(0, a));
  const distance = 6371 * 2 * Math.atan2(Math.sqrt(boundedA), Math.sqrt(1 - boundedA));
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(distance)} km`;
}

async function renderVisualization() {
  setPageHeading("Algorithm Visualization", "Step through the actual dynamic programming calculation.", "DP ANIMATION");
  try {
    const { centers, routes } = await loadNetworkData();
    const stages = [...new Set(centers.map((center) => center.stage))]
      .sort((a, b) => a - b)
      .map((stage) => centers.filter((center) => center.stage === stage).map((center) => center.id));
    if (stages.length < 2) throw new Error("Add centers in at least two stages before visualizing the algorithm.");
    const source = stages[0][0];
    const destination = stages[stages.length - 1][0];
    const request = {
      stages,
      source,
      destination,
      edges: routes.map((route) => ({
        from: route.sourceCenterId,
        to: route.destinationCenterId,
        cost: Number(route.cost)
      }))
    };
    const result = await apiJson("/api/optimizer/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request)
    });
    pageView.innerHTML = `
      <section class="card">
        <div class="card-heading"><div><p class="eyebrow">DYNAMIC PROGRAMMING STEPS</p><h2>Actual network backward calculation</h2></div>
          <div class="visualization-controls">
            <button id="run-steps" class="primary-button compact-button" type="button">Start</button>
            <button id="pause-steps" class="secondary-button compact-button" type="button" disabled>Pause</button>
            <button id="next-step" class="secondary-button compact-button" type="button">Next step</button>
            <button id="previous-step" class="secondary-button compact-button" type="button">Previous</button>
            <button id="reset-steps" class="secondary-button compact-button" type="button">Reset</button>
            <label class="field-label speed-control" for="step-speed">Speed
              <select id="step-speed" class="form-input">
                <option value="1400">Slow</option>
                <option value="900" selected>Normal</option>
                <option value="450">Fast</option>
              </select>
            </label>
          </div>
        </div>
        <div id="dp-graph" class="dp-graph" aria-label="Dynamic programming graph"></div>
        <div id="step-output" class="step-output">Ready to process ${escapeHtml(source)} to ${escapeHtml(destination)}.</div>
        <div class="table-scroll"><table><thead><tr><th>Stage</th><th>Vertex</th><th>Minimum remaining cost</th><th>Best next</th></tr></thead>
        <tbody>${result.dpTable.map((row) => `<tr><td>${row.stage + 1}</td><td>${escapeHtml(row.vertex)}</td><td>${row.minimumRemainingCost == null ? "Unreachable" : formatCost(row.minimumRemainingCost)}</td><td>${escapeHtml(row.bestNextVertex || "—")}</td></tr>`).join("")}</tbody></table></div>
      </section>`;
    initializeCytoscapeVisualization(centers, routes, result, source, destination);
  } catch (error) {
    pageView.innerHTML = `<section class="error-state">${escapeHtml(error.message)}</section>`;
  }
}

function initializeCytoscapeVisualization(centers, routes, result, source, destination) {
  if (typeof window.cytoscape === "undefined") {
    document.querySelector("#dp-graph").textContent = "Cytoscape.js could not be loaded.";
    return;
  }
  const stageByCenter = new Map(centers.map((center) => [center.id, center.stage]));
  const graph = window.cytoscape({
    container: document.querySelector("#dp-graph"),
    elements: [
      ...centers.map((center) => ({
        data: { id: center.id, label: `${center.id}\nStage ${center.stage}` },
        position: { x: center.stage * 220, y: (centers.findIndex((item) => item.id === center.id) % 4) * 110 + 60 }
      })),
      ...routes.map((route) => ({
        data: {
          id: route.id,
          source: route.sourceCenterId,
          target: route.destinationCenterId,
          label: formatCost(route.cost)
        }
      }))
    ],
    style: [
      { selector: "node", style: { "background-color": "#edf1f6", "border-width": 2, "border-color": "#7d8795", "label": "data(label)", "text-wrap": "wrap", "text-valign": "center", "text-halign": "center", "font-size": 11, "width": 72, "height": 72 } },
      { selector: "edge", style: { "width": 3, "line-color": "#9aa4b1", "target-arrow-color": "#9aa4b1", "target-arrow-shape": "triangle", "curve-style": "bezier", "label": "data(label)", "font-size": 10, "text-background-color": "#fff", "text-background-opacity": 1 } },
      { selector: `.current-node`, style: { "background-color": "#fff3b0", "border-color": "#d6a700" } },
      { selector: `.optimal-node`, style: { "background-color": "#dff4ea", "border-color": "#23845f" } },
      { selector: `.source-node`, style: { "background-color": "#4265e8", "border-color": "#3152d1", "color": "#fff" } },
      { selector: `.destination-node`, style: { "background-color": "#d45d5d", "border-color": "#ad4545", "color": "#fff" } },
      { selector: `.optimal-edge`, style: { "line-color": "#23845f", "target-arrow-color": "#23845f", "width": 6 } }
    ],
    layout: { name: "preset" },
    userZoomingEnabled: true,
    userPanningEnabled: true
  });
  graph.getElementById(source).addClass("source-node");
  graph.getElementById(destination).addClass("destination-node");

  const rows = [...pageView.querySelectorAll("tbody tr")];
  const dpRows = [...result.dpTable].sort((a, b) => b.stage - a.stage || a.vertex.localeCompare(b.vertex));
  const optimalPath = result.route || [];
  let index = 0;
  let timer = null;
  let paused = false;
  let stepDelay = 900;

  function clearStepStyles() {
    graph.elements().removeClass("current-node optimal-node source-node destination-node optimal-edge");
    graph.getElementById(source).addClass("source-node");
    graph.getElementById(destination).addClass("destination-node");
    rows.forEach((row) => row.classList.remove("step-highlight"));
  }

  function showStep(stepIndex) {
    clearStepStyles();
    optimalPath.forEach((vertex, pathIndex) => {
      graph.getElementById(vertex).addClass("optimal-node");
      if (pathIndex < optimalPath.length - 1) {
        graph.edges().filter((edge) =>
          edge.data("source") === vertex && edge.data("target") === optimalPath[pathIndex + 1]
        ).addClass("optimal-edge");
      }
    });
    if (stepIndex < 0) {
      document.querySelector("#step-output").textContent = `Ready to process ${source} to ${destination}.`;
      return;
    }
    const row = dpRows[stepIndex];
    graph.getElementById(row.vertex)?.addClass("current-node");
    const tableRow = rows.find((item) => item.children[1]?.textContent === row.vertex);
    tableRow?.classList.add("step-highlight");
    document.querySelector("#step-output").textContent =
      `Cost(${row.vertex}) = ${row.minimumRemainingCost == null ? "unreachable" : formatCost(row.minimumRemainingCost)} · Best next = ${row.bestNextVertex || "—"}`;
  }

  function stopTimer() {
    if (timer) window.clearInterval(timer);
    timer = null;
  }

  document.querySelector("#run-steps").addEventListener("click", () => {
    paused = false;
    document.querySelector("#pause-steps").disabled = false;
    stopTimer();
    timer = window.setInterval(() => {
      if (paused) return;
      if (index >= dpRows.length) {
        stopTimer();
        document.querySelector("#pause-steps").disabled = true;
        document.querySelector("#step-output").textContent =
          `Optimal route: ${optimalPath.join(" → ")} · Minimum cost: ${formatCost(result.minimumCost)}`;
        return;
      }
      showStep(index);
      index += 1;
    }, stepDelay);
  });
  document.querySelector("#step-speed").addEventListener("change", (event) => {
    stepDelay = Number(event.target.value);
  });
  document.querySelector("#pause-steps").addEventListener("click", () => {
    paused = true;
  });
  document.querySelector("#next-step").addEventListener("click", () => {
    stopTimer();
    if (index < dpRows.length) showStep(index++);
  });
  document.querySelector("#previous-step").addEventListener("click", () => {
    stopTimer();
    index = Math.max(0, index - 1);
    showStep(index - 1);
  });
  document.querySelector("#reset-steps").addEventListener("click", () => {
    stopTimer();
    index = 0;
    paused = false;
    document.querySelector("#pause-steps").disabled = true;
    clearStepStyles();
    document.querySelector("#step-output").textContent = `Ready to process ${source} to ${destination}.`;
  });
}

async function renderAnalytics() {
  setPageHeading("Analytics", "Metrics calculated from application data.", "PERFORMANCE");
  try {
    const history = await apiJson("/api/history");
    const { centers, routes } = await loadNetworkData();
    const costs = history.map((item) => Number(item.minimumCost)).filter(Number.isFinite);
    const average = costs.length ? costs.reduce((sum, value) => sum + value, 0) / costs.length : 0;
    const lowest = costs.length ? Math.min(...costs) : 0;
    const highest = costs.length ? Math.max(...costs) : 0;
    const counts = new Map();
    history.forEach((item) => {
      const key = `${item.sourceCenterId} → ${item.destinationCenterId}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const popularRoutes = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6);
    pageView.innerHTML = `<div class="metric-grid">
      ${metricCard("Centers", centers.length, "Stored network nodes")}
      ${metricCard("Connections", routes.length, "Stored directed edges")}
      ${metricCard("Calculations", history.length, "Route history records")}
      ${metricCard("Average cost", formatCost(average), "From saved calculations")}
      ${metricCard("Lowest cost", formatCost(lowest), "From saved calculations")}
      ${metricCard("Highest cost", formatCost(highest), "From saved calculations")}
    </div>
    <div class="chart-grid">
      <section class="card analytics-chart-card">
        <div class="card-heading"><div><p class="eyebrow">RECENT PERFORMANCE</p><h2>Optimization cost trend</h2></div></div>
        <canvas id="cost-trend-chart" aria-label="Optimization cost trend"></canvas>
      </section>
      <section class="card analytics-chart-card">
        <div class="card-heading"><div><p class="eyebrow">POPULAR ROUTES</p><h2>Most optimized connections</h2></div></div>
        <canvas id="route-frequency-chart" aria-label="Most optimized connections"></canvas>
      </section>
      <section class="card analytics-chart-card">
        <div class="card-heading"><div><p class="eyebrow">TRANSPORTATION TYPES</p><h2>Connection mix</h2></div></div>
        <canvas id="transport-type-chart" aria-label="Transportation type distribution"></canvas>
      </section>
    </div>`;
    initializeAnalyticsCharts(history, popularRoutes, routes);
  } catch (error) {
    pageView.innerHTML = `<section class="error-state">${escapeHtml(error.message)}</section>`;
  }
}

function initializeAnalyticsCharts(history, popularRoutes, routes) {
  if (typeof window.Chart === "undefined") {
    pageView.querySelectorAll("canvas").forEach((canvas) => {
      canvas.replaceWith(Object.assign(document.createElement("p"), {
        className: "inline-empty",
        textContent: "Chart.js could not be loaded."
      }));
    });
    return;
  }
  const recent = history
    .filter((item) => Number.isFinite(Number(item.minimumCost)) && item.calculatedAt)
    .sort((a, b) => new Date(a.calculatedAt) - new Date(b.calculatedAt))
    .slice(-12);
  const costCanvas = document.querySelector("#cost-trend-chart");
  const routeCanvas = document.querySelector("#route-frequency-chart");
  const transportCanvas = document.querySelector("#transport-type-chart");
  if (costCanvas) {
    new window.Chart(costCanvas, {
      type: "line",
      data: {
        labels: recent.map((item) => new Date(item.calculatedAt).toLocaleDateString()),
        datasets: [{
          label: "Minimum cost",
          data: recent.map((item) => Number(item.minimumCost)),
          borderColor: "#4265e8",
          backgroundColor: "rgba(66,101,232,.12)",
          fill: true,
          tension: 0.25
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
    });
  }
  if (routeCanvas) {
    new window.Chart(routeCanvas, {
      type: "bar",
      data: {
        labels: popularRoutes.map(([name]) => name),
        datasets: [{
          label: "Calculations",
          data: popularRoutes.map(([, count]) => count),
          backgroundColor: "#4265e8"
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, indexAxis: "y", scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
  }
  if (transportCanvas) {
    const typeCounts = new Map();
    routes.forEach((route) => {
      const type = route.transportationType || "Other";
      typeCounts.set(type, (typeCounts.get(type) || 0) + 1);
    });
    new window.Chart(transportCanvas, {
      type: "doughnut",
      data: {
        labels: [...typeCounts.keys()],
        datasets: [{
          data: [...typeCounts.values()],
          backgroundColor: ["#4265e8", "#23845f", "#d6a700", "#d45d5d", "#7d8795"]
        }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }
}

function renderCostChart(history) {
  const points = history
    .map((item) => ({ date: new Date(item.calculatedAt), cost: Number(item.minimumCost) }))
    .filter((item) => Number.isFinite(item.cost) && Number.isFinite(item.date.getTime()))
    .sort((a, b) => a.date - b.date)
    .slice(-12);
  if (!points.length) return '<p class="inline-empty">Run a saved-network optimization to build a cost trend.</p>';

  const min = Math.min(...points.map((point) => point.cost));
  const max = Math.max(...points.map((point) => point.cost));
  const range = max - min || 1;
  const chartPoints = points.map((point, index) => ({
    x: points.length === 1 ? 350 : 42 + (index * 616) / (points.length - 1),
    y: 170 - ((point.cost - min) / range) * 125,
    point
  }));
  return `<svg class="cost-chart" viewBox="0 0 700 220" role="img" aria-label="Optimization cost trend for the latest ${points.length} calculations">
    <line x1="42" y1="170" x2="658" y2="170" class="chart-axis"></line>
    <polyline points="${chartPoints.map(({ x, y }) => `${x},${y}`).join(" ")}" class="chart-line"></polyline>
    ${chartPoints.map(({ x, y, point }) => `<circle cx="${x}" cy="${y}" r="5" class="chart-point"><title>${escapeHtml(point.date.toLocaleDateString())}: ${escapeHtml(formatCost(point.cost))}</title></circle>`).join("")}
    <text x="42" y="200" class="chart-label">${escapeHtml(points[0].date.toLocaleDateString())}</text>
    <text x="658" y="200" text-anchor="end" class="chart-label">${escapeHtml(points[points.length - 1].date.toLocaleDateString())}</text>
    <text x="42" y="25" class="chart-label">Highest ${escapeHtml(formatCost(max))}</text>
    <text x="42" y="188" class="chart-label">Lowest ${escapeHtml(formatCost(min))}</text>
  </svg>`;
}

function renderRouteFrequency(routes) {
  if (!routes.length) return '<p class="inline-empty">Route frequency will appear after saved calculations.</p>';
  const max = routes[0][1];
  return `<ul class="route-frequency-list">${routes.map(([name, count]) => `
    <li><div class="frequency-label"><span>${escapeHtml(name)}</span><strong>${count}</strong></div>
      <div class="frequency-track"><span style="width:${(count / max) * 100}%"></span></div>
    </li>`).join("")}</ul>`;
}

async function renderHistory() {
  setPageHeading("Route History", "Saved and deleted calculation records.", "CALCULATIONS");
  try {
    const history = await apiJson("/api/history");
    history.sort((a, b) => new Date(b.calculatedAt) - new Date(a.calculatedAt));
    pageView.innerHTML = `<section class="card">
      <div class="card-heading">
        <div><p class="eyebrow">CALCULATION LOG</p><h2><span id="history-count">${history.length}</span> saved results</h2></div>
        <button id="export-history" class="secondary-button compact-button" type="button" ${history.length ? "" : "disabled"}>Export CSV</button>
      </div>
      <div class="history-filters">
        <label class="field-label" for="history-search">Search
          <input id="history-search" class="form-input" type="search" placeholder="Route, center, or calculation ID">
        </label>
        <label class="field-label" for="history-cost-min">Minimum cost
          <input id="history-cost-min" class="form-input" type="number" min="0" step="any" placeholder="Any">
        </label>
        <label class="field-label" for="history-cost-max">Maximum cost
          <input id="history-cost-max" class="form-input" type="number" min="0" step="any" placeholder="Any">
        </label>
        <label class="field-label" for="history-date-from">From
          <input id="history-date-from" class="form-input" type="date">
        </label>
        <label class="field-label" for="history-date-to">To
          <input id="history-date-to" class="form-input" type="date">
        </label>
        <button id="clear-history-filters" class="text-button clear-filters" type="button">Clear filters</button>
      </div>
      <p id="history-summary" class="field-hint"></p>
      <div class="table-scroll"><table><thead><tr><th>Source</th><th>Destination</th><th>Minimum cost</th><th>Optimal route</th><th>Timestamp</th><th></th></tr></thead>
      <tbody id="history-rows"></tbody></table></div>
      <p id="history-empty" class="inline-empty" hidden></p>
    </section>`;

    const filters = ["search", "cost-min", "cost-max", "date-from", "date-to"];
    const applyFilters = () => {
      const search = document.querySelector("#history-search").value.trim().toLowerCase();
      const minValue = document.querySelector("#history-cost-min").value;
      const maxValue = document.querySelector("#history-cost-max").value;
      const fromDate = document.querySelector("#history-date-from").value;
      const toDate = document.querySelector("#history-date-to").value;
      const filtered = history.filter((item) => {
        const cost = Number(item.minimumCost);
        const calculatedDate = String(item.calculatedAt || "").slice(0, 10);
        const searchable = [
          item.id,
          item.sourceCenterId,
          item.destinationCenterId,
          ...(item.optimalPath || [])
        ].join(" ").toLowerCase();
        return (!search || searchable.includes(search))
          && (minValue === "" || cost >= Number(minValue))
          && (maxValue === "" || cost <= Number(maxValue))
          && (!fromDate || calculatedDate >= fromDate)
          && (!toDate || calculatedDate <= toDate);
      });
      document.querySelector("#history-count").textContent = String(filtered.length);
      document.querySelector("#history-summary").textContent =
        `Showing ${filtered.length} of ${history.length} calculations`;
      document.querySelector("#history-rows").innerHTML = filtered.map((item) => `
        <tr>
          <td>${escapeHtml(item.sourceCenterId)}</td>
          <td>${escapeHtml(item.destinationCenterId)}</td>
          <td>${formatCost(item.minimumCost)}</td>
          <td>${(item.optimalPath || []).map(escapeHtml).join(" → ")}</td>
          <td>${escapeHtml(item.calculatedAt || "—")}</td>
              <td><button class="text-button view-history" data-id="${escapeHtml(item.id)}" type="button">Details</button>${canManageNetwork() ? ` <button class="text-button delete-history" data-id="${escapeHtml(item.id)}" type="button">Delete</button>` : ""}</td>
        </tr>`).join("");
      const empty = document.querySelector("#history-empty");
      empty.hidden = filtered.length > 0;
      empty.textContent = history.length ? "No calculations match those filters." : "No calculations have been saved yet.";
      document.querySelectorAll(".delete-history").forEach((button) => {
        button.addEventListener("click", async () => {
          if (!confirm("Delete this calculation record?")) return;
          try {
            await apiJson(`/api/history/${encodeURIComponent(button.dataset.id)}`, { method: "DELETE" });
            notify("Calculation removed from history.");
            await renderHistory();
          } catch (error) {
            notify(error.message, "error");
          }
        });
      });
      document.querySelectorAll(".view-history").forEach((button) => {
        button.addEventListener("click", () => {
          const item = history.find((record) => record.id === button.dataset.id);
          if (!item) return;
          showEntityForm({
            title: "Calculation details",
            fields: [
              { name: "calculationId", label: "Calculation ID", value: item.id || "—" },
              { name: "source", label: "Source center", value: item.sourceCenterId || "—" },
              { name: "destination", label: "Destination center", value: item.destinationCenterId || "—" },
              { name: "cost", label: "Minimum transportation cost", value: formatCost(item.minimumCost) },
              { name: "route", label: "Optimal route", value: (item.optimalPath || []).join(" → ") || "—" },
              { name: "algorithm", label: "Algorithm", value: item.algorithmName || "Multistage Graph Shortest Path using Dynamic Programming" },
              { name: "execution", label: "Execution time", value: formatDuration(item.executionTimeNanos) },
              { name: "timestamp", label: "Calculation timestamp", value: item.calculatedAt || "—" }
            ],
            onSubmit: async () => {}
          });
        });
      });
      document.querySelector("#export-history").disabled = filtered.length === 0;
      document.querySelector("#export-history").onclick = () => exportHistory(filtered);
    };

    filters.forEach((name) => {
      const input = document.querySelector(`#history-${name}`);
      input.addEventListener(name === "search" ? "input" : "change", applyFilters);
    });
    document.querySelector("#clear-history-filters").addEventListener("click", () => {
      filters.forEach((name) => { document.querySelector(`#history-${name}`).value = ""; });
      applyFilters();
    });
    applyFilters();
  } catch (error) {
    pageView.innerHTML = `<section class="error-state">${escapeHtml(error.message)}</section>`;
  }
}

function exportHistory(history) {
  const rows = [
    ["Calculation ID", "Source", "Destination", "Minimum cost", "Optimal route", "Calculated at"],
    ...history.map((item) => [
      item.id,
      item.sourceCenterId,
      item.destinationCenterId,
      item.minimumCost,
      (item.optimalPath || []).join(" -> "),
      item.calculatedAt
    ])
  ];
  downloadCsv("route-history.csv", rows);
  notify(`Exported ${history.length} calculation${history.length === 1 ? "" : "s"}.`);
}

function notify(message, type = "success") {
  const host = document.querySelector("#toast-host");
  const toast = document.createElement("div");
  toast.className = `toast ${type === "error" ? "toast-error" : ""}`;
  toast.textContent = message;
  host.append(toast);
  window.setTimeout(() => toast.remove(), 3500);
  notifications.unshift({ message, type, createdAt: new Date() });
  notifications.splice(20);
  renderNotifications();
}

window.routewiseNotify = notify;

function renderNotifications() {
  const list = document.querySelector("#notification-list");
  const empty = document.querySelector("#notification-empty");
  const count = document.querySelector("#notification-count");
  list.innerHTML = notifications.map((item) => `
    <li class="${item.type === "error" ? "notification-error" : ""}">
      <span>${escapeHtml(item.message)}</span>
      <time>${escapeHtml(item.createdAt.toLocaleTimeString())}</time>
    </li>`).join("");
  empty.hidden = notifications.length > 0;
  count.textContent = String(notifications.length);
}

async function renderSettings() {
  setPageHeading("Settings", "Workspace and Firebase configuration.", "CONFIGURATION");
  try {
    const { centers, routes } = await loadNetworkData();
    pageView.innerHTML = `<section class="card">
      <div class="card-heading"><div><p class="eyebrow">DATA SOURCE</p><h2>Firestore-backed application data</h2></div><span class="result-badge complete">Repository active</span></div>
      <p class="card-description">${centers.length} centers and ${routes.length} routes are connected through the configured repository.</p>
      <p class="card-description">Current access: <strong>${escapeHtml(window.routewiseRole || "guest")}</strong>. In Firebase mode, add administrator emails to <strong>FIREBASE_ADMIN_EMAILS</strong>; other signed-in accounts have read-only access. Enable <strong>FIREBASE_AUTH_REQUIRED=true</strong> to require sign-in for reads too.</p>
    </section>`;
  } catch (error) {
    pageView.innerHTML = `<section class="error-state">${escapeHtml(error.message)}</section>`;
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function authenticatedHeaders(extraHeaders = {}) {
  if (window.routewiseAuthenticatedHeaders) {
    return window.routewiseAuthenticatedHeaders(extraHeaders);
  }
  return { ...extraHeaders };
}
