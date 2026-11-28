/**
 * Standard BFS (Breadth-First Search) exploration.
 *
 * Simplest baseline: FIFO order based on discovery iteration.
 * All nodes at the same frontier are explored in discovery order.
 */

import type { NodeData, EdgeData, ReadableGraph } from "../graph";
import type { AsyncReadableGraph } from "../graph/async-interfaces";
import type { Seed, ExplorationResult, ExplorationConfig } from "./types";
import { base, baseAsync } from "./base";
import { bfsPriority } from "./base-core";
import type { AsyncExpansionConfig } from "./base";

/**
 * Run standard BFS exploration (FIFO discovery order).
 *
 * @param graph - Source graph
 * @param seeds - Seed nodes for exploration
 * @param config - Expansion configuration
 * @returns Expansion result with discovered paths
 */
export function standardBfs<N extends NodeData, E extends EdgeData>(
	graph: ReadableGraph<N, E>,
	seeds: readonly Seed[],
	config?: ExplorationConfig<N, E>,
): ExplorationResult {
	return base(graph, seeds, {
		...config,
		priority: bfsPriority,
	});
}

/**
 * Run standard BFS exploration asynchronously (FIFO discovery order).
 *
 * @param graph - Async source graph
 * @param seeds - Seed nodes for exploration
 * @param config - Expansion and async runner configuration
 * @returns Promise resolving to the exploration result
 */
export async function standardBfsAsync<N extends NodeData, E extends EdgeData>(
	graph: AsyncReadableGraph<N, E>,
	seeds: readonly Seed[],
	config?: AsyncExpansionConfig<N, E>,
): Promise<ExplorationResult> {
	return baseAsync(graph, seeds, { ...config, priority: bfsPriority });
}
