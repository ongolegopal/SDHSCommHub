import { Server as HttpServer } from 'http';
import { Server as SocketServer, Socket } from 'socket.io';
import { verifyToken } from '../lib/jwt';
import { query } from '../lib/db';

let io: SocketServer;

export function initRealtime(httpServer: HttpServer): SocketServer {
  io = new SocketServer(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    try {
      (socket as any).user = verifyToken(token);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket as any).user;

    // Join a program room for chat
    socket.on('join:program', (programId: string) => {
      socket.join(`program:${programId}`);
    });

    // Join a team room for team chat
    socket.on('join:team', (teamId: string) => {
      socket.join(`team:${teamId}`);
    });

    // Send message to program channel
    socket.on('message:program', async (data: { programId: string; content: string; type?: string }) => {
      const { rows } = await query(
        `INSERT INTO messages (program_id, user_id, content, type)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [data.programId, user.userId, data.content, data.type ?? 'text']
      );
      const msg = rows[0];
      const { rows: userRows } = await query(
        `SELECT name, avatar_url FROM users WHERE id = $1`, [user.userId]
      );
      const payload = { ...msg, sender_name: userRows[0]?.name, sender_avatar: userRows[0]?.avatar_url };
      io.to(`program:${data.programId}`).emit('message:new', payload);
    });

    // Send message to team channel
    socket.on('message:team', async (data: { teamId: string; content: string; type?: string }) => {
      const { rows } = await query(
        `INSERT INTO team_messages (team_id, user_id, content, type)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [data.teamId, user.userId, data.content, data.type ?? 'text']
      );
      const msg = rows[0];
      const { rows: userRows } = await query(`SELECT name, avatar_url FROM users WHERE id = $1`, [user.userId]);
      const payload = { ...msg, sender_name: userRows[0]?.name, sender_avatar: userRows[0]?.avatar_url };
      io.to(`team:${data.teamId}`).emit('team_message:new', payload);
    });

    // Attendance session events
    socket.on('attendance:start', (sessionId: string) => {
      io.to(`program:${sessionId}`).emit('attendance:opened', { sessionId });
    });

    socket.on('disconnect', () => {});
  });

  return io;
}

export function getIo(): SocketServer {
  return io;
}
