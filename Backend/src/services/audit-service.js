export async function writeAuditLog(db, {
  userId = null,
  action,
  resourceType,
  resourceId,
  ipAddress = null,
  userAgent = null,
  details = null
}) {
  try {
    await db.collection("audit_logs").insertOne({
      user_id: userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      ip_address: ipAddress,
      user_agent: userAgent,
      details,
      created_at: new Date()
    });
  } catch (error) {
    console.error("Audit log failed:", error);
  }
}
