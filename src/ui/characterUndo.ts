/** FEAT-224: a small bounded stack for the Character tab's Undo. */
export interface Undo<T> {
  push(value: T): void;
  pop(): T | undefined;
  size(): number;
}

export function createUndo<T>(limit = 20): Undo<T> {
  const stack: T[] = [];
  return {
    push(value) {
      stack.push(value);
      if (stack.length > limit) stack.shift();
    },
    pop: () => stack.pop(),
    size: () => stack.length,
  };
}
