import { need, same } from './kit.ts';
import { groupBy, logged, pluck } from './task.ts';

const ships = [{ name: 'Tern', tons: 40, sunk: false }, { name: 'Gull', tons: 12, sunk: true }, { name: 'Möwe', tons: 7, sunk: false }];
same(pluck(ships, 'name'), ['Tern', 'Gull', 'Möwe'], "pluck(ships, 'name')");
same(pluck(ships, 'tons'), [40, 12, 7], "pluck(ships, 'tons')");
same(groupBy(ships, s => s.sunk), new Map([[false, [ships[0], ships[2]]], [true, [ships[1]]]]), 'groupBy(ships, s => s.sunk)');
same(groupBy([], () => 1), new Map(), 'groupBy([], () => 1)');

const lines: string[] = [];
const toll = logged(function toll(tons: number, night: boolean) { return tons * (night ? 2 : 1); }, line => lines.push(line));
same(toll(40, true), 80, 'toll(40, true), wrapped in logged,');
same(toll(7, false), 7, 'toll(7, false), wrapped in logged,');
same(lines, ['toll(40, true)', 'toll(7, false)'], 'The lines that logged wrote');
need(lines.length === 2, 'logged should write one line for each call.');
