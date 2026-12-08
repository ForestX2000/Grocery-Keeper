import { useEffect, useRef, useCallback, useState } from 'react'
import { useAuthStore } from '../store/authStore'

type WebSocketMessage = {
  type: string
  [key: string]: any
}

type MessageHandler = (message: WebSocketMessage) => void

export function useWebSocket(rooms: string[] = [], onMessage?: MessageHandler) {
  const { accessToken } = useAuthStore()
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const messageHandlerRef = useRef(onMessage)

  // Keep handler reference up to date
  useEffect(() => {
    messageHandlerRef.current = onMessage
  }, [onMessage])

  const connect = useCallback(() => {
    if (!accessToken) return

    const wsUrl = `${import.meta.env.VITE_WS_URL || 'ws://localhost:8000'}/api/v1/ws/notifications?token=${accessToken}`

    try {
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        console.log('[WS] Connected')
        setIsConnected(true)

        // Subscribe to rooms
        rooms.forEach(room => {
          ws.send(JSON.stringify({ type: 'subscribe', room }))
        })
      }

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          messageHandlerRef.current?.(message)
        } catch (error) {
          console.error('[WS] Failed to parse message:', error)
        }
      }

      ws.onclose = () => {
        console.log('[WS] Disconnected')
        setIsConnected(false)
        wsRef.current = null

        // Reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          connect()
        }, 3000)
      }

      ws.onerror = (error) => {
        console.error('[WS] Error:', error)
      }
    } catch (error) {
      console.error('[WS] Failed to create connection:', error)
    }
  }, [accessToken, rooms])

  const send = useCallback((message: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message))
    }
  }, [])

  const subscribe = useCallback((room: string) => {
    send({ type: 'subscribe', room })
  }, [send])

  const unsubscribe = useCallback((room: string) => {
    send({ type: 'unsubscribe', room })
  }, [send])

  useEffect(() => {
    connect()

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [connect])

  return {
    isConnected,
    send,
    subscribe,
    unsubscribe,
  }
}