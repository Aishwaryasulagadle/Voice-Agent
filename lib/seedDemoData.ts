import { ensureCustomerAndLead, ensureSchema } from "./db";
import { ensureSeededDefaultLogins, hashPassword } from "./auth";

export const DEMO_EXEC_CREDENTIALS = [
  {
    name: "Sales Executive IVR",
    email: "saleivr@gmail.com",
    phone: "+919820000103",
    password: "456",
  },
  {
    name: "XYZ Sales Executive",
    email: "xyz.sales@jdsolution.in",
    phone: "+919820000101",
    password: "DemoExec@123",
  },
  {
    name: "Neha Kapoor",
    email: "neha.sales@jdsolution.in",
    phone: "+919820000102",
    password: "DemoExec@123",
  },
];

const DEMO_CONTACTS = [
  {
    name: "Rahul Sharma",
    phone: "+919800000101",
    email: "rahul.sharma@example.com",
    company: "Apex Digital",
    callStatus: "Completed",
    duration: 135,
    button: "1",
    service: "Website Development",
    leadStatus: "Interested",
    execEmail: "xyz.sales@jdsolution.in",
    execCallStatus: "Completed",
    execDuration: 250,
    note: "Customer interested in website development. Requested Next.js corporate portal quote.",
  },
  {
    name: "Amit Verma",
    phone: "+919700000102",
    email: "amit.verma@example.com",
    company: "Nova Retail",
    callStatus: "Completed",
    duration: 112,
    button: "2",
    service: "Mobile Application Development",
    leadStatus: "Converted",
    execEmail: "neha.sales@jdsolution.in",
    execCallStatus: "Completed",
    execDuration: 365,
    note: "Converted! Confirmed Android & iOS Flutter app kickoff for next week.",
  },
  {
    name: "Priya Nair",
    phone: "+919900000103",
    email: "priya.nair@example.com",
    company: "BlueSky Studio",
    callStatus: "No Answer",
    duration: 0,
    button: null,
    service: "No Response",
    leadStatus: "New Lead",
    execEmail: null,
    execCallStatus: null,
    execDuration: 0,
    note: null,
  },
  {
    name: "Sneha Kulkarni",
    phone: "+919811100104",
    email: "sneha.k@example.com",
    company: "Kulkarni Mart",
    callStatus: "Completed",
    duration: 100,
    button: "1",
    service: "Website Development",
    leadStatus: "Assigned",
    execEmail: "saleivr@gmail.com",
    execCallStatus: null,
    execDuration: 0,
    note: null,
  },
  {
    name: "Vikram Joshi",
    phone: "+919822200105",
    email: "vikram.joshi@example.com",
    company: "Joshi Logistics",
    callStatus: "Completed",
    duration: 125,
    button: "2",
    service: "Mobile Application Development",
    leadStatus: "Interested",
    execEmail: null,
    execCallStatus: null,
    execDuration: 0,
    note: null,
  },
  {
    name: "Karan Mehta",
    phone: "+919833300106",
    email: "karan.mehta@example.com",
    company: "Mehta Traders",
    callStatus: "Failed",
    duration: 0,
    button: null,
    service: "No Response",
    leadStatus: "New Lead",
    execEmail: null,
    execCallStatus: null,
    execDuration: 0,
    note: null,
  },
];

export async function seedDemoData() {
  const sql = await ensureSchema();
  if (!sql) throw new Error("Database unavailable");
  await ensureSeededDefaultLogins();

  // 1. Ensure demo Sales Executives exist
  const execIdByEmail: Record<string, number> = {};
  for (let i = 0; i < DEMO_EXEC_CREDENTIALS.length; i++) {
    const ex = DEMO_EXEC_CREDENTIALS[i];
    const existing = await sql`
      SELECT id FROM sales_executives WHERE LOWER(email) = ${ex.email} LIMIT 1;
    `;
    if (existing[0]) {
      execIdByEmail[ex.email] = existing[0].id;
    } else {
      const tempCode = `EXEC-DEMO-${Date.now()}-${i}`;
      const hash = hashPassword(ex.password);
      const inserted = await sql`
        INSERT INTO sales_executives (
          executive_code, name, email, phone, normalized_phone, password_hash, role, is_active, auto_assign_enabled
        ) VALUES (
          ${tempCode}, ${ex.name}, ${ex.email}, ${ex.phone}, ${ex.phone}, ${hash}, 'executive', true, true
        )
        RETURNING id;
      `;
      const id = inserted[0].id;
      const code = `EXEC-${String(id).padStart(3, "0")}`;
      await sql`UPDATE sales_executives SET executive_code = ${code} WHERE id = ${id};`;
      execIdByEmail[ex.email] = id;
    }
  }

  // 2. Ensure Demo Campaign exists
  const assistantId =
    process.env.VAPI_ASSISTANT_ID ||
    process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID ||
    "demo-assistant";
  const callerNumber = process.env.EXOTEL_PHONE_NUMBER || "09513886363";

  let campaignRows = await sql`
    SELECT * FROM outbound_campaigns WHERE campaign_code = 'CMP-DEMO-001' LIMIT 1;
  `;
  if (!campaignRows[0]) {
    campaignRows = await sql`
      INSERT INTO outbound_campaigns (
        campaign_code, name, assistant_id, caller_number, concurrency, max_retries, retry_delay_seconds,
        status, auto_assign_leads, created_by, started_at, completed_at
      ) VALUES (
        'CMP-DEMO-001', 'Demo AI Outbound Campaign (Sample Data)', ${assistantId}, ${callerNumber},
        2, 2, 60, 'Completed', true, 'demo_seeder',
        NOW() - INTERVAL '2 hours', NOW() - INTERVAL '90 minutes'
      )
      RETURNING *;
    `;
  }
  const campaign = campaignRows[0];

  // 3. Seed Customers, Canonical Leads, Calls, Responses, Assignments & Notes
  let seededCount = 0;
  for (let idx = 0; idx < DEMO_CONTACTS.length; idx++) {
    const item = DEMO_CONTACTS[idx];
    const { customer, lead } = await ensureCustomerAndLead({
      name: item.name,
      phone: item.phone,
      email: item.email,
      company: item.company,
      source: "csv",
      consentVerified: true,
      tags: "sample_demo",
    });

    await sql`
      UPDATE customers SET tags = 'sample_demo' WHERE id = ${customer.id};
    `;

    // Campaign contact
    const ccRows = await sql`
      INSERT INTO campaign_contacts (campaign_id, customer_id, lead_id, status, attempt_count, last_attempt_at)
      VALUES (${campaign.id}, ${customer.id}, ${lead.id}, ${item.callStatus}, 1, NOW() - INTERVAL '110 minutes')
      ON CONFLICT (campaign_id, customer_id) DO UPDATE SET status = EXCLUDED.status
      RETURNING id;
    `;
    const campaignContactId = ccRows[0].id;

    // AI Outbound call record
    const aiCallId = `demo-vapi-call-${idx + 1}`;
    const aiStarted = new Date(Date.now() - (110 - idx * 5) * 60 * 1000).toISOString();
    const aiEnded = new Date(
      Date.now() - (110 - idx * 5) * 60 * 1000 + item.duration * 1000
    ).toISOString();

    const aiRecRows = await sql`
      INSERT INTO call_records (
        call_type, customer_id, lead_id, campaign_id, campaign_contact_id,
        provider, provider_call_id, assistant_id, from_number, to_number,
        call_status, ended_reason, started_at, answered_at, ended_at, duration_seconds,
        summary
      ) VALUES (
        'ai_outbound', ${customer.id}, ${lead.id}, ${campaign.id}, ${campaignContactId},
        'vapi', ${aiCallId}, ${assistantId}, ${callerNumber}, ${customer.normalized_phone},
        ${item.callStatus},
        ${item.callStatus === "Completed" ? "customer-ended-call" : item.callStatus},
        ${aiStarted}::timestamptz,
        ${item.callStatus === "Completed" ? aiStarted : null}::timestamptz,
        ${aiEnded}::timestamptz,
        ${item.duration},
        ${item.button ? `Sample call: Customer pressed ${item.button} for ${item.service}.` : `Sample call: ${item.callStatus}`}
      )
      ON CONFLICT (provider_call_id) DO UPDATE SET call_status = EXCLUDED.call_status
      RETURNING id;
    `;
    const aiCallRecordId = aiRecRows[0].id;

    // DTMF Call Response
    await sql`
      INSERT INTO call_responses (
        customer_id, lead_id, campaign_id, call_record_id, vapi_call_id, assistant_id,
        customer_name, phone_number, selected_button, interested_service, input_source,
        call_status, call_start_time, call_end_time, call_duration
      ) VALUES (
        ${customer.id}, ${lead.id}, ${campaign.id}, ${aiCallRecordId}, ${aiCallId}, ${assistantId},
        ${customer.name}, ${customer.normalized_phone}, ${item.button}, ${item.service},
        ${item.button ? "dtmf" : "none"},
        ${item.callStatus}, ${aiStarted}::timestamptz, ${aiEnded}::timestamptz, ${item.duration}
      )
      ON CONFLICT (call_record_id) DO NOTHING;
    `;

    const execId = item.execEmail ? execIdByEmail[item.execEmail] : null;

    // Update canonical lead
    await sql`
      UPDATE leads
      SET selected_button = ${item.button},
          interested_service = ${item.service},
          lead_status = ${item.leadStatus},
          assigned_executive_id = ${execId},
          assigned_at = ${execId ? new Date(Date.now() - 80 * 60 * 1000).toISOString() : null}::timestamptz,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${lead.id};
    `;

    // Assignment history
    if (execId) {
      const existingAssign = await sql`
        SELECT id FROM lead_assignments WHERE lead_id = ${lead.id} LIMIT 1;
      `;
      if (!existingAssign[0]) {
        await sql`
          INSERT INTO lead_assignments (
            lead_id, customer_id, executive_id, assignment_mode, assigned_by, notes
          ) VALUES (
            ${lead.id}, ${customer.id}, ${execId}, 'auto', 'demo_seeder', 'Sample assignment for walkthrough'
          );
        `;
      }
    }

    // Executive Outbound Call under SAME Lead ID
    if (execId && item.execCallStatus) {
      const exCallId = `demo-exotel-call-${idx + 1}`;
      const exStarted = new Date(Date.now() - (50 - idx * 5) * 60 * 1000).toISOString();
      const exEnded = new Date(
        Date.now() - (50 - idx * 5) * 60 * 1000 + item.execDuration * 1000
      ).toISOString();

      const exRecRows = await sql`
        INSERT INTO call_records (
          call_type, customer_id, lead_id, sales_executive_id,
          provider, provider_call_id, from_number, to_number,
          call_status, started_at, answered_at, ended_at, duration_seconds
        ) VALUES (
          'executive_outbound', ${customer.id}, ${lead.id}, ${execId},
          'exotel', ${exCallId}, ${callerNumber}, ${customer.normalized_phone},
          ${item.execCallStatus}, ${exStarted}::timestamptz, ${exStarted}::timestamptz, ${exEnded}::timestamptz,
          ${item.execDuration}
        )
        ON CONFLICT (provider_call_id) DO UPDATE SET call_status = EXCLUDED.call_status
        RETURNING id;
      `;

      if (item.note) {
        const existingNotes = await sql`
          SELECT id FROM follow_up_notes WHERE lead_id = ${lead.id} LIMIT 1;
        `;
        if (!existingNotes[0]) {
          await sql`
            INSERT INTO follow_up_notes (
              lead_id, customer_id, executive_id, call_record_id, lead_status, note
            ) VALUES (
              ${lead.id}, ${customer.id}, ${execId}, ${exRecRows[0].id}, ${item.leadStatus}, ${item.note}
            );
          `;
        }
      }
    }

    seededCount++;
  }

  return {
    seededCustomers: seededCount,
    campaignCode: campaign.campaign_code,
    demoExecutives: DEMO_EXEC_CREDENTIALS.map((e) => ({
      name: e.name,
      email: e.email,
      password: e.password,
      phone: e.phone,
    })),
  };
}

export async function clearDemoData() {
  const sql = await ensureSchema();
  if (!sql) throw new Error("Database unavailable");

  const demoCustomers = await sql`
    SELECT id FROM customers WHERE tags = 'sample_demo';
  `;
  const custIds = demoCustomers.map((c: any) => c.id);

  if (custIds.length > 0) {
    await sql`DELETE FROM leads WHERE customer_id = ANY(${custIds});`;
    await sql`DELETE FROM customers WHERE id = ANY(${custIds});`;
  }
  await sql`DELETE FROM outbound_campaigns WHERE campaign_code = 'CMP-DEMO-001';`;
  await sql`
    DELETE FROM sales_executives
    WHERE LOWER(email) IN ('xyz.sales@jdsolution.in', 'neha.sales@jdsolution.in');
  `;

  return { clearedCustomers: custIds.length };
}
