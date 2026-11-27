import { INITIAL_EVIDENCE_CLIPS } from '../data/evidenceClips.js';

export const INITIAL_APP_STATE = {
  theme: 'dark',
  activeTab: 'evidence',
  activeRoom: 'appeal-hub',
  evidenceList: INITIAL_EVIDENCE_CLIPS,
  filterTag: '',
  searchQuery: '',
  currentPage: 1,
  pageSize: 6,
  roomMessages: {
    'appeal-hub': [],
    'tactical-room': [],
  },
  socketStatus: 'disconnected',
  socketOpenCount: 0,
};

/**
 * Pure state transition machine for Lab 05 Split Context architecture.
 * Zero DOM side effects, zero mutations, deterministic output.
 */
export function appReducer(state, action) {
  switch (action.type) {
    case 'TOGGLE_THEME':
      return {
        ...state,
        theme: state.theme === 'dark' ? 'light' : 'dark',
      };

    case 'SET_THEME': {
      const nextTheme = action.payload === 'light' ? 'light' : 'dark';
      if (state.theme === nextTheme) return state;
      return {
        ...state,
        theme: nextTheme,
      };
    }

    case 'SET_ACTIVE_TAB':
      return {
        ...state,
        activeTab: action.payload,
      };

    case 'SET_ACTIVE_ROOM':
      return {
        ...state,
        activeRoom: action.payload,
      };

    case 'SET_FILTER_TAG':
      return {
        ...state,
        filterTag: action.payload,
        currentPage: 1,
      };

    case 'SET_SEARCH_QUERY':
      return {
        ...state,
        searchQuery: action.payload,
        currentPage: 1,
      };

    case 'SET_PAGE': {
      const nextPage = Math.max(1, Number(action.payload) || 1);
      if (nextPage === state.currentPage) return state;
      return {
        ...state,
        currentPage: nextPage,
      };
    }

    case 'SET_EVIDENCE_LIST':
      return {
        ...state,
        evidenceList: Array.isArray(action.payload) ? action.payload : [],
        currentPage: 1,
      };

    case 'UPSERT_EVIDENCE': {
      const doc = action.payload;
      if (!doc || !doc._id) return state;
      const exists = state.evidenceList.some((item) => item._id === doc._id);
      return {
        ...state,
        evidenceList: exists
          ? state.evidenceList.map((item) =>
              item._id === doc._id ? { ...item, ...doc } : item
            )
          : [doc, ...state.evidenceList],
      };
    }

    case 'SET_ROOM_MESSAGES': {
      const { roomId, messages } = action.payload || {};
      if (!roomId) return state;
      return {
        ...state,
        roomMessages: {
          ...state.roomMessages,
          [roomId]: Array.isArray(messages) ? messages : [],
        },
      };
    }

    case 'APPEND_MESSAGE': {
      const msg = action.payload;
      if (!msg || !msg._id) return state;
      const targetRoom = msg.roomId || state.activeRoom;
      const currentList = state.roomMessages[targetRoom] || [];
      if (currentList.some((item) => item._id === msg._id)) {
        return state;
      }
      return {
        ...state,
        roomMessages: {
          ...state.roomMessages,
          [targetRoom]: [...currentList, msg],
        },
      };
    }

    case 'SET_SOCKET_STATUS':
      if (state.socketStatus === action.payload) return state;
      return {
        ...state,
        socketStatus: action.payload,
      };

    case 'INCREMENT_SOCKET_OPENS':
      return {
        ...state,
        socketOpenCount: state.socketOpenCount + 1,
      };

    case 'RESET_FILTERS':
      return {
        ...state,
        filterTag: '',
        searchQuery: '',
        currentPage: 1,
      };

    default:
      return state;
  }
}
