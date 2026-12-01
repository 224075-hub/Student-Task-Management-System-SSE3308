import { useState, useEffect } from "react";
import { Trash2 } from "lucide-react";
import { supabase } from "../supabase";
import { PRIORITY_BADGE } from "../constants";

// Same helper as in Dashboard.jsx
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

export default function AdminPanel({ currentUserId }) {
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    const load = async () => {
      const [u, t] = await Promise.all([
        supabase.from("profiles").select("id, email, role").order("email"),
        supabase
          .from("tasks")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);
      if (u.error || t.error) {
        console.error(u.error || t.error);
        alert("Unable to load admin data.");
        return;
      }
      setUsers(u.data);
      setTasks(t.data);
    };

    load();

    const channel = supabase
      .channel("admin-tasks")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks" },
        load,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const emailById = Object.fromEntries(users.map((u) => [u.id, u.email]));

  const changeRole = async (userId, newRole) => {
    try {
      await callFn("admin-set-role", { userId, role: newRole });
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)),
      );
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

  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold mb-4">Admin Panel</h2>

      {/* Users */}
      <h3 className="font-semibold mb-2">Users ({users.length})</h3>
      <div className="overflow-x-auto bg-base-100 rounded-box shadow-sm mb-8">
        <table className="table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.email}</td>
                <td>
                  <select
                    className="select select-sm capitalize"
                    value={u.role}
                    disabled={u.id === currentUserId}
                    onChange={(e) => changeRole(u.id, e.target.value)}
                  >
                    <option value="student">student</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* All tasks */}
      <h3 className="font-semibold mb-2">All Tasks ({tasks.length})</h3>
      <div className="overflow-x-auto bg-base-100 rounded-box shadow-sm">
        <table className="table">
          <thead>
            <tr>
              <th>Owner</th>
              <th>Task</th>
              <th>Priority</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.id}>
                <td>{emailById[t.user_id] ?? t.user_id}</td>
                <td className={t.completed ? "line-through opacity-60" : ""}>
                  {t.title}
                </td>
                <td>
                  <span
                    className={
                      "badge badge-sm capitalize " + PRIORITY_BADGE[t.priority]
                    }
                  >
                    {t.priority}
                  </span>
                </td>
                <td>{t.completed ? "Completed" : "Pending"}</td>
                <td>
                  <button
                    className="btn btn-ghost btn-sm btn-square text-error"
                    onClick={() => deleteTask(t.id)}
                    aria-label="Delete task"
                  >
                    <Trash2 size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}