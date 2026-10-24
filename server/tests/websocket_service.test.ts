import assert from 'assert';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import express from 'express';
import { initSocketService, getRoomPeers } from '../src/services/socketService';

async function runWebSocketTests() {
  console.log('----------------------------------------------------');
  console.log('⚡ RUNNING REAL-TIME MULTIPLAYER WEBSOCKET TEST SUITE');
  console.log('----------------------------------------------------');

  const app = express();
  const testServer = http.createServer(app);
  const io = new SocketIOServer(testServer, {
    cors: { origin: '*' }
  });

  initSocketService(io);

  await new Promise<void>((resolve) => {
    testServer.listen(0, () => resolve());
  });

  const port = (testServer.address() as any).port;
  const serverUrl = `http://localhost:${port}`;

  let client1: ClientSocket | null = null;
  let client2: ClientSocket | null = null;

  try {
    // Test 1: Multiple clients connect and join diagram room
    console.log('\n[1/5] Testing Diagram Room Join & Peer Discovery...');
    client1 = Client(serverUrl);
    client2 = Client(serverUrl);

    await Promise.all([
      new Promise<void>((res) => client1!.on('connect', () => res())),
      new Promise<void>((res) => client2!.on('connect', () => res()))
    ]);

    assert.ok(client1.connected, 'Client 1 failed to connect');
    assert.ok(client2.connected, 'Client 2 failed to connect');

    // Client 1 joins diagram-alpha
    client1.emit('join-diagram', {
      diagramId: 'diagram-alpha',
      user: { id: 'usr-1', name: 'Alice Enterprise Architect' }
    });

    await new Promise((r) => setTimeout(r, 80));

    // Client 2 joins and should receive Client 1 in room-peers
    const peerJoinPromise = new Promise<any>((resolve) => {
      client1!.on('peer-joined', (peer: any) => resolve(peer));
    });

    const roomPeersPromise = new Promise<any[]>((resolve) => {
      client2!.on('room-peers', (peers: any[]) => resolve(peers));
    });

    client2.emit('join-diagram', {
      diagramId: 'diagram-alpha',
      user: { id: 'usr-2', name: 'Bob Cloud SecOps' }
    });

    const [receivedPeerJoined, receivedRoomPeers] = await Promise.all([
      peerJoinPromise,
      roomPeersPromise
    ]);

    assert.strictEqual(receivedPeerJoined.userId, 'usr-2');
    assert.strictEqual(receivedPeerJoined.name, 'Bob Cloud SecOps');
    assert.strictEqual(receivedRoomPeers.length, 1);
    assert.strictEqual(receivedRoomPeers[0].userId, 'usr-1');

    const peersInRoom = getRoomPeers('diagram-alpha');
    assert.strictEqual(peersInRoom.length, 2);
    console.log('✓ Successfully joined room and exchanged peer registries');

    // Test 2: Real-time Cursor Movement Synchronization
    console.log('\n[2/5] Testing Multi-User Live Cursor Movement...');
    const cursorPromise = new Promise<any>((resolve) => {
      client2!.on('peer-cursor', (data: any) => resolve(data));
    });

    client1.emit('cursor-move', {
      diagramId: 'diagram-alpha',
      x: 350,
      y: 180
    });

    const cursorEvent = await cursorPromise;
    assert.strictEqual(cursorEvent.userId, 'usr-1');
    assert.strictEqual(cursorEvent.x, 350);
    assert.strictEqual(cursorEvent.y, 180);
    console.log('✓ Live cursor position broadcast to room peers');

    // Test 3: Diagram XML Architecture Broadcast
    console.log('\n[3/5] Testing Architecture XML Live Broadcast...');
    const broadcastPromise = new Promise<any>((resolve) => {
      client1!.on('diagram-broadcast', (data: any) => resolve(data));
    });

    const mockXml = '<mxfile><diagram id="1"><mxGraphModel><root><mxCell id="0"/></root></mxGraphModel></diagram></mxfile>';
    client2.emit('diagram-update', {
      diagramId: 'diagram-alpha',
      xml: mockXml,
      description: 'Bob added PostgreSQL cluster'
    });

    const broadcast = await broadcastPromise;
    assert.strictEqual(broadcast.xml, mockXml);
    assert.strictEqual(broadcast.description, 'Bob added PostgreSQL cluster');
    assert.ok(broadcast.timestamp > 0);
    console.log('✓ Architecture delta broadcasted and delivered with timestamp');

    // Test 4: Concurrency Node Lock & Unlock
    console.log('\n[4/5] Testing Component Locking for Concurrency Safety...');
    const lockPromise = new Promise<any>((resolve) => {
      client2!.on('node-locked', (data: any) => resolve(data));
    });

    client1.emit('node-lock', {
      diagramId: 'diagram-alpha',
      nodeId: 'service_auth_gateway'
    });

    const lockEvent = await lockPromise;
    assert.strictEqual(lockEvent.nodeId, 'service_auth_gateway');

    const unlockPromise = new Promise<any>((resolve) => {
      client2!.on('node-unlocked', (data: any) => resolve(data));
    });

    client1.emit('node-unlock', {
      diagramId: 'diagram-alpha',
      nodeId: 'service_auth_gateway'
    });

    const unlockEvent = await unlockPromise;
    assert.strictEqual(unlockEvent.nodeId, 'service_auth_gateway');
    console.log('✓ Component lock and unlock synchronized across sessions');

    // Test 5: Graceful Disconnect & Room Cleanup
    console.log('\n[5/5] Testing Client Disconnect & Room Peer Pruning...');
    const leavePromise = new Promise<any>((resolve) => {
      client1!.on('peer-left', (data: any) => resolve(data));
    });

    client2.disconnect();

    const leaveEvent = await leavePromise;
    assert.strictEqual(leaveEvent.userId, 'usr-2');

    const remainingPeers = getRoomPeers('diagram-alpha');
    assert.strictEqual(remainingPeers.length, 1);
    assert.strictEqual(remainingPeers[0].userId, 'usr-1');
    console.log('✓ Disconnected peer automatically removed from active room');

    console.log('\n----------------------------------------------------');
    console.log('📊 TEST SUMMARY: 5/5 MULTIPLAYER WEBSOCKET TESTS PASSED');
    console.log('----------------------------------------------------');
  } finally {
    if (client1?.connected) client1.disconnect();
    if (client2?.connected) client2.disconnect();
    await new Promise<void>((res) => testServer.close(() => res()));
  }
}

runWebSocketTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ WebSocket Test Failed:', err);
    process.exit(1);
  });
