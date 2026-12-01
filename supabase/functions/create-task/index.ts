import { admin, corsHeaders, json, getUser } from "../../_shared/helpers.ts";

const PRIORITIES = ["low", "medium", "high"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });

  const user = await getUser(req);
  if (!user) return json({ error: "Please login first." }, 401);

  const { title, priority = "medium" } = await req.json().catch(() => ({}));

  if (typeof title !== "string" || !title.trim() || title.trim().length > 100)
    return json({ error: "Task title must contain 1-100 characters." }, 400);

  if (typeof priority !== "string" || !PRIORITIES.includes(priority))
    return json({ error: "Priority must be low, medium or high." }, 400);

  const { data, error } = await admin
    .from("tasks")
    .insert({ user_id: user.id, title: title.trim(), priority })
    .select("id")
    .single();

  if (error) return json({ error: error.message }, 500);
  return json({ success: true, message: "Task created successfully!", taskId: data.id });
});