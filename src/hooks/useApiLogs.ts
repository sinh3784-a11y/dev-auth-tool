import { useSyncExternalStore } from 'react'
import {
  clearApiLogs,
  getApiLogs,
  subscribeApiLogs,
} from '../stores/apiLogStore'

export const useApiLogs = () => {
  const logs = useSyncExternalStore(subscribeApiLogs, getApiLogs, getApiLogs)
  return { logs, clearLogs: clearApiLogs }
}
