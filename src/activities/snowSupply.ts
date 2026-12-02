/** Whether there is snow to take: snowballs work in winter, in snow weather and on snow-covered ground. Pure. */

export interface SnowSources {
  /** The season is winter. */
  winter: boolean;
  /** The weather is snow (a snowy autumn day counts). */
  snowing: boolean;
  /** How much snow covers the ground, 0 bare to 1 full (the environment's snow cover: banks, lawns and paths). */
  ground: number;
}

export function snowToTake({ winter, snowing, ground }: SnowSources): boolean {
  return winter || snowing || ground > 0;
}
