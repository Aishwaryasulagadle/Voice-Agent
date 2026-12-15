import { ensureSchema } from "./db";
import { initiateVapiOutboundCall } from "./vapi";

export interface DispatchSummary {
  campaignId: number;
  phase: "initial" | "not_received_retry" | "idle" | "completed";
  dispatched: number;
  failedToInitiate: number;
  activeCalls: number;
  completedCampaign: boolean;
  errors: Array<{ customerId: number; phone: string; error: string }>;
}

/**
 * Dispatches pending contacts first. Once ALL initial Pending contacts have been called
 * and the last initial call ends, automatically dispatches Not Received ('No Answer' / 'Failed')
 * contacts for follow-up retry passes up to max_retries.
 */
export async function dispatchCampaignBatch(campaignId: number): Promise<DispatchSummary> {
  const sql = await ensureSchema();
  if (!sql) throw new Error("Database unavailable");

  const campaigns = await sql`
    SELECT * FROM outbound_campaigns WHERE id = ${campaignId} LIMIT 1;
  `;
  const campaign = campaigns[0];
  if (!campaign) {
    throw new Error(`Campaign ${campaignId} not found.`);
  }

  if (campaign.status !== "Running") {
    return {
      campaignId,
      phase: campaign.status === "Completed" ? "completed" : "idle",
      dispatched: 0,
      failedToInitiate: 0,
      activeCalls: 0,
      completedCampaign: campaign.status === "Completed",
      errors: [],
    };
  }

  const activeRows = await sql`
    SELECT COUNT(*)::int AS cnt
    FROM campaign_contacts
    WHERE campaign_id = ${campaignId}
      AND status IN ('Initiating', 'Ringing', 'Answered');
  `;
  const activeCount = activeRows[0]?.cnt || 0;
  const slots = Math.max(0, Number(campaign.concurrency || 2) - activeCount);

  if (slots === 0) {
    return {
      campaignId,
      phase: "idle",
      dispatched: 0,
      failedToInitiate: 0,
      activeCalls: activeCount,
      completedCampaign: false,
      errors: [],
    };
  }

  // Phase 1: Always call Pending numbers from first to last before starting Not-Received retries
  const pendingCountRows = await sql`
    SELECT COUNT(*)::int AS cnt
    FROM campaign_contacts
    WHERE campaign_id = ${campaignId} AND status = 'Pending';
  `;
  const pendingCount = pendingCountRows[0]?.cnt || 0;

  let phase: "initial" | "not_received_retry" = "initial";
  let candidates: any[] = [];

  if (pendingCount > 0) {
    candidates = await sql`
      SELECT
        cc.id AS campaign_contact_id,
        cc.attempt_count,
        cc.status AS contact_status,
        c.id AS customer_id,
        c.name AS customer_name,
        c.phone AS customer_phone,
        c.normalized_phone,
        c.consent_verified,
        c.dnd_status,
        l.id AS lead_id,
        l.lead_code
      FROM campaign_contacts cc
      JOIN customers c ON c.id = cc.customer_id
      JOIN leads l ON l.id = cc.lead_id
      WHERE cc.campaign_id = ${campaignId}
        AND cc.status = 'Pending'
      ORDER BY cc.id ASC
      LIMIT ${slots};
    `;
  } else if (activeCount === 0 && Number(campaign.max_retries || 0) > 0) {
    // Phase 2: All Pending numbers have been called AND the last active initial call has ended!
    // Now automatically call back every customer number that did NOT receive the call.
    phase = "not_received_retry";
    candidates = await sql`
      SELECT
        cc.id AS campaign_contact_id,
        cc.attempt_count,
        cc.status AS contact_status,
        c.id AS customer_id,
        c.name AS customer_name,
        c.phone AS customer_phone,
        c.normalized_phone,
        c.consent_verified,
        c.dnd_status,
        l.id AS lead_id,
        l.lead_code
      FROM campaign_contacts cc
      JOIN customers c ON c.id = cc.customer_id
      JOIN leads l ON l.id = cc.lead_id
      WHERE cc.campaign_id = ${campaignId}
        AND cc.status IN ('Failed', 'No Answer')
        AND cc.attempt_count <= ${campaign.max_retries}
      ORDER BY cc.attempt_count ASC, cc.id ASC
      LIMIT ${slots};
    `;
  } else if (Number(campaign.max_retries || 0) > 0) {
    // Check if an ongoing retry pass is already active
    const retryInProgressRows = await sql`
      SELECT COUNT(*)::int AS cnt
      FROM campaign_contacts
      WHERE campaign_id = ${campaignId}
        AND attempt_count > 1
        AND status IN ('Initiating', 'Ringing', 'Answered');
    `;
    if ((retryInProgressRows[0]?.cnt || 0) > 0) {
      phase = "not_received_retry";
      candidates = await sql`
        SELECT
          cc.id AS campaign_contact_id,
          cc.attempt_count,
          cc.status AS contact_status,
          c.id AS customer_id,
          c.name AS customer_name,
          c.phone AS customer_phone,
          c.normalized_phone,
          c.consent_verified,
          c.dnd_status,
          l.id AS lead_id,
          l.lead_code
        FROM campaign_contacts cc
        JOIN customers c ON c.id = cc.customer_id
        JOIN leads l ON l.id = cc.lead_id
        WHERE cc.campaign_id = ${campaignId}
          AND cc.status IN ('Failed', 'No Answer')
          AND cc.attempt_count <= ${campaign.max_retries}
        ORDER BY cc.attempt_count ASC, cc.id ASC
        LIMIT ${slots};
      `;
    }
  }

  if (candidates.length === 0) {
    const remainingRows = await sql`
      SELECT COUNT(*)::int AS cnt
      FROM campaign_contacts
      WHERE campaign_id = ${campaignId}
        AND (
          status IN ('Pending', 'Initiating', 'Ringing', 'Answered')
          OR (status IN ('Failed', 'No Answer') AND attempt_count <= ${campaign.max_retries})
        );
    `;
    const remaining = remainingRows[0]?.cnt || 0;
    if (remaining === 0 && activeCount === 0) {
      await sql`
        UPDATE outbound_campaigns
        SET status = 'Completed', completed_at = CURRENT_TIMESTAMP
        WHERE id = ${campaignId} AND status = 'Running';
      `;
      return {
        campaignId,
        phase: "completed",
        dispatched: 0,
        failedToInitiate: 0,
        activeCalls: 0,
        completedCampaign: true,
        errors: [],
      };
    }

    return {
      campaignId,
      phase: "idle",
      dispatched: 0,
      failedToInitiate: 0,
      activeCalls: activeCount,
      completedCampaign: false,
      errors: [],
    };
  }

  let dispatched = 0;
  let failedToInitiate = 0;
  const errors: Array<{ customerId: number; phone: string; error: string }> = [];

  await Promise.allSettled(
    candidates.map(async (row: any) => {
      if (!row.consent_verified || row.dnd_status) {
        const reason = row.dnd_status ? "Customer on DND list" : "Calling consent not verified";
        await sql`
          UPDATE campaign_contacts
          SET status = 'Failed', last_error = ${reason}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${row.campaign_contact_id};
        `;
        failedToInitiate++;
        errors.push({ customerId: row.customer_id, phone: row.normalized_phone, error: reason });
        return;
      }

      const nextAttempt = Number(row.attempt_count || 0) + 1;
      await sql`
        UPDATE campaign_contacts
        SET status = 'Initiating',
            attempt_count = ${nextAttempt},
            last_attempt_at = CURRENT_TIMESTAMP,
            next_retry_at = NULL,
            last_error = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${row.campaign_contact_id};
      `;

      try {
        const callResult = await initiateVapiOutboundCall({
          customer: {
            id: row.customer_id,
            name: row.customer_name,
            phone: row.customer_phone,
            normalized_phone: row.normalized_phone,
          },
          lead: {
            id: row.lead_id,
            lead_code: row.lead_code || `LEAD-${String(row.lead_id).padStart(3, "0")}`,
          },
          campaign: {
            id: campaign.id,
            campaign_code: campaign.campaign_code,
            assistant_id: campaign.assistant_id,
          },
          campaignContactId: row.campaign_contact_id,
        });

        await sql`
          INSERT INTO call_records (
            call_type, customer_id, lead_id, campaign_id, campaign_contact_id,
            provider, provider_call_id, assistant_id, from_number, to_number,
            call_status, started_at, raw_metadata
          ) VALUES (
            'ai_outbound', ${row.customer_id}, ${row.lead_id}, ${campaign.id}, ${row.campaign_contact_id},
            'vapi', ${callResult.callId}, ${callResult.assistantId}, ${campaign.caller_number}, ${row.normalized_phone},
            ${callResult.status}, CURRENT_TIMESTAMP, ${JSON.stringify(callResult.raw)}::jsonb
          );
        `;

        await sql`
          UPDATE campaign_contacts
          SET status = ${callResult.status}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${row.campaign_contact_id};
        `;

        dispatched++;
      } catch (err: any) {
        const errMsg = err?.message || "Failed to initiate Vapi outbound call";
        const canRetry = nextAttempt <= Number(campaign.max_retries || 0);
        const retrySeconds = Number(campaign.retry_delay_seconds || 60);

        await sql`
          UPDATE campaign_contacts
          SET status = 'Failed',
              last_error = ${errMsg},
              next_retry_at = ${canRetry ? new Date(Date.now() + retrySeconds * 1000).toISOString() : null},
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ${row.campaign_contact_id};
        `;

        await sql`
          INSERT INTO call_records (
            call_type, customer_id, lead_id, campaign_id, campaign_contact_id,
            provider, assistant_id, from_number, to_number,
            call_status, ended_reason, started_at, ended_at
          ) VALUES (
            'ai_outbound', ${row.customer_id}, ${row.lead_id}, ${campaign.id}, ${row.campaign_contact_id},
            'vapi', ${campaign.assistant_id}, ${campaign.caller_number}, ${row.normalized_phone},
            'Failed', ${errMsg}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
          );
        `;

        failedToInitiate++;
        errors.push({ customerId: row.customer_id, phone: row.normalized_phone, error: errMsg });
      }
    })
  );

  // Check completion after batch
  const remainingAfter = await sql`
    SELECT COUNT(*)::int AS cnt
    FROM campaign_contacts
    WHERE campaign_id = ${campaignId}
      AND (
        status IN ('Pending', 'Initiating', 'Ringing', 'Answered')
        OR (status IN ('Failed', 'No Answer') AND attempt_count <= ${campaign.max_retries})
      );
  `;
  const activeAfterRows = await sql`
    SELECT COUNT(*)::int AS cnt
    FROM campaign_contacts
    WHERE campaign_id = ${campaignId}
      AND status IN ('Initiating', 'Ringing', 'Answered');
  `;
  const activeAfter = activeAfterRows[0]?.cnt || 0;
  const completedCampaign = (remainingAfter[0]?.cnt || 0) === 0 && activeAfter === 0;

  if (completedCampaign) {
    await sql`
      UPDATE outbound_campaigns
      SET status = 'Completed', completed_at = CURRENT_TIMESTAMP
      WHERE id = ${campaignId} AND status = 'Running';
    `;
  }

  return {
    campaignId,
    phase: completedCampaign ? "completed" : phase,
    dispatched,
    failedToInitiate,
    activeCalls: activeAfter,
    completedCampaign,
    errors,
  };
}

/**
 * Automatically assigns an interested lead to an active sales executive in round-robin order
 * when auto-assignment is enabled and the lead is not yet assigned.
 */
export async function autoAssignLeadIfEnabled(
  leadId: number,
  customerId: number,
  campaignId?: number | null
): Promise<number | null> {
  const sql = await ensureSchema();
  if (!sql) return null;

  const leadRows = await sql`
    SELECT id, assigned_executive_id FROM leads WHERE id = ${leadId} LIMIT 1;
  `;
  if (!leadRows[0] || leadRows[0].assigned_executive_id) {
    return leadRows[0]?.assigned_executive_id || null;
  }

  let autoEnabled = false;
  if (campaignId) {
    const campRows = await sql`
      SELECT auto_assign_leads FROM outbound_campaigns WHERE id = ${campaignId} LIMIT 1;
    `;
    if (campRows[0]) {
      autoEnabled = Boolean(campRows[0].auto_assign_leads);
    }
  } else {
    const settingRows = await sql`
      SELECT value FROM app_settings WHERE key = 'auto_assign_leads' LIMIT 1;
    `;
    autoEnabled = Boolean(settingRows[0]?.value?.enabled ?? true);
  }

  if (!autoEnabled) return null;

  const execRows = await sql`
    SELECT id, name
    FROM sales_executives
    WHERE role = 'executive'
      AND is_active = true
      AND auto_assign_enabled = true
    ORDER BY last_assigned_at ASC NULLS FIRST, id ASC
    LIMIT 1;
  `;

  const exec = execRows[0];
  if (!exec) return null;

  await sql`
    UPDATE leads
    SET assigned_executive_id = ${exec.id},
        assigned_at = CURRENT_TIMESTAMP,
        lead_status = CASE
          WHEN lead_status IN ('New Lead', 'Interested') OR lead_status IS NULL THEN 'Assigned'
          ELSE lead_status
        END,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${leadId};
  `;

  await sql`
    UPDATE sales_executives
    SET last_assigned_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE id = ${exec.id};
  `;

  await sql`
    INSERT INTO lead_assignments (
      lead_id, customer_id, executive_id, assignment_mode, assigned_by, notes
    ) VALUES (
      ${leadId}, ${customerId}, ${exec.id}, 'auto', 'system_auto_assign', 'Automatically assigned upon DTMF interest response'
    );
  `;

  return exec.id;
}
