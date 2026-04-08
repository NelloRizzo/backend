import mongoose from 'mongoose';
import config from './env';

const connectDB = async (): Promise<void> => {
  try {
    await mongoose.connect(config.mongo.uri);
    console.log(`MongoDB connesso: ${mongoose.connection.host}`);
  } catch (err) {
    console.error('Errore di connessione a MongoDB:', err);
    process.exit(1);
  }

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnesso');
  });

  mongoose.connection.on('error', (err) => {
    console.error('Errore MongoDB:', err);
  });
};

export default connectDB;