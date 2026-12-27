// What the harbour master writes down. Every slip says of which kind it is.
export type Slip =
  | { kind: 'arrived'; ship: string; berth: number }
  | { kind: 'left'; ship: string }
  | { kind: 'fined'; ship: string; pence: number };
