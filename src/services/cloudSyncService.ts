import {
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
  getDoc,
  updateDoc
} from 'firebase/firestore';
import { getFirebaseDb } from './firebase';
import type { ChatMessage, DiagramHistoryItem } from '../types';

export interface CloudDiagram {
  id: string;
  title: string;
  xml: string;
  prompt?: string;
  userId: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Saves a diagram to Firebase Firestore and local persistent storage.
 */
export async function saveDiagramToCloud(
  userId: string | null,
  diagram: {
    id?: string;
    title: string;
    xml: string;
    prompt?: string;
  }
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!diagram.xml) {
    return { success: false, error: 'Diagram XML is empty.' };
  }

  const diagramId = diagram.id || `diag_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  const now = Date.now();
  const effectiveUserId = userId || 'guest';

  const newDiagramItem: CloudDiagram = {
    id: diagramId,
    title: diagram.title || 'Untitled Diagram',
    xml: diagram.xml,
    prompt: diagram.prompt || '',
    userId: effectiveUserId,
    createdAt: now,
    updatedAt: now
  };

  // 1. Always update local storage cache immediately
  try {
    const rawLocal = localStorage.getItem('diagramai_local_diagrams');
    let localList: CloudDiagram[] = rawLocal ? JSON.parse(rawLocal) : [];
    if (!Array.isArray(localList)) localList = [];

    const existingIndex = localList.findIndex((d) => d.id === diagramId || (d.title === diagram.title && d.xml === diagram.xml));
    if (existingIndex >= 0) {
      localList[existingIndex] = {
        ...localList[existingIndex],
        ...newDiagramItem,
        createdAt: localList[existingIndex].createdAt || now,
        updatedAt: now
      };
    } else {
      localList.unshift(newDiagramItem);
    }
    // Keep up to 100 diagrams locally
    localStorage.setItem('diagramai_local_diagrams', JSON.stringify(localList.slice(0, 100)));
  } catch (e) {
    console.warn('Failed to save diagram to localStorage:', e);
  }

  // 2. Save to Firestore if user is authenticated and DB is available
  const db = getFirebaseDb();
  if (db && userId) {
    try {
      const docRef = doc(db, `users/${userId}/diagrams/${diagramId}`);
      const existing = await getDoc(docRef);

      await setDoc(
        docRef,
        {
          id: diagramId,
          title: diagram.title || 'Untitled Diagram',
          xml: diagram.xml || '',
          prompt: diagram.prompt || '',
          userId,
          updatedAt: now,
          serverUpdatedAt: serverTimestamp(),
          ...(existing.exists() ? {} : { createdAt: now, serverCreatedAt: serverTimestamp() })
        },
        { merge: true }
      );
      return { success: true, id: diagramId };
    } catch (err: any) {
      console.warn('Could not sync diagram to Firestore:', err);
      return { success: true, id: diagramId }; // Still succeeded locally
    }
  }

  return { success: true, id: diagramId };
}

/**
 * Fetches all saved diagrams for the user from Firestore merged with local cache.
 */
export async function fetchUserDiagrams(userId?: string | null): Promise<CloudDiagram[]> {
  let localList: CloudDiagram[] = [];
  try {
    const rawLocal = localStorage.getItem('diagramai_local_diagrams');
    if (rawLocal) {
      localList = JSON.parse(rawLocal);
      if (!Array.isArray(localList)) localList = [];
    }
  } catch {}

  const db = getFirebaseDb();
  if (!db || !userId) {
    return localList.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  try {
    const diagramsRef = collection(db, `users/${userId}/diagrams`);
    const q = query(diagramsRef, orderBy('updatedAt', 'desc'));
    const snapshot = await getDocs(q);

    const cloudMap = new Map<string, CloudDiagram>();
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      cloudMap.set(docSnap.id, {
        id: docSnap.id,
        title: data.title || 'Untitled Diagram',
        xml: data.xml || '',
        prompt: data.prompt || '',
        userId: data.userId || userId,
        createdAt: data.createdAt || data.updatedAt || Date.now(),
        updatedAt: data.updatedAt || Date.now()
      });
    });

    // Merge cloud and local diagrams (cloud takes priority for existing IDs)
    localList.forEach((localItem) => {
      if (!cloudMap.has(localItem.id)) {
        cloudMap.set(localItem.id, localItem);
      }
    });

    const merged = Array.from(cloudMap.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    // Update local storage cache
    try {
      localStorage.setItem('diagramai_local_diagrams', JSON.stringify(merged.slice(0, 100)));
    } catch {}

    return merged;
  } catch (err) {
    console.warn('Error fetching diagrams from Firestore, using local cache:', err);
    return localList.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }
}

/**
 * Deletes a diagram from Firestore and local persistent storage.
 */
export async function deleteDiagramFromCloud(userId: string | null, diagramId: string): Promise<boolean> {
  // 1. Remove from local storage
  try {
    const rawLocal = localStorage.getItem('diagramai_local_diagrams');
    if (rawLocal) {
      let localList: CloudDiagram[] = JSON.parse(rawLocal);
      if (Array.isArray(localList)) {
        localList = localList.filter((d) => d.id !== diagramId);
        localStorage.setItem('diagramai_local_diagrams', JSON.stringify(localList));
      }
    }
  } catch {}

  // 2. Remove from Firestore
  const db = getFirebaseDb();
  if (db && userId) {
    try {
      const docRef = doc(db, `users/${userId}/diagrams/${diagramId}`);
      await deleteDoc(docRef);
    } catch (err) {
      console.warn('Error deleting diagram from Firestore:', err);
    }
  }
  return true;
}

/**
 * Duplicates a diagram in Firestore and local storage.
 */
export async function duplicateDiagramInCloud(
  userId: string | null,
  diagramId: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const allDiagrams = await fetchUserDiagrams(userId);
  const target = allDiagrams.find((d) => d.id === diagramId);
  if (!target) {
    return { success: false, error: 'Source diagram not found.' };
  }

  const newId = `diag_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  return await saveDiagramToCloud(userId, {
    id: newId,
    title: `Copy of ${target.title}`,
    xml: target.xml,
    prompt: target.prompt
  });
}

/**
 * Updates a diagram title in Firestore and local storage.
 */
export async function updateDiagramTitle(
  userId: string | null,
  diagramId: string,
  newTitle: string
): Promise<boolean> {
  // Update local storage
  try {
    const rawLocal = localStorage.getItem('diagramai_local_diagrams');
    if (rawLocal) {
      let localList: CloudDiagram[] = JSON.parse(rawLocal);
      if (Array.isArray(localList)) {
        const item = localList.find((d) => d.id === diagramId);
        if (item) {
          item.title = newTitle;
          item.updatedAt = Date.now();
          localStorage.setItem('diagramai_local_diagrams', JSON.stringify(localList));
        }
      }
    }
  } catch {}

  // Update Firestore
  const db = getFirebaseDb();
  if (db && userId) {
    try {
      const docRef = doc(db, `users/${userId}/diagrams/${diagramId}`);
      await updateDoc(docRef, {
        title: newTitle,
        updatedAt: Date.now(),
        serverUpdatedAt: serverTimestamp()
      });
    } catch (err) {
      console.warn('Error updating diagram title in Firestore:', err);
    }
  }
  return true;
}

/**
 * Saves chat history messages to Firestore and local storage.
 */
export async function saveChatHistoryToCloud(
  userId: string | null,
  messages: ChatMessage[]
): Promise<boolean> {
  if (!Array.isArray(messages) || messages.length === 0) return true;

  const sanitized = messages.slice(-50).map((m) => {
    const clean: Record<string, any> = {
      id: m.id || `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      role: m.role || 'user',
      content: typeof m.content === 'string' ? m.content : '',
      timestamp: typeof m.timestamp === 'number' ? m.timestamp : Date.now()
    };
    if (typeof m.xmlSnippet === 'string' && m.xmlSnippet.trim().length > 0) {
      clean.xmlSnippet = m.xmlSnippet;
    }
    if (typeof m.status === 'string' && m.status.trim().length > 0) {
      clean.status = m.status;
    }
    if (typeof m.errorMessage === 'string' && m.errorMessage.trim().length > 0) {
      clean.errorMessage = m.errorMessage;
    }
    return clean;
  });

  // Always update local storage
  try {
    localStorage.setItem('diagramai_messages_active', JSON.stringify(sanitized));
    if (userId) {
      localStorage.setItem(`diagramai_messages_${userId}`, JSON.stringify(sanitized));
    }
  } catch {}

  // Sync to Firestore
  const db = getFirebaseDb();
  if (db && userId) {
    try {
      const chatDocRef = doc(db, `users/${userId}/chats/active`);
      await setDoc(
        chatDocRef,
        {
          messages: sanitized,
          updatedAt: Date.now(),
          serverUpdatedAt: serverTimestamp()
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('Error syncing chat history to Firestore:', err);
    }
  }
  return true;
}

/**
 * Fetches chat history from Firestore or local storage.
 */
export async function fetchChatHistoryFromCloud(userId: string | null): Promise<ChatMessage[] | null> {
  const db = getFirebaseDb();
  if (db && userId) {
    try {
      const chatDocRef = doc(db, `users/${userId}/chats/active`);
      const snap = await getDoc(chatDocRef);
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.messages) && data.messages.length > 0) {
          try {
            localStorage.setItem('diagramai_messages_active', JSON.stringify(data.messages));
            localStorage.setItem(`diagramai_messages_${userId}`, JSON.stringify(data.messages));
          } catch {}
          return data.messages;
        }
      }
    } catch (err) {
      console.warn('Could not fetch chat history from Firestore:', err);
    }
  }

  // Fallback to local storage
  try {
    const key = userId ? `diagramai_messages_${userId}` : 'diagramai_messages_active';
    const saved = localStorage.getItem(key) || localStorage.getItem('diagramai_messages_active');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {}

  return null;
}

/**
 * Saves diagram version history snapshots to Firestore and local storage.
 */
export async function saveDiagramHistoryToCloud(
  userId: string | null,
  history: DiagramHistoryItem[]
): Promise<boolean> {
  if (!Array.isArray(history) || history.length === 0) {
    return await clearDiagramHistoryInCloud(userId);
  }

  const sanitized = history.slice(-30).map((h) => ({
    id: h.id || `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    timestamp: typeof h.timestamp === 'number' ? h.timestamp : Date.now(),
    title: typeof h.title === 'string' ? h.title : 'Untitled',
    prompt: typeof h.prompt === 'string' ? h.prompt : '',
    xml: typeof h.xml === 'string' ? h.xml : ''
  }));

  try {
    localStorage.setItem('diagramai_history_active', JSON.stringify(sanitized));
    if (userId) {
      localStorage.setItem(`diagramai_history_${userId}`, JSON.stringify(sanitized));
    }
  } catch {}

  const db = getFirebaseDb();
  if (db && userId) {
    try {
      const histDocRef = doc(db, `users/${userId}/history/active`);
      await setDoc(
        histDocRef,
        {
          history: sanitized,
          updatedAt: Date.now(),
          serverUpdatedAt: serverTimestamp()
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('Error syncing diagram history to Firestore:', err);
    }
  }
  return true;
}

/**
 * Explicitly clears diagram version history snapshots from both Firestore and local storage.
 */
export async function clearDiagramHistoryInCloud(userId: string | null): Promise<boolean> {
  try {
    localStorage.setItem('diagramai_history_active', '[]');
    if (userId) {
      localStorage.setItem(`diagramai_history_${userId}`, '[]');
    }
  } catch {}

  const db = getFirebaseDb();
  if (db && userId) {
    try {
      const histDocRef = doc(db, `users/${userId}/history/active`);
      await setDoc(histDocRef, {
        history: [],
        updatedAt: Date.now(),
        serverUpdatedAt: serverTimestamp()
      });
    } catch (err) {
      console.warn('Error clearing diagram history in Firestore:', err);
    }
  }
  return true;
}

/**
 * Fetches diagram version history snapshots from Firestore or local storage.
 */
export async function fetchDiagramHistoryFromCloud(userId: string | null): Promise<DiagramHistoryItem[] | null> {
  const db = getFirebaseDb();
  if (db && userId) {
    try {
      const histDocRef = doc(db, `users/${userId}/history/active`);
      const snap = await getDoc(histDocRef);
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.history)) {
          try {
            localStorage.setItem('diagramai_history_active', JSON.stringify(data.history));
            localStorage.setItem(`diagramai_history_${userId}`, JSON.stringify(data.history));
          } catch {}
          return data.history;
        }
      }
    } catch (err) {
      console.warn('Could not fetch diagram history from Firestore:', err);
    }
  }

  // Fallback to local storage
  try {
    const key = userId ? `diagramai_history_${userId}` : 'diagramai_history_active';
    const saved = localStorage.getItem(key) || localStorage.getItem('diagramai_history_active');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {}

  return null;
}
