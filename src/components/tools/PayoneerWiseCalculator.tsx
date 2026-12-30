import { useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Copy, RotateCcw } from 'lucide-react';
import { Card } from '@/components/Card';
import { NumField, num } from './NumField';
import { useToast } from '@/components/Toast';
import { buildPdf, summaryTable, sectionHeading } from '@/lib/pdfBrand';
import { downloadPdf } from '@/lib/pdfShare';
import { jsPDF } from 'jspdf';

const SOURCE_CURRENCIES = ['USD', 'GBP', 'EUR'] as const;
const TARGET_CURRENCIES = ['PKR', 'INR', 'PHP', 'EUR', 'GBP'] as const;

const DEFAULT_RATES: Record<string, number> = { PKR: 278, INR: 83.5, PHP: 58, EUR: 0.92, GBP: 0.79 };

function localMoney(v: number, code: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: code,
    maximumFractionDigits: v >= 1000 ? 0 : 2,
  }).format(v);
}

export function PayoneerWiseCalculator() {
  const { showToast } = useToast();
  const [amount, setAmount] = useState('1000');
  const [source, setSource] = useState<(typeof SOURCE_CURRENCIES)[number]>('USD');
  const [target, setTarget] = useState<(typeof TARGET_CURRENCIES)[number]>('PKR');
  const [rate, setRate] = useState('278');
  const [payoneerMarkup, setPayoneerMarkup] = useState('2.5');
  const [wiseFee, setWiseFee] = useState('0.8');

  const amt = num(amount);
  const fx = num(rate);
  const markup = num(payoneerMarkup) / 100;
  const wf = num(wiseFee) / 100;

  const payoneerNet = amt * fx * (1 - markup);
  const wiseNet = amt * (1 - wf) * fx;
  const savedWithWise = wiseNet - payoneerNet;

  const selectTarget = (code: (typeof TARGET_CURRENCIES)[number]) => {
    setTarget(code);
    setRate(String(DEFAULT_RATES[code]));
  };

  const resetRates = () => {
    setRate(String(DEFAULT_RATES[target]));
    setPayoneerMarkup('2.5');
    setWiseFee('0.8');
  };

  const resultsText = [
    'Payoneer vs Wise Payout Comparison — iLoveMyProfit',
    `Withdrawal: ${localMoney(amt, source)}`,
    `Target currency: ${target} at mid-market rate ${rate}`,
    `Net via Payoneer (${payoneerMarkup}% FX markup): ${localMoney(payoneerNet, target)}`,
    `Net via Wise (${wiseFee}% transfer fee): ${localMoney(wiseNet, target)}`,
    `Total saved with Wise: ${localMoney(savedWithWise, target)}`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(resultsText);
      showToast('Results copied to your clipboard.', 'success');
    } catch {
      showToast('Copy failed — your browser blocked clipboard access.', 'info');
    }
  };

  const handlePdf = () => {
    const doc = new jsPDF();
    buildPdf(doc, { code: source, symbol: '$' } as never, 'Payoneer vs Wise Payout Report', (ctx) => {
      let y = ctx.headerH + 14;
      y = sectionHeading(ctx.doc, ctx.margin, y, `Withdrawing to ${target}`);
      y = summaryTable(ctx.doc, ctx.margin, y + 2, ctx.pageW - ctx.margin * 2, [
        { label: 'Withdrawal Amount', value: `${amt.toLocaleString('en-US')} ${source}` },
        { label: 'Mid-Market Rate', value: rate },
        { label: 'Payoneer FX Markup', value: `${payoneerMarkup}%` },
        { label: 'Net via Payoneer', value: localMoney(payoneerNet, target) },
        { label: 'Wise Transfer Fee', value: `${wiseFee}%` },
        { label: 'Net via Wise', value: localMoney(wiseNet, target), tone: 'green' },
        { label: 'Saved with Wise', value: localMoney(savedWithWise, target), tone: 'bold' },
      ]);
      return { y };
    });
    downloadPdf(doc, 'iLoveMyProfit-Report.pdf');
    showToast('Your PDF report is downloading now.', 'success');
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card as="section" ariaLabel="Payoneer and Wise payout comparison inputs" className="flex flex-col p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Your Withdrawal</h2>
          <button
            type="button"
            onClick={resetRates}
            className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-app px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <RotateCcw size={13} aria-hidden="true" /> Reset Rates
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <NumField id="pw-amount" label="Withdrawal Amount" value={amount} onChange={setAmount} required hint={`In ${source}`} />
            <div>
              <label htmlFor="pw-source" className="mb-1.5 block text-sm font-medium text-ink">Earning Currency</label>
              <select
                id="pw-source"
                value={source}
                onChange={(e) => setSource(e.target.value as (typeof SOURCE_CURRENCIES)[number])}
                className="w-full rounded-xl border border-line bg-app px-3.5 py-2.5 text-sm font-semibold text-ink outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20"
              >
                {SOURCE_CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-ink">Withdraw To</span>
            <div className="grid grid-cols-5 gap-2" role="group" aria-label="Target currency">
              {TARGET_CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => selectTarget(c)}
                  aria-pressed={target === c}
                  className={`rounded-xl border px-2 py-2 text-xs font-bold transition-all duration-200 ${
                    target === c
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-line bg-app text-muted hover:border-accent hover:text-accent'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <NumField
            id="pw-rate"
            label={`Mid-Market Rate (1 ${source} → ${target})`}
            value={rate}
            onChange={setRate}
            hint={`Typical mid-market rate for ${target} in 2027. Check a live rate before you withdraw.`}
          />
          <div className="grid grid-cols-2 gap-3">
            <NumField id="pw-payoneer" label="Payoneer FX Markup" value={payoneerMarkup} onChange={setPayoneerMarkup} suffix="%" />
            <NumField id="pw-wise" label="Wise Transfer Fee" value={wiseFee} onChange={setWiseFee} suffix="%" />
          </div>
        </div>
      </Card>

      <Card as="aside" ariaLabel="Payoneer vs Wise payout comparison results" className="flex flex-col p-5 sm:p-6">
        <h2 className="mb-4 text-base font-bold text-ink">Side-by-Side Payout</h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-app p-4">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">Net via Payoneer</span>
            <p className="tnum mt-1 text-2xl font-extrabold text-ink">{localMoney(payoneerNet, target)}</p>
            <p className="mt-1 text-xs text-muted">{payoneerMarkup}% FX markup on {localMoney(amt, source)}</p>
          </div>
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Net via Wise</span>
            <p className="tnum mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{localMoney(wiseNet, target)}</p>
            <p className="mt-1 text-xs text-muted">{wiseFee}% transfer fee on {localMoney(amt, source)}</p>
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-app p-4">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">
            {savedWithWise >= 0 ? 'Total Money Saved with Wise' : 'Total Money Saved with Payoneer'}
          </span>
          <p
            className={`tnum text-2xl font-extrabold ${
              savedWithWise >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink'
            }`}
          >
            {localMoney(Math.abs(savedWithWise), target)}
          </p>
          <p className="mt-1 text-xs text-muted">
            On every {localMoney(amt, source)} withdrawal — multiply by your withdrawals per year for the annual picture.
          </p>
        </div>

        <div className="mt-auto flex flex-col gap-2.5 pt-6 sm:flex-row">
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={handlePdf}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition-all duration-200 hover:brightness-110"
          >
            <Download size={16} aria-hidden="true" />
            Download PDF Report
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={handleCopy}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-app px-4 py-3 text-sm font-semibold text-ink transition-all duration-200 hover:border-accent hover:text-accent"
          >
            <Copy size={16} aria-hidden="true" />
            Copy Results
          </motion.button>
        </div>
      </Card>
    </div>
  );
}
