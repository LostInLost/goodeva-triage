CREATE TYPE "public"."filter_decision" AS ENUM('triage', 'skip');--> statement-breakpoint
CREATE TYPE "public"."filter_kind" AS ENUM('complaint', 'question', 'praise', 'spam', 'internal', 'other');--> statement-breakpoint
ALTER TYPE "public"."message_status" ADD VALUE 'filtered' BEFORE 'failed';--> statement-breakpoint
CREATE TABLE "filter_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"decision" "filter_decision" NOT NULL,
	"kind" "filter_kind" NOT NULL,
	"confidence" real,
	"model" text,
	"raw_response" text,
	"latency_ms" integer,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "filter_results" ADD CONSTRAINT "filter_results_message_id_incoming_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."incoming_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "filter_results_message_id_uq" ON "filter_results" USING btree ("message_id");