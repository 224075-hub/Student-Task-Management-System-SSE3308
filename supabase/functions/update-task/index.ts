import { admin, corsHeaders, json, getUser } from "../../_shared/helpers.ts";

const PRIORITIES = ["low", "medium", "high"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });

  const user = await getUser(req);
  if (!user) return json({ error: "Please login first." }, 401);

  const { taskId, title, priority } = await req.json().catch(() => ({}));

  if (typeof taskId !== "string" || !taskId.trim())
    return json({ error: "Invalid task ID." }, 400);

  const updates: Record<string, string> = {};

  if (title !== undefined) {
    if (typeof title !== "string" || !title.trim() || title.trim().length > 100)
      return json({ error: "Task title must contain 1-100 characters." }, 400);
    updates.title = title.trim();
  }

  if (priority !== undefined) {
    if (typeof priority !== "string" || !PRIORITIES.includes(priority))
      return json({ error: "Priority must be low, medium or high." }, 400);
    updates.priority = priority;
  }

  if (Object.keys(updates).length === 0)
    return json({ error: "Nothing to update." }, 400);

  const { data, error } = await admin
    .from("tasks")
    .update(updates)
    .eq("id", taskId)
    .eq("user_id", user.id)
    .select("id");

  if (error) return json({ error: error.message }, 500);
  if (!data || data.length === 0) return json({ error: "Task not found." }, 404);

  return json({ success: true });
});