import type { ReactNode } from 'react';
import type { Sev } from '@/shared/lib/clinical';

/** Clinical severity pill; the colour always comes with its text. */
export const Badge = ({ sev, nowrap, children }: { sev: Sev; nowrap?: boolean; children: ReactNode }) => <span className="badge" data-sev={sev} data-nowrap={nowrap}>{children}</span>;
