import { io } from 'socket.io-client';
export const socket = io(import.meta.env.VITE_SERVER_URL || 'http://localhost:5000', { autoConnect: false, transports: ['websocket', 'polling'], auth: cb => cb({ token: localStorage.getItem('urbansignal_token') || undefined }) });
