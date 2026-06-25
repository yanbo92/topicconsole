import { useState, useCallback } from 'react'
import { toast } from 'sonner'

import { useI18n } from '@/shared/lib/i18n'

interface UseConnectionTestReturn {
  testing: boolean
  testResult: string | null
  runTest: (testFn: () => Promise<void>) => Promise<boolean>
  resetResult: () => void
}

export function useConnectionTest(): UseConnectionTestReturn {
  const { t } = useI18n()
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<string | null>(null)

  const runTest = useCallback(async (testFn: () => Promise<void>): Promise<boolean> => {
    setTesting(true)
    setTestResult(null)
    try {
      await testFn()
      setTestResult('Connection successful')
      return true
    } catch (err) {
      const message = String(err)
      setTestResult(message)
      // The full diagnostic (including the raw broker response) lives in the
      // inline result area; the toast just flags that it failed with the
      // first-line cause.
      toast.error(t('Connection failed'), { description: message.split('\n')[0] })
      return false
    } finally {
      setTesting(false)
    }
  }, [t])

  const resetResult = useCallback(() => {
    setTestResult(null)
  }, [])

  return { testing, testResult, runTest, resetResult }
}
