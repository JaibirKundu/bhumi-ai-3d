import { Calculator } from 'lucide-react';

interface PatwariMathCardProps {
  areaSqFt: number;
  karamFt?: number;
  lengthFt?: number;
  widthFt?: number;
  amount?: number;
  unitLabel?: string;
}

function fmt(n: number, digits = 2) {
  return Number.isFinite(n) ? Number(n.toFixed(digits)).toLocaleString('en-IN', { maximumFractionDigits: digits }) : '0';
}

/** Explains the active area conversion with the exact arithmetic used by the model. */
export function PatwariMathCard({ areaSqFt, karamFt = 5.5, lengthFt, widthFt, amount, unitLabel = 'क्षेत्रफल' }: PatwariMathCardProps) {
  if (!Number.isFinite(areaSqFt) || areaSqFt <= 0) return null;
  const sarsahiSqFt = karamFt * karamFt;
  const marlas = areaSqFt / (sarsahiSqFt * 9);
  const sideL = lengthFt && widthFt ? Math.max(lengthFt, widthFt) : Math.sqrt(areaSqFt * 1.15);
  const sideW = widthFt && lengthFt ? Math.min(lengthFt, widthFt) : areaSqFt / sideL;
  const label = amount !== undefined ? `${fmt(amount, 4)} ${unitLabel}` : `${fmt(marlas, 4)} मरला`;
  const steps = [
    `1 करम = ${fmt(karamFt)} फुट (सक्रिय पटवारी मानक)`,
    `1 सरसाही (वर्ग करम) = ${fmt(karamFt)} × ${fmt(karamFt)} = ${fmt(sarsahiSqFt)} वर्ग फुट`,
    `${label} = ${fmt(areaSqFt / sarsahiSqFt / 9)} मरला × 9 × ${fmt(sarsahiSqFt)} = ${fmt(areaSqFt)} वर्ग फुट`,
    `वर्ग गज़ में = ${fmt(areaSqFt)} ÷ 9 = ${fmt(areaSqFt / 9)} वर्ग गज़ (1 वर्ग गज़ = 3 × 3 = 9 वर्ग फुट)`,
    `मानक भुजाएँ = ${fmt(sideL / karamFt)} × ${fmt(sideW / karamFt)} करम (${fmt(sideL)} × ${fmt(sideW)} फुट) = ${fmt(sideL / 3)} × ${fmt(sideW / 3)} गज़`,
  ];
  return (
    <section className="rounded-xl border border-amber-500/35 bg-[#17140c] p-3.5 sm:p-4" aria-label="पटवारी गणित">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-amber-300"><Calculator className="h-4 w-4" />कैसे आया? (स्टेप-बाय-स्टेप गुणा-भाग हिसाब)</h3>
      <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-200 sm:text-sm">
        {steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
    </section>
  );
}
