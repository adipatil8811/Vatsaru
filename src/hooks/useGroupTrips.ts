import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  OperationType,
  type FirestoreErrorInfo,
} from '../firebase';
import type {
  GroupMember,
  GroupPov,
  GroupTripDoc,
  PovStance,
  UserGroupRef,
} from '../types/group';
import type { RoadTrip } from '../types/trip';
import {
  buildGroupTripPayloadFields,
  generateGroupCode,
  isValidGroupCodeFormat,
  sanitizeGroupCodeInput,
  validateGroupPovInput,
} from '../utils/groupHelpers';

const ACTIVE_GROUP_STORAGE_KEY = 'vatsaru_active_group_id_v1';

function readInitialUrlGroupCode(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('group');
    if (!raw) return null;
    const clean = sanitizeGroupCodeInput(raw);
    return isValidGroupCodeFormat(clean) ? clean : null;
  } catch {
    return null;
  }
}

function formatFirestoreFailure(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  fallbackMessage: string
): string {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));

  const normalized = rawMessage.toLowerCase();
  if (normalized.includes('permission-denied') || normalized.includes('insufficient permissions')) {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      return 'Your email address must be verified before writing shared group trips.';
    }
    return 'You do not have permission for this group action right now.';
  }
  if (normalized.includes('unavailable') || normalized.includes('offline')) {
    return 'You appear to be offline. Group changes will need an active connection.';
  }
  return fallbackMessage;
}

function extractUpdatedAtMillis(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (
    raw &&
    typeof raw === 'object' &&
    'toMillis' in raw &&
    typeof (raw as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (raw as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function useGroupTrips() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(() =>
    readInitialUrlGroupCode()
  );
  const [activeGroupId, setActiveGroupId] = useState<string | null>(() => {
    try {
      const fromUrl = readInitialUrlGroupCode();
      if (fromUrl) return null;
      return window.localStorage.getItem(ACTIVE_GROUP_STORAGE_KEY) || null;
    } catch {
      return null;
    }
  });

  const [userGroupRefs, setUserGroupRefs] = useState<UserGroupRef[]>([]);
  const [activeGroupDoc, setActiveGroupDoc] = useState<GroupTripDoc | null>(
    null
  );
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [povs, setPovs] = useState<GroupPov[]>([]);

  const [groupBusy, setGroupBusy] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);

  // Sync debounce + loop guard
  const lastRemoteHashRef = useRef<string>('');
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    try {
      if (activeGroupId) {
        window.localStorage.setItem(ACTIVE_GROUP_STORAGE_KEY, activeGroupId);
      } else {
        window.localStorage.removeItem(ACTIVE_GROUP_STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures
    }
  }, [activeGroupId]);

  // Clear pending debounce timer on unmount or group switch
  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [activeGroupId]);

  const uid = user?.uid ?? null;

  // Listen to user's private group refs index
  useEffect(() => {
    if (!authReady || !uid) {
      setUserGroupRefs([]);
      return;
    }

    const refsPath = `users/${uid}/groupRefs`;
    const q = query(
      collection(db, refsPath),
      orderBy('joinedAt', 'desc'),
      limit(30)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: UserGroupRef[] = snapshot.docs.map(
          (d) => d.data() as UserGroupRef
        );
        setUserGroupRefs(items);
      },
      (error) => {
        const msg = formatFirestoreFailure(
          error,
          OperationType.LIST,
          refsPath,
          'Unable to load your saved group trips right now.'
        );
        setGroupError(msg);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Listen to active group document, members, and POVs
  useEffect(() => {
    if (!authReady || !uid || !activeGroupId) {
      setActiveGroupDoc(null);
      setMembers([]);
      setPovs([]);
      return;
    }

    const groupPath = `groupTrips/${activeGroupId}`;
    const membersPath = `groupTrips/${activeGroupId}/members`;
    const povsPath = `groupTrips/${activeGroupId}/povs`;

    const unsubGroup = onSnapshot(
      doc(db, 'groupTrips', activeGroupId),
      (snap) => {
        if (!snap.exists()) {
          setActiveGroupDoc(null);
          setActiveGroupId(null);
          setGroupError(
            `Group trip "${activeGroupId}" was deleted or is no longer available.`
          );
          return;
        }
        const data = snap.data() as GroupTripDoc;
        lastRemoteHashRef.current = JSON.stringify({
          name: data.name,
          subtitle: data.subtitle,
          category: data.category,
          days: data.days,
          stops: data.stops,
        });
        setActiveGroupDoc(data);
      },
      (error) => {
        const msg = formatFirestoreFailure(
          error,
          OperationType.GET,
          groupPath,
          'Unable to sync this group trip.'
        );
        setGroupError(msg);
        if (
          error instanceof Error &&
          error.message.toLowerCase().includes('permission-denied')
        ) {
          setActiveGroupId(null);
          setActiveGroupDoc(null);
        }
      }
    );

    const unsubMembers = onSnapshot(
      query(collection(db, membersPath), orderBy('joinedAt', 'asc'), limit(50)),
      (snap) => {
        setMembers(snap.docs.map((d) => d.data() as GroupMember));
      },
      (error) => {
        formatFirestoreFailure(
          error,
          OperationType.LIST,
          membersPath,
          'Unable to load group members.'
        );
      }
    );

    const unsubPovs = onSnapshot(
      query(collection(db, povsPath), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setPovs(snap.docs.map((d) => d.data() as GroupPov));
      },
      (error) => {
        formatFirestoreFailure(
          error,
          OperationType.LIST,
          povsPath,
          'Unable to load group POVs.'
        );
      }
    );

    return () => {
      unsubGroup();
      unsubMembers();
      unsubPovs();
    };
  }, [authReady, uid, activeGroupId]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in failed.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(message);
      }
      return null;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setActiveGroupId(null);
    setGroupError(null);
    await signOut(auth);
  }, []);

  const getDisplayName = (u: User) =>
    (u.displayName || u.email?.split('@')[0] || 'Traveler').trim().slice(0, 80);

  const createGroupTrip = useCallback(
    async (baseTrip: RoadTrip): Promise<string | null> => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        setGroupError('Sign in with Google first to host a group trip.');
        return null;
      }
      if (!currentUser.emailVerified) {
        setGroupError(
          'Your Google email must be verified before creating a group trip.'
        );
        return null;
      }

      setGroupBusy(true);
      setGroupError(null);

      try {
        const groupId = generateGroupCode(8);
        const ownerName = getDisplayName(currentUser);
        const fields = buildGroupTripPayloadFields(baseTrip);

        const batch = writeBatch(db);
        const groupRef = doc(db, 'groupTrips', groupId);
        const memberRef = doc(
          db,
          `groupTrips/${groupId}/members`,
          currentUser.uid
        );
        const userRef = doc(db, `users/${currentUser.uid}/groupRefs`, groupId);

        batch.set(groupRef, {
          id: groupId,
          ...fields,
          ownerId: currentUser.uid,
          ownerName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(memberRef, {
          uid: currentUser.uid,
          displayName: ownerName,
          role: 'owner',
          joinedAt: serverTimestamp(),
        });

        batch.set(userRef, {
          groupTripId: groupId,
          tripName: fields.name,
          role: 'owner',
          joinedAt: serverTimestamp(),
        });

        await batch.commit();
        setActiveGroupId(groupId);
        setPendingInviteCode(null);
        return groupId;
      } catch (err) {
        const msg = formatFirestoreFailure(
          err,
          OperationType.CREATE,
          'groupTrips',
          'Could not create the group trip right now. Check connection and try again.'
        );
        setGroupError(msg);
        return null;
      } finally {
        setGroupBusy(false);
      }
    },
    []
  );

  const joinGroupTripByCode = useCallback(
    async (rawCodeOrUrl: string): Promise<boolean> => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        setGroupError('Sign in with Google first to join this group trip.');
        return false;
      }
      if (!currentUser.emailVerified) {
        setGroupError(
          'Your Google email must be verified before joining a group trip.'
        );
        return false;
      }

      const code = sanitizeGroupCodeInput(rawCodeOrUrl);
      if (!isValidGroupCodeFormat(code)) {
        setGroupError('Enter a valid 6+ character group invite code.');
        return false;
      }

      setGroupBusy(true);
      setGroupError(null);

      try {
        const groupSnap = await getDoc(doc(db, 'groupTrips', code));
        if (!groupSnap.exists()) {
          setGroupError(
            `No group trip found for code "${code}". Double-check the code or link.`
          );
          return false;
        }

        const data = groupSnap.data() as GroupTripDoc;
        const displayName = getDisplayName(currentUser);
        const role = data.ownerId === currentUser.uid ? 'owner' : 'member';

        const memberDocRef = doc(
          db,
          `groupTrips/${code}/members`,
          currentUser.uid
        );
        const existingMember = await getDoc(memberDocRef);

        if (!existingMember.exists()) {
          await setDoc(memberDocRef, {
            uid: currentUser.uid,
            displayName,
            role,
            joinedAt: serverTimestamp(),
          });
        }

        const userGroupRef = doc(
          db,
          `users/${currentUser.uid}/groupRefs`,
          code
        );
        const existingUserRef = await getDoc(userGroupRef);

        if (existingUserRef.exists()) {
          await updateDoc(userGroupRef, {
            tripName: data.name.slice(0, 120),
          });
        } else {
          await setDoc(userGroupRef, {
            groupTripId: code,
            tripName: data.name.slice(0, 120),
            role,
            joinedAt: serverTimestamp(),
          });
        }

        setActiveGroupId(code);
        setPendingInviteCode(null);

        if (window.location.search.includes('group=')) {
          const url = new URL(window.location.href);
          url.searchParams.delete('group');
          window.history.replaceState({}, '', url.toString());
        }
        return true;
      } catch (err) {
        const msg = formatFirestoreFailure(
          err,
          OperationType.WRITE,
          `groupTrips/${code}`,
          'Unable to join this group trip right now. Please try again.'
        );
        setGroupError(msg);
        return false;
      } finally {
        setGroupBusy(false);
      }
    },
    []
  );

  // Auto-join pending invite link as soon as user signs in
  useEffect(() => {
    if (!authReady || !uid || !pendingInviteCode) return;
    void joinGroupTripByCode(pendingInviteCode);
  }, [authReady, uid, pendingInviteCode, joinGroupTripByCode]);

  const leaveGroupTrip = useCallback(
    async (groupId: string): Promise<boolean> => {
      const currentUser = auth.currentUser;
      if (!currentUser || !groupId) return false;

      setGroupBusy(true);
      setGroupError(null);

      try {
        await deleteDoc(
          doc(db, `groupTrips/${groupId}/members`, currentUser.uid)
        ).catch(() => undefined);
        await deleteDoc(
          doc(db, `users/${currentUser.uid}/groupRefs`, groupId)
        );
        if (activeGroupId === groupId) {
          setActiveGroupId(null);
          setActiveGroupDoc(null);
        }
        return true;
      } catch (err) {
        const msg = formatFirestoreFailure(
          err,
          OperationType.DELETE,
          `users/${currentUser.uid}/groupRefs/${groupId}`,
          'Could not leave this group trip right now.'
        );
        setGroupError(msg);
        return false;
      } finally {
        setGroupBusy(false);
      }
    },
    [activeGroupId]
  );

  const syncActiveGroupChanges = useCallback(
    (updatedTrip: RoadTrip) => {
      if (!activeGroupId || !auth.currentUser) return;

      const fields = buildGroupTripPayloadFields(updatedTrip);
      const nextHash = JSON.stringify(fields);
      if (nextHash === lastRemoteHashRef.current) return;

      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }

      const targetGroupId = activeGroupId;
      syncTimerRef.current = window.setTimeout(() => {
        void (async () => {
          try {
            lastRemoteHashRef.current = nextHash;
            await updateDoc(doc(db, 'groupTrips', targetGroupId), {
              ...fields,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            lastRemoteHashRef.current = '';
            const msg = formatFirestoreFailure(
              err,
              OperationType.UPDATE,
              `groupTrips/${targetGroupId}`,
              'Failed to sync group trip edits. Check connection.'
            );
            setGroupError(msg);
          }
        })();
      }, 950);
    },
    [activeGroupId]
  );

  const addGroupPov = useCallback(
    async (params: {
      stopId: string;
      stopName: string;
      stance: PovStance;
      comment: string;
    }): Promise<boolean> => {
      const currentUser = auth.currentUser;
      if (!currentUser || !activeGroupId) return false;

      const validated = validateGroupPovInput(params.comment, params.stance);
      if (!validated.valid) {
        setGroupError(validated.error || 'Enter a POV note.');
        return false;
      }

      const povId = `pov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const povPath = `groupTrips/${activeGroupId}/povs/${povId}`;

      try {
        setGroupError(null);
        await setDoc(doc(db, `groupTrips/${activeGroupId}/povs`, povId), {
          id: povId,
          groupTripId: activeGroupId,
          stopId: (params.stopId || '').slice(0, 128),
          stopName: (params.stopName || 'Whole Trip').slice(0, 120),
          authorUid: currentUser.uid,
          authorName: getDisplayName(currentUser),
          stance: validated.cleanStance,
          comment: validated.cleanComment,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return true;
      } catch (err) {
        const msg = formatFirestoreFailure(
          err,
          OperationType.CREATE,
          povPath,
          'Could not post your POV right now.'
        );
        setGroupError(msg);
        return false;
      }
    },
    [activeGroupId]
  );

  const updateGroupPov = useCallback(
    async (
      povId: string,
      patch: {
        stopId: string;
        stopName: string;
        stance: PovStance;
        comment: string;
      }
    ): Promise<boolean> => {
      if (!activeGroupId) return false;
      const validated = validateGroupPovInput(patch.comment, patch.stance);
      if (!validated.valid) {
        setGroupError(validated.error || 'Enter a POV note.');
        return false;
      }

      const povPath = `groupTrips/${activeGroupId}/povs/${povId}`;
      try {
        setGroupError(null);
        await updateDoc(doc(db, `groupTrips/${activeGroupId}/povs`, povId), {
          stopId: (patch.stopId || '').slice(0, 128),
          stopName: (patch.stopName || 'Whole Trip').slice(0, 120),
          stance: validated.cleanStance,
          comment: validated.cleanComment,
          updatedAt: serverTimestamp(),
        });
        return true;
      } catch (err) {
        const msg = formatFirestoreFailure(
          err,
          OperationType.UPDATE,
          povPath,
          'Could not save POV update right now.'
        );
        setGroupError(msg);
        return false;
      }
    },
    [activeGroupId]
  );

  const deleteGroupPov = useCallback(
    async (povId: string): Promise<boolean> => {
      if (!activeGroupId) return false;
      const povPath = `groupTrips/${activeGroupId}/povs/${povId}`;
      try {
        setGroupError(null);
        await deleteDoc(doc(db, `groupTrips/${activeGroupId}/povs`, povId));
        return true;
      } catch (err) {
        const msg = formatFirestoreFailure(
          err,
          OperationType.DELETE,
          povPath,
          'Could not delete this POV right now.'
        );
        setGroupError(msg);
        return false;
      }
    },
    [activeGroupId]
  );

  // Memoize activeGroupDoc conversion so unrelated UI renders never overwrite optimistic edits
  const activeGroupAsRoadTrip: RoadTrip | null = useMemo(() => {
    if (!activeGroupDoc) return null;
    return {
      id: activeGroupDoc.id,
      name: activeGroupDoc.name,
      subtitle: activeGroupDoc.subtitle,
      category: activeGroupDoc.category,
      days: activeGroupDoc.days,
      stops: activeGroupDoc.stops,
      updatedAt: extractUpdatedAtMillis(activeGroupDoc.updatedAt),
    };
  }, [activeGroupDoc]);

  return {
    user,
    authReady,
    authError,
    isSigningIn,
    signInWithGoogle,
    signOutUser,
    pendingInviteCode,
    dismissPendingInvite: () => setPendingInviteCode(null),
    activeGroupId,
    setActiveGroupId,
    activeGroupDoc,
    activeGroupAsRoadTrip,
    userGroupRefs,
    members,
    povs,
    groupBusy,
    groupError,
    clearGroupError: () => setGroupError(null),
    createGroupTrip,
    joinGroupTripByCode,
    leaveGroupTrip,
    syncActiveGroupChanges,
    addGroupPov,
    updateGroupPov,
    deleteGroupPov,
  };
}
