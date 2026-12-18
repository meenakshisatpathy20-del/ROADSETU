/**
 * The AWS layer. Every feature is optional: without credentials (a judge running it locally)
 * RoadSetu works exactly the same, with the phone's own voice, no SMS and rule-written text.
 *
 *   ROADSETU_AWS=on       turn the AWS layer on (set by infra/roadsetu.yaml)
 *   AWS_REGION            ap-south-1 (Mumbai)
 *   ALERT_TOPIC_ARN       Amazon SNS topic for approved public alerts
 *   BEDROCK_MODEL_ID      Amazon Bedrock model for drafts (default: Amazon Nova Lite, APAC profile)
 *   POLLY_VOICE           Amazon Polly voice (default Kajal: neural, Hindi and Indian English)
 *
 * The SDK clients are loaded only when needed, so the local server starts without them.
 */
import type { Lang } from "@roadsetu/brain";

const ON = process.env.ROADSETU_AWS === "on";
const REGION = process.env.AWS_REGION ?? "ap-south-1";

export const awsConfig = {
  on: ON,
  region: REGION,
  polly: ON,
  sns: ON && !!process.env.ALERT_TOPIC_ARN,
  bedrock: ON && process.env.BEDROCK_MODEL_ID !== "off",
  modelId: process.env.BEDROCK_MODEL_ID && process.env.BEDROCK_MODEL_ID !== "off" ? process.env.BEDROCK_MODEL_ID : "apac.amazon.nova-lite-v1:0",
  voice: process.env.POLLY_VOICE ?? "Kajal",
};

/** What is live, for the status badge and /api/aws. */
export const awsStatus = (road: { source: string } | null) => ({
  on: awsConfig.on,
  region: awsConfig.region,
  polly: awsConfig.polly,
  sns: awsConfig.sns,
  bedrock: awsConfig.bedrock,
  /** The road line came from Amazon Location Service. */
  location: !!road && /amazon/i.test(road.source),
  /** GPS mode is available (a road line is loaded, from AWS or OpenStreetMap). */
  gps: !!road,
});

function warnOnce(key: string, e: unknown) {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(`[aws] ${key} unavailable: ${(e as Error).message}`);
}
const warned = new Set<string>();

// ---------- Amazon Polly: a natural Hindi voice on phones whose own voice is missing or poor ----------

const ttsCache = new Map<string, Buffer>();
let pollyClient: unknown = null;

export async function speak(text: string, lang: Lang): Promise<Buffer | null> {
  if (!awsConfig.polly) return null;
  const key = `${lang}|${text}`;
  const hit = ttsCache.get(key);
  if (hit) return hit;
  try {
    const { PollyClient, SynthesizeSpeechCommand } = await import("@aws-sdk/client-polly");
    pollyClient ??= new PollyClient({ region: REGION });
    const out = await (pollyClient as InstanceType<typeof PollyClient>).send(
      new SynthesizeSpeechCommand({
        Text: text,
        OutputFormat: "mp3",
        VoiceId: awsConfig.voice as never,
        Engine: "neural",
        LanguageCode: lang === "hi" ? "hi-IN" : "en-IN",
      }),
    );
    if (!out.AudioStream) return null;
    const buf = Buffer.from(await out.AudioStream.transformToByteArray());
    if (ttsCache.size > 800) ttsCache.delete(ttsCache.keys().next().value!);
    ttsCache.set(key, buf);
    return buf;
  } catch (e) {
    warnOnce("polly", e);
    return null;
  }
}

// ---------- Amazon SNS: an approved public alert goes out for real ----------

let snsClient: unknown = null;

/**
 * Publishes an approved alert to the SNS topic. Each subscriber gets the right form:
 * SMS gets the 160-character text, email the text and a CAP link, HTTPS and SQS subscribers
 * (an alerting gateway such as SACHET's, a state control room) the CAP 1.2 XML.
 * Note: SMS to Indian numbers needs DLT sender and template registration (TRAI rules).
 */
export async function publishAlert(a: { id: string; sms: string; capXml: string; capUrl: string; subject: string }): Promise<string | null> {
  if (!awsConfig.sns) return null;
  try {
    const { SNSClient, PublishCommand } = await import("@aws-sdk/client-sns");
    snsClient ??= new SNSClient({ region: REGION });
    const out = await (snsClient as InstanceType<typeof SNSClient>).send(
      new PublishCommand({
        TopicArn: process.env.ALERT_TOPIC_ARN,
        Subject: a.subject.slice(0, 99),
        MessageStructure: "json",
        Message: JSON.stringify({
          default: a.sms,
          sms: a.sms,
          email: `${a.sms}\n\nCAP 1.2 alert (status: Exercise): ${a.capUrl}\nIdentifier: ${a.id}\n\nSent by RoadSetu after a control-room officer approved it.`,
          https: a.capXml,
          sqs: a.capXml,
        }),
        MessageAttributes: { format: { DataType: "String", StringValue: "CAP-1.2" } },
      }),
    );
    return out.MessageId ?? null;
  } catch (e) {
    warnOnce("sns", e);
    return null;
  }
}

// ---------- Amazon Bedrock: drafts for a person to read, never a signal ----------

let bedrockClient: unknown = null;

/** One short completion. Returns null on any failure: callers always have a rule-written fallback. */
export async function draft(system: string, prompt: string, maxTokens = 400): Promise<string | null> {
  if (!awsConfig.bedrock) return null;
  try {
    const { BedrockRuntimeClient, ConverseCommand } = await import("@aws-sdk/client-bedrock-runtime");
    bedrockClient ??= new BedrockRuntimeClient({ region: REGION });
    const out = await (bedrockClient as InstanceType<typeof BedrockRuntimeClient>).send(
      new ConverseCommand({
        modelId: awsConfig.modelId,
        system: [{ text: system }],
        messages: [{ role: "user", content: [{ text: prompt }] }],
        inferenceConfig: { maxTokens, temperature: 0.2 },
      }),
    );
    const text = out.output?.message?.content?.map((c) => c.text ?? "").join("").trim();
    return text || null;
  } catch (e) {
    warnOnce("bedrock", e);
    return null;
  }
}
