CREATE TYPE "public"."access_status" AS ENUM('RELEASED', 'HELD');--> statement-breakpoint
CREATE TYPE "public"."connection_state" AS ENUM('CONNECTED', 'DISCONNECTED', 'ERROR');--> statement-breakpoint
CREATE TYPE "public"."fetch_strategy" AS ENUM('UNSEEN', 'ALL');--> statement-breakpoint
CREATE TYPE "public"."polling_strategy" AS ENUM('INTERVAL', 'IDLE');--> statement-breakpoint
CREATE TYPE "public"."dispatch_status" AS ENUM('SUCCESS', 'FAILED', 'RETRYING', 'DEAD_LETTERED');--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" varchar(1024),
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categories_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "category_entity_access" (
	"category_id" uuid NOT NULL,
	"external_entity_id" uuid NOT NULL,
	"status" "access_status" DEFAULT 'HELD' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" varchar(255) NOT NULL,
	CONSTRAINT "category_entity_access_category_id_external_entity_id_pk" PRIMARY KEY("category_id","external_entity_id")
);
--> statement-breakpoint
CREATE TABLE "child_email_categories" (
	"child_email_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "child_email_categories_child_email_id_category_id_pk" PRIMARY KEY("child_email_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "child_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"address" varchar(320) NOT NULL,
	"display_name" varchar(255),
	"notes" varchar(1024),
	"imap_account_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "external_entities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"api_key_hash" varchar(512) NOT NULL,
	"webhook_url" varchar(2048),
	"contact_info" varchar(1024),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "external_entities_api_key_hash_unique" UNIQUE("api_key_hash")
);
--> statement-breakpoint
CREATE TABLE "imap_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"host" varchar(255) NOT NULL,
	"port" integer NOT NULL,
	"tls" boolean DEFAULT true NOT NULL,
	"username" varchar(255) NOT NULL,
	"encrypted_password" varchar(1024) NOT NULL,
	"polling_strategy" "polling_strategy" DEFAULT 'INTERVAL' NOT NULL,
	"polling_interval_ms" integer DEFAULT 60000 NOT NULL,
	"fetch_strategy" "fetch_strategy" DEFAULT 'UNSEEN' NOT NULL,
	"connection_state" "connection_state" DEFAULT 'DISCONNECTED' NOT NULL,
	"last_successful_poll" timestamp with time zone,
	"consecutive_errors" integer DEFAULT 0 NOT NULL,
	"last_error" varchar(2048),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingested_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"imap_account_id" uuid NOT NULL,
	"child_email_id" uuid NOT NULL,
	"message_id" varchar(995) NOT NULL,
	"subject" varchar(998) NOT NULL,
	"sender" varchar(320) NOT NULL,
	"recipients" jsonb NOT NULL,
	"date_received" timestamp with time zone NOT NULL,
	"body_text" text,
	"body_html" text,
	"attachments_ref" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"headers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"raw_source" text,
	"ingested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_from_imap_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "routing_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"match_criteria" jsonb NOT NULL,
	"payload_template" text NOT NULL,
	"target_endpoint" jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"scope_imap_account_id" uuid,
	"scope_category_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rule_dispatch_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ingested_email_id" uuid NOT NULL,
	"routing_rule_id" uuid NOT NULL,
	"status" "dispatch_status" NOT NULL,
	"http_status_code" integer,
	"latency_ms" integer,
	"response_summary" varchar(2048),
	"error_message" varchar(2048),
	"attempt_number" integer NOT NULL,
	"dispatched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "category_entity_access" ADD CONSTRAINT "category_entity_access_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category_entity_access" ADD CONSTRAINT "category_entity_access_external_entity_id_external_entities_id_fk" FOREIGN KEY ("external_entity_id") REFERENCES "public"."external_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "child_email_categories" ADD CONSTRAINT "child_email_categories_child_email_id_child_emails_id_fk" FOREIGN KEY ("child_email_id") REFERENCES "public"."child_emails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "child_email_categories" ADD CONSTRAINT "child_email_categories_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "child_emails" ADD CONSTRAINT "child_emails_imap_account_id_imap_accounts_id_fk" FOREIGN KEY ("imap_account_id") REFERENCES "public"."imap_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingested_emails" ADD CONSTRAINT "ingested_emails_imap_account_id_imap_accounts_id_fk" FOREIGN KEY ("imap_account_id") REFERENCES "public"."imap_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingested_emails" ADD CONSTRAINT "ingested_emails_child_email_id_child_emails_id_fk" FOREIGN KEY ("child_email_id") REFERENCES "public"."child_emails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routing_rules" ADD CONSTRAINT "routing_rules_scope_imap_account_id_imap_accounts_id_fk" FOREIGN KEY ("scope_imap_account_id") REFERENCES "public"."imap_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routing_rules" ADD CONSTRAINT "routing_rules_scope_category_id_categories_id_fk" FOREIGN KEY ("scope_category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rule_dispatch_logs" ADD CONSTRAINT "rule_dispatch_logs_ingested_email_id_ingested_emails_id_fk" FOREIGN KEY ("ingested_email_id") REFERENCES "public"."ingested_emails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rule_dispatch_logs" ADD CONSTRAINT "rule_dispatch_logs_routing_rule_id_routing_rules_id_fk" FOREIGN KEY ("routing_rule_id") REFERENCES "public"."routing_rules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "child_emails_address_idx" ON "child_emails" USING btree ("address");--> statement-breakpoint
CREATE UNIQUE INDEX "ingested_emails_message_id_idx" ON "ingested_emails" USING btree ("message_id");--> statement-breakpoint
CREATE INDEX "ingested_emails_child_email_id_idx" ON "ingested_emails" USING btree ("child_email_id");--> statement-breakpoint
CREATE INDEX "ingested_emails_date_received_idx" ON "ingested_emails" USING btree ("date_received");--> statement-breakpoint
CREATE INDEX "ingested_emails_imap_account_id_idx" ON "ingested_emails" USING btree ("imap_account_id");--> statement-breakpoint
CREATE INDEX "routing_rules_priority_idx" ON "routing_rules" USING btree ("priority");--> statement-breakpoint
CREATE INDEX "routing_rules_is_active_idx" ON "routing_rules" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "rule_dispatch_logs_email_id_idx" ON "rule_dispatch_logs" USING btree ("ingested_email_id");--> statement-breakpoint
CREATE INDEX "rule_dispatch_logs_rule_id_idx" ON "rule_dispatch_logs" USING btree ("routing_rule_id");