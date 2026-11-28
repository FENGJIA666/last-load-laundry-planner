"use strict";

const $ = (id) => document.getElementById(id);
const rows = $("rows");
let nextId = 1;
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function addRow(name, wash, dry) {
  const id = nextId++;
  const row = make("div", "fields row");
  row.dataset.id = id;
  for (const [field, value] of Object.entries({ name, wash, dry })) {
    const input = make("input", field);
    input.type = field === "name" ? "text" : "number";
    input.required = true;
    if (field === "name") input.maxLength = 32;
    else {
      input.min = 1;
      input.max = 360;
      input.step = 1;
    }
    input.value = value;
    row.append(input);
  }
  const remove = make("button", "del", "×");
  remove.type = "button";
  remove.addEventListener("click", () => {
    const adjacent = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    updateRows();
    adjacent?.querySelector(".name").focus();
  });
  row.append(remove);
  rows.append(row);
  return row;
}
function updateRows() {
  [...rows.children].forEach((row, i) => {
    for (const [field, label] of Object.entries({
      name: "Name",
      wash: "Wash minutes",
      dry: "Dry minutes",
      del: "Remove",
    })) {
      row
        .querySelector("." + field)
        .setAttribute("aria-label", label + " for load " + (i + 1));
    }
    row.querySelector(".del").disabled = rows.children.length === 1;
  });
  $("add").disabled = rows.children.length >= 5;
  render();
}
function clock(minute) {
  const withinDay = ((minute % 1440) + 1440) % 1440;
  return [Math.floor(withinDay / 60), withinDay % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function relativeDay(minute) {
  const days = -Math.floor(minute / 1440);
  return days === 1 ? "previous day" : days > 1 ? days + " days earlier" : "";
}
function fullTime(minute) {
  return [clock(minute), relativeDay(minute)].filter(Boolean).join(" · ");
}
function showTimeline(plan) {
  const chart = $("chart");
  chart.replaceChildren();
  for (const [machine, from, to] of [
    ["Washer", "washStart", "washEnd"],
    ["Dryer", "washEnd", "dryEnd"],
  ]) {
    const lane = make("div", "lane " + machine.toLowerCase());
    lane.append(make("span", "machine", machine));
    const track = make("div", "track");
    plan.loads.forEach((load, i) => {
      const bar = make("span", "bar", String(i + 1));
      bar.style.left = (100 * (load[from] - plan.start)) / plan.duration + "%";
      bar.style.width = (100 * (load[to] - load[from])) / plan.duration + "%";
      bar.title =
        load.name + " · " + fullTime(load[from]) + " – " + fullTime(load[to]);
      track.append(bar);
    });
    lane.append(track);
    chart.append(lane);
  }
  const axis = make("div", "axis");
  axis.append(
    make("span", "", fullTime(plan.start)),
    make("span", "", clock(plan.end)),
  );
  chart.append(axis);
}
function showSteps(plan) {
  const body = $("steps");
  body.replaceChildren();
  plan.loads.forEach((load, i) => {
    const row = make("tr");
    const name = make("td");
    name.append(
      make("span", "loadnum", String(i + 1)),
      document.createTextNode(load.name),
    );
    row.append(name);
    for (const minute of [load.washStart, load.washEnd, load.dryEnd]) {
      const td = make("td", "", clock(minute));
      if (relativeDay(minute))
        td.append(make("span", "day-label", relativeDay(minute)));
      row.append(td);
    }
    body.append(row);
  });
}
function render() {
  const loads = Array.from(rows.children, (row) => ({
    id: row.dataset.id,
    name: row.querySelector(".name").value.trim(),
    wash: row.querySelector(".wash").valueAsNumber,
    dry: row.querySelector(".dry").valueAsNumber,
  }));
  const invalid = loads.findIndex(
    (load) =>
      !load.name ||
      [load.wash, load.dry].some(
        (n) => !Number.isInteger(n) || n < 1 || n > 360,
      ),
  );
  const deadline = $("finish").value;
  const error =
    invalid >= 0
      ? "Load " +
        (invalid + 1) +
        " needs a name and whole cycle times from 1 to 360 minutes."
      : !deadline
        ? "Choose a finish time to calculate your schedule."
        : "";
  $("feedback").textContent = error;
  $("plan").hidden = Boolean(error);
  $("print").disabled = Boolean(error);
  if (error) {
    $("spoken").textContent = "";
    return;
  }

  const [hours, minutes] = deadline.split(":").map(Number);
  const finishBy = 60 * hours + minutes;
  const plan = LastLoad.plan(loads, finishBy);
  const listedStart = LastLoad.planInOrder(loads, finishBy).start;
  const gain = plan.start - listedStart;
  $("start").textContent = clock(plan.start);
  $("day").textContent = relativeDay(plan.start);
  $("summary").textContent =
    loads.length +
    (loads.length === 1 ? " load" : " loads") +
    " · " +
    plan.duration +
    " min · Finish " +
    clock(plan.end);
  $("gain").textContent = gain
    ? gain + " min later · Listed order " + fullTime(listedStart)
    : "Listed order is already optimal";
  $("spoken").textContent =
    "Latest start " +
    fullTime(plan.start) +
    ". Finish " +
    clock(plan.end) +
    ".";
  showTimeline(plan);
  showSteps(plan);
}
addRow("Bedding", 45, 60);
addRow("Delicates", 20, 25);
addRow("Towels", 40, 70);
updateRows();
rows.addEventListener("input", render);
$("finish").addEventListener("input", render);
$("add").addEventListener("click", () => {
  const row = addRow("Load " + nextId, 30, 40);
  updateRows();
  row.querySelector(".name").select();
});
$("print").addEventListener("click", () => window.print());
