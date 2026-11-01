const mongoose = require('mongoose');

/**
 * Enterprise Resilient Database Connection
 * Configured with robust cloud timeouts, connection pooling, and auto-reconnect listeners.
 */
let isConnecting = false;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1 || isConnecting) {
    return mongoose.connection;
  }

  isConnecting = true;
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/Shyvora_cms';

  // Global query timeout safeguard: enforce 30000ms call budget on queries
  mongoose.plugin((schema) => {
    schema.pre(['find', 'findOne', 'findOneAndUpdate', 'countDocuments', 'aggregate'], function() {
      if (typeof this.maxTimeMS === 'function') {
        this.maxTimeMS(30000);
      }
    });
  });

  // Reconnection & lifecycle listeners
  mongoose.connection.on('disconnected', () => {
    console.warn('[DATABASE] Mongoose connection lost. Attempting auto-reconnect...');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('[DATABASE] Mongoose reconnected successfully.');
  });

  mongoose.connection.on('error', (err) => {
    console.error('[DATABASE] Mongoose connection error:', err.message);
  });

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 30000, // 30s cloud handshake budget
      socketTimeoutMS: 45000,          // 45s socket budget
      maxPoolSize: 50,                // Connection pooling limit
      minPoolSize: 1,                 // Fast cold start
      retryWrites: true,
      w: 'majority',                  // Multi-AZ quorum commit (Zero Data Loss)
      journal: true,                  // fsync journal commit
      wtimeoutMS: 10000
    });

    isConnecting = false;
    console.log('Database connected successfully');
    return conn;
  } catch (error) {
    isConnecting = false;
    console.error(`Database connection error: ${error.message}`);
    // Auto-retry connection in 5 seconds
    setTimeout(() => {
      console.log('[DATABASE] Retrying MongoDB connection...');
      connectDB();
    }, 5000);
  }
};

module.exports = connectDB;
