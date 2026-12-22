import { useMemo, useState } from "react";
import {
  Search,
  ArrowRight,
  Trash2,
  Download,
  FileText,
  Plus,
} from "lucide-react";
import type { MeetingRecord, MeetingTask } from "../types.ts";
import { downloadMeetingAsPdf, downloadMeetingAsTxt } from "../lib/exportUtils.ts";
import { formatReadableDate } from "../lib/speakers.ts";

interface MeetingHistoryViewProps {
  meetings: MeetingRecord[];
  tasks: MeetingTask[];
  onOpenMeeting: (meetingId: string) => void;
  onDeleteMeeting: (meetingId: string) => void;
  onCreateNewMeeting: () => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
}

export function MeetingHistoryView({
  meetings,
  tasks,
  onOpenMeeting,
  onDeleteMeeting,
  onCreateNewMeeting,
  onNotify,
}: MeetingHistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...meetings]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((m) => {
        if (!q) return true;
        const text = `${m.title} ${m.language} ${m.summaryLines.join(" ")}`.toLowerCase();
        return text.includes(q);
      });
  }, [meetings, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[26px] font-bold tracking-tight text-[#1E1B2E]">
            Meeting History
          </h1>
          <p className="text-[14.5px] text-[#524B6B]">
            Reopen, export, or remove saved meeting summaries and task lists stored locally.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNewMeeting}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6344E6] hover:bg-[#5235CC] text-white text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Meeting
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-[#8C83A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search saved meetings..."
          aria-label="Search meeting history"
          className="w-full rounded-xl border border-[#DDD6EE] bg-white pl-10 pr-3.5 py-2.5 text-[14px] text-[#1E1B2E] placeholder:text-[#9C94B5] focus:border-[#6344E6] focus:outline-none focus:ring-2 focus:ring-[#6344E6]/15"
        />
      </div>

      {sortedMeetings.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E4DEF2] px-6 py-14 text-center space-y-3">
          <FileText className="h-9 w-9 mx-auto text-[#B4A9D6]" />
          <p className="text-[15.5px] font-semibold text-[#1E1B2E]">
            {meetings.length === 0 ? "No meetings saved yet" : "No meetings match your search"}
          </p>
          <p className="text-[13.5px] text-[#6E6787]">
            {meetings.length === 0
              ? "Processed meeting summaries will appear here for easy access."
              : "Try a different keyword or clear the search input."}
          </p>
          {meetings.length === 0 && (
            <button
              type="button"
              onClick={onCreateNewMeeting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6344E6] text-white text-[13.5px] font-semibold hover:bg-[#5235CC]"
            >
              Create New Meeting
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sortedMeetings.map((meeting) => {
            const linkedTasks = tasks.filter(
              (t) => t.meetingId === meeting.id && t.confirmationState !== "Rejected"
            );
            const completedCount = linkedTasks.filter((t) => t.status === "Completed").length;

            return (
              <article
                key={meeting.id}
                className="rounded-2xl bg-white border border-[#E4DEF2] p-6 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-[#6E6787]">
                      <span className="font-tabular">{formatReadableDate(meeting.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{meeting.language}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-tabular">
                        {linkedTasks.length} {linkedTasks.length === 1 ? "task" : "tasks"} (
                        {completedCount} completed)
                      </span>
                      {meeting.isSampleDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#4529B8] font-medium">Sample demo</span>
                        </>
                      )}
                    </div>

                    <h2 className="text-[19px] font-semibold text-[#1E1B2E]">
                      {meeting.title}
                    </h2>

                    <p className="text-[14px] text-[#524B6B] leading-relaxed max-w-3xl">
                      {meeting.summaryLines.slice(0, 2).join(" ") ||
                        "No summary lines saved for this meeting."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenMeeting(meeting.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EFEAFF] hover:bg-[#E3DAFF] text-[#4529B8] text-[13px] font-semibold transition-colors whitespace-nowrap"
                    >
                      Open Summary
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadMeetingAsTxt(meeting, linkedTasks);
                        onNotify("success", "Downloaded summary as TXT.");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD6EE] hover:bg-[#FAF9FD] text-[13px] font-medium text-[#524B6B] whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      TXT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadMeetingAsPdf(meeting, linkedTasks);
                        onNotify("success", "Downloaded summary as PDF.");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD6EE] hover:bg-[#FAF9FD] text-[13px] font-medium text-[#524B6B] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </button>

                    {confirmDeleteId === meeting.id ? (
                      <div className="inline-flex items-center gap-2 pl-2">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteMeeting(meeting.id);
                            setConfirmDeleteId(null);
                            onNotify("info", "Deleted meeting record and its tasks.");
                          }}
                          className="text-[13px] font-semibold text-[#B91C1C] hover:underline"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[13px] text-[#6E6787] hover:text-[#1E1B2E]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(meeting.id)}
                        aria-label={`Delete ${meeting.title}`}
                        className="p-2 rounded-xl border border-[#E4DEF2] text-[#6E6787] hover:text-[#B91C1C] hover:bg-[#FEF2F2] hover:border-[#FECACA] transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
