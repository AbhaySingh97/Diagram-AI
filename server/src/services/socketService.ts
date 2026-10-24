import { Server, Socket } from 'socket.io';

export interface CollaboratorPeer {
  socketId: string;
  userId: string;
  name: string;
  avatar?: string;
  color: string;
  cursor?: { x: number; y: number };
  lastActive: number;
}

const PEER_COLORS = [
  '#0284c7', // Sky blue
  '#16a34a', // Emerald green
  '#ea580c', // Orange
  '#9333ea', // Purple
  '#e11d48', // Rose
  '#ca8a04', // Amber
  '#0d9488', // Teal
  '#4f46e5'  // Indigo
];

// In-memory room tracking: diagramId -> Map<socketId, CollaboratorPeer>
const diagramRooms = new Map<string, Map<string, CollaboratorPeer>>();
// Socket to diagram room reverse index: socketId -> diagramId
const socketToDiagram = new Map<string, string>();

let ioInstance: Server | null = null;

export function initSocketService(io: Server): void {
  ioInstance = io;

  io.on('connection', (socket: Socket) => {
    // 1. Join Diagram Session
    socket.on('join-diagram', (data: { diagramId: string; user?: { id?: string; name?: string; avatar?: string; color?: string } }) => {
      const diagramId = (data?.diagramId || 'default-diagram').trim();
      const rawUser = data?.user || {};
      const userId = rawUser.id || `anon-${socket.id.slice(0, 6)}`;
      const name = rawUser.name || `User ${socket.id.slice(0, 4)}`;

      // Pick color based on socket hash if not specified
      const color = rawUser.color || PEER_COLORS[Math.abs(hashString(socket.id)) % PEER_COLORS.length];

      // Leave previous room if any
      const existingRoom = socketToDiagram.get(socket.id);
      if (existingRoom && existingRoom !== diagramId) {
        socket.leave(`diagram:${existingRoom}`);
        const prevPeers = diagramRooms.get(existingRoom);
        if (prevPeers) {
          prevPeers.delete(socket.id);
          socket.to(`diagram:${existingRoom}`).emit('peer-left', { socketId: socket.id, userId });
        }
      }

      socket.join(`diagram:${diagramId}`);
      socketToDiagram.set(socket.id, diagramId);

      if (!diagramRooms.has(diagramId)) {
        diagramRooms.set(diagramId, new Map());
      }

      const roomPeers = diagramRooms.get(diagramId)!;
      const peer: CollaboratorPeer = {
        socketId: socket.id,
        userId,
        name,
        avatar: rawUser.avatar,
        color,
        lastActive: Date.now()
      };
      roomPeers.set(socket.id, peer);

      // Send existing peers to newly joined client
      const existingPeersList = Array.from(roomPeers.values()).filter((p) => p.socketId !== socket.id);
      socket.emit('room-peers', existingPeersList);

      // Notify others in room
      socket.to(`diagram:${diagramId}`).emit('peer-joined', peer);
    });

    // 2. Cursor Position Move
    socket.on('cursor-move', (data: { diagramId?: string; x: number; y: number }) => {
      const diagramId = data.diagramId || socketToDiagram.get(socket.id);
      if (!diagramId) return;

      const room = diagramRooms.get(diagramId);
      if (room && room.has(socket.id)) {
        const peer = room.get(socket.id)!;
        peer.cursor = { x: data.x, y: data.y };
        peer.lastActive = Date.now();

        socket.to(`diagram:${diagramId}`).emit('peer-cursor', {
          socketId: socket.id,
          userId: peer.userId,
          name: peer.name,
          color: peer.color,
          x: data.x,
          y: data.y
        });
      }
    });

    // 3. Live Diagram Architecture Update
    socket.on('diagram-update', (data: { diagramId?: string; xml: string; senderId?: string; description?: string }) => {
      const diagramId = data.diagramId || socketToDiagram.get(socket.id);
      if (!diagramId || !data.xml) return;

      socket.to(`diagram:${diagramId}`).emit('diagram-broadcast', {
        xml: data.xml,
        senderId: data.senderId || socket.id,
        description: data.description || 'Remote teammate updated diagram',
        timestamp: Date.now()
      });
    });

    // 4. Node Lock / Unlock (Concurrency Avoidance)
    socket.on('node-lock', (data: { diagramId?: string; nodeId: string }) => {
      const diagramId = data.diagramId || socketToDiagram.get(socket.id);
      if (!diagramId || !data.nodeId) return;

      socket.to(`diagram:${diagramId}`).emit('node-locked', {
        nodeId: data.nodeId,
        socketId: socket.id
      });
    });

    socket.on('node-unlock', (data: { diagramId?: string; nodeId: string }) => {
      const diagramId = data.diagramId || socketToDiagram.get(socket.id);
      if (!diagramId || !data.nodeId) return;

      socket.to(`diagram:${diagramId}`).emit('node-unlocked', {
        nodeId: data.nodeId,
        socketId: socket.id
      });
    });

    // 5. Disconnect Cleanup
    socket.on('disconnect', () => {
      const diagramId = socketToDiagram.get(socket.id);
      if (diagramId) {
        const room = diagramRooms.get(diagramId);
        if (room) {
          const peer = room.get(socket.id);
          room.delete(socket.id);
          if (room.size === 0) {
            diagramRooms.delete(diagramId);
          }
          socket.to(`diagram:${diagramId}`).emit('peer-left', {
            socketId: socket.id,
            userId: peer?.userId || socket.id
          });
        }
        socketToDiagram.delete(socket.id);
      }
    });
  });
}

export function getRoomPeers(diagramId: string): CollaboratorPeer[] {
  const room = diagramRooms.get(diagramId);
  return room ? Array.from(room.values()) : [];
}

export function broadcastSystemNotice(diagramId: string, message: string): void {
  if (ioInstance) {
    ioInstance.to(`diagram:${diagramId}`).emit('system-notice', {
      message,
      timestamp: Date.now()
    });
  }
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
