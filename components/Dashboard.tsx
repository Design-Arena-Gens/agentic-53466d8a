"use client";

import { FormEvent, useMemo, useState } from "react";
import { usePersistentState } from "../hooks/usePersistentState";
import {
  Assignment,
  CanvasEvent,
  Goal,
  Reminder,
  ScheduleEntry
} from "../lib/types";

const uuid = () => {
  const cryptoRef =
    typeof globalThis !== "undefined" ? (globalThis.crypto ?? null) : null;
  if (cryptoRef && "randomUUID" in cryptoRef) {
    return (cryptoRef as Crypto).randomUUID();
  }
  return Math.random().toString(36).slice(2, 10);
};

const defaultSchedule: ScheduleEntry[] = [
  {
    id: uuid(),
    time: "07:00",
    title: "Morning routine",
    details: "Meditate, review priorities, light workout",
    category: "personal"
  },
  {
    id: uuid(),
    time: "09:00",
    title: "Focus block",
    details: "Deep work on top priority task",
    category: "work"
  }
];

const defaultGoals: Goal[] = [
  {
    id: uuid(),
    title: "Finish course project proposal",
    description: "Draft outline, collect references, share with mentor",
    deadline: new Date().toISOString().split("T")[0],
    completed: false,
    progress: 35
  },
  {
    id: uuid(),
    title: "Read 20 pages daily",
    completed: false,
    progress: 60
  }
];

const defaultAssignments: Assignment[] = [
  {
    id: uuid(),
    course: "CS 410",
    title: "Algorithm design worksheet",
    dueDate: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString(),
    status: "in-progress",
    notes: "Focus on dynamic programming proofs"
  }
];

const defaultReminders: Reminder[] = [
  {
    id: uuid(),
    title: "Canvas: Quiz 4 opens",
    course: "ENG 120",
    dueDate: new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString(),
    source: "canvas",
    completed: false,
    link: "https://canvas.instructure.com"
  }
];

type ScheduleFormState = {
  time: string;
  title: string;
  details: string;
  category: "work" | "study" | "personal";
};

type GoalFormState = {
  title: string;
  description: string;
  deadline: string;
  progress: number;
};

type AssignmentFormState = {
  course: string;
  title: string;
  dueDate: string;
  status: "not-started" | "in-progress" | "done";
  notes: string;
};

type ReminderFormState = {
  title: string;
  dueDate: string;
  course: string;
};

const id = () => uuid();

function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "numeric"
  }).format(date);
}

function formatTime(value: string) {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "numeric"
  }).format(new Date(0, 0, 0, hours, minutes));
}

function relativeDueDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = date.getTime() - Date.now();
  const diffDays = Math.round(diffMs / (24 * 3600 * 1000));
  if (diffDays === 0) return "Due today";
  if (diffDays > 0) {
    return diffDays === 1 ? "Due tomorrow" : `Due in ${diffDays} days`;
  }
  const overdue = Math.abs(diffDays);
  return overdue === 1 ? "1 day overdue" : `${overdue} days overdue`;
}

function badgeClass(status: string) {
  if (status === "done" || status === "completed") return "badge success";
  if (status === "overdue") return "badge danger";
  if (status === "in-progress") return "badge";
  return "badge";
}

async function importCanvasEvents(url: string): Promise<CanvasEvent[]> {
  const response = await fetch("/api/canvas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url })
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || "Unable to fetch Canvas feed");
  }

  const data = (await response.json()) as { events: CanvasEvent[] };
  return data.events;
}

export default function Dashboard() {
  const [schedule, setSchedule] = usePersistentState<ScheduleEntry[]>(
    "schedule",
    defaultSchedule
  );
  const [goals, setGoals] = usePersistentState<Goal[]>("goals", defaultGoals);
  const [assignments, setAssignments] = usePersistentState<Assignment[]>(
    "assignments",
    defaultAssignments
  );
  const [reminders, setReminders] = usePersistentState<Reminder[]>(
    "reminders",
    defaultReminders
  );
  const [scheduleForm, setScheduleForm] = useState<ScheduleFormState>({
    time: "",
    title: "",
    details: "",
    category: "study"
  });
  const [goalForm, setGoalForm] = useState<GoalFormState>({
    title: "",
    description: "",
    deadline: "",
    progress: 0
  });
  const [assignmentForm, setAssignmentForm] = useState<AssignmentFormState>({
    course: "",
    title: "",
    dueDate: "",
    status: "not-started",
    notes: ""
  });
  const [reminderForm, setReminderForm] = useState<ReminderFormState>({
    title: "",
    dueDate: "",
    course: ""
  });
  const [canvasUrl, setCanvasUrl] = useState("");
  const [canvasStatus, setCanvasStatus] = useState<
    { kind: "idle" | "loading" | "success" | "error"; message?: string }
  >({ kind: "idle" });

  const sortedSchedule = useMemo(
    () => [...schedule].sort((a, b) => a.time.localeCompare(b.time)),
    [schedule]
  );

  const upcomingAssignments = useMemo(
    () =>
      [...assignments].sort(
        (a, b) =>
          new Date(a.dueDate ?? 0).getTime() -
          new Date(b.dueDate ?? 0).getTime()
      ),
    [assignments]
  );

  const openGoals = useMemo(
    () => goals.filter((goal) => !goal.completed),
    [goals]
  );

  const activeReminders = useMemo(
    () =>
      [...reminders].sort(
        (a, b) =>
          new Date(a.dueDate ?? 0).getTime() -
          new Date(b.dueDate ?? 0).getTime()
      ),
    [reminders]
  );

  function handleAddSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scheduleForm.title) return;

    setSchedule((prev) => [
      ...prev,
      {
        id: id(),
        time: scheduleForm.time || "00:00",
        title: scheduleForm.title,
        details: scheduleForm.details || undefined,
        category: scheduleForm.category
      }
    ]);

    setScheduleForm({ time: "", title: "", details: "", category: "study" });
  }

  function handleDeleteSchedule(entryId: string) {
    setSchedule((prev) => prev.filter((entry) => entry.id !== entryId));
  }

  function handleAddGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!goalForm.title) return;

    setGoals((prev) => [
      ...prev,
      {
        id: id(),
        title: goalForm.title,
        description: goalForm.description || undefined,
        deadline: goalForm.deadline || undefined,
        completed: false,
        progress: goalForm.progress
      }
    ]);

    setGoalForm({ title: "", description: "", deadline: "", progress: 0 });
  }

  function toggleGoal(goalId: string) {
    setGoals((prev) =>
      prev.map((goal) =>
        goal.id === goalId ? { ...goal, completed: !goal.completed } : goal
      )
    );
  }

  function updateGoalProgress(goalId: string, progress: number) {
    setGoals((prev) =>
      prev.map((goal) =>
        goal.id === goalId ? { ...goal, progress } : goal
      )
    );
  }

  function deleteGoal(goalId: string) {
    setGoals((prev) => prev.filter((goal) => goal.id !== goalId));
  }

  function handleAddAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignmentForm.title || !assignmentForm.course) return;

    setAssignments((prev) => [
      ...prev,
      {
        id: id(),
        title: assignmentForm.title,
        course: assignmentForm.course,
        dueDate: assignmentForm.dueDate || new Date().toISOString(),
        status: assignmentForm.status,
        notes: assignmentForm.notes || undefined
      }
    ]);

    setAssignmentForm({
      course: "",
      title: "",
      dueDate: "",
      status: "not-started",
      notes: ""
    });
  }

  function updateAssignmentStatus(assignId: string, status: Assignment["status"]) {
    setAssignments((prev) =>
      prev.map((assignment) =>
        assignment.id === assignId ? { ...assignment, status } : assignment
      )
    );
  }

  function deleteAssignment(assignId: string) {
    setAssignments((prev) =>
      prev.filter((assignment) => assignment.id !== assignId)
    );
  }

  function handleAddReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reminderForm.title) return;
    setReminders((prev) => [
      ...prev,
      {
        id: id(),
        title: reminderForm.title,
        dueDate: reminderForm.dueDate || undefined,
        course: reminderForm.course || undefined,
        completed: false,
        source: "manual"
      }
    ]);
    setReminderForm({ title: "", dueDate: "", course: "" });
  }

  function toggleReminder(reminderId: string) {
    setReminders((prev) =>
      prev.map((reminder) =>
        reminder.id === reminderId
          ? { ...reminder, completed: !reminder.completed }
          : reminder
      )
    );
  }

  function deleteReminder(reminderId: string) {
    setReminders((prev) =>
      prev.filter((reminder) => reminder.id !== reminderId)
    );
  }

  async function handleCanvasImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canvasUrl) return;
    try {
      setCanvasStatus({ kind: "loading", message: "Fetching Canvas calendar…" });
      const events = await importCanvasEvents(canvasUrl);
      const importedReminders: Reminder[] = events.map((event) => ({
        id: event.uid,
        title: event.title,
        dueDate: event.start,
        completed: false,
        course: event.course,
        link: event.url,
        source: "canvas"
      }));

      setReminders((prev) => {
        const existing = new Map(prev.map((item) => [item.id, item]));
        importedReminders.forEach((item) => {
          existing.set(item.id, { ...item, completed: existing.get(item.id)?.completed ?? false });
        });
        return Array.from(existing.values());
      });

      setCanvasStatus({ kind: "success", message: `Synced ${importedReminders.length} reminders` });
    } catch (error) {
      setCanvasStatus({
        kind: "error",
        message:
          error instanceof Error ? error.message : "Unable to import Canvas data"
      });
    }
  }

  return (
    <main>
      <div className="container">
        <header className="page-header">
          <h1>Personal Command Center</h1>
          <p>Plan your day, track goals, stay on top of assignments, and sync Canvas reminders.</p>
        </header>

        <div className="grid">
          <section className="card schedule">
            <div className="card-header">
              <h2>Daily Schedule</h2>
              <span className="muted">{sortedSchedule.length} items</span>
            </div>

            <form className="form" onSubmit={handleAddSchedule}>
              <div className="form-row two">
                <div>
                  <label htmlFor="schedule-time">Time</label>
                  <input
                    id="schedule-time"
                    type="time"
                    value={scheduleForm.time}
                    onChange={(event) =>
                      setScheduleForm((state) => ({
                        ...state,
                        time: event.target.value
                      }))
                    }
                  />
                </div>
                <div>
                  <label htmlFor="schedule-category">Category</label>
                  <select
                    id="schedule-category"
                    value={scheduleForm.category}
                    onChange={(event) =>
                      setScheduleForm((state) => ({
                        ...state,
                        category: event.target.value as ScheduleFormState["category"]
                      }))
                    }
                  >
                    <option value="study">Study</option>
                    <option value="work">Work</option>
                    <option value="personal">Personal</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div>
                  <label htmlFor="schedule-title">Title</label>
                  <input
                    id="schedule-title"
                    type="text"
                    placeholder="Focus block, class, workout…"
                    value={scheduleForm.title}
                    onChange={(event) =>
                      setScheduleForm((state) => ({
                        ...state,
                        title: event.target.value
                      }))
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div>
                  <label htmlFor="schedule-details">Details</label>
                  <textarea
                    id="schedule-details"
                    placeholder="Agenda, location, prep items…"
                    value={scheduleForm.details}
                    onChange={(event) =>
                      setScheduleForm((state) => ({
                        ...state,
                        details: event.target.value
                      }))
                    }
                  />
                </div>
              </div>
              <button className="btn" type="submit">
                Add to schedule
              </button>
            </form>

            <div className="section">
              {sortedSchedule.length === 0 ? (
                <div className="empty-state">
                  No schedule blocks yet. Add your first focus block or class.
                </div>
              ) : (
                sortedSchedule.map((entry) => (
                  <div key={entry.id} className="item">
                    <div className="item-content">
                      <div className="item-meta">
                        <span className="pill">{formatTime(entry.time)}</span>
                        <span className="muted">
                          {entry.category ? entry.category.toUpperCase() : ""}
                        </span>
                      </div>
                      <span className="item-title">{entry.title}</span>
                      {entry.details && (
                        <span className="muted">{entry.details}</span>
                      )}
                    </div>
                    <div className="item-actions">
                      <button
                        className="btn secondary"
                        type="button"
                        onClick={() => handleDeleteSchedule(entry.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card goals">
            <div className="card-header">
              <h2>Goals</h2>
              <span className="muted">{openGoals.length} active</span>
            </div>

            <form className="form" onSubmit={handleAddGoal}>
              <div>
                <label htmlFor="goal-title">Goal</label>
                <input
                  id="goal-title"
                  placeholder="Complete portfolio update"
                  value={goalForm.title}
                  onChange={(event) =>
                    setGoalForm((state) => ({
                      ...state,
                      title: event.target.value
                    }))
                  }
                  required
                />
              </div>
              <div>
                <label htmlFor="goal-description">Plan</label>
                <textarea
                  id="goal-description"
                  placeholder="Key steps, checkpoints, or notes…"
                  value={goalForm.description}
                  onChange={(event) =>
                    setGoalForm((state) => ({
                      ...state,
                      description: event.target.value
                    }))
                  }
                />
              </div>
              <div>
                <label htmlFor="goal-deadline">Deadline</label>
                <input
                  id="goal-deadline"
                  type="date"
                  value={goalForm.deadline}
                  onChange={(event) =>
                    setGoalForm((state) => ({
                      ...state,
                      deadline: event.target.value
                    }))
                  }
                />
              </div>
              <div>
                <label htmlFor="goal-progress">Progress: {goalForm.progress}%</label>
                <input
                  id="goal-progress"
                  type="range"
                  min={0}
                  max={100}
                  value={goalForm.progress}
                  onChange={(event) =>
                    setGoalForm((state) => ({
                      ...state,
                      progress: Number(event.target.value)
                    }))
                  }
                />
              </div>
              <button className="btn" type="submit">
                Track goal
              </button>
            </form>

            <div className="section">
              {goals.length === 0 ? (
                <div className="empty-state">
                  Add your first goal to keep long-term efforts on track.
                </div>
              ) : (
                goals.map((goal) => (
                  <div key={goal.id} className="item">
                    <div className="item-content">
                      <div className="item-meta">
                        <label className="toggle-row">
                          <input
                            type="checkbox"
                            className="checkbox"
                            checked={goal.completed}
                            onChange={() => toggleGoal(goal.id)}
                          />
                          Completed
                        </label>
                        {goal.deadline && (
                          <span className="muted">{relativeDueDate(goal.deadline)}</span>
                        )}
                      </div>
                      <span className="item-title">{goal.title}</span>
                      {goal.description && (
                        <span className="muted">{goal.description}</span>
                      )}
                      <div className="muted">Progress: {goal.progress}%</div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={goal.progress}
                        onChange={(event) =>
                          updateGoalProgress(goal.id, Number(event.target.value))
                        }
                      />
                    </div>
                    <div className="item-actions">
                      <button
                        className="btn secondary"
                        type="button"
                        onClick={() => deleteGoal(goal.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card assignments">
            <div className="card-header">
              <h2>Assignments</h2>
              <span className="muted">{assignments.length} tracked</span>
            </div>

            <form className="form" onSubmit={handleAddAssignment}>
              <div className="form-row two">
                <div>
                  <label htmlFor="assignment-course">Course</label>
                  <input
                    id="assignment-course"
                    placeholder="Data Structures"
                    value={assignmentForm.course}
                    onChange={(event) =>
                      setAssignmentForm((state) => ({
                        ...state,
                        course: event.target.value
                      }))
                    }
                    required
                  />
                </div>
                <div>
                  <label htmlFor="assignment-due">Due date</label>
                  <input
                    id="assignment-due"
                    type="datetime-local"
                    value={assignmentForm.dueDate}
                    onChange={(event) =>
                      setAssignmentForm((state) => ({
                        ...state,
                        dueDate: event.target.value
                      }))
                    }
                  />
                </div>
              </div>
              <div>
                <label htmlFor="assignment-title">Assignment</label>
                <input
                  id="assignment-title"
                  placeholder="Lab 3: Graph traversals"
                  value={assignmentForm.title}
                  onChange={(event) =>
                    setAssignmentForm((state) => ({
                      ...state,
                      title: event.target.value
                    }))
                  }
                  required
                />
              </div>
              <div>
                <label htmlFor="assignment-status">Status</label>
                <select
                  id="assignment-status"
                  value={assignmentForm.status}
                  onChange={(event) =>
                    setAssignmentForm((state) => ({
                      ...state,
                      status: event.target.value as Assignment["status"]
                    }))
                  }
                >
                  <option value="not-started">Not started</option>
                  <option value="in-progress">In progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
              <div>
                <label htmlFor="assignment-notes">Notes</label>
                <textarea
                  id="assignment-notes"
                  placeholder="Link to rubric, blockers, questions…"
                  value={assignmentForm.notes}
                  onChange={(event) =>
                    setAssignmentForm((state) => ({
                      ...state,
                      notes: event.target.value
                    }))
                  }
                />
              </div>
              <button className="btn" type="submit">
                Add assignment
              </button>
            </form>

            <div className="list">
              {upcomingAssignments.length === 0 ? (
                <div className="empty-state">
                  Capture assignments to keep due dates under control.
                </div>
              ) : (
                upcomingAssignments.map((assignment) => (
                  <div key={assignment.id} className="item">
                    <div className="item-content">
                      <div className="item-meta">
                        <span className="pill">{assignment.course}</span>
                        {assignment.dueDate && (
                          <span className={badgeClass(assignment.status)}>
                            {relativeDueDate(assignment.dueDate) ||
                              formatDate(assignment.dueDate)}
                          </span>
                        )}
                      </div>
                      <span className="item-title">{assignment.title}</span>
                      {assignment.notes && (
                        <span className="muted">{assignment.notes}</span>
                      )}
                      <div className="item-meta">
                        <label>
                          <span className="muted">Status</span>
                          <select
                            value={assignment.status}
                            onChange={(event) =>
                              updateAssignmentStatus(
                                assignment.id,
                                event.target.value as Assignment["status"]
                              )
                            }
                          >
                            <option value="not-started">Not started</option>
                            <option value="in-progress">In progress</option>
                            <option value="done">Done</option>
                          </select>
                        </label>
                      </div>
                    </div>
                    <div className="item-actions">
                      <button
                        className="btn secondary"
                        type="button"
                        onClick={() => deleteAssignment(assignment.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card reminders">
            <div className="card-header">
              <h2>Reminders & Canvas Sync</h2>
              <span className="muted">{activeReminders.length} tracked</span>
            </div>

            <div className="canvas-import">
              <div>
                <strong>Canvas calendar import</strong>
                <p className="muted">
                  Paste your Canvas calendar feed URL to sync quizzes, assignments, and events.
                  You can find it under Calendar → `Calendar Feed` inside Canvas.
                </p>
              </div>
              <form onSubmit={handleCanvasImport} className="form">
                <div>
                  <label htmlFor="canvas-url">Canvas ICS feed URL</label>
                  <input
                    id="canvas-url"
                    type="url"
                    placeholder="https://yourinstitution.instructure.com/feeds/calendars/user_xxx.ics"
                    value={canvasUrl}
                    onChange={(event) => setCanvasUrl(event.target.value)}
                    required
                  />
                </div>
                <button className="btn" type="submit" disabled={canvasStatus.kind === "loading"}>
                  {canvasStatus.kind === "loading" ? "Syncing…" : "Import from Canvas"}
                </button>
              </form>
              {canvasStatus.kind !== "idle" && (
                <span
                  className={
                    canvasStatus.kind === "error" ? "muted" : "muted"
                  }
                >
                  {canvasStatus.message}
                </span>
              )}
            </div>

            <hr className="divider" />

            <form className="form" onSubmit={handleAddReminder}>
              <div className="form-row two">
                <div>
                  <label htmlFor="reminder-title">Reminder</label>
                  <input
                    id="reminder-title"
                    placeholder="Follow up with advisor"
                    value={reminderForm.title}
                    onChange={(event) =>
                      setReminderForm((state) => ({
                        ...state,
                        title: event.target.value
                      }))
                    }
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reminder-course">Course / context</label>
                  <input
                    id="reminder-course"
                    placeholder="Optional"
                    value={reminderForm.course}
                    onChange={(event) =>
                      setReminderForm((state) => ({
                        ...state,
                        course: event.target.value
                      }))
                    }
                  />
                </div>
              </div>
              <div>
                <label htmlFor="reminder-due">Due date</label>
                <input
                  id="reminder-due"
                  type="datetime-local"
                  value={reminderForm.dueDate}
                  onChange={(event) =>
                    setReminderForm((state) => ({
                      ...state,
                      dueDate: event.target.value
                    }))
                  }
                />
              </div>
              <button className="btn" type="submit">
                Save reminder
              </button>
            </form>

            <div className="canvas-list">
              {activeReminders.length === 0 ? (
                <div className="empty-state">
                  No reminders yet. Import from Canvas or add manual follow-ups.
                </div>
              ) : (
                activeReminders.map((reminder) => (
                  <div key={reminder.id} className="item">
                    <div className="item-content">
                      <div className="item-meta">
                        <label className="toggle-row">
                          <input
                            type="checkbox"
                            className="checkbox"
                            checked={reminder.completed}
                            onChange={() => toggleReminder(reminder.id)}
                          />
                          Completed
                        </label>
                        {reminder.source && (
                          <span className="pill">
                            {reminder.source === "canvas" ? "Canvas" : "Manual"}
                          </span>
                        )}
                      </div>
                      <span className="item-title">{reminder.title}</span>
                      {(reminder.course || reminder.dueDate) && (
                        <span className="muted">
                          {reminder.course ? `${reminder.course} • ` : ""}
                          {relativeDueDate(reminder.dueDate) ||
                            formatDate(reminder.dueDate)}
                        </span>
                      )}
                      {reminder.link && (
                        <a className="muted" href={reminder.link} target="_blank" rel="noreferrer">
                          Open in Canvas
                        </a>
                      )}
                    </div>
                    <div className="item-actions">
                      <button
                        className="btn secondary"
                        type="button"
                        onClick={() => deleteReminder(reminder.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
