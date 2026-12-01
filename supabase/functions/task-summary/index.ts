import { admin, corsHeaders, json, getUser } from "../../_shared/helpers.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });

  // 1. Authentication: who is calling?
  const user = await getUser(req);
  if (!user) return json({ error: "Please login first." }, 401);

  // 2. Ownership: fetch ONLY this user's tasks
  const { data, error } = await admin
    .from("tasks")
    .select("completed, priority")
    .eq("user_id", user.id);

  if (error) return json({ error: error.message }, 500);

  // 3. Business logic: calculate the summary
  const total = data.length;
  const completed = data.filter((t: { completed: boolean }) => t.completed).length;
  const pending = total - completed;

  const pendingByPriority = { low: 0, medium: 0, high: 0 };
  for (const t of data) {
    if (!t.completed) pendingByPriority[t.priority as "low" | "medium" | "high"]++;
  }

  return json({
    total,
    completed,
    pending,
    completionRate: total === 0 ? 0 : Math.round((completed / total) * 100),
    pendingByPriority,
  });
});