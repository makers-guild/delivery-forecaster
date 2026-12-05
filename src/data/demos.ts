export interface DemoDataset {
  id: string;
  name: string;
  description: string;
  /** Items finished per week, oldest first. Entirely fictional. */
  weeks: number[];
}

export const DEMO_DATASETS: DemoDataset[] = [
  {
    id: 'steady-squad',
    name: 'Steady Squad',
    description: 'Fictional team with stable throughput: 3 to 7 items a week.',
    weeks: [5, 4, 6, 5, 3, 5, 7, 4, 5, 6, 5, 4, 6, 5, 3, 5, 6, 4, 5, 7],
  },
  {
    id: 'rollercoaster-team',
    name: 'Rollercoaster Team',
    description: 'Fictional team with volatile throughput and several zero weeks.',
    weeks: [0, 9, 2, 0, 12, 1, 0, 8, 0, 14, 3, 0, 10, 0, 6, 1, 0, 11, 2, 7],
  },
  {
    id: 'new-process-team',
    name: 'New Process Team',
    description: 'Fictional team whose throughput rose clearly after week 10.',
    weeks: [3, 2, 4, 3, 2, 3, 4, 3, 2, 3, 8, 9, 7, 10, 8, 9, 8, 7, 9, 8],
  },
];
