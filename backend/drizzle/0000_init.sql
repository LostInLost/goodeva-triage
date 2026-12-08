CREATE TYPE "public"."message_status" AS ENUM('received', 'triaged', 'failed');--> statement-breakpoint
CREATE TYPE "public"."sync_channel" AS ENUM('notion', 'whatsapp');--> statement-breakpoint
CREATE TYPE "public"."sync_status" AS ENUM('pending', 'sending', 'sent', 'failed', 'dead');--> statement-breakpoint
CREATE TYPE "public"."triage_category" AS ENUM('bug', 'billing', 'feature_request', 'general_inquiry');--> statement-breakpoint
CREATE TYPE "public"."triage_sentiment" AS ENUM('positive', 'neutral', 'negative');--> statement-breakpoint
CREATE TYPE "public"."triage_source" AS ENUM('llm', 'fallback', 'manual');--> statement-breakpoint
CREATE TYPE "public"."triage_urgency" AS ENUM('low', 'medium', 'high', 'critical');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incident_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotency_key" text NOT NULL,
	"order_id" text NOT NULL,
	"customer_phone" text,
	"order_status" text NOT NULL,
	"payload" jsonb NOT NULL,
	"response" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incoming_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" text NOT NULL,
	"sender_phone" text NOT NULL,
	"customer_name" text NOT NULL,
	"message_text" text NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"raw_payload" jsonb NOT NULL,
	"status" "message_status" DEFAULT 'received' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"channel" "sync_channel" NOT NULL,
	"status" "sync_status" DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"next_retry_at" timestamp with time zone DEFAULT now() NOT NULL,
	"leased_at" timestamp with time zone,
	"external_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "triage_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"category" "triage_category" NOT NULL,
	"sentiment" "triage_sentiment" NOT NULL,
	"urgency" "triage_urgency" NOT NULL,
	"summary" text NOT NULL,
	"source" "triage_source" DEFAULT 'llm' NOT NULL,
	"raw_response" text,
	"model" text,
	"latency_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sync_attempts" ADD CONSTRAINT "sync_attempts_message_id_incoming_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."incoming_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "triage_results" ADD CONSTRAINT "triage_results_message_id_incoming_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."incoming_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_log_entity_idx" ON "audit_log" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "incident_events_idempotency_key_uq" ON "incident_events" USING btree ("idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "incoming_messages_message_id_uq" ON "incoming_messages" USING btree ("message_id");--> statement-breakpoint
CREATE INDEX "incoming_messages_received_at_idx" ON "incoming_messages" USING btree ("received_at");--> statement-breakpoint
CREATE UNIQUE INDEX "sync_attempts_message_channel_uq" ON "sync_attempts" USING btree ("message_id","channel");--> statement-breakpoint
CREATE INDEX "sync_attempts_claim_idx" ON "sync_attempts" USING btree ("status","next_retry_at");--> statement-breakpoint
CREATE UNIQUE INDEX "triage_results_message_id_uq" ON "triage_results" USING btree ("message_id");