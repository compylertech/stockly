// @ts-nocheck
import { PILL } from "@stockly/ui";
import { toneClass } from "../lib/status-tone";
import { useState } from 'react';
import { Plus, Search, Calendar, MoreVertical, ArrowUpRight } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { Pagination } from '../components/Pagination';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';

interface PaymentData {
  id: string;
  guestName: string;
  date: string;
  amount: string;
  status: 'Paid' | 'Pending' | 'Failed';
  method: string;
}

interface InvoiceData {
  id: string;
  name: string;
  issueDate: string;
  dueDate: string;
  amount: string;
  status: 'Paid' | 'Pending' | 'Overdue';
}

const mockPayments: PaymentData[] = [
  {
    id: '798',
    guestName: 'Pearl Adzoko',
    date: '01/12/2025',
    amount: '$100.00',
    status: 'Paid',
    method: 'Credit card',
  },
  {
    id: '798',
    guestName: 'Pearl Adzoko',
    date: '01/12/2025',
    amount: '$100.00',
    status: 'Paid',
    method: 'Credit card',
  },
  {
    id: '798',
    guestName: 'Pearl Adzoko',
    date: '01/12/2025',
    amount: '$100.00',
    status: 'Paid',
    method: 'Credit card',
  },
  {
    id: '798',
    guestName: 'Pearl Adzoko',
    date: '01/12/2025',
    amount: '$100.00',
    status: 'Paid',
    method: 'Credit card',
  },
  {
    id: '798',
    guestName: 'Pearl Adzoko',
    date: '01/12/2025',
    amount: '$100.00',
    status: 'Paid',
    method: 'Credit card',
  },
  {
    id: '798',
    guestName: 'Pearl Adzoko',
    date: '01/12/2025',
    amount: '$100.00',
    status: 'Paid',
    method: 'Credit card',
  },
  {
    id: '798',
    guestName: 'Pearl Adzoko',
    date: '01/12/2025',
    amount: '$100.00',
    status: 'Paid',
    method: 'Credit card',
  },
];

const mockInvoices: InvoiceData[] = [
  {
    id: '798',
    name: 'Pearl Adzoko',
    issueDate: '01/12/2025',
    dueDate: '15/12/2025',
    amount: '$100.00',
    status: 'Paid',
  },
  {
    id: '799',
    name: 'John Smith',
    issueDate: '02/12/2025',
    dueDate: '16/12/2025',
    amount: '$250.00',
    status: 'Pending',
  },
  {
    id: '800',
    name: 'Sarah Johnson',
    issueDate: '03/12/2025',
    dueDate: '17/12/2025',
    amount: '$175.00',
    status: 'Overdue',
  },
  {
    id: '801',
    name: 'Michael Brown',
    issueDate: '04/12/2025',
    dueDate: '18/12/2025',
    amount: '$320.00',
    status: 'Paid',
  },
  {
    id: '802',
    name: 'Emily Davis',
    issueDate: '05/12/2025',
    dueDate: '19/12/2025',
    amount: '$150.00',
    status: 'Pending',
  },
  {
    id: '803',
    name: 'David Wilson',
    issueDate: '06/12/2025',
    dueDate: '20/12/2025',
    amount: '$200.00',
    status: 'Paid',
  },
  {
    id: '804',
    name: 'Jennifer Martinez',
    issueDate: '07/12/2025',
    dueDate: '21/12/2025',
    amount: '$180.00',
    status: 'Overdue',
  },
];

const getStatusColor = (status: string) => {
  switch (status) {
    case 'Paid':
      return toneClass('success');
    case 'Pending':
      return toneClass('warning');
    case 'Failed':
      return toneClass('danger');
    case 'Overdue':
      return toneClass('danger');
    default:
      return toneClass('neutral');
  }
};

export default function PaymentsInvoices() {
  const [activeTab, setActiveTab] = useState<'payment' | 'invoice'>('payment');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [dateRange, setDateRange] = useState('Mar 1 - Mar 18, 2025');
  const [currentPage, setCurrentPage] = useState(2);
  const [itemsPerPage, setItemsPerPage] = useState(7);
  const totalPages = 16;

  return (
    <div className="flex flex-col h-full overflow-auto bg-surface-subtle">
      {/* Tabs */}
      <div className="bg-white sticky top-0 z-10">
        <div className="relative border-b border-line">
          <div className="flex gap-6 px-8 py-[14px] overflow-x-auto">
            <button
              onClick={() => setActiveTab('payment')}
              className="relative flex items-center gap-1 cursor-pointer"
            >
              <p className={`font-ui font-medium leading-[20px] text-[14px] text-center text-nowrap tracking-[-0.084px] ${activeTab === 'payment' ? 'text-ink' : 'text-ink-muted'}`}>
                Payment
              </p>
              {activeTab === 'payment' && (
                <div className="absolute -bottom-[14px] left-0 right-0 h-[2px] bg-brand" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('invoice')}
              className="relative flex items-center gap-1 cursor-pointer"
            >
              <p className={`font-ui font-medium leading-[20px] text-[14px] text-center text-nowrap tracking-[-0.084px] ${activeTab === 'invoice' ? 'text-ink' : 'text-ink-muted'}`}>
                Invoice
              </p>
              {activeTab === 'invoice' && (
                <div className="absolute -bottom-[14px] left-0 right-0 h-[2px] bg-brand" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto p-6 space-y-6">
        {activeTab === 'payment' ? (
          <>
            {/* Metric Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-lg border border-line p-6">
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between">
                    <h3 className="text-ink">14</h3>
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-muted">Total Payment</p>
                    <div className="flex items-center gap-1.5">
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#047857]" />
                      <span className="text-xs text-[#047857]">3.1</span>
                      <span className="text-xs text-ink-subtle">+0.49% last month</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-line p-6">
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between">
                    <h3 className="text-ink">14</h3>
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-muted">Pending Payment</p>
                    <div className="flex items-center gap-1.5">
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#047857]" />
                      <span className="text-xs text-[#047857]">3.1</span>
                      <span className="text-xs text-ink-subtle">+0.49% last month</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Search and Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:flex-1 sm:max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-subtle" />
                <Input
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 bg-white border-line"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-[120px] bg-white border-line">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Status</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={methodFilter} onValueChange={setMethodFilter}>
                  <SelectTrigger className="w-full sm:w-[180px] bg-white border-line">
                    <SelectValue placeholder="All Payment Method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Payment Method</SelectItem>
                    <SelectItem value="credit-card">Credit Card</SelectItem>
                    <SelectItem value="debit-card">Debit Card</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="bank-transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  variant="outline"
                  className="bg-white border-line text-ink cursor-pointer hover:bg-gray-50"
                >
                  <Calendar className="w-4 h-4 mr-2 text-ink-muted" />
                  {dateRange}
                </Button>
              </div>
            </div>

            {/* Payments Table */}
            <div className="bg-white rounded-lg border border-line overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-ink-muted pl-6">Payment ID</TableHead>
                      <TableHead className="text-ink-muted">Guest Name</TableHead>
                      <TableHead className="text-ink-muted">Date</TableHead>
                      <TableHead className="text-ink-muted">Amount</TableHead>
                      <TableHead className="text-ink-muted">Status</TableHead>
                      <TableHead className="text-ink-muted">Method</TableHead>
                      <TableHead className="w-[50px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mockPayments.map((payment, index) => (
                      <TableRow key={index} className="h-[58px]">
                        <TableCell className="text-brand cursor-pointer hover:underline pl-6">{payment.id}</TableCell>
                        <TableCell className="text-ink text-sm">{payment.guestName}</TableCell>
                        <TableCell className="text-ink text-sm">{payment.date}</TableCell>
                        <TableCell className="text-ink text-sm">{payment.amount}</TableCell>
                        <TableCell>
                          <span className={`${PILL} ${getStatusColor(payment.status)}`}>
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            {payment.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-ink text-sm">{payment.method}</TableCell>
                        <TableCell>
                          <button className="p-1 hover:bg-gray-100 rounded cursor-pointer">
                            <MoreVertical className="w-4 h-4 text-ink-muted" />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Pagination */}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              itemsPerPage={itemsPerPage}
              onItemsPerPageChange={setItemsPerPage}
            />
          </>
        ) : (
          <>
            {/* Invoice Metric Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg border border-line p-6">
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between">
                    <h3 className="text-ink">14</h3>
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-muted">Total Invoice</p>
                    <div className="flex items-center gap-1.5">
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#047857]" />
                      <span className="text-xs text-[#047857]">3.1</span>
                      <span className="text-xs text-ink-subtle">+0.49% last month</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-line p-6">
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between">
                    <h3 className="text-ink">14</h3>
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-muted">Outstanding invoice</p>
                    <div className="flex items-center gap-1.5">
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#047857]" />
                      <span className="text-xs text-[#047857]">3.1</span>
                      <span className="text-xs text-ink-subtle">+0.49% last month</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-line p-6">
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between">
                    <h3 className="text-ink">14</h3>
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-muted">Overdue invoice</p>
                    <div className="flex items-center gap-1.5">
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#047857]" />
                      <span className="text-xs text-[#047857]">3.1</span>
                      <span className="text-xs text-ink-subtle">+0.49% last month</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Invoice Search and Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:flex-1 sm:max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-subtle" />
                <Input
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 bg-white border-line"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-[120px] bg-white border-line">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Status</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="overdue">Overdue</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={methodFilter} onValueChange={setMethodFilter}>
                  <SelectTrigger className="w-full sm:w-[180px] bg-white border-line">
                    <SelectValue placeholder="All Payment Method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Payment Method</SelectItem>
                    <SelectItem value="credit-card">Credit Card</SelectItem>
                    <SelectItem value="debit-card">Debit Card</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="bank-transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  variant="outline"
                  className="bg-white border-line text-ink cursor-pointer hover:bg-gray-50"
                >
                  <Calendar className="w-4 h-4 mr-2 text-ink-muted" />
                  {dateRange}
                </Button>
              </div>
            </div>

            {/* Invoice Table */}
            <div className="bg-white rounded-lg border border-line overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-ink-muted pl-6">Invoice ID</TableHead>
                      <TableHead className="text-ink-muted">Name</TableHead>
                      <TableHead className="text-ink-muted">Issue Date</TableHead>
                      <TableHead className="text-ink-muted">Due Date</TableHead>
                      <TableHead className="text-ink-muted">Amount</TableHead>
                      <TableHead className="text-ink-muted">Status</TableHead>
                      <TableHead className="w-[50px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mockInvoices.map((invoice, index) => (
                      <TableRow key={index} className="h-[58px]">
                        <TableCell className="text-brand cursor-pointer hover:underline pl-6">{invoice.id}</TableCell>
                        <TableCell className="text-ink text-sm">{invoice.name}</TableCell>
                        <TableCell className="text-ink text-sm">{invoice.issueDate}</TableCell>
                        <TableCell className="text-ink text-sm">{invoice.dueDate}</TableCell>
                        <TableCell className="text-ink text-sm">{invoice.amount}</TableCell>
                        <TableCell>
                          <span className={`${PILL} ${getStatusColor(invoice.status)}`}>
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            {invoice.status}
                          </span>
                        </TableCell>
                        <TableCell>
                          <button className="p-1 hover:bg-gray-100 rounded cursor-pointer">
                            <MoreVertical className="w-4 h-4 text-ink-muted" />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Pagination */}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              itemsPerPage={itemsPerPage}
              onItemsPerPageChange={setItemsPerPage}
            />
          </>
        )}
      </div>
    </div>
  );
}