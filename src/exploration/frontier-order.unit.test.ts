import { describe, it, expect } from "vitest";
import { AdjacencyMapGraph } from "../graph";
import { wrapAsync } from "../__test__/fixtures/wrap-async";
import type { KGNode } from "../__test__/fixtures/types";
import { base, baseAsync } from "./base";
import { dome, domeAsync } from "./dome";
import { edge } from "./edge";
import { hae } from "./hae";
import { pipe } from "./pipe";
import { sage } from "./sage";
import { reach } from "./reach";
import { maze } from "./maze";
import { tide } from "./tide";
import { lace } from "./lace";
import { warp } from "./warp";
import { fuse } from "./fuse";
import { sift } from "./sift";
import { flux } from "./flux";
import { standardBfs } from "./standard-bfs";
import { frontierBalanced } from "./frontier-balanced";
import { randomPriority } from "./random-priority";
import { dfsPriority } from "./dfs-priority";
import type { ExplorationConfig, ExplorationResult, Seed } from "./types";

type Link = readonly [string, string];

function graphOf(links: readonly Link[]): AdjacencyMapGraph<KGNode> {
	const graph = AdjacencyMapGraph.undirected<KGNode>();
	for (const id of new Set(links.flat())) {
		graph.addNode({ id, label: id });
	}
	for (const [source, target] of links) {
		graph.addEdge({ source, target, weight: 1 });
	}
	return graph;
}

/** A path of low-degree nodes a0 - a1 - ... - a(length). */
function chain(prefix: string, length: number): Link[] {
	return Array.from({ length }, (_, i): Link => [
		`${prefix}${String(i)}`,
		`${prefix}${String(i + 1)}`,
	]);
}

/** A hub seed "h" with many leaves beside a long chain seeded at "a0": every chain node has a lower degree than the hub. */
function hubAndChain(): AdjacencyMapGraph<KGNode> {
	const leaves = Array.from({ length: 6 }, (_, i): Link => [
		"h",
		`leaf${String(i)}`,
	]);
	return graphOf([...chain("a", 10), ...leaves]);
}

/** Run `base` and record the order in which nodes were expanded. */
function expansionOrder(
	graph: AdjacencyMapGraph<KGNode>,
	seeds: readonly Seed[],
	config?: ExplorationConfig<KGNode>,
): string[] {
	const order: string[] = [];
	const neighbours = graph.neighbours.bind(graph);
	graph.neighbours = (id, direction) => {
		order.push(id);
		return neighbours(id, direction);
	};
	base(graph, seeds, config);
	return order;
}

const seeds = (...ids: string[]): Seed[] => ids.map((id) => ({ id }));

type Method = (
	graph: AdjacencyMapGraph<KGNode>,
	seeds: readonly Seed[],
	config?: ExplorationConfig<KGNode>,
) => ExplorationResult;

const METHODS: readonly (readonly [string, Method])[] = Object.entries({
	base,
	dome,
	edge,
	hae: (g, s, c) => hae(g, s, { ...c, typeMapper: (n) => n.id }),
	pipe,
	sage,
	reach,
	maze,
	tide,
	lace,
	warp,
	fuse,
	sift,
	flux,
	standardBfs,
	frontierBalanced,
	randomPriority,
	dfsPriority,
} satisfies Record<string, Method>);

describe("frontier order", () => {
	it("expands every seed, where a single shared queue never reaches the hub seed", () => {
		const config = { maxNodes: 6 };
		expect(expansionOrder(hubAndChain(), seeds("a0", "h"), config)).toContain(
			"h",
		);
		expect(
			expansionOrder(hubAndChain(), seeds("a0", "h"), {
				...config,
				frontierOrder: "global-minimum",
			}),
		).not.toContain("h");
	});

	it("takes the frontiers in seed order, each expanding its own lowest-priority node", () => {
		const graph = graphOf([
			...chain("a", 3),
			...chain("b", 3),
			...chain("c", 3),
		]);
		expect(expansionOrder(graph, seeds("c0", "a0", "b0"))).toEqual(
			[0, 1, 2, 3].flatMap((i) =>
				["c", "a", "b"].map((p) => `${p}${String(i)}`),
			),
		);
	});

	it("skips a frontier with nothing left", () => {
		const graph = graphOf([...chain("a", 1), ...chain("b", 3)]);
		expect(expansionOrder(graph, seeds("a0", "b0"))).toEqual([
			"a0",
			"b0",
			"a1",
			"b1",
			"b2",
			"b3",
		]);
	});

	it("does not spend a turn on a node the frontier has already expanded", () => {
		// Frontier a queues a2 twice (from a0 and from a1), leaving a stale entry ahead of a3.
		const graph = graphOf([
			["a0", "a1"],
			["a0", "a2"],
			["a1", "a2"],
			["a2", "a3"],
			...chain("b", 5),
		]);
		const order = expansionOrder(graph, seeds("a0", "b0"), {
			priority: (id) => (id === "a3" ? 2 : 1),
		});
		expect(order.slice(0, 8)).toEqual([
			"a0",
			"b0",
			"a1",
			"b1",
			"a2",
			"b2",
			"a3",
			"b3",
		]);
	});

	it("breaks ties within a frontier by insertion order", () => {
		const links = ["n1", "n2", "n3", "n4", "n5"].map((leaf): Link => [
			"s",
			leaf,
		]);
		expect(expansionOrder(graphOf(links), seeds("s"))).toEqual([
			"s",
			"n1",
			"n2",
			"n3",
			"n4",
			"n5",
		]);
	});

	it.each(METHODS)("%s takes turns by default", (_name, method) => {
		const result = method(hubAndChain(), seeds("a0", "h"), { maxNodes: 6 });
		expect(result.visitedPerFrontier[1]).toContain("h");
	});

	it("passes frontierOrder through the async entry points", async () => {
		const graph = hubAndChain();
		const asyncGraph = wrapAsync(graph);
		for (const run of [baseAsync, domeAsync]) {
			const turns = await run(asyncGraph, seeds("a0", "h"), { maxNodes: 6 });
			expect(turns.visitedPerFrontier[1]).toContain("h");
			const shared = await run(asyncGraph, seeds("a0", "h"), {
				maxNodes: 6,
				frontierOrder: "global-minimum",
			});
			expect(shared.visitedPerFrontier[1]).not.toContain("h");
		}
	});
});
