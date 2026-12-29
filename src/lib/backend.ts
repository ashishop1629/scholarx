import { isFirebaseConfigured } from './firebase';
import { firebaseAuthService, firebaseRepository } from './firebaseRepository';
import { localAuthService, localRepository } from './localRepository';
import { isSupabaseConfigured } from './supabase';
import { supabaseAuthService, supabaseRepository } from './supabaseRepository';

export const authService = isSupabaseConfigured
  ? supabaseAuthService
  : isFirebaseConfigured
    ? firebaseAuthService
    : localAuthService;

export const dataRepository = isSupabaseConfigured
  ? supabaseRepository
  : isFirebaseConfigured
    ? firebaseRepository
    : localRepository;

export const backendMode = isSupabaseConfigured
  ? 'supabase'
  : isFirebaseConfigured
    ? 'firebase'
    : 'local';
