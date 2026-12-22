import { jsPDF } from "jspdf";
import type { MeetingRecord, MeetingTask } from "../types.ts";
import { formatReadableDate, getDisplayDeadline } from "./speakers.ts";

function sanitizeFileSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "meeting-summary"
  );
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value: string): string {
  const safe = String(value ?? "");
  // Prevent CSV formula injection
  const neutralized = /^[=+\-@\t\r]/.test(safe) ? `'${safe}` : safe;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildMeetingSummaryText(meeting: MeetingRecord, tasks: MeetingTask[]): string {
  const lines: string[] = [];
  lines.push("MEETMIND AI — MEETING SUMMARY");
  lines.push("========================================");
  lines.push(`Title: ${meeting.title}`);
  lines.push(`Date: ${formatReadableDate(meeting.date)}`);
  lines.push(`Language: ${meeting.language}`);
  if (meeting.isSampleDemo) {
    lines.push("Note: Sample demonstration record");
  }
  lines.push("");

  lines.push("SPEAKERS IDENTIFIED");
  lines.push("-------------------");
  if (meeting.speakers.length === 0) {
    lines.push("- Speaker not identified");
  } else {
    meeting.speakers.forEach((sp) => {
      const labelNote = sp.displayName !== sp.label ? ` (labeled ${sp.label})` : "";
      lines.push(`- ${sp.displayName}${labelNote}${sp.uncertain ? " [Needs identification]" : ""}`);
    });
  }
  lines.push("");

  lines.push("FIVE-LINE SUMMARY");
  lines.push("-----------------");
  if (meeting.summaryLines.length === 0) {
    lines.push("- No summary lines recorded.");
  } else {
    meeting.summaryLines.forEach((line, idx) => lines.push(`${idx + 1}. ${line}`));
  }
  lines.push("");

  lines.push("IMPORTANT DISCUSSION POINTS");
  lines.push("---------------------------");
  if (meeting.discussionPoints.length === 0) {
    lines.push("- None recorded.");
  } else {
    meeting.discussionPoints.forEach((pt) => lines.push(`- ${pt}`));
  }
  lines.push("");

  lines.push("FINAL DECISIONS");
  lines.push("---------------");
  if (meeting.decisions.length === 0) {
    lines.push("- No final decisions recorded.");
  } else {
    meeting.decisions.forEach((d) => lines.push(`- ${d}`));
  }
  lines.push("");

  lines.push("IMPORTANT ANNOUNCEMENTS");
  lines.push("-----------------------");
  if (meeting.announcements.length === 0) {
    lines.push("- No announcements recorded.");
  } else {
    meeting.announcements.forEach((a) => lines.push(`- ${a}`));
  }
  lines.push("");

  lines.push("FOLLOW-UP REQUIREMENTS");
  lines.push("----------------------");
  if (meeting.followUpRequirements.length === 0) {
    lines.push("- None recorded.");
  } else {
    meeting.followUpRequirements.forEach((f) => lines.push(`- ${f}`));
  }
  lines.push("");

  lines.push("ACTION ITEMS & TASKS");
  lines.push("--------------------");
  const activeTasks = tasks.filter((t) => t.confirmationState !== "Rejected");
  if (activeTasks.length === 0) {
    lines.push("- No action items recorded.");
  } else {
    activeTasks.forEach((t, idx) => {
      lines.push(`${idx + 1}. ${t.description}`);
      lines.push(`   Owner: ${t.owner || "Not assigned"}`);
      lines.push(`   Deadline: ${getDisplayDeadline(t.deadline, t.deadlineDate)}`);
      lines.push(`   Priority: ${t.priority} | Status: ${t.status} | Review: ${t.confirmationState}`);
      if (t.sourceSentence) {
        lines.push(`   Source: "${t.sourceSentence}"`);
      }
      lines.push("");
    });
  }

  return lines.join("\n");
}

export function downloadMeetingAsTxt(meeting: MeetingRecord, tasks: MeetingTask[]): void {
  const content = buildMeetingSummaryText(meeting, tasks);
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  triggerDownload(blob, `${sanitizeFileSlug(meeting.title)}-summary.txt`);
}

export function downloadMeetingAsPdf(meeting: MeetingRecord, tasks: MeetingTask[]): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(28);
    y += 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(79, 52, 190);
    doc.text(title, margin, y);
    y += 6;
    doc.setDrawColor(228, 222, 242);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addWrappedLines = (items: string[], numbered = false, emptyText = "None recorded.") => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(35, 31, 56);
    if (items.length === 0) {
      ensureSpace(16);
      doc.setTextColor(110, 103, 135);
      doc.text(emptyText, margin, y);
      y += 16;
      return;
    }
    items.forEach((item, index) => {
      const prefix = numbered ? `${index + 1}. ` : "• ";
      const lines = doc.splitTextToSize(`${prefix}${item}`, maxWidth) as string[];
      ensureSpace(lines.length * 14 + 4);
      doc.text(lines, margin, y);
      y += lines.length * 14 + 3;
    });
  };

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(30, 27, 46);
  doc.text("MEETMIND AI", margin, y);
  y += 22;

  doc.setFontSize(13);
  doc.setTextColor(69, 41, 184);
  const titleLines = doc.splitTextToSize(meeting.title, maxWidth) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 17;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(110, 103, 135);
  const metaParts = [
    `Date: ${formatReadableDate(meeting.date)}`,
    `Language: ${meeting.language}`,
    ...(meeting.isSampleDemo ? ["Sample Demo Data"] : []),
  ];
  doc.text(metaParts.join("  •  "), margin, y);
  y += 18;

  addSectionHeading("Five-Line Summary");
  addWrappedLines(meeting.summaryLines, true, "No summary lines recorded.");

  addSectionHeading("Important Discussion Points");
  addWrappedLines(meeting.discussionPoints, false, "No discussion points recorded.");

  addSectionHeading("Final Decisions");
  addWrappedLines(meeting.decisions, false, "No final decisions recorded.");

  addSectionHeading("Important Announcements");
  addWrappedLines(meeting.announcements, false, "No announcements recorded.");

  addSectionHeading("Follow-Up Requirements");
  addWrappedLines(meeting.followUpRequirements, false, "No follow-up requirements recorded.");

  addSectionHeading("Action Items & Tasks");
  const activeTasks = tasks.filter((t) => t.confirmationState !== "Rejected");
  if (activeTasks.length === 0) {
    addWrappedLines([], false, "No action items extracted.");
  } else {
    activeTasks.forEach((task, idx) => {
      const titleText = `${idx + 1}. ${task.description}`;
      const detailText = `Owner: ${task.owner || "Not assigned"}  |  Deadline: ${getDisplayDeadline(
        task.deadline,
        task.deadlineDate
      )}  |  Priority: ${task.priority}  |  Status: ${task.status}  |  ${task.confirmationState}`;
      const titleWrapped = doc.splitTextToSize(titleText, maxWidth) as string[];
      const detailWrapped = doc.splitTextToSize(detailText, maxWidth - 10) as string[];
      const quoteWrapped = task.sourceSentence
        ? (doc.splitTextToSize(`Source: "${task.sourceSentence}"`, maxWidth - 10) as string[])
        : [];
      const totalHeight =
        titleWrapped.length * 14 + detailWrapped.length * 12 + quoteWrapped.length * 12 + 14;
      ensureSpace(totalHeight);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(30, 27, 46);
      doc.text(titleWrapped, margin, y);
      y += titleWrapped.length * 13 + 2;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      doc.setTextColor(82, 75, 107);
      doc.text(detailWrapped, margin + 10, y);
      y += detailWrapped.length * 12 + 2;

      if (quoteWrapped.length > 0) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8.5);
        doc.setTextColor(110, 103, 135);
        doc.text(quoteWrapped, margin + 10, y);
        y += quoteWrapped.length * 12;
      }
      y += 8;
    });
  }

  doc.save(`${sanitizeFileSlug(meeting.title)}-summary.pdf`);
}

export function downloadTasksAsCsv(tasks: MeetingTask[], fileName = "meetmind-tasks.csv"): void {
  const headers = [
    "Task",
    "Assigned Person",
    "Deadline",
    "Deadline Date (ISO)",
    "Priority",
    "Status",
    "Confirmation",
    "Meeting",
    "Source Sentence",
  ];

  const rows = tasks.map((t) => [
    csvCell(t.description),
    csvCell(t.owner || "Not assigned"),
    csvCell(getDisplayDeadline(t.deadline, t.deadlineDate)),
    csvCell(t.deadlineDate || ""),
    csvCell(t.priority),
    csvCell(t.status),
    csvCell(t.confirmationState),
    csvCell(t.meetingTitle),
    csvCell(t.sourceSentence || ""),
  ]);

  const csvContent = [headers.map(csvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n");
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8" });
  triggerDownload(blob, fileName);
}
