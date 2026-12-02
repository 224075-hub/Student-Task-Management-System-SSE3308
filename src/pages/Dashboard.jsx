import { useState, useEffect, useRef } from "react";
import {
  ClipboardList,
  CheckCircle2,
  Hourglass,
  Plus,
  Trash2,
  Pencil,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import { supabase } from "../supabase";
import AdminPanel from "./AdminPanel";
import { PRIORITY_BADGE } from "../constants";

// Calls an Edge Function; the user's JWT is attached automatically
async function callFn(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try {
      msg = (await error.context.json()).error || msg;
    } catch {}
    throw new Error(msg);
  }
  return data;
}

const PRIORITIES = ["low", "medium", "high"];

function PrioritySelect({ value, onChange, className = "" }) {
  return (
    <select
      className={"select capitalize " + className}
      value={value}
      onChange={onChange}
    >
      {PRIORITIES.map((p) => (
        <option key={p} value={p}>
          {p}
        </option>
      ))}
    </select>
  );
}

function StatCard({ icon, value, label }) {
  return (
    <div className="card bg-base-100 shadow-sm">
      <div className="card-body items-center text-center p-4 gap-1">
        <div>{icon}</div>
        <div className="text-2xl font-bold">{value}</div>
        <div className="text-xs opacity-70">{label}</div>
      </div>
    </div>
  );
}

export default function Dashboard({ user }) {
  const [tasks, setTasks] = useState([]);
  const [role, setRole] = useState("student");
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [summary, setSummary] = useState(null);

  // Add form
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const addModalRef = useRef(null);

  // Edit form
  const [editId, setEditId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPriority, setEditPriority] = useState("medium");
  const editModalRef = useRef(null);

  const name = user.email.split("@")[0];
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const pending = total - completed;

  // Load this user's role (used only to show or hide the admin panel)
  useEffect(() => {
    supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setRole(data?.role ?? "student"));
  }, [user.id]);

  // Read this user's tasks + realtime refresh
  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) {
        console.error("Task load error:", error);
        alert("Unable to load tasks.");
      } else {
        setTasks(data);
      }
      setTimeout(() => setLoadingTasks(false), 2000);
    };

    load();

    const channel = supabase
      .channel("tasks-" + user.id)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks" },
        load,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user.id]);

  // Ask the server for this student's summary whenever tasks change
  useEffect(() => {
    callFn("task-summary")
      .then(setSummary)
      .catch((e) => console.error("Summary error:", e));
  }, [tasks]);

  // ---------- Add ----------
  const openAdd = () => addModalRef.current?.showModal();
  const closeAdd = () => addModalRef.current?.close();

  const addTask = async () => {
    try {
      await callFn("create-task", { title, priority });
      setTitle("");
      setPriority("medium");
      closeAdd();
    } catch (e) {
      alert(e.message);
    }
  };

  // ---------- Edit ----------
  const openEdit = (task) => {
    setEditId(task.id);
    setEditTitle(task.title);
    setEditPriority(task.priority);
    editModalRef.current?.showModal();
  };
  const closeEdit = () => editModalRef.current?.close();

  const saveEdit = async () => {
    try {
      await callFn("update-task", {
        taskId: editId,
        title: editTitle,
        priority: editPriority,
      });
      closeEdit();
    } catch (e) {
      alert(e.message);
    }
  };

  // ---------- Other actions ----------
  const toggleTask = async (taskId) => {
    try {
      await callFn("toggle-task", { taskId });
    } catch (e) {
      alert(e.message);
    }
  };

  const deleteTask = async (taskId) => {
    try {
      await callFn("delete-task", { taskId });
    } catch (e) {
      alert(e.message);
    }
  };

  const logout = () => supabase.auth.signOut();

  return (
    <div className="min-h-screen bg-base-200 lg:flex">
      {/* Sidebar (tablet/desktop) */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col bg-primary text-primary-content p-4 sticky top-0 h-screen">
        <div className="text-3xl font-bold mb-8 px-2">Task'd</div>
        <ul className="menu w-full p-0 gap-1 flex-1">
          <li>
            <a className="bg-white/90 text-primary font-semibold">
              <LayoutDashboard size={18} /> Dashboard
            </a>
          </li>
        </ul>
        <button
          className="btn btn-ghost justify-start text-primary-content"
          onClick={logout}
        >
          <LogOut size={18} /> Logout
        </button>
      </aside>

      <div className="flex-1 min-w-0">
        {/* Top bar (mobile) */}
        <header className="lg:hidden navbar bg-primary text-primary-content px-4">
          <span className="font-bold">Task'd</span>
        </header>

        <main className="max-w-4xl mx-auto p-4 md:p-8 pb-24 lg:pb-8">
          <div className="mb-6">
            <h1 className="text-2xl md:text-3xl font-bold capitalize">
              Welcome, {name}
              {role === "admin" && (
                <span className="badge badge-primary ml-2">Admin</span>
              )}
            </h1>
            <p className="text-sm opacity-70">For an organized life</p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-6">
  
            <StatCard
              icon={<ClipboardList className="text-primary" />}
              value={summary?.total ?? total}
              label="Total Tasks"
            />
            <StatCard
              icon={<CheckCircle2 className="text-success" />}
              value={summary?.completed ?? completed}
              label="Completed"
            />
            <StatCard
              icon={<Hourglass className="text-warning" />}
              value={summary?.pending ?? pending}
              label="Pending"
            />
          </div>

          {summary && (
            <div className="mb-6">
              <div className="flex justify-between text-sm mb-1">
                <span>Completion rate</span>
                <span className="font-semibold">{summary.completionRate}%</span>
              </div>
              <progress
                className="progress progress-primary w-full"
                value={summary.completionRate}
                max="100"
              ></progress>
              <p className="text-xs opacity-70 mt-2">
                Pending by priority: High {summary.pendingByPriority.high} ·
                Medium {summary.pendingByPriority.medium} · Low{" "}
                {summary.pendingByPriority.low}
              </p>
            </div>
          )}

          {/* Add button (hidden on mobile, dock has one) */}
          <div className="hidden lg:flex justify-end mb-4">
            <button className="btn btn-primary" onClick={openAdd}>
              <Plus size={18} /> Add Task
            </button>
          </div>

          {/* Task list */}
          <h2 className="text-lg font-semibold mb-2">My Tasks</h2>
          {loadingTasks ? (
            <div className="bg-base-100 rounded-box shadow-sm p-4 space-y-4">
              <div className="skeleton h-4 w-full"></div>
              <div className="skeleton h-4 w-full"></div>
              <div className="skeleton h-4 w-full"></div>
            </div>
          ) : tasks.length === 0 ? (
            <div className="alert">
              <span>
                No tasks yet. Tap “Add Task” to create your first one.
              </span>
            </div>
          ) : (
            <ul className="bg-base-100 rounded-box shadow-sm divide-y divide-base-300">
              {tasks.map((task) => (
                <li key={task.id} className="flex items-center gap-2 p-4">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-primary"
                    checked={task.completed}
                    onChange={() => toggleTask(task.id)}
                  />

                  <span
                    className={
                      "flex-1 break-words " +
                      (task.completed ? "line-through opacity-60" : "")
                    }
                  >
                    {task.title}
                  </span>

                  <span
                    className={
                      "badge badge-sm capitalize " +
                      PRIORITY_BADGE[task.priority]
                    }
                  >
                    {task.priority}
                  </span>

                  <button
                    className="btn btn-ghost btn-sm btn-square"
                    onClick={() => openEdit(task)}
                    aria-label="Edit task"
                  >
                    <Pencil size={18} />
                  </button>

                  <button
                    className="btn btn-ghost btn-sm btn-square text-error"
                    onClick={() => deleteTask(task.id)}
                    aria-label="Delete task"
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {role === "admin" && <AdminPanel currentUserId={user.id} />}
        </main>
      </div>

      {/* Bottom dock (mobile) */}
      <div className="dock lg:hidden bg-base-100">
        <button className="dock-active text-primary">
          <LayoutDashboard size={20} />
          <span className="dock-label">Home</span>
        </button>
        <button onClick={openAdd}>
          <Plus size={20} />
          <span className="dock-label">Add</span>
        </button>
        <button onClick={logout}>
          <LogOut size={20} />
          <span className="dock-label">Logout</span>
        </button>
      </div>

      {/* Add task modal */}
      <dialog ref={addModalRef} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box">
          <h3 className="font-bold text-lg mb-4">Add Task</h3>
          <input
            className="input w-full"
            placeholder="Enter task"
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTask()}
          />
          <PrioritySelect
            className="w-full mt-3"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          />
          <div className="modal-action">
            <button className="btn" onClick={closeAdd}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={addTask}>
              Add
            </button>
          </div>
        </div>
        <div className="modal-backdrop" onClick={closeAdd}></div>
      </dialog>

      {/* Edit task modal */}
      <dialog ref={editModalRef} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box">
          <h3 className="font-bold text-lg mb-4">Edit Task</h3>
          <input
            className="input w-full"
            placeholder="Task title"
            maxLength={100}
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveEdit()}
          />
          <PrioritySelect
            className="w-full mt-3"
            value={editPriority}
            onChange={(e) => setEditPriority(e.target.value)}
          />
          <div className="modal-action">
            <button className="btn" onClick={closeEdit}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={saveEdit}>
              Save
            </button>
          </div>
        </div>
        <div className="modal-backdrop" onClick={closeEdit}></div>
      </dialog>
    </div>
  );
}
