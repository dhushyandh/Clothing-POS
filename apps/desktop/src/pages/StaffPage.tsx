import React, { useState } from 'react'
import {
  CalendarCheck,
  UserCheck,
  Plus,
  Clock,
  TrendingUp,
  Receipt,
  Phone,
  Mail,
  Shield,
  Edit2,
  X,
  CheckCircle2,
} from 'lucide-react'
import { usePosStore, StaffMember } from '../stores/posStore'

export const StaffPage: React.FC = () => {
  const { staff, currentCashier, toggleStaffAttendance, setCurrentCashier } = usePosStore()

  const [isModalOpen, setIsModalOpen] = useState(false)

  const activeCheckedIn = staff.filter((s) => s.todayCheckedIn).length

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1720px] mx-auto animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Staff & Terminal Attendance
          </h2>
          <p className="text-xs text-[#64748B]">
            Cashier shift timings, terminal assignment, and daily sales closing metrics
          </p>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Active On-Duty Staff</span>
          <div className="text-2xl font-extrabold text-[#12833C] num-tabular mt-1">
            {activeCheckedIn} / {staff.length}
          </div>
          <span className="text-[11px] text-slate-400">Checked in at store today</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Store Cashier Sales Today</span>
          <div className="text-2xl font-extrabold text-[#17212B] num-tabular mt-1">
            ₹{staff.reduce((acc, s) => acc + s.todaySales, 0).toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-400">Total bills generated: {staff.reduce((acc, s) => acc + s.todayBills, 0)}</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Current Active Terminal Session</span>
          <div className="text-base font-extrabold text-[#075B38] mt-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>{currentCashier.name}</span>
          </div>
          <span className="text-[11px] text-slate-500">Role: {currentCashier.role}</span>
        </div>
      </div>

      {/* Staff Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {staff.map((member) => {
          const isCurrent = currentCashier.id === member.id

          return (
            <div
              key={member.id}
              className={`pos-card p-5 flex flex-col justify-between transition-all ${
                isCurrent ? 'border-2 border-[#12833C]' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      member.todayCheckedIn
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {member.todayCheckedIn ? 'Checked In' : 'Checked Out'}
                  </span>

                  <span className="text-xs font-mono font-bold text-slate-600 bg-slate-50 px-2 py-0.5 rounded">
                    {member.role}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#17212B]">{member.name}</h3>

                <div className="space-y-1 text-xs text-slate-500 mt-2">
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    <span>{member.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <span>
                      Shift:{' '}
                      {member.checkInTime ? `In at ${member.checkInTime}` : 'Not checked in yet'}
                    </span>
                  </div>
                </div>

                {/* Sales Performance */}
                <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Today's Billed Revenue:</span>
                    <span className="font-extrabold text-[#12833C] num-tabular">
                      ₹{member.todaySales.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Bills Completed:</span>
                    <span className="font-bold font-mono">{member.todayBills} bills</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => toggleStaffAttendance(member.id)}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                    member.todayCheckedIn
                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-[#12833C] border border-emerald-200'
                  }`}
                >
                  {member.todayCheckedIn ? 'Clock Out' : 'Clock In'}
                </button>

                {!isCurrent && (
                  <button
                    onClick={() => setCurrentCashier(member)}
                    className="py-1.5 px-3 bg-[#0D1117] hover:bg-[#161D26] text-[#E5BB59] rounded-lg text-xs font-bold transition cursor-pointer"
                  >
                    Switch Terminal
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
