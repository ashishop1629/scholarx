import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

// Safely use AsyncStorage persistence on React Native while staying compatible with Firebase TS types.
const getRNPersistence = (FirebaseAuth as unknown as {
  getReactNativePersistence?: (storage: typeof AsyncStorage) => FirebaseAuth.Persistence;
}).getReactNativePersistence;

let authInstance: FirebaseAuth.Auth;
try {
  authInstance = getRNPersistence
    ? FirebaseAuth.initializeAuth(app, { persistence: getRNPersistence(AsyncStorage) })
    : FirebaseAuth.getAuth(app);
} catch {
  authInstance = FirebaseAuth.getAuth(app);
}

export const fbAuth = authInstance;
export const fbDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
