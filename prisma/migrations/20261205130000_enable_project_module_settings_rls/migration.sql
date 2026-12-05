-- Module settings are accessed only by the trusted server runtime.
-- No anon/authenticated policy is intentionally created.
ALTER TABLE "ProjectModuleSetting" ENABLE ROW LEVEL SECURITY;
