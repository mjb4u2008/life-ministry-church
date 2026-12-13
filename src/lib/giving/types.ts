export interface GivingSettingsV1 {
  schemaVersion: 1;
  revision: number;
  zeffyCampaignUrl: string;
  updatedAt: string;
}

export type StripeGivingSettings =
  | { provider: "stripe"; configured: true; paymentLink: string }
  | { provider: "stripe"; configured: false };

export type PublicGivingSettings =
  | StripeGivingSettings
  | { configured: false }
  | { configured: true; campaignUrl: string; embedUrl: string };

export type AdminGivingSettings = GivingSettingsV1 | StripeGivingSettings;
