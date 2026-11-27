import { useEffect } from 'react';
import Pusher from 'pusher-js';
import { useAppDispatch } from '../context/AppProvider.jsx';

/**
 * Exercise 2.1 & Slide 26 Code Contract: Leak-Free Real-Time Room Hook.
 * Dependency array is strictly [roomId, dispatch] (never [messages])
 * and explicitly performs unbind_all / unsubscribe / disconnect teardown.
 */
export function useRealtimeRoom(roomId) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!roomId) return undefined;

    const pusherKey = import.meta.env.VITE_PUSHER_KEY;
    const pusherCluster = import.meta.env.VITE_PUSHER_CLUSTER || 'ap1';

    if (pusherKey) {
      dispatch({ type: 'SET_SOCKET_STATUS', payload: 'connecting' });
      const pusher = new Pusher(pusherKey, {
        cluster: pusherCluster,
      });

      const channelName = `room-${roomId}`;
      const channel = pusher.subscribe(channelName);

      pusher.connection.bind('connected', () => {
        dispatch({ type: 'SET_SOCKET_STATUS', payload: 'connected' });
        dispatch({ type: 'INCREMENT_SOCKET_OPENS' });
      });

      const handleIncomingMessage = (data) => {
        dispatch({ type: 'APPEND_MESSAGE', payload: data });
      };

      channel.bind('chat-message', handleIncomingMessage);
      channel.bind('new-message', handleIncomingMessage);
      channel.bind('evidence-updated', (data) => {
        if (data?.document) {
          dispatch({ type: 'UPSERT_EVIDENCE', payload: data.document });
        }
      });

      // Mandatory Teardown: prevents socket accumulation
      return () => {
        channel.unbind_all();
        pusher.unsubscribe(channelName);
        pusher.disconnect();
        dispatch({ type: 'SET_SOCKET_STATUS', payload: 'disconnected' });
      };
    }

    // Local WebSocket fallback when VITE_PUSHER_KEY is unset (1 persistent WS per room)
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      return undefined;
    }

    dispatch({ type: 'SET_SOCKET_STATUS', payload: 'connecting' });
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws?room=${encodeURIComponent(roomId)}`;
    const socket = new WebSocket(wsUrl);

    socket.addEventListener('open', () => {
      dispatch({ type: 'SET_SOCKET_STATUS', payload: 'connected' });
      dispatch({ type: 'INCREMENT_SOCKET_OPENS' });
    });

    socket.addEventListener('message', (event) => {
      try {
        const packet = JSON.parse(event.data);
        if (
          (packet.event === 'chat-message' || packet.event === 'new-message') &&
          packet.data
        ) {
          dispatch({ type: 'APPEND_MESSAGE', payload: packet.data });
        } else if (packet.event === 'evidence-updated' && packet.data?.document) {
          dispatch({ type: 'UPSERT_EVIDENCE', payload: packet.data.document });
        }
      } catch {
        // Ignore malformed packets
      }
    });

    socket.addEventListener('close', () => {
      dispatch({ type: 'SET_SOCKET_STATUS', payload: 'disconnected' });
    });

    return () => {
      socket.close();
      dispatch({ type: 'SET_SOCKET_STATUS', payload: 'disconnected' });
    };
  }, [roomId, dispatch]);
}

export default useRealtimeRoom;
