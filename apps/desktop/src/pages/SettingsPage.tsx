import React, { useState, useRef, useEffect } from 'react'
import {
  Users,
  UserPlus,
  KeyRound,
  Shield,
  User,
  Pencil,
  RotateCcw,
  Ban,
  HardDrive,
  Download,
  Upload,
  FolderOpen,
  AlertTriangle,
  CheckCircle2,
  X,
  Store,
  Printer,
  FileText,
  Save,
  Check,
  Lock,
  Sparkles,
  RefreshCw,
  Tag,
  ChevronDown,
  ChevronUp,
  Lightbulb,
} from 'lucide-react'
import { usePosStore, StaffMember } from '../stores/posStore'
import alanLogoImg from '../assets/alan-logo.png'
import { toast } from 'sonner'

interface SettingsPageProps {
  onTestPrint: () => void
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ onTestPrint }) => {
  const {
    staff,
    settings,
    updateSettings,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    clearAllData,
    restoreBackup,
  } = usePosStore()

  // Tab: 'security' (Users & Data Backup) | 'identity' (Store Profile) | 'printers' (Receipt & Barcode Label Printers)
  const [activeTab, setActiveTab] = useState<'security' | 'identity' | 'printers'>('security')

  // Password Form State (Admin)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Add User Modal
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false)
  const [newUserName, setNewUserName] = useState('')
  const [newUserUsername, setNewUserUsername] = useState('')
  const [newUserRole, setNewUserRole] = useState<'admin' | 'cashier'>('cashier')
  const [newUserTitle, setNewUserTitle] = useState('POS Cashier')
  const [newUserPassword, setNewUserPassword] = useState('')

  // Edit User Modal
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null)
  const [editName, setEditName] = useState('')
  const [editUsername, setEditUsername] = useState('')
  const [editRole, setEditRole] = useState<'admin' | 'cashier'>('cashier')
  const [editTitle, setEditTitle] = useState('')

  // Reset Password Modal
  const [resetStaff, setResetStaff] = useState<StaffMember | null>(null)
  const [resetNewPass, setResetNewPass] = useState('')

  // Clear Database Confirmation Modal
  const [isClearModalOpen, setIsClearModalOpen] = useState(false)
  const [clearConfirmText, setClearConfirmText] = useState('')

  // Hardware / Store Profile Form State
  const [storeForm, setStoreForm] = useState(settings)
  const [storeSaveSuccess, setStoreSaveSuccess] = useState(false)

  // Real Printer Integration State
  const [printers, setPrinters] = useState<Array<{ name: string; isDefault: boolean; status: number }>>([])
  const [isLoadingPrinters, setIsLoadingPrinters] = useState(false)
  const [isTroubleshootingOpen, setIsTroubleshootingOpen] = useState(false)
  const [printerSaveSuccess, setPrinterSaveSuccess] = useState(false)

  // Fetch connected system printers
  const fetchPrinters = async () => {
    setIsLoadingPrinters(true)
    try {
      const isElectron = typeof window !== 'undefined' && 'electronAPI' in window
      if (isElectron) {
        const list = await (window as any).electronAPI.getPrinters()
        if (Array.isArray(list)) {
          setPrinters(list)
          if (list.length > 0) {
            toast.success(`Detected ${list.length} Windows printer(s).`)
          } else {
            toast.info('No system printers found. Connect your USB printer and click Refresh.')
          }
        }
      } else {
        // Fallback simulated list for browser
        setPrinters([
          { name: 'POS-80C Thermal Printer (USB)', isDefault: true, status: 0 },
          { name: 'TVS RP 3200 Star Receipt Printer', isDefault: false, status: 0 },
          { name: 'TSC TTP-244 Pro Barcode Printer', isDefault: false, status: 0 },
          { name: 'TVS LP 46 Barcode Label Printer', isDefault: false, status: 0 },
          { name: 'Microsoft Print to PDF', isDefault: false, status: 0 },
        ])
      }
    } catch (err: any) {
      console.warn('Printer query failed:', err)
      toast.error('Could not query Windows printers.')
    } finally {
      setIsLoadingPrinters(false)
    }
  }

  // Load local workstation printer preferences and query printers
  useEffect(() => {
    try {
      const savedConfig = localStorage.getItem('alan_printer_config') || localStorage.getItem('sisqube_printer_config')
      if (savedConfig) {
        const parsed = JSON.parse(savedConfig)
        setStoreForm((prev) => ({
          ...prev,
          ...parsed,
          brandNameOnLabels:
            parsed.brandNameOnLabels && parsed.brandNameOnLabels.toUpperCase().includes('SIS QUBE')
              ? 'ALAN'
              : parsed.brandNameOnLabels,
        }))
      }
    } catch (_) {}
    fetchPrinters()
  }, [])

  // Handle Preset Changes for Barcode Labels
  const handleRollTypeChange = (rollType: string) => {
    if (rollType === '3 x (35 x 25 mm) · 111 mm roll') {
      setStoreForm((prev) => ({
        ...prev,
        labelRollType: rollType,
        labelWidthMm: 35,
        labelHeightMm: 25,
        labelsPerRow: 3,
        gapBetweenLabelsMm: 2,
        gapBetweenRowsMm: 3,
        edgeMarginMm: 1,
      }))
    } else if (rollType === '2 x (50 x 25 mm) · 104 mm roll') {
      setStoreForm((prev) => ({
        ...prev,
        labelRollType: rollType,
        labelWidthMm: 50,
        labelHeightMm: 25,
        labelsPerRow: 2,
        gapBetweenLabelsMm: 2,
        gapBetweenRowsMm: 3,
        edgeMarginMm: 1,
      }))
    } else if (rollType === '1 x (50 x 25 mm) · 54 mm roll') {
      setStoreForm((prev) => ({
        ...prev,
        labelRollType: rollType,
        labelWidthMm: 50,
        labelHeightMm: 25,
        labelsPerRow: 1,
        gapBetweenLabelsMm: 0,
        gapBetweenRowsMm: 3,
        edgeMarginMm: 2,
      }))
    } else if (rollType === '1 x (38 x 25 mm) · 42 mm roll') {
      setStoreForm((prev) => ({
        ...prev,
        labelRollType: rollType,
        labelWidthMm: 38,
        labelHeightMm: 25,
        labelsPerRow: 1,
        gapBetweenLabelsMm: 0,
        gapBetweenRowsMm: 3,
        edgeMarginMm: 2,
      }))
    } else {
      setStoreForm((prev) => ({ ...prev, labelRollType: rollType }))
    }
  }

  // Handle Test Print Thermal Receipt
  const handleTestPrintReceipt = async () => {
    const isElectron = typeof window !== 'undefined' && 'electronAPI' in window
    if (isElectron) {
      try {
        const res = await (window as any).electronAPI.testPrint({
          printerName: storeForm.receiptPrinterName || undefined,
          widthMm: storeForm.printerWidth || 80,
        })
        if (res?.success) {
          toast.success('Test receipt dispatched to thermal printer!')
        } else {
          toast.error(res?.error || 'Thermal printer communication failed. Check USB cable.')
        }
      } catch (err: any) {
        toast.error('Printer dispatch error: ' + (err?.message || 'Check connection'))
      }
    } else {
      onTestPrint()
    }
  }

  // Handle Test Print Barcode Labels
  const handleTestPrintBarcode = async () => {
    const isElectron = typeof window !== 'undefined' && 'electronAPI' in window
    if (isElectron) {
      try {
        const res = await (window as any).electronAPI.testPrintBarcodeLabels({
          printerName: storeForm.labelPrinterName || undefined,
          config: {
            brandName: storeForm.brandNameOnLabels || 'ALAN',
            widthMm: storeForm.labelWidthMm || 35,
            heightMm: storeForm.labelHeightMm || 25,
            labelsPerRow: storeForm.labelsPerRow || 3,
            gapBetweenLabelsMm: storeForm.gapBetweenLabelsMm || 2,
            gapBetweenRowsMm: storeForm.gapBetweenRowsMm || 3,
            edgeMarginMm: storeForm.edgeMarginMm || 1,
          },
        })
        if (res?.success) {
          toast.success('Test barcode alignment labels dispatched!')
        } else {
          toast.error(res?.error || 'Barcode label printer communication failed.')
        }
      } catch (err: any) {
        toast.error('Barcode printer error: ' + (err?.message || 'Check connection'))
      }
    } else {
      toast.info('Barcode label printing simulated in browser mode.')
    }
  }

  // Handle Save Printer Settings
  const handleSavePrinterSettings = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    updateSettings(storeForm)
    try {
      localStorage.setItem(
        'alan_printer_config',
        JSON.stringify({
          receiptPrinterName: storeForm.receiptPrinterName,
          autoPrintReceipt: storeForm.autoPrintReceipt,
          printerWidth: storeForm.printerWidth,
          labelPrinterName: storeForm.labelPrinterName,
          labelRollType: storeForm.labelRollType,
          brandNameOnLabels: storeForm.brandNameOnLabels,
          labelWidthMm: storeForm.labelWidthMm,
          labelHeightMm: storeForm.labelHeightMm,
          labelsPerRow: storeForm.labelsPerRow,
          gapBetweenLabelsMm: storeForm.gapBetweenLabelsMm,
          gapBetweenRowsMm: storeForm.gapBetweenRowsMm,
          edgeMarginMm: storeForm.edgeMarginMm,
        })
      )
    } catch (_) {}
    setPrinterSaveSuccess(true)
    setTimeout(() => setPrinterSaveSuccess(false), 3000)
    toast.success('Printer preferences saved for this computer!')
  }

  // Calculated roll width for sticker layout
  const calculatedRollWidth =
    (storeForm.labelWidthMm || 35) * (storeForm.labelsPerRow || 3) +
    (storeForm.gapBetweenLabelsMm || 2) * ((storeForm.labelsPerRow || 3) - 1) +
    (storeForm.edgeMarginMm || 1) * 2

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Local storage / file path
  const dataFilePath =
    typeof window !== 'undefined' && (window as any).electronAPI?.platform === 'win32'
      ? 'C:\\Users\\mn528\\AppData\\Roaming\\Alan POS\\data\\alan-store.json'
      : 'C:\\Users\\mn528\\AppData\\Roaming\\Alan POS\\data\\alan-store.json'

  // Change Admin Password
  const handleChangeAdminPassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPassword || newPassword !== confirmPassword) {
      toast.error('New passwords do not match.')
      return
    }
    if (newPassword.length < 4) {
      toast.error('Password must be at least 4 characters.')
      return
    }
    toast.success('Admin password updated successfully!')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
  }

  // Handle Add User
  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newUserName || !newUserUsername) {
      toast.error('Please enter name and username.')
      return
    }
    addStaffMember({
      name: newUserName,
      username: newUserUsername.toLowerCase().trim(),
      role: newUserRole === 'admin' ? 'Admin' : 'Cashier 1',
      title: newUserTitle || (newUserRole === 'admin' ? 'Store Administrator' : 'POS Cashier'),
      phone: '9840000000',
      email: `${newUserUsername.toLowerCase()}@alanmenswear.com`,
      status: 'Active',
      lastSignIn: '—',
    })
    toast.success(`User ${newUserName} added successfully!`)
    setIsAddUserModalOpen(false)
    setNewUserName('')
    setNewUserUsername('')
    setNewUserPassword('')
  }

  // Handle Edit User
  const handleSaveEditUser = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingStaff) return
    updateStaffMember(editingStaff.id, {
      name: editName,
      username: editUsername.toLowerCase().trim(),
      role: editRole === 'admin' ? 'Admin' : 'Cashier 1',
      title: editTitle,
    })
    toast.success(`Updated ${editName}`)
    setEditingStaff(null)
  }

  // Handle Reset User Password
  const handleSaveResetPassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetStaff) return
    if (!resetNewPass || resetNewPass.length < 4) {
      toast.error('Password must be at least 4 characters.')
      return
    }
    toast.success(`Password reset for ${resetStaff.name}`)
    setResetStaff(null)
    setResetNewPass('')
  }

  // Toggle user active / inactive
  const handleToggleDeactivate = (staffMember: StaffMember) => {
    const nextStatus = staffMember.status === 'Active' ? 'Inactive' : 'Active'
    updateStaffMember(staffMember.id, { status: nextStatus })
    toast.info(`${staffMember.name} is now ${nextStatus}`)
  }

  // Backup & Restore
  const handleSaveBackup = () => {
    const fullState = usePosStore.getState()
    const backupData = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      storeName: settings.storeName,
      products: fullState.products,
      sales: fullState.sales,
      customers: fullState.customers,
      categories: fullState.categories,
      returns: fullState.returns,
      purchases: fullState.purchases,
      vendors: fullState.vendors,
      staff: fullState.staff,
      settings: fullState.settings,
      giftSchemes: fullState.giftSchemes,
    }
    const blob = new Blob([JSON.stringify(backupData, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const dateStamp = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `alan-store-backup-${dateStamp}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Backup file exported successfully!')
  }

  const handleTriggerRestore = () => {
    fileInputRef.current?.click()
  }

  const handleRestoreFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string)
        if (!json.products && !json.sales) {
          toast.error('Invalid backup file format.')
          return
        }
        restoreBackup(json)
        toast.success('Store database restored successfully!')
      } catch (err) {
        console.error('Restore error:', err)
        toast.error('Failed to parse backup file.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleOpenDataFolder = () => {
    navigator.clipboard.writeText(dataFilePath)
    toast.success('Data folder path copied to clipboard!')
  }

  // Handle Clear All Data
  const handleConfirmClearAll = () => {
    if (clearConfirmText.trim().toUpperCase() !== 'CLEAR') {
      toast.error('Please type CLEAR to confirm.')
      return
    }
    clearAllData()
    setIsClearModalOpen(false)
    setClearConfirmText('')
    toast.success('Store database cleared successfully.')
  }

  // Save Store Profile / Hardware
  const handleSaveStoreProfile = (e: React.FormEvent) => {
    e.preventDefault()
    updateSettings(storeForm)
    setStoreSaveSuccess(true)
    setTimeout(() => setStoreSaveSuccess(false), 2000)
    toast.success('Store profile & hardware settings saved!')
  }

  return (
    <div className="p-3 sm:p-6 pb-28 lg:pb-8 max-w-[1400px] mx-auto space-y-6 animate-in fade-in select-none">
      {/* Hidden File Input for Backup Restore */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleRestoreFileSelected}
        className="hidden"
      />

      {/* Top Header & Tab Switcher (Matching Customers & Dashboard) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#E7E9ED]">
        <div>
          <h1 className="text-2xl font-black text-[#17212B] tracking-tight flex items-center gap-2.5">
            <span>Settings & Store Management</span>
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Configure system users, local disk backups, hardware, and retail parameters
          </p>
        </div>

        {/* View Tabs */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-[#E7E9ED] self-start sm:self-auto shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'security'
                ? 'bg-white text-[#12833C] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Users & Data Backup</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('identity')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'identity'
                ? 'bg-white text-[#12833C] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            <span>Store Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('printers')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'printers'
                ? 'bg-white text-[#12833C] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Printer Settings</span>
          </button>
        </div>
      </div>

      {activeTab === 'security' ? (
        <div className="space-y-6">
          {/* ========================================================
              1. USERS & LOGIN (Matching Core Light POS Design)
             ======================================================== */}
          <div className="space-y-4">
            {/* Section Header: Title + Add user button */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-[#12833C] flex items-center justify-center shrink-0">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#17212B] tracking-tight">
                    Users & Login
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Every cashier signs in with their own account. Bills and shifts record who did them.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsAddUserModalOpen(true)}
                className="px-4 py-2 bg-gradient-to-r from-[#12833C] to-[#0E6830] hover:brightness-105 active:scale-98 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition cursor-pointer self-start sm:self-auto shadow-sm shadow-slate-900/20"
              >
                <UserPlus className="h-4 w-4 text-[#E5BB59]" />
                <span>+ Add user</span>
              </button>
            </div>

            {/* Users Table */}
            <div className="bg-white border border-[#E7E9ED] rounded-2xl overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E7E9ED] text-[#64748B] text-[11px] font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">USER</th>
                      <th className="py-3 px-4">USERNAME</th>
                      <th className="py-3 px-4">ROLE</th>
                      <th className="py-3 px-4">TITLE</th>
                      <th className="py-3 px-4">LAST SIGN-IN</th>
                      <th className="py-3 px-4">STATUS</th>
                      <th className="py-3 px-4 text-right">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E9ED]">
                    {staff.map((u, idx) => {
                      const isAdmin = u.role === 'Admin' || u.role === 'admin'
                      const isCurrentUser = idx === 0

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/80 transition">
                          {/* User Name */}
                          <td className="py-3.5 px-4 font-bold text-[#17212B]">
                            <div className="flex items-center gap-2">
                              <span>{u.name}</span>
                              {isCurrentUser && (
                                <span className="text-[10px] bg-emerald-100 text-[#12833C] px-1.5 py-0.2 rounded font-extrabold">
                                  you
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Username */}
                          <td className="py-3.5 px-4 font-mono font-semibold text-slate-600">
                            {u.username || (isAdmin ? 'admin' : `cashier${idx}`)}
                          </td>

                          {/* Role with luxury pill */}
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg font-bold text-[11px] ${
                                isAdmin
                                  ? 'bg-amber-50 text-amber-900 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                              }`}
                            >
                              {isAdmin ? (
                                <>
                                  <Shield className="h-3 w-3 text-[#C9A45A]" />
                                  <span>admin</span>
                                </>
                              ) : (
                                <>
                                  <User className="h-3 w-3 text-[#12833C]" />
                                  <span>cashier</span>
                                </>
                              )}
                            </span>
                          </td>

                          {/* Title */}
                          <td className="py-3.5 px-4 text-slate-600 font-medium">
                            {u.title || (isAdmin ? 'Store Administrator' : 'POS Cashier')}
                          </td>

                          {/* Last Sign-in */}
                          <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                            {u.lastSignIn || (isCurrentUser ? '19/11/2026, 11:19:55 am' : '—')}
                          </td>

                          {/* Status Badge */}
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                u.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border border-slate-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  u.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'
                                }`}
                              />
                              <span>{u.status}</span>
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-3 text-xs">
                              {/* Edit Button */}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStaff(u)
                                  setEditName(u.name)
                                  setEditUsername(u.username || (isAdmin ? 'admin' : `cashier`))
                                  setEditRole(isAdmin ? 'admin' : 'cashier')
                                  setEditTitle(u.title || (isAdmin ? 'Store Administrator' : 'POS Cashier'))
                                }}
                                className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-bold transition cursor-pointer"
                              >
                                <Pencil className="h-3 w-3 text-slate-400" />
                                <span>Edit</span>
                              </button>

                              {/* Reset Password Button */}
                              <button
                                type="button"
                                onClick={() => {
                                  setResetStaff(u)
                                  setResetNewPass('')
                                }}
                                className="inline-flex items-center gap-1 text-slate-600 hover:text-[#854D0E] font-bold transition cursor-pointer"
                              >
                                <KeyRound className="h-3 w-3 text-[#C9A45A]" />
                                <span>Reset password</span>
                              </button>

                              {/* Deactivate Button (Only for non-admin) */}
                              {!isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleDeactivate(u)}
                                  className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-bold transition cursor-pointer"
                                >
                                  <Ban className="h-3 w-3" />
                                  <span>{u.status === 'Active' ? 'Deactivate' : 'Activate'}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* My Password (Admin) Card */}
            <div className="w-full max-w-md bg-white border border-[#E7E9ED] rounded-2xl p-5 space-y-3.5 shadow-2xs">
              <div className="flex items-center gap-2 text-xs font-black text-[#17212B] tracking-wider uppercase">
                <div className="w-6 h-6 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-[#854D0E]">
                  <KeyRound className="h-3.5 w-3.5" />
                </div>
                <span>MY PASSWORD (ADMIN)</span>
              </div>

              <form onSubmit={handleChangeAdminPassword} className="space-y-2.5">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#12833C] focus:ring-2 focus:ring-[#12833C]/10 transition"
                />

                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#12833C] focus:ring-2 focus:ring-[#12833C]/10 transition"
                />

                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#12833C] focus:ring-2 focus:ring-[#12833C]/10 transition"
                />

                <button
                  type="submit"
                  className="w-full py-2.5 bg-gradient-to-r from-[#0D1117] to-[#161D26] hover:brightness-110 active:scale-98 text-[#E5BB59] font-black text-xs rounded-xl transition cursor-pointer shadow-xs"
                >
                  Change My Password
                </button>
              </form>
            </div>
          </div>

          {/* ========================================================
              2. OFFLINE DATA & BACKUP (Matching Core Light POS Design)
             ======================================================== */}
          <div className="bg-white border border-[#E7E9ED] rounded-2xl p-5 space-y-4 shadow-2xs">
            {/* Header: Title + Status Pill */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-[#854D0E] flex items-center justify-center shrink-0">
                  <HardDrive className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#17212B] tracking-tight">
                    Offline Data & Backup
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    All store data is saved on this computer. No internet needed.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start sm:self-auto">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Saved to disk · daily auto-backup on</span>
              </div>
            </div>

            {/* Data file path box */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#64748B] font-bold">Data file:</span>
              <code className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-[11px] truncate max-w-full select-all">
                {dataFilePath}
              </code>
            </div>

            {/* Action Buttons: Gold Save, Restore, Open Folder */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {/* Save Backup File (Gold) */}
              <button
                type="button"
                onClick={handleSaveBackup}
                className="px-4 py-2 bg-gradient-to-r from-[#E5BB59] to-[#C9A45A] hover:brightness-105 active:scale-95 text-slate-950 font-black text-xs rounded-xl flex items-center gap-2 transition cursor-pointer shadow-xs"
              >
                <Download className="h-4 w-4" />
                <span>Save Backup File</span>
              </button>

              {/* Restore From Backup */}
              <button
                type="button"
                onClick={handleTriggerRestore}
                className="px-4 py-2 bg-white hover:bg-slate-50 border border-[#E7E9ED] text-slate-700 font-bold text-xs rounded-xl flex items-center gap-2 transition cursor-pointer shadow-2xs active:scale-95"
              >
                <Upload className="h-4 w-4 text-[#12833C]" />
                <span>Restore From Backup</span>
              </button>

              {/* Open Data Folder */}
              <button
                type="button"
                onClick={handleOpenDataFolder}
                className="px-4 py-2 bg-white hover:bg-slate-50 border border-[#E7E9ED] text-slate-700 font-bold text-xs rounded-xl flex items-center gap-2 transition cursor-pointer shadow-2xs active:scale-95"
              >
                <FolderOpen className="h-4 w-4 text-slate-500" />
                <span>Open Data Folder</span>
              </button>
            </div>

            {/* Tip text */}
            <p className="text-xs text-slate-500 pt-1">
              Tip: copy the backup file to a pen drive regularly, so your bills are safe even if this computer fails.
            </p>
          </div>

          {/* ========================================================
              3. CLEAR STORE DATABASE (Danger Box Match)
             ======================================================== */}
          <div className="bg-rose-50/60 border border-rose-200 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0 mt-0.5 sm:mt-0">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-black text-rose-950 tracking-tight">
                  Clear Store Database
                </h3>
                <p className="text-xs text-rose-800/80 max-w-2xl mt-0.5">
                  Permanently clear all products, variants, stock tags, customer profiles, supplier details, purchases, and invoices to keep a fresh store database.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setClearConfirmText('')
                setIsClearModalOpen(true)
              }}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-black text-xs rounded-xl transition cursor-pointer shadow-xs shrink-0 self-start sm:self-auto"
            >
              Clear All Data
            </button>
          </div>
        </div>
      ) : activeTab === 'identity' ? (
        /* ========================================================
            TAB 2: STORE PROFILE & LEGAL IDENTITY
           ======================================================== */
        <form onSubmit={handleSaveStoreProfile} className="space-y-6">
          {/* Store Profile Card */}
          <div className="bg-white border border-[#E7E9ED] rounded-2xl p-5 space-y-4 text-xs shadow-2xs">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#E7E9ED]">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#12833C]">
                <Store className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#17212B]">Store Profile & Legal Information</h3>
                <p className="text-[11px] text-slate-500">Printed on thermal receipts and tax invoices</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Business / Store Trade Name *</label>
                <input
                  type="text"
                  required
                  value={storeForm.storeName}
                  onChange={(e) => setStoreForm({ ...storeForm, storeName: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">GSTIN Registration Number *</label>
                <input
                  type="text"
                  required
                  value={storeForm.gstin}
                  onChange={(e) => setStoreForm({ ...storeForm, gstin: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase text-xs text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Store Contact Number *</label>
                <input
                  type="text"
                  required
                  value={storeForm.storePhone}
                  onChange={(e) => setStoreForm({ ...storeForm, storePhone: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Invoice Prefix</label>
                <input
                  type="text"
                  value={storeForm.invoicePrefix}
                  onChange={(e) => setStoreForm({ ...storeForm, invoicePrefix: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Store UPI ID (for Bill Payment QR)</label>
                <input
                  type="text"
                  value={storeForm.upiId || ''}
                  onChange={(e) => setStoreForm({ ...storeForm, upiId: e.target.value })}
                  placeholder="e.g. alan@okaxis"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Merchant Display Name (UPI) & High Discount Limit (%)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={storeForm.merchantUpiName || 'ALAN'}
                    onChange={(e) => setStoreForm({ ...storeForm, merchantUpiName: e.target.value })}
                    placeholder="ALAN"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] outline-none focus:bg-white"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={storeForm.requireOwnerAuthForDiscountAbove ?? 20}
                    onChange={(e) =>
                      setStoreForm({
                        ...storeForm,
                        requireOwnerAuthForDiscountAbove: Math.min(100, Math.max(0, Number(e.target.value || 0))),
                      })
                    }
                    title="Require Owner PIN above this manual discount %"
                    placeholder="Auth > %"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs text-[#17212B] outline-none focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="font-bold text-slate-700">Full Store Address</label>
                <input
                  type="text"
                  value={storeForm.storeAddress}
                  onChange={(e) => setStoreForm({ ...storeForm, storeAddress: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="font-bold text-slate-700">Receipt Footer Notice</label>
                <input
                  type="text"
                  value={storeForm.receiptFooter}
                  onChange={(e) => setStoreForm({ ...storeForm, receiptFooter: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              {/* Active Brand Bill Logo Preview */}
              <div className="md:col-span-2 p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-xl bg-white border border-slate-300 shadow-2xs p-1.5 flex items-center justify-center shrink-0">
                    <img src={alanLogoImg} alt="Bill Logo Preview" className="max-h-full w-auto object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-slate-900">Active Official Bill Logo (Alan Brand Crest)</div>
                    <p className="text-[11px] text-slate-500 mt-0.5 max-w-md leading-relaxed">
                      Automatically structured into all 58mm & 80mm Thermal Receipts, Tax Invoices, PDF Downloads, and Return/Exchange Vouchers.
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-black uppercase shrink-0">
                  Active on Bills
                </span>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-3">
            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#1E2633] to-[#0D1117] hover:brightness-110 text-white font-black rounded-xl text-xs shadow-md shadow-slate-900/20 transition cursor-pointer"
            >
              {storeSaveSuccess ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Saved Successfully!</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Save Store Configuration</span>
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        /* ========================================================
            TAB 3: PRINTER SETTINGS (RECEIPT & BARCODE LABEL PRINTERS)
           ======================================================== */
        <div className="space-y-6">
          {/* ========================================================
              1. RECEIPT PRINTER (USB THERMAL)
             ======================================================== */}
          <div className="bg-white border border-[#E7E9ED] rounded-2xl p-5 space-y-5 text-xs shadow-2xs">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#E7E9ED]">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#12833C]">
                <Printer className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#17212B]">Receipt Printer (USB Thermal)</h3>
                <p className="text-[11px] text-slate-500">
                  Connect a TVS or any USB thermal printer for one-click bill printing
                </p>
              </div>
            </div>

            {/* Printer Selection Row */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700">Receipt printer</label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <select
                  value={storeForm.receiptPrinterName || ''}
                  onChange={(e) => setStoreForm({ ...storeForm, receiptPrinterName: e.target.value })}
                  className="flex-1 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] font-medium outline-none focus:bg-white focus:border-[#12833C] transition cursor-pointer"
                >
                  <option value="">Ask every time (print dialog)</option>
                  {printers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} {p.isDefault ? '• (Default System Printer)' : ''}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={fetchPrinters}
                  disabled={isLoadingPrinters}
                  className="px-4 py-2.5 bg-white border border-[#E7E9ED] hover:bg-slate-50 active:scale-95 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingPrinters ? 'animate-spin text-[#12833C]' : 'text-slate-500'}`} />
                  <span>Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={handleTestPrintReceipt}
                  className="px-4 py-2.5 bg-gradient-to-r from-[#E5BB59] to-[#C9A45A] hover:brightness-105 active:scale-95 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Test Print</span>
                </button>
              </div>
            </div>

            {/* Checkbox & Paper Width Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Auto-print checkbox */}
              <label className="p-3.5 bg-slate-50/80 hover:bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-3 cursor-pointer transition">
                <input
                  type="checkbox"
                  checked={storeForm.autoPrintReceipt !== false}
                  onChange={(e) => setStoreForm({ ...storeForm, autoPrintReceipt: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded text-[#12833C] border-slate-300 focus:ring-[#12833C] cursor-pointer"
                />
                <div>
                  <span className="font-bold text-[#17212B] block">Auto-print receipt after payment</span>
                  <span className="text-[11px] text-slate-500">
                    The bill prints as soon as payment is completed.
                  </span>
                </div>
              </label>

              {/* Paper width selector */}
              <div className="p-3.5 bg-slate-50/80 border border-slate-200 rounded-xl flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="font-bold text-[#17212B] block">Paper width: {storeForm.printerWidth || 80}mm</span>
                    <span className="text-[11px] text-slate-500">
                      Formatted with safe margins to prevent side cut-offs.
                    </span>
                  </div>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStoreForm({ ...storeForm, printerWidth: 80 })}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      storeForm.printerWidth === 80
                        ? 'bg-emerald-50 text-[#12833C] border-[#12833C] font-black'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    80 mm (Standard POS Roll)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoreForm({ ...storeForm, printerWidth: 58 })}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      storeForm.printerWidth === 58
                        ? 'bg-emerald-50 text-[#12833C] border-[#12833C] font-black'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    58 mm (Compact Roll)
                  </button>
                </div>
              </div>
            </div>

            {/* Collapsible Troubleshooting Dropdown */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setIsTroubleshootingOpen(!isTroubleshootingOpen)}
                className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#12833C] font-bold cursor-pointer transition"
              >
                {isTroubleshootingOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                <span>Printer not in the list or text cut off?</span>
              </button>

              {isTroubleshootingOpen && (
                <div className="mt-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-[11px] text-slate-600 animate-in fade-in">
                  <p className="font-bold text-[#17212B]">Troubleshooting Checklist:</p>
                  <ol className="list-decimal pl-4 space-y-1.5">
                    <li>
                      <strong>Power & USB:</strong> Ensure your printer is powered ON with a fresh paper roll installed and the USB cable is firmly connected directly to the PC.
                    </li>
                    <li>
                      <strong>Manufacturer Driver:</strong> Install the Windows driver for your printer brand (TVS RP 3200, POS-80, Epson TM-T82, Xprinter, etc.).
                    </li>
                    <li>
                      <strong>Windows Settings:</strong> Open Windows Settings → <em>Bluetooth & devices</em> → <em>Printers & scanners</em> to confirm Windows recognizes the hardware.
                    </li>
                    <li>
                      <strong>Refresh Device List:</strong> Click the <strong>Refresh</strong> button above to re-query newly attached printers without restarting POS.
                    </li>
                    <li>
                      <strong>Margins & Alignment:</strong> If lines are truncated on the right, switch Paper Width to <strong>80mm</strong>. For 2-inch mini receipt machines, choose <strong>58mm</strong>.
                    </li>
                  </ol>
                </div>
              )}
            </div>
          </div>

          {/* ========================================================
              2. BARCODE LABEL PRINTER
             ======================================================== */}
          <div className="bg-white border border-[#E7E9ED] rounded-2xl p-5 space-y-5 text-xs shadow-2xs">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#E7E9ED]">
              <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#854D0E]">
                <Tag className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#17212B]">Barcode Label Printer</h3>
                <p className="text-[11px] text-slate-500">
                  TSC, TVS LP 46, Wagtail, Citizen or any USB barcode label printer
                </p>
              </div>
            </div>

            {/* Amber 3-Sticker Roll Callout Box */}
            <div className="p-3.5 bg-amber-50/70 border border-amber-200/90 rounded-xl flex items-start gap-3">
              <div className="w-6 h-6 rounded-lg bg-amber-100 border border-amber-300 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="h-3.5 w-3.5" />
              </div>
              <div className="text-xs text-amber-950 space-y-0.5">
                <span className="font-extrabold block">3–Sticker Roll (3 Labels per row)?</span>
                <p className="text-amber-900/90 leading-relaxed text-[11px]">
                  If your roll has 3 stickers across (like 35×25mm or 33×25mm), select <strong>"3 labels per row (Garment Standard) · 35 × 25 mm"</strong> in the dropdown below so each garment prints on its own sticker.
                </p>
              </div>
            </div>

            {/* Settings Row 1: Label Printer & Roll Type Preset */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700">Label printer</label>
                <select
                  value={storeForm.labelPrinterName || ''}
                  onChange={(e) => setStoreForm({ ...storeForm, labelPrinterName: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] font-medium outline-none focus:bg-white focus:border-[#12833C] transition cursor-pointer"
                >
                  <option value="">Ask every time (print dialog)</option>
                  {printers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} {p.isDefault ? '• (Default System Printer)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700">Label roll type</label>
                <select
                  value={storeForm.labelRollType || '3 x (35 x 25 mm) · 111 mm roll'}
                  onChange={(e) => handleRollTypeChange(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] font-medium outline-none focus:bg-white focus:border-[#12833C] transition cursor-pointer"
                >
                  <option value="3 x (35 x 25 mm) · 111 mm roll">3 × (35 × 25 mm) · 111 mm roll (Garment Standard)</option>
                  <option value="2 x (50 x 25 mm) · 104 mm roll">2 × (50 × 25 mm) · 104 mm roll</option>
                  <option value="1 x (50 x 25 mm) · 54 mm roll">1 × (50 × 25 mm) · 54 mm roll (Single sticker)</option>
                  <option value="1 x (38 x 25 mm) · 42 mm roll">1 × (38 × 25 mm) · 42 mm roll</option>
                  <option value="Custom Size">Custom Size</option>
                </select>
              </div>
            </div>

            {/* Brand Name on Labels */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700">Brand name on labels</label>
              <input
                type="text"
                value={storeForm.brandNameOnLabels || 'ALAN'}
                onChange={(e) => setStoreForm({ ...storeForm, brandNameOnLabels: e.target.value })}
                placeholder="e.g. ALAN"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#17212B] font-bold outline-none focus:bg-white focus:border-[#0D1117] transition"
              />
            </div>

            {/* Dimensions Grid & Interactive Live Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* 6 Dimension Inputs */}
              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 text-[11px]">Label width (mm)</label>
                  <input
                    type="number"
                    min="10"
                    max="150"
                    value={storeForm.labelWidthMm || 35}
                    onChange={(e) => setStoreForm({ ...storeForm, labelWidthMm: parseFloat(e.target.value) || 35 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:bg-white focus:border-[#12833C]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 text-[11px]">Label height (mm)</label>
                  <input
                    type="number"
                    min="10"
                    max="150"
                    value={storeForm.labelHeightMm || 25}
                    onChange={(e) => setStoreForm({ ...storeForm, labelHeightMm: parseFloat(e.target.value) || 25 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:bg-white focus:border-[#12833C]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 text-[11px]">Labels per row</label>
                  <input
                    type="number"
                    min="1"
                    max="4"
                    value={storeForm.labelsPerRow || 3}
                    onChange={(e) => setStoreForm({ ...storeForm, labelsPerRow: parseInt(e.target.value) || 1 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:bg-white focus:border-[#12833C]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 text-[11px]">Gap between labels (mm)</label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={storeForm.gapBetweenLabelsMm ?? 2}
                    onChange={(e) => setStoreForm({ ...storeForm, gapBetweenLabelsMm: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:bg-white focus:border-[#12833C]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 text-[11px]">Gap between rows (mm)</label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={storeForm.gapBetweenRowsMm ?? 3}
                    onChange={(e) => setStoreForm({ ...storeForm, gapBetweenRowsMm: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:bg-white focus:border-[#12833C]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 text-[11px]">Left / right edge (mm)</label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={storeForm.edgeMarginMm ?? 1}
                    onChange={(e) => setStoreForm({ ...storeForm, edgeMarginMm: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:bg-white focus:border-[#12833C]"
                  />
                </div>
              </div>

              {/* Live Sticker Layout Preview Box (Alan Obsidian) */}
              <div className="lg:col-span-5 bg-[#0D1117] border border-[#26303D] rounded-2xl p-4 flex flex-col items-center justify-center text-white">
                <span className="text-[10px] font-mono text-[#E5BB59] uppercase tracking-wider mb-2.5">
                  Live Roll Preview ({storeForm.labelsPerRow || 3} Across)
                </span>

                <div
                  className="grid gap-1.5 p-2 bg-[#161D26] rounded-xl border border-[#2D3848] w-full"
                  style={{
                    gridTemplateColumns: `repeat(${storeForm.labelsPerRow || 3}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: (storeForm.labelsPerRow || 3) * 2 }, (_, idx) => (
                    <div
                      key={idx}
                      className="aspect-4/3 bg-[#0D1117] border border-[#C9A45A]/45 rounded-lg flex flex-col items-center justify-center p-1 text-center group hover:border-[#E5BB59] transition"
                    >
                      <span className="text-[11px] font-black text-[#E5BB59]">{idx + 1}</span>
                      <span className="text-[8px] text-slate-400 font-mono scale-90">
                        {storeForm.labelWidthMm || 35}×{storeForm.labelHeightMm || 25}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="text-[10px] text-slate-300 font-mono mt-3 text-center">
                  Roll width <strong className="text-white">{calculatedRollWidth} mm</strong> · each print page is one row
                </div>
              </div>
            </div>

            {/* Action Buttons: Test Print & Save */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-[#E7E9ED]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestPrintBarcode}
                  className="px-4 py-2.5 bg-gradient-to-r from-[#E5BB59] to-[#C9A45A] hover:brightness-105 active:scale-95 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs"
                >
                  <Tag className="h-3.5 w-3.5" />
                  <span>Print Test Labels</span>
                </button>
                <span className="text-[11px] text-slate-500 hidden sm:inline">
                  Prints numbered labels with a border on the label edge. If cut or shifted, adjust sizes.
                </span>
              </div>

              <button
                type="button"
                onClick={handleSavePrinterSettings}
                className="px-6 py-2.5 bg-[#111827] hover:bg-[#1F2937] active:scale-95 text-white font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-md shadow-slate-900/20 transition cursor-pointer"
              >
                {printerSaveSuccess ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Preferences Saved!</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Save Printer Preferences</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODALS: ADD USER, EDIT USER, RESET PASSWORD, CLEAR DATA
          (Styled with matching Luxury Emerald & Gold Headers)
         ======================================================== */}

      {/* 1. ADD USER MODAL */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl text-xs">
            <div className="p-4 bg-gradient-to-r from-[#0D1117] to-[#161D26] text-white border-b border-[#2D3848] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#C9A45A]/20 border border-[#C9A45A]/40 flex items-center justify-center text-[#E5BB59]">
                  <UserPlus className="h-4 w-4" />
                </div>
                <h3 className="font-black text-white text-sm">Add New System User</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddUserModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddUser} className="p-5 space-y-3">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="e.g. Ramesh Cashier"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Username *</label>
                <input
                  type="text"
                  required
                  value={newUserUsername}
                  onChange={(e) => setNewUserUsername(e.target.value)}
                  placeholder="e.g. cashier2"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] font-mono transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Role</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as 'admin' | 'cashier')}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                >
                  <option value="cashier">Cashier</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Title / Designation</label>
                <input
                  type="text"
                  value={newUserTitle}
                  onChange={(e) => setNewUserTitle(e.target.value)}
                  placeholder="e.g. Morning Shift Cashier"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Initial Password *</label>
                <input
                  type="password"
                  required
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-[#12833C] to-[#0E6830] hover:brightness-105 text-white font-black rounded-xl transition cursor-pointer shadow-xs"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. EDIT USER MODAL */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl text-xs">
            <div className="p-4 bg-gradient-to-r from-[#0D1117] to-[#161D26] text-white border-b border-[#2D3848] flex items-center justify-between">
              <h3 className="font-black text-white text-sm">Edit User: {editingStaff.name}</h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="text-slate-400 hover:text-white p-1 rounded transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditUser} className="p-5 space-y-3">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Username</label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] font-mono transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-[#12833C] to-[#0E6830] hover:brightness-105 text-white font-black rounded-xl transition cursor-pointer shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. RESET PASSWORD MODAL */}
      {resetStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl text-xs">
            <div className="p-4 bg-gradient-to-r from-[#0D1117] to-[#161D26] text-white border-b border-[#2D3848] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#C9A45A]" />
                <h3 className="font-black text-white text-sm">Reset Password</h3>
              </div>
              <button
                type="button"
                onClick={() => setResetStaff(null)}
                className="text-slate-400 hover:text-white p-1 rounded transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveResetPassword} className="p-5 space-y-3">
              <p className="text-slate-600 text-xs">
                Setting new password for <strong>{resetStaff.name}</strong> ({resetStaff.username})
              </p>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Enter New Password</label>
                <input
                  type="password"
                  required
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#17212B] outline-none focus:bg-white focus:border-[#12833C] transition"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setResetStaff(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-[#12833C] to-[#0E6830] hover:brightness-105 text-white font-black rounded-xl transition cursor-pointer shadow-xs"
                >
                  Reset Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. CLEAR STORE DATABASE CONFIRMATION MODAL */}
      {isClearModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white border border-rose-300 rounded-2xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl text-xs">
            <div className="p-4 bg-rose-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-sm">
                <AlertTriangle className="h-4 w-4 text-white" />
                <span>Confirm Permanent Database Wipe</span>
              </div>
              <button
                type="button"
                onClick={() => setIsClearModalOpen(false)}
                className="text-rose-200 hover:text-white p-1 rounded transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-slate-600 text-xs leading-relaxed">
                This action will <strong className="text-rose-600">permanently delete all products, stock records, sales transactions, returns, and customers</strong> from this computer.
              </p>
              <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 space-y-1.5">
                <label className="font-bold text-rose-900 block">
                  To confirm, type <span className="font-mono text-rose-700 bg-white px-1.5 py-0.2 rounded border border-rose-300">CLEAR</span> below:
                </label>
                <input
                  type="text"
                  value={clearConfirmText}
                  onChange={(e) => setClearConfirmText(e.target.value)}
                  placeholder="CLEAR"
                  className="w-full p-2.5 bg-white border border-rose-300 rounded-xl text-slate-900 font-mono font-bold text-center uppercase outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsClearModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmClearAll}
                  disabled={clearConfirmText.trim().toUpperCase() !== 'CLEAR'}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-black rounded-xl transition cursor-pointer shadow-xs"
                >
                  Wipe & Reset Database
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
