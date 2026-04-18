import { MongoClient } from 'mongodb';

const dbName = process.env.MONGODB_DB || 'never_clever';
const options = {};

let clientPromise = null;

function getClientPromise() {
  if (clientPromise) return clientPromise;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Missing environment variable: MONGODB_URI');
  }

  if (process.env.NODE_ENV === 'development') {
    if (!global._mongoClientPromise) {
      const client = new MongoClient(uri, options);
      global._mongoClientPromise = client.connect();
    }
    clientPromise = global._mongoClientPromise;
  } else {
    const client = new MongoClient(uri, options);
    clientPromise = client.connect();
  }
  return clientPromise;
}

export default getClientPromise;

export async function getDb() {
  const c = await getClientPromise();
  return c.db(dbName);
}

export async function getCollections() {
  const db = await getDb();
  return {
    users: db.collection('users'),
    scores: db.collection('scores'),
  };
}

let indexesEnsured = false;
export async function ensureIndexes() {
  if (indexesEnsured) return;
  const { users, scores } = await getCollections();
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    scores.createIndex({ game: 1, score: -1 }),
    scores.createIndex({ userId: 1, game: 1, createdAt: -1 }),
  ]);
  indexesEnsured = true;
}
