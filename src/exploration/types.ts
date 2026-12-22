/**
 * Expansion algorithm types.
 *
 * These types define the contracts for bidirectional exploration algorithms
 * that discover paths between seed nodes.
 */

import type { ComputeBackend } from "../gpu/types";
import type { GraphwiseGPURoot } from "../gpu/root";
import type { NodeId, NodeData, EdgeData, ReadableGraph } from "../graph";

/**
 * Role of a seed node in exploration.
 */
export type SeedRole = "source" | "target" | "bidirectional";

/**
 * A seed node for exploration.
 */
export interface Seed {
	/** Node identifier */
	readonly id: NodeId;
	/** Optional role - default is 'bidirectional' */
	readonly role?: SeedRole;
}

/**
 * Context provided to priority functions.
 */
export interface PriorityContext<
	N extends NodeData = NodeData,
	E extends EdgeData = EdgeData,
> {
	/** The source graph */
	readonly graph: ReadableGraph<N, E>;
	/** Degree of the node being prioritised */
	readonly degree: number;
	/** Index of the frontier this node belongs to */
	readonly frontierIndex: number;
	/** Map of node ID to frontier index that visited it */
	readonly visitedByFrontier: ReadonlyMap<NodeId, number>;
	/** Set of all visited nodes */
	readonly allVisited: ReadonlySet<NodeId>;
	/** Paths discovered so far */
	readonly discoveredPaths: readonly ExplorationPath[];
	/** Current iteration number */
	readonly iteration: number;
	/** Optional MI score (for REACH phase 2) */
	readonly mi?: number;
}

/**
 * Function that computes exploration priority for a node.
 * Lower values = higher priority (expanded first).
 */
export type PriorityFunction<
	N extends NodeData = NodeData,
	E extends EdgeData = EdgeData,
> = (nodeId: NodeId, context: PriorityContext<N, E>) => number;

/**
 * Context provided to batch priority functions for batch processing.
 */
export interface BatchPriorityContext<
	N extends NodeData = NodeData,
	E extends EdgeData = EdgeData,
> {
	/** The source graph */
	readonly graph: ReadableGraph<N, E>;
	/** Set of all visited nodes */
	readonly visited: ReadonlySet<NodeId>;
	/** Map of node ID to frontier index that visited it */
	readonly visitedByFrontier: ReadonlyMap<NodeId, number>;
	/** Frontier ID for the current batch */
	readonly frontierId: number;
	/** Paths discovered so far (for REACH-style algorithms) */
	readonly discoveredPaths: readonly ExplorationPath[];
	/** Optional GPU backend selection */
	readonly backend?: ComputeBackend;
	/** Optional TypeGPU root for GPU acceleration */
	readonly root?: GraphwiseGPURoot;
}

/**
 * Function that computes priorities for multiple nodes at once.
 * Returns a Map of node ID to priority (lower values = higher priority).
 */
export type BatchPriorityFunction<
	N extends NodeData = NodeData,
	E extends EdgeData = EdgeData,
> = (
	candidates: readonly NodeId[],
	context: BatchPriorityContext<N, E>,
) => ReadonlyMap<NodeId, number>;

/**
 * A path discovered by bidirectional exploration.
 */
export interface ExplorationPath {
	/** Source seed */
	readonly fromSeed: Seed;
	/** Target seed */
	readonly toSeed: Seed;
	/** Nodes in the path (inclusive of endpoints) */
	readonly nodes: readonly NodeId[];
	/** Optional salience score */
	readonly salience?: number;
}

/**
 * Statistics from exploration.
 */
export interface ExplorationStats {
	/** Total iterations */
	readonly iterations: number;
	/** Total nodes visited */
	readonly nodesVisited: number;
	/** Total edges traversed */
	readonly edgesTraversed: number;
	/** Paths discovered */
	readonly pathsFound: number;
	/** Expansion duration in milliseconds */
	readonly durationMs: number;
	/** Algorithm name */
	readonly algorithm: string;
	/** Termination reason */
	readonly termination: "exhausted" | "limit" | "collision" | "error";
}

/**
 * Result of an exploration algorithm.
 */
export interface ExplorationResult {
	/** All discovered paths */
	readonly paths: readonly ExplorationPath[];
	/** Nodes sampled during exploration */
	readonly sampledNodes: ReadonlySet<NodeId>;
	/** Edges sampled during exploration */
	readonly sampledEdges: ReadonlySet<readonly [NodeId, NodeId]>;
	/** Nodes visited per frontier */
	readonly visitedPerFrontier: readonly ReadonlySet<NodeId>[];
	/** Expansion statistics */
	readonly stats: ExplorationStats;
}

/**
 * How the next frontier to expand is chosen.
 *
 * - `"in-turn"`: seed frontiers take turns in seed order, a frontier with nothing left being skipped, and each expands its own lowest-priority node.
 * - `"global-minimum"`: the frontier holding the lowest priority of any queue expands next, ties by seed order. A seed whose nodes never rank lowest may never be expanded.
 *
 * Under either, equal priorities within a frontier are expanded in the order they were queued.
 */
export type FrontierOrder = "in-turn" | "global-minimum";

/**
 * Configuration for exploration algorithms.
 */
export interface ExplorationConfig<
	N extends NodeData = NodeData,
	E extends EdgeData = EdgeData,
> {
	/** Maximum number of nodes to visit (0 = unlimited) */
	readonly maxNodes?: number;
	/** Maximum number of iterations (0 = unlimited) */
	readonly maxIterations?: number;
	/** Maximum paths to discover before stopping (0 = unlimited) */
	readonly maxPaths?: number;
	/** How the next frontier is chosen (default `"in-turn"`). The uniform phase of `uniformFraction` always takes turns. */
	readonly frontierOrder?: FrontierOrder;
	/** Custom priority function */
	readonly priority?: PriorityFunction<N, E>;
	/** Custom batch priority function for batch processing */
	readonly batchPriority?: BatchPriorityFunction<N, E>;
	/** Batch priority function for GPU acceleration */
	readonly batchPriorityGPU?: BatchPriorityFunction<N, E>;
	/**
	 * Uniform-then-priority hybrid: the fraction of `maxNodes`, in [0, 1], spent on uniform breadth-first expansion (standard BFS's discovery-order priority) before the configured priority takes over. Once `floor(uniformFraction * maxNodes)` nodes have been visited, every queued node is re-scored with the configured priority, so the method continues over the frontier the uniform phase left.
	 *
	 * 0 (the default) is the configured method and 1 is standard BFS. A value above 0 requires a positive `maxNodes`; a value outside [0, 1] or one without `maxNodes` throws a `RangeError`.
	 */
	readonly uniformFraction?: number;
	/** Random seed for reproducibility */
	readonly seed?: number;
	/** Enable debug logging */
	readonly debug?: boolean;
}
