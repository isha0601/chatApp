const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Store connected users and message history
const users = {};
const messageHistory = [];
const MAX_HISTORY = 50;

io.on('connection', (socket) => {
  console.log(`🔌 New connection: ${socket.id}`);

  // Handle user joining
  socket.on('user:join', (username) => {
    users[socket.id] = {
      id: socket.id,
      username: username.trim(),
      joinedAt: new Date()
    };

    console.log(`✅ ${username} joined`);

    // Send message history to the new user
    socket.emit('history', messageHistory);

    // Notify all users
    io.emit('user:list', Object.values(users));
    io.emit('system:message', {
      text: `${username} joined the chat`,
      timestamp: new Date().toISOString()
    });
  });

  // Handle chat messages
  socket.on('message:send', (data) => {
    const user = users[socket.id];
    if (!user) return;

    const message = {
      id: Date.now(),
      userId: socket.id,
      username: user.username,
      text: data.text,
      timestamp: new Date().toISOString()
    };

    // Store in history
    messageHistory.push(message);
    if (messageHistory.length > MAX_HISTORY) {
      messageHistory.shift();
    }

    // Broadcast to all
    io.emit('message:receive', message);
    console.log(`💬 [${user.username}]: ${data.text}`);
  });

  // Handle typing indicator
  socket.on('typing:start', () => {
    const user = users[socket.id];
    if (user) {
      socket.broadcast.emit('typing:update', {
        userId: socket.id,
        username: user.username,
        isTyping: true
      });
    }
  });

  socket.on('typing:stop', () => {
    socket.broadcast.emit('typing:update', {
      userId: socket.id,
      isTyping: false
    });
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    const user = users[socket.id];
    if (user) {
      console.log(`❌ ${user.username} disconnected`);
      delete users[socket.id];
      io.emit('user:list', Object.values(users));
      io.emit('system:message', {
        text: `${user.username} left the chat`,
        timestamp: new Date().toISOString()
      });
    }
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    users: Object.keys(users).length,
    timestamp: new Date().toISOString()
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Chat server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
});
