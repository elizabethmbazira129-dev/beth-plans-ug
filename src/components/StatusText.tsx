import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  PlayCircle,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { EscrowStatus, JobStatus, ProviderStatus } from '../shared/types';

export function JobStatusLabel({ status }: { status: JobStatus }) {
  switch (status) {
    case 'REQUESTED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent-text)] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Requested</span>
        </span>
      );
    case 'ASSIGNED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-ink-muted)] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Assigned to Provider</span>
        </span>
      );
    case 'PROPOSED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent-text)] whitespace-nowrap">
          <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Quote Proposed</span>
        </span>
      );
    case 'DEPOSIT_PAID':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-primary)] whitespace-nowrap">
          <Lock className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]" aria-hidden="true" />
          <span>50% Deposit Secured</span>
        </span>
      );
    case 'IN_PROGRESS':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-primary)] whitespace-nowrap">
          <PlayCircle className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]" aria-hidden="true" />
          <span>In Progress</span>
        </span>
      );
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-primary)] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]" aria-hidden="true" />
          <span>Completed</span>
        </span>
      );
    case 'DISPUTED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-danger)] whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Disputed</span>
        </span>
      );
  }
}

export function ProviderStatusLabel({ status }: { status: ProviderStatus }) {
  switch (status) {
    case 'approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-primary)] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]" aria-hidden="true" />
          <span>Approved</span>
        </span>
      );
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent-text)] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Pending Vetting</span>
        </span>
      );
    case 'suspended':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-danger)] whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Suspended</span>
        </span>
      );
  }
}

export function EscrowStatusLabel({ status }: { status: EscrowStatus }) {
  switch (status) {
    case 'held':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent-text)] whitespace-nowrap">
          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Held in Escrow</span>
        </span>
      );
    case 'released':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-primary)] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]" aria-hidden="true" />
          <span>Released</span>
        </span>
      );
    case 'disputed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-danger)] whitespace-nowrap">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Disputed</span>
        </span>
      );
    case 'refunded':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-ink-muted)] whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Refunded</span>
        </span>
      );
  }
}
