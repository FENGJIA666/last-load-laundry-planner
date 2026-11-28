(function () {
  "use strict";

  function validate(loads, finishBy) {
    if (!Array.isArray(loads) || loads.length < 1 || loads.length > 5) {
      throw new RangeError("Plan between one and five loads.");
    }
    if (!Number.isInteger(finishBy) || finishBy < 0 || finishBy >= 1440) {
      throw new RangeError("The deadline must be a minute from 0 to 1439.");
    }

    let totalMinutes = 0;
    for (const load of loads) {
      if (!load || !Number.isSafeInteger(load.wash) || load.wash < 1 ||
          !Number.isSafeInteger(load.dry) || load.dry < 1) {
        throw new RangeError("Wash and dry times must be positive whole minutes.");
      }
      totalMinutes += load.wash + load.dry;
    }
    if (!Number.isSafeInteger(totalMinutes)) {
      throw new RangeError("The combined cycle lengths exceed the supported minute range.");
    }
  }

  function schedule(order, finishBy) {
    const timeline = new Array(order.length);
    for (let i = order.length - 1; i >= 0; i--) {
      const { id, name, wash, dry } = order[i];
      const next = timeline[i + 1];
      // Finishing the wash also starts the dryer. Both machines must be
      // available to the next load at its already scheduled start times.
      const washEnd = next
        ? Math.min(next.washStart, next.washEnd - dry)
        : finishBy - dry;
      timeline[i] = { id, name, washStart: washEnd - wash, washEnd, dryEnd: washEnd + dry };
    }
    const start = timeline[0].washStart;
    return { start, end: finishBy, loads: timeline, duration: finishBy - start };
  }

  function planInOrder(loads, finishBy) {
    validate(loads, finishBy);
    return schedule(loads, finishBy);
  }

  function plan(loads, finishBy) {
    validate(loads, finishBy);
    let best;
    const order = [];
    const used = new Set();

    function visitOrders() {
      if (order.length === loads.length) {
        const result = schedule(order, finishBy);
        // Orders arrive lexicographically by input index, so the first tie wins.
        if (!best || result.start > best.start) best = result;
        return;
      }
      for (let index = 0; index < loads.length; index++) {
        if (used.has(index)) continue;
        order.push(loads[index]);
        used.add(index);
        visitOrders();
        used.delete(index);
        order.pop();
      }
    }

    visitOrders();
    return best;
  }

  const api = { plan, planInOrder };
  globalThis.LastLoad = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
