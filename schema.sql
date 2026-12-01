-- ========================================================
-- CALLBACK FORM & ADMIN DASHBOARD DATABASE SCHEMA (SUPABASE / POSTGRES)
-- Run this in the Supabase SQL Editor (Takes ~10 seconds)
-- ========================================================

-- 1. Create callback_leads table
CREATE TABLE IF NOT EXISTS public.callback_leads (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    country TEXT DEFAULT '+1',
    phone TEXT NOT NULL,
    reference TEXT DEFAULT '',
    transaction_type TEXT DEFAULT 'Other',
    message TEXT DEFAULT '',
    client_ip TEXT DEFAULT '',
    status TEXT DEFAULT 'new', -- 'new', 'in_progress', 'contacted', 'resolved', 'spam'
    notes TEXT DEFAULT ''
);

-- Index for fast sorting and searching
CREATE INDEX IF NOT EXISTS idx_callback_leads_created ON public.callback_leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_callback_leads_status ON public.callback_leads (status);

-- 2. Create callback_settings table
CREATE TABLE IF NOT EXISTS public.callback_settings (
    id INT PRIMARY KEY DEFAULT 1,
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Insert default settings row if not present
INSERT INTO public.callback_settings (id, config)
VALUES (
    1,
    '{
        "brandName": "Your Company",
        "logoType": "text",
        "logoText": "P",
        "logoBgColor": "#0070ba",
        "logoTextColor": "#ffffff",
        "logoImageUrl": "",
        "themeColor": "#0070ba",
        "pageTitle": "Report a Transaction & Cancel Order",
        "headerTitle": "Report a Transaction",
        "headerSubtitle": "If you have a question or concern about a transaction, please provide your details below and request a callback.",
        "infoBoxTitle": "Need help with a transaction?",
        "infoBoxText": "Our support team will review your request and contact you using the phone number you provide.",
        "successTitle": "Request submitted successfully",
        "successMessage": "Thank you. Your callback request has been received. A support representative will contact you shortly.",
        "securityNote": "For your security, never enter your password, one-time verification code, CVV, PIN, or full card number.",
        "footerText": "© 2026 Your Company. All rights reserved.",
        "turnstileSiteKey": "",
        "turnstileSecretKey": "",
        "minSubmissionSeconds": 2.5,
        "honeypotEnabled": true,
        "emailNotificationsEnabled": false,
        "emailProvider": "smtp",
        "notificationRecipientEmail": "",
        "smtpHost": "",
        "smtpPort": 587,
        "smtpSecure": false,
        "smtpUser": "",
        "smtpPass": "",
        "smtpFromEmail": "",
        "smtpFromName": "",
        "mailtrapApiToken": "",
        "mailtrapFromEmail": "",
        "mailtrapFromName": "",
        "defaultCountryCode": "+91",
        "fieldRules": {
            "nameRequired": true,
            "emailRequired": true,
            "phoneRequired": true,
            "referenceRequired": false,
            "transactionTypeRequired": true,
            "messageRequired": false
        }
    }'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- Enable Row Level Security (RLS)
ALTER TABLE public.callback_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.callback_settings ENABLE ROW LEVEL SECURITY;

-- Allow serverless function API key full access
CREATE POLICY "Full access with API Key" ON public.callback_leads
    FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Full access with API Key" ON public.callback_settings
    FOR ALL USING (true) WITH CHECK (true);
