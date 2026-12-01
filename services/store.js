import { combineReducers, configureStore } from '@reduxjs/toolkit';
import themeReducer from "./reducers/themeSlices";
import adminAuthReducer from "./reducers/adminAuthSlices"
import permisionReducer from "./reducers/permisionSlice"
import { persistStore, persistReducer } from 'redux-persist'
import storage from 'redux-persist/lib/storage' // defaults to localStorage for web
import { 
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist';

const rootReducer = combineReducers({
  theme: themeReducer,
  adminAuth: adminAuthReducer,
  permision: permisionReducer
})

const KNOWN_REDUCER_KEYS = ['theme', 'adminAuth', 'permision'];

const persistConfig = {
  key: 'deltasafari-admin',
  storage,
  whitelist: KNOWN_REDUCER_KEYS,
  migrate: (state) => {
    if (!state || typeof state !== 'object') {
      return Promise.resolve(state);
    }
    const sanitizedState = {};
    for (const key of Object.keys(state)) {
      if (key === '_persist' || KNOWN_REDUCER_KEYS.includes(key)) {
        sanitizedState[key] = state[key];
      }
    }
    return Promise.resolve(sanitizedState);
  },
}

const persistedReducer = persistReducer(persistConfig, rootReducer)

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
})

export const persistor = persistStore(store);