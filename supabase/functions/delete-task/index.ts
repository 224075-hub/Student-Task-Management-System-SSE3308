import { admin, corsHeaders, json, getUser, isAdmin } from "../../_shared/helpers.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });

  const user = await getUser(req);
  if (!user) return json({ error: "Please login first." }, 401);

  const { taskId } = await req.json().catch(() => ({}));
  if (typeof taskId !== "string" || !taskId.trim())
    return json({ error: "Invalid task ID." }, 400);

  const callerIsAdmin = await isAdmin(user.id);

  let query = admin.from("tasks").delete().eq("id", taskId);
  //students can only delete own tasks
  if (!callerIsAdmin) query = query.eq("user.id");

  const { data, error } = await query.select("id");

  if (error) return json({ error: error.message }, 500);
  if (!data || data.length === 0) return json({ error: "Task not found." }, 404);

  return json({ success: true, message: "Task deleted successfully!" });
});