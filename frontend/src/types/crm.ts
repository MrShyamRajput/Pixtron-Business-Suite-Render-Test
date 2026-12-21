
export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Qualified'
  | 'Proposal'
  | 'Won'
  | 'Lost';

export type LeadSource =
  | 'Website'
  | 'Trade Show'
  | 'Referral'
  | 'Cold Call'
  | 'LinkedIn'
  | 'Email Campaign'
  | 'Partner';

export interface Lead {
  id: string;
  fullName: string;
  company?: string;
  email?: string;
  phone?: string;
  country: string;
  source: LeadSource;
  status: LeadStatus;
  estimatedValue?: number;
  assignedTo?: string;
  followUpDate?: string;
  notes?: string;
}

