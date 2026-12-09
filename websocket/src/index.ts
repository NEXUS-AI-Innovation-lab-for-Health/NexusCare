import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { createServer as createHttpsServer } from 'https';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import * as fs from 'fs';
import { ClientToServerEvents, ServerToClientEvents } from './types';
import { saveMessage, getMessagesForRoom } from './services/db.service';
import { verifyToken, isOriginAllowed } from './auth';
import type { AuthUser } from './auth';
import { canAccessRoom } from './services/access.service';
import { isMeetingRoom, markArrival, markDeparture } from './services/attendance.service';

type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

const app = express();

app.use(cors({
    origin: (origin, cb) => cb(null, isOriginAllowed(origin)),
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Vérifier si les certificats SSL existent
const certPath = '/app/certs/cert.pem';
const keyPath = '/app/certs/key.pem';
let server: ReturnType<typeof createServer> | ReturnType<typeof createHttpsServer>;
let isHttps = false;

if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    const httpsOptions = {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
    };
    server = createHttpsServer(httpsOptions, app);
    isHttps = true;
    console.log('SSL certificates loaded, HTTPS enabled');
} else {
    server = createServer(app);
    console.log('SSL certificates not found, running in HTTP mode');
}

const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
    cors: {
        origin: (origin, cb) => cb(null, isOriginAllowed(origin)),
        methods: ["GET", "POST"]
    }
});

// Authentification : le client doit fournir le JWT émis par rest-api (handshake.auth.token).
io.use((socket, next) => {
    const user = verifyToken(socket.handshake.auth?.token as string | undefined);
    if (!user) return next(new Error('unauthorized'));
    (socket.data as any).user = user;
    next();
});

io.on('connection', (socket: AppSocket) => {
    console.log(`[CONNEXION] Nouvel utilisateur: ${socket.id}`);

    const user = (socket.data as any).user as AuthUser;

    // Vérifications en cours ou faites pour ce socket : le client envoie « announce-name »
    // juste après « join-room », les deux doivent attendre la même réponse.
    const access = new Map<string, Promise<boolean>>();
    const isAllowed = (roomId: string) => {
        let pending = access.get(roomId);
        if (!pending) {
            pending = canAccessRoom(roomId, user);
            access.set(roomId, pending);
        }
        return pending;
    };

    // La signalisation WebRTC n'est relayée qu'entre deux sockets présents dans un même salon.
    const sharesRoomWith = (toId: string) =>
        [...socket.rooms].some((room) => room !== socket.id && io.sockets.adapter.rooms.get(room)?.has(toId));

    // US-42 : départ enregistré quand la personne n'a plus aucune connexion dans la salle.
    const recordDeparture = (room: string) => {
        if (room === socket.id || !isMeetingRoom(room)) return;
        const stillThere = [...(io.sockets.adapter.rooms.get(room) ?? [])].some((id) =>
            id !== socket.id && (io.sockets.sockets.get(id)?.data as any)?.user?.id === user.id);
        if (!stillThere) void markDeparture(room, user.id);
    };

    socket.on('join-room', async (roomId: string) => {
        access.delete(roomId);
        if (!(await isAllowed(roomId))) {
            console.warn(`[ACCES] Salon ${roomId} refusé à l'utilisateur ${user.id}`);
            return;
        }
        socket.join(roomId);
        if (isMeetingRoom(roomId)) await markArrival(roomId, user.id);

        const activeUsers: string[] = [];
        const room = io.sockets.adapter.rooms.get(roomId);

        if (room) {
            room.forEach((socketId) => {
                if (socketId !== socket.id) {
                    activeUsers.push(socketId);
                }
            });
        }

        socket.emit('get-existing-users', activeUsers);

        const messages = await getMessagesForRoom(roomId);
        if (messages) {
            socket.emit('message-history', messages);
        }

        socket.broadcast.to(roomId).emit('user-joined', socket.id);
    });

    socket.on('disconnecting', () => {
        console.log(`[DECONNEXION] Utilisateur: ${socket.id}`);
        // 'disconnecting' se déclenche avant que le socket quitte ses rooms
        // on peut donc diffuser aux rooms concernées
        for (const room of socket.rooms) {
            if (room !== socket.id) {
                recordDeparture(room);
                socket.broadcast.to(room).emit('user-left', socket.id);
            }
        }
    });

    socket.on('sending-offer', (offer, toId) => {
        if (!sharesRoomWith(toId)) return;
        console.log(`[SIGNALING] Offer reçue de ${socket.id} à destination de ${toId}`);

        socket.to(toId).emit('receiving-offer', offer, socket.id);
    });

    socket.on('sending-answer', (answer, toId) => {
        if (!sharesRoomWith(toId)) return;
        console.log(`[SIGNALING] reponse reçue de ${socket.id} à ${toId}`);

        socket.to(toId).emit('receiving-answer', answer, socket.id);
    });

    socket.on('sending-ice-candidate', (candidate, toId) => {
        if (!sharesRoomWith(toId)) return;
        console.log(`[SIGNALING] ICE Candidate reçu de ${socket.id} à destination de ${toId}`);

        socket.to(toId).emit('receiving-ice-candidate', candidate, socket.id);
    });

    socket.on('announce-name', async (name: string, roomId: string) => {
        if (!(await isAllowed(roomId))) return;
        socket.broadcast.to(roomId).emit('participant-announced-name', socket.id, name);
    });

    // US-11 : l'état du micro et de la caméra est montré aux autres participants.
    socket.on('media-state', async (state, roomId: string) => {
        if (!(await isAllowed(roomId)) || !socket.rooms.has(roomId)) return;
        socket.broadcast.to(roomId).emit('participant-media-state', socket.id, { mic: !!state?.mic, cam: !!state?.cam });
    });

    socket.on('leave-room', (roomId: string) => {
        if (socket.rooms.has(roomId)) recordDeparture(roomId);
        access.delete(roomId);
        socket.leave(roomId);
    });

    socket.on('send-chat-message', async (content, roomId, _senderIdFromClient) => {
        // L'identité de l'expéditeur vient du jeton, jamais du client (anti-usurpation).
        const senderId = user.id;
        // Revérifié à chaque envoi : un participant retiré ne peut plus écrire.
        if (!(await canAccessRoom(roomId, user))) {
            console.warn(`[ACCES] Message refusé dans ${roomId} pour l'utilisateur ${senderId}`);
            return;
        }
        console.log(`[CHAT] Message de ${senderId} dans room ${roomId}: ${content}`);

        try {
            await saveMessage(content, senderId, roomId);
        } catch (err) {
            console.error('[CHAT] Failed to persist message:', err);
        }

        // Toujours diffuser même si la persistance échoue
        socket.broadcast.to(roomId).emit('receive-chat-message', content, senderId, new Date());
    });
}
);

const PORT = process.env.PORT || 4000;

server.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Serveur de signalisation démarré sur ${isHttps ? 'https' : 'http'}://0.0.0.0:${PORT}`);
});
