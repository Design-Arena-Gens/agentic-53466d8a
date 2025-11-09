import { NextResponse } from "next/server";
import ical, { DateWithTimeZone, VEvent } from "node-ical";
import { CanvasEvent } from "../../../lib/types";

type CanvasRequest = {
  url?: string;
};

function parseSummary(summary?: string) {
  if (!summary) {
    return { title: "Canvas event", course: undefined };
  }

  const courseSeparator = summary.includes(":")
    ? ":"
    : summary.includes(" - ")
      ? " - "
      : null;

  if (!courseSeparator) {
    return { title: summary.trim(), course: undefined };
  }

  const [course, ...rest] = summary.split(courseSeparator);
  const title = rest.join(courseSeparator).trim() || summary.trim();
  return { course: course.trim(), title };
}

function extractUrl(description?: string, url?: string) {
  if (url) return url;
  if (!description) return undefined;
  const match = description.match(/https?:\/\/\S+/);
  return match ? match[0] : undefined;
}

type DateValue = Date | DateWithTimeZone | string | null | undefined;

function normalizeDate(value: DateValue): string | undefined {
  if (!value) return undefined;
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
    return undefined;
  }
  if (typeof value === "object" && value !== null) {
    const withZone = value as DateWithTimeZone & { jsDate?: Date } & {
      [key: string]: unknown;
    };
    const toJSDate = (withZone as { toJSDate?: () => Date }).toJSDate;
    if (typeof toJSDate === "function") {
      return toJSDate.call(withZone).toISOString();
    }
    if (withZone.jsDate instanceof Date) {
      return withZone.jsDate.toISOString();
    }
  }

  return undefined;
}

export async function POST(request: Request) {
  let payload: CanvasRequest;
  try {
    payload = (await request.json()) as CanvasRequest;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!payload.url) {
    return NextResponse.json({ error: "Missing Canvas calendar URL" }, { status: 400 });
  }

  try {
    const response = await fetch(payload.url);
    if (!response.ok) {
      return NextResponse.json(
        { error: `Canvas calendar responded with ${response.status}` },
        { status: 400 }
      );
    }

    const icsPayload = await response.text();
    const parsed = ical.parseICS(icsPayload);

    const events: CanvasEvent[] = Object.values(parsed)
      .filter((entry) => entry.type === "VEVENT")
      .map((entry) => {
        const vevent = entry as VEvent;
        const { course, title } = parseSummary(
          typeof vevent.summary === "string" ? vevent.summary : undefined
        );
        return {
          uid:
            vevent.uid ??
            `${normalizeDate(vevent.start as DateValue) ?? ""}-${title}`,
          title,
          course,
          start: normalizeDate(vevent.start as DateValue) ?? "",
          end: normalizeDate(vevent.end as DateValue),
          description: typeof vevent.description === "string" ? vevent.description : undefined,
          url: extractUrl(
            typeof vevent.description === "string" ? vevent.description : undefined,
            typeof vevent.url === "string" ? vevent.url : undefined
          )
        };
      })
      .filter((event) => event.title && event.start);

    events.sort(
      (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
    );

    return NextResponse.json({ events });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to import Canvas feed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
