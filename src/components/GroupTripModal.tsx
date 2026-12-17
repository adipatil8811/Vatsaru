import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  LogIn,
  LogOut,
  Share2,
  UserMinus,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { UserGroupRef } from '../types/group';
import type { RoadTrip } from '../types/trip';
import { buildGroupShareUrl } from '../utils/groupHelpers';
import { VatsaruLogo } from './VatsaruLogo';

interface GroupTripModalProps {
  isOpen: boolean;
  user: User | null;
  isSigningIn: boolean;
  authError: string | null;
  activeLocalTrip: RoadTrip | null;
  activeGroupId: string | null;
  userGroupRefs: UserGroupRef[];
  groupBusy: boolean;
  groupError: string | null;
  pendingInviteCode: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onHostGroupTrip: () => void;
  onJoinByCode: (codeOrUrl: string) => void;
  onSelectGroupTrip: (groupId: string | null) => void;
  onLeaveGroupTrip?: (groupId: string) => Promise<boolean> | Promise<void> | void;
}

export function GroupTripModal({
  isOpen,
  user,
  isSigningIn,
  authError,
  activeLocalTrip,
  activeGroupId,
  userGroupRefs,
  groupBusy,
  groupError,
  pendingInviteCode,
  onClose,
  onSignIn,
  onSignOut,
  onHostGroupTrip,
  onJoinByCode,
  onSelectGroupTrip,
  onLeaveGroupTrip,
}: GroupTripModalProps) {
  const [joinCodeInput, setJoinCodeInput] = useState(pendingInviteCode || '');
  const [joinValidationError, setJoinValidationError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmLeaveGroupId, setConfirmLeaveGroupId] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !groupBusy && !isSigningIn) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, groupBusy, isSigningIn, onClose]);

  if (!isOpen) return null;

  const shareUrl = activeGroupId
    ? buildGroupShareUrl(window.location.origin, activeGroupId)
    : '';

  const handleCopyInvite = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) {
      setJoinValidationError('Enter an 8-character Vatsaru group code or invite URL.');
      return;
    }
    setJoinValidationError(null);
    onJoinByCode(joinCodeInput);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1F22]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-trip-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !groupBusy && !isSigningIn) {
          onClose();
        }
      }}
    >
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E4DDD0] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E4DDD0] px-5 py-4">
          <div className="flex items-center gap-3">
            <VatsaruLogo variant="emblem" tone="light" size={32} />
            <div>
              <h2
                id="group-trip-modal-title"
                className="font-display text-lg font-semibold text-[#1C1F22]"
              >
                Account &amp; Group Crew Sync
              </h2>
              <p className="text-[11px] text-[#5C636B]">
                Collaborate live and share crew POVs per destination
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close group trip dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#EFE9DC] hover:text-[#1C1F22]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {!isOnline && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#D97724]/30 bg-[#FEF6EE] px-3.5 py-2.5 text-xs text-[#9A4E10]"
            >
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#D97724]" aria-hidden="true" />
              <span>
                You are offline. Google sign-in, hosting new group rooms, and joining crew trips require an internet connection.
              </span>
            </div>
          )}

          {/* Google Sign-In Status */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4DDD0] bg-[#FAF8F3] px-4 py-3">
            {user ? (
              <>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#1C1F22]">
                    Signed in as {user.displayName || user.email}
                  </div>
                  <div className="truncate text-[11px] text-[#5C636B]">
                    {user.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1F22] hover:bg-[#EFE9DC]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#1C1F22]">
                    Sign in to collaborate &amp; share POVs
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#5C636B]">
                    Every friend who joins can co-edit stops and drop their own POV on each stop.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSigningIn || !isOnline}
                  onClick={onSignIn}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163A2C] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                </button>
              </>
            )}
          </div>

          {(authError || groupError || joinValidationError) && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {joinValidationError || groupError || authError}
            </div>
          )}

          {/* Active Group Share Card */}
          {activeGroupId && (
            <div className="rounded-xl border border-[#1E4D3B]/25 bg-[#EAF1ED]/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1E4D3B]">
                    Active Group Code
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tracking-wider text-[#1C1F22]">
                    {activeGroupId}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163A2C]"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Link Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy Invite Link
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectGroupTrip(null);
                      onClose();
                    }}
                    className="min-h-[36px] rounded-lg border border-[#E4DDD0] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1F22] hover:bg-[#EFE9DC]"
                  >
                    Switch to Solo
                  </button>
                </div>
              </div>
              <p className="mt-1.5 text-[11px] text-[#4A5058]">
                Share this code or link with your travel crew so everyone can join and add their POV.
              </p>
            </div>
          )}

          {/* Host Current Trip as Group Trip */}
          <div className="rounded-xl border border-[#E4DDD0] p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1F22]">
                  <Share2 className="h-3.5 w-3.5 text-[#1E4D3B]" aria-hidden="true" />
                  Host {activeLocalTrip ? `"${activeLocalTrip.name}"` : 'a Group Trip'}
                </div>
                <p className="mt-0.5 text-xs text-[#5C636B]">
                  Creates a live shared room with an invite link so everyone can join and post POVs.
                </p>
              </div>
              <button
                type="button"
                disabled={!user || !activeLocalTrip || groupBusy || !isOnline}
                onClick={onHostGroupTrip}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#1C1F22] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#31363B] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {groupBusy ? 'Creating...' : 'Start Group Trip'}
              </button>
            </div>
          </div>

          {/* Join by Code or Invite Link */}
          <form onSubmit={handleJoinSubmit} className="space-y-2">
            <label
              htmlFor="join-group-code-input"
              className="block text-xs font-semibold text-[#3F454C]"
            >
              Join a friend’s group trip
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="join-group-code-input"
                type="text"
                value={joinCodeInput}
                onChange={(e) => {
                  setJoinCodeInput(e.target.value);
                  setJoinValidationError(null);
                }}
                placeholder="Paste group code (e.g. VTS7K9M2) or invite link"
                className="min-h-[40px] flex-1 rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1C1F22] placeholder:text-[#8E887D] focus:border-[#1E4D3B] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!user || groupBusy || !isOnline}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A2C] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Join
              </button>
            </div>
          </form>

          {/* My Joined Group Trips */}
          {user && userGroupRefs.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#3F454C]">
                Your Group Trips
              </div>
              <ul className="divide-y divide-[#F0EAE0] rounded-xl border border-[#E4DDD0]">
                {userGroupRefs.map((ref) => {
                  const isCurrent = ref.groupTripId === activeGroupId;
                  const isConfirmingLeave = confirmLeaveGroupId === ref.groupTripId;
                  return (
                    <li
                      key={ref.groupTripId}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectGroupTrip(ref.groupTripId);
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[#1C1F22]">
                            {ref.tripName}
                          </span>
                          {isCurrent && (
                            <span className="text-[11px] font-semibold text-[#1E4D3B]">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-[#5C636B]">
                          Code: {ref.groupTripId} · {ref.role}
                        </div>
                      </button>

                      {onLeaveGroupTrip && ref.role !== 'owner' && (
                        isConfirmingLeave ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={groupBusy}
                              onClick={() => {
                                setConfirmLeaveGroupId(null);
                                void onLeaveGroupTrip(ref.groupTripId);
                              }}
                              className="rounded-md bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800"
                            >
                              Confirm Leave
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmLeaveGroupId(null)}
                              className="rounded-md border border-[#E4DDD0] px-2 py-1 text-[11px] text-[#5C636B] hover:bg-[#EFE9DC]"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Leave group ${ref.tripName}`}
                            onClick={() => setConfirmLeaveGroupId(ref.groupTripId)}
                            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#5C636B] hover:bg-rose-50 hover:text-rose-700 shrink-0"
                          >
                            <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                            Leave
                          </button>
                        )
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
