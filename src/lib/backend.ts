import { ADMIN_EMAIL } from '../shared/constants';
import type { AdminService } from '../shared/repository';
import type { Announcement, AppConfig } from '../shared/types';
import { generateId } from '../shared/validation';
import { isFirebaseConfigured } from './firebase';
import { firebaseAdminService, firebaseAuthService, firebaseRepository } from './firebaseRepository';
import { localAuthService, localRepository } from './localRepository';
import { isSupabaseConfigured } from './supabase';
import { supabaseAuthService, supabaseRepository } from './supabaseRepository';

const LOCAL_DEFAULT_CONFIG: AppConfig = {
  id: 'global',
  maintenanceBanner: false,
  maintenanceMessage: '',
  allowStarterTemplates: true,
  defaultDailyAvailableMinutes: 240,
  supportEmail: ADMIN_EMAIL,
  updatedBy: '',
  updatedAt: new Date(0).toISOString(),
};

const fallbackAdminService: AdminService = {
  async listStudents() {
    return [];
  },
  async getStudentSummary(profile) {
    return {
      profile,
      subjectCount: 0,
      chapterCount: 0,
      completedChapters: 0,
      taskCount: 0,
      completedTasks: 0,
      backlogCount: 0,
      focusSessionCount: 0,
      totalFocusedSeconds: 0,
      revisionCount: 0,
      testResultCount: 0,
    };
  },
  async listAnnouncements() {
    try {
      return JSON.parse(localStorage.getItem('scholarx_announcements_v1') || '[]') as Announcement[];
    } catch {
      return [];
    }
  },
  async listActiveAnnouncements() {
    const all = await this.listAnnouncements();
    return all.filter((a) => a.active);
  },
  async saveAnnouncement(data) {
    const all = await this.listAnnouncements();
    const now = new Date().toISOString();
    const existing = data.id ? all.find((a) => a.id === data.id) : undefined;
    const record: Announcement = {
      id: data.id ?? generateId(),
      title: data.title.trim(),
      message: data.message.trim(),
      tone: data.tone,
      active: data.active,
      createdBy: existing?.createdBy ?? data.createdBy,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const next = existing ? all.map((a) => (a.id === record.id ? record : a)) : [record, ...all];
    localStorage.setItem('scholarx_announcements_v1', JSON.stringify(next));
    return record;
  },
  async deleteAnnouncement(id) {
    const all = await this.listAnnouncements();
    localStorage.setItem('scholarx_announcements_v1', JSON.stringify(all.filter((a) => a.id !== id)));
  },
  async getAppConfig() {
    try {
      const raw = localStorage.getItem('scholarx_app_config_v1');
      return raw ? (JSON.parse(raw) as AppConfig) : LOCAL_DEFAULT_CONFIG;
    } catch {
      return LOCAL_DEFAULT_CONFIG;
    }
  },
  async saveAppConfig(config) {
    const record: AppConfig = { ...config, id: 'global', updatedAt: new Date().toISOString() };
    localStorage.setItem('scholarx_app_config_v1', JSON.stringify(record));
    return record;
  },
};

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

export const adminService: AdminService = isSupabaseConfigured
  ? fallbackAdminService
  : isFirebaseConfigured
    ? firebaseAdminService
    : fallbackAdminService;

export const backendMode = isSupabaseConfigured
  ? 'supabase'
  : isFirebaseConfigured
    ? 'firebase'
    : 'local';
