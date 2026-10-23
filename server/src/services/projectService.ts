import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface CreateProjectInput {
  name: string;
  description?: string;
  visibility?: 'PRIVATE' | 'TEAM' | 'PUBLIC';
  teamId?: string;
}

export interface CreateDiagramInput {
  projectId: string;
  title: string;
  description?: string;
  currentXml: string;
  graphAst?: any;
  canvasMode?: 'precision' | 'drawio';
  thumbnail?: string;
}

/**
 * Enterprise Project, Diagram, and Version Control Service
 */
export class ProjectService {
  // ── Project Management ────────────────────────────────────────────────────────

  public static async createProject(userId: string, input: CreateProjectInput) {
    const slug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-') + '-' + Math.random().toString(36).substring(2, 6);

    return prisma.project.create({
      data: {
        name: input.name,
        description: input.description,
        slug,
        userId,
        teamId: input.teamId || null,
        visibility: input.visibility || 'PRIVATE'
      },
      include: {
        diagrams: {
          select: { id: true, title: true, updatedAt: true, canvasMode: true }
        }
      }
    });
  }

  public static async listProjects(userId: string, teamId?: string) {
    return prisma.project.findMany({
      where: teamId
        ? { teamId }
        : {
            OR: [
              { userId },
              { visibility: 'PUBLIC' }
            ]
          },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: {
          select: { diagrams: true }
        }
      }
    });
  }

  public static async getProject(projectId: string, userId: string) {
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [{ userId }, { visibility: 'PUBLIC' }]
      },
      include: {
        diagrams: {
          where: { isArchived: false },
          orderBy: { updatedAt: 'desc' }
        }
      }
    });

    if (!project) throw new Error('Project not found or access denied.');
    return project;
  }

  public static async updateProject(projectId: string, userId: string, updates: Partial<CreateProjectInput>) {
    return prisma.project.update({
      where: { id: projectId, userId },
      data: {
        name: updates.name,
        description: updates.description,
        visibility: updates.visibility
      }
    });
  }

  public static async deleteProject(projectId: string, userId: string) {
    return prisma.project.delete({
      where: { id: projectId, userId }
    });
  }

  // ── Diagram Management ────────────────────────────────────────────────────────

  public static async createDiagram(userId: string, input: CreateDiagramInput) {
    const diagram = await prisma.diagram.create({
      data: {
        projectId: input.projectId,
        userId,
        title: input.title,
        description: input.description,
        currentXml: input.currentXml,
        graphAst: input.graphAst ? JSON.stringify(input.graphAst) : null,
        canvasMode: input.canvasMode || 'precision',
        thumbnail: input.thumbnail
      }
    });

    // Create Initial Version 1 Snapshot
    await prisma.diagramVersion.create({
      data: {
        diagramId: diagram.id,
        userId,
        versionNum: 1,
        commitMsg: 'Initial architecture commit',
        xmlSnapshot: input.currentXml,
        astSnapshot: input.graphAst ? JSON.stringify(input.graphAst) : null
      }
    });

    return diagram;
  }

  public static async getDiagram(diagramId: string, userId: string) {
    const diagram = await prisma.diagram.findFirst({
      where: { id: diagramId },
      include: {
        project: {
          select: { id: true, name: true, userId: true, visibility: true }
        },
        versions: {
          orderBy: { versionNum: 'desc' },
          take: 10,
          select: { id: true, versionNum: true, commitMsg: true, createdAt: true }
        }
      }
    });

    if (!diagram) throw new Error('Diagram not found.');
    if (diagram.userId !== userId && diagram.project.visibility === 'PRIVATE') {
      throw new Error('Access denied to private diagram.');
    }

    return diagram;
  }

  public static async updateDiagram(
    diagramId: string,
    userId: string,
    updates: {
      title?: string;
      description?: string;
      currentXml?: string;
      graphAst?: any;
      canvasMode?: string;
      thumbnail?: string;
      commitMsg?: string;
    }
  ) {
    const current = await prisma.diagram.findUnique({
      where: { id: diagramId }
    });
    if (!current) throw new Error('Diagram not found.');
    if (current.userId !== userId) throw new Error('Unauthorized to modify diagram.');

    const updated = await prisma.diagram.update({
      where: { id: diagramId },
      data: {
        title: updates.title ?? current.title,
        description: updates.description ?? current.description,
        currentXml: updates.currentXml ?? current.currentXml,
        graphAst: updates.graphAst !== undefined ? (typeof updates.graphAst === 'string' ? updates.graphAst : JSON.stringify(updates.graphAst)) : current.graphAst,
        canvasMode: updates.canvasMode ?? current.canvasMode,
        thumbnail: updates.thumbnail ?? current.thumbnail
      }
    });

    // If commit message or XML changed, create a new version snapshot
    if (updates.commitMsg || (updates.currentXml && updates.currentXml !== current.currentXml)) {
      const lastVersion = await prisma.diagramVersion.findFirst({
        where: { diagramId },
        orderBy: { versionNum: 'desc' }
      });
      const nextVersionNum = (lastVersion?.versionNum || 1) + 1;

      await prisma.diagramVersion.create({
        data: {
          diagramId,
          userId,
          versionNum: nextVersionNum,
          commitMsg: updates.commitMsg || `Auto-save snapshot v${nextVersionNum}`,
          xmlSnapshot: updates.currentXml ?? current.currentXml,
          astSnapshot: updates.graphAst ? (typeof updates.graphAst === 'string' ? updates.graphAst : JSON.stringify(updates.graphAst)) : current.graphAst
        }
      });
    }

    return updated;
  }

  public static async deleteDiagram(diagramId: string, userId: string) {
    return prisma.diagram.delete({
      where: { id: diagramId, userId }
    });
  }

  // ── Version Control & Rollback ────────────────────────────────────────────────

  public static async listVersions(diagramId: string, userId: string) {
    await this.getDiagram(diagramId, userId);
    return prisma.diagramVersion.findMany({
      where: { diagramId },
      orderBy: { versionNum: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true } }
      }
    });
  }

  public static async rollbackToVersion(diagramId: string, versionNum: number, userId: string) {
    const targetVersion = await prisma.diagramVersion.findUnique({
      where: {
        diagramId_versionNum: {
          diagramId,
          versionNum
        }
      }
    });

    if (!targetVersion) throw new Error(`Version ${versionNum} not found.`);

    // Update diagram with target version contents and create a rollback snapshot
    return this.updateDiagram(diagramId, userId, {
      currentXml: targetVersion.xmlSnapshot,
      graphAst: targetVersion.astSnapshot ? JSON.parse(targetVersion.astSnapshot) : null,
      commitMsg: `Rollback to version ${versionNum}`
    });
  }

  public static async forkDiagram(diagramId: string, userId: string, targetProjectId: string, newTitle?: string) {
    const source = await prisma.diagram.findUnique({
      where: { id: diagramId }
    });
    if (!source) throw new Error('Source diagram not found.');

    return this.createDiagram(userId, {
      projectId: targetProjectId,
      title: newTitle || `${source.title} (Fork)`,
      description: `Forked from diagram ${source.title}`,
      currentXml: source.currentXml,
      graphAst: source.graphAst ? JSON.parse(source.graphAst) : null,
      canvasMode: source.canvasMode as any,
      thumbnail: source.thumbnail || undefined
    });
  }
}
