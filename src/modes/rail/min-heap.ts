/** Binary heap of numbers: `pop` returns the one with the lowest cost. */
export class MinHeap {
  // Two flat arrays rather than one of pairs: a search pushes hundreds of thousands of entries.
  private readonly costs: number[] = [];
  private readonly values: number[] = [];

  push(cost: number, value: number): void {
    let i = this.costs.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.cost(parent) <= cost) break;
      this.move(parent, i);
      i = parent;
    }
    this.costs[i] = cost;
    this.values[i] = value;
  }

  pop(): { cost: number; value: number } | undefined {
    const cost = this.costs[0];
    const value = this.values[0];
    const lastCost = this.costs.pop();
    const lastValue = this.values.pop();
    if (cost === undefined || value === undefined || lastCost === undefined || lastValue === undefined) return;

    const size = this.costs.length;
    if (size > 0) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= size) break;
        if (child + 1 < size && this.cost(child + 1) < this.cost(child)) child++;
        if (this.cost(child) >= lastCost) break;
        this.move(child, i);
        i = child;
      }
      this.costs[i] = lastCost;
      this.values[i] = lastValue;
    }
    return { cost, value };
  }

  private cost(i: number): number {
    return this.costs[i] as number;
  }

  private move(from: number, to: number): void {
    this.costs[to] = this.costs[from] as number;
    this.values[to] = this.values[from] as number;
  }
}
