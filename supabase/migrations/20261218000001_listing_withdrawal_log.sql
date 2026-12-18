-- Withdrawing a published product archives it and records the operator's reason.
-- Keep the earlier moderation actions valid when replacing the check.
ALTER TABLE public.product_moderation_logs
    DROP CONSTRAINT product_moderation_logs_action_check,
    ADD CONSTRAINT product_moderation_logs_action_check
        CHECK (action IN ('submitted', 'published', 'rejected', 'reapproval_required', 'withdrawn'));
