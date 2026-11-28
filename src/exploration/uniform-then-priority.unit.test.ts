import { describe, it, expect } from "vitest";
import { AdjacencyMapGraph } from "../graph";
import type { KGNode } from "../__test__/fixtures/types";
import { base } from "./base";
import { dome } from "./dome";
import { edge } from "./edge";
import { pipe } from "./pipe";
import { sage } from "./sage";
import { reach } from "./reach";
import { maze } from "./maze";
import { standardBfs } from "./standard-bfs";
import type {
	ExplorationConfig,
	ExplorationResult,
	PriorityContext,
	Seed,
} from "./types";

const NODE_COUNT = 200;
const MAX_NODES = 40;

/** A seeded random undirected graph: each node links to up to five others. */
function randomGraph(seed: number): AdjacencyMapGraph<KGNode> {
	let state = seed >>> 0;
	const next = (): number => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	const graph = AdjacencyMapGraph.undirected<KGNode>();
	for (let i = 0; i < NODE_COUNT; i++) {
		graph.addNode({ id: `n${String(i)}`, label: `n${String(i)}` });
	}
	for (let i = 0; i < NODE_COUNT; i++) {
		const links = 1 + Math.floor(next() * 5);
		for (let k = 0; k < links; k++) {
			const j = Math.floor(next() * NODE_COUNT);
			if (
				j !== i &&
				graph.getEdge(`n${String(i)}`, `n${String(j)}`) === undefined
			) {
				graph.addEdge({
					source: `n${String(i)}`,
					target: `n${String(j)}`,
					weight: 1,
				});
			}
		}
	}
	return graph;
}

type Method = (
	graph: AdjacencyMapGraph<KGNode>,
	seeds: readonly Seed[],
	config?: ExplorationConfig<KGNode>,
) => ExplorationResult;

const METHODS: readonly (readonly [string, Method])[] = [
	["dome", dome],
	["edge", edge],
	["pipe", pipe],
	["sage", sage],
	["reach", reach],
	["maze", maze],
];

const SEEDS: readonly Seed[] = [{ id: "n0" }, { id: "n137" }];
const GRAPHS = [randomGraph(20261128), randomGraph(7)];

/** Everything a run decides, without its timing. */
function view(result: ExplorationResult): unknown {
	return {
		paths: result.paths.map((p) => p.nodes),
		sampled: [...result.sampledNodes],
		visited: result.visitedPerFrontier.map((s) => [...s]),
		iterations: result.stats.iterations,
		nodesVisited: result.stats.nodesVisited,
		edgesTraversed: result.stats.edgesTraversed,
		termination: result.stats.termination,
	};
}

describe("uniformFraction (uniform-then-priority hybrid)", () => {
	for (const [name, method] of METHODS) {
		it(`at 0 is ${name} itself`, () => {
			for (const graph of GRAPHS) {
				const own = method(graph, SEEDS, { maxNodes: MAX_NODES });
				const hybrid = method(graph, SEEDS, {
					maxNodes: MAX_NODES,
					uniformFraction: 0,
				});
				expect(view(hybrid)).toEqual(view(own));
			}
		});

		it(`at 1 is standard BFS for ${name}`, () => {
			for (const graph of GRAPHS) {
				const bfs = standardBfs(graph, SEEDS, { maxNodes: MAX_NODES });
				const hybrid = method(graph, SEEDS, {
					maxNodes: MAX_NODES,
					uniformFraction: 1,
				});
				expect(view(hybrid)).toEqual(view(bfs));
			}
		});
	}

	for (const fraction of [0.25, 0.5, 0.75]) {
		it(`spends floor(${String(fraction)} x maxNodes) visits on the uniform phase, then the configured priority`, () => {
			for (const graph of GRAPHS) {
				// The configured priority is first called at the switch, once per queued node, and from then on for every pushed node.
				const visitedAtCalls: number[] = [];
				const degreePriority = (
					_id: string,
					context: PriorityContext<KGNode>,
				): number => {
					visitedAtCalls.push(context.allVisited.size);
					return context.degree;
				};
				const hybrid = base(graph, SEEDS, {
					maxNodes: MAX_NODES,
					uniformFraction: fraction,
					priority: degreePriority,
				});
				const switchAt = Math.floor(fraction * MAX_NODES);
				expect(visitedAtCalls.length).toBeGreaterThan(0);
				expect(Math.min(...visitedAtCalls)).toBe(switchAt);
				expect(hybrid.stats.nodesVisited).toBe(MAX_NODES);
				// The visits before the switch are standard BFS's first visits.
				const bfs = standardBfs(graph, SEEDS, { maxNodes: switchAt });
				expect([...hybrid.sampledNodes].slice(0, switchAt)).toEqual([
					...bfs.sampledNodes,
				]);
			}
		});
	}

	it("refuses a fraction outside [0, 1] or a hybrid without maxNodes", () => {
		const graph = GRAPHS[0];
		if (graph === undefined) throw new Error("no graph");
		expect(() =>
			dome(graph, SEEDS, { maxNodes: MAX_NODES, uniformFraction: 1.5 }),
		).toThrow(RangeError);
		expect(() =>
			dome(graph, SEEDS, { maxNodes: MAX_NODES, uniformFraction: -0.1 }),
		).toThrow(RangeError);
		expect(() => dome(graph, SEEDS, { uniformFraction: 0.5 })).toThrow(
			RangeError,
		);
	});
});
