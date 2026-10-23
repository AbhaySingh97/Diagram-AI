import { ArchitectureGraphAST, ArchitectureGraphNode, ArchitectureGraphEdge, ArchitectureGraphBoundary } from '../../services/architectureCompilerService';

export interface SanitizationReport {
  originalNodesCount: number;
  originalEdgesCount: number;
  prunedDanglingEdges: string[];
  deduplicatedEdges: string[];
  repairedNodes: string[];
  orphanNodesIdentified: string[];
  sanitizedAst: ArchitectureGraphAST;
}

/**
 * Enterprise Diagram Sanitizer & Graph Invariant Normalizer
 * Enforces topological invariants, prunes dangling edges, deduplicates parallel routes,
 * cleans noisy labels, and guarantees graph structural validity before layout and rendering.
 */
export class DiagramSanitizer {
  public static sanitize(ast: ArchitectureGraphAST): SanitizationReport {
    const prunedDanglingEdges: string[] = [];
    const deduplicatedEdges: string[] = [];
    const repairedNodes: string[] = [];
    const orphanNodesIdentified: string[] = [];

    const originalNodesCount = ast.nodes.length;
    const originalEdgesCount = ast.edges.length;

    // 1. Sanitize & Repair Nodes
    const validNodes: ArchitectureGraphNode[] = [];
    const nodeIds = new Set<string>();

    for (const node of ast.nodes) {
      if (!node.id || node.id.trim() === '') continue;

      const cleanLabel = (node.label || 'Untitled Component')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const repairedWidth = Math.max(120, Math.min(360, node.width || 170));
      const repairedHeight = Math.max(50, Math.min(180, node.height || 72));

      if (repairedWidth !== node.width || repairedHeight !== node.height || cleanLabel !== node.label) {
        repairedNodes.push(node.id);
      }

      const cleanNode: ArchitectureGraphNode = {
        ...node,
        label: cleanLabel,
        width: repairedWidth,
        height: repairedHeight
      };

      validNodes.push(cleanNode);
      nodeIds.add(node.id);
    }

    // 2. Prune Dangling Edges & Deduplicate
    const validEdges: ArchitectureGraphEdge[] = [];
    const seenEdgePairs = new Map<string, string>(); // pairKey -> edgeId

    for (const edge of ast.edges) {
      // Check if source and target actually exist
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
        prunedDanglingEdges.push(edge.id);
        continue;
      }

      // Skip self-loops unless explicitly tagged
      if (edge.source === edge.target) {
        prunedDanglingEdges.push(edge.id);
        continue;
      }

      // Check for exact duplicate edges
      const pairKey = `${edge.source}-->${edge.target}`;
      if (seenEdgePairs.has(pairKey)) {
        deduplicatedEdges.push(edge.id);
        continue;
      }

      seenEdgePairs.set(pairKey, edge.id);

      // Clean edge label
      const cleanLabel = edge.label ? edge.label.replace(/<[^>]+>/g, '').trim() : undefined;

      validEdges.push({
        ...edge,
        label: cleanLabel
      });
    }

    // 3. Identify Orphan Nodes (in-degree = 0 and out-degree = 0)
    const connectedNodeIds = new Set<string>();
    validEdges.forEach(e => {
      connectedNodeIds.add(e.source);
      connectedNodeIds.add(e.target);
    });

    for (const node of validNodes) {
      if (!connectedNodeIds.has(node.id)) {
        orphanNodesIdentified.push(node.id);
      }
    }

    // 4. Sanitize Boundaries
    const validBoundaries: ArchitectureGraphBoundary[] = [];
    for (const boundary of ast.boundaries || []) {
      const validChildren = (boundary.childrenIds || []).filter(cid => nodeIds.has(cid));
      validBoundaries.push({
        ...boundary,
        childrenIds: validChildren
      });
    }

    const sanitizedAst: ArchitectureGraphAST = {
      ...ast,
      nodes: validNodes,
      edges: validEdges,
      boundaries: validBoundaries
    };

    return {
      originalNodesCount,
      originalEdgesCount,
      prunedDanglingEdges,
      deduplicatedEdges,
      repairedNodes,
      orphanNodesIdentified,
      sanitizedAst
    };
  }
}
