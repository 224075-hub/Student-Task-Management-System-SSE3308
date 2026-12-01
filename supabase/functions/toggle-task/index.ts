import { admin, corsHeaders, json, getUser } from "../../_shared/helpers.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });

  const user = await getUser(req);
  if (!user) return json({ error: "Please login first." }, 401);

  const { taskId } = await req.json().catch(() => ({}));
  if (typeof taskId !== "string" || !taskId.trim())
    return json({ error: "Invalid task ID." }, 400);

  // Ownership check: only fetch the task if it belongs to this user
  const { data: task } = await admin
    .from("tasks")
    .select("completed")
    .eq("id", taskId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!task) return json({ error: "Task not found." }, 404);

  const { error } = await admin
    .from("tasks")
    .update({ completed: !task.completed })
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) return json({ error: error.message }, 500);
  return json({ success: true, completed: !task.completed });
});