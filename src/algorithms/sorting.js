/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Sorting algorithms as pure generators. Each one sorts its own copy of the
// input (never the caller's array), yields a step for every comparison,
// swap and write, and returns the sorted copy with its counts.
//
// `key` turns an item into the number it's sorted by, so tests can sort
// tagged objects and check stability. The steps always carry plain numbers.
//
// Step kinds: compare(i, j), swap(i, j), write(i, v), mark(i, label),
// range(lo, hi), copy(lo, hi), sorted(idx), note, done.

/** @typedef {import("../core/timeline.js").Step} Step */
/**
 * @typedef {{ result: any[], comparisons: number, swaps: number, writes: number }} SortResult
 * @typedef {(input: readonly any[], key?: (item: any) => number) => Generator<Step, SortResult, unknown>} SortAlgorithm
 */

/** @param {any} x */
const asNumber = (x) => /** @type {number} */ (x);

/** @param {any[]} a @param {number} i @param {number} j */
function swap(a, i, j) {
  const t = a[i];
  a[i] = a[j];
  a[j] = t;
}

/** @param {number} lo @param {number} hi Exclusive. */
function indexes(lo, hi) {
  return Array.from({ length: Math.max(0, hi - lo) }, (_, k) => lo + k);
}

/** @type {SortAlgorithm} */
export function* bubbleSort(input, key = asNumber) {
  const a = input.slice();
  const n = a.length;
  const v = (/** @type {number} */ i) => key(a[i]);
  let comparisons = 0;
  let swaps = 0;
  for (let end = n - 1; end > 0; end--) {
    let swapped = false;
    yield { t: "range", lo: 0, hi: end, line: 1, text: `Pass ${n - end}: walk from index 0 to ${end}, carrying the largest value seen so far to the right.` };
    for (let i = 0; i < end; i++) {
      comparisons++;
      yield { t: "compare", i, j: i + 1, line: 3, text: `Compare neighbours ${v(i)} and ${v(i + 1)}.` };
      if (v(i) > v(i + 1)) {
        swap(a, i, i + 1);
        swaps++;
        swapped = true;
        yield { t: "swap", i, j: i + 1, line: 4, text: `${v(i + 1)} is bigger than ${v(i)}, so they trade places and the bigger one keeps moving right.` };
      } else {
        yield { t: "note", line: 3, text: `${v(i)} is not bigger than ${v(i + 1)}, so they stay as they are.` };
      }
    }
    yield { t: "sorted", idx: [end], line: 5, text: `${v(end)} has bubbled up to index ${end}. Nothing after it will move again.` };
    if (!swapped) {
      yield { t: "sorted", idx: indexes(0, end), line: 6, text: "That pass needed no swaps, so the values that are left are already in order. Stop early." };
      break;
    }
  }
  yield { t: "done", line: 7, text: `Sorted, using ${comparisons} comparisons and ${swaps} swaps.` };
  return { result: a, comparisons, swaps, writes: 0 };
}

/** @type {SortAlgorithm} */
export function* insertionSort(input, key = asNumber) {
  const a = input.slice();
  const n = a.length;
  const v = (/** @type {number} */ i) => key(a[i]);
  let comparisons = 0;
  let swaps = 0;
  for (let i = 1; i < n; i++) {
    yield { t: "mark", i, label: "inserting", line: 0, text: `Indexes 0 to ${i - 1} are in order. Take ${v(i)} from index ${i} and slide it left until it fits.` };
    let j = i;
    while (j > 0) {
      comparisons++;
      yield { t: "compare", i: j - 1, j, line: 2, text: `Is ${v(j - 1)} bigger than ${v(j)}?` };
      if (v(j - 1) <= v(j)) {
        yield { t: "note", line: 2, text: `No, so ${v(j)} stops at index ${j}. Equal values never pass each other, which keeps the sort stable.` };
        break;
      }
      swap(a, j - 1, j);
      swaps++;
      yield { t: "swap", i: j - 1, j, line: 3, text: `Yes, so ${v(j - 1)} steps one place left, past ${v(j)}.` };
      j--;
      if (j === 0) yield { t: "note", line: 4, text: `${v(0)} reached the front: it's the smallest so far.` };
    }
  }
  yield { t: "done", line: 5, text: `Sorted, using ${comparisons} comparisons and ${swaps} swaps.` };
  return { result: a, comparisons, swaps, writes: 0 };
}

/** @type {SortAlgorithm} */
export function* selectionSort(input, key = asNumber) {
  const a = input.slice();
  const n = a.length;
  const v = (/** @type {number} */ i) => key(a[i]);
  let comparisons = 0;
  let swaps = 0;
  for (let i = 0; i < n - 1; i++) {
    let min = i;
    yield { t: "range", lo: i, hi: n - 1, line: 0, text: `Find the smallest value in indexes ${i} to ${n - 1}; it belongs at index ${i}.` };
    yield { t: "mark", i, label: "smallest so far", line: 1, text: `Start by assuming ${v(i)} at index ${i} is the smallest.` };
    for (let j = i + 1; j < n; j++) {
      comparisons++;
      yield { t: "compare", i: j, j: min, line: 3, text: `Is ${v(j)} smaller than the smallest so far, ${v(min)}?` };
      if (v(j) < v(min)) {
        min = j;
        yield { t: "mark", i: min, label: "smallest so far", line: 4, text: `Yes: ${v(min)} at index ${min} is the new smallest.` };
      }
    }
    if (min !== i) {
      swap(a, i, min);
      swaps++;
      yield { t: "swap", i, j: min, line: 5, text: `Swap the smallest, ${v(i)}, into index ${i}.` };
    } else {
      yield { t: "note", line: 5, text: `${v(i)} was already the smallest, so no swap is needed.` };
    }
    yield { t: "sorted", idx: [i], line: 6, text: `Index ${i} holds ${v(i)} for good.` };
  }
  yield { t: "done", line: 7, text: `Sorted, using ${comparisons} comparisons and ${swaps} swaps.` };
  return { result: a, comparisons, swaps, writes: 0 };
}

/** @type {SortAlgorithm} */
export function* mergeSort(input, key = asNumber) {
  const a = input.slice();
  const n = a.length;
  let comparisons = 0;
  let writes = 0;

  /** @param {number} lo @param {number} hi @returns {Generator<Step, void, unknown>} */
  function* sort(lo, hi) {
    yield { t: "range", lo, hi, line: 0, text: `Sort indexes ${lo} to ${hi}.` };
    if (hi - lo < 1) {
      yield { t: "note", line: 1, text: `Just one value (${key(a[lo])}), which is sorted already.` };
      return;
    }
    const mid = (lo + hi) >> 1;
    yield { t: "note", line: 2, text: `Split in the middle: indexes ${lo}–${mid} on the left, ${mid + 1}–${hi} on the right. Sort each half first.` };
    yield* sort(lo, mid);
    yield* sort(mid + 1, hi);
    yield { t: "range", lo, hi, line: 4, text: `Both halves of ${lo}–${hi} are sorted. Merge them back together.` };
    const temp = a.slice(lo, hi + 1);
    yield { t: "copy", lo, hi, line: 4, text: `Copy indexes ${lo}–${hi} to a temporary row, so the merged result can be written over the original.` };
    let i = lo;
    let j = mid + 1;
    for (let k = lo; k <= hi; k++) {
      const left = temp[i - lo];
      const right = temp[j - lo];
      if (i > mid) {
        a[k] = right;
        writes++;
        yield { t: "write", i: k, j, v: key(right), line: 9, text: `The left half is used up, so ${key(right)} comes next, into index ${k}.` };
        j++;
      } else if (j > hi) {
        a[k] = left;
        writes++;
        yield { t: "write", i: k, j: i, v: key(left), line: 8, text: `The right half is used up, so ${key(left)} comes next, into index ${k}.` };
        i++;
      } else {
        comparisons++;
        yield { t: "compare", i, j, aux: true, line: 7, text: `Compare the front of each half: ${key(left)} and ${key(right)}.` };
        if (key(left) <= key(right)) {
          a[k] = left;
          writes++;
          const tie = key(left) === key(right) ? " On a tie the left one goes first, which keeps the sort stable." : "";
          yield { t: "write", i: k, j: i, v: key(left), line: 8, text: `${key(left)} from the left half goes into index ${k}.${tie}` };
          i++;
        } else {
          a[k] = right;
          writes++;
          yield { t: "write", i: k, j, v: key(right), line: 9, text: `${key(right)} from the right half is smaller, so it goes into index ${k}.` };
          j++;
        }
      }
    }
  }

  if (n > 1) yield* sort(0, n - 1);
  yield { t: "done", line: 10, text: `Sorted, using ${comparisons} comparisons and ${writes} writes.` };
  return { result: a, comparisons, swaps: 0, writes };
}

/** Quick sort with the Lomuto partition scheme (the last value is the pivot). @type {SortAlgorithm} */
export function* quickSort(input, key = asNumber) {
  const a = input.slice();
  const n = a.length;
  const v = (/** @type {number} */ i) => key(a[i]);
  let comparisons = 0;
  let swaps = 0;

  /** @param {number} lo @param {number} hi @returns {Generator<Step, void, unknown>} */
  function* sort(lo, hi) {
    if (lo >= hi) {
      if (lo === hi) yield { t: "sorted", idx: [lo], line: 1, text: `Only ${v(lo)} is left in this part, so it's already in place.` };
      return;
    }
    yield { t: "range", lo, hi, line: 0, text: `Partition indexes ${lo} to ${hi}.` };
    yield { t: "mark", i: hi, label: "pivot", line: 2, text: `Use the last value, ${v(hi)}, as the pivot. Values smaller than it will gather on the left.` };
    let i = lo;
    for (let j = lo; j < hi; j++) {
      comparisons++;
      yield { t: "compare", i: j, j: hi, line: 5, text: `Is ${v(j)} smaller than the pivot ${v(hi)}?` };
      if (v(j) < v(hi)) {
        if (i !== j) {
          swap(a, i, j);
          swaps++;
          yield { t: "swap", i, j, line: 6, text: `Yes, so ${v(i)} joins the smaller group: swap it into index ${i}.` };
        } else {
          yield { t: "note", line: 6, text: `Yes, and it's already at the edge of the smaller group, so it stays.` };
        }
        i++;
      } else {
        yield { t: "note", line: 5, text: `No, so ${v(j)} stays with the larger-or-equal group.` };
      }
    }
    if (i !== hi) {
      swap(a, i, hi);
      swaps++;
      yield { t: "swap", i, j: hi, line: 7, text: `Swap the pivot ${v(i)} into index ${i}, between the two groups.` };
    }
    yield { t: "sorted", idx: [i], line: 7, text: `The pivot ${v(i)} is in its final place: everything left of it is smaller.` };
    yield* sort(lo, i - 1);
    yield* sort(i + 1, hi);
  }

  yield* sort(0, n - 1);
  yield { t: "done", line: 9, text: `Sorted, using ${comparisons} comparisons and ${swaps} swaps.` };
  return { result: a, comparisons, swaps, writes: 0 };
}

/** @type {SortAlgorithm} */
export function* heapSort(input, key = asNumber) {
  const a = input.slice();
  const n = a.length;
  const v = (/** @type {number} */ i) => key(a[i]);
  let comparisons = 0;
  let swaps = 0;

  /** @param {number} i @param {number} size @returns {Generator<Step, void, unknown>} */
  function* siftDown(i, size) {
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      if (l >= size) {
        yield { t: "note", line: 8, text: `${v(i)} at index ${i} has no children in the heap, so it stops here.` };
        return;
      }
      let c = l;
      if (r < size) {
        comparisons++;
        yield { t: "compare", i: l, j: r, line: 5, text: `Which child of ${v(i)} is larger, ${v(l)} or ${v(r)}?` };
        if (v(r) > v(l)) c = r;
      }
      comparisons++;
      yield { t: "compare", i: c, j: i, line: 6, text: `Is the larger child, ${v(c)}, bigger than its parent ${v(i)}?` };
      if (v(c) > v(i)) {
        swap(a, i, c);
        swaps++;
        yield { t: "swap", i, j: c, line: 7, text: `Yes: swap them, so ${v(i)} rises and ${v(c)} sinks one level.` };
        i = c;
      } else {
        yield { t: "note", line: 8, text: `No: the parent is at least as large as its children, so the heap is in order here.` };
        return;
      }
    }
  }

  if (n > 1) {
    yield { t: "range", lo: 0, hi: n - 1, line: 0, text: "First turn the array into a max-heap: a tree stored in the array where every parent is at least as large as its children." };
    for (let i = (n >> 1) - 1; i >= 0; i--) {
      yield { t: "mark", i, label: "sifting", line: 0, text: `Sift ${v(i)} at index ${i} down to where it belongs in the heap.` };
      yield* siftDown(i, n);
    }
    for (let end = n - 1; end > 0; end--) {
      swap(a, 0, end);
      swaps++;
      yield { t: "swap", i: 0, j: end, line: 2, text: `The root is the largest value in the heap. Swap ${v(end)} to index ${end}.` };
      yield { t: "sorted", idx: [end], line: 2, text: `${v(end)} is in its final place.` };
      if (end > 1) {
        yield { t: "range", lo: 0, hi: end - 1, line: 3, text: `The heap shrinks to indexes 0–${end - 1}. The new root, ${v(0)}, may be too small: sift it down.` };
        yield { t: "mark", i: 0, label: "sifting", line: 3, text: `Sift ${v(0)} down from the root.` };
        yield* siftDown(0, end);
      }
    }
  }
  yield { t: "done", line: 9, text: `Sorted, using ${comparisons} comparisons and ${swaps} swaps.` };
  return { result: a, comparisons, swaps, writes: 0 };
}

/** @type {Record<string, SortAlgorithm>} */
export const SORTS = {
  bubble: bubbleSort,
  insertion: insertionSort,
  selection: selectionSort,
  merge: mergeSort,
  quick: quickSort,
  heap: heapSort,
};

/**
 * What the bar view shows for a sort at one moment.
 * @typedef {object} SortState
 * @property {number[]} a The array as it stands.
 * @property {number} comparisons
 * @property {number} swaps
 * @property {number} writes
 * @property {string} kind The kind of the last step.
 * @property {number} hi1 First highlighted index, or -1.
 * @property {number} hi2 Second highlighted index, or -1.
 * @property {boolean} auxHi The highlights point into the temporary row.
 * @property {number} mark A marked index (pivot, smallest so far, ...), or -1.
 * @property {string} markLabel
 * @property {number} lo Active range.
 * @property {number} hi
 * @property {number[] | null} aux Merge sort's temporary row.
 * @property {number} auxLo Index of aux[0] in the array.
 * @property {number[]} auxTaken 1 where the temporary value has been written back.
 * @property {number[]} sorted 1 where the value is in its final place.
 * @property {boolean} done
 */

/** @param {readonly number[]} values @returns {SortState} */
export function sortInitial(values) {
  return {
    a: values.slice(),
    comparisons: 0,
    swaps: 0,
    writes: 0,
    kind: "",
    hi1: -1,
    hi2: -1,
    auxHi: false,
    mark: -1,
    markLabel: "",
    lo: 0,
    hi: values.length - 1,
    aux: null,
    auxLo: 0,
    auxTaken: [],
    sorted: new Array(values.length).fill(0),
    done: false,
  };
}

/** @param {SortState} s @param {Step} st */
export function applySort(s, st) {
  const i = st.i ?? -1;
  const j = st.j ?? -1;
  s.kind = st.t;
  s.hi1 = -1;
  s.hi2 = -1;
  s.auxHi = false;
  switch (st.t) {
    case "compare":
      s.comparisons++;
      s.hi1 = i;
      s.hi2 = j;
      s.auxHi = !!st.aux;
      break;
    case "swap": {
      const t = s.a[i];
      s.a[i] = s.a[j];
      s.a[j] = t;
      s.swaps++;
      s.hi1 = i;
      s.hi2 = j;
      // The mark follows its value.
      if (s.mark === i) s.mark = j;
      else if (s.mark === j) s.mark = i;
      break;
    }
    case "write":
      s.a[i] = st.v ?? 0;
      s.writes++;
      s.hi1 = i;
      if (s.aux && j >= 0) {
        s.hi2 = j;
        s.auxTaken[j - s.auxLo] = 1;
      }
      break;
    case "mark":
      s.mark = i;
      s.markLabel = st.label ?? "";
      break;
    case "range":
      s.lo = st.lo ?? 0;
      s.hi = st.hi ?? s.a.length - 1;
      s.mark = -1;
      s.aux = null;
      s.auxTaken = [];
      break;
    case "copy": {
      const lo = st.lo ?? 0;
      const hi = st.hi ?? s.a.length - 1;
      s.aux = s.a.slice(lo, hi + 1);
      s.auxLo = lo;
      s.auxTaken = new Array(hi - lo + 1).fill(0);
      break;
    }
    case "sorted":
      for (const k of st.idx ?? []) s.sorted[k] = 1;
      break;
    case "done":
      s.sorted.fill(1);
      s.done = true;
      s.mark = -1;
      s.lo = 0;
      s.hi = s.a.length - 1;
      s.aux = null;
      break;
  }
}
