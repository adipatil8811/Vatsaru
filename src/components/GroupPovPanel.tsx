import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageSquarePlus,
  Pencil,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import {
  POV_STANCES,
  POV_STANCE_MAP,
  type GroupMember,
  type GroupPov,
  type PovStance,
} from '../types/group';
import type { RoadTripStop } from '../types/trip';
import { buildGroupShareUrl } from '../utils/groupHelpers';

interface GroupPovPanelProps {
  groupId: string;
  currentUid: string;
  ownerId: string;
  members: GroupMember[];
  povs: GroupPov[];
  stops: RoadTripStop[];
  selectedStop: RoadTripStop | null;
  onAddPov: (params: {
    stopId: string;
    stopName: string;
    stance: PovStance;
    comment: string;
  }) => Promise<boolean>;
  onUpdatePov: (
    povId: string,
    patch: {
      stopId: string;
      stopName: string;
      stance: PovStance;
      comment: string;
    }
  ) => Promise<boolean>;
  onDeletePov: (povId: string) => void;
  onExitGroupMode: () => void;
}

export function GroupPovPanel({
  groupId,
  currentUid,
  ownerId,
  members,
  povs,
  stops,
  selectedStop,
  onAddPov,
  onUpdatePov,
  onDeletePov,
  onExitGroupMode,
}: GroupPovPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [copied, setCopied] = useState(false);

  const [targetStopId, setTargetStopId] = useState<string>('');
  const [stance, setStance] = useState<PovStance>('must-do');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'selected'>('all');

  const [editingPovId, setEditingPovId] = useState<string | null>(null);
  const [editComment, setEditComment] = useState('');
  const [editStance, setEditStance] = useState<PovStance>('must-do');

  const effectiveTargetStopId =
    filterMode === 'selected' && selectedStop ? selectedStop.id : targetStopId;

  const visiblePovs = useMemo(() => {
    if (filterMode === 'selected' && selectedStop) {
      return povs.filter((p) => p.stopId === selectedStop.id);
    }
    return povs;
  }, [povs, filterMode, selectedStop]);

  const handleCopyInvite = async () => {
    try {
      const shareUrl = buildGroupShareUrl(window.location.origin, groupId);
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim() || isSubmitting) return;

    const chosenStop = stops.find((s) => s.id === effectiveTargetStopId) || null;
    setIsSubmitting(true);
    const ok = await onAddPov({
      stopId: chosenStop?.id || '',
      stopName: chosenStop?.name || 'Whole Trip',
      stance,
      comment,
    });
    if (ok) {
      setComment('');
    }
    setIsSubmitting(false);
  };

  return (
    <section
      aria-label="Group trip crew and member POVs"
      className="border-b border-[#E4DDD0] bg-[#EAF1ED]/45"
    >
      {/* Group Banner Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          aria-expanded={isExpanded}
          className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left"
        >
          <Users className="h-3.5 w-3.5 shrink-0 text-[#1E4D3B]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-[#1C1F22]">
                Group Trip · {members.length || 1}{' '}
                {(members.length || 1) === 1 ? 'member' : 'members'}
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#1E4D3B]">
                ({groupId})
              </span>
            </div>
            {!isExpanded && (
              <p className="truncate text-[11px] text-[#5C636B]">
                {povs.length} {povs.length === 1 ? 'POV' : 'POVs'} shared
              </p>
            )}
          </div>
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#787F87]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#787F87]" aria-hidden="true" />
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#1E4D3B]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E4D3B] hover:bg-[#EAF1ED] whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                Invite
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onExitGroupMode}
            className="min-h-[32px] rounded-md border border-[#E4DDD0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#4A5058] hover:bg-[#FAF8F3] whitespace-nowrap"
          >
            Solo Mode
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-3 px-4 pb-3.5">
          {/* Active Crew List */}
          {members.length > 0 && (
            <div className="text-[11px] text-[#4A5058]">
              <span className="font-semibold text-[#1C1F22]">Crew: </span>
              {members
                .slice(0, 6)
                .map((m) => m.displayName)
                .join(', ')}
              {members.length > 6 ? ` +${members.length - 6} more` : ''}
            </div>
          )}

          {/* Put Your POV Form */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-2 rounded-xl border border-[#E4DDD0] bg-white p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1C1F22]">
                <MessageSquarePlus className="h-3.5 w-3.5 text-[#1E4D3B]" aria-hidden="true" />
                Put your POV
              </span>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="POV target destination"
                  value={effectiveTargetStopId}
                  onChange={(e) => {
                    setFilterMode('all');
                    setTargetStopId(e.target.value);
                  }}
                  className="max-w-[145px] truncate rounded-md border border-[#E4DDD0] bg-[#FAF8F3] px-2 py-1 text-[11px] font-medium text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
                >
                  <option value="">Whole Trip</option>
                  {stops.map((s, idx) => (
                    <option key={s.id} value={s.id}>
                      #{idx + 1} {s.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="POV stance"
                  value={stance}
                  onChange={(e) => setStance(e.target.value as PovStance)}
                  className="rounded-md border border-[#E4DDD0] bg-[#FAF8F3] px-2 py-1 text-[11px] font-medium text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
                >
                  {POV_STANCES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={600}
                placeholder="Share your perspective, timing tip, food rec, or route vibe..."
                aria-label="Your point of view"
                className="min-h-[36px] flex-1 rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] px-3 py-1.5 text-xs text-[#1C1F22] placeholder:text-[#8E887D] focus:border-[#1E4D3B] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!comment.trim() || isSubmitting}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#1E4D3B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#163A2C] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Send className="h-3 w-3" aria-hidden="true" />
                Post
              </button>
            </div>
          </form>

          {/* POV Feed Header + Filter */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#3F454C]">
              Group POVs ({visiblePovs.length})
            </span>
            {selectedStop && (
              <div className="flex items-center gap-1 rounded-md bg-[#E4DDD0]/70 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`rounded px-2 py-0.5 font-medium ${
                    filterMode === 'all'
                      ? 'bg-white text-[#1C1F22] shadow-xs'
                      : 'text-[#5C636B]'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('selected')}
                  className={`max-w-[130px] truncate rounded px-2 py-0.5 font-medium ${
                    filterMode === 'selected'
                      ? 'bg-white text-[#1C1F22] shadow-xs'
                      : 'text-[#5C636B]'
                  }`}
                >
                  {selectedStop.name}
                </button>
              </div>
            )}
          </div>

          {visiblePovs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#D6C3A5] bg-white/80 px-3 py-3 text-center text-[11px] text-[#5C636B]">
              No POVs yet. Drop the first perspective above or invite friends with code {groupId}.
            </p>
          ) : (
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
              {visiblePovs.map((pov) => {
                const stanceMeta = POV_STANCE_MAP[pov.stance] || POV_STANCE_MAP.vibe;
                const isAuthor = pov.authorUid === currentUid;
                const canDelete = isAuthor || ownerId === currentUid;
                const isEditing = editingPovId === pov.id;

                return (
                  <div
                    key={pov.id}
                    className="rounded-xl border border-[#E4DDD0] bg-white p-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-semibold text-[#1C1F22]">
                            {pov.authorName}
                          </span>
                          <span className="text-[#9E978B]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-medium text-[#1E4D3B]">
                            {pov.stopName || 'Whole Trip'}
                          </span>
                          <span className="text-[#9E978B]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold uppercase tracking-wide text-[10px] text-[#D97724]">
                            {stanceMeta.label}
                          </span>
                        </div>
                      </div>

                      {(isAuthor || canDelete) && !isEditing && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          {isAuthor && (
                            <button
                              type="button"
                              aria-label="Edit your POV"
                              onClick={() => {
                                setEditingPovId(pov.id);
                                setEditComment(pov.comment);
                                setEditStance(pov.stance);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#787F87] hover:bg-[#FAF8F3] hover:text-[#1C1F22]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              aria-label="Delete POV"
                              onClick={() => onDeletePov(pov.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#787F87] hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="mt-2 space-y-1.5">
                        <div className="flex gap-1.5">
                          <select
                            aria-label="Edit POV stance"
                            value={editStance}
                            onChange={(e) =>
                              setEditStance(e.target.value as PovStance)
                            }
                            className="rounded border border-[#E4DDD0] px-1.5 py-1 text-[11px]"
                          >
                            {POV_STANCES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={editComment}
                            onChange={(e) => setEditComment(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') setEditingPovId(null);
                            }}
                            maxLength={600}
                            className="flex-1 rounded border border-[#E4DDD0] px-2 py-1 text-xs focus:border-[#1E4D3B] focus:outline-none"
                          />
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingPovId(null)}
                            className="rounded px-2.5 py-1 text-[11px] text-[#5C636B] hover:bg-[#EFE9DC]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdatePov(pov.id, {
                                stopId: pov.stopId,
                                stopName: pov.stopName,
                                stance: editStance,
                                comment: editComment,
                              }).then((ok) => {
                                if (ok) setEditingPovId(null);
                              })
                            }
                            className="rounded bg-[#1E4D3B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#163A2C]"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1 text-xs leading-relaxed text-[#3F454C]">
                        {pov.comment}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
