const BOT_UA_RE =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|linkedinbot|whatsapp|telegrambot|discordbot|headless|lighthouse|pagespeed|pingdom|uptimerobot|curl|wget|python-requests|go-http-client/i;

function safeDecode(value) {
  if (!value || typeof value !== "string") return "";
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return value.trim();
  }
}

function cleanStr(value, maxLen = 160) {
  if (typeof value !== "string") return "";
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, maxLen);
}

function parseUserAgent(ua = "") {
  let os = "Unknown OS";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Unknown Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/CriOS/i.test(ua)) browser = "Chrome (iOS)";
  else if (/FxiOS/i.test(ua)) browser = "Firefox (iOS)";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";

  return `${os} · ${browser}`;
}

function formatLocation(headers) {
  const city = safeDecode(headers["x-vercel-ip-city"]);
  const region = safeDecode(headers["x-vercel-ip-country-region"]);
  const country = safeDecode(headers["x-vercel-ip-country"]);
  const parts = [city, region, country].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Unknown";
}

function formatSource(data) {
  const utmSource = cleanStr(data.utm_source, 64).toLowerCase();
  const source = cleanStr(data.source, 100);
  const referrer = cleanStr(data.referrer, 200);
  const utmMedium = cleanStr(data.utm_medium, 64);
  const utmCampaign = cleanStr(data.utm_campaign, 64);

  const isResume = utmSource === "resume" || source.toLowerCase() === "resume";
  let label = isResume ? "📄 Resume (`utm_source=resume`)" : source || "direct";

  const extras = [];
  if (utmMedium) extras.push(`medium: ${utmMedium}`);
  if (utmCampaign) extras.push(`campaign: ${utmCampaign}`);
  if (referrer && !referrer.includes(source)) extras.push(`ref: ${referrer}`);
  else if (referrer && source !== "direct" && !isResume) extras.push(referrer);

  if (extras.length > 0) {
    label += ` (${extras.join(" · ")})`;
  }
  return { isResume, label };
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const webhookUrl = (process.env.SLACK_WEBHOOK_URL || "").trim();
  if (!webhookUrl) {
    return res.status(500).json({ ok: false, reason: "SLACK_WEBHOOK_URL is not configured" });
  }

  const ua = cleanStr(req.headers["user-agent"] || "", 300);
  if (!ua || BOT_UA_RE.test(ua)) {
    return res.status(204).end();
  }

  let data = req.body;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      data = {};
    }
  }
  if (!data || typeof data !== "object") {
    data = {};
  }

  const location = formatLocation(req.headers);
  const { isResume, label: sourceLabel } = formatSource(data);
  const deviceType = cleanStr(data.device, 32) || "unknown";
  const viewport = cleanStr(data.viewport, 32);
  const uaSummary = parseUserAgent(ua);
  const path = cleanStr(data.path, 120) || "/";
  const timezone = cleanStr(data.timezone, 64);
  const language = cleanStr(data.language, 32);
  const visitorType = data.returning ? "Returning visitor" : "First-time visitor";

  const mentionUserId = cleanStr(process.env.SLACK_MENTION_USER_ID || "", 32).replace(/[<@>]/g, "");
  const mentionPrefix = mentionUserId ? `<@${mentionUserId}> ` : "";

  const headline = isResume
    ? `${mentionPrefix}📄 *Resume Visitor on abhijit-kad.dev!*`
    : `${mentionPrefix}👀 *New Visitor on abhijit-kad.dev*`;

  const deviceText = [deviceType, viewport, uaSummary].filter(Boolean).join(" · ");
  const metaText = [visitorType, language, timezone].filter(Boolean).join(" · ");

  const slackPayload = {
    text: `${mentionPrefix}${isResume ? "Resume Visitor" : "New Visitor"} from ${location} (${sourceLabel})`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: [
            headline,
            `*Source:* ${sourceLabel}`,
            `*Location:* ${location}`,
            `*Device:* ${deviceText}`,
            `*Page:* \`${path}\` · ${metaText}`,
          ].join("\n"),
        },
      },
    ],
  };

  try {
    const slackRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(slackPayload),
    });
    if (!slackRes.ok) {
      const errText = await slackRes.text().catch(() => "");
      return res.status(502).json({ ok: false, reason: "slack_rejected", status: slackRes.status, detail: errText });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(502).json({ ok: false, reason: "fetch_failed", detail: err?.message || "unknown" });
  }
}
