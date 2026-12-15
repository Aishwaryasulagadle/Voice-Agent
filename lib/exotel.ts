import { CallStatus } from "./db";
import { getAppBaseUrl } from "./vapi";
import { formatPhoneForExotel } from "./phone";

export interface ExotelConfigStatus {
  apiKeyConfigured: boolean;
  apiTokenConfigured: boolean;
  sidConfigured: boolean;
  callerId: string;
  subdomain: string;
  webhookUrl: string | null;
  readyForTwoLegCall: boolean;
  missingVars: string[];
}

export function getExotelConfigStatus(): ExotelConfigStatus {
  const apiKey = (process.env.EXOTEL_API_KEY || "").trim();
  const apiToken = (process.env.EXOTEL_API_TOKEN || "").trim();
  const sid = (process.env.EXOTEL_SID || "").trim();
  const callerId = (process.env.EXOTEL_PHONE_NUMBER || "09513886363").trim();
  const subdomain = (process.env.EXOTEL_SUBDOMAIN || "api.exotel.com").trim();
  const appUrl = getAppBaseUrl();

  const apiKeyConfigured = Boolean(apiKey && !apiKey.includes("your_"));
  const apiTokenConfigured = Boolean(apiToken && !apiToken.includes("your_"));
  const sidConfigured = Boolean(sid && !sid.includes("your_"));

  const missingVars: string[] = [];
  if (!apiKeyConfigured) missingVars.push("EXOTEL_API_KEY");
  if (!apiTokenConfigured) missingVars.push("EXOTEL_API_TOKEN");
  if (!sidConfigured) missingVars.push("EXOTEL_SID");

  return {
    apiKeyConfigured,
    apiTokenConfigured,
    sidConfigured,
    callerId,
    subdomain,
    webhookUrl: appUrl ? `${appUrl}/api/webhooks/exotel` : null,
    readyForTwoLegCall: apiKeyConfigured && apiTokenConfigured && sidConfigured && Boolean(callerId),
    missingVars,
  };
}

export interface InitiateExotelTwoLegParams {
  executivePhone: string;
  customerPhone: string;
  leadId: number;
  customerId: number;
  executiveId: number;
  record?: boolean;
}

export interface ExotelCallResult {
  callSid: string;
  status: CallStatus;
  callerId: string;
  raw: any;
}

/**
 * Initiates a real two-leg bridged call via Exotel Calls/connect.json:
 * Leg A dials the Sales Executive's phone (`From`).
 * Once answered, Leg B dials the Customer's original phone (`To`) displaying `CallerId`.
 */
export async function initiateExotelTwoLegCall(
  params: InitiateExotelTwoLegParams
): Promise<ExotelCallResult> {
  const cfg = getExotelConfigStatus();
  if (!cfg.readyForTwoLegCall) {
    throw new Error(
      `Exotel two-leg calling is missing required environment variables: ${cfg.missingVars.join(", ")}. Add them to .env.local.`
    );
  }

  const apiKey = process.env.EXOTEL_API_KEY!.trim();
  const apiToken = process.env.EXOTEL_API_TOKEN!.trim();
  const sid = process.env.EXOTEL_SID!.trim();

  const fromExec = formatPhoneForExotel(params.executivePhone);
  const toCustomer = formatPhoneForExotel(params.customerPhone);

  const formBody = new URLSearchParams();
  formBody.set("From", fromExec);
  formBody.set("To", toCustomer);
  formBody.set("CallerId", cfg.callerId);
  formBody.set("Record", params.record !== false ? "true" : "false");
  formBody.set(
    "CustomField",
    `lead:${params.leadId}|customer:${params.customerId}|exec:${params.executiveId}`
  );

  if (cfg.webhookUrl) {
    formBody.set("StatusCallback", cfg.webhookUrl);
    formBody.append("StatusCallbackEvents[]", "terminal");
  }

  const authHeader = "Basic " + Buffer.from(`${apiKey}:${apiToken}`).toString("base64");
  const endpoint = `https://${cfg.subdomain}/v1/Accounts/${encodeURIComponent(sid)}/Calls/connect.json`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: formBody.toString(),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg =
      data?.RestException?.Message ||
      data?.message ||
      `Exotel API HTTP ${response.status}`;
    throw new Error(String(errMsg));
  }

  const callObj = data?.Call || data;
  const callSid = callObj?.Sid;
  if (!callSid) {
    throw new Error("Exotel API did not return a Call Sid.");
  }

  return {
    callSid,
    status: mapExotelStatusToCallStatus(callObj?.Status),
    callerId: cfg.callerId,
    raw: data,
  };
}

export function mapExotelStatusToCallStatus(exotelStatus?: string | null): CallStatus {
  const st = (exotelStatus || "").toLowerCase();
  if (st === "queued" || st === "initiated") return "Initiating";
  if (st === "ringing") return "Ringing";
  if (st === "in-progress" || st === "answered") return "Answered";
  if (st === "completed") return "Completed";
  if (st === "no-answer" || st === "busy") return "No Answer";
  if (st === "failed" || st === "canceled" || st === "cancelled") return "Failed";
  return "Initiating";
}
