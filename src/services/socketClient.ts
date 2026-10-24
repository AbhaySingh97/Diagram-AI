import { io, Socket } from 'socket.io-client';

export interface CollaboratorPeer {
  id: string;
  socketId: string;
  userId: string;
  name: string;
  avatar?: string;
  color: string;
  cursor?: { x: number; y: number };
  lastActive: number;
}

export interface PeerCursorEvent {
  socketId: string;
  userId: string;
  name: string;
  color: string;
  x: number;
  y: number;
}

export interface DiagramBroadcastEvent {
  xml: string;
  senderId: string;
  description: string;
  timestamp: number;
}

class MultiplayerSocketClient {
  private socket: Socket | null = null;
  private currentDiagramId: string | null = null;
  private peers: Map<string, CollaboratorPeer> = new Map();
  private peerChangeListeners: Set<(peers: CollaboratorPeer[]) => void> = new Set();
  private cursorListeners: Set<(cursor: PeerCursorEvent) => void> = new Set();
  private broadcastListeners: Set<(data: DiagramBroadcastEvent) => void> = new Set();
  private lastCursorSent = 0;

  public connect(url?: string): Socket | null {
    if (this.socket && this.socket.connected) {
      return this.socket;
    }

    const backendUrl =
      url ||
      (import.meta as any).env?.VITE_BACKEND_URL ||
      (typeof window !== 'undefined' && window.location.hostname === 'localhost'
        ? 'http://localhost:5000'
        : window.location.origin);

    // Guard against unconfigured or placeholder backend URLs
    if (
      !backendUrl ||
      backendUrl.includes('your-backend-name') ||
      backendUrl.includes('example.com') ||
      backendUrl.includes('placeholder')
    ) {
      return null;
    }

    try {
      this.socket = io(backendUrl, {
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 1,
        reconnectionDelay: 2000,
        timeout: 4000,
        withCredentials: true
      });

      this.socket.on('connect_error', () => {
        if (this.socket) {
          this.socket.disconnect();
          this.socket = null;
        }
      });

      this.setupListeners();
      return this.socket;
    } catch {
      return null;
    }
  }

  private setupListeners(): void {
    if (!this.socket) return;

    // Room Peers on Join
    this.socket.on('room-peers', (initialPeers: CollaboratorPeer[]) => {
      this.peers.clear();
      initialPeers.forEach((p) => {
        p.id = p.id || p.userId || p.socketId;
        this.peers.set(p.socketId, p);
      });
      this.notifyPeerChange();
    });

    // Peer Joined
    this.socket.on('peer-joined', (newPeer: CollaboratorPeer) => {
      newPeer.id = newPeer.id || newPeer.userId || newPeer.socketId;
      this.peers.set(newPeer.socketId, newPeer);
      this.notifyPeerChange();
    });

    // Peer Left
    this.socket.on('peer-left', (data: { socketId: string }) => {
      this.peers.delete(data.socketId);
      this.notifyPeerChange();
    });

    // Live Cursor Moves
    this.socket.on('peer-cursor', (cursorData: PeerCursorEvent) => {
      const existing = this.peers.get(cursorData.socketId);
      if (existing) {
        existing.cursor = { x: cursorData.x, y: cursorData.y };
        existing.lastActive = Date.now();
      }
      this.cursorListeners.forEach((fn) => fn(cursorData));
    });

    // Live Architecture Broadcasts
    this.socket.on('diagram-broadcast', (data: DiagramBroadcastEvent) => {
      this.broadcastListeners.forEach((fn) => fn(data));
    });
  }

  public joinDiagram(
    diagramId: string,
    user?: { id?: string; name?: string; avatar?: string; color?: string }
  ): void {
    if (!this.socket) {
      this.connect();
    }
    this.currentDiagramId = diagramId;
    this.socket?.emit('join-diagram', { diagramId, user });
  }

  public sendCursorMove(x: number, y: number): void {
    if (!this.socket || !this.currentDiagramId) return;

    // Rate-limit outgoing cursor events to ~30fps (33ms)
    const now = Date.now();
    if (now - this.lastCursorSent < 33) return;
    this.lastCursorSent = now;

    this.socket.emit('cursor-move', {
      diagramId: this.currentDiagramId,
      x,
      y
    });
  }

  public broadcastDiagramUpdate(xml: string, description?: string): void {
    if (!this.socket || !this.currentDiagramId) return;

    this.socket.emit('diagram-update', {
      diagramId: this.currentDiagramId,
      xml,
      description
    });
  }

  public lockNode(nodeId: string): void {
    if (!this.socket || !this.currentDiagramId) return;
    this.socket.emit('node-lock', { diagramId: this.currentDiagramId, nodeId });
  }

  public unlockNode(nodeId: string): void {
    if (!this.socket || !this.currentDiagramId) return;
    this.socket.emit('node-unlock', { diagramId: this.currentDiagramId, nodeId });
  }

  public onPeersChange(callback: (peers: CollaboratorPeer[]) => void): () => void {
    this.peerChangeListeners.add(callback);
    callback(Array.from(this.peers.values()));
    return () => {
      this.peerChangeListeners.delete(callback);
    };
  }

  public onCursorChange(callback: (cursor: PeerCursorEvent) => void): () => void {
    this.cursorListeners.add(callback);
    return () => {
      this.cursorListeners.delete(callback);
    };
  }

  public onDiagramBroadcast(callback: (data: DiagramBroadcastEvent) => void): () => void {
    this.broadcastListeners.add(callback);
    return () => {
      this.broadcastListeners.delete(callback);
    };
  }

  private notifyPeerChange(): void {
    const list = Array.from(this.peers.values());
    this.peerChangeListeners.forEach((fn) => fn(list));
  }

  public disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.peers.clear();
  }
}

export const multiplayerClient = new MultiplayerSocketClient();
