/** Sorts a copy, and calls back with the live array after every change. */
export type Sort = (
  input: number[],
  onChange?: (values: number[]) => void,
) => number[];

export const bubbleSort: Sort = (input, onChange) => {
  const a = [...input];
  let isSorted = false;
  for (let end = a.length - 1; !isSorted; end--) {
    isSorted = true;
    for (let i = 0; i < end; i++) {
      if (a[i] <= a[i + 1]) continue;
      [a[i], a[i + 1]] = [a[i + 1], a[i]];
      isSorted = false;
      onChange?.(a);
    }
  }
  return a;
};

export const selectionSort: Sort = (input, onChange) => {
  const a = [...input];
  for (let i = 0; i < a.length; i++) {
    let smallest = i;
    for (let j = i + 1; j < a.length; j++) {
      if (a[j] < a[smallest]) smallest = j;
    }
    if (smallest === i) continue;
    [a[i], a[smallest]] = [a[smallest], a[i]];
    onChange?.(a);
  }
  return a;
};

export const insertionSort: Sort = (input, onChange) => {
  const a = [...input];
  for (let i = 1; i < a.length; i++) {
    const value = a[i];
    let j = i;
    for (; j > 0 && a[j - 1] > value; j--) {
      a[j] = a[j - 1];
      onChange?.(a);
    }
    if (j === i) continue;
    a[j] = value;
    onChange?.(a);
  }
  return a;
};

export const quickSort: Sort = (input, onChange) => {
  const a = [...input];

  const swap = (i: number, j: number) => {
    if (i === j) return;
    [a[i], a[j]] = [a[j], a[i]];
    onChange?.(a);
  };

  const sort = (low: number, high: number) => {
    if (low >= high) return;
    const pivot = a[high];
    let middle = low;
    for (let i = low; i < high; i++) {
      if (a[i] < pivot) swap(i, middle++);
    }
    swap(middle, high);
    sort(low, middle - 1);
    sort(middle + 1, high);
  };

  sort(0, a.length - 1);
  return a;
};

export const mergeSort: Sort = (input, onChange) => {
  const a = [...input];

  const sort = (start: number, end: number) => {
    if (end - start < 2) return;
    const middle = (start + end) >> 1;
    sort(start, middle);
    sort(middle, end);

    const left = a.slice(start, middle);
    const right = a.slice(middle, end);
    let i = 0;
    let j = 0;
    for (let k = start; k < end; k++) {
      const takesLeft =
        j === right.length || (i < left.length && left[i] <= right[j]);
      a[k] = takesLeft ? left[i++] : right[j++];
      onChange?.(a);
    }
  };

  sort(0, a.length);
  return a;
};

export const heapSort: Sort = (input, onChange) => {
  const a = [...input];

  const swap = (i: number, j: number) => {
    [a[i], a[j]] = [a[j], a[i]];
    onChange?.(a);
  };

  const sink = (root: number, end: number) => {
    const left = root * 2 + 1;
    const right = left + 1;
    let largest = root;
    if (left < end && a[left] > a[largest]) largest = left;
    if (right < end && a[right] > a[largest]) largest = right;
    if (largest === root) return;
    swap(root, largest);
    sink(largest, end);
  };

  for (let i = (a.length >> 1) - 1; i >= 0; i--) sink(i, a.length);
  for (let end = a.length - 1; end > 0; end--) {
    swap(0, end);
    sink(0, end);
  }
  return a;
};
