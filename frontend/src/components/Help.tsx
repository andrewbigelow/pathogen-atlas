import { useState } from 'react'
import type { ReactNode } from 'react'

/** Plain-language definitions for key terms (shown on hover / focus of a <Term>). */
export const GLOSSARY: Record<string, string> = {
  isolate: 'One bacterial sample, grown from a single specimen and genome-sequenced. Each isolate is one record in NCBI Pathogen Detection.',
  source: 'Where an isolate was collected: clinical (from a patient), food, animal, environment, or unknown.',
  subsource: 'A finer category within a source, e.g. chicken or beef within food, or water within environment.',
  nonclinical: 'Food, animal and environment isolates: everything not collected from a patient.',
  detection: 'Isolates found in a state per $1B of that state\'s farm cash receipts, so states are compared relative to the size of their agriculture rather than raw counts.',
  normalize: 'Dividing isolate counts by agricultural output (USDA cash receipts), so large farm states don\'t rank high just for being large.',
  amr: 'Antimicrobial resistance gene: a gene that helps bacteria survive an antibiotic, as detected by NCBI\'s AMRFinderPlus.',
  prevalence: 'The share of isolates that carry the selected AMR gene(s).',
  discrepancy: 'Prevalence rank minus detection-rate rank, from −1 to +1. A state at +0.65 ranks 65 percentile points higher for resistance than for detection; at −0.65, 65 points lower.',
  threshold: 'A cut-off you set. Values at or above it are highlighted; drag the line on the chart to change it.',
  snp: 'A group of isolates whose genomes differ by only a few single-letter (SNP) changes, so they likely share a recent common origin, such as one outbreak or contamination source.',
  discovery: 'How many isolates of a cluster were collected in the selected years.',
  combine: 'Each value is computed per year and then combined: Sum pools all years together; Mean, Median, Min and Max summarize the yearly values.',
}

/** A key term with a dotted underline; hovering or focusing it shows its definition. */
export function Term({ k, children }: { k: keyof typeof GLOSSARY | string; children: ReactNode }) {
  const def = GLOSSARY[k]
  if (!def) return <>{children}</>
  return (
    <span className="term" tabIndex={0}>
      {children}
      <span className="pop" role="tooltip">{def}</span>
    </span>
  )
}

/** ⓘ button whose popover holds the longer explanation of a figure. */
export function Info({ children, label = 'About this chart' }: { children: ReactNode; label?: string }) {
  return (
    <span className="info" tabIndex={0} aria-label={label}>
      <span className="info-i" aria-hidden>i</span>
      <span className="pop wide" role="tooltip">{children}</span>
    </span>
  )
}

/** Small cue in a chart's corner telling people what they can do with it. */
export function Hint({ children }: { children: ReactNode }) {
  return (
    <span className="hint">
      <svg width={11} height={13} viewBox="0 0 11 13" aria-hidden>
        <path d="M1 1 L1 10.5 L3.6 8.2 L5.4 12 L7 11.3 L5.3 7.6 L9 7.4 Z" fill="currentColor" />
      </svg>
      {children}
    </span>
  )
}

/** Short title + one-line subtitle + ⓘ popover, with an optional hint and right-side slot. */
export function SectionHead({ title, sub, info, hint, right }: {
  title: ReactNode; sub?: ReactNode; info?: ReactNode; hint?: ReactNode; right?: ReactNode
}) {
  return (
    <div className="shead">
      <div className="shead-main">
        <h2>{title}{info && <Info>{info}</Info>}</h2>
        {sub && <p className="sub one">{sub}</p>}
      </div>
      <div className="shead-side">{hint && <Hint>{hint}</Hint>}{right}</div>
    </div>
  )
}

/** Dismissible "how to use this page" strip; remembers dismissal in this browser. */
export function HowTo({ id, children }: { id: string; children: ReactNode }) {
  const key = 'howto-hidden-' + id
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(key) === '1' } catch { return false } })
  if (hidden) {
    return <button className="linklike howto-show" onClick={() => { setHidden(false); try { localStorage.removeItem(key) } catch { /* ignore */ } }}>How to use this page</button>
  }
  return (
    <div className="howto" role="note">
      <span className="howto-tag">How to use this page</span>
      <div className="howto-body">{children}</div>
      <button className="icon-btn" aria-label="Hide these tips"
        onClick={() => { setHidden(true); try { localStorage.setItem(key, '1') } catch { /* ignore */ } }}>✕</button>
    </div>
  )
}
