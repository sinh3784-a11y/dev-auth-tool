import { notifySessionChanged, withAuthSessionLock } from '../services/authSessionLock'
import { tokenStore } from '../utils/tokenStore'
import { apiClient } from './axios'
import type { AdminUser, User, UserPage } from '../types/user.types'

export const userApi = {
  async getMe(): Promise<User> {
    return (await apiClient.get<User>('/users/me')).data
  },

  async updateMe(name: string): Promise<User> {
    return (await apiClient.patch<User>('/users/me', { name })).data
  },

  async changePassword(payload: {
    currentPassword: string
    newPassword: string
    confirmPassword: string
  }): Promise<void> {
    await withAuthSessionLock(async () => {
      await apiClient.patch('/users/me/password', payload)
      tokenStore.clear('Signed out')
      notifySessionChanged()
    })
  },

  async list(page: number, size: number, search: string, signal?: AbortSignal) {
    return (await apiClient.get<UserPage>('/users', { params: { page, size, search }, signal })).data
  },

  async detail(id: number, signal?: AbortSignal) {
    return (await apiClient.get<AdminUser>(`/users/${id}`, { signal })).data
  },

  async setEnabled(id: number, enabled: boolean) {
    return (await apiClient.patch<AdminUser>(`/users/${id}/status`, { enabled })).data
  },

  async setRole(id: number, role: 'CUSTOMER' | 'STAFF') {
    return (await apiClient.patch<AdminUser>(`/users/${id}/role`, { role })).data
  },
}
