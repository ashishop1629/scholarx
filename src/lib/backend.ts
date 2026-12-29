import { isSupabaseConfigured } from './supabase';
import { localAuthService, localRepository } from './localRepository';
import { supabaseAuthService, supabaseRepository } from './supabaseRepository';

export const authService = isSupabaseConfigured ? supabaseAuthService : localAuthService;
export const dataRepository = isSupabaseConfigured ? supabaseRepository : localRepository;
export const backendMode = isSupabaseConfigured ? 'supabase' : 'local';
