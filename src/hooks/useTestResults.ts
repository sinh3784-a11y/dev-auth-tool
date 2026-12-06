import { useSyncExternalStore } from 'react'
import {
  getTestResults,
  resetTestResults,
  subscribeTestResults,
} from '../stores/testRunStore'

export const useTestResults = () => {
  const results = useSyncExternalStore(
    subscribeTestResults,
    getTestResults,
    getTestResults,
  )
  return { results, resetResults: resetTestResults }
}
