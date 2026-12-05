# Referral Policy & Bonus Rules

Owns the shared bonus/referral policy settings used by Agent & Referral and Payments. The settings table and validation/normalization logic live here so those feature modules can depend on one shared policy module without a circular module dependency.

Consumers are recorded in `src/modules/database/model-ownership.ts`; do not disable this module while any consumer remains active.
