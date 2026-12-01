import { admin, corsHeaders, json, getUser, isAdmin } from "../../_shared/helpers.ts";

const ROLES = ["student", "admin"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });

  const user = await getUser(req);
  if (!user) return json({ error: "Please login first." }, 401);

  // Authorization: only admins may continue
  if (!(await isAdmin(user.id)))
    return json({ error: "Admin access required." }, 403);

  const { userId, role } = await req.json().catch(() => ({}));

  if (typeof userId !== "string" || !userId.trim())
    return json({ error: "Invalid user ID." }, 400);

  if (typeof role !== "string" || !ROLES.includes(role))
    return json({ error: "Role must be student or admin." }, 400);

  if (userId === user.id)
    return json({ error: "You cannot change your own role." }, 400);

  const { data, error } = await admin
    .from("profiles")
    .update({ role })
    .eq("id", userId)
    .select("id");

  if (error) return json({ error: error.message }, 500);
  if (!data || data.length === 0) return json({ error: "User not found." }, 404);

  return json({ success: true });
});