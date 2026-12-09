export interface Employee {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  available?: boolean;
  assignedTickets?: number;
  role?: string;
  department?: string;
  managerId?: string | null;
  joinedAt?: string;
  timezone?: string;
}
