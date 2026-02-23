CREATE INDEX "category_entity_access_entity_status_idx" ON "category_entity_access" USING btree ("external_entity_id","status");--> statement-breakpoint
CREATE INDEX "child_email_categories_category_id_idx" ON "child_email_categories" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "ingested_emails_account_date_idx" ON "ingested_emails" USING btree ("imap_account_id","date_received");--> statement-breakpoint
CREATE INDEX "routing_rules_active_priority_idx" ON "routing_rules" USING btree ("is_active","priority");--> statement-breakpoint
CREATE INDEX "rule_dispatch_logs_rule_status_idx" ON "rule_dispatch_logs" USING btree ("routing_rule_id","status");