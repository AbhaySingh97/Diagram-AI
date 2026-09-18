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

export interface CloudDiagram {
  id: string;
  title: string;
  xml: string;
  prompt?: string;
  userId: string;
  createdAt: number;
  updatedAt: number;
}

export async function saveDiagramToCloud(
  userId: string,
  diagram: {
    id?: string;
    title: string;
    xml: string;
    prompt?: string;
  }
): Promise<{ success: boolean; id?: string; error?: string }> {
  const db = getFirebaseDb();
  if (!db || !userId) {
    return { success: false, error: 'Cloud storage is not connected or user is not signed in.' };
  }

  try {
    const diagramId = diagram.id || `diag_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const docRef = doc(db, `users/${userId}/diagrams/${diagramId}`);
    const now = Date.now();

    // Check if document already exists to set createdAt only on first save
    const existing = await getDoc(docRef);

    await setDoc(
      docRef,
      {
        id: diagramId,
        title: diagram.title || 'Untitled Diagram',
        xml: diagram.xml,
        prompt: diagram.prompt || '',
        userId,
        updatedAt: now,
        serverUpdatedAt: serverTimestamp(),
        // Only set createdAt if this is a new document
        ...(existing.exists() ? {} : { createdAt: now, serverCreatedAt: serverTimestamp() }),
      },
      { merge: true }
    );

    return { success: true, id: diagramId };
  } catch (err: any) {
    console.error('Error saving diagram to cloud:', err);
    return { success: false, error: err.message || 'Failed to save diagram to cloud.' };
  }
}

export async function fetchUserDiagrams(userId: string): Promise<CloudDiagram[]> {
  const db = getFirebaseDb();
  if (!db || !userId) return [];

  try {
    const diagramsRef = collection(db, `users/${userId}/diagrams`);
    const q = query(diagramsRef, orderBy('updatedAt', 'desc'));
    const snapshot = await getDocs(q);

    const items: CloudDiagram[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      items.push({
        id: docSnap.id,
        title: data.title || 'Untitled Diagram',
        xml: data.xml || '',
        prompt: data.prompt || '',
        userId: data.userId || userId,
        createdAt: data.createdAt || data.updatedAt || Date.now(),
        updatedAt: data.updatedAt || Date.now()
      });
    });

    return items;
  } catch (err) {
    console.error('Error fetching user diagrams from Firestore:', err);
    return [];
  }
}

export async function deleteDiagramFromCloud(userId: string, diagramId: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !userId || !diagramId) return false;

  try {
    const docRef = doc(db, `users/${userId}/diagrams/${diagramId}`);
    await deleteDoc(docRef);
    return true;
  } catch (err) {
    console.error('Error deleting diagram from Firestore:', err);
    return false;
  }
}

export async function duplicateDiagramInCloud(
  userId: string,
  diagramId: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const db = getFirebaseDb();
  if (!db || !userId || !diagramId) {
    return { success: false, error: 'Missing parameters.' };
  }

  try {
    const sourceRef = doc(db, `users/${userId}/diagrams/${diagramId}`);
    const sourceSnap = await getDoc(sourceRef);

    if (!sourceSnap.exists()) {
      return { success: false, error: 'Source diagram not found.' };
    }

    const sourceData = sourceSnap.data();
    const newId = `diag_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const now = Date.now();
    const newRef = doc(db, `users/${userId}/diagrams/${newId}`);

    await setDoc(newRef, {
      ...sourceData,
      id: newId,
      title: `Copy of ${sourceData.title || 'Untitled Diagram'}`,
      createdAt: now,
      updatedAt: now,
      serverCreatedAt: serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    });

    return { success: true, id: newId };
  } catch (err: any) {
    console.error('Error duplicating diagram:', err);
    return { success: false, error: err.message || 'Failed to duplicate diagram.' };
  }
}

export async function updateDiagramTitle(
  userId: string,
  diagramId: string,
  newTitle: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !userId || !diagramId) return false;

  try {
    const docRef = doc(db, `users/${userId}/diagrams/${diagramId}`);
    await updateDoc(docRef, {
      title: newTitle,
      updatedAt: Date.now(),
      serverUpdatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.error('Error updating diagram title:', err);
    return false;
  }
}
