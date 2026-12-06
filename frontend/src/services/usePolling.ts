import { useEffect, useRef } from 'react'
import { apiRequest } from './api'

export function usePolling<T>(
  path: string,
  onData: (data: T) => void,
  onError?: (error: Error) => void,
  intervalMs = 5000,
) {
  const onDataRef = useRef(onData)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onDataRef.current = onData
    onErrorRef.current = onError
  }, [onData, onError])

  useEffect(() => {
    let active = true
    let inFlight = false

    const refresh = async () => {
      if (inFlight) return
      inFlight = true

      try {
        const data = await apiRequest<T>(path)
        if (active) onDataRef.current(data)
      } catch (error) {
        if (active) {
          onErrorRef.current?.(
            error instanceof Error ? error : new Error('Unable to refresh data.'),
          )
        }
      } finally {
        inFlight = false
      }
    }

    void refresh()

    const timer = window.setInterval(() => {
      void refresh()
    }, intervalMs)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [path, intervalMs])
}
