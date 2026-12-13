import { ExternalLink, ShieldCheck } from "lucide-react";

export function ZeffyPanel({ campaignUrl, embedUrl }: { campaignUrl: string; embedUrl: string }) {
  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#d6e3df] bg-white p-5 sm:p-8">
        <div className="flex items-start gap-3">
          <ShieldCheck className="size-6 shrink-0 text-[#13585b]" strokeWidth={1.5} />
          <h2 className="font-display text-3xl font-normal tracking-tight">Give securely through Zeffy</h2>
        </div>
        <p className="mt-3 leading-relaxed text-[#455e60]">
          Zeffy processes your donation and sends confirmation. The church website does not receive your card or bank details.
        </p>
        <a className="tide-button mt-5" href={campaignUrl} rel="noopener noreferrer" target="_blank">
          Open full Zeffy form <ExternalLink className="size-4 shrink-0" />
        </a>
        <p className="mt-4 text-sm leading-relaxed text-[#455e60]">
          Use the full form if the form below doesn’t load or you prefer wallet payment options. Zeffy may offer an optional contribution to support its platform. Review the form before submitting.
        </p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#d6e3df] bg-white">
        <iframe
          allow="payment"
          className="h-[950px] w-full border-0 sm:h-[1050px]"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
          src={embedUrl}
          title="Donation form powered by Zeffy"
        />
      </div>
      <p className="text-sm leading-relaxed text-[#455e60]">
        Zeffy supplies the transaction confirmation and any receipt it is configured to issue. Whether a gift qualifies for tax treatment depends on the ministry’s Zeffy setup and applicable law.
      </p>
    </div>
  );
}
